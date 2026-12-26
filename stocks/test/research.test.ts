import { describe, expect, it } from 'vitest';
import { briefPrompt, readBrief } from '../src/lib/brief.ts';
import { pickNews } from '../src/lib/news.ts';
import { unpackBars } from '../src/lib/pack.ts';
import { buildReport, changes, growth, quarterly, yearBefore } from '../src/lib/report.ts';
import type { Info, NewsItem } from '../src/lib/types.ts';

const f = (start: string | undefined, end: string, val: number, filed = end) => ({ start, end, val, filed, form: '10-Q' });
const item = (title: string, url: string, source = 'Blog', summary = ''): NewsItem => ({ title, url, source, summary, at: 1, image: null });

describe('reports', () => {
  it('derives quarters from year to date numbers', () => {
    const q = quarterly([f('2025-01-01', '2025-03-31', 10), f('2025-01-01', '2025-06-30', 25), f('2025-01-01', '2025-09-30', 45), f('2025-01-01', '2025-12-31', 70)]);
    expect([...q.values()]).toEqual([10, 15, 20, 25]);
  });
  it('takes the fourth quarter from the year when only quarters were filed', () => {
    const q = quarterly([f('2025-01-01', '2025-03-31', 10), f('2025-04-01', '2025-06-30', 15), f('2025-07-01', '2025-09-30', 20), f('2025-01-01', '2025-12-31', 70)]);
    expect(q.get('2025-12-31')).toBe(25);
  });
  it('uses the corrected number and compares with the same quarter last year', () => {
    const u = (l: unknown[]) => ({ units: { USD: l as never } });
    const r = buildReport({ facts: { 'us-gaap': {
      Revenues: u([f('2024-07-01', '2024-09-30', 100), f('2025-07-01', '2025-09-30', 110, '2025-10-20'), f('2025-07-01', '2025-09-30', 120, '2025-11-20')]),
      NetIncomeLoss: u([f('2024-07-01', '2024-09-30', 30), f('2025-07-01', '2025-09-30', 24)]),
      LongTermDebtNoncurrent: u([f(undefined, '2024-09-30', 50), f(undefined, '2025-09-30', 80)]),
    } } })!;
    const q = r.quarters.at(-1)!;
    expect(q.revenue).toBe(120);
    expect(growth(q.revenue, yearBefore(r, q)!.revenue)).toBeCloseTo(20);
    const c = Object.fromEntries(changes(r).map((x) => [x.label, x.better]));
    expect(c).toMatchObject({ הכנסות: true, 'רווח נקי': false, חוב: false });
  });
  it('gives no growth against a loss or a gap', () => { expect(growth(5, -3)).toBeNull(); expect(growth(5, null)).toBeNull(); });
});

describe('news', () => {
  it('drops law firm notices, other companies and repeats of one event', () => {
    const got = pickNews([
      item('Nvidia shares fall after export rules tighten', 'https://a', 'Reuters'), item('Nvidia shares fall as export rules tighten again', 'https://b'),
      item('NVDA investors who lost money: class action', 'https://c'), item('Ten gardening tips', 'https://d'), item('Nvidia opens a lab in Haifa', 'https://e'), item('Nvidia bad link', 'javascript:x'),
    ], 'NVDA', 'NVIDIA Corp');
    expect(got.map((n) => n.url).sort()).toEqual(['https://a', 'https://e']);
  });
});

describe('packed candles', () => {
  it('reads the differences back', () => {
    expect(unpackBars([20000, 10050, -50, 100, 150, 12, 1, 25, 0, 10, 20, 7])).toEqual([
      ['2024-10-04', 100, 101.5, 99, 100.5, 12000], ['2024-10-05', 100.75, 100.85, 100.55, 100.75, 7000]]);
  });
});

describe('briefs', () => {
  const info = { news: [item('A', 'https://a'), item('B', 'https://b')] } as Info;
  const good = { does: 'x', earns: 'y', moving: 'z', guidance: '', pros: ['1'], cons: ['2'], sources: [{ name: 'S', url: 'javascript:alert(1)', date: '2026-01-01' }, { name: 'S', url: 'https://s', date: 'soon' }], news: [{ i: 0, title: 'כותרת', what: 'w', why: 'y' }, { i: 9, title: 'no such' }] };
  it('keeps only safe links and known articles', () => {
    const b = readBrief(good, info, null)!;
    expect(b.sources).toEqual([{ name: 'S', url: 'https://s', date: '' }]);
    expect(Object.keys(b.news)).toEqual(['https://a']);
  });
  it('keeps a text written from the full article', () => {
    const had = readBrief(good, info, null)!; had.news['https://a'] = { title: 'full', what: '', why: '', basis: 'article' };
    expect(readBrief(good, info, had)!.news['https://a'].title).toBe('full');
  });
  it('rejects an empty or broken reply', () => { expect(readBrief('sorry', info, null)).toBeNull(); expect(readBrief({ does: 'x' }, info, null)).toBeNull(); });
  it('asks with public facts only', () => {
    expect(briefPrompt({ ticker: 'NVDA', name: 'NVIDIA', about: 'chips', info: null, report: null, search: false, today: '2026-12-26' })).toContain('NVDA');
  });
});
