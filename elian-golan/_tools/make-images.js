/* node _tools/make-images.js : favicon.svg, favicon-32.png, apple-touch-icon.png and og.jpg */
const { chromium } = require('playwright'); const fs = require('fs'), path = require('path');
const SITE = path.resolve(__dirname, '..'), A = path.join(SITE, 'assets');
const CT = { '.html': 'text/html', '.woff2': 'font/woff2', '.js': 'application/javascript', '.webp': 'image/webp', '.jpg': 'image/jpeg' };
const LIGHT = '#EEE9E2', DARK = '#222327';
(async () => {
  const b = await chromium.launch();
  async function page(vp) {
    const p = await b.newPage({ viewport: vp });
    p.on('pageerror', (e) => console.log('page error:', e.message));
    await p.route(/^http:\/\/i\.local\//, (r) => { const f = path.join(SITE, decodeURIComponent(new URL(r.request().url()).pathname)); return fs.existsSync(f) ? r.fulfill({ path: f, contentType: CT[path.extname(f)] || 'text/html' }) : r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><meta charset="utf-8">' }); });
    await p.goto('http://i.local/blank'); return p;
  }
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${DARK}"/><text x="32" y="46" text-anchor="middle" font-family="'Cormorant Garamond','Cormorant',Georgia,serif" font-style="italic" font-size="46" fill="${LIGHT}">E</text></svg>\n`;
  fs.writeFileSync(path.join(A, 'favicon.svg'), svg);
  for (const [s, name] of [[32, 'favicon-32.png'], [180, 'apple-touch-icon.png']]) {
    const p = await page({ width: s, height: s });
    await p.setContent(`<html><head><style>@font-face{font-family:'Cormorant';font-style:italic;src:url(http://i.local/fonts/cormorant-garamond-latin-400-italic.woff2)}body{margin:0}</style></head><body>${svg.replace('<svg ', `<svg width="${s}" height="${s}" style="display:block" `)}</body></html>`);
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
    await p.screenshot({ path: path.join(A, name), omitBackground: true }); await p.close(); console.log(name);
  }
  const p = await page({ width: 1200, height: 630 });
  await p.setContent(`<!doctype html><html dir="rtl"><head><meta charset="utf-8"><style>
@font-face{font-family:Ital;font-style:italic;src:url(http://i.local/fonts/cormorant-garamond-latin-400-italic.woff2)}
@font-face{font-family:Frank;font-weight:300;src:url(http://i.local/fonts/frank-ruhl-libre-hebrew-300-normal.woff2)}
@font-face{font-family:Heebo;font-weight:400;src:url(http://i.local/fonts/heebo-hebrew-400-normal.woff2)}
@font-face{font-family:Heebo;font-weight:500;src:url(http://i.local/fonts/heebo-latin-500-normal.woff2)}
html,body{margin:0}
#c{width:1200px;height:630px;position:relative;overflow:hidden;background:radial-gradient(ellipse 60% 70% at 50% 45%,rgba(238,233,226,.08),rgba(238,233,226,0) 70%),${DARK};color:${LIGHT}}
#c::after{content:"";position:absolute;inset:0;background:url(http://i.local/assets/grain.jpg);background-size:160px;opacity:.07;mix-blend-mode:screen}
canvas{position:absolute;left:0;top:0;width:1200px;height:630px;opacity:.16}
.name{position:absolute;left:0;right:0;top:120px;text-align:center;font:italic 400 230px/1 Ital;direction:ltr;letter-spacing:-.03em}
.pen{position:absolute;left:50%;top:228px;height:560px;transform:translate(-50%,-50%) rotate(62deg);filter:drop-shadow(0 30px 26px rgba(0,0,0,.55))}
.sub{position:absolute;left:0;right:0;top:400px;text-align:center;font:500 15px Heebo;letter-spacing:.8em;direction:ltr;color:rgba(238,233,226,.7);padding-left:.8em}
.h{position:absolute;left:0;right:0;top:450px;text-align:center;font:300 44px Frank}
.s{position:absolute;left:0;right:0;top:518px;text-align:center;font:400 20px Heebo;color:rgba(238,233,226,.55)}
</style></head><body><div id="c"><canvas id="e" width="2400" height="1260"></canvas><div class="name">Elian Golan</div><img class="pen" src="http://i.local/assets/pen.webp"><div class="sub">BROW · LASH</div><div class="h">גבות שנראות כאילו נולדת איתן.</div><div class="s">עיצוב גבות והרמת ריסים בטבריה</div></div></body></html>`);
  await p.addScriptTag({ path: path.join(SITE, 'eye.js') });
  await p.evaluate(() => { const x = document.getElementById('e').getContext('2d'); x.scale(2, 2); drawEye(x, { x: 600, y: 300, w: 1000, lift: 1, open: 1, seed: 3, rgb: '238,233,226' }); });
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
  fs.writeFileSync(path.join(A, 'og.jpg'), await p.locator('#c').screenshot({ type: 'jpeg', quality: 88 }));
  console.log('og.jpg'); await b.close();
})();
