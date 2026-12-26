import type { Amount, Quarter, Report } from './types.ts';

interface Fact { start?: string; end: string; val: number; filed: string; form: string }
export interface Facts { facts?: Record<string, Record<string, { units: Record<string, Fact[]> }>> }

const days = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / 864e5;
const TAGS = {
  revenue: ['Revenues', 'RevenueFromContractWithCustomerExcludingAssessedTax', 'RevenueFromContractWithCustomerIncludingAssessedTax', 'SalesRevenueNet', 'RevenuesNetOfInterestExpense'],
  income: ['NetIncomeLoss', 'NetIncomeLossAvailableToCommonStockholdersBasic', 'ProfitLoss'],
  cash: ['NetCashProvidedByUsedInOperatingActivities', 'NetCashProvidedByUsedInOperatingActivitiesContinuingOperations'],
  spend: ['PaymentsToAcquirePropertyPlantAndEquipment', 'PaymentsToAcquireProductiveAssets'],
  gross: ['GrossProfit'],
  operating: ['OperatingIncomeLoss'],
};

/** Quarter values by end date. Companies report year to date and full years, so missing quarters come from subtraction. */
export function quarterly(facts: Fact[]): Map<string, number> {
  const latest = new Map<string, Fact>();
  for (const f of facts) {
    if (!f.start) continue;
    const k = f.start + '|' + f.end, had = latest.get(k);
    if (!had || f.filed >= had.filed) latest.set(k, f);
  }
  const out = new Map<string, number>(), byStart = new Map<string, Fact[]>();
  for (const f of latest.values()) {
    if (days(f.start!, f.end) > 75 && days(f.start!, f.end) < 105) out.set(f.end, f.val);
    byStart.set(f.start!, [...(byStart.get(f.start!) ?? []), f]);
  }
  for (const list of byStart.values()) {
    list.sort((a, b) => a.end.localeCompare(b.end));
    for (let i = 1; i < list.length; i++) {
      const gap = days(list[i - 1].end, list[i].end);
      if (gap > 75 && gap < 105 && !out.has(list[i].end)) out.set(list[i].end, list[i].val - list[i - 1].val);
    }
  }
  // Some file the first nine months only as three quarters: the fourth is the year without them.
  for (const y of latest.values()) {
    if (days(y.start!, y.end) < 350 || days(y.start!, y.end) > 380 || out.has(y.end)) continue;
    const inside = [...out].filter(([end]) => end > y.start! && days(end, y.end) > 60);
    if (inside.length === 3) out.set(y.end, y.val - inside.reduce((s, q) => s + q[1], 0));
  }
  return out;
}

export function buildReport(raw: Facts): Report | null {
  const gaap = raw.facts?.['us-gaap'] ?? {};
  const facts = (tag: string) => Object.values(gaap[tag]?.units ?? {})[0] ?? [];
  const flow = (tags: string[]) => {
    // A company that changed its tag keeps its older quarters: newer tags win where both exist.
    const all = tags.map((t) => quarterly(facts(t))).filter((m) => m.size)
      .sort((a, b) => ([...a.keys()].sort().at(-1)! < [...b.keys()].sort().at(-1)! ? -1 : 1));
    return new Map(all.flatMap((m) => [...m]));
  };
  const revenue = flow(TAGS.revenue), income = flow(TAGS.income), cash = flow(TAGS.cash), spend = flow(TAGS.spend), gross = flow(TAGS.gross), operating = flow(TAGS.operating);
  const ends = [...new Set([...revenue.keys(), ...income.keys()])].sort().slice(-8);
  if (!ends.length) return null;
  const v = (m: Map<string, number>, e: string) => m.get(e) ?? null;
  const quarters: Quarter[] = ends.map((end) => {
    const c = v(cash, end), s = v(spend, end);
    return { end, revenue: v(revenue, end), income: v(income, end), cash: c, free: c != null && s != null ? c - s : null, gross: v(gross, end), operating: v(operating, end) };
  });

  const last = ends.at(-1)!;
  const at = (tag: string, end: string) => facts(tag).filter((f) => !f.start && Math.abs(days(f.end, end)) < 12).sort((a, b) => a.filed.localeCompare(b.filed)).at(-1)?.val ?? null;
  const yearAgo = (end: string) => new Date(Date.parse(end) - 365 * 864e5).toISOString().slice(0, 10);
  const amount = (read: (end: string) => number | null): Amount | null => { const now = read(last); return now == null ? null : { now, before: read(yearAgo(last)) }; };
  const debtAt = (end: string) => {
    const long = at('LongTermDebtNoncurrent', end);
    if (long != null) return long + (at('DebtCurrent', end) ?? at('LongTermDebtCurrent', end) ?? 0);
    const whole = at('LongTermDebtAndCapitalLeaseObligationsIncludingCurrentMaturities', end) ?? at('LongTermDebt', end);
    if (whole != null) return whole;
    const lease = at('LongTermDebtAndCapitalLeaseObligations', end);
    return lease == null ? null : lease + (at('DebtCurrent', end) ?? at('LongTermDebtAndCapitalLeaseObligationsCurrent', end) ?? 0);
  };
  const filed = [...facts('NetIncomeLoss'), ...facts('ProfitLoss')].filter((f) => f.end === last).map((f) => f.filed).sort()[0] ?? last;
  return {
    quarters, filed,
    cash: amount((e) => at('CashAndCashEquivalentsAtCarryingValue', e) ?? at('CashCashEquivalentsRestrictedCashAndRestrictedCashEquivalents', e)),
    debt: amount(debtAt), inventory: amount((e) => at('InventoryNet', e)),
  };
}

/** The same quarter a year earlier; fiscal years can move a few days. */
export function yearBefore(r: Report, q: Quarter): Quarter | undefined {
  return r.quarters.find((x) => Math.abs(days(x.end, q.end) - 365) < 21);
}
export const growth = (now: number | null | undefined, before: number | null | undefined) =>
  now == null || before == null || before <= 0 ? null : (now / before - 1) * 100;

export interface Change { better: boolean; label: string; from: number; to: number; kind: 'money' | 'margin' }
/** What moved by more than a rounding against the same quarter last year. Arithmetic only, no opinion. */
export function changes(r: Report): Change[] {
  const q = r.quarters.at(-1)!, b = yearBefore(r, q), out: Change[] = [];
  const money = (label: string, to: number | null | undefined, from: number | null | undefined, upIsGood = true) => {
    if (to == null || from == null || Math.abs(to - from) < Math.abs(from) * 0.02) return;
    out.push({ better: to > from === upIsGood, label, from, to, kind: 'money' });
  };
  const margin = (label: string, k: 'gross' | 'operating' | 'income') => {
    if (!q.revenue || !b?.revenue || q[k] == null || b[k] == null) return;
    const to = (q[k]! / q.revenue) * 100, from = (b[k]! / b.revenue) * 100;
    if (Math.abs(to - from) >= 0.5) out.push({ better: to > from, label, from, to, kind: 'margin' });
  };
  if (b) {
    money('הכנסות', q.revenue, b.revenue); money('רווח נקי', q.income, b.income); money('תזרים מפעילות', q.cash, b.cash);
    margin('רווח גולמי מההכנסות', 'gross'); margin(q.operating != null ? 'רווח תפעולי מההכנסות' : 'רווח נקי מההכנסות', q.operating != null ? 'operating' : 'income');
  }
  money('חוב', r.debt?.now, r.debt?.before, false); money('מזומן', r.cash?.now, r.cash?.before);
  return out;
}
/** Quarterly reports come within about six months of the last one, or something is missing. */
export const reportOld = (r: Report, now = Date.now()) => now - Date.parse(r.quarters.at(-1)!.end) > 170 * 864e5;
