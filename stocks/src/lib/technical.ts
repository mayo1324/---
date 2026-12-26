import { sma } from './market.ts';
import type { Bar } from './types.ts';

/** Average True Range by Wilder: the usual size of a day's move, gaps included. */
export function atr(rows: Bar[], size = 14): number | null {
  if (rows.length < size + 1) return null;
  const tr = rows.slice(1).map((r, i) => Math.max(r[2] - r[3], Math.abs(r[2] - rows[i][4]), Math.abs(r[3] - rows[i][4])));
  let a = tr.slice(0, size).reduce((s, x) => s + x, 0) / size;
  for (const x of tr.slice(size)) a = (a * (size - 1) + x) / size;
  return a;
}

/** Relative Strength Index by Wilder, 0 to 100. */
export function rsi(rows: Bar[], size = 14): number | null {
  if (rows.length < size + 1) return null;
  const d = rows.slice(1).map((r, i) => r[4] - rows[i][4]);
  let up = 0, down = 0;
  d.forEach((x, i) => {
    const u = Math.max(x, 0), w = Math.max(-x, 0);
    if (i < size) { up += u / size; down += w / size; } else { up = (up * (size - 1) + u) / size; down = (down * (size - 1) + w) / size; }
  });
  return up + down === 0 ? 50 : (100 * up) / (up + down);
}

export interface Technical {
  close: number;
  atr: number | null; atrPct: number | null;
  /** Today's range in ATRs. */
  range: number | null;
  /** Percent from each average, and whether that average rose over the last 20 trading days. */
  averages: { size: number; value: number; off: number; rising: boolean | null }[];
  rsi: number | null;
  /** Last full volume, its 50 day average, their ratio, and the money that changes hands on an average day. */
  volume: { last: number; usual: number; ratio: number; money: number } | null;
  /** Highest high and lowest low of the 20 days before the last one. */
  high20: number; low20: number;
  high52: number; low52: number;
  moves: { label: string; pct: number }[];
  /** Percent better or worse than the S&P 500 over three months. */
  against: number | null;
}

const back = (rows: Bar[], date: string) => rows.findLast((r) => r[0] <= date);
const shift = (iso: string, months: number) => {
  const d = new Date(iso + 'T00:00:00Z'), day = d.getUTCDate();
  d.setUTCDate(1); d.setUTCMonth(d.getUTCMonth() - months);
  d.setUTCDate(Math.min(day, new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate()));
  return d.toISOString().slice(0, 10);
};

/** Everything here is arithmetic on daily candles. Null below 21 candles. */
export function technical(rows: Bar[], market?: Bar[]): Technical | null {
  if (rows.length < 21) return null;
  const last = rows.at(-1)!, close = last[4], a = atr(rows), year = rows.filter((r) => r[0] > shift(last[0], 12)), before = rows.slice(-21, -1);
  // A volume the source has not reported yet is skipped, and one with no volume at all (an index) has none to show.
  const vol = rows.filter((r) => r[5]), lately = vol.slice(-51, -1), usual = lately.reduce((s, r) => s + r[5]!, 0) / (lately.length || 1);
  const from = (set: Bar[], date: string) => { const b = set[0]?.[0] <= date ? back(set, date) : undefined; return b ? (set.at(-1)![4] / b[4] - 1) * 100 : null; };
  const three = shift(last[0], 3), own = from(rows, three), them = market?.length ? from(market.filter((r) => r[0] <= last[0]), three) : null;
  const dates: [string, string][] = [['שבוע', new Date(Date.parse(last[0]) - 7 * 864e5).toISOString().slice(0, 10)], ['חודש', shift(last[0], 1)], ['3 חודשים', three], ['מתחילת השנה', `${Number(last[0].slice(0, 4)) - 1}-12-31`], ['שנה', shift(last[0], 12)]];
  return {
    close, atr: a, atrPct: a == null ? null : (a / close) * 100, range: a ? (last[2] - last[3]) / a : null,
    averages: [20, 50, 150, 200].flatMap((size) => { const s = sma(rows, size), v = s.at(-1)?.value, old = s.at(-21)?.value; return v ? [{ size, value: v, off: (close / v - 1) * 100, rising: old == null ? null : v > old }] : []; }),
    rsi: rsi(rows),
    volume: lately.length >= 20 ? { last: vol.at(-1)![5]!, usual, ratio: vol.at(-1)![5]! / usual, money: lately.reduce((s, r) => s + r[5]! * r[4], 0) / lately.length } : null,
    high20: Math.max(...before.map((r) => r[2])), low20: Math.min(...before.map((r) => r[3])),
    high52: Math.max(...year.map((r) => r[2])), low52: Math.min(...year.map((r) => r[3])),
    moves: dates.flatMap(([label, d]) => { const p = from(rows, d); return p == null ? [] : [{ label, pct: p }]; }),
    against: own != null && them != null ? own - them : null,
  };
}

/** How many shares fit a loss the person is ready to take. Whole shares, never more than asked. */
export function sizeFor(risk: number, entry: number, stop: number) {
  const each = entry - stop;
  if (!(risk > 0) || !(entry > 0) || !(stop > 0) || each <= 0) return null;
  const shares = Math.floor(risk / each + 1e-9);
  return { shares, cost: shares * entry, each, loss: shares * each, pct: (each / entry) * 100 };
}
