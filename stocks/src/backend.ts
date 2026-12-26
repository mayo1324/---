import type { Bars, Profile, Quote, Rec, SearchHit } from './lib/types.ts';

export class ApiError extends Error {
  constructor(public code: string) { super(code); }
}

export interface Backend {
  demo: boolean;
  login(password: string): Promise<void>;
  logout(): Promise<void>;
  load(): Promise<Rec[]>;
  save(items: Rec[]): Promise<void>;
  putImage(id: string, blob: Blob): Promise<void>;
  imageUrl(id: string): string;
  search(q: string): Promise<SearchHit[]>;
  profile(ticker: string): Promise<Profile>;
  quotes(tickers: string[], live: boolean): Promise<Record<string, Quote>>;
  bars(ticker: string): Promise<Bars>;
}
