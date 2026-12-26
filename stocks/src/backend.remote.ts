import { buildReport, type Facts } from './lib/report.ts';
import type { Report } from './lib/types.ts';
import { ApiError, type Backend } from './backend.ts';

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let r: Response;
  try { r = await fetch('/api/' + path, init); } catch { throw new ApiError('offline'); }
  if (!r.ok) throw new ApiError(((await r.json().catch(() => null)) as { error?: string } | null)?.error ?? 'server');
  return r.json() as Promise<T>;
}
const post = (path: string, data: unknown) =>
  call<unknown>(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data) });
const e = encodeURIComponent;

export const backend: Backend = {
  page: false,
  login: async (password) => { await post('login', { password }); },
  logout: async () => { await post('logout', {}); },
  load: () => call('records'),
  save: async (items) => { for (let i = 0; i < items.length; i += 50) await post('records', { items: items.slice(i, i + 50) }); },
  putImage: async (blob) => { const id = 'img-' + crypto.randomUUID(); await call('images/' + e(id), { method: 'PUT', headers: { 'content-type': blob.type }, body: blob }); return id; },
  imageUrl: (id) => '/api/images/' + e(id),
  download: async (filename, data) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(data); a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
  },
  brief: async () => null,
  pictures: async () => ({}),
  search: (q) => call('search?q=' + e(q)),
  profile: (t) => call('profile/' + e(t)),
  quotes: (list, live) => call(`quotes?t=${list.map(e).join(',')}${live ? '&live' : ''}`),
  bars: (t) => call('bars/' + e(t)),
  info: (t) => call('info/' + e(t)),
  report: async (t, filed) => {
    const saved = await call<Report | null>('report/' + e(t));
    if (saved && (!filed || saved.filed >= filed)) return saved;
    try {
      const fresh = buildReport(await call<Facts>('facts/' + e(t)));
      if (!fresh) return saved;
      // The SEC's data file can lag the filing by hours; remember the date asked for only once it is in.
      call('report/' + e(t), { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify(fresh) }).catch(() => {});
      return fresh;
    } catch (x) { if (saved) return saved; if (x instanceof ApiError && x.code === 'no_report') return null; throw x; }
  },
};
