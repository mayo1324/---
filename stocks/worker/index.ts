import { barsFresh, marketOpen } from '../src/lib/market.ts';
import type { Bar, Bars, Kind, Profile, Quote, Rec, SearchHit } from '../src/lib/types.ts';

interface Env { DB: D1Database; ASSETS: Fetcher; APP_PASSWORD?: string; FINNHUB_KEY?: string; TWELVE_KEY?: string; /** Tests only: a local stand-in for both sources. */ SOURCES_URL?: string }

const DAY = 864e5;
const SESSION_DAYS = 90;
const KINDS: Kind[] = ['stock', 'note', 'plan', 'state', 'trade', 'setting'];
const TICKER = /^[A-Z][A-Z0-9.\-]{0,9}$/;
const ID = /^[\w:.\-]{1,80}$/;

class Fail extends Error {
  constructor(public status: number, public code: string) { super(code); }
}
const json = (data: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(data, { status, headers: { 'cache-control': 'no-store', ...headers } });

// ---------- sign in ----------
const enc = new TextEncoder();
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

async function sign(env: Env, text: string) {
  // Keyed by the password, so changing it signs every device out.
  const key = await crypto.subtle.importKey('raw', enc.encode('session:' + env.APP_PASSWORD), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(text)));
}
function same(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
async function signedIn(req: Request, env: Env) {
  if (!env.APP_PASSWORD) return false;
  const [until, mac] = (/(?:^|;\s*)sid=([^;]+)/.exec(req.headers.get('cookie') ?? '')?.[1] ?? '').split('.');
  return Boolean(mac) && Number(until) > Date.now() && same(mac, await sign(env, until));
}
const cookie = (req: Request, value: string, age: number) =>
  `sid=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${age}${new URL(req.url).protocol === 'https:' ? '; Secure' : ''}`;

async function login(req: Request, env: Env) {
  if (!env.APP_PASSWORD || env.APP_PASSWORD.length < 10) throw new Fail(503, 'no_password');
  const ip = req.headers.get('cf-connecting-ip') ?? 'local';
  const since = Date.now() - 15 * 60_000;
  const fails = await env.DB.prepare('SELECT count(*) n FROM login_fails WHERE ip=? AND at>?').bind(ip, since).first<{ n: number }>();
  if ((fails?.n ?? 0) >= 8) throw new Fail(429, 'too_many_tries');
  const { password } = await body<{ password?: unknown }>(req);
  // Comparing MACs keeps the check independent of the password's length.
  if (typeof password !== 'string' || !same(await sign(env, 'p' + password), await sign(env, 'p' + env.APP_PASSWORD))) {
    await env.DB.prepare('INSERT INTO login_fails VALUES (?,?)').bind(ip, Date.now()).run();
    throw new Fail(401, 'wrong_password');
  }
  const until = String(Date.now() + SESSION_DAYS * DAY);
  return json({ ok: true }, 200, { 'set-cookie': cookie(req, `${until}.${await sign(env, until)}`, SESSION_DAYS * 86400) });
}

async function body<T>(req: Request): Promise<T> {
  if (!req.headers.get('content-type')?.startsWith('application/json')) throw new Fail(415, 'json_only');
  try { return await req.json<T>(); } catch { throw new Fail(400, 'bad_json'); }
}

// ---------- the user's own records ----------
interface Row { id: string; kind: Kind; ticker: string | null; data: string; updated_at: number; deleted: number }

async function loadRecords(env: Env) {
  const { results } = await env.DB.prepare('SELECT * FROM records WHERE deleted=0').all<Row>();
  return results.map((r): Rec => ({ id: r.id, kind: r.kind, ticker: r.ticker, data: JSON.parse(r.data), updatedAt: r.updated_at, deleted: false }));
}

async function saveRecords(req: Request, env: Env) {
  const { items } = await body<{ items?: Rec[] }>(req);
  if (!Array.isArray(items) || items.length > 100) throw new Fail(400, 'bad_items');
  const put = env.DB.prepare(`INSERT INTO records VALUES (?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET data=excluded.data, updated_at=excluded.updated_at, deleted=excluded.deleted
    WHERE excluded.updated_at >= records.updated_at`);
  const rows = items.map((r) => {
    const data = JSON.stringify(r?.data);
    if (!ID.test(r?.id ?? '') || !KINDS.includes(r.kind) || (r.ticker !== null && !TICKER.test(r.ticker)) ||
      !Number.isFinite(r.updatedAt) || !data || data.length > 200_000) throw new Fail(400, 'bad_record');
    return put.bind(r.id, r.kind, r.ticker, data, r.updatedAt, r.deleted ? 1 : 0);
  });
  if (rows.length) await env.DB.batch(rows);
  return json({ ok: true });
}

async function image(req: Request, env: Env, id: string) {
  if (!ID.test(id)) throw new Fail(400, 'bad_id');
  if (req.method === 'PUT') {
    const mime = req.headers.get('content-type') ?? '';
    if (!/^image\/(png|jpeg|webp)$/.test(mime)) throw new Fail(415, 'not_an_image');
    const data = await req.arrayBuffer();
    if (data.byteLength > 1_800_000) throw new Fail(413, 'image_too_big');
    await env.DB.prepare('INSERT OR REPLACE INTO images VALUES (?,?,?,?)').bind(id, mime, data, Date.now()).run();
    return json({ ok: true });
  }
  const row = await env.DB.prepare('SELECT mime, data FROM images WHERE id=?').bind(id).first<{ mime: string; data: number[] }>();
  if (!row) throw new Fail(404, 'no_image');
  return new Response(new Uint8Array(row.data), {
    headers: { 'content-type': row.mime, 'cache-control': 'private, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' },
  });
}

// ---------- market data ----------
async function cached<T>(env: Env, key: string) {
  const r = await env.DB.prepare('SELECT data, fetched_at FROM cache WHERE key=?').bind(key).first<{ data: string; fetched_at: number }>();
  return r ? { data: JSON.parse(r.data) as T, fetchedAt: r.fetched_at } : null;
}
const store = (env: Env, key: string, data: unknown, at: number) =>
  env.DB.prepare('INSERT OR REPLACE INTO cache VALUES (?,?,?)').bind(key, JSON.stringify(data), at);

async function finnhub<T>(env: Env, path: string, params: Record<string, string>): Promise<T> {
  if (!env.FINNHUB_KEY) throw new Fail(503, 'no_finnhub_key');
  const r = await fetch(`${env.SOURCES_URL ?? 'https://finnhub.io'}/api/v1/${path}?${new URLSearchParams(params)}`, {
    headers: { 'X-Finnhub-Token': env.FINNHUB_KEY }, signal: AbortSignal.timeout(8000),
  }).catch(() => { throw new Fail(502, 'source_down'); });
  if (r.status === 429) throw new Fail(429, 'source_busy');
  if (r.status === 401) throw new Fail(503, 'bad_finnhub_key');
  if (!r.ok) throw new Fail(502, 'source_down');
  return r.json<T>();
}

async function search(env: Env, q: string): Promise<SearchHit[]> {
  if (!q || q.length > 60) return [];
  const r = await finnhub<{ result?: { symbol: string; description: string; type: string }[] }>(env, 'search', { q, exchange: 'US' });
  return (r.result ?? []).filter((x) => TICKER.test(x.symbol)).slice(0, 8).map((x) => ({ ticker: x.symbol, name: x.description }));
}

async function profile(env: Env, ticker: string): Promise<Profile> {
  const key = 'profile:' + ticker;
  const hit = await cached<Profile>(env, key);
  if (hit && Date.now() - hit.fetchedAt < 30 * DAY) return hit.data;
  const p = await finnhub<{ name?: string; finnhubIndustry?: string; logo?: string }>(env, 'stock/profile2', { symbol: ticker });
  // Funds have no company profile: the empty name tells the site to keep the search result's name.
  const data: Profile = { ticker, name: p.name ?? '', industry: p.finnhubIndustry ?? '', logo: p.logo?.startsWith('https://') ? p.logo : null };
  if (data.name) await store(env, key, data, Date.now()).run();
  return data;
}

async function quotes(env: Env, tickers: string[], maxAge: number): Promise<Record<string, Quote>> {
  const now = Date.now();
  const keys = tickers.map((t) => 'quote:' + t);
  const { results } = await env.DB.prepare(`SELECT key, data, fetched_at FROM cache WHERE key IN (${keys.map(() => '?').join(',')})`)
    .bind(...keys).all<{ key: string; data: string; fetched_at: number }>();
  const out: Record<string, Quote> = {};
  const age: Record<string, number> = {};
  for (const r of results) { const t = r.key.slice(6); out[t] = JSON.parse(r.data); age[t] = r.fetched_at; }
  const limit = marketOpen(now) ? maxAge : 10 * 60_000;
  const due = tickers.filter((t) => now - (age[t] ?? 0) > limit).sort((a, b) => (age[a] ?? 0) - (age[b] ?? 0)).slice(0, 25);
  const fresh = await Promise.allSettled(due.map((t) =>
    finnhub<{ c: number; pc: number; o: number; h: number; l: number; t: number }>(env, 'quote', { symbol: t })));
  const writes: D1PreparedStatement[] = [];
  fresh.forEach((r, i) => {
    // An unknown ticker comes back as zeros: that is missing data, not a price.
    if (r.status !== 'fulfilled' || !r.value.c || !r.value.t) return;
    const v = r.value;
    const q: Quote = { price: v.c, prevClose: v.pc, open: v.o, high: v.h, low: v.l, at: v.t * 1000, fetchedAt: now };
    out[due[i]] = q;
    writes.push(store(env, 'quote:' + due[i], q, now));
  });
  if (writes.length) await env.DB.batch(writes);
  if (!Object.keys(out).length && due.length) {
    const first = fresh.find((r) => r.status === 'rejected');
    if (first) throw first.reason;
  }
  return out;
}

async function bars(env: Env, ticker: string): Promise<Bars> {
  const key = 'bars:' + ticker;
  const now = Date.now();
  const hit = await cached<Bar[]>(env, key);
  if (hit && barsFresh(hit.fetchedAt, now)) return { rows: hit.data, fetchedAt: hit.fetchedAt, stale: false };
  try {
    if (!env.TWELVE_KEY) throw new Fail(503, 'no_twelve_key');
    // Two years on screen, plus the 150 days the average needs before its first point.
    const r = await fetch(`${env.SOURCES_URL ?? 'https://api.twelvedata.com'}/time_series?${new URLSearchParams({ symbol: ticker, interval: '1day', outputsize: '655', country: 'United States' })}`, {
      headers: { Authorization: `apikey ${env.TWELVE_KEY}` }, signal: AbortSignal.timeout(12_000),
    }).catch(() => { throw new Fail(502, 'source_down'); });
    const d = await r.json<{ status?: string; code?: number; values?: Record<string, string>[] }>().catch(() => ({ code: 502 } as { code: number; values?: undefined }));
    if (!d.values?.length) throw d.code === 429 ? new Fail(429, 'source_busy') : d.code === 401 ? new Fail(503, 'bad_twelve_key') : new Fail(d.code === 404 || d.code === 400 ? 404 : 502, d.code === 404 || d.code === 400 ? 'no_history' : 'source_down');
    const rows = d.values.map((v): Bar => [v.datetime.slice(0, 10), +v.open, +v.high, +v.low, +v.close, v.volume ? +v.volume : null])
      .filter((b) => b.slice(1, 5).every((x) => Number.isFinite(x) && (x as number) > 0)).reverse();
    await store(env, key, rows, now).run();
    return { rows, fetchedAt: now, stale: false };
  } catch (e) {
    if (hit) return { rows: hit.data, fetchedAt: hit.fetchedAt, stale: true };
    throw e;
  }
}

// ---------- routes ----------
async function api(req: Request, env: Env): Promise<Response> {
  const url = new URL(req.url);
  const [, , name, arg] = url.pathname.split('/').map(decodeURIComponent);
  const is = (method: string, n: string) => req.method === method && name === n;

  if (is('POST', 'login')) return login(req, env);
  if (is('POST', 'logout')) return json({ ok: true }, 200, { 'set-cookie': cookie(req, '', 0) });
  if (!(await signedIn(req, env))) throw new Fail(401, 'signed_out');

  if (is('GET', 'records')) return json(await loadRecords(env));
  if (is('POST', 'records')) return saveRecords(req, env);
  if (name === 'images' && (is('GET', 'images') || is('PUT', 'images'))) return image(req, env, arg ?? '');
  if (is('GET', 'search')) return json(await search(env, url.searchParams.get('q')?.trim() ?? ''));
  if (is('GET', 'quotes')) {
    const list = [...new Set((url.searchParams.get('t') ?? '').split(','))].filter((t) => TICKER.test(t)).slice(0, 90);
    return json(list.length ? await quotes(env, list, url.searchParams.has('live') ? 12_000 : 55_000) : {});
  }
  const ticker = (arg ?? '').toUpperCase();
  if (is('GET', 'profile') || is('GET', 'bars')) {
    if (!TICKER.test(ticker)) throw new Fail(400, 'bad_ticker');
    return json(name === 'bars' ? await bars(env, ticker) : await profile(env, ticker));
  }
  throw new Fail(404, 'not_found');
}

export default {
  async fetch(req, env) {
    if (!new URL(req.url).pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    try {
      return await api(req, env);
    } catch (e) {
      if (e instanceof Fail) return json({ error: e.code }, e.status);
      console.error(e);
      return json({ error: 'server' }, 500);
    }
  },
  /** Daily tidy up: deletions stay recoverable for 30 days. */
  async scheduled(_event, env) {
    const old = Date.now() - 30 * DAY;
    await env.DB.batch([
      env.DB.prepare('DELETE FROM records WHERE deleted=1 AND updated_at<?').bind(old),
      env.DB.prepare('DELETE FROM login_fails WHERE at<?').bind(Date.now() - DAY),
      env.DB.prepare(`DELETE FROM images WHERE created_at<? AND NOT EXISTS
        (SELECT 1 FROM records, json_each(records.data, '$.images') j WHERE records.kind='note' AND j.value=images.id)`).bind(old),
    ]);
  },
} satisfies ExportedHandler<Env>;
