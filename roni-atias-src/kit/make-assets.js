/* Builds every image a new site needs, from one settings file. Only needs Playwright (npm i playwright).
     node make-assets.js assets.config.json
   Writes into <site>/assets and <site>/images:
     blob.webp                      soft organic background shape (light colour)
     favicon.svg, favicon-32.png, apple-touch-icon.png
     bottle-closed.webp, bottle-open.webp, bottle-wand.webp   3D product renders (when "product" is set)
     og.jpg                         1200x630 share image for WhatsApp and Instagram
     images/<name>.jpg              gallery photos, square 900px (when "gallery" is set)
   At the end it prints the aspect ratios to paste into main.js (AR_C, AR_O, AR_W).
   If the CDN is blocked where you run it, set LIBS to a folder holding three.min.js (r128). */
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');

const cfgPath = path.resolve(process.argv[2] || 'assets.config.json');
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const base = path.dirname(cfgPath);
const SITE = path.resolve(base, cfg.site);
const KIT = __dirname;
const A = path.join(SITE, 'assets'), IMG = path.join(SITE, 'images');
fs.mkdirSync(A, { recursive: true });
const hex = (h) => h.replace('#', '');
const rgb = (h) => { const n = parseInt(hex(h), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const CT = { '.html': 'text/html', '.js': 'application/javascript', '.woff2': 'font/woff2', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml' };
const save = (file, dataUrl) => fs.writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));

(async () => {
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  async function page(vp) {
    const p = await b.newPage({ viewport: vp || { width: 800, height: 800 } });
    p.on('pageerror', (e) => console.log('page error:', e.message));
    if (process.env.LIBS) await p.route(/three\.min\.js$/, (r) => r.fulfill({ path: path.join(process.env.LIBS, 'three.min.js'), contentType: CT['.js'] }));
    /* one origin, so canvases stay exportable: /kit/ is the kit folder, /site/ the site, /src/ the config folder */
    await p.route(/^http:\/\/assets\.local\//, (r) => {
      const u = new URL(r.request().url()), m = u.pathname.match(/^\/(kit|site|src)(\/.*)$/);
      if (!m) return r.fulfill({ status: 200, contentType: 'text/html', body: '<!doctype html><meta charset="utf-8">' });
      const f = path.join({ kit: KIT, site: SITE, src: base }[m[1]], decodeURIComponent(m[2]));
      if (!fs.existsSync(f)) return r.fulfill({ status: 404, body: '' });
      return r.fulfill({ path: f, contentType: CT[path.extname(f).toLowerCase()] || 'application/octet-stream' });
    });
    await p.goto('http://assets.local/');
    return p;
  }
  const fontUrl = (f) => (f ? 'http://assets.local/site/' + f.replace(/^\.?\//, '') : '');
  const [lr, lg, lb] = rgb(cfg.light);

  /* 1. background blob, in the light colour */
  {
    const p = await page();
    const url = await p.evaluate(([lr, lg, lb]) => {
      const S = 600, D = 2, off = document.createElement('canvas'); off.width = off.height = S * D;
      const o = off.getContext('2d'); o.scale(D, D);
      const c = S / 2, R = 255; o.fillStyle = '#000'; o.beginPath(); o.arc(c, c, R, 0, 7); o.fill();
      o.globalCompositeOperation = 'destination-out';
      for (let k = 0; k < 7; k++) {
        const y0 = c - R + (k + 0.9) * (2 * R / 7.6), amp = 14 + ((k * 37) % 9), ph = k * 1.7, fr = 0.018 + ((k * 13) % 5) * 0.002;
        const top = [], bot = [];
        for (let px = -20; px <= S + 20; px += 6) { const yy = y0 + Math.sin(px * fr + ph) * amp + (px - c) * -0.13, w = 6 + 12 * Math.pow(Math.abs(Math.sin(px * 0.011 + k)), 2); top.push([px, yy - w]); bot.push([px, yy + w]); }
        o.beginPath(); o.moveTo(top[0][0], top[0][1]); top.forEach((q) => o.lineTo(q[0], q[1])); bot.reverse().forEach((q) => o.lineTo(q[0], q[1])); o.closePath(); o.fill();
      }
      const g = document.createElement('canvas'); g.width = g.height = S * D; const gx = g.getContext('2d');
      gx.filter = 'blur(14px)'; gx.drawImage(off, 0, 0);
      const im = gx.getImageData(0, 0, g.width, g.height), d = im.data;
      for (let i = 0; i < d.length; i += 4) { const v = Math.max(0, Math.min(1, (d[i + 3] - 118) / 8)); d[i] = lr; d[i + 1] = lg; d[i + 2] = lb; d[i + 3] = v * 255; }
      gx.putImageData(im, 0, 0);
      const out = document.createElement('canvas'); out.width = out.height = 900; out.getContext('2d').drawImage(g, 0, 0, 900, 900);
      return out.toDataURL('image/webp', 0.9);
    }, [lr, lg, lb]);
    save(path.join(A, 'blob.webp'), url); await p.close(); console.log('blob.webp');
  }

  /* 2. icons: first letter of the brand in the italic font, light on a dark rounded square */
  {
    const letter = (cfg.iconLetter || cfg.brand[0]);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="${cfg.dark}"/><text x="31" y="47" text-anchor="middle" font-family="${cfg.iconFontFamily || "'Bodoni Moda','Bodoni 72','Didot',Georgia,serif"}" font-style="italic" font-size="44" fill="${cfg.light}">${letter}</text></svg>\n`;
    fs.writeFileSync(path.join(A, 'favicon.svg'), svg);
    for (const [s, name] of [[32, 'favicon-32.png'], [180, 'apple-touch-icon.png']]) {
      const p = await page({ width: s, height: s });
      await p.setContent(`<html><head><style>@font-face{font-family:'Bodoni Moda';font-style:italic;src:url(${fontUrl(cfg.fonts.italic)})}body{margin:0}</style></head><body>${svg.replace('<svg ', `<svg width="${s}" height="${s}" style="display:block" `).replace(/font-family="[^"]*"/, `font-family="'Bodoni Moda',Georgia,serif"`)}</body></html>`);
      await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
      await p.screenshot({ path: path.join(A, name), omitBackground: true }); await p.close(); console.log(name);
    }
  }

  /* 3. product renders: the tweezers turning slowly in the air, then opening and closing once.
        every frame shares one crop, so they line up exactly; tip and joint come back as fractions of the frame */
  const ar = {};
  if (cfg.product) {
    const pr = cfg.product, N = +(process.env.SPIN || 16), R0 = -0.62;
    const poses = [];
    for (let i = 0; i < N; i++) poses.push({ ry: R0 - 2.2 * (1 - i / (N - 1)), open: 0, h: 1600, name: 'tw-spin-' + String(i).padStart(2, '0') });
    [0.35, 0.7, 1].forEach((o, i) => poses.push({ ry: R0, open: o, h: 1600, name: 'tw-open-' + (i + 1) }));
    poses.push({ ry: R0, open: 0, h: 2400, name: 'tw-closed' });
    if (process.env.VIEWS) poses.length = 0, JSON.parse(process.env.VIEWS).forEach((v) => poses.push(v));
    const q = new URLSearchParams({ poses: JSON.stringify(poses), brand: pr.label || cfg.brand, sub: pr.sub || '', body: hex(pr.body), metal: hex(pr.metal || 'D9C4A8'), italic: fontUrl(cfg.fonts.italic), sans: fontUrl(cfg.fonts.sans500 || cfg.fonts.sans) }).toString();
    const p = await page({ width: 1400, height: 1800 });
    await p.goto('http://assets.local/kit/render.html?' + q);
    await p.waitForFunction(() => document.title === 'done', null, { timeout: 600000 });
    const out = await p.evaluate(() => window.OUT);
    out.frames.forEach((f, i) => { save(path.join(A, poses[i].name + '.webp'), f.webp); ar[poses[i].name] = { w: f.w, h: f.h, tip: f.tip.map((v) => +v.toFixed(4)), joint: f.joint.map((v) => +v.toFixed(4)) }; });
    await p.close();
    fs.writeFileSync(path.join(A, 'tw-frames.json'), JSON.stringify(ar));
    console.log(poses.length + ' tweezers frames, ' + out.frames[0].w + 'x' + out.frames[0].h);
  }
  if (process.env.ONLY === 'product') { await b.close(); return; }

  /* 4. share image 1200x630 */
  {
    const p = await page({ width: 1200, height: 630 });
    const prod = fs.existsSync(path.join(A, 'tw-closed.webp')) ? 'http://assets.local/site/assets/tw-closed.webp' : '';
    await p.setContent(`<!doctype html><html dir="rtl"><head><meta charset="utf-8"><style>
@font-face{font-family:Ital;font-style:italic;src:url(${fontUrl(cfg.fonts.italic)})}
@font-face{font-family:Disp;src:url(${fontUrl(cfg.fonts.display)})}
@font-face{font-family:Sans;font-weight:300;src:url(${fontUrl(cfg.fonts.sans)})}
@font-face{font-family:Sans;font-weight:500;src:url(${fontUrl(cfg.fonts.sans500 || cfg.fonts.sans)})}
html,body{margin:0}
#c{width:1200px;height:630px;position:relative;overflow:hidden;background:radial-gradient(ellipse 60% 80% at 30% 50%,rgba(255,255,255,.55),rgba(255,255,255,0) 70%),${cfg.light};color:${cfg.dark}}
.arch{position:absolute;left:120px;top:60px;width:360px;height:510px;border-radius:34px;background:${cfg.dark}}
.bot{position:absolute;left:215px;top:95px;height:440px;transform:rotate(-14deg)}
.sh{display:none}
.mono{position:absolute;left:120px;bottom:120px;width:360px;text-align:center;font:italic 400 220px/1 Ital;color:${cfg.light};direction:ltr}
.t{position:absolute;right:90px;top:150px;width:560px;text-align:right}
.b{font:italic 400 150px/1 Ital;direction:ltr;text-align:right;letter-spacing:-.02em;white-space:nowrap}
.e{font:500 18px Sans;letter-spacing:.9em;direction:ltr;text-align:right;margin:8px 0 0;padding-right:4px}
.h{font:400 40px/1.25 Disp;margin-top:44px}
.s{font:300 22px Sans;margin-top:16px;opacity:.7}
</style></head><body><div id="c"><div class="arch"></div>${prod ? `<div class="sh"></div><img class="bot" src="${prod}">` : `<div class="mono">${cfg.iconLetter || cfg.brand[0]}</div>`}
<div class="t"><div class="b">${cfg.brand}</div><div class="e">${cfg.sub || ''}</div><div class="h">${cfg.tagline || ''}</div><div class="s">${cfg.line || ''}</div></div></div></body></html>`);
    await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
    const fit = await p.evaluate(() => { const b = document.querySelector('.b'); let s = 150; while (b.scrollWidth > 560 && s > 60) { s -= 4; b.style.fontSize = s + 'px'; } return s; });
    const png = await p.locator('#c').screenshot({ type: 'jpeg', quality: 88 });
    fs.writeFileSync(path.join(A, 'og.jpg'), png); await p.close(); console.log('og.jpg (brand size ' + fit + 'px)');
  }

  /* 5. gallery: square crop from the centre, 900px jpg */
  if (cfg.gallery) {
    fs.mkdirSync(IMG, { recursive: true });
    const dir = path.resolve(base, cfg.gallery);
    const files = fs.readdirSync(dir).filter((f) => /\.(jpe?g|png|webp)$/i.test(f));
    const p = await page();
    for (const f of files) {
      const url = await p.evaluate(async (src) => {
        const im = new Image(); im.src = src; await im.decode();
        const s = Math.min(im.naturalWidth, im.naturalHeight), c = document.createElement('canvas'); c.width = c.height = 900;
        const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
        x.drawImage(im, (im.naturalWidth - s) / 2, (im.naturalHeight - s) / 2, s, s, 0, 0, 900, 900);
        return c.toDataURL('image/jpeg', 0.82);
      }, 'http://assets.local/src/' + path.relative(base, path.join(dir, f)).split(path.sep).map(encodeURIComponent).join('/'));
      const name = f.replace(/\.[^.]+$/, '').toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.jpg';
      save(path.join(IMG, name), url); console.log('images/' + name);
    }
    await p.close();
  }

  await b.close();
})();
