/* node _tools/render.js : renders assets/pen.webp. LIBS=<folder with three.min.js> if the CDN is blocked. */
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const SITE = path.resolve(__dirname, '..'), CT = { '.html': 'text/html', '.woff2': 'font/woff2', '.js': 'application/javascript' };
(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const p = await b.newPage({ viewport: { width: 700, height: 2100 } });
  p.on('pageerror', (e) => console.log('page error:', e.message)); p.on('console', (m) => console.log(m.text()));
  if (process.env.LIBS) await p.route(/three\.min\.js$/, (r) => r.fulfill({ path: path.join(process.env.LIBS, 'three.min.js'), contentType: CT['.js'] }));
  await p.route(/^http:\/\/r\.local\//, (r) => { const f = path.join(SITE, decodeURIComponent(new URL(r.request().url()).pathname)); return fs.existsSync(f) ? r.fulfill({ path: f, contentType: CT[path.extname(f)] || 'application/octet-stream' }) : r.fulfill({ status: 404, body: '' }); });
  await p.goto('http://r.local/_tools/render-pen.html?italic=/fonts/cormorant-garamond-latin-400-italic.woff2&sans=/fonts/heebo-latin-500-normal.woff2');
  await p.waitForFunction(() => document.title === 'done', null, { timeout: 180000 });
  const out = await p.evaluate(() => window.OUT);
  fs.mkdirSync(path.join(SITE, 'assets'), { recursive: true });
  fs.writeFileSync(path.join(SITE, 'assets/pen.webp'), Buffer.from(out.webp.split(',')[1], 'base64'));
  console.log('pen.webp', out.w + 'x' + out.h); await b.close();
})();
