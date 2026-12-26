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
  demo: false,
  login: async (password) => { await post('login', { password }); },
  logout: async () => { await post('logout', {}); },
  load: () => call('records'),
  save: async (items) => { for (let i = 0; i < items.length; i += 50) await post('records', { items: items.slice(i, i + 50) }); },
  putImage: async (id, blob) => { await call('images/' + e(id), { method: 'PUT', headers: { 'content-type': blob.type }, body: blob }); },
  imageUrl: (id) => '/api/images/' + e(id),
  search: (q) => call('search?q=' + e(q)),
  profile: (t) => call('profile/' + e(t)),
  quotes: (list, live) => call(`quotes?t=${list.map(e).join(',')}${live ? '&live' : ''}`),
  bars: (t) => call('bars/' + e(t)),
};
