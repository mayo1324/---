const { chromium, devices } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const c = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, deviceScaleFactor: 1.5 });
  const p = await c.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.goto('file://' + process.cwd() + '/dist-demo/site.html'); await p.waitForSelector('.card'); await p.waitForTimeout(1500);
  const s = (n, o = {}) => p.screenshot({ path: `shots/${n}.png`, ...o });
  await s('home');
  await p.click('.card[data-t=NVDA]'); await p.waitForTimeout(1200); await s('stock');
  await p.evaluate(() => scrollTo(0, 560)); await p.waitForTimeout(300); await s('stock2');
  await p.evaluate(() => scrollTo(0, 0)); await p.click('.write'); await p.fill('#note', 'בדיקה ראשונה\nעוד שורה'); await p.waitForTimeout(900); await s('write');
  await p.click('.paper .btn.main'); await p.click('.state'); await p.waitForTimeout(600); await s('state');
  const wide = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  console.log('overflow', wide, 'errors', errs); await b.close();
})();
