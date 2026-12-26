export type Kind = 'stock' | 'note' | 'plan' | 'state' | 'trade' | 'setting';

export interface Rec<T = unknown> {
  id: string;
  kind: Kind;
  ticker: string | null;
  data: T;
  updatedAt: number;
  deleted: boolean;
}

export interface StockData { name: string; sector: string; logo: string | null; addedAt: number }
export interface NoteData { body: string; images: string[]; createdAt: number }
export interface PlanData { body: string }
export interface StateData { state: string; at: number; price: number | null }
export interface TradeData { side: 'buy' | 'sell'; date: string; price: number; qty: number; fee: number; createdAt: number }
export interface StateDef { id: string; name: string; about: string }

/** [date, open, high, low, close, volume]. Volume is null when the source has not reported it yet. */
export type Bar = [string, number, number, number, number, number | null];
export interface Bars { rows: Bar[]; fetchedAt: number; stale: boolean }
export interface Quote { price: number; prevClose: number; open: number; high: number; low: number; at: number; fetchedAt: number }
export interface SearchHit { ticker: string; name: string }
export interface Profile { ticker: string; name: string; industry: string; logo: string | null }

export const DEFAULT_STATES: StateDef[] = [
  { id: 'broken', name: 'שבורה', about: 'ירדה חזק ועדיין עושה שפלים חדשים' },
  { id: 'smiling', name: 'מחייכת', about: 'הפסיקה לרדת, התייצבה ומתעגלת למעלה' },
  { id: 'moving', name: 'מתחילה תנועה', about: 'פרצה את אזור ההתייצבות במחזור גבוה' },
];
