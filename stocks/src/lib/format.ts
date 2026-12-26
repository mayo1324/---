const n = (v: number, d: number) => Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const sign = (v: number, d: number) => (Number(v.toFixed(d)) === 0 ? '' : v > 0 ? '+' : '-');

export const usd = (v: number) => `${v < 0 ? '-' : ''}$${n(v, 2)}`;
export const usdSigned = (v: number) => `${sign(v, 2)}$${n(v, 2)}`;
export const pct = (v: number, d = 2) => `${sign(v, d)}${n(v, d)}%`;
export const pctPlain = (v: number) => `${n(v, 1)}%`;
export const qty = (v: number) => v.toLocaleString('en-US', { maximumFractionDigits: 8 });
export const compact = (v: number) => v.toLocaleString('en-US', { notation: 'compact', maximumFractionDigits: 1 });

/** 24.12.26 */
export function day(d: string | number): string {
  const iso = typeof d === 'string' ? d : localDate(new Date(d));
  const [y, m, dd] = iso.split('-');
  return `${Number(dd)}.${Number(m)}.${y.slice(2)}`;
}
export function localDate(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export const clock = (ms: number) => new Date(ms).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
/** Reads "1,234.5" or "1234.5"; null for anything that is not a plain non-negative number. */
export function parseNum(s: string): number | null {
  const t = s.trim().replace(/,(?=\d{3}(\D|$))/g, '');
  return /^(\d+(\.\d*)?|\.\d+)$/.test(t) ? Number(t) : null;
}
