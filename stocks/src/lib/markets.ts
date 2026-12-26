/** Indices, yields, currencies and commodities: things on the list that are not a company or a fund. */
const DOLLARS = ['WTI', 'BRENT', 'NATGAS', 'GOLD', 'SILVER', 'COPPER', 'PLATINUM', 'BTC', 'ETH'];
export const RAW = 'סחורות וקריפטו';
const n = (v: number, d = 2) => Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

export function priceIn(ticker: string, market: string | undefined, v: number): string {
  const minus = v < 0 ? '-' : '';
  if (!market || DOLLARS.includes(ticker)) return `${minus}$${n(v)}`;
  if (isYield(ticker)) return `${minus}${n(v)}%`;
  return minus + n(v, Math.abs(v) >= 10_000 ? 0 : 2);
}
export const isYield = (t: string) => /^US\d+[YM]$/.test(t);
/** What to call it in a sentence. */
export const wordFor = (market: string | undefined, sector = '') => (!market ? (sector === 'קרן סל' ? 'הקרן' : 'המניה') : market === RAW ? 'המחיר' : market === 'ריבית ודולר' ? 'המספר' : 'המדד');
