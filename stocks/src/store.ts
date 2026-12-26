import { useEffect, useReducer } from 'preact/hooks';
import { backend } from '#backend';
import { ApiError } from './backend.ts';
import { pct } from './lib/format.ts';
import { marketOpen, withQuote } from './lib/market.ts';
import { isYield, priceIn } from './lib/markets.ts';
import { computePosition } from './lib/position.ts';
import { DEFAULT_STATES, type Bar, type Bars, type Brief, type Info, type Kind, type NoteData, type PlanData, type Quote, type Rec, type Report, type StateData, type StateDef, type StockData, type TradeData, type World } from './lib/types.ts';

const PENDING = 'stocks-pending-v1';
const records = new Map<string, Rec>();
const pending = new Map<string, Rec>();
const listeners = new Set<() => void>();

export const app = {
  phase: 'loading' as 'loading' | 'login' | 'ready' | 'offline',
  save: 'saved' as 'saved' | 'saving' | 'failed',
  quotes: {} as Record<string, Quote>,
  quoteError: null as string | null,
  why: '',
  bars: {} as Record<string, Bars>,
  barErrors: {} as Record<string, string>,
  info: {} as Record<string, Info>,
  infoErrors: {} as Record<string, string>,
  /** null: the company has no report we can read. */
  reports: {} as Record<string, Report | null>,
  reportErrors: {} as Record<string, string>,
  ready: {} as Record<string, Brief | null>,
  pictures: {} as Record<string, Record<string, string>>,
  world: null as World | null,
  worldError: '',
  worldPictures: {} as Record<string, string>,
};
let version = 0;
const emit = () => { version++; listeners.forEach((f) => f()); };

/** Re-render on any change. One user and small data: no need for finer subscriptions. */
export function useStore() {
  const [, tick] = useReducer((n: number) => n + 1, 0);
  useEffect(() => { listeners.add(tick as () => void); return () => { listeners.delete(tick as () => void); }; }, []);
  return version;
}

// ---------- records ----------
const of = <T>(kind: Kind, ticker?: string) =>
  [...records.values()].filter((r) => r.kind === kind && !r.deleted && (ticker === undefined || r.ticker === ticker)) as Rec<T>[];

export const stocks = () => of<StockData>('stock');
export const stock = (t: string) => stocks().find((r) => r.ticker === t);
export const notes = (t: string) => of<NoteData>('note', t).sort((a, b) => b.data.createdAt - a.data.createdAt);
export const plan = (t: string) => of<PlanData>('plan', t)[0];
export const trades = (t: string) => of<TradeData>('trade', t);
export const positionOf = (t: string) => computePosition(trades(t).map((r) => r.data));
export const stateLog = (t: string) => of<StateData>('state', t).sort((a, b) => b.data.at - a.data.at);
export const stateDefs = () => (records.get('setting:states')?.data as StateDef[] | undefined) ?? DEFAULT_STATES;
export const stateOf = (t: string) => { const now = stateLog(t)[0]; return now && stateDefs().find((s) => s.id === now.data.state); };
/** The newer of what a person asked for here and what arrived with the market data. */
export const briefOf = (t: string): Brief | null => {
  const own = of<Brief>('brief', t)[0]?.data, ready = app.ready[t];
  return own && (!ready || own.writtenAt >= ready.writtenAt) ? own : ready ?? null;
};
export const allRecords = () => [...records.values()].filter((r) => !r.deleted);

const newId = (kind: Kind) => `${kind}:${crypto.randomUUID()}`;
export function put<T>(kind: Kind, ticker: string | null, data: T, id = newId(kind)): string {
  commit([{ id, kind, ticker, data, updatedAt: Date.now(), deleted: false }]);
  return id;
}
/** Deletes now and returns the undo. */
export function remove(ids: string[]): () => void {
  const gone = ids.map((id) => records.get(id)).filter((r): r is Rec => Boolean(r && !r.deleted));
  commit(gone.map((r) => ({ ...r, deleted: true, updatedAt: Date.now() })));
  return () => commit(gone.map((r) => ({ ...r, updatedAt: Date.now() })));
}
export const removeStock = (t: string) => remove(allRecords().filter((r) => r.ticker === t).map((r) => r.id));
export function restore(items: Rec[]) { commit(items.map((r) => ({ ...r, updatedAt: Date.now(), deleted: false }))); }

function commit(items: Rec[]) {
  for (const r of items) { records.set(r.id, r); pending.set(r.id, r); }
  app.save = 'saving';
  keepPending();
  emit();
  schedule(500);
}

// Unsent writing also sits in the browser, so a dropped connection or a closed tab loses nothing.
function keepPending() {
  try { localStorage.setItem(PENDING, JSON.stringify([...pending.values()])); } catch { /* storage full or blocked */ }
}
let timer = 0, sending = false;
function schedule(ms: number) { clearTimeout(timer); timer = window.setTimeout(flush, ms); }
export async function flush() {
  if (sending || !pending.size || app.phase !== 'ready') return;
  sending = true;
  const batch = [...pending.values()];
  try {
    await backend.save(batch);
    for (const r of batch) if (pending.get(r.id) === r) pending.delete(r.id);
    app.save = pending.size ? 'saving' : 'saved';
    keepPending();
    if (pending.size) schedule(300);
  } catch (e) {
    app.save = 'failed';
    if (e instanceof ApiError && e.code === 'signed_out') app.phase = 'login';
    schedule(8000);
  } finally { sending = false; emit(); }
}

export async function start() {
  try {
    const loaded = await backend.load((items, own) => {
      if (own) return commit(items);
      // Another device wrote: take what is newer than what is here.
      const fresh = items.filter((r) => r.updatedAt > (records.get(r.id)?.updatedAt ?? 0));
      if (!fresh.length) return;
      const before = new Set(stocks().map((r) => r.ticker));
      fresh.forEach((r) => records.set(r.id, r));
      emit();
      if (stocks().some((r) => !before.has(r.ticker))) { refreshQuotes(); loadAll(); }
    });
    records.clear();
    loaded.forEach((r) => records.set(r.id, r));
    try { (JSON.parse(localStorage.getItem(PENDING) ?? '[]') as Rec[]).forEach((r) => pending.set(r.id, r)); } catch { /* nothing kept */ }
    pending.forEach((r) => { if (r.updatedAt >= (records.get(r.id)?.updatedAt ?? 0)) records.set(r.id, r); });
    app.phase = 'ready';
    emit();
    flush();
    refreshQuotes();
    loadAll();
  } catch (e) {
    app.why = e instanceof ApiError ? e.code : 'server';
    app.phase = e instanceof ApiError && ['signed_out', 'no_password'].includes(e.code) ? 'login' : 'offline';
    emit();
  }
}

// ---------- market data ----------
export async function refreshQuotes(only?: string) {
  const list = only ? [only] : stocks().map((r) => r.ticker!);
  if (!list.length || app.phase !== 'ready') return;
  try {
    app.quotes = { ...app.quotes, ...(await backend.quotes(list, Boolean(only))) };
    app.quoteError = null;
  } catch (e) { app.quoteError = e instanceof ApiError ? e.code : 'server'; }
  emit();
}

const loadingBars = new Set<string>();
export async function loadBars(t: string, force = false) {
  if (loadingBars.has(t) || (app.bars[t] && !force)) return;
  loadingBars.add(t);
  try {
    app.bars[t] = await backend.bars(t);
    delete app.barErrors[t];
  } catch (e) { app.barErrors[t] = e instanceof ApiError ? e.code : 'server'; }
  loadingBars.delete(t);
  emit();
}
async function loadAllBars(force = false) {
  for (const r of stocks()) await loadBars(r.ticker!, force);
  // The free history source answers 8 stocks a minute, so a long first load finishes in rounds.
  if (stocks().some((r) => app.barErrors[r.ticker!] === 'source_busy')) setTimeout(() => loadAllBars(), 61_000);
}

const loadingInfo = new Set<string>();
/** News, analysts and dates; the report and ready texts too when `deep`. */
export async function loadInfo(t: string, deep = false) {
  const key = t + deep;
  if (loadingInfo.has(key)) return;
  loadingInfo.add(key);
  try {
    if (!app.info[t]) app.info[t] = await backend.info(t);
    delete app.infoErrors[t];
  } catch (e) { app.infoErrors[t] = e instanceof ApiError ? e.code : 'server'; }
  emit();
  if (app.ready[t] === undefined) { app.ready[t] = await backend.brief(t).catch(() => null); emit(); }
  if (deep) {
    if (app.reports[t] === undefined) {
      try { app.reports[t] = await backend.report(t, app.info[t]?.filing?.filed ?? null); delete app.reportErrors[t]; }
      catch (e) { app.reportErrors[t] = e instanceof ApiError ? e.code : 'server'; }
      emit();
    }
    app.pictures[t] ??= await backend.pictures(t).catch(() => ({}));
    emit();
  }
  loadingInfo.delete(key);
}
async function loadAll() {
  loadAllBars();
  for (const r of stocks()) await loadInfo(r.ticker!);
  // Pictures last: they are the heaviest part and nothing waits for them.
  for (const r of stocks()) app.pictures[r.ticker!] ??= await backend.pictures(r.ticker!).catch(() => ({}));
  emit();
}

/** Daily candles with the live price on the last one. */
export function liveBars(t: string): Bar[] { return withQuote(app.bars[t]?.rows ?? [], app.quotes[t]); }
export function priceOf(t: string): number | null { return app.quotes[t]?.price ?? app.bars[t]?.rows.at(-1)?.[4] ?? null; }
export function changeOf(t: string): number | null {
  const q = app.quotes[t];
  if (q?.prevClose) return (q.price / q.prevClose - 1) * 100;
  const two = app.bars[t]?.rows.slice(-2);
  return two?.length === 2 ? (two[1][4] / two[0][4] - 1) * 100 : null;
}

/** The price as it is quoted: dollars, points or percent. */
export const priceText = (t: string, v: number) => priceIn(t, stock(t)?.data.market, v);
/** Today's change. A yield moves in percentage points, everything else in percent. */
export function changeText(t: string): string | null {
  const c = changeOf(t), q = app.quotes[t];
  if (c == null) return null;
  return isYield(t) && q ? `${q.price >= q.prevClose ? '+' : '-'}${Math.abs(q.price - q.prevClose).toFixed(2)}` : pct(c);
}

/** What stocks are measured against. */
export const MARKET = backend.page ? 'SPX' : 'SPY';

let loadingWorld = false;
export async function loadWorld() {
  if (loadingWorld || app.world || !backend.world) return;
  loadingWorld = true; app.worldError = '';
  try { app.world = await backend.world(); emit(); app.worldPictures = (await backend.worldPictures?.().catch(() => ({}))) ?? {}; }
  catch (e) { app.worldError = e instanceof ApiError ? e.code : 'server'; }
  loadingWorld = false; emit();
}
const TITLES = 'stocks-titles-v1';
let titles: Record<string, string> = {};
try { titles = JSON.parse(localStorage.getItem(TITLES) ?? '{}'); } catch { /* none kept */ }
export const titleOf = (n: { url: string; he?: string }) => n.he ?? titles[n.url];
/** Asks Claude for Hebrew headlines and keeps the newest few hundred in the browser. */
export async function translateTitles(list: { url: string; title: string }[]) {
  const he = await backend.translate!(list.map((n) => n.title));
  titles = Object.fromEntries([...list.map((n, i) => [n.url, he[i]] as const).filter((x) => x[1]), ...Object.entries(titles)].slice(0, 600));
  try { localStorage.setItem(TITLES, JSON.stringify(titles)); } catch { /* only for this visit then */ }
  emit();
}

/** Keeps prices moving while the page is on screen: every 15 seconds for an open stock, every minute for the rest. */
export function watch(getOpen: () => string | null) {
  let n = 0;
  const run = () => {
    if (backend.page || document.hidden || app.phase !== 'ready') return;
    n++;
    const open = getOpen();
    if (marketOpen(Date.now())) { if (n % 4 === 0) refreshQuotes(); else if (open) refreshQuotes(open); }
    else if (n % 40 === 0) refreshQuotes();
    if (n % 120 === 0) loadAllBars(true);
  };
  setInterval(run, 15_000);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush(); else { flush(); refreshQuotes(); }
  });
  addEventListener('online', flush);
}
