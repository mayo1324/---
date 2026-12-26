// Whole site against the local worker: wrangler dev on 8799 with .dev.vars from the README,
// and scripts/fake-sources.mjs beside it.
const { chromium, devices } = require('playwright'), assert = require('assert'), fs = require('fs');
(async () => {
  const b = await chromium.launch(), c = await b.newContext({ ...devices['iPhone 13'], defaultBrowserType: undefined, deviceScaleFactor: 1.5, acceptDownloads: true });
  const p = await c.newPage(), errs = [];
  p.setDefaultTimeout(8000); p.on('pageerror', (e) => errs.push(e.message));
  const step = (n) => console.log('ok', n), text = (s) => p.locator(s).innerText();
  const today = await p.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, 0)}-${String(d.getDate()).padStart(2, 0)}`; });
  await p.goto('http://localhost:8799/');
  await p.fill('#password', 'wrong'); await p.click('text=כניסה'); await p.waitForSelector('text=הסיסמה לא נכונה');
  await p.fill('#password', 'local-test-password'); await p.click('text=כניסה'); await p.waitForSelector('text=השמיים ריקים'); step('login');
  await p.click('text=הוספה ראשונה'); await p.fill('#add-stock', 'apple'); await p.click('.hits button'); await p.waitForSelector('.stock h1:text-is("Apple")');
  assert.match(await text('.head .who'), /AAPL · טכנולוגיה/); await p.waitForFunction(() => /\$/.test(document.querySelector('.big-price .now').textContent)); step('typed a name: logo slot, sector and price filled in');
  await p.click('[aria-label="חזרה לכל המניות"]'); await p.waitForTimeout(700);
  await p.reload(); await p.waitForSelector('.spark'); await p.click('.card'); await p.waitForSelector('.read .ma'); await p.waitForTimeout(700);
  assert.match(await text('.status, .state'), /ממוצע/); step('real history, line and average');
  const trade = async (btn, price, qty, fee) => { await p.click(btn); await p.fill('#trade-price', price); await p.fill('#trade-qty', qty); await p.fill('#trade-fee', fee); await p.click('text=שמירה'); };
  await trade('.part button:text-is("נכנסתי")', '100', '10', '1'); await trade('text=עוד קנייה', '110', '5.5', '1');
  await trade('text=מכרתי', '120', '16', '1'); await p.waitForSelector('text=לא היו לך מספיק מניות'); await p.fill('#trade-qty', '6'); await p.click('text=שמירה');
  await p.waitForTimeout(200);
  assert.match(await text('.facts'), /\$103\.68/); assert.match(await text('.realized'), /\+\$96\.94/); assert.match(await text('.facts'), /9\.5/); step('profit example on screen, overselling refused');
  await p.click('.head .moods button:nth-child(2)'); assert.match(await text('.head .moods [aria-pressed=true]'), /מחייכת/);
  await p.click('.write'); await p.fill('#note', 'הערה לבדיקה');
  await p.setInputFiles('.paper input[type=file]', { name: 'a.png', mimeType: 'image/png', buffer: await p.screenshot() }); await p.waitForSelector('.paper .pics img');
  await p.waitForSelector('.saved:has-text("נשמר")'); await p.click('text=סיימתי'); await p.fill('#plan', 'להחזיק מעל הממוצע'); await p.waitForTimeout(900);
  await p.reload(); await p.waitForSelector('.text:has-text("הערה לבדיקה")');
  assert.equal(await p.inputValue('#plan'), 'להחזיק מעל הממוצע'); await p.locator('.pics img').scrollIntoViewIfNeeded(); await p.waitForFunction(() => document.querySelector('.pics img').naturalWidth > 0); step('writing and image survive a reload');
  await c.setOffline(true); await p.fill('#plan', 'נכתב בלי רשת'); await p.waitForSelector('text=לא נשמר בשרת'); await c.setOffline(false); await p.evaluate(() => dispatchEvent(new Event('online')));
  await p.waitForSelector('.foot .saved:text-is("נשמר")'); await p.reload(); await p.waitForFunction(() => document.querySelector('#plan')?.value === 'נכתב בלי רשת'); step('offline writing is sent later');
  await p.click('.seg button:nth-child(2)'); await p.click('[aria-label="גרף במסך מלא"]'); await p.waitForTimeout(500); await p.screenshot({ path: 'shots/full.png' }); await p.click('[aria-label="יציאה ממסך מלא"]');
  await p.click('[aria-label="חזרה לכל המניות"]'); await p.waitForSelector('.card'); await p.waitForTimeout(700); await p.click('[aria-label="הגדרות"]');
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('text=הורדת גיבוי')]); const file = 'shots/backup.json'; await d.saveAs(file);
  const j = JSON.parse(fs.readFileSync(file)); assert.equal(j.records.filter((r) => r.kind === 'trade').length, 3); assert.equal(Object.keys(j.images).length, 1); step('backup holds everything');
  await p.waitForTimeout(500); await p.fill('.def:nth-of-type(2) input', 'מתעוררת'); await p.locator('.def:nth-of-type(2) input').blur(); await p.screenshot({ path: 'shots/prefs.png' });
  await p.click('[aria-label="חזרה"]'); await p.waitForSelector('.mood:has-text("מתעוררת")'); step('state renamed everywhere');
  await p.waitForTimeout(600); await p.click('.card'); await p.waitForTimeout(700); await p.click('[aria-label="עריכת הפרטים"]'); await p.click('text=מחיקה מהרשימה'); await p.click('.sheet .danger'); await p.waitForSelector('text=השמיים ריקים');
  await p.click('.toast button'); await p.waitForSelector('.card .held'); await p.waitForTimeout(900); await p.reload(); await p.waitForSelector('.card .held'); step('delete and undo a stock with all its parts');
  await p.click('.card'); await p.waitForTimeout(600); await p.click('[aria-label="עריכת הפרטים"]'); await p.click('text=מחיקה מהרשימה'); await p.click('.sheet .danger'); await p.waitForTimeout(900);
  await p.click('[aria-label="הגדרות"]'); await p.waitForTimeout(500); await p.setInputFiles('input[accept*=json]', file); await p.waitForSelector('text=שוחזר הכול'); await p.click('[aria-label="חזרה"]'); await p.waitForSelector('.card .held'); step('restore from backup');
  await p.waitForTimeout(800);
  for (const w of [320, 1280]) { await p.setViewportSize({ width: w, height: 800 }); await p.click('.card'); await p.waitForTimeout(800); assert.equal(await p.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0); await p.screenshot({ path: `shots/w${w}.png` }); await p.click('[aria-label="חזרה לכל המניות"]'); await p.waitForTimeout(800); }
  await p.emulateMedia({ reducedMotion: 'reduce' }); assert.equal(await p.evaluate(() => getComputedStyle(document.querySelector('.gas')).animationName), 'none'); step('narrow, wide, reduced motion');
  assert.deepEqual(errs, []); await b.close(); console.log('ALL OK', today);
})().catch((e) => { console.error(e); process.exit(1); });
