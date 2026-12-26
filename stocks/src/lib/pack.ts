import type { Bar, Brief, Info, Report } from './types.ts';

/** One stock as scripts/market-pack.py writes it. */
export interface Packed { t: string; name: string; industry: string; about: string; logo: string | null; at: number; b: number[]; info: Info; report: Report | null; brief?: Brief }

/** Candles are stored as differences in cents: days since the last candle, close since the last close, then open, high and low against that close. */
export function unpackBars(b: number[]): Bar[] {
  const out: Bar[] = [];
  let day = 0, close = 0;
  for (let i = 0; i < b.length; i += 6) {
    day += b[i]; close += b[i + 1];
    out.push([new Date(day * 864e5).toISOString().slice(0, 10), (close + b[i + 2]) / 100, (close + b[i + 3]) / 100, (close - b[i + 4]) / 100, close / 100, b[i + 5] * 1000]);
  }
  return out;
}
