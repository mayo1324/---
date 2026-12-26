import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import worker from '../worker/index.ts';

// The worker against real SQL (node's sqlite behind D1's shape), with only the outside sources faked.
function d1() {
  const db = new DatabaseSync(':memory:');
  db.exec(readFileSync(new URL('../migrations/0001_init.sql', import.meta.url), 'utf8'));
  const prepare = (sql: string) => {
    let args: any[] = [];
    const s = {
      bind: (...a: unknown[]) => { const c = prepare(sql); c.set(a.map((x) => (x instanceof ArrayBuffer ? new Uint8Array(x) : x))); return c; },
      set: (a: any[]) => { args = a; },
      run: async () => db.prepare(sql).run(...args), all: async () => ({ results: db.prepare(sql).all(...args) }),
      first: async () => db.prepare(sql).get(...args) ?? null,
    };
    return s;
  };
  return { prepare, batch: async (l: { run(): unknown }[]) => { for (const s of l) await s.run(); }, raw: db };
}
let env: any, sid = '';
const call = async (path: string, init: RequestInit = {}) =>
  (worker as any).fetch(new Request('https://x.test/api/' + path, { ...init, headers: { cookie: sid, 'content-type': 'application/json', ...init.headers } }), env) as Promise<Response>;
const post = (path: string, data: unknown) => call(path, { method: 'POST', body: JSON.stringify(data) });
const rec = (x = {}) => ({ id: 'note:1', kind: 'note', ticker: 'NVDA', data: { body: 'א', images: [] }, updatedAt: 5, deleted: false, ...x });

beforeEach(async () => {
  env = { DB: d1(), APP_PASSWORD: 'long-enough-password', FINNHUB_KEY: 'f', TWELVE_KEY: 't' };
  sid = '';
  sid = (await post('login', { password: 'long-enough-password' })).headers.get('set-cookie')!.split(';')[0];
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

it('keeps everything behind the password', async () => {
  const good = sid;
  for (const s of ['', 'sid=99999999999999.' + 'a'.repeat(64), good.replace(/=\d/, '=9')]) {
    sid = s;
    expect((await call('records')).status).toBe(401);
    expect((await post('records', { items: [rec()] })).status).toBe(401);
    expect((await call('images/x')).status).toBe(401);
  }
  sid = good;
  expect((await call('records')).status).toBe(200);
  env.APP_PASSWORD = 'another-long-password';
  expect((await call('records')).status).toBe(401);
});
it('blocks password guessing and refuses a weak password', async () => {
  for (let i = 0; i < 8; i++) expect((await post('login', { password: 'no' })).status).toBe(401);
  expect((await post('login', { password: 'long-enough-password' })).status).toBe(429);
  env.APP_PASSWORD = 'short';
  expect((await post('login', { password: 'short' })).status).toBe(503);
});
it('saves, deletes, restores, and never lets an older edit win', async () => {
  const list = async () => (await call('records')).json();
  await post('records', { items: [rec()] });
  await post('records', { items: [rec({ updatedAt: 4, data: { body: 'ישן' } })] });
  expect(await list()).toEqual([rec()]);
  await post('records', { items: [rec({ updatedAt: 6, deleted: true })] });
  expect(await list()).toEqual([]);
  await post('records', { items: [rec({ updatedAt: 7 })] });
  expect(await list()).toHaveLength(1);
  expect((await post('records', { items: [rec({ kind: 'x' })] })).status).toBe(400);
});
it('stores images as they were and rejects other files', async () => {
  const put = (type: string) => call('images/img-1', { method: 'PUT', headers: { 'content-type': type }, body: new Uint8Array([1, 2, 255]) });
  expect((await put('image/svg+xml')).status).toBe(415);
  expect((await put('image/jpeg')).status).toBe(200);
  expect([...new Uint8Array(await (await call('images/img-1')).arrayBuffer())]).toEqual([1, 2, 255]);
});
it('cleans up old deletions but keeps images that a note still uses', async () => {
  for (const id of ['img-1', 'img-2']) env.DB.raw.prepare('INSERT INTO images VALUES (?,?,?,0)').run(id, 'image/jpeg', new Uint8Array([1]));
  await post('records', { items: [rec({ id: 'a', data: { images: ['img-1'] } }), rec({ id: 'b', deleted: true, data: { images: ['img-2'] } })] });
  await (worker as any).scheduled({}, env);
  expect(env.DB.raw.prepare('SELECT id FROM images').all().map((r: any) => r.id)).toEqual(['img-1']);
  expect(env.DB.raw.prepare('SELECT id FROM records').all().map((r: any) => r.id)).toEqual(['a']);
});
it('asks for a price once, then serves the saved one, and never turns a missing price into zero', async () => {
  const hit = vi.fn(async (u: string) => Response.json(u.includes('ZZZZ') ? { c: 0, t: 0 } : { c: 10, pc: 9, o: 9, h: 11, l: 8, t: 1700000000 }));
  vi.stubGlobal('fetch', hit);
  const a = await (await call('quotes?t=NVDA,ZZZZ')).json() as any;
  expect(a.NVDA.price).toBe(10);
  expect(a.ZZZZ).toBeUndefined();
  await call('quotes?t=NVDA');
  expect(hit).toHaveBeenCalledTimes(2);
});
it('marks old history as old when the source is down, and reports when there is none', async () => {
  vi.stubGlobal('fetch', async () => Response.json({ values: [
    { datetime: '2026-12-18', open: '2', high: '3', low: '1', close: '2.5', volume: '7' }, { datetime: '2026-12-17', open: '1', high: '3', low: '1', close: '2', volume: '0' }] }));
  const first = await (await call('bars/NVDA')).json() as any;
  expect(first).toMatchObject({ stale: false, rows: [['2026-12-17', 1, 3, 1, 2, 0], ['2026-12-18', 2, 3, 1, 2.5, 7]] });
  env.DB.raw.prepare('UPDATE cache SET fetched_at=1700000000000').run();
  vi.stubGlobal('fetch', async () => Response.json({ code: 429, status: 'error' }));
  expect(await (await call('bars/NVDA')).json()).toMatchObject({ stale: true });
  expect((await call('bars/AAPL')).status).toBe(429);
});
