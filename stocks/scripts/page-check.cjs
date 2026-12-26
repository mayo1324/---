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
  await p.click('.part button:text-is("נכנסתי")'); await p.fill('#trade-price', '100'); await p.fill('#trade-qty', '10'); await p.fill('#trade-fee', '1'); await p.click('.sheet button[type=submit], .sheet .btn.main');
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
  await p.evaluate(() => scrollTo(0, 0)); await p.click('.head .round'); await p.waitForSelector('.home'); await p.waitForTimeout(1200); await p.evaluate(() => document.querySelector('.toast')?.remove()); await shot('home');
  ok('home shows the note and profit', (await p.textContent('.card[data-t=NVDA]')).includes('שורה ראשונה שלי') && (await p.textContent('.card[data-t=NVDA]')).includes('מאז שנכנסתי'));
  ok('the home states fit one row', await p.evaluate(() => { const m = document.querySelector('.moods'); return m.scrollWidth <= m.clientWidth; }));
  const seen = (q) => q.evaluate(() => [...document.querySelectorAll('.slot')].filter((e) => e.style.visibility !== 'hidden' && +e.style.opacity > .2).map((e) => { const r = e.getBoundingClientRect(); return { t: e.firstElementChild.dataset.t, x: Math.round((r.left + r.right) / 2 - innerWidth / 2), front: !e.inert, tall: r.height > r.width, on: r.right > 0 && r.left < innerWidth }; }).sort((m, n) => m.x - n.x));
  const three = (v) => v.length === 3 && v.every((c) => c.on && c.tall) && v[1].front && Math.abs(v[1].x) < 2 && !v[0].front && !v[2].front;
  const v0 = await seen(p); ok('one card in front, one behind on each side', three(v0)); if (!three(v0)) console.log(v0);
  const whole = (q) => q.evaluate(() => { const f = document.querySelector('.slot:not([inert])').getBoundingClientRect(), b = document.querySelector('.cards').getBoundingClientRect(), c = document.querySelector('.slot:not([inert]) .card'); return c.scrollHeight <= c.clientHeight + 1 && c.getBoundingClientRect().height <= f.height && f.bottom <= b.bottom + 1; });
  ok('the front card is not cut', await whole(p));
  ok('news waits below the first screen', await p.evaluate(() => document.querySelector('#more').getBoundingClientRect().top >= innerHeight - 1 && !document.querySelector('.later.open') && document.documentElement.scrollWidth <= innerWidth));
  const cdp = await p.context().newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const swipe = async (a, b) => { await touch('touchStart', a, 400); for (let i = 1; i <= 8; i++) { await touch('touchMove', a + (b - a) * i / 8, 400); await p.waitForTimeout(12); } await touch('touchEnd'); await p.waitForTimeout(650); };
  await swipe(110, 280); const v1 = await seen(p); ok('a swipe brings exactly the next stock', three(v1) && v1[1].t === v0[0].t); await shot('home-swiped');
  await swipe(280, 110); await swipe(280, 110); const v2 = await seen(p); ok('it goes round past the first', three(v2) && v2[1].t === v0[2].t);
  await swipe(110, 280); await swipe(110, 280);
  await p.click(`.card[data-t=${v1[1].t}]`); await p.waitForSelector('.stock'); await p.waitForTimeout(700); await p.click('.head .round'); await p.waitForSelector('.cards'); await p.waitForTimeout(700);
  ok('coming back shows the card that was open', (await seen(p))[1].t === v1[1].t);
  await p.click('.deeper'); await p.waitForTimeout(1600); ok('scrolling opens the news', await p.locator('.later.open').count() === 1); await shot('home-news'); await p.evaluate(() => scrollTo(0, 0));
  await p.goto(url + '#s-SOFI'); await p.reload(); await p.waitForSelector('.research .btn.main'); await p.click('.research .btn.main'); await p.waitForSelector('.lead:text("טקסט בדיקה")'); await p.waitForTimeout(900);
  ok('Claude text is stored and translates a headline', docs.has('brief:SOFI') && (await p.textContent('.research')).includes('כותרת מתורגמת'));
  ok('nothing personal in the request', !prompts.join().includes('שורה ראשונה') && !/avg|qty|note/.test(prompts.join()));
  deny = true; await p.click('.research .btn.small'); await p.waitForSelector('.research .warn'); ok('a refusal is explained and keeps the old text', (await p.textContent('.research')).includes('טקסט בדיקה')); deny = false;
  await p.goto(url + '#s-NVDA'); await p.reload(); await p.waitForSelector('.trade .tiles'); const facts = await p.textContent('.trade');
  ok('the trade facts are there', ['ATR', 'ממוצע', 'מחזור', 'הדוח הבא'].every((x) => facts.includes(x)) && !/NaN|undefined|Infinity/.test(facts));
  await p.click('text=חישוב כמות לפי סיכון'); await p.fill('#size-risk', '100'); await p.fill('#size-entry', '50'); await p.fill('#size-stop', '47'); ok('sizes a position to the risk', /33.*\$1,650\.00.*\$99\.00/.test(await p.textContent('.answer')));
  await p.click('.lines button:has-text("50") >> nth=0'); await p.goto(url); await p.waitForSelector('.card');
  await p.click('.btn.add'); await p.fill('#add-stock', 'זהב'); await p.waitForSelector('.hits button:has(bdi:text-is("GOLD"))'); await p.fill('#add-stock', ''); await p.click('.topics button:text-is("אירופה")'); await p.click('.hits button:has(bdi:text-is("DAX"))');
  await p.waitForSelector('#inside .holds li'); await p.waitForTimeout(1100); const dax = await p.textContent('.stock'); ok('an index has its own page, in points and without a position', !(await p.textContent('.big-price')).includes('$') && !dax.includes('הפוזיציה שלי') && !dax.includes('הדוח האחרון') && docs.get('stock:DAX').data.market === 'אירופה');
  await p.goto(url + '#world'); await p.waitForSelector('.world .story'); await p.waitForTimeout(600); const n0 = await p.locator('.story').count(); await p.evaluate(() => scrollTo(0, 1e6)); await p.waitForTimeout(700); ok('the news page fills as it is read', n0 > 15 && await p.locator('.story').count() > n0);
  await p.click('.topics button:text-is("נפט, גז וחשמל")'); await p.waitForTimeout(500); ok('a topic shows only its own', await p.evaluate(() => { const t = [...document.querySelectorAll('.story .topic')].map((x) => x.textContent); return t.length > 5 && t.every((x) => x === 'נפט, גז וחשמל'); })); await shot('world');
  ok('stories open at their publisher', await p.evaluate(() => [...document.querySelectorAll('.story')].every((a) => a.href.startsWith('https://') && a.target === '_blank')));
  docs.delete('stock:DAX');
  await p.goto(url + '#prefs'); await p.reload(); await p.waitForSelector('.prefs'); await p.click('text=הורדת גיבוי'); await p.waitForTimeout(700);
  ok('backup has records and photos', saved && JSON.parse(saved.t).records.length > 9 && Object.keys(JSON.parse(saved.t).images).length === 1);
  const notes0 = [...docs.values()].filter((d) => d.kind === 'note').length;
  await p.setInputFiles('.prefs input[type=file]', { name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(saved.t) }); await p.waitForSelector('.toast'); await p.waitForTimeout(900);
  ok('restore keeps notes and re-links photos', [...docs.values()].filter((d) => d.kind === 'note').length === notes0 && [...docs.values()].find((d) => d.kind === 'note').data.images[0] === 'b1');
  const d = await open({ viewport: { width: 1280, height: 850 } }); await d.goto(url); await d.waitForSelector('.card'); await d.waitForTimeout(1300);
  ok('another device sees everything', await d.locator('.card').count() === 7); await d.screenshot({ path: join(root, 'shots/desk.png') });
  const w0 = await seen(d); ok('desktop: one large card, one behind on each side', three(w0) && await whole(d) && await d.evaluate(() => document.querySelector('.slot').offsetWidth >= 400 && document.querySelector('#more').getBoundingClientRect().top >= innerHeight - 1));
  const y = 480; await d.mouse.move(560, y); await d.mouse.down(); await d.mouse.move(700, y, { steps: 5 }); await d.mouse.move(860, y, { steps: 8 }); await d.mouse.up(); await d.waitForTimeout(700);
  const w1 = await seen(d); ok('a mouse drags to the next stock and opens nothing', w1[1]?.t === w0[0].t);
  await d.mouse.click(1000, y); await d.waitForTimeout(700); ok('a click on the card behind brings it forward', (await seen(d))[1]?.t === w0[1].t);
  await d.click('[aria-label="הבאה"]'); await d.waitForTimeout(600); ok('the button moves one stock', (await seen(d))[1].t === w0[0].t);
  docs.set('note:other', { id: 'note:other', kind: 'note', ticker: 'NVDA', data: { body: 'נכתב במכשיר אחר', images: [], createdAt: Date.now() }, updatedAt: Date.now() + 5, deleted: false });
  await d.evaluate(() => window.__poke()); await d.waitForTimeout(300); ok('a change from another device appears', (await d.textContent('.card[data-t=NVDA]')).includes('נכתב במכשיר אחר'));
  const s = await open({ viewport: { width: 320, height: 640 } }); for (const h of ['', '#s-NVDA', '#s-SOFI', '#world']) { await s.goto(url + h); await s.reload(); await s.waitForTimeout(900); ok('fits 320px ' + h, await s.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
  console.log(bad ? bad + ' FAILED' : 'ALL OK', 'errors', [...new Set(errs)]); await b.close(); server.close();
})().catch((e) => { console.error(String(e).slice(0, 900)); process.exit(1); });
