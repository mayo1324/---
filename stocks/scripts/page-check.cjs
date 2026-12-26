// Walks through the claude.ai page at phone size with a stand-in for its storage. Needs `npm run page` and page/data.
const { chromium, devices } = require('playwright');
const { createServer } = require('node:http'); const { readFileSync, existsSync } = require('node:fs'); const { join } = require('node:path');
const root = join(__dirname, '..');
const docs = new Map(), blobs = new Map(), prompts = []; let saved = null, deny = false;
const server = createServer((q, r) => {
  const p = decodeURIComponent(q.url.split('?')[0]);
  if (p.startsWith('/_blob/')) { r.setHeader('content-type', 'image/jpeg'); return r.end(blobs.get(p.slice(7))); }
  const f = p === '/' ? join(root, 'dist-page/site.html') : p.startsWith('/data/') && !p.includes('..') ? join(root, 'page', p) : '';
  if (!f || !existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('content-type', f.endsWith('html') ? 'text/html' : 'application/json'); r.end(readFileSync(f));
}).listen(8797);
const stub = () => {
  const snap = async () => ({ docs: (await window.__all()).map((d) => ({ data: () => Object.freeze(d) })), metadata: { fromCache: false } });
  const caps = {
    user: { id: async () => 'u_1' },
    db: { collection: () => ({ doc: (id) => ({ set: (v) => window.__set(id, v) }), onSnapshot: (ok) => { snap().then(ok); window.__poke = () => snap().then(ok); return () => {}; } }) },
    assets: { upload: async (b) => ({ id: await window.__blob([...new Uint8Array(await b.arrayBuffer())]) }) },
    downloads: { save: async ({ filename, data }) => window.__save(filename, await data.text()) },
    sample: { limits: async () => ({ webSearch: { maxSearches: 5 } }), json: async (p, o) => { const v = await window.__ask(p, Boolean(o.webSearch)); if (v === 'no') throw { code: 'not_granted' }; return v; } },
  };
  window.claude = { use: async (n) => caps[n] ?? null };
};
(async () => {
  const b = await chromium.launch(), errs = []; let bad = 0;
  const ok = (name, v) => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name); };
  const open = async (opts) => {
    const c = await b.newContext(opts);
    await c.exposeFunction('__all', () => [...docs.values()]); await c.exposeFunction('__set', (id, v) => { docs.set(id, v); });
    await c.exposeFunction('__blob', (a) => { const id = 'b' + blobs.size; blobs.set(id, Buffer.from(a)); return id; });
    await c.exposeFunction('__save', (n, t) => { saved = { n, t }; });
    await c.exposeFunction('__ask', (p) => { prompts.push(p); return deny ? 'no' : { does: 'מוכרת הלוואות באפליקציה.', earns: 'ריבית ועמלות.', moving: 'טקסט בדיקה בלבד.', guidance: 'לא נמצאה.', pros: ['א', 'ב', 'ג'], cons: ['ד', 'ה', 'ו'], sources: [{ name: 'X', url: 'https://x.test', date: '2026-12-01' }], news: [{ i: 0, title: 'כותרת מתורגמת', what: 'מה קרה', why: 'א > ב' }] }; });
    await c.addInitScript(stub);
    const p = await c.newPage();
    p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    return p;
  };
  const phone = { ...devices['iPhone 13'], defaultBrowserType: undefined };
  const p = await open(phone), url = 'http://localhost:8797/', shot = (n, o = {}) => p.screenshot({ path: join(root, `shots/${n}.png`), ...o });
  const add = async (t) => { await p.click('.btn.add, .empty .btn.main'); await p.fill('#add-stock', t); await p.click(`.hits button:has(bdi:text-is("${t}"))`); await p.waitForSelector('.stock .head h1'); };
  await p.goto(url); await p.waitForSelector('.empty'); ok('starts empty', true); await shot('empty');
  for (const t of ['SOFI', 'KO', 'LMT', 'NKE', 'CVX', 'LLY', 'NVDA']) {
    await add(t); await p.waitForSelector('.head .logo img'); ok(t + ' has a logo', await p.evaluate(() => new Promise((r) => { const i = document.querySelector('.head .logo img'), f = () => r(i.naturalWidth > 0); i.complete ? f() : (i.onload = i.onerror = f); })));
    if (t !== 'NVDA') { await p.click('.head .round'); await p.waitForSelector('.home'); await p.waitForTimeout(550); }
  }
  await p.waitForSelector('.news'); await p.waitForTimeout(900); await shot('stock');
  await p.click('text=נכנסתי למניה'); await p.fill('#trade-price', '100'); await p.fill('#trade-qty', '10'); await p.fill('#trade-fee', '1'); await p.click('.sheet button[type=submit], .sheet .btn.main');
  ok('average includes the fee', (await p.textContent('.facts')).includes('$100.10'));
  await p.click('.head .moods button:nth-child(2)'); await p.waitForTimeout(300);
  ok('one tap sets the state', (await p.textContent('.head .moods [aria-pressed=true]')) === 'מחייכת'); await p.evaluate(() => scrollTo(0, 0)); await shot('stock');
  ok('the states fit one row', await p.evaluate(() => { const m = document.querySelector('.head .moods'); return m.scrollWidth <= m.clientWidth; }));
  await p.click('.write'); await p.fill('#note', 'שורה ראשונה שלי');
  await p.setInputFiles('.paper input[type=file]', { name: 'a.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64') });
  await p.waitForSelector('.paper .pics img'); await p.click('.paper .btn.main'); await p.waitForTimeout(900);
  ok('note is stored with its photo id', [...docs.values()].some((d) => d.kind === 'note' && d.data.body === 'שורה ראשונה שלי' && d.data.images[0] === 'b0'));
  await p.locator('.research .more').first().click(); await p.locator('.research .part').nth(1).locator('.more').click(); await p.waitForTimeout(300);
  for (const [i, n] of ['summary', 'report', 'news', 'numbers'].entries()) { await p.locator('.research .part').nth(i).evaluate((e) => scrollTo(0, e.getBoundingClientRect().top + scrollY)); await p.waitForTimeout(250); await shot('r-' + n); }
  ok('article links go to the source', (await p.getAttribute('.news h3 a', 'href')).startsWith('https://'));
  ok('article pictures show', await p.locator('.research .news img').count() > 0);
  await p.evaluate(() => scrollTo(0, 0)); await p.click('.head .round'); await p.waitForSelector('.home'); await p.waitForTimeout(1200); await shot('home'); await shot('home-full', { fullPage: true });
  ok('home shows the note and profit', (await p.textContent('.card[data-t=NVDA]')).includes('שורה ראשונה שלי') && (await p.textContent('.card[data-t=NVDA]')).includes('מאז שנכנסתי'));
  ok('the home states fit one row', await p.evaluate(() => { const m = document.querySelector('.moods'); return m.scrollWidth <= m.clientWidth; }));
  const x0 = await p.evaluate(() => { const c = document.querySelector('.cards'), r = c.children[1].getBoundingClientRect(); return { wide: c.scrollWidth > c.clientWidth + 400, peek: r.right > 0 && r.left < innerWidth, tall: c.children[0].clientHeight > c.children[0].clientWidth, page: document.documentElement.scrollWidth - innerWidth }; });
  console.log(JSON.stringify(x0)); ok('cards are upright, swipe sideways, the next one peeks', x0.wide && x0.peek && x0.tall && x0.page <= 0);
  await p.evaluate(() => { document.querySelector('.cards').scrollLeft = -600; }); await p.waitForTimeout(500); await shot('home-swiped');
  await p.locator('.card[data-t=LLY]').evaluate((e) => e.click()); await p.waitForSelector('.stock'); await p.waitForTimeout(700); await p.click('.head .round'); await p.waitForSelector('.cards'); await p.waitForTimeout(700);
  ok('coming back shows the card that was open', await p.evaluate(() => { const r = document.querySelector('.card[data-t=LLY]').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; }));
  await p.goto(url + '#s-SOFI'); await p.reload(); await p.waitForSelector('.research .btn.main'); await p.click('.research .btn.main'); await p.waitForSelector('.lead:text("טקסט בדיקה")'); await p.waitForTimeout(900);
  ok('Claude text is stored and translates a headline', docs.has('brief:SOFI') && (await p.textContent('.research')).includes('כותרת מתורגמת'));
  ok('nothing personal in the request', !prompts.join().includes('שורה ראשונה') && !/avg|qty|note/.test(prompts.join()));
  deny = true; await p.click('.research .btn.small'); await p.waitForSelector('.research .warn'); ok('a refusal is explained and keeps the old text', (await p.textContent('.research')).includes('טקסט בדיקה')); deny = false;
  await p.goto(url + '#prefs'); await p.reload(); await p.waitForSelector('.prefs'); await p.click('text=הורדת גיבוי'); await p.waitForTimeout(700);
  ok('backup has records and photos', saved && JSON.parse(saved.t).records.length > 9 && Object.keys(JSON.parse(saved.t).images).length === 1);
  const notes0 = [...docs.values()].filter((d) => d.kind === 'note').length;
  await p.setInputFiles('.prefs input[type=file]', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(saved.t) }); await p.waitForSelector('.toast'); await p.waitForTimeout(900);
  ok('restore keeps notes and re-links photos', [...docs.values()].filter((d) => d.kind === 'note').length === notes0 && [...docs.values()].find((d) => d.kind === 'note').data.images[0] === 'b1');
  const d = await open({ viewport: { width: 1280, height: 850 } }); await d.goto(url); await d.waitForSelector('.card'); await d.waitForTimeout(1300);
  ok('another device sees everything', await d.locator('.card').count() === 7); await d.screenshot({ path: join(root, 'shots/desk.png') });
  const at = async () => d.evaluate(() => document.querySelector('.cards').scrollLeft), box = await d.locator('.cards').boundingBox(), y = box.y + 120;
  await d.mouse.move(300, y); await d.mouse.down(); await d.mouse.move(420, y, { steps: 5 }); await d.mouse.move(760, y, { steps: 8 }); await d.mouse.up(); await d.waitForTimeout(700);
  ok('a mouse drags the row and opens nothing', await at() < -200 && await d.locator('.cards').count() === 1);
  await d.locator('.cards').evaluate((e) => { e.scrollLeft = 0; }); await d.waitForTimeout(400);
  await d.click('.side.next'); await d.waitForTimeout(700); ok('buttons move the row', await d.evaluate(() => document.querySelector('.cards').scrollLeft < -100));
  docs.set('note:other', { id: 'note:other', kind: 'note', ticker: 'NVDA', data: { body: 'נכתב במכשיר אחר', images: [], createdAt: Date.now() }, updatedAt: Date.now() + 5, deleted: false });
  await d.evaluate(() => window.__poke()); await d.waitForTimeout(300); ok('a change from another device appears', (await d.textContent('.card[data-t=NVDA]')).includes('נכתב במכשיר אחר'));
  const s = await open({ viewport: { width: 320, height: 640 } }); for (const h of ['', '#s-NVDA', '#s-SOFI']) { await s.goto(url + h); await s.reload(); await s.waitForTimeout(900); ok('fits 320px ' + h, await s.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
  console.log(bad ? bad + ' FAILED' : 'ALL OK', 'errors', [...new Set(errs)]); await b.close(); server.close();
})().catch((e) => { console.error(String(e).slice(0, 900)); process.exit(1); });
