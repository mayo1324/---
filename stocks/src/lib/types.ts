export type Kind = 'stock' | 'note' | 'plan' | 'state' | 'trade' | 'setting' | 'brief';

export interface Rec<T = unknown> {
  id: string;
  kind: Kind;
  ticker: string | null;
  data: T;
  updatedAt: number;
  deleted: boolean;
}

export interface StockData { name: string; sector: string; logo: string | null; addedAt: number; market?: string }
export interface NoteData { body: string; images: string[]; createdAt: number }
export interface PlanData { body: string }
export interface StateData { state: string; at: number; price: number | null }
export interface TradeData { side: 'buy' | 'sell'; date: string; price: number; qty: number; fee: number; createdAt: number }
export interface StateDef { id: string; name: string; about: string }

/** [date, open, high, low, close, volume]. Volume is null when the source has not reported it yet. */
export type Bar = [string, number, number, number, number, number | null];
export interface Bars { rows: Bar[]; fetchedAt: number; stale: boolean }
export interface Quote { price: number; prevClose: number; open: number; high: number; low: number; at: number; fetchedAt: number }
export interface SearchHit { ticker: string; name: string; group?: string }
export interface Profile { ticker: string; name: string; industry: string; logo: string | null }

export interface NewsItem { title: string; source: string; at: number; summary: string; url: string; image: string | null }
/** World news: `he` is a Hebrew headline written ahead. */
export interface WorldItem extends NewsItem { topic: string; he?: string; /** An opinion column, shown after plain reporting. */ c?: 1 }
export interface World { at: number; news: WorldItem[] }
export interface Basket { source: string; top: { t: string; name: string; pct: number }[]; sectors: [string, number][] }
export interface Info {
  news: NewsItem[];
  /** Dollars, percents and multiples as the source gives them; null when it has none. */
  numbers: { marketCap: number | null; pe: number | null; dividend: number | null; beta: number | null; high52: number | null; low52: number | null };
  ratings: { buy: number; hold: number; sell: number } | null;
  surprises: { period: string; actual: number; estimate: number }[];
  next: { date: string; eps: number | null } | null;
  filing: { cik: string; filed: string; form: string; url: string } | null;
  fetchedAt: number;
  /** For an index or a fund: what it is, and what a fund that follows it holds. */
  what?: string; basket?: Basket | null;
}
export interface Quarter { end: string; revenue: number | null; income: number | null; cash: number | null; free: number | null; gross: number | null; operating: number | null }
export interface Report { quarters: Quarter[]; cash: Amount | null; debt: Amount | null; inventory: Amount | null; filed: string; currency?: string }
export interface Amount { now: number; before: number | null }

/** Hebrew text written by Claude outside the site and stored here. */
export interface Brief {
  does: string; earns: string; moving: string; guidance: string;
  pros: string[]; cons: string[];
  sources: { name: string; url: string; date: string }[];
  /** By article address. `basis` says whether the whole article was read or only its headline. */
  news: Record<string, { title: string; what: string; why: string; basis: 'article' | 'headline' }>;
  writtenAt: number;
}

export const DEFAULT_STATES: StateDef[] = [
  { id: 'broken', name: 'שבורה', about: 'ירדה חזק ועדיין עושה שפלים חדשים' },
  { id: 'smiling', name: 'מחייכת', about: 'הפסיקה לרדת, התייצבה ומתעגלת למעלה' },
  { id: 'moving', name: 'מתחילה תנועה', about: 'פרצה את אזור ההתייצבות במחזור גבוה' },
];
