/* Roni Atias, HOUSE OF BEAUTY: motion, smooth scroll, canvas art and the small things that make it feel good. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var hasGsap = !!(window.gsap && window.ScrollTrigger);
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var DPR = Math.min(2, window.devicePixelRatio || 1);
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var S = window.BarSound || { tap: function () {}, soft: function () {}, hover: function () {}, pop: function () {}, whoosh: function () {}, chime: function () {}, unlock: function () {}, set: function () {}, isOn: function () { return false; } };

  var LIGHT = '#EFE7E3', DARK = '#2A1B1E';
  var CREAM = [[239, 231, 227], [228, 218, 213], [247, 242, 239], [220, 208, 202], [235, 226, 221]];
  var CREAM_UNDER = 'rgba(239,231,227,';
  var MOCHA = [[42, 27, 30], [52, 35, 38], [36, 23, 26]];

  if (!hasGsap) {
    doc.classList.remove('js');
    var ib = $('#intro'); if (ib) ib.hidden = true;
  } else {
    gsap.registerPlugin(ScrollTrigger);
  }

  /* ---------- canvas helpers ---------- */
  function fit(cv) {
    var r = cv.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (cv.width !== w * DPR || cv.height !== h * DPR) { cv.width = w * DPR; cv.height = h * DPR; }
    var x = cv.getContext('2d'); x.setTransform(DPR, 0, 0, DPR, 0, 0); x.clearRect(0, 0, w, h);
    return { x: x, w: w, h: h };
  }
  /* mapping lines with small diamonds (no circles in this brand) */
  function diamond(x, px, py, r) { x.beginPath(); x.moveTo(px, py - r); x.lineTo(px + r, py); x.lineTo(px, py + r); x.lineTo(px - r, py); x.closePath(); x.fill(); }
  function mapLines(x, o, color, dot) {
    var pts = [0.02, 0.5, 0.985].map(function (t) { return browPoint(t, o); });
    x.save(); x.strokeStyle = color; x.lineWidth = 1; x.setLineDash([4, 5]);
    pts.forEach(function (p) { x.beginPath(); x.moveTo(p[0], p[1] - o.width * 0.3); x.lineTo(p[0], p[1] + o.width * 0.3); x.stroke(); });
    x.setLineDash([]); x.fillStyle = dot;
    pts.forEach(function (p) { diamond(x, p[0], p[1] - o.width * 0.02, Math.min(5.5, Math.max(3.5, o.width * 0.016))); });
    x.restore();
  }
  function outline(x, o, color) {
    x.save(); x.strokeStyle = color; x.setLineDash([4, 5]); x.lineWidth = 1.1; x.beginPath();
    for (var i = 0; i <= 60; i++) { var p = browPoint(i / 60, o); x.lineTo(p[0], p[1] - o.width * 0.05); }
    x.stroke(); x.restore();
  }
  function gloss(x, o) {
    /* a soft shine along the brow, cast as a shadow from far off canvas so it blurs in every browser */
    var m = x.getTransform ? x.getTransform() : { a: 1 }, OFF = 20000;
    x.save(); x.globalCompositeOperation = 'screen';
    x.shadowColor = 'rgba(255,250,246,.6)'; x.shadowBlur = Math.max(4, o.width * 0.05) * m.a; x.shadowOffsetX = OFF * m.a;
    x.strokeStyle = '#000'; x.lineWidth = Math.max(4, o.width * 0.035); x.lineCap = 'round'; x.beginPath();
    for (var i = 8; i <= 40; i++) { var p = browPoint(i / 60, o); x.lineTo(p[0] - OFF, p[1] - o.width * 0.045); }
    x.stroke(); x.restore();
  }
  /* an eye study: brow above, lifted lashes below */
  function eye(x, W, H, opt) {
    opt = opt || {};
    var bw = W * (opt.bw || 0.62), lw = W * (opt.lw || 0.5);
    drawBrow(x, { x: W * 0.5, y: H * (opt.by || 0.34), width: bw, progress: 1, seed: opt.seed || 11, count: Math.round(bw * 1.9), tones: opt.tones, under: opt.under });
    drawLashes(x, { x: W * 0.5 + lw * 0.04, y: H * (opt.ly || 0.7), width: lw, lift: 1, seed: opt.lseed || 5, tones: opt.tones });
  }

  /* treatment cards: each drawing plays its own treatment as the card scrolls in */
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function eio(v) { return v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2; }
  /* mapping lines that start spread apart and close in on the brow */
  function mapClose(x, o, s) {
    var pts = [0.02, 0.5, 0.985].map(function (t) { return browPoint(t, o); });
    var mid = o.x;
    x.save(); x.strokeStyle = 'rgba(42,27,30,' + (0.18 + 0.3 * s) + ')'; x.lineWidth = 1; x.setLineDash([4, 5]);
    pts.forEach(function (p, i) {
      var dx = i === 1 ? 0 : (p[0] > mid ? 1 : -1) * o.width * 0.2 * (1 - s), lift = i === 1 ? -o.width * 0.12 * (1 - s) : 0;
      x.beginPath(); x.moveTo(p[0] + dx, p[1] - o.width * 0.3 + lift); x.lineTo(p[0] + dx, p[1] + o.width * 0.3 + lift); x.stroke();
    });
    x.setLineDash([]);
    if (s > 0.92) { x.globalAlpha = (s - 0.92) / 0.08; x.fillStyle = DARK; pts.forEach(function (p) { diamond(x, p[0], p[1] - o.width * 0.02, Math.min(5, Math.max(3.2, o.width * 0.016))); }); }
    x.restore();
  }
  var artP = {};
  function drawCard(cv) {
    var c = fit(cv), x = c.x, W = c.w, H = c.h, k = cv.dataset.art, p = artP[k] == null ? (reduce || !hasGsap ? 1 : 0) : artP[k];
    var o = { x: W * 0.5, y: H * 0.56, width: W * 0.78, progress: 1, seed: 11 };
    if (k === 'nat') {
      var close = eio(clamp01(p / 0.6)), grow = clamp01((p - 0.3) / 0.7);
      outline(x, o, 'rgba(42,27,30,' + (0.34 * (1 - grow)) + ')');
      if (grow > 0) { o.progress = grow; drawBrow(x, o); }
      mapClose(x, o, close);
    }
    if (k === 'micro') {
      outline(x, o, 'rgba(42,27,30,.34)');
      var mp = clamp01((p - 0.06) / 0.86);
      o.count = Math.round(W * 1.15); o.underlay = false; o.seed = 5; o.progress = mp;
      var tip = mp > 0 ? drawBrow(x, o) : browPoint(0, o).reduce(function (a, v, i) { a[i ? 'y' : 'x'] = v; return a; }, {});
      if (mp < 1) { /* the blade, drawing stroke after stroke */
        var a = Math.max(0, 1 - mp * 0.2), len = Math.min(46, W * 0.17);
        x.save(); x.globalAlpha = mp >= 0.98 ? (1 - mp) / 0.02 : 1; x.strokeStyle = DARK; x.lineWidth = 1.6; x.lineCap = 'round';
        x.beginPath(); x.moveTo(tip.x, tip.y - 4); x.lineTo(tip.x + len * 0.42, tip.y - 4 - len); x.stroke();
        x.fillStyle = DARK; diamond(x, tip.x, tip.y - 4, 3.2 * a + 1); x.restore();
      }
    }
    if (k === 'lash') drawLashes(x, { x: W * 0.5, y: H * 0.66, width: W * 0.66, lift: eio(clamp01((p - 0.08) / 0.8)), seed: 5 });
    if (k === 'lift') {
      var cb = eio(clamp01((p - 0.08) / 0.78));
      o.comb = cb; drawBrow(x, o);
      if (cb > 0.85) { x.save(); x.globalAlpha = (cb - 0.85) / 0.15; gloss(x, o); x.restore(); }
    }
  }
  function drawArt() { $$('canvas[data-art]').forEach(drawCard); }

  /* booking card: one panel whose drawing follows the visit, step by step */
  var stepNow = 1;
  function drawStep() {
    var cv = $('#stepArt'); if (!cv) return;
    var c = fit(cv), x = c.x, W = c.w, H = c.h, k = stepNow;
    var o = { x: W * 0.5, y: H * 0.4, width: W * 0.6, progress: 1, seed: 11 };
    var L = { x: W * 0.52, y: H * 0.76, width: W * 0.48, seed: 5, lower: false };
    if (k === 1) { outline(x, o, 'rgba(42,27,30,.35)'); L.lift = 0; drawLashes(x, L); }
    if (k === 2) { outline(x, o, 'rgba(42,27,30,.4)'); mapLines(x, o, 'rgba(42,27,30,.4)', DARK); L.lift = 0.35; drawLashes(x, L); }
    if (k === 3) { drawBrow(x, o); gloss(x, o); L.lift = 1; drawLashes(x, L); }
  }

  /* hero: a dark eyelid rises from the cream page, lashes on its crest and a brow above it */
  var hero = { p: reduce || !hasGsap ? 1 : 0, l: reduce || !hasGsap ? 1 : 0 };
  function heroGeom(W, H) {
    var mob = W < 600;
    var Wl = mob ? W * 1.55 : W * 0.95, cx = mob ? W * 0.5 : W * 0.46, base = mob ? H * 0.72 : H * 0.75;
    var K = mob ? 0.44 : 0.5, peak = base - 0.15 * Wl, lash = 0.2 * Wl * K;
    var bw = mob ? W * 0.62 : W * 0.5;
    return { mob: mob, Wl: Wl, cx: cx, base: base, K: K, peak: peak, bw: bw, bx: cx - Wl * 0.03, by: peak - lash - bw * 0.1 };
  }
  function drawHero() {
    var cv = $('#heroShape'); if (!cv) return;
    var c = fit(cv), x = c.x, W = c.w, H = c.h, g = heroGeom(W, H);
    var L = { x: g.cx, y: g.base, width: g.Wl };
    /* the lid: lash line on top, falling away into a soft tail at the outer side */
    x.fillStyle = DARK; x.beginPath();
    x.moveTo(Math.min(0, g.cx - g.Wl / 2) - 2, H + 2);
    for (var i = 0; i <= 90; i++) { var p = lashPoint(1 - i / 90, L); i ? x.lineTo(p[0], p[1]) : x.lineTo(p[0], p[1]); }
    var ex = g.cx + g.Wl / 2;
    x.bezierCurveTo(ex + W * 0.02, g.base + (H - g.base) * 0.3, ex + W * 0.035, H * 0.94, ex + W * 0.03, H + 2);
    x.closePath(); x.fill();
    /* two fine cream lines that follow the lid's curve */
    [[18, 0.26], [32, 0.12]].forEach(function (r) {
      var d = r[0] * (g.mob ? 0.8 : 1), n = Math.round(90 * Math.min(1, hero.p * 1.2));
      x.save(); x.strokeStyle = 'rgba(239,231,227,' + r[1] + ')'; x.lineWidth = 1; x.beginPath();
      for (var k = 0; k <= n; k++) { var q = lashPoint(0.04 + 0.92 * k / 90, L); k ? x.lineTo(q[0], q[1] + d) : x.moveTo(q[0], q[1] + d); }
      x.stroke(); x.restore();
    });
    drawLashes(x, { x: g.cx, y: g.base, width: g.Wl, lift: hero.l, progress: Math.min(1, hero.p * 1.15), seed: 5, lid: false, lower: false, tones: MOCHA, len: g.K, weight: 1.15 });
    /* the brow above, hair by hair */
    drawBrow(x, { x: g.bx, y: g.by, width: g.bw, progress: Math.max(0, Math.min(1, (hero.p - 0.25) / 0.75)), seed: 7, count: Math.round(g.bw * 2.2), underlay: false });
    placeTweezers(W, H, g);
  }
  /* the closed tweezers rest on the lid, tip among the lashes */
  var TW_AR = 272 / 2400, TW_TIP = [0.4954, 0.9865];
  function placeTweezers(W, H, g) {
    var tw = $('#heroTw'), gl = $('#heroGlint'); if (!tw) return;
    var tip = lashPoint(g.mob ? 0.62 : 0.6, { x: g.cx, y: g.base, width: g.Wl });
    var h = H * (g.mob ? 0.5 : 0.48), w = h * TW_AR, tx = tip[0], ty = tip[1] - g.Wl * 0.035;
    [tw, gl].forEach(function (el) {
      if (!el) return;
      el.style.height = h + 'px'; el.style.width = w + 'px';
      el.style.left = (tx - TW_TIP[0] * w) + 'px'; el.style.top = (ty - TW_TIP[1] * h) + 'px';
      el.style.rotate = (g.mob ? 146 : 150) + 'deg';
    });
  }

  /* booking: lifted lashes over the title */
  function drawBook() {
    var cv = $('#bookLash'); if (!cv) return;
    var c = fit(cv);
    drawLashes(c.x, { x: c.w * 0.5, y: c.h * 0.78, width: c.w * 0.88, lift: 1, seed: 9, tones: CREAM });
  }

  /* seams: each section rises into the one above as a wave of its own colour, with a lash line on its crest */
  function seamGeom(cv, w, h) {
    var a = (cv.dataset.seam || '3,r').split(','), seed = +a[0], flip = a[1] === 'l';
    var p1 = seed * 0.77, p2 = seed * 1.31, f1 = Math.PI * 2 * 1.15 / w, f2 = Math.PI * 2 * 2.3 / w;
    var cx = w * (flip ? 0.3 : 0.7);
    return { seed: seed, flip: flip, cx: cx, Wl: w * 0.3, base: 0, yAt: function (xx) { return h * (0.56 + 0.26 * (0.62 * Math.sin(xx * f1 + p1) + 0.38 * Math.sin(xx * f2 + p2))); } };
  }
  function drawSeams() {
    $$('canvas.seam').forEach(function (cv) {
      var c = fit(cv), x = c.x, w = c.w, h = c.h, g = seamGeom(cv, w, h);
      if (cv.classList.contains('cwave')) { /* one bold cream wave between the hero and the work */
        var f4 = Math.PI * 2 * 0.9 / w, f5 = Math.PI * 2 * 1.7 / w;
        x.fillStyle = LIGHT; x.beginPath();
        for (var cx2 = 0; cx2 <= w + 4; cx2 += 4) { var ty = h * (0.2 + 0.14 * Math.sin(cx2 * f4 + 0.6)); cx2 ? x.lineTo(cx2, ty) : x.moveTo(cx2, ty); }
        for (cx2 = w + 4; cx2 >= 0; cx2 -= 4) x.lineTo(cx2, h * (0.66 + 0.16 * (0.65 * Math.sin(cx2 * f4 + 2.4) + 0.35 * Math.sin(cx2 * f5 + 1.1))));
        x.closePath(); x.fill();
        return;
      }
      if (cv.classList.contains('band')) { /* a dark wave ribbon, thick and thin, laid over the cream */
        var f3 = Math.PI * 2 * 1.6 / w;
        x.fillStyle = cv.classList.contains('light') ? LIGHT : DARK; x.beginPath();
        for (var bx = 0; bx <= w + 4; bx += 4) { var yy = g.yAt(bx) * 0.7; bx ? x.lineTo(bx, yy) : x.moveTo(bx, yy); }
        for (bx = w + 4; bx >= 0; bx -= 4) x.lineTo(bx, g.yAt(bx) * 0.7 + h * (0.2 + 0.16 * (1 + Math.sin(bx * f3 + 1.3))));
        x.closePath(); x.fill();
        return;
      }
      x.fillStyle = cv.parentElement.classList.contains('dark') ? DARK : LIGHT;
      x.beginPath(); x.moveTo(0, h + 1);
      for (var xx = 0; xx <= w + 4; xx += 4) x.lineTo(xx, g.yAt(xx));
      x.lineTo(w + 4, h + 1); x.closePath(); x.fill();
    });
  }

  /* ---------- the thread: one fine hair that runs from wave to wave through the whole page ---------- */
  var thread = { pts: [], head: -1, target: 0, drawn: null };
  function bez(out, p0, p1, p2, p3, step) {
    var len = Math.hypot(p3[0] - p0[0], p3[1] - p0[1]) + 1, n = Math.max(6, Math.ceil(len / (step || 5)));
    for (var i = out.length ? 1 : 0; i <= n; i++) {
      var t = i / n, u = 1 - t;
      out.push([u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0], u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]]);
    }
  }
  function buildThread() {
    var cv = $('#thread'); if (!cv) return;
    var sy = window.scrollY || window.pageYOffset || 0, vw = document.documentElement.clientWidth;
    var wrap = $('#about .wrap') || $('main .wrap'), wl = wrap.getBoundingClientRect().left;
    var side = Math.round(Math.max(9, Math.min(70, wl * 0.42)));
    var nodes = $$('canvas.seam:not(.cwave)').map(function (sc) {
      var r = sc.getBoundingClientRect(), g = seamGeom(sc, r.width, r.height), top = r.top + sy;
      var cy = top + g.yAt(g.cx);
      return { g: g, top: top, h: r.height, cx: g.cx, cy: cy, xs: g.flip ? side : vw - side, dark: sc.parentElement.classList.contains('dark'), y: function (xx) { return top + g.yAt(xx); } };
    });
    if (!nodes.length) return;
    var pts = [], i, n, nx;
    for (i = 0; i < nodes.length; i++) {
      n = nodes[i]; nx = nodes[i + 1];
      var secTop = n.top + n.h, dir = n.xs > n.cx ? 1 : -1;
      /* out of the lashes and down to this section's margin */
      bez(pts, [n.cx, n.cy], [n.cx + dir * n.g.Wl * 0.4, n.cy + 10], [n.xs, secTop - 10], [n.xs, secTop + 90]);
      var end;
      if (nx) end = nx.top - 30;
      else { var wm = $('.wordmark'); end = wm ? wm.getBoundingClientRect().top + sy - 20 : secTop + 300; }
      /* along the margin, with a soft sway */
      var y0 = secTop + 90, run = Math.max(0, end - y0), steps = Math.ceil(run / 6);
      for (var k = 1; k <= steps; k++) { var yy = y0 + run * k / steps; pts.push([n.xs + Math.sin((yy - y0) / 260) * 5 * Math.min(1, (yy - y0) / 120, (end - yy) / 120), yy]); }
      if (nx) { /* across, into the next wave's lashes */
        var d2 = nx.cx > n.xs ? 1 : -1;
        bez(pts, [n.xs, end], [n.xs, end + 30], [nx.cx - d2 * nx.g.Wl * 0.6, nx.cy - 4], [nx.cx, nx.cy]);
      } else {
        /* the last stretch underlines the name in the footer */
        var t = $('.wordmark'), rr = null;
        if (t && t.firstChild) { var rg = document.createRange(); rg.selectNodeContents(t); rr = rg.getBoundingClientRect(); }
        if (rr) {
          var by = rr.bottom + sy - rr.height * 0.12, l = rr.left - 6, rt = rr.right + 10, d3 = n.xs < vw / 2 ? 1 : -1;
          var a0 = d3 > 0 ? l : rt, a1 = d3 > 0 ? rt : l;
          bez(pts, [n.xs, end], [n.xs, by], [a0 - d3 * 20, by + 10], [a0 + d3 * (rr.width * 0.12), by + 6]);
          bez(pts, [a0 + d3 * (rr.width * 0.12), by + 6], [a0 + d3 * rr.width * 0.5, by + 2], [a1 - d3 * rr.width * 0.2, by + 4], [a1, by - rr.height * 0.18]);
        }
      }
    }
    /* colour: opposite to the ground under each point; gaps where the gallery strip passes */
    var hides = $$('.gallery').map(function (el) { var r = el.getBoundingClientRect(), hd = $('.gallery-head', el).getBoundingClientRect(); return [hd.bottom + sy + 10, r.bottom + sy]; });
    var mx = -1e9;
    thread.pts = pts.map(function (p) {
      var j = -1; for (var q = 0; q < nodes.length; q++) if (p[1] >= nodes[q].y(p[0])) j = q;
      var dark = j < 0 ? true : nodes[j].dark, hid = hides.some(function (h) { return p[1] > h[0] && p[1] < h[1]; });
      mx = Math.max(mx, p[1]);
      return { x: p[0], y: p[1], m: mx, c: dark ? 1 : 0, h: hid };
    });
    thread.drawn = null; renderThread(true);
  }
  function renderThread(force) {
    var cv = $('#thread'); if (!cv || !thread.pts.length) return;
    var sy = window.scrollY || window.pageYOffset || 0, vh = window.innerHeight;
    var docH = document.documentElement.scrollHeight, near = Math.max(0, Math.min(1, 1 - (docH - sy - vh) / (vh * 0.6)));
    thread.target = reduce ? 1e9 : sy + vh * (0.8 + 0.5 * near);
    if (thread.head < 0 || reduce) thread.head = thread.target; else thread.head += (thread.target - thread.head) * 0.14;
    var key = Math.round(sy) + ':' + Math.round(thread.head);
    if (!force && key === thread.drawn) return;
    thread.drawn = key;
    var c = fit(cv), x = c.x, P = thread.pts, last = null;
    x.lineCap = 'round'; x.lineJoin = 'round';
    var cur = -1, i;
    for (i = 0; i < P.length; i++) {
      var p = P[i]; if (p.m > thread.head) break;
      var y = p.y - sy, onScreen = y > -40 && y < vh + 40;
      var prev = P[i - 1];
      if (prev && onScreen && !p.h && !prev.h) {
        if (cur !== p.c) { if (cur >= 0) x.stroke(); cur = p.c; x.beginPath(); x.strokeStyle = p.c ? 'rgba(239,231,227,.62)' : 'rgba(42,27,30,.5)'; x.lineWidth = 1.25; x.moveTo(prev.x, prev.y - sy); }
        x.lineTo(p.x, y);
      }
      last = p;
    }
    if (cur >= 0) x.stroke();
    if (last && i < P.length && !last.h) { x.fillStyle = last.c ? LIGHT : DARK; diamond(x, last.x, last.y - sy, 3.6); }
  }

  /* method: dark brow drawn by scroll, mapping lines and connectors to the callouts */
  var method = { p: reduce || !hasGsap ? 1 : 0, o: null };
  var METHOD_T = [0.02, 0.5, 0.985, 0.24];
  function drawMethod() {
    var cv = $('#methodBrow'); if (!cv) return;
    var c = fit(cv), x = c.x, w = c.w * (c.w < 500 ? 0.86 : 0.78);
    var o = { x: c.w * 0.5, y: c.h * 0.5 + w * 0.06, width: w, progress: 1, seed: 7, count: Math.round(w * 2.6), tones: CREAM, under: CREAM_UNDER };
    method.o = o;
    var key = c.w + 'x' + c.h;
    if (method.key !== key) {
      var off = document.createElement('canvas'); off.width = c.w * DPR; off.height = c.h * DPR;
      var ox = off.getContext('2d'); ox.setTransform(DPR, 0, 0, DPR, 0, 0); drawBrow(ox, o);
      method.cache = off; method.key = key;
    }
    var lp = Math.max(0, Math.min(1, (method.p - 0.15) / 0.5));
    if (lp > 0) {
      x.save(); x.globalAlpha = lp; mapLines(x, o, 'rgba(239,231,227,.3)', LIGHT);
      if (c.w < 500) { /* on a phone the notes sit below, so the brow carries their numbers */
        x.fillStyle = 'rgba(239,231,227,.85)'; x.font = 'italic 400 17px Cormorant, Georgia, serif'; x.textAlign = 'center';
        [['01', 0], ['02', 3], ['03', 1], ['04', 2]].forEach(function (n) {
          var bp = browPoint(METHOD_T[n[1]], o), dy = n[1] === 3 ? w * 0.13 : -w * 0.09;
          x.fillText(n[0], bp[0], bp[1] + dy);
        });
      }
      x.restore();
    }
    if (method.p > 0) {
      if (method.p >= 1) x.drawImage(method.cache, 0, 0, c.w, c.h);
      else {
        var edge = browPoint(method.p, o)[0], fadeW = w * 0.08;
        if (!method.tmp || method.tmp.width !== method.cache.width || method.tmp.height !== method.cache.height) {
          method.tmp = document.createElement('canvas'); method.tmp.width = method.cache.width; method.tmp.height = method.cache.height;
        }
        var tx = method.tmp.getContext('2d');
        tx.setTransform(1, 0, 0, 1, 0, 0); tx.globalCompositeOperation = 'source-over';
        tx.clearRect(0, 0, method.tmp.width, method.tmp.height);
        tx.drawImage(method.cache, 0, 0);
        tx.globalCompositeOperation = 'destination-in';
        var g = tx.createLinearGradient((edge - fadeW) * DPR, 0, edge * DPR, 0);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
        tx.fillStyle = g; tx.fillRect(0, 0, method.tmp.width, method.tmp.height);
        tx.globalCompositeOperation = 'source-over';
        x.drawImage(method.tmp, 0, 0, c.w, c.h);
      }
    }
    drawConnectors();
  }
  function drawConnectors() {
    var svg = $('#methodLines'), grid = $('#methodGrid'), cv = $('#methodBrow');
    if (!svg || !method.o || getComputedStyle(svg).display === 'none') return;
    var g = grid.getBoundingClientRect(), cr = cv.getBoundingClientRect(), out = '';
    $$('.co', grid).forEach(function (co) {
      var dot = $('.dot', co); if (!dot || getComputedStyle(dot).display === 'none') return;
      var t = METHOD_T[+co.dataset.pt] || 0, d = dot.getBoundingClientRect();
      var bp = browPoint(t, method.o), bx = cr.left - g.left + bp[0], by = cr.top - g.top + bp[1];
      if (+co.dataset.pt === 3) by += method.o.width * 0.04;
      var dx = d.left - g.left + d.width / 2, dy = d.top - g.top + d.height / 2;
      var a = Math.max(0, Math.min(1, (method.p - t * 0.8) / 0.2));
      var ex = dx + (bx - dx) * a, ey = dy + (by - dy) * a;
      out += '<line x1="' + dx.toFixed(1) + '" y1="' + dy.toFixed(1) + '" x2="' + ex.toFixed(1) + '" y2="' + ey.toFixed(1) + '" stroke="rgba(239,231,227,.3)" stroke-width="1"/>';
      if (a >= 1) out += '<rect x="' + (bx - 3.5).toFixed(1) + '" y="' + (by - 3.5).toFixed(1) + '" width="7" height="7" fill="none" stroke="rgba(239,231,227,.8)" transform="rotate(45 ' + bx.toFixed(1) + ' ' + by.toFixed(1) + ')"/>';
    });
    svg.innerHTML = out;
  }

  /* the soft column highlight sits behind Roni's column */
  function placeHl() {
    var hl = $('#hl'), th = $('.table .th.bar'), tb = $('.table');
    if (!hl || !th) return;
    var a = th.getBoundingClientRect(), b = tb.getBoundingClientRect();
    hl.style.left = (a.left - b.left) + 'px'; hl.style.width = a.width + 'px';
  }
  function drawAll() { drawArt(); drawHero(); drawBook(); drawMethod(); drawStep(); drawSeams(); placeHl(); buildThread(); }

  /* ---------- smooth scroll ---------- */
  var lenis = null;
  if (hasGsap && !reduce && window.Lenis) {
    lenis = new Lenis({ lerp: 0.075, smoothWheel: true, wheelMultiplier: 0.95, touchMultiplier: 1.4 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
  }
  function scrollToEl(el) {
    if (!el) return;
    var off = el.id === 'top' ? 0 : -10;
    if (lenis) lenis.scrollTo(el, { offset: off, duration: 1.5, easing: function (t) { return 1 - Math.pow(1 - t, 4); } });
    else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    setTimeout(function () { el.focus({ preventScroll: true }); }, reduce ? 0 : 900);
  }

  /* ---------- nav and menu ---------- */
  var nav = $('#nav'), sheet = $('#sheet'), scrim = $('#scrim'), menuBtn = $('#menuBtn');
  function setSheet(open) {
    sheet.classList.toggle('open', open); scrim.classList.toggle('on', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) { nav.classList.remove('away'); if (lenis) lenis.stop(); var f = $('a', sheet); if (f) setTimeout(function () { f.focus(); }, 300); }
    else { if (lenis) lenis.start(); }
  }
  menuBtn.addEventListener('click', function () { setSheet(!sheet.classList.contains('open')); });
  scrim.addEventListener('click', function () { setSheet(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && sheet.classList.contains('open')) { setSheet(false); menuBtn.focus(); }
  });
  $$('a[data-scroll]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      var id = a.getAttribute('href'); if (!id || id.charAt(0) !== '#') return;
      e.preventDefault(); setSheet(false); scrollToEl($(id));
    });
  });
  var lastY = 0;
  function onScroll(y) {
    var down = y > lastY + 2, up = y < lastY - 2;
    if (y < 160 || up) nav.classList.remove('away');
    else if (down && !sheet.classList.contains('open')) nav.classList.add('away');
    lastY = y;
  }
  if (lenis) lenis.on('scroll', function (l) { onScroll(l.scroll); });
  else window.addEventListener('scroll', function () { onScroll(window.scrollY); }, { passive: true });

  /* ---------- sound ---------- */
  var snds = $$('[data-snd]');
  function syncSnd() { snds.forEach(function (b) { b.setAttribute('aria-pressed', S.isOn() ? 'true' : 'false'); }); }
  syncSnd();
  snds.forEach(function (b) { b.addEventListener('click', function () { S.set(!S.isOn()); syncSnd(); }); });
  window.addEventListener('pointerdown', function () { S.unlock(); }, { once: true, capture: true });
  window.addEventListener('keydown', function () { S.unlock(); }, { once: true, capture: true });
  document.addEventListener('click', function (e) {
    var t = e.target.closest('a, button'); if (!t || t.hasAttribute('data-snd')) return;
    if (t.classList.contains('bead')) return;
    S.tap();
  });

  /* ---------- magnetic buttons ---------- */
  if (hasGsap && finePointer && !reduce) {
    $$('.btn').forEach(function (b) {
      var qx = gsap.quickTo(b, 'x', { duration: 0.6, ease: 'power3.out' }), qy = gsap.quickTo(b, 'y', { duration: 0.6, ease: 'power3.out' });
      b.addEventListener('mousemove', function (e) {
        var r = b.getBoundingClientRect();
        qx((e.clientX - r.left - r.width / 2) * 0.22); qy((e.clientY - r.top - r.height / 2) * 0.3);
      });
      b.addEventListener('mouseleave', function () { qx(0); qy(0); });
    });
  }

  /* ---------- gallery: the photos ride a moving cream wave, all the same size ---------- */
  var IM = [['lash-brown', 'הרמת ריסים'], ['brow-soft', 'עיצוב גבות'], ['lash-lift', 'הרמת ריסים'], ['microblading', 'עיצוב גבות'], ['lash-blue', 'הרמת ריסים'], ['brow-spoolie', 'גבות טבעיות'], ['lash-green', 'הרמת ריסים'], ['brow-define', 'עיצוב גבות'], ['lash-hazel', 'הרמת ריסים'], ['brow-face', 'גבות טבעיות']];
  var gal = { sec: $('#work'), box: $('#beads'), svg: $('#gWave'), beads: [], W: 0, H: 0, cfg: null, t: 0, off: 0, run: false, last: 0, held: false };
  function galCfg() {
    var W = gal.sec.clientWidth, H = gal.sec.clientHeight, m = W < 820;
    gal.W = W; gal.H = H;
    gal.cfg = m
      ? { base: H * 0.56, A: 20, f: 0.016 * 390 / Math.max(W, 320), D: 112, step: 140, speed: 22 }
      : { base: H * 0.55, A: 32, f: 0.0062 * 1440 / Math.max(W, 900), D: Math.min(150, W * 0.104), step: Math.min(200, W * 0.14), speed: 30 };
    gal.svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    gal.beads.forEach(function (b) { b.d = gal.cfg.D; b.el.style.width = b.d + 'px'; b.el.style.height = b.d + 'px'; });
  }
  function galY(x) { var c = gal.cfg; return c.base + c.A * Math.sin(x * c.f + 0.6 + gal.t * 0.35); }
  function galFrame() {
    var c = gal.cfg, W = gal.W, H = gal.H, L = Math.max(IM.length * c.step, W + c.D * 2), d = 'M0 ' + H + ' L0 ' + galY(0).toFixed(1), line = 'M0 ' + galY(0).toFixed(1);
    for (var x = 12; x <= W + 12; x += 12) { var y = galY(x).toFixed(1); d += ' L' + x + ' ' + y; line += ' L' + x + ' ' + y; }
    d += ' L' + (W + 12) + ' ' + H + ' Z';
    if (!gal.p1) {
      gal.svg.innerHTML = '<path fill="' + LIGHT + '"/><path fill="none" stroke="' + LIGHT + '" stroke-width="1" transform="translate(0 -14)" opacity=".35"/>';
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
    if (!gal.box) return;
    var h = '';
    IM.forEach(function (it, i) {
      h += '<button type="button" class="bead" role="listitem" data-i="' + i + '" aria-label="' + beadLabel(i) + '">' +
        '<img src="images/' + it[0] + '.jpg" alt="" decoding="async" width="600" height="600">' +
        '<span class="lab" aria-hidden="true"><i>' + String(i + 1).padStart(2, '0') + '</i>' + it[1] + '</span></button>';
    });
    gal.box.innerHTML = h;
    gal.beads = $$('.bead', gal.box).map(function (el) { return { el: el, d: 0 }; });
    galCfg();
    gal.off = gal.cfg.D * 1.1 + 30;
    galFrame();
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
    if (finePointer) $$('.btn, .fcard, .bead').forEach(function (b) { b.addEventListener('mouseenter', function () { S.hover(); }); });
    gal.box.addEventListener('click', function (e) {
      var b = e.target.closest('.bead'); if (!b) return;
      openLb(+b.dataset.i, b);
    });
  }

  /* lightbox */
  var lb = $('#lb'), lbFrom = null;
  function openLb(i, from) {
    var it = IM[i]; lbFrom = from;
    $('#lbImg').src = 'images/' + it[0] + '.jpg'; $('#lbImg').alt = tr(it[1]);
    $('#lbCap').textContent = tr(it[1]);
    S.soft();
    if (lb.showModal) lb.showModal(); else lb.setAttribute('open', '');
    if (lenis) lenis.stop();
    if (hasGsap && !reduce) gsap.fromTo(lb, { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'expo.out' });
  }
  function closeLb() { if (lb.close) lb.close(); else lb.removeAttribute('open'); }
  lb.addEventListener('close', function () { if (lenis) lenis.start(); if (lbFrom) lbFrom.focus({ preventScroll: true }); });
  $('#lbClose').addEventListener('click', closeLb);
  lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });

  /* ---------- scroll motion ---------- */
  function scrollMotion() {
    if (!hasGsap) return;
    var els = $$('[data-reveal]');
    if (reduce) { gsap.set(els, { opacity: 1, y: 0 }); return; }
    /* everything floats up with the scroll itself, so it never pops or jumps */
    els.forEach(function (el) {
      var sib = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
      gsap.fromTo(el, { opacity: 0, y: 60 }, {
        opacity: 1, y: 0, ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top ' + (100 - Math.min(sib, 3) * 2) + '%', end: 'top 70%', scrub: 1.1 }
      });
    });
    /* each section's content drifts in a little slower than the page */
    gsap.utils.toArray('main > section:not(.hero), footer').forEach(function (sec) {
      var inner = sec.querySelectorAll(':scope > .wrap');
      if (!inner.length) return;
      gsap.fromTo(inner, { y: 90 }, { y: 0, ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top 25%', scrub: 1.2 } });
    });
    /* the hero sinks softly as you leave it */
    gsap.fromTo('.hero-copy .kick, .hero-copy .h1, .hero-copy .lead, .hero-copy .row', { y: 0 }, { y: -40, ease: 'none', immediateRender: false, scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    gsap.to(method, {
      p: 1, ease: 'none', onUpdate: drawMethod,
      scrollTrigger: { trigger: '#methodGrid', start: 'top 80%', end: 'center 45%', scrub: 0.8 }
    });

    /* parallax */
    gsap.to('#heroTw, #heroGlint', { y: -30, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    $$('.ghost').forEach(function (g) {
      gsap.fromTo(g, { xPercent: -6 }, { xPercent: 6, ease: 'none', scrollTrigger: { trigger: g.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    gsap.fromTo('#cmpTw', { y: 60, rotate: 14 }, { y: -60, rotate: 4, ease: 'none', scrollTrigger: { trigger: '.about', start: 'top bottom', end: 'bottom top', scrub: true } });

    /* treatment cards rise in a little wave */
    if (window.innerWidth > 820) gsap.utils.toArray('.card').forEach(function (c, i) {
      gsap.fromTo(c, { yPercent: 0 }, { yPercent: i % 2 ? -5 : 5, ease: 'none', scrollTrigger: { trigger: '.cards', start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    /* each treatment card plays its drawing as it comes up */
    $$('canvas[data-art]').forEach(function (cv) {
      var k = cv.dataset.art; artP[k] = 0;
      ScrollTrigger.create({ trigger: cv, start: 'top 94%', end: 'top 38%', scrub: 0.7, onUpdate: function (self) { artP[k] = self.progress; drawCard(cv); } });
    });

    /* booking: the three steps follow the scroll through the card */
    if ($('.book-card')) ScrollTrigger.create({
      trigger: '.book-card', start: 'top 75%', end: 'bottom 45%',
      onUpdate: function (self) { setStep(1 + Math.min(2, Math.floor(self.progress * 3))); }
    });

    /* the table: every tick lands, one after another */
    if ($('.table')) gsap.from('.trow .d1', { scale: 0, duration: 0.7, ease: 'back.out(2.4)', stagger: 0.12, scrollTrigger: { trigger: '.table', start: 'top 85%', once: true } });

    /* the thread follows the reader down the page */
    gsap.ticker.add(function () { renderThread(false); });
    ScrollTrigger.addEventListener('refresh', buildThread);

    gsap.from('.wordmark', { yPercent: 40, opacity: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.wordmark', start: 'top 95%', once: true } });
  }
  function setStep(k) {
    if (k === stepNow && setStep.done) return;
    setStep.done = true; stepNow = k;
    $$('.stps .step').forEach(function (s, i) { s.classList.toggle('on', i + 1 === k); });
    $$('.stage-bar i').forEach(function (b, i) { b.classList.toggle('on', i + 1 === k); });
    var n = $('#stageNum'); if (n) n.textContent = '0' + k;
    var cv = $('#stepArt');
    if (hasGsap && !reduce && cv) gsap.fromTo(cv, { opacity: 0.2, scale: 0.97 }, { opacity: 1, scale: 1, duration: 0.7, ease: 'expo.out', onStart: drawStep });
    else drawStep();
  }

  /* ---------- hero entrance ---------- */
  function heroIn() {
    if (!hasGsap || reduce) { hero.p = 1; drawHero(); return; }
    var tl = gsap.timeline();
    tl.to('[data-hero]', { opacity: 1, y: 0, duration: 1.3, ease: 'expo.out', stagger: 0.1 }, 0)
      .to('#heroShape', { opacity: 1, y: 0, duration: 1.6, ease: 'expo.out' }, 0)
      .to('#heroTw, #heroGlint', { opacity: 1, y: 0, duration: 1.6, ease: 'expo.out' }, 0.15)
      .to('.hero .chip', { opacity: 1, scale: 1, y: 0, duration: 1, ease: 'back.out(1.8)', stagger: 0.12 }, 0.6)
      .to(hero, { p: 1, duration: 1.8, ease: 'power2.inOut', onUpdate: drawHero }, 0.35)
      /* then the lash lift happens in front of you, and the tweezers follow it up */
      .to(hero, { l: 1, duration: 1.7, ease: 'power3.inOut', onUpdate: drawHero }, 1.55)
      .fromTo('#heroTw, #heroGlint', { rotation: -9 }, { rotation: 0, duration: 1.7, ease: 'power3.inOut' }, 1.55);
  }
  function heroPrep() {
    if (!hasGsap || reduce) return;
    gsap.set('[data-hero]', { opacity: 0, y: 36 });
    gsap.set('#heroShape', { opacity: 0, y: 60 });
    gsap.set('#heroTw, #heroGlint', { opacity: 0, y: 80 });
    gsap.set('.hero .chip', { opacity: 0, scale: 0.8, y: 14 });
  }

  /* ---------- intro: the tweezers open, set a lash line, the lashes lift, a brow is drawn, then the logo ---------- */
  function intro(done) {
    var box = $('#intro');
    var seen = false; try { seen = sessionStorage.getItem('roni-intro') === '1'; } catch (e) {}
    if (!box || !hasGsap || reduce || seen) { if (box) box.hidden = true; done(); return; }
    try { sessionStorage.setItem('roni-intro', '1'); } catch (e) {}
    box.hidden = false;
    if (lenis) lenis.stop();
    doc.style.overflow = 'hidden';

    var cv = $('#introCanvas'), closed = $('#ibClosed'), open = $('#ibOpen'), glint = $('#ibGlint');
    var brand = $('#ibBrand'), count = $('#ibCount'), skip = $('#ibSkip'), grain = $('.ib-grain', box);
    var IMG = { c: { el: closed, ar: 272 / 2400, tip: [0.4954, 0.9865] }, o: { el: open, ar: 478 / 2400, tip: [0.1018, 0.9866] } };
    var W, H, mob, th, lo, bo;
    var st = { n: 0, op: 0, which: 'c', tx: 0, ty: 0, rot: -6, g: 0, lash: 0, lift: 0, brow: 0, follow: false, y0: 40 };

    function layout() {
      W = window.innerWidth; H = window.innerHeight; mob = W < 820;
      var lw = mob ? Math.min(W * 0.84, H * 0.5) : Math.min(W * 0.42, H * 0.78);
      lo = { x: W * 0.5, y: mob ? H * 0.43 : H * 0.47, width: lw, seed: 5 };
      bo = { x: W * 0.5, y: lo.y - lw * 0.36, width: lw * 1.08, seed: 7 };
      th = mob ? H * 0.4 : H * 0.52;
      gsap.set(brand, { top: lo.y + lw * (mob ? 0.2 : 0.16) });
    }
    function place(k, tx, ty, rot, op) {
      var m = IMG[k], h = th, w = h * m.ar, el = m.el;
      el.style.height = h + 'px'; el.style.width = w + 'px';
      el.style.transformOrigin = (m.tip[0] * 100) + '% ' + (m.tip[1] * 100) + '%';
      el.style.transform = 'translate(' + (tx - m.tip[0] * w).toFixed(1) + 'px,' + (ty - m.tip[1] * h).toFixed(1) + 'px) rotate(' + rot.toFixed(2) + 'deg)';
      el.style.opacity = op;
      if (k === 'c') {
        glint.style.height = h + 'px'; glint.style.width = w + 'px';
        glint.style.transformOrigin = el.style.transformOrigin; glint.style.transform = el.style.transform;
        glint.style.backgroundPosition = (125 - 160 * st.g) + '% 0';
        glint.style.opacity = st.g > 0 && st.g < 1 ? op : 0;
      }
    }
    function render() {
      var c = fit(cv);
      if (st.brow > 0) drawBrow(c.x, Object.assign({}, bo, { progress: st.brow, underlay: st.brow >= 1, count: Math.round(bo.width * 2) }));
      if (st.lash > 0) {
        var tip = drawLashes(c.x, Object.assign({}, lo, { progress: st.lash, lift: st.lift }));
        if (st.follow) { st.tx = tip.x; st.ty = tip.y + 3; }
      }
      place('c', st.tx, st.ty + st.y0, st.rot, st.which === 'c' ? st.op : 0);
      place('o', st.tx, st.ty + st.y0, st.rot, st.which === 'o' ? st.op : 0);
      count.textContent = String(Math.round(st.n)).padStart(3, '0');
    }
    layout();
    st.tx = W * 0.5; st.ty = mob ? H * 0.74 : H * 0.8;
    var start = lashPoint(0.001, lo);
    try {
      var gc = document.createElement('canvas'); gc.width = gc.height = 180; var gx = gc.getContext('2d'), id = gx.createImageData(180, 180);
      for (var q = 0; q < id.data.length; q += 4) { var v = Math.random() * 255; id.data[q] = id.data[q + 1] = id.data[q + 2] = v; id.data[q + 3] = 255; }
      gx.putImageData(id, 0, 0); grain.style.backgroundImage = 'url(' + gc.toDataURL() + ')';
    } catch (e) {}
    gsap.set(brand, { opacity: 0, y: 26 });
    render();

    var tl = gsap.timeline({ onUpdate: render, onComplete: finish });
    tl.to(st, { n: 100, duration: 5.9, ease: 'power1.inOut' }, 0)
      .to(st, { op: 1, y0: 0, duration: 1, ease: 'expo.out' }, 0.1)
      .to(st, { g: 1, duration: 0.9, ease: 'power2.inOut' }, 0.35)
      .set(st, { g: 0 }, 1.25)
      .add(function () { S.pop(); }, 1.2)
      .set(st, { which: 'o' }, 1.2)
      .set(st, { which: 'c' }, 1.6)
      .to(st, { tx: start[0], ty: start[1] + 3, rot: mob ? 162 : 158, duration: 0.9, ease: 'power3.inOut' }, 1.55)
      .add(function () { st.follow = true; S.whoosh(); }, 2.45)
      .to(st, { lash: 1, duration: 1.35, ease: 'sine.inOut' }, 2.45)
      .add(function () { st.follow = false; }, 3.8)
      .to(st, { tx: '+=' + (W * 0.35), ty: '+=' + (H * 0.5), rot: '+=14', op: 0, duration: 0.8, ease: 'power2.in' }, 3.8)
      .to(st, { lift: 1, duration: 0.9, ease: 'back.out(1.4)' }, 3.85)
      .to(st, { brow: 1, duration: 1.1, ease: 'sine.inOut' }, 4.1)
      .to(brand, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out' }, 4.75)
      .add(function () { S.chime(); }, 4.9)
      .to(skip, { opacity: 0, duration: 0.4 }, 4.7)
      .to(count, { opacity: 0, duration: 0.4 }, 5.6)
      .to({}, { duration: 0.5 }, 5.9);

    var ended = false;
    function finish() {
      if (ended) return; ended = true;
      tl.kill();
      gsap.to(box, {
        clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut',
        onComplete: function () { box.hidden = true; doc.style.overflow = ''; if (lenis) lenis.start(); }
      });
      setTimeout(done, 350);
    }
    skip.addEventListener('click', function () { S.unlock(); finish(); });
    window.addEventListener('resize', function () { if (!ended) { layout(); render(); } });
  }

  /* ---------- language ---------- */
  var EN = window.BAR_EN || { text: {}, attr: {} }, lang = 'he';
  function tr(he) { return lang === 'en' && EN.text[he] ? EN.text[he] : he; }
  function beadLabel(i) {
    var it = IM[i];
    return lang === 'en' ? tr(it[1]) + ', photo ' + (i + 1) + ', open larger' : it[1] + ', תמונה ' + (i + 1) + ', לפתיחה בגדול';
  }
  var WA = 'https://wa.me/972547357656?text=';
  var WA_HE = WA + encodeURIComponent('היי רוני, הגעתי מהאתר ואשמח לקבוע תור');
  var WA_EN = WA + encodeURIComponent('Hi Roni, I found you through your website and would love to book');
  function setLang(l, quiet) {
    lang = l;
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) { var p = n.parentNode && n.parentNode.nodeName; return p === 'SCRIPT' || p === 'STYLE' ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; }
    });
    var n;
    while ((n = walker.nextNode())) {
      if (n.__he == null) { if (!n.nodeValue.trim()) continue; n.__he = n.nodeValue; }
      var raw = n.__he, key = raw.trim();
      if (l === 'en' && EN.text[key]) n.nodeValue = raw.replace(key, EN.text[key]);
      else n.nodeValue = raw;
    }
    $$('[aria-label], img[alt]').forEach(function (el) {
      ['aria-label', 'alt'].forEach(function (a) {
        if (!el.hasAttribute(a)) return;
        var k = 'he' + a.replace('-', '');
        if (el.dataset[k] == null) el.dataset[k] = el.getAttribute(a);
        var he = el.dataset[k];
        el.setAttribute(a, l === 'en' && EN.attr[he] ? EN.attr[he] : he);
      });
    });
    $$('.bead').forEach(function (b) { b.setAttribute('aria-label', beadLabel(+b.dataset.i)); });
    $$('a[data-wa]').forEach(function (a) { a.href = l === 'en' ? WA_EN : WA_HE; });
    doc.lang = l;
    if (!setLang.he) setLang.he = document.title;
    document.title = l === 'en' ? EN.title : setLang.he;
    var lb2 = $('#lang');
    if (lb2) { lb2.textContent = l === 'en' ? 'עב' : 'EN'; lb2.setAttribute('lang', l === 'en' ? 'he' : 'en'); lb2.setAttribute('aria-label', l === 'en' ? 'גרסה בעברית' : 'English version'); }
    try { localStorage.setItem('roni-lang', l); } catch (e) {}
    if (!quiet) { drawAll(); if (hasGsap) ScrollTrigger.refresh(); }
  }
  var langBtn = $('#lang');
  if (langBtn) langBtn.addEventListener('click', function () {
    var next = lang === 'en' ? 'he' : 'en';
    if (hasGsap && !reduce) {
      gsap.to('main, footer', { opacity: 0, duration: 0.25, ease: 'power1.in', onComplete: function () {
        setLang(next); gsap.to('main, footer', { opacity: 1, duration: 0.5, ease: 'power2.out' });
      } });
    } else setLang(next);
  });

  /* ---------- boot ---------- */
  function boot() {
    buildGallery();
    $$('a[data-wa]').forEach(function (a) { a.href = WA_HE; });
    var saved = 'he'; try { saved = localStorage.getItem('roni-lang') || 'he'; } catch (e) {}
    if (saved === 'en') setLang('en', true);
    heroPrep();
    drawAll();
    scrollMotion();
    intro(heroIn);
    if (reduce) window.addEventListener('scroll', function () { renderThread(true); }, { passive: true });
    var rt, lastW = window.innerWidth;
    if (hasGsap) ScrollTrigger.config({ ignoreMobileResize: true });
    window.addEventListener('resize', function () {
      if (window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      clearTimeout(rt);
      rt = setTimeout(function () { drawAll(); if (gal.cfg) { galCfg(); galFrame(); } if (hasGsap) ScrollTrigger.refresh(); }, 160);
    });
  }
  window.__drawAll = function () { drawAll(); };
  var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 1500); })]).then(boot);
})();
