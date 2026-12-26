import type { TradeData } from './types.ts';

export interface Position {
  qty: number;
  /** Average price per share, buy fees included. */
  avg: number;
  /** What the shares still held cost. */
  cost: number;
  realized: number;
  /** Cost of the shares already sold, the base for the realized percentage. */
  soldCost: number;
  openedOn: string | null;
  closedOn: string | null;
}

const clean = (n: number) => Math.round(n * 1e8) / 1e8;

export function sortTrades<T extends TradeData>(trades: T[]): T[] {
  // Within one day buys come first, so the order of typing cannot create a false short.
  return [...trades].sort((a, b) =>
    a.date.localeCompare(b.date) || (a.side === b.side ? a.createdAt - b.createdAt : a.side === 'buy' ? -1 : 1));
}

/** Average cost method. Buy fees raise the cost, sell fees lower the proceeds. Returns null if more is sold than held. */
export function computePosition(trades: TradeData[]): Position | null {
  let qty = 0, cost = 0, realized = 0, soldCost = 0;
  let openedOn: string | null = null, closedOn: string | null = null;
  for (const t of sortTrades(trades)) {
    if (t.side === 'buy') {
      if (qty === 0) { openedOn = t.date; closedOn = null; }
      qty = clean(qty + t.qty);
      cost += t.qty * t.price + t.fee;
    } else {
      if (t.qty > qty + 1e-8) return null;
      const part = (cost * t.qty) / qty;
      realized += t.qty * t.price - t.fee - part;
      soldCost += part;
      cost -= part;
      qty = clean(qty - t.qty);
      if (qty === 0) { cost = 0; closedOn = t.date; }
    }
  }
  return { qty, avg: qty ? cost / qty : 0, cost, realized, soldCost, openedOn, closedOn };
}

export function unrealized(p: Position, price: number) {
  const value = p.qty * price;
  const gain = value - p.cost;
  return { value, gain, pct: p.cost ? (gain / p.cost) * 100 : 0 };
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to + 'T00:00:00Z') - Date.parse(from + 'T00:00:00Z')) / 864e5);
}
