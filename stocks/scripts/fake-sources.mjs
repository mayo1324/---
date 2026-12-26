// Stands in for Finnhub and Twelve Data in local tests, using page/data.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { unpackBars } from '../src/lib/pack.ts';
const stocks = Object.fromEntries([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((i) => JSON.parse(readFileSync(new URL(`../page/data/s/${i}.json`, import.meta.url)))).map((s) => [s.t, { ...s, rows: unpackBars(s.b) }]));
createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), s = stocks[u.searchParams.get('symbol')], q = (u.searchParams.get('q') ?? '').toLowerCase();
  const [prev, last] = s?.rows.slice(-2) ?? [];
  const out = u.pathname === '/time_series' ? (s ? { values: s.rows.toReversed().map(([datetime, ...r]) => Object.fromEntries([['datetime', datetime], ...['open', 'high', 'low', 'close', 'volume'].map((k, i) => [k, String(r[i])])])) } : { code: 404 })
    : u.pathname.endsWith('/search') ? { result: Object.entries(stocks).filter(([t, x]) => (t + x.name).toLowerCase().includes(q)).map(([symbol, x]) => ({ symbol, description: x.name.toUpperCase(), type: 'Common Stock' })) }
    : u.pathname.endsWith('/profile2') ? (s ? { name: s.name, finnhubIndustry: s.industry, logo: '' } : {})
    : s ? { c: last[4], pc: prev[4], o: last[1], h: last[2], l: last[3], t: s.at / 1000 } : { c: 0, t: 0 };
  res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(out));
}).listen(8798);
