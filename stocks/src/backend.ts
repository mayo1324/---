import type { Bars, Brief, Info, Profile, Quote, Rec, Report, SearchHit } from './lib/types.ts';

export class ApiError extends Error {
  constructor(public code: string) { super(code); }
}

export interface Backend {
  /** True for the private page on claude.ai, whose market data comes from files instead of live sources. */
  page: boolean;
  login(password: string): Promise<void>;
  logout(): Promise<void>;
  load(changed: (items: Rec[], own?: boolean) => void): Promise<Rec[]>;
  save(items: Rec[]): Promise<void>;
  /** Stores a photo and returns its id. */
  putImage(blob: Blob): Promise<string>;
  imageUrl(id: string): string;
  download(filename: string, data: Blob): Promise<void>;
  search(q: string): Promise<SearchHit[]>;
  profile(ticker: string): Promise<Profile>;
  quotes(tickers: string[], live: boolean): Promise<Record<string, Quote>>;
  bars(ticker: string): Promise<Bars>;
  info(ticker: string): Promise<Info>;
  report(ticker: string, filed: string | null): Promise<Report | null>;
  /** Text that came ready with the market data, if any. */
  brief(ticker: string): Promise<Brief | null>;
  /** Article pictures by address, where the article itself has only a remote one. */
  pictures(ticker: string): Promise<Record<string, string>>;
  /** Asks Claude for a fresh Hebrew text; missing where a scheduled run writes it instead. */
  write?(ticker: string, had: Brief | null): Promise<Brief>;
}
