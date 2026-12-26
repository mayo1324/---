import { describe, expect, it } from 'vitest';
import { computePosition, daysBetween, unrealized } from '../src/lib/position.ts';
import { barsFresh, candleFor, fromMa150, marketOpen, sma, weekly, withQuote } from '../src/lib/market.ts';
import { parseNum, pct, usdSigned } from '../src/lib/format.ts';
import { sectorOf } from '../src/lib/sectors.ts';
import type { Bar, TradeData } from '../src/lib/types.ts';

let seq = 0;
const t = (side: 'buy' | 'sell', date: string, qty: number, price: number, fee = 0): TradeData => ({ side, date, qty, price, fee, createdAt: seq++ });
const bar = (date: string, c: number, v = 10): Bar => [date, c, c + 1, c - 1, c, v];

describe('position', () => {
  it('matches the worked example shown to the user', () => {
    const p = computePosition([t('buy', '2026-01-05', 10, 100, 1), t('buy', '2026-01-12', 5.5, 110, 1), t('sell', '2026-02-02', 6, 120, 1)])!;
    expect(p.qty).toBe(9.5);
    expect(p.avg).toBeCloseTo(103.6774, 4);
    expect(p.realized).toBeCloseTo(96.9355, 4);
    const u = unrealized(p, 115);
    expect(u.value).toBeCloseTo(1092.5, 6);
    expect(u.gain).toBeCloseTo(107.5645, 4);
    expect(u.pct).toBeCloseTo(10.9210, 3);
  });
  it('realized plus paper profit equals cash in minus cash out', () => {
    const p = computePosition([t('buy', '2026-01-05', 3.3333, 41.17, 0.35), t('sell', '2026-01-09', 1.1, 39.2, 0.35), t('buy', '2026-01-20', 0.0751, 44, 0)])!;
    const cash = -3.3333 * 41.17 - 0.35 + 1.1 * 39.2 - 0.35 - 0.0751 * 44;
    expect(p.realized + unrealized(p, 50).gain).toBeCloseTo(cash + p.qty * 50, 8);
  });
  it('a loss is a loss', () => {
    const p = computePosition([t('buy', '2026-01-05', 10, 50, 2)])!;
    expect(unrealized(p, 40).gain).toBeCloseTo(-102, 8);
  });
  it('closes cleanly with fractions, then opens a new holding with its own average and dates', () => {
    const closed = [t('buy', '2026-01-05', 0.1, 100), t('buy', '2026-01-06', 0.2, 100), t('sell', '2026-01-20', 0.3, 110)];
    const p = computePosition(closed)!;
    expect([p.qty, p.cost, p.closedOn]).toEqual([0, 0, '2026-01-20']);
    expect(p.realized).toBeCloseTo(3, 8);
    const again = computePosition([...closed, t('buy', '2026-03-01', 2, 80)])!;
    expect([again.avg, again.openedOn, again.closedOn]).toEqual([80, '2026-03-01', null]);
    expect(again.realized).toBeCloseTo(3, 8);
  });
  it('refuses to sell more than is held, and does not depend on typing order', () => {
    expect(computePosition([t('buy', '2026-01-05', 1, 10), t('sell', '2026-01-06', 1.5, 10)])).toBeNull();
    expect(computePosition([t('sell', '2026-01-04', 1, 10), t('buy', '2026-01-05', 1, 10)])).toBeNull();
    expect(computePosition([t('sell', '2026-01-05', 1, 12), t('buy', '2026-01-05', 1, 10)])!.realized).toBeCloseTo(2);
  });
  it('counts holding days across a clock change', () => expect(daysBetween('2026-03-20', '2026-04-02')).toBe(13));
});

describe('market', () => {
  it('knows New York hours in winter and summer', () => {
    expect(marketOpen(Date.parse('2026-12-23T14:29:00Z'))).toBe(false);
    expect(marketOpen(Date.parse('2026-12-23T14:30:00Z'))).toBe(true);
    expect(marketOpen(Date.parse('2026-07-01T13:30:00Z'))).toBe(true);
    expect(marketOpen(Date.parse('2026-12-26T16:00:00Z'))).toBe(false);
  });
  it('refetches history only after trading', () => {
    const fri = Date.parse('2026-12-18T21:30:00Z');
    expect(barsFresh(fri, Date.parse('2026-12-21T14:00:00Z'))).toBe(true);
    expect(barsFresh(fri, Date.parse('2026-12-21T22:00:00Z'))).toBe(false);
    expect(barsFresh(Date.parse('2026-12-18T20:50:00Z'), Date.parse('2026-12-19T10:00:00Z'))).toBe(false);
  });
  it('averages exactly 150 closes', () => {
    const rows = Array.from({ length: 151 }, (_, i) => bar(new Date(Date.UTC(2025, 0, 1 + i)).toISOString().slice(0, 10), i + 1));
    expect(sma(rows, 150).map((p) => p.value)).toEqual([75.5, 76.5]);
    expect(fromMa150(rows)).toBeCloseTo((151 / 76.5 - 1) * 100, 8);
    expect(fromMa150(rows.slice(0, 149))).toBeNull();
  });
  it('builds weeks from days and finds the candle of a trade', () => {
    const rows = [bar('2026-12-17', 10), bar('2026-12-18', 14), bar('2026-12-21', 9), bar('2026-12-22', 11)];
    const w = weekly(rows);
    expect(w).toEqual([['2026-12-17', 10, 15, 9, 14, 20], ['2026-12-21', 9, 12, 8, 11, 20]]);
    expect(rows[0]).toEqual(bar('2026-12-17', 10));
    expect(candleFor(w, '2026-12-20')).toBe('2026-12-17');
    expect(candleFor(w, '2026-12-01')).toBeNull();
  });
  it('puts the live price on today and never invents volume', () => {
    const rows = [bar('2026-12-22', 10), bar('2026-12-23', 11)];
    const q = { price: 13, prevClose: 11, open: 11.5, high: 13.5, low: 11, at: Date.parse('2026-12-24T15:00:00Z'), fetchedAt: 0 };
    expect(withQuote(rows, q).at(-1)).toEqual(['2026-12-24', 11.5, 13.5, 11, 13, null]);
    expect(withQuote(rows, { ...q, at: Date.parse('2026-12-23T15:00:00Z') })).toHaveLength(2);
    expect(withQuote(rows, { ...q, at: Date.parse('2026-12-21T15:00:00Z') })).toBe(rows);
  });
});

it('formats and reads numbers', () => {
  expect([usdSigned(-3), usdSigned(2.5), pct(-0.001), pct(1.234)]).toEqual(['-$3.00', '+$2.50', '0.00%', '+1.23%']);
  expect([parseNum('1,234.5'), parseNum('.5'), parseNum('1,5'), parseNum('-2'), parseNum('')]).toEqual([1234.5, 0.5, null, null, null]);
});
it('maps industries to Hebrew sectors', () =>
  expect(['Semiconductors', 'Aerospace & Defense', 'Banking', 'Beverages', 'Energy', 'Biotechnology', 'Zzz'].map(sectorOf))
    .toEqual(['שבבים', 'תעופה וביטחון', 'פיננסים', 'צריכה בסיסית', 'אנרגיה', 'בריאות', 'אחר']));
