/* Hadas Nails: every canvas illustration and the gallery collage.
   Exposes window.HadasArt so main.js can redraw on resize and drive the scroll progress. */
(function () {
  'use strict';
  var DPR = Math.min(2, window.devicePixelRatio || 1);
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var INK = [42, 20, 24], LIGHT = [244, 233, 234], WHITE = [255, 255, 255];
  var ON_DARK = { ink: LIGHT, light: WHITE, bare: false, texture: 0.45 };

  function fit(cv) {
    var r = cv.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (cv.width !== w * DPR || cv.height !== h * DPR) { cv.width = w * DPR; cv.height = h * DPR; }
    var x = cv.getContext('2d'); x.setTransform(DPR, 0, 0, DPR, 0, 0); x.clearRect(0, 0, w, h);
    return { x: x, w: w, h: h };
  }
  function dashed(x, pts, color) {
    x.save(); x.strokeStyle = color; x.lineWidth = 1; x.setLineDash([4, 5]); x.beginPath();
    pts.forEach(function (p, i) { i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]); }); x.stroke(); x.restore();
  }
  /* point on a nail in canvas space: u across (-1..1), v along (0..1) */
  function nailPt(o, u, v) {
    var a = o.angle || 0, Wd = (o.width || o.len * 0.5) / 2, lx = u * Wd, ly = -v * o.len;
    return [o.x + lx * Math.cos(a) - ly * Math.sin(a), o.y + lx * Math.sin(a) + ly * Math.cos(a)];
  }
  function outlineNail(x, o, color, grow) {
    var pts = [], i, v, k = grow || 1.12;
    function hw(v) { if (v < 0.5) return 1; var t = (v - 0.5) / 0.5; return 0.955 * Math.pow(Math.max(0, 1 - Math.pow(t, 1.9)), 0.62); }
    for (i = 0; i <= 40; i++) { v = i / 40; pts.push(nailPt(o, hw(v) * k, v * 1.04)); }
    for (i = 40; i >= 0; i--) { v = i / 40; pts.push(nailPt(o, -hw(v) * k, v * 1.04)); }
    dashed(x, pts, color);
  }

  /* ---------- hero: a fan of pink nails rising over the bottle ---------- */
  var hero = { p: 1 };
  function drawHero() {
    var cv = $('#heroFan'); if (!cv) return;
    var c = fit(cv), L = Math.min(c.w * 0.17, c.h * 0.72), R = c.h * 1.5;
    drawFan(c.x, { x: c.w * 0.5, y: c.h * 0.86 + R, radius: R, len: L, spread: 0.5, ratio: 0.48, seed: 5, progress: hero.p, frenchAt: [1, 3] });
  }

  /* ---------- method: one large cream nail with the structure mapped on it ---------- */
  var method = { p: 1, o: null };
  var METHOD_V = [[0.62, 0.7], [0, 0.46], [-0.45, 0.28], [0.72, 0.22]];
  function methodScene(w, h, o, prog) {
    var off = document.createElement('canvas'); off.width = Math.round(w * DPR); off.height = Math.round(h * DPR);
    var x = off.getContext('2d'); x.setTransform(DPR, 0, 0, DPR, 0, 0);
    var L = o.len;
    /* the structure layer, dashed, a little larger than the nail */
    outlineNail(x, o, 'rgba(244,233,234,.32)', 1.14);
    [0.06, 0.46, 0.88].forEach(function (v) { dashed(x, [nailPt(o, -1.5, v), nailPt(o, 1.5, v)], 'rgba(244,233,234,.2)'); });
    drawNail(x, Object.assign({}, o, { progress: prog }));
    /* the apex: a side view of the curve next to the nail */
    var s0 = nailPt(o, 1.75, 0.02), s1 = nailPt(o, 1.75, 1.0);
    x.save(); x.strokeStyle = 'rgba(244,233,234,.55)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(s0[0], s0[1]);
    x.bezierCurveTo(s0[0] + L * 0.14, s0[1] - L * 0.3, s0[0] + L * 0.1, s1[1] + L * 0.25, s1[0], s1[1]); x.stroke();
    x.fillStyle = '#F4E9EA'; x.beginPath(); x.arc(s0[0] + L * 0.1, s0[1] - L * 0.46, 3.5, 0, 7); x.fill(); x.restore();
    METHOD_V.forEach(function (q) { var p = nailPt(o, q[0], q[1]); x.beginPath(); x.arc(p[0], p[1], 3.5, 0, 7); x.strokeStyle = 'rgba(42,20,24,.8)'; x.lineWidth = 1.5; x.fillStyle = '#F4E9EA'; x.fill(); x.stroke(); });
    return off;
  }
  /* painted once per size (bare and finished), then each scroll frame only reveals the finished one from the cuticle up */
  function drawMethod() {
    var cv = $('#methodNail'); if (!cv) return;
    var c = fit(cv), x = c.x, small = c.w < 500;
    var L = Math.min(c.h * 0.8, c.w * (small ? 0.95 : 0.9));
    var key = c.w + 'x' + c.h;
    if (method.key !== key) {
      var o = Object.assign({ x: c.w * 0.5, y: c.h * 0.5 + L * 0.5, len: L, width: L * 0.5, angle: 0, seed: 11, strokes: 520 }, ON_DARK);
      method.o = o; method.key = key;
      method.bare = methodScene(c.w, c.h, o, 0);
      method.done = methodScene(c.w, c.h, o, 1);
      method.tmp = document.createElement('canvas'); method.tmp.width = method.done.width; method.tmp.height = method.done.height;
      drawConnectors();
    }
    var p = Math.max(0, Math.min(1, method.p));
    if (p >= 1) { x.drawImage(method.done, 0, 0, c.w, c.h); return; }
    x.drawImage(method.bare, 0, 0, c.w, c.h);
    if (p <= 0) return;
    var mo = method.o, edge = mo.y - mo.len * Math.min(1.02, p * 1.04), fade = mo.len * 0.06;
    var t = method.tmp, tx = t.getContext('2d');
    tx.setTransform(1, 0, 0, 1, 0, 0); tx.globalCompositeOperation = 'source-over';
    tx.clearRect(0, 0, t.width, t.height); tx.drawImage(method.done, 0, 0);
    tx.globalCompositeOperation = 'destination-in';
    var g = tx.createLinearGradient(0, (edge - fade) * DPR, 0, edge * DPR);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    tx.fillStyle = g; tx.fillRect(0, 0, t.width, t.height);
    tx.globalCompositeOperation = 'source-over';
    x.drawImage(t, 0, 0, c.w, c.h);
  }
  function drawConnectors() {
    var svg = $('#methodLines'), grid = $('#methodGrid'), cv = $('#methodNail');
    if (!svg || !method.o || getComputedStyle(svg).display === 'none') return;
    var g = grid.getBoundingClientRect(), cr = cv.getBoundingClientRect(), out = '';
    $$('.co', grid).forEach(function (co) {
      var dot = $('.dot', co); if (!dot) return;
      var q = METHOD_V[+co.dataset.pt], d = dot.getBoundingClientRect(), bp = nailPt(method.o, q[0], q[1]);
      var bx = cr.left - g.left + bp[0], by = cr.top - g.top + bp[1];
      var dx = d.left - g.left + d.width / 2, dy = d.top - g.top + d.height / 2;
      out += '<line x1="' + dx.toFixed(1) + '" y1="' + dy.toFixed(1) + '" x2="' + bx.toFixed(1) + '" y2="' + by.toFixed(1) + '" stroke="rgba(244,233,234,.28)" stroke-width="1"/>';
    });
    svg.innerHTML = out;
  }

  /* ---------- treatment cards ---------- */
  function drawCards() {
    $$('canvas[data-art]').forEach(function (cv) {
      var c = fit(cv), x = c.x, W = c.w, H = c.h, k = cv.dataset.art;
      if (k === 'gel') {
        var L = Math.min(H * 0.52, W * 0.19), R = H * 1.3;
        drawFan(x, { x: W * 0.5, y: H * 0.5 + L * 0.5 + R, radius: R, len: L, spread: 0.66, ratio: 0.48, seed: 3, frenchAt: [1, 3] });
      }
      if (k === 'build') {
        var o = { x: W * 0.5, y: H * 0.86, len: H * 0.74, width: H * 0.3, seed: 8 };
        drawNail(x, o);
        /* the natural nail line under the extension */
        dashed(x, [nailPt(o, -1.35, 0.42), nailPt(o, 1.35, 0.42)], 'rgba(42,20,24,.4)');
        var e = nailPt(o, 1.35, 0.42); x.fillStyle = '#2A1418'; x.beginPath(); x.arc(e[0], e[1], 3, 0, 7); x.fill();
      }
      if (k === 'toes') {
        var sizes = [1, 0.72, 0.64, 0.56, 0.48], tot = 0, gap = W * 0.035, base = Math.min(W * 0.2, H * 0.36);
        sizes.forEach(function (s) { tot += base * s + gap; }); var px = W * 0.5 + tot / 2;
        sizes.forEach(function (s, i) {
          var w = base * s; px -= w / 2 + gap / 2;
          drawNail(x, { x: px, y: H * 0.72 - (i ? H * 0.02 * (5 - i) : 0), len: w * 1.05, width: w, angle: (i - 2) * 0.05, seed: 20 + i, texture: 0.8 });
          px -= w / 2 + gap / 2;
        });
      }
      if (k === 'brow') drawBrow(x, { x: W * 0.5, y: H * 0.58, width: W * 0.74, progress: 1, seed: 11, tones: [[42, 20, 24], [62, 32, 38], [52, 26, 31], [80, 44, 50]], under: 'rgba(42,20,24,' });
    });
  }

  /* ---------- steps: each drop shows the nail at that stage ---------- */
  var steps = { i: 0 };
  function drawStep() {
    $$('canvas[data-step]').forEach(function (cv) {
      var c = fit(cv), x = c.x, L = Math.min(c.h * 0.56, c.w * 0.9);
      var o = Object.assign({ x: c.w * 0.5, y: c.h * 0.47 + L * 0.5, len: L, width: L * 0.5, seed: 4, strokes: 320 }, ON_DARK);
      var i = +cv.dataset.step;
      if (i === 0) { x.save(); x.globalAlpha = 0.45; drawNail(x, Object.assign({}, o, { ink: [96, 64, 70], light: [150, 120, 126], texture: 0.2, gloss: false })); x.restore(); outlineNail(x, o, 'rgba(244,233,234,.5)', 1); }
      if (i === 1) { outlineNail(x, o, 'rgba(244,233,234,.3)', 1.14); drawNail(x, Object.assign({}, o, { ink: [112, 80, 86], light: [200, 175, 180], texture: 0.25 })); }
      if (i === 2) { drawNail(x, Object.assign({}, o, { ink: [96, 64, 70], light: [150, 120, 126], texture: 0.2, gloss: false })); drawNail(x, Object.assign({}, o, { progress: 0.62, gloss: false, shadow: false })); outlineNail(x, o, 'rgba(244,233,234,.35)', 1.14); }
      if (i === 3) { drawNail(x, o); sparkle(x, nailPt(o, -0.55, 0.78), L * 0.07); sparkle(x, nailPt(o, 0.9, 0.3), L * 0.045); }
    });
  }
  function sparkle(x, p, r) {
    x.save(); x.fillStyle = '#F4E9EA'; x.beginPath();
    x.moveTo(p[0], p[1] - r); x.quadraticCurveTo(p[0], p[1], p[0] + r * 0.35, p[1]); x.quadraticCurveTo(p[0], p[1], p[0], p[1] + r);
    x.quadraticCurveTo(p[0], p[1], p[0] - r * 0.35, p[1]); x.quadraticCurveTo(p[0], p[1], p[0], p[1] - r); x.fill(); x.restore();
  }

  /* ---------- booking: a pink fan on dark ---------- */
  function drawBook() {
    var cv = $('#bookFan'); if (!cv) return;
    var c = fit(cv), L = Math.min(c.h * 0.74, c.w * 0.17), R = c.h * 2.2;
    drawFan(c.x, Object.assign({ x: c.w * 0.5, y: c.h * 0.9 + R, radius: R, len: L, spread: 0.5, ratio: 0.48, seed: 9 }, ON_DARK));
  }

  /* ---------- gallery: round beads riding a moving wave, an endless loop (as at Bar) ---------- */
  var IM = [
    ['red-french', 'פרנץ׳ אדום'], ['lilac-french', 'פרנץ׳ סגול'], ['nude-glitter', 'ניוד ונצנצים'], ['floral-french', 'פרנץ׳ פרחוני'], ['cobalt', 'כחול מלא'],
    ['dot-french', 'פרנץ׳ נקודות'], ['white-french', 'פרנץ׳ לבן'], ['bow-french', 'פרנץ׳ עם פפיון'], ['nude-ombre', 'ניוד בגוון חם'], ['lace-french', 'פרנץ׳ תחרה']
  ];
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var gal = { sec: null, box: null, svg: null, beads: [], W: 0, H: 0, cfg: null, t: 0, off: 0, run: false, last: 0, held: false };
  function galCfg() {
    var W = gal.sec.clientWidth, H = gal.sec.clientHeight, m = W < 820;
    gal.W = W; gal.H = H;
    gal.cfg = m
      ? { base: H * 0.6, A: 22, f: 0.016 * 390 / Math.max(W, 320), D: 104, step: 128, speed: 22 }
      : { base: H * 0.56, A: 34, f: 0.0062 * 1440 / Math.max(W, 900), D: Math.min(150, W * 0.105), step: Math.min(190, W * 0.132), speed: 30 };
    gal.svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    gal.beads.forEach(function (b, i) {
      var d = i % 2 === 0 ? gal.cfg.D : gal.cfg.D * 0.78; b.d = d;
      b.el.style.width = d + 'px'; b.el.style.height = d + 'px';
    });
  }
  function galY(x) { var c = gal.cfg; return c.base + c.A * Math.sin(x * c.f + 0.6 + gal.t * 0.35); }
  function galFrame() {
    var c = gal.cfg, W = gal.W, H = gal.H, L = IM.length * c.step, d = 'M0 ' + H + ' L0 ' + galY(0).toFixed(1), line = 'M0 ' + galY(0).toFixed(1);
    for (var x = 12; x <= W + 12; x += 12) { var y = galY(x).toFixed(1); d += ' L' + x + ' ' + y; line += ' L' + x + ' ' + y; }
    d += ' L' + (W + 12) + ' ' + H + ' Z';
    if (!gal.p1) {
      gal.svg.innerHTML = '<path fill="#F4E9EA"/><path fill="none" stroke="#F4E9EA" stroke-width="1" transform="translate(0 -14)" opacity=".35"/>';
      gal.p1 = gal.svg.firstChild; gal.p2 = gal.svg.lastChild;
    }
    gal.p1.setAttribute('d', d); gal.p2.setAttribute('d', line);
    var start = W + c.D * 0.6;
    gal.beads.forEach(function (b, i) {
      var pos = ((i * c.step + gal.off) % L + L) % L, cx = start - pos;
      var out = cx < -c.D || cx > W + c.D;
      if (out !== b.out) { b.out = out; b.el.style.visibility = out ? 'hidden' : ''; b.el.tabIndex = out ? -1 : 0; }
      if (out) return;
      b.el.style.transform = 'translate3d(' + (cx - b.d / 2).toFixed(1) + 'px,' + (galY(cx) - b.d / 2).toFixed(1) + 'px,0)';
    });
  }
  function galLoop(now) {
    if (!gal.run) return;
    var dt = Math.min(0.05, (now - (gal.last || now)) / 1000); gal.last = now;
    if (!gal.held) { gal.t += dt; gal.off += gal.cfg.speed * dt; }
    galFrame();
    requestAnimationFrame(galLoop);
  }
  function buildGallery() {
    gal.sec = $('#work'); gal.box = $('#beads'); gal.svg = $('#gWave');
    if (!gal.box) return;
    if (gal.built) { galCfg(); galFrame(); return; }
    gal.built = true;
    var h = '';
    IM.forEach(function (it, i) {
      h += '<button type="button" class="bead" role="listitem" data-i="' + i + '" aria-label="' + it[1] + ', תמונה ' + (i + 1) + ', לפתיחה בגדול">' +
        '<img src="images/' + it[0] + '.jpg" alt="" loading="lazy" decoding="async">' +
        '<span class="lab" aria-hidden="true"><i>' + String(i + 1).padStart(2, '0') + '</i>' + it[1] + '</span></button>';
    });
    gal.box.innerHTML = h;
    gal.beads = $$('.bead', gal.box).map(function (el) { return { el: el, d: 0 }; });
    galCfg();
    gal.off = gal.cfg.D * 1.1 + 30;
    galFrame();
    /* keyboard users: hold the row still while a photo has focus */
    gal.box.addEventListener('focusin', function () { gal.held = true; });
    gal.box.addEventListener('focusout', function () { gal.held = false; });
    if (!reduce && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting && !gal.run) { gal.run = true; gal.last = 0; requestAnimationFrame(galLoop); }
          if (!e.isIntersecting) gal.run = false;
        });
      }, { rootMargin: '100px' }).observe(gal.sec);
    }
  }

  function drawPath() {
    var box = $('#path'), line = $('#pathLine'); if (!box || !line) return;
    /* layout boxes (offsets), so the pop in scale of a drop never shifts the line */
    var r = { left: 0, top: 0, width: box.clientWidth, height: box.clientHeight };
    var R = $$('.drop', box).map(function (d) { var st = d.parentNode, l = st.offsetLeft + d.offsetLeft, t = st.offsetTop + d.offsetTop; return { left: l, top: t, width: d.offsetWidth, height: d.offsetHeight, right: l + d.offsetWidth }; });
    line.parentNode.setAttribute('viewBox', '0 0 ' + r.width + ' ' + r.height);
    /* each link leaves a drop from the side that faces the next one, and curves down into the next drop's tip,
       so it only runs through empty space and never under the text */
    var d = '', f = function (v) { return v.toFixed(1); };
    for (var i = 0; i < R.length - 1; i++) {
      var a = R[i], b = R[i + 1], left = b.left + b.width / 2 < a.left + a.width / 2;
      var sx = (left ? a.left : a.right) - r.left, sy = a.top - r.top + a.height * 0.62;
      var ex = b.left - r.left + b.width / 2, ey = b.top - r.top + 2;
      d += 'M' + f(sx) + ' ' + f(sy) + ' C' + f(ex) + ' ' + f(sy) + ' ' + f(ex) + ' ' + f(sy) + ' ' + f(ex) + ' ' + f(ey) + ' ';
    }
    line.setAttribute('d', d.trim());
  }

  function placeHl() {
    var hl = $('#hl'), th = $('.table .th.bar'), tb = $('.table');
    if (!hl || !th) return;
    var a = th.getBoundingClientRect(), b = tb.getBoundingClientRect();
    hl.style.left = (a.left - b.left) + 'px'; hl.style.width = a.width + 'px';
  }

  /* ---------- the spinning badge: every letter placed by hand around the ring.
     Safari draws Hebrew on an SVG textPath with the letters reversed, so no textPath here. ---------- */
  function buildBadge(lang) {
    var g = $('#badgeRing'); if (!g) return;
    var en = lang === 'en', txt = g.getAttribute(en ? 'data-en' : 'data-he'), chars = Array.from(txt), n = chars.length, step = 360 / n, out = '';
    chars.forEach(function (ch, i) {
      if (ch === ' ') return;
      /* Hebrew reads right to left, so it runs counter clockwise around the top; English runs clockwise */
      var a = (en ? 1 : -1) * i * step;
      out += '<text x="85" y="23" text-anchor="middle" transform="rotate(' + a.toFixed(2) + ' 85 85)">' + (ch === '<' ? '&lt;' : ch) + '</text>';
    });
    g.innerHTML = out;
  }
  buildBadge('he');

  function drawAll() { buildGallery(); drawHero(); method.key = null; drawMethod(); drawConnectors(); drawCards(); drawStep(); drawPath(); drawBook(); placeHl(); }
  window.HadasArt = { buildBadge: buildBadge, drawAll: drawAll, drawHero: drawHero, drawMethod: drawMethod, drawCards: drawCards, drawStep: drawStep, drawPath: drawPath, drawConnectors: drawConnectors, placeHl: placeHl, hero: hero, method: method, steps: steps, IM: IM, gal: gal, galFrame: galFrame, nailPt: nailPt };
  if (!window.HADAS_MAIN) {
    var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    ready.then(drawAll);
    window.addEventListener('resize', function () { drawAll(); });
  }
})();
