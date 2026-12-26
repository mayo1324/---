import raw from '#demo-data';
import { ApiError, type Backend } from './backend.ts';
import type { Bar, Quote, Rec } from './lib/types.ts';

// A snapshot build with no server: what is written stays in this browser only.
const demo = raw as { stocks: Record<string, { name: string; industry: string; logo: string | null; at: number; rows: Bar[] }>; records: Rec[] };
const KEY = 'stocks-demo-v1';
const images = new Map<string, string>();
const read = (): Rec[] => { try { return JSON.parse(localStorage.getItem(KEY) ?? '') as Rec[]; } catch { return demo.records; } };
let saved = read();
const get = (t: string) => { const s = demo.stocks[t]; if (!s) throw new ApiError('no_history'); return s; };

export const backend: Backend = {
  demo: true,
  login: async () => {},
  logout: async () => {},
  load: async () => saved.filter((r) => !r.deleted),
  save: async (items) => {
    const m = new Map(saved.map((r) => [r.id, r]));
    items.forEach((r) => m.set(r.id, r));
    saved = [...m.values()];
    try { localStorage.setItem(KEY, JSON.stringify(saved)); } catch { /* the page still works for this visit */ }
  },
  putImage: (id, blob) => new Promise((ok, no) => {
    const f = new FileReader();
    f.onload = () => { images.set(id, String(f.result)); ok(); };
    f.onerror = () => no(f.error);
    f.readAsDataURL(blob);
  }),
  imageUrl: (id) => images.get(id) ?? '',
  search: async (q) => Object.entries(demo.stocks)
    .filter(([t, s]) => (t + ' ' + s.name).toLowerCase().includes(q.toLowerCase())).slice(0, 8)
    .map(([ticker, s]) => ({ ticker, name: s.name })),
  profile: async (t) => { const s = get(t); return { ticker: t, name: s.name, industry: s.industry, logo: s.logo }; },
  quotes: async (list) => Object.fromEntries(list.filter((t) => demo.stocks[t]).map((t): [string, Quote] => {
    const { rows, at } = demo.stocks[t];
    const [prev, last] = rows.slice(-2);
    return [t, { price: last[4], prevClose: prev[4], open: last[1], high: last[2], low: last[3], at, fetchedAt: at }];
  })),
  bars: async (t) => ({ rows: get(t).rows, fetchedAt: get(t).at, stale: false }),
};
