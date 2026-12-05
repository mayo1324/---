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
  function drawMethod() {
    var cv = $('#methodNail'); if (!cv) return;
    var c = fit(cv), x = c.x, small = c.w < 500;
    var L = Math.min(c.h * 0.8, c.w * (small ? 0.95 : 0.9));
    var o = Object.assign({ x: c.w * 0.5, y: c.h * 0.5 + L * 0.5, len: L, width: L * 0.5, angle: 0, seed: 11, progress: method.p, strokes: 520 }, ON_DARK);
    method.o = o;
    /* the structure layer, dashed, a little larger than the nail */
    outlineNail(x, o, 'rgba(244,233,234,.32)', 1.14);
    [0.06, 0.46, 0.88].forEach(function (v) { dashed(x, [nailPt(o, -1.5, v), nailPt(o, 1.5, v)], 'rgba(244,233,234,.2)'); });
    drawNail(x, o);
    /* the apex: a side view of the curve next to the nail */
    var s0 = nailPt(o, 1.75, 0.02), s1 = nailPt(o, 1.75, 1.0);
    x.save(); x.strokeStyle = 'rgba(244,233,234,.55)'; x.lineWidth = 1.2; x.beginPath(); x.moveTo(s0[0], s0[1]);
    x.bezierCurveTo(s0[0] + L * 0.14, s0[1] - L * 0.3, s0[0] + L * 0.1, s1[1] + L * 0.25, s1[0], s1[1]); x.stroke();
    x.fillStyle = '#F4E9EA'; x.beginPath(); x.arc(s0[0] + L * 0.1, s0[1] - L * 0.46, 3.5, 0, 7); x.fill(); x.restore();
    METHOD_V.forEach(function (q) { var p = nailPt(o, q[0], q[1]); x.beginPath(); x.arc(p[0], p[1], 3.5, 0, 7); x.strokeStyle = 'rgba(42,20,24,.8)'; x.lineWidth = 1.5; x.fillStyle = '#F4E9EA'; x.fill(); x.stroke(); });
    drawConnectors();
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

  /* ---------- steps: one nail that changes with each step ---------- */
  var steps = { i: 2 };
  function drawStep() {
    var cv = $('#stepNail'); if (!cv) return;
    var c = fit(cv), x = c.x, L = Math.min(c.h * 0.62, c.w * 0.95);
    var o = Object.assign({ x: c.w * 0.5, y: c.h * 0.5 + L * 0.5, len: L, width: L * 0.5, seed: 4, strokes: 420 }, ON_DARK);
    var i = steps.i;
    if (i === 0) { x.save(); x.globalAlpha = 0.45; drawNail(x, Object.assign({}, o, { ink: [96, 64, 70], light: [150, 120, 126], texture: 0.2, gloss: false })); x.restore(); outlineNail(x, o, 'rgba(244,233,234,.5)', 1); }
    if (i === 1) { outlineNail(x, o, 'rgba(244,233,234,.3)', 1.14); drawNail(x, Object.assign({}, o, { ink: [112, 80, 86], light: [200, 175, 180], texture: 0.25 })); }
    if (i === 2) { drawNail(x, Object.assign({}, o, { ink: [96, 64, 70], light: [150, 120, 126], texture: 0.2, gloss: false })); drawNail(x, Object.assign({}, o, { progress: 0.62, gloss: false, shadow: false })); outlineNail(x, o, 'rgba(244,233,234,.35)', 1.14); }
    if (i === 3) { drawNail(x, o); sparkle(x, nailPt(o, -0.55, 0.78), L * 0.07); sparkle(x, nailPt(o, 0.9, 0.3), L * 0.045); }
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

  /* ---------- gallery collage ---------- */
  var IM = [
    ['red-french', 'פרנץ׳ אדום', 'alm'], ['lilac-french', 'פרנץ׳ סגול', 'round'], ['nude-glitter', 'ניוד ונצנצים', 'alm'], ['floral-french', 'פרנץ׳ פרחוני', 'rect'],
    ['dot-french', 'פרנץ׳ נקודות', 'rect'], ['cobalt', 'כחול מלא', 'alm'], ['bow-french', 'פרנץ׳ עם פפיון', 'round'], ['white-french', 'פרנץ׳ לבן', 'alm']
  ];
  var COLS = { desk: [[0, 4], [1, 5], [2, 6], [3, 7]], mob: [[0, 1, 4, 7], [2, 3, 5, 6]] };
  function buildCollage() {
    var box = $('#collage'); if (!box) return;
    var mob = window.innerWidth < 820, cols = mob ? COLS.mob : COLS.desk, h = '';
    if (box.dataset.mode === (mob ? 'mob' : 'desk')) return;
    box.dataset.mode = mob ? 'mob' : 'desk';
    cols.forEach(function (col, ci) {
      h += '<div class="col c' + ci + '">';
      col.forEach(function (i) {
        var it = IM[i];
        h += '<button type="button" class="ph ' + it[2] + '" role="listitem" data-i="' + i + '" aria-label="' + it[1] + ', תמונה ' + (i + 1) + ', לפתיחה בגדול">' +
          '<span class="fr"><img src="images/' + it[0] + '.jpg" alt="" loading="lazy" decoding="async"></span>' +
          '<span class="lab" aria-hidden="true"><i>' + String(i + 1).padStart(2, '0') + '</i>' + it[1] + '</span></button>';
      });
      h += '</div>';
    });
    box.innerHTML = h;
  }

  function placeHl() {
    var hl = $('#hl'), th = $('.table .th.bar'), tb = $('.table');
    if (!hl || !th) return;
    var a = th.getBoundingClientRect(), b = tb.getBoundingClientRect();
    hl.style.left = (a.left - b.left) + 'px'; hl.style.width = a.width + 'px';
  }

  function drawAll() { buildCollage(); drawHero(); drawMethod(); drawCards(); drawStep(); drawBook(); placeHl(); }
  window.HadasArt = { drawAll: drawAll, drawHero: drawHero, drawMethod: drawMethod, drawCards: drawCards, drawStep: drawStep, drawConnectors: drawConnectors, placeHl: placeHl, hero: hero, method: method, steps: steps, IM: IM, nailPt: nailPt };
  if (!window.HADAS_MAIN) {
    var ready = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
    ready.then(drawAll);
    window.addEventListener('resize', function () { drawAll(); });
  }
})();
