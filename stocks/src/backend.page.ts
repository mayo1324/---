import { ApiError, type Backend } from './backend.ts';
import { briefPrompt, readBrief, titlesPrompt } from './lib/brief.ts';
import { unpackBars, type Packed } from './lib/pack.ts';
import type { Quote, Rec, World } from './lib/types.ts';

// The site as a private page on claude.ai: records in the page's own database, photos in its asset
// store, market data in files beside it, and the Hebrew summaries from the owner's Claude account.
interface Snap { docs: { data(): Record<string, unknown> | undefined }[]; metadata: { fromCache: boolean } }
interface Db { collection(p: string): { doc(id: string): { set(v: object): Promise<void> }; onSnapshot(ok: (s: Snap) => void, no: (e: { code: string }) => void): () => void } }
interface Assets { upload(b: Blob): Promise<{ id: string }> }
interface Sample { json(p: string, o: object): Promise<unknown>; limits(): Promise<{ webSearch?: unknown }> }
interface Downloads { save(f: { filename: string; data: Blob }): Promise<unknown> }
const claude = (window as unknown as { claude?: { use(n: string): Promise<unknown> } }).claude;
const use = async <T>(n: string) => ((await claude?.use(n)) ?? null) as T | null;

let mine: ReturnType<Db['collection']> | null = null;
const files = new Map<string, Promise<unknown>>();
function file<T>(path: string): Promise<T> {
  if (!files.has(path)) {
    const p = fetch('data/' + path).then((r) => { if (!r.ok) throw new ApiError('source_down'); return r.json(); }).catch((e) => { files.delete(path); throw e instanceof ApiError ? e : new ApiError('offline'); });
    files.set(path, p);
  }
  return files.get(path) as Promise<T>;
}
/** Ticker and name, and for an index or a fund its group and more words to find it by. */
const names = () => file<[string, string, string?, string?][]>('index.json');
const group = (g?: string) => (g === 'ETF' ? 'קרנות סל' : g || undefined);
async function packed(t: string): Promise<Packed> {
  const at = (await names()).findIndex((x) => x[0] === t);
  const s = at < 0 ? undefined : (await file<Packed[]>(`s/${Math.floor(at / 30)}.json`)).find((x) => x.t === t);
  if (!s) throw new ApiError('not_covered');
  return s;
}

/** Whatever was typed into the earlier demo of this page lived in the browser only: bring the person's own items along once. */
function fromDemo(): Rec[] {
  try {
    const old = JSON.parse(localStorage.getItem('stocks-demo-v1') ?? '[]') as Rec[];
    const own = old.filter((r) => !r.deleted && r.kind !== 'stock' && !/:demo-\d+$/.test(r.id) && !JSON.stringify(r.data).includes('דוגמה:'));
    const tickers = new Set(own.map((r) => r.ticker));
    return own.length ? [...old.filter((r) => r.kind === 'stock' && !r.deleted && tickers.has(r.ticker)), ...own] : [];
  } catch { return []; }
}

function refused(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  const code = (e as { code?: string }).code ?? '';
  return new ApiError(code === 'rate_limited' ? 'claude_busy' : ['not_granted', 'sampling_disabled'].includes(code) ? 'no_claude' : 'bad_brief');
}

export const backend: Backend = {
  page: true,
  login: async () => {},
  logout: async () => {},
  load: (changed) => new Promise((ok, no) => {
    const slow = setTimeout(() => no(new ApiError('offline')), 25_000);
    const fail = (code: string) => { clearTimeout(slow); no(new ApiError(code)); };
    (async () => {
      const [db, user] = await Promise.all([use<Db>('db'), use<{ id(): Promise<string | null> }>('user')]);
      const id = await user?.id();
      if (!db || !id) return fail('no_store');
      mine = db.collection('data/users/' + id);
      let first = true;
      mine.onSnapshot((s) => {
        // A copy from the last visit may miss what another device wrote, so only the confirmed one counts as loaded.
        if (first && s.metadata.fromCache) return;
        const all = s.docs.map((d) => JSON.parse(JSON.stringify(d.data())) as Rec);
        if (!first) return changed(all);
        first = false;
        clearTimeout(slow);
        ok(all);
        if (!all.length) { const own = fromDemo(); if (own.length) changed(own, true); }
      }, (e) => fail(e.code === 'revoked' ? 'no_store' : 'offline'));
    })().catch(() => fail('offline'));
  }),
  save: async (items) => {
    if (!mine) throw new ApiError('offline');
    const left = [...items];
    const lane = async () => { for (let r = left.shift(); r; r = left.shift()) await mine!.doc(r.id).set({ ...r }); };
    try { await Promise.all([lane(), lane(), lane(), lane()]); }
    catch (e) { throw new ApiError((e as { code?: string }).code === 'quota_exceeded' ? 'store_full' : 'offline'); }
  },
  putImage: async (blob) => {
    const a = await use<Assets>('assets');
    if (!a) throw new ApiError('offline');
    return (await a.upload(blob)).id;
  },
  imageUrl: (id) => '/_blob/' + id,
  download: async (filename, data) => {
    const d = await use<Downloads>('downloads');
    if (!d) throw new ApiError('offline');
    await d.save({ filename, data });
  },
  search: async (q) => {
    const x = q.toLowerCase();
    const rank = ([t, n, g, w]: [string, string, string?, string?]) => { const a = t.toLowerCase(), b = n.toLowerCase(), c = (w ?? '').toLowerCase(); return a === x ? 0 : b.startsWith(x) ? 1 : c.split(',').some((y) => y.startsWith(x)) ? (g === 'ETF' ? 2 : 1) : a.startsWith(x) ? 2 : b.includes(x) || c.includes(x) ? 3 : 9; };
    return (await names()).map((r) => [rank(r), r] as const).filter((r) => r[0] < 9).sort((a, b) => a[0] - b[0]).slice(0, 20).map(([, [ticker, name, g]]) => ({ ticker, name, group: group(g) }));
  },
  markets: async () => (await names()).filter((x) => x[2]).map(([ticker, name, g]) => ({ ticker, name, group: group(g) })),
  world: () => file<World>('world.json'),
  worldPictures: () => file<Record<string, string>>('world-pics.json'),
  translate: async (titles) => {
    const sample = await use<Sample>('sample');
    if (!sample) throw new ApiError('no_claude');
    let out: unknown;
    try { out = await sample.json(titlesPrompt(titles), { cache: true }); } catch (e) { throw refused(e); }
    const list = (out as { titles?: unknown })?.titles;
    if (!Array.isArray(list) || list.length !== titles.length) throw new ApiError('bad_brief');
    return list.map((x) => (typeof x === 'string' ? x.trim().slice(0, 250) : ''));
  },
  profile: async (t) => { const s = await packed(t); return { ticker: t, name: s.name, industry: s.industry, logo: s.logo }; },
  quotes: async (list) => {
    const out: Record<string, Quote> = {};
    for (const s of await Promise.allSettled(list.map(packed))) {
      if (s.status === 'rejected') { if ((s.reason as ApiError).code !== 'not_covered') throw s.reason; continue; }
      const [prev, last] = unpackBars(s.value.b).slice(-2);
      out[s.value.t] = { price: last[4], prevClose: prev[4], open: last[1], high: last[2], low: last[3], at: s.value.at, fetchedAt: s.value.info.fetchedAt };
    }
    return out;
  },
  bars: async (t) => { const s = await packed(t); return { rows: unpackBars(s.b), fetchedAt: s.at, stale: false }; },
  info: async (t) => (await packed(t)).info,
  report: async (t) => (await packed(t)).report,
  brief: async (t) => (await packed(t)).brief ?? null,
  pictures: async (t) => {
    const at = (await names()).findIndex((x) => x[0] === t);
    return at < 0 ? {} : (await file<Record<string, string>[]>(`p/${Math.floor(at / 40)}.json`))[0];
  },
  write: async (t, had) => {
    const [sample, s] = await Promise.all([use<Sample>('sample'), packed(t)]);
    if (!sample) throw new ApiError('no_claude');
    const search = Boolean((await sample.limits().catch(() => null))?.webSearch);
    try {
      const b = readBrief(await sample.json(briefPrompt({ kind: s.industry.startsWith('index:') ? 'index' : s.industry === 'ETF' ? 'fund' : 'stock', ticker: t, name: s.name, about: [s.about, s.info.basket && 'Largest holdings: ' + s.info.basket.top.map((h) => `${h.name} ${h.pct}%`).join(', ')].filter(Boolean).join('\n'), info: s.info, report: s.report, search, today: new Date().toISOString().slice(0, 10) }), { webSearch: search, cache: false }), s.info, had);
      if (!b) throw new ApiError('bad_brief');
      return b;
    } catch (e) {
      throw refused(e);
    }
  },
};
