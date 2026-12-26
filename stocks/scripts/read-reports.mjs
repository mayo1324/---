// Runs the site's own report arithmetic over a folder of SEC files, for market-pack.py.
import { readdirSync, readFileSync } from 'node:fs';
import { buildReport } from '../src/lib/report.ts';
const dir = process.argv[2], out = {};
for (const f of readdirSync(dir)) {
  try { const r = buildReport(JSON.parse(readFileSync(dir + '/' + f, 'utf8'))); if (r) out[f.slice(0, -5)] = r; } catch { /* a cut-off download: asked for again next time */ }
}
console.log(JSON.stringify(out));
