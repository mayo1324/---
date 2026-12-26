import type { Bar, Quote } from './types.ts';

const nyFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/New_York', hourCycle: 'h23', weekday: 'short',
  year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
});

export function newYork(ms: number) {
  const p = Object.fromEntries(nyFormat.formatToParts(ms).map((x) => [x.type, x.value]));
  return {
    date: `${p.year}-${p.month}-${p.day}`,
    minutes: Number(p.hour) * 60 + Number(p.minute),
    weekend: p.weekday === 'Sat' || p.weekday === 'Sun',
  };
}

const OPEN = 9 * 60 + 30, CLOSE = 16 * 60;

/** Regular hours. Holidays are not known here: quote timestamps reveal them. */
export function marketOpen(ms: number): boolean {
  const n = newYork(ms);
  return !n.weekend && n.minutes >= OPEN && n.minutes < CLOSE;
}

/** Is a history fetched at `fetchedAt` still good at `now`? */
export function barsFresh(fetchedAt: number, now: number): boolean {
  if (marketOpen(now)) return now - fetchedAt < 30 * 60_000;
  // Closed: good if nothing traded since the fetch. Allow 20 minutes for the final close to settle.
  for (let t = fetchedAt; t < now; t += 10 * 60_000) {
    const n = newYork(t);
    if (!n.weekend && n.minutes >= OPEN && n.minutes < CLOSE + 20) return false;
  }
  return true;
}

/** Put the live price on the last candle, or open today's candle. */
export function withQuote(rows: Bar[], q: Quote | undefined): Bar[] {
  if (!q || !rows.length) return rows;
  const date = newYork(q.at).date;
  const last = rows[rows.length - 1];
  if (date < last[0]) return rows;
  if (date === last[0]) {
    return [...rows.slice(0, -1), [date, last[1], Math.max(last[2], q.high), Math.min(last[3], q.low), q.price, last[5]]];
  }
  return [...rows, [date, q.open, q.high, q.low, q.price, null]];
}

export interface Point { date: string; value: number }

export function sma(rows: Bar[], size: number): Point[] {
  const out: Point[] = [];
  let sum = 0;
  rows.forEach((r, i) => {
    sum += r[4];
    if (i >= size) sum -= rows[i - size][4];
    if (i >= size - 1) out.push({ date: r[0], value: sum / size });
  });
  return out;
}

/** Percent distance of the last close from the 150 day average, or null when the history is too short. */
export function fromMa150(rows: Bar[]): number | null {
  const last = sma(rows, 150).at(-1);
  return last ? (rows[rows.length - 1][4] / last.value - 1) * 100 : null;
}

function monday(date: string): string {
  const d = new Date(date + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
}

/** Weekly candles, dated by the first trading day of the week. `at` maps a daily date to its candle. */
export function weekly(rows: Bar[]): Bar[] {
  const out: Bar[] = [];
  let key = '';
  for (const r of rows) {
    const k = monday(r[0]);
    if (k !== key) { out.push([...r]); key = k; continue; }
    const w = out[out.length - 1];
    w[2] = Math.max(w[2], r[2]);
    w[3] = Math.min(w[3], r[3]);
    w[4] = r[4];
    if (r[5] != null) w[5] = (w[5] ?? 0) + r[5];
  }
  return out;
}

/** The candle a trade belongs to: the last one that starts on or before it. */
export function candleFor(rows: Bar[], date: string): string | null {
  let found: string | null = null;
  for (const r of rows) { if (r[0] > date) break; found = r[0]; }
  return found;
}
