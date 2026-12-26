import { describe, expect, it } from 'vitest';
import { atr, rsi, sizeFor, technical } from '../src/lib/technical.ts';
import type { Bar } from '../src/lib/types.ts';

const date = (i: number) => new Date(Date.UTC(2025, 0, 1) + i * 864e5).toISOString().slice(0, 10);
const make = (n: number, f: (i: number) => number, v = 1000): Bar[] => Array.from({ length: n }, (_, i) => { const c = f(i); return [date(i), c, c + 1, c - 1, c, v]; });

describe('trade facts', () => {
  it('a steady day range is the ATR, and a gap counts', () => {
    expect(atr(make(40, () => 100))).toBeCloseTo(2, 10);
    const gap = make(15, () => 100); gap[14] = [date(14), 110, 111, 109, 110, 1];
    expect(atr(gap)).toBeCloseTo((13 * 2 + 11) / 14, 10);
    expect(atr(make(14, () => 100))).toBeNull();
  });
  it('smooths the ATR the way Wilder did', () => {
    const r = make(16, () => 100); r[15] = [date(15), 100, 105, 95, 100, 1];
    expect(atr(r)).toBeCloseTo((2 * 13 + 10) / 14, 10);
  });
  it('RSI is 100 when it only rises, 0 when it only falls, 50 when flat', () => {
    expect([rsi(make(30, (i) => 100 + i)), rsi(make(30, (i) => 100 - i)), rsi(make(30, () => 9))]).toEqual([100, 0, 50]);
  });
  it('reads averages, volume and ranges from the candles', () => {
    const rows = make(400, (i) => 100 + i); rows[399][5] = 3000;
    const t = technical(rows, make(400, () => 50))!;
    expect(t.averages.map((a) => a.size)).toEqual([20, 50, 150, 200]);
    expect(t.averages[2].value).toBeCloseTo(499 - 74.5, 8); expect(t.averages[2].rising).toBe(true);
    expect(t.volume!.ratio).toBeCloseTo(3, 8);
    expect([t.high20, t.low20, t.high52]).toEqual([499, 478, 500]);
    expect(t.against).toBeCloseTo(t.moves[2].pct, 8);
  });
  it('leaves out what a short or volumeless history cannot tell', () => {
    const t = technical(make(60, () => 10, 0))!;
    expect([t.volume, t.against, t.averages.length, t.moves.some((m) => m.label === 'שנה')]).toEqual([null, null, 2, false]);
    expect(technical(make(10, () => 10))).toBeNull();
  });
  it('sizes a position to the loss, rounding down', () => {
    expect(sizeFor(100, 50, 47)).toMatchObject({ shares: 33, cost: 1650, loss: 99 });
    expect([sizeFor(100, 50, 50), sizeFor(100, 50, 60), sizeFor(0, 50, 40)]).toEqual([null, null, null]);
  });
});
