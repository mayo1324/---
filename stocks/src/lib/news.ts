import type { NewsItem } from './types.ts';

const TRUSTED = /reuters|bloomberg|associated press|\bap\b|cnbc|wall street journal|wsj|financial times|barron|marketwatch|mt newswires|dow jones|new york times|business ?wire|pr newswire|globenewswire/i;
const NOISE = /class action|shareholder alert|law (firm|offices)|investors? (who|with) loss|deadline (alert|reminder)|market (size|forecast)/i;
const words = (s: string) => new Set(s.toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/).filter((w) => w.length > 3));

/** Keeps articles that are about this company, one per event, known outlets first among equals. */
export function pickNews(list: NewsItem[], ticker: string, name: string, max = 10): NewsItem[] {
  const short = name.replace(/,? (inc|corp|corporation|company|co|ltd|plc|holdings?|group|sa|nv)\b\.?.*$/i, '').replace(/^the /i, '').toLowerCase();
  const score = (n: NewsItem) => {
    const t = n.title.toLowerCase();
    return (t.includes(short) || new RegExp(`\\b${ticker.replace(/\W/g, '\\$&')}\\b`).test(n.title) ? 4 : n.summary.toLowerCase().includes(short) ? 1 : 0)
      + (TRUSTED.test(n.source) ? 2 : 0) + (n.image ? 0.5 : 0);
  };
  const out: { n: NewsItem; w: Set<string> }[] = [];
  const good = list.filter((n) => n.title && /^https?:\/\//.test(n.url) && !NOISE.test(n.title)).map((n) => ({ n, s: score(n) })).filter((x) => x.s >= 1)
    .sort((a, b) => b.s - a.s || b.n.at - a.n.at);
  for (const { n } of good) {
    const w = words(n.title);
    const twin = out.some((o) => { const both = [...w].filter((x) => o.w.has(x)).length; return both / Math.max(1, Math.min(w.size, o.w.size)) > 0.6; });
    if (!twin) out.push({ n, w });
    if (out.length === max) break;
  }
  return out.map((o) => o.n).sort((a, b) => b.at - a.at);
}
