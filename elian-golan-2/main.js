/* Elian Golan: motion, smooth scroll, canvas art and the small things that make it feel good.
   Built on the studio template: same reveal, float, parallax and language systems, new hero, steps, gallery and intro. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var hasGsap = !!(window.gsap && window.ScrollTrigger);
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var DPR = Math.min(2, window.devicePixelRatio || 1);
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var S = window.ElianSound || { tap: function () {}, soft: function () {}, hover: function () {}, pop: function () {}, whoosh: function () {}, chime: function () {}, unlock: function () {}, set: function () {}, isOn: function () { return false; } };

  var PHONE = '972506762283';
  var K_INTRO = 'elian2-intro', K_LANG = 'elian2-lang';
  var IVORY = [[237, 233, 225], [226, 221, 211], [246, 244, 239], [214, 208, 197], [232, 228, 219]];
  var IVORY_UNDER = 'rgba(237,233,225,';
  var INK = 'rgba(17,28,36,';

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
  function mapLines(x, o, color, dot) {
    var pts = [0.02, 0.5, 0.985].map(function (t) { return browPoint(t, o); });
    x.save(); x.strokeStyle = color; x.lineWidth = 1; x.setLineDash([4, 5]);
    pts.forEach(function (p) { x.beginPath(); x.moveTo(p[0], p[1] - o.width * 0.3); x.lineTo(p[0], p[1] + o.width * 0.3); x.stroke(); });
    x.setLineDash([]); x.fillStyle = dot;
    pts.forEach(function (p) { x.beginPath(); x.arc(p[0], p[1] - o.width * 0.02, Math.min(4.5, Math.max(3, o.width * 0.014)), 0, 7); x.fill(); });
    x.restore();
  }
  function thread(x, o, color) {
    /* the mapping thread: one taut line through the brow's top edge */
    var a = browPoint(0, o), b = browPoint(1, o);
    x.save(); x.strokeStyle = color; x.lineWidth = 1.2; x.beginPath();
    x.moveTo(a[0] + o.width * 0.12, a[1] - o.width * 0.1); x.lineTo(b[0] - o.width * 0.12, b[1] - o.width * 0.1); x.stroke(); x.restore();
  }
  function outline(x, o, color) {
    x.save(); x.strokeStyle = color; x.setLineDash([4, 5]); x.lineWidth = 1.1; x.beginPath();
    for (var i = 0; i <= 60; i++) { var p = browPoint(i / 60, o); x.lineTo(p[0], p[1] - o.width * 0.05); }
    x.stroke(); x.restore();
  }
  function gloss(x, o) {
    x.save(); x.globalCompositeOperation = 'screen';
    if ('filter' in x) x.filter = 'blur(' + Math.max(3, o.width * 0.035) + 'px)';
    x.strokeStyle = 'rgba(250,250,246,.65)'; x.lineWidth = Math.max(4, o.width * 0.035); x.lineCap = 'round'; x.beginPath();
    for (var i = 8; i <= 40; i++) { var p = browPoint(i / 60, o); x.lineTo(p[0], p[1] - o.width * 0.045); }
    x.stroke(); x.restore();
  }
  function lash(x, W, H, brow) {
    var cx = W * 0.5, cy = H * (brow ? 0.62 : 0.5), R = W * 0.33, z = 9;
    var rr = function () { z = (z * 16807) % 2147483647; return z / 2147483647; };
    x.strokeStyle = INK + '.75)'; x.lineWidth = 1.4; x.beginPath();
    for (var q = 0; q <= 40; q++) { var u = q / 40; x.lineTo(cx - R + 2 * R * u, cy + Math.sin(Math.PI * u) * R * 0.16); }
    x.stroke();
    /* lifted lashes curl upward from the lid line */
    for (var j = 0; j < 150; j++) {
      var uu = 0.04 + 0.92 * rr(), bx = cx - R + 2 * R * uu, by = cy + Math.sin(Math.PI * uu) * R * 0.16, s = (uu - 0.5) * 2;
      var L = R * (0.22 + 0.24 * Math.sin(Math.PI * uu)) * (0.75 + rr() * 0.4);
      x.strokeStyle = INK + (0.45 + rr() * 0.45) + ')'; x.lineWidth = 0.6 + rr() * 0.8;
      x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx + s * L * 0.2, by - L * 0.95, bx + s * L * 0.75, by - L * 0.9); x.stroke();
    }
    for (var k = 0; k < 60; k++) {
      var u2 = 0.1 + 0.8 * rr(), bx2 = cx - R + 2 * R * u2, by2 = cy + Math.sin(Math.PI * u2) * R * 0.16 + 2, s2 = (u2 - 0.5) * 2, L2 = R * 0.1 * (0.6 + rr());
      x.strokeStyle = INK + (0.25 + rr() * 0.3) + ')'; x.lineWidth = 0.5;
      x.beginPath(); x.moveTo(bx2, by2); x.quadraticCurveTo(bx2 + s2 * L2 * 0.3, by2 + L2, bx2 + s2 * L2 * 0.6, by2 + L2 * 0.9); x.stroke();
    }
    if (brow) drawBrow(x, { x: W * 0.5, y: H * 0.24, width: W * 0.7, progress: 1, seed: 11, count: Math.round(W * 1.6) });
  }

  /* static art: treatment cards */
  function drawArt() {
    $$('canvas[data-art]').forEach(function (cv) {
      var c = fit(cv), x = c.x, W = c.w, H = c.h, k = cv.dataset.art;
      var o = { x: W * 0.5, y: H * 0.56, width: W * 0.78, progress: 1, seed: 11 };
      if (k === 'natural') { o.tones = IVORY; o.under = IVORY_UNDER; o.seed = 7; drawBrow(x, o); }
      if (k === 'lam') { o.seed = 5; o.count = Math.round(W * 2.6); drawBrow(x, o); }
      if (k === 'blade') { o.underlay = false; o.count = Math.round(W * 0.95); o.seed = 13; drawBrow(x, o); thread(x, o, INK + '.22)'); }
      if (k === 'powder') { drawPowder(x, o, 1); }
      if (k === 'pmu') { outline(x, o, INK + '.35)'); drawPowder(x, o, 0.55); o.underlay = false; o.count = Math.round(W * 0.5); drawBrow(x, o); }
      if (k === 'lash') lash(x, W, H, false);
    });
  }

  /* step medallions: one small illustration per step */
  function drawStep(cv, k) {
    var c = fit(cv), x = c.x, W = c.w, H = c.h;
    var o = { x: W * 0.5, y: H * 0.52, width: W * 0.74, progress: 1, seed: 7 };
    if (k === 0) {
      x.save(); x.lineWidth = 1.2;
      [[0.42, 0.44, 0.22, '.45)'], [0.6, 0.6, 0.17, '.8)']].forEach(function (b) {
        var bx = W * b[0], by = H * b[1], r = W * b[2];
        x.strokeStyle = INK + b[3]; x.fillStyle = 'rgba(246,244,239,.9)';
        x.beginPath(); x.ellipse(bx, by, r, r * 0.72, 0, 0, 7); x.fill(); x.stroke();
        x.fillStyle = INK + b[3];
        for (var d = -1; d <= 1; d++) { x.beginPath(); x.arc(bx + d * r * 0.34, by, Math.max(1.6, W * 0.014), 0, 7); x.fill(); }
      });
      x.restore();
    }
    if (k === 1) { outline(x, o, INK + '.45)'); mapLines(x, o, INK + '.4)', '#111C24'); }
    if (k === 2) { o.count = Math.round(W * 1.3); o.underlay = false; drawBrow(x, o); mapLines(x, o, INK + '.18)', 'rgba(17,28,36,.55)'); }
    if (k === 3) { o.count = Math.round(W * 2.4); drawBrow(x, o); gloss(x, o); }
  }
  function drawSteps() { $$('canvas[data-step]').forEach(function (cv) { drawStep(cv, +cv.dataset.step); }); }

  /* steps line: a smooth curve through the medallion centres, running past the first and last */
  var pathLen = 0, pathP = reduce || !hasGsap ? 1 : 0;
  function buildPath() {
    var st = $('#pstage'), svg = $('#pline'); if (!st || !svg) return;
    var r = st.getBoundingClientRect(), pts = $$('.ps .med', st).map(function (m) { var b = m.getBoundingClientRect(); return [b.left - r.left + b.width / 2, b.top - r.top + b.height / 2]; });
    if (pts.length < 2 || !r.width) return;
    var mob = window.innerWidth <= 820;
    svg.setAttribute('viewBox', '0 0 ' + r.width + ' ' + r.height);
    var a = pts[0], z = pts[pts.length - 1];
    var P = mob ? [[a[0] + 40, a[1] - 60]].concat(pts, [[z[0], z[1] + 70]]) : [[r.width + 60, a[1] + 120]].concat(pts, [[-60, z[1] + 140]]);
    var d = 'M' + P[0][0].toFixed(1) + ' ' + P[0][1].toFixed(1);
    for (var i = 0; i < P.length - 1; i++) {
      var p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      d += ' C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ' ' + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + ' ' + (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ' ' + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
    }
    $('#pathGhost').setAttribute('d', d); $('#pathDraw').setAttribute('d', d);
    var len = $('#pathDraw').getTotalLength(); pathLen = len;
    $('#pathDraw').style.strokeDasharray = len; $('#pathDraw').style.strokeDashoffset = len * (1 - pathP);
  }

  /* ---------- hero: a measuring lens; the pen draws the brow inside it ---------- */
  var hero = { p: reduce || !hasGsap ? 1 : 0, m: reduce || !hasGsap ? 1 : 0, lift: 0, g: null };
  function heroGeo() {
    var vis = $('#heroVis'); if (!vis) return null;
    var W = vis.clientWidth, H = vis.clientHeight, mob = window.innerWidth <= 820;
    var R = mob ? Math.min(W * 0.43, 210) : Math.min(W * 0.36, H * 0.33, 330);
    var cx = mob ? W * 0.5 : W * 0.47, cy = mob ? R * 1.18 : H * 0.53;
    return { W: W, H: H, R: R, cx: cx, cy: cy, mob: mob, o: { x: cx, y: cy - R * 0.16, width: R * 1.5, seed: 7, tones: IVORY, under: IVORY_UNDER, count: Math.round(R * 1.5 * 2.5) } };
  }
  function drawHero() {
    var cv = $('#heroArt'); if (!cv) return;
    var g = heroGeo(); if (!g || !g.W) return; hero.g = g;
    var orb = $('#heroOrb');
    orb.style.width = orb.style.height = (g.R * 2) + 'px';
    orb.style.left = (g.cx - g.R) + 'px'; orb.style.top = (g.cy - g.R) + 'px';
    var b2 = $('#heroBlob2'); if (b2) { var r2 = g.R * 1.1; b2.style.width = b2.style.height = (r2 * 2) + 'px'; b2.style.left = (g.cx - r2) + 'px'; b2.style.top = (g.cy - r2 + g.R * 0.04) + 'px'; }
    var hl = $('#heroHalo'); if (hl) { hl.style.setProperty('--hx', g.cx + 'px'); hl.style.setProperty('--hy', g.cy + 'px'); }
    var c = fit(cv), x = c.x, o = g.o;
    var tip;
    if (hero.p > 0) tip = drawBrow(x, Object.assign({}, o, { progress: hero.p, underlay: hero.p >= 1 }));
    if (!tip || tip.x == null) { var h0 = browPoint(hero.p > 0 ? 1 : 0, o); tip = { x: h0[0], y: h0[1] }; }
    var pen = $('#heroPen'), ph = g.R * (g.mob ? 1.85 : 1.9), pw = ph * 168 / 2400;
    pen.style.height = ph + 'px'; pen.style.width = pw + 'px';
    var rot = -30 + hero.p * 6 - hero.lift * 4;
    pen.style.transform = 'translate(' + (tip.x - pw / 2).toFixed(1) + 'px,' + (tip.y - 2 - hero.lift * g.R * 0.25).toFixed(1) + 'px) rotate(' + rot.toFixed(2) + 'deg)';
  }

  /* booking brow (ivory, on dark) */
  function drawBook() {
    var cv = $('#bookBrow'); if (!cv) return;
    var c = fit(cv), w = c.w * 0.92;
    drawBrow(c.x, { x: c.w * 0.5, y: c.h * 0.5 + w * 0.06, width: w, progress: 1, seed: 7, tones: IVORY, under: IVORY_UNDER });
  }

  /* method: ivory brow drawn by scroll, mapping lines and connectors to the callouts */
  var method = { p: reduce || !hasGsap ? 1 : 0, o: null };
  var METHOD_T = [0.02, 0.5, 0.985, 0.24];
  function drawMethod() {
    var cv = $('#methodBrow'); if (!cv) return;
    var c = fit(cv), x = c.x, sm = c.w < 500, w = c.w * (sm ? 0.84 : 0.78);
    var o = { x: c.w * 0.5, y: sm ? c.h * 0.47 : c.h * 0.5 + w * 0.06, width: w, progress: 1, seed: 7, tones: IVORY, under: IVORY_UNDER, count: Math.round(w * 2.6) };
    method.o = o;
    var key = c.w + 'x' + c.h;
    if (method.key !== key) {
      var off = document.createElement('canvas'); off.width = c.w * DPR; off.height = c.h * DPR;
      var ox = off.getContext('2d'); ox.setTransform(DPR, 0, 0, DPR, 0, 0); drawBrow(ox, o);
      method.cache = off; method.key = key;
    }
    var lp = Math.max(0, Math.min(1, (method.p - 0.15) / 0.5));
    if (lp > 0) {
      x.save(); x.globalAlpha = lp;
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
      var dot = $('.dot', co); if (!dot) return;
      var t = METHOD_T[+co.dataset.pt] || 0, d = dot.getBoundingClientRect();
      var bp = browPoint(t, method.o), bx = cr.left - g.left + bp[0], by = cr.top - g.top + bp[1];
      if (+co.dataset.pt === 3) by += method.o.width * 0.04;
      var dx = d.left - g.left + d.width / 2, dy = d.top - g.top + d.height / 2;
      var a = Math.max(0, Math.min(1, (method.p - t * 0.8) / 0.2));
      /* a soft elbow: leaves the words level, then bends down onto the brow */
      var vert = window.innerWidth <= 820, qx = vert ? dx : bx + (dx - bx) * 0.35, qy = vert ? dy + (by - dy) * 0.75 : dy;
      out += '<path d="M' + dx.toFixed(1) + ' ' + dy.toFixed(1) + ' Q' + qx.toFixed(1) + ' ' + qy.toFixed(1) + ' ' + bx.toFixed(1) + ' ' + by.toFixed(1) + '" pathLength="1" stroke-dasharray="1" stroke-dashoffset="' + (1 - a).toFixed(3) + '" fill="none" stroke="rgba(237,233,225,.38)" stroke-width="1" stroke-linecap="round"/>';
      if (a >= 1) out += '<circle cx="' + bx.toFixed(1) + '" cy="' + by.toFixed(1) + '" r="9" fill="rgba(237,233,225,.08)"/><circle cx="' + bx.toFixed(1) + '" cy="' + by.toFixed(1) + '" r="3" fill="#EDE9E1"/>';
    });
    svg.innerHTML = out;
  }

  /* compare: the soft column highlight sits behind Elian's column */
  function placeHl() {
    var hl = $('#hl'), th = $('.table .th.bar'), tb = $('.table');
    if (!hl || !th) return;
    var a = th.getBoundingClientRect(), b = tb.getBoundingClientRect();
    hl.style.left = (a.left - b.left) + 'px'; hl.style.width = a.width + 'px';
  }

  function drawAll() { drawArt(); drawSteps(); drawHero(); drawBook(); drawMethod(); buildPath(); placeHl(); }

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
  if (finePointer) $$('.btn, .fcard, .bead').forEach(function (b) { b.addEventListener('mouseenter', function () { S.hover(); }); });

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

  /* ---------- gallery: round frames riding a slow wave, looping forever ---------- */
  var IM = [['client', 'עיצוב גבות', '50% 35%'], ['lash-curl', 'הרמת ריסים', '50% 45%'], ['brows-lifted', 'הרמת גבות', '45% 40%'], ['brow-bold', 'עיצוב גבות', '60% 42%'], ['brow-green', 'גבות טבעיות', '50% 30%'], ['lash-lift', 'הרמת ריסים', '50% 50%'], ['client-2', 'עיצוב גבות', '55% 40%'], ['brow-lash-2', 'גבות וריסים', '45% 35%'], ['brow-lash', 'גבות וריסים', '45% 40%']];
  var gal = { sec: $('#work'), box: $('#beads'), svg: $('#gWave'), beads: [], W: 0, H: 0, cfg: null, t: 0, off: 0, run: false, last: 0, held: false };
  function galCfg() {
    var W = gal.sec.clientWidth, H = gal.sec.clientHeight, m = W < 820;
    gal.W = W; gal.H = H;
    gal.cfg = m
      ? { base: H * 0.6, A: 20, f: 0.016 * 390 / Math.max(W, 320), D: 116, step: 142, speed: 24 }
      : { base: H * 0.54, A: 34, f: 0.0062 * 1440 / Math.max(W, 900), D: Math.min(156, W * 0.108), step: Math.min(196, W * 0.136), speed: 30 };
    gal.svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    gal.beads.forEach(function (b, i) {
      var d = i % 2 === 0 ? gal.cfg.D : gal.cfg.D * 0.8; b.d = d;
      b.el.style.width = d + 'px'; b.el.style.height = d + 'px';
    });
  }
  function galY(x) { var c = gal.cfg; return c.base + c.A * Math.sin(x * c.f + 0.6 + gal.t * 0.35); }
  function galFrame() {
    var c = gal.cfg, W = gal.W, H = gal.H, L = IM.length * c.step, d = 'M0 ' + H + ' L0 ' + galY(0).toFixed(1), line = 'M0 ' + galY(0).toFixed(1);
    for (var x = 12; x <= W + 12; x += 12) { var y = galY(x).toFixed(1); d += ' L' + x + ' ' + y; line += ' L' + x + ' ' + y; }
    d += ' L' + (W + 12) + ' ' + H + ' Z';
    if (!gal.p1) {
      gal.svg.innerHTML = '<path fill="#E4DFD5"/><path fill="none" stroke="#111C24" stroke-width="1" transform="translate(0 -16)" opacity=".14"/>';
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
        '<img src="images/' + it[0] + '.jpg" alt="" loading="lazy" decoding="async" style="object-position:' + it[2] + '">' +
        '<span class="lab" aria-hidden="true"><i>' + String(i + 1).padStart(2, '0') + '</i>' + it[1] + '</span></button>';
    });
    gal.box.innerHTML = h;
    gal.beads = $$('.bead', gal.box).map(function (el) { return { el: el, d: 0 }; });
    galCfg();
    gal.off = gal.cfg.D * 1.1 + 30;
    galFrame();
    gal.box.addEventListener('focusin', function () { gal.held = true; });
    gal.box.addEventListener('focusout', function () { gal.held = false; });
    if (finePointer) { gal.box.addEventListener('mouseenter', function () { gal.held = true; }); gal.box.addEventListener('mouseleave', function () { gal.held = false; }); }
    if (!reduce && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting && !gal.run) { gal.run = true; gal.last = 0; requestAnimationFrame(galLoop); }
          if (!e.isIntersecting) gal.run = false;
        });
      }, { rootMargin: '100px' }).observe(gal.sec);
    }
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
  lb.addEventListener('cancel', function (e) { e.preventDefault(); closeLb(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && lb.open) { e.preventDefault(); closeLb(); } });
  lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });

  /* ---------- scroll motion ---------- */
  function scrollMotion() {
    if (!hasGsap) return;
    var els = $$('[data-reveal]');
    if (reduce) { gsap.set(els, { opacity: 1, y: 0 }); return; }
    var mobile = window.innerWidth <= 820;
    els.forEach(function (el) {
      var sib = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
      /* cards that slide sideways on phones are already in view: reveal them with their row */
      var trig = mobile && el.classList.contains('card') ? '#cards' : el;
      gsap.fromTo(el, { opacity: 0, y: 60 }, {
        opacity: 1, y: 0, ease: 'power2.out',
        scrollTrigger: { trigger: trig, start: 'top ' + (100 - Math.min(sib, 3) * 2) + '%', end: 'top 70%', scrub: 1.1 }
      });
    });
    gsap.utils.toArray('main > section:not(.hero)').forEach(function (sec) {
      var inner = sec.querySelectorAll(':scope > .wrap');
      if (!inner.length) return;
      gsap.fromTo(inner, { y: 90 }, { y: 0, ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top 25%', scrub: 1.2 } });
    });
    gsap.fromTo('.hero-copy > [data-hero]:not(.stats)', { y: 0 }, { y: -40, ease: 'none', immediateRender: false, scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero-orb', { scale: 1.07, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    /* the mapping thread draws itself from the right, then its three points land */
    var th = $('#thReveal');
    if (th) gsap.fromTo(th, { attr: { x: 1440, width: 0 } }, { attr: { x: 0, width: 1440 }, ease: 'power1.inOut', scrollTrigger: { trigger: '.method', start: 'top 98%', end: 'top 50%', scrub: 0.8 } });
    gsap.fromTo('.th-dot', { opacity: 0, scale: 0 }, { opacity: 1, scale: 1, ease: 'back.out(2)', stagger: 0.3, scrollTrigger: { trigger: '.method', start: 'top 72%', end: 'top 45%', scrub: 0.8 } });
    gsap.to(method, { p: 1, ease: 'none', onUpdate: drawMethod, scrollTrigger: { trigger: '#methodGrid', start: 'top 80%', end: 'center 45%', scrub: 0.8 } });

    /* parallax */
    gsap.to(hero, { lift: 1, ease: 'none', onUpdate: drawHero, scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.fromTo('.treat-pat', { y: 0 }, { y: -120, ease: 'none', scrollTrigger: { trigger: '.treat', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('.steps .ghost', { xPercent: 10 }, { xPercent: -10, ease: 'none', scrollTrigger: { trigger: '.steps', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('#cmpPen', { y: 70, rotate: -24 }, { y: -70, rotate: -12, ease: 'none', scrollTrigger: { trigger: '.compare', start: 'top bottom', end: 'bottom top', scrub: true } });

    if (!mobile) gsap.utils.toArray('.card').forEach(function (c, i) {
      gsap.fromTo(c, { yPercent: 0 }, { yPercent: i % 2 ? -5 : 5, ease: 'none', scrollTrigger: { trigger: '.cards', start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    /* steps: the line draws itself, medallions arrive one by one */
    gsap.to({ v: 0 }, { v: 1, ease: 'none', scrollTrigger: { trigger: '#pstage', start: 'top 80%', end: 'bottom 70%', scrub: 0.8, onUpdate: function (s) {
      pathP = s.progress; var pd = $('#pathDraw'); if (pd && pathLen) pd.style.strokeDashoffset = pathLen * (1 - pathP);
    } } });
    gsap.utils.toArray('.pst .ps').forEach(function (p, i) {
      var m = $('.med', p), t = $('.ptx', p);
      gsap.set(m, { scale: 0.6, opacity: 0 }); gsap.set(t, { opacity: 0, y: 24 });
      ScrollTrigger.create({
        trigger: mobile ? p : '#pstage', start: mobile ? 'top 82%' : 'top ' + (78 - i * 9) + '%', once: true,
        onEnter: function () {
          gsap.to(m, { scale: 1, opacity: 1, duration: 1.1, ease: 'back.out(1.6)', delay: mobile ? 0 : i * 0.08, onStart: function () { S.pop(); } });
          gsap.to(t, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out', delay: (mobile ? 0 : i * 0.08) + 0.15 });
        }
      });
    });
    gsap.fromTo('.beads', { opacity: 0 }, { opacity: 1, ease: 'none', scrollTrigger: { trigger: '#work', start: 'top 85%', end: 'top 45%', scrub: 1 } });

    gsap.utils.toArray('.trow .d1').forEach(function (d) {
      gsap.from(d, { scale: 0, duration: 0.8, ease: 'back.out(2.4)', scrollTrigger: { trigger: d, start: 'top 90%', once: true } });
    });
    gsap.from('.wordmark', { yPercent: 40, opacity: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.wordmark', start: 'top 95%', once: true } });
  }

  /* ---------- hero entrance: the lens and its glow, then the pen draws the brow ---------- */
  function heroIn() {
    if (!hasGsap || reduce) { hero.p = 1; doc.classList.add('no-anim'); drawHero(); return; }
    var tl = gsap.timeline();
    tl.to('[data-hero]', { opacity: 1, y: 0, duration: 1.3, ease: 'expo.out', stagger: 0.1 }, 0)
      .to('#heroOrb, #heroBlob2', { opacity: 1, scale: 1, duration: 1.6, ease: 'expo.out', stagger: 0.15 }, 0)
      .to('#heroHalo', { opacity: 1, scale: 1, duration: 2.4, ease: 'expo.out' }, 0.1)
      .to('#heroPen', { opacity: 1, duration: 0.5 }, 0.7)
      .add(function () { S.whoosh(); }, 0.9)
      .to(hero, { p: 1, duration: 1.8, ease: 'sine.inOut', onUpdate: drawHero }, 0.9)
      .to('.hero .chip', { opacity: 1, scale: 1, y: 0, duration: 1, ease: 'back.out(1.8)', stagger: 0.12 }, 1.6);
  }
  function heroPrep() {
    if (!hasGsap || reduce) return;
    gsap.set('[data-hero]', { opacity: 0, y: 36 });
    gsap.set('#heroOrb, #heroBlob2', { opacity: 0, scale: 0.88 });
    gsap.set('#heroHalo', { opacity: 0, scale: 0.8 });
    gsap.set('#heroPen', { opacity: 0 });
    gsap.set('.hero .chip', { opacity: 0, scale: 0.8, y: 14 });
  }

  /* ---------- intro: the mapping thread pulls taut, three points land, the pen draws the brow ---------- */
  function intro(done) {
    var box = $('#intro');
    var seen = false; try { seen = sessionStorage.getItem(K_INTRO) === '1'; } catch (e) {}
    if (!box || !hasGsap || reduce || seen) { if (box) box.hidden = true; done(); return; }
    try { sessionStorage.setItem(K_INTRO, '1'); } catch (e) {}
    if (lenis) lenis.stop();
    doc.style.overflow = 'hidden';

    var cv = $('#introCanvas'), pen = $('#ibPen'), shadow = $('#ibShadow'), glint = $('#ibGlint');
    var brand = $('#ibBrand'), count = $('#ibCount'), skip = $('#ibSkip'), grain = $('.ib-grain', box);
    var AR = 168 / 2400;
    var W, H, mob, bo, PH;
    var st = { th: 0, sag: 0, wob: 0, mk: 0, dots: 0, prog: 0, under: 0, tipX: 0, tipY: 0, rot: 0, pOp: 0, g: 0, fade: 1, bs: 1, by: 0, n: 0, follow: false };

    function layout() {
      W = window.innerWidth; H = window.innerHeight; mob = W < 820;
      bo = mob ? { x: W * 0.5, y: H * 0.36, width: W * 0.86 } : { x: W * 0.5, y: H * 0.38, width: Math.min(W * 0.52, H * 1.05) };
      bo.seed = 7; bo.underlay = false;
      PH = Math.min(H * 0.6, mob ? W * 1.5 : H * 0.62);
      pen.style.height = PH + 'px'; pen.style.width = (PH * AR) + 'px';
      glint.style.height = PH + 'px'; glint.style.width = (PH * AR) + 'px';
    }
    function render() {
      var c = fit(cv), x = c.x;
      var a = browPoint(0, bo), b = browPoint(1, bo), y0 = Math.min(a[1], b[1]) - bo.width * 0.11;
      x.save(); x.globalAlpha = st.fade;
      /* the thread, pulled from the right; it sags, snaps taut and settles */
      if (st.th > 0) {
        var x1 = W + 10, x2 = W + 10 - (W + 20) * st.th, mid = (x1 + x2) / 2;
        x.strokeStyle = INK + '.78)'; x.lineWidth = 1.3; x.beginPath(); x.moveTo(x1, y0);
        x.quadraticCurveTo(mid, y0 + st.sag + Math.sin(st.wob * 26) * 14 * (1 - st.wob), x2, y0); x.stroke();
        x.strokeStyle = INK + '.12)'; x.lineWidth = 1; x.beginPath(); x.moveTo(x1, y0 + 5); x.quadraticCurveTo(mid, y0 + 5 + st.sag, x2, y0 + 5); x.stroke();
      }
      /* three mapping lines drop from the thread */
      if (st.mk > 0) {
        [0.02, 0.5, 0.985].forEach(function (t, i) {
          var p = browPoint(t, bo), k = Math.max(0, Math.min(1, st.mk * 3 - i));
          if (!k) return;
          x.strokeStyle = INK + '.38)'; x.setLineDash([4, 5]); x.lineWidth = 1;
          x.beginPath(); x.moveTo(p[0], y0); x.lineTo(p[0], y0 + (p[1] - y0 + bo.width * 0.22) * k); x.stroke(); x.setLineDash([]);
          var d = Math.max(0, Math.min(1, st.dots * 3 - i));
          if (d) { x.fillStyle = INK + '.9)'; x.beginPath(); x.arc(p[0], y0, 4.5 * d, 0, 7); x.fill(); x.strokeStyle = INK + (0.25 * d) + ')'; x.beginPath(); x.arc(p[0], y0, 4.5 + 8 * d, 0, 7); x.stroke(); }
        });
      }
      x.restore();
      if (st.prog > 0) {
        x.save();
        if (st.bs !== 1 || st.by) { x.translate(bo.x, bo.y + st.by); x.scale(st.bs, st.bs); x.translate(-bo.x, -bo.y); }
        var tip = drawBrow(x, Object.assign({}, bo, { progress: st.prog, underlay: st.under > 0 }));
        x.restore();
        if (st.follow) { st.tipX = tip.x; st.tipY = tip.y; }
      }
      /* the pen: tip down, leaning back as it draws */
      var tf = 'translate(' + (st.tipX - PH * AR / 2).toFixed(1) + 'px,' + st.tipY.toFixed(1) + 'px) rotate(' + st.rot.toFixed(2) + 'deg)';
      pen.style.transformOrigin = '50% 0';
      pen.style.transform = tf; pen.style.opacity = st.pOp;
      glint.style.transform = tf; glint.style.opacity = st.g > 0 && st.g < 1 ? st.pOp : 0;
      glint.style.backgroundPosition = (125 - 160 * st.g) + '% 0';
      var sw = PH * 0.5;
      shadow.style.width = sw + 'px'; shadow.style.height = (sw * 0.14) + 'px';
      shadow.style.transform = 'translate3d(' + (st.tipX - sw * 0.2) + 'px,' + (st.tipY + 6) + 'px,0)';
      shadow.style.opacity = st.pOp * 0.16;
      count.textContent = String(Math.round(st.n)).padStart(3, '0');
    }
    layout();
    var head = browPoint(0.002, bo);
    /* the pen waits below, out of frame; its tip points up toward the brow */
    st.tipX = mob ? W * 0.72 : W * 0.66; st.tipY = H + PH * 0.2; st.rot = -16;

    gsap.set(brand, { opacity: 0, y: 26, top: mob ? H * 0.47 : H * 0.55 });
    try {
      var gc = document.createElement('canvas'); gc.width = gc.height = 180; var gx = gc.getContext('2d'), id = gx.createImageData(180, 180);
      for (var q = 0; q < id.data.length; q += 4) { var v = Math.random() * 255; id.data[q] = id.data[q + 1] = id.data[q + 2] = v; id.data[q + 3] = 255; }
      gx.putImageData(id, 0, 0); grain.style.backgroundImage = 'url(' + gc.toDataURL() + ')';
    } catch (e) {}
    render();

    var tl = gsap.timeline({ onUpdate: render, onComplete: finish });
    tl.to(st, { n: 100, duration: 5.6, ease: 'power1.inOut' }, 0)
      .add(function () { S.whoosh(); }, 0.15)
      .to(st, { th: 1, duration: 0.8, ease: 'power3.inOut' }, 0.1)
      .fromTo(st, { sag: 46 }, { sag: 0, duration: 0.5, ease: 'back.out(3)' }, 0.75)
      .fromTo(st, { wob: 0 }, { wob: 1, duration: 0.9, ease: 'power2.out' }, 0.8)
      .add(function () { S.pop(); }, 0.95)
      .to(st, { mk: 1, duration: 0.7, ease: 'power2.out' }, 1.15)
      .to(st, { dots: 1, duration: 0.6, ease: 'back.out(2)' }, 1.25)
      .to(st, { pOp: 1, duration: 0.3 }, 1.4)
      .to(st, { tipX: head[0], tipY: head[1], rot: 22, duration: 0.95, ease: 'expo.out' }, 1.45)
      .to(st, { g: 1, duration: 0.9, ease: 'power2.inOut' }, 1.6)
      .add(function () { st.follow = true; S.whoosh(); }, 2.35)
      .to(st, { prog: 1, duration: 1.6, ease: 'sine.inOut' }, 2.35)
      .to(st, { rot: 34, duration: 1.6, ease: 'sine.inOut' }, 2.35)
      .add(function () { st.follow = false; st.under = 1; }, 3.95)
      .to(st, { tipY: '+=' + (H * 0.7), tipX: '-=' + (W * 0.1), rot: 40, pOp: 0, duration: 0.8, ease: 'power3.in' }, 3.95)
      .to(st, { fade: 0, duration: 0.6 }, 3.9)
      .to(st, { bs: mob ? 0.74 : 0.66, by: -(H * (mob ? 0.06 : 0.1)), duration: 1.1, ease: 'expo.inOut' }, 4.0)
      .to(brand, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out' }, 4.45)
      .add(function () { S.chime(); }, 4.55)
      .to(skip, { opacity: 0, duration: 0.4 }, 4.4)
      .to(count, { opacity: 0, duration: 0.4 }, 5.3)
      .to({}, { duration: 0.6 }, 5.6);

    var ended = false;
    function finish() {
      if (ended) return; ended = true;
      tl.kill();
      gsap.to(box, {
        clipPath: 'circle(0% at 50% 42%)', duration: 1.2, ease: 'expo.inOut',
        onComplete: function () { box.hidden = true; doc.style.overflow = ''; if (lenis) lenis.start(); }
      });
      setTimeout(done, 380);
    }
    gsap.set(box, { clipPath: 'circle(150% at 50% 42%)' });
    skip.addEventListener('click', function () { S.unlock(); finish(); });
    window.addEventListener('resize', function () { if (!ended) { layout(); render(); } });
  }

  /* ---------- language ---------- */
  var EN = window.ELIAN_EN || { text: {}, attr: {} }, lang = 'he';
  function tr(he) { return lang === 'en' && EN.text[he] ? EN.text[he] : he; }
  function beadLabel(i) {
    var it = IM[i];
    return lang === 'en' ? tr(it[1]) + ', photo ' + (i + 1) + ', open larger' : it[1] + ', תמונה ' + (i + 1) + ', לפתיחה בגדול';
  }
  function waUrl(topic) {
    var msg = lang === 'en'
      ? (topic ? 'Hi Elian, I would love details about ' + (EN.text[topic] || topic).toLowerCase() : 'Hi Elian, I would love to book an appointment')
      : (topic ? 'היי אליאן, אשמח לפרטים על ' + topic : 'היי אליאן, אשמח לתאם תור');
    return 'https://wa.me/' + PHONE + '?text=' + encodeURIComponent(msg);
  }
  function setWa() { $$('a[data-wa]').forEach(function (a) { a.href = waUrl(a.getAttribute('data-wa')); }); }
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
    setWa();
    doc.lang = l;
    if (!setLang.he) setLang.he = document.title;
    document.title = l === 'en' ? EN.title : setLang.he;
    var lb = $('#lang');
    if (lb) { lb.textContent = l === 'en' ? 'עב' : 'EN'; lb.setAttribute('lang', l === 'en' ? 'he' : 'en'); lb.setAttribute('aria-label', l === 'en' ? 'גרסה בעברית' : 'English version'); }
    try { localStorage.setItem(K_LANG, l); } catch (e) {}
    if (!quiet) {
      drawAll();
      if (hasGsap) ScrollTrigger.refresh();
    }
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

  /* ---------- flow: living waves that shed crumbs, line reveals, scroll jelly, marquee, cursor, tilt ---------- */
  function splitHeads() {
    $$('main section:not(.hero) h2.h2').forEach(function (h) {
      if (h.dataset.split) return; h.dataset.split = '1';
      h.innerHTML = h.innerHTML.split(/<br\s*\/?>/i).map(function (t) { return '<span class="ln"><span class="li">' + t.trim() + '</span></span>'; }).join('');
      if (hasGsap && !reduce) h.removeAttribute('data-reveal');
    });
  }
  var waves = [], waveT = 0, scrollV = 0;
  function initWaves() {
    if (reduce) return;
    var list = $$('svg.arc-b, svg.wave-b, svg.wave-t').map(function (s) { return { svg: s, host: s.parentElement }; });
    var st = $('.hero-copy .stats');
    if (st) list.push({ stats: st, host: st });
    list.forEach(function (w, i) {
      var cv = document.createElement('canvas'); cv.className = 'wave-fx'; cv.setAttribute('aria-hidden', 'true');
      w.host.appendChild(cv);
      var paths = w.svg ? w.svg.querySelectorAll('path') : null;
      w.fill = paths ? paths[paths.length - 1].getAttribute('fill') : '#111C24';
      w.rgb = w.fill.toUpperCase() === '#EDE9E1' ? '237,233,225' : '17,28,36';
      w.cv = cv; w.x = cv.getContext('2d'); w.ps = []; w.ph = i * 1.7; w.on = false; w.acc = 0;
      waves.push(w);
      if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { w.on = es[0].isIntersecting; }, { rootMargin: '80px' }).observe(cv);
      else w.on = true;
    });
    layoutWaves();
    if (hasGsap) gsap.ticker.add(tickWaves); else (function loop() { tickWaves(); requestAnimationFrame(loop); })();
  }
  function layoutWaves() {
    var mob = window.innerWidth <= 820;
    waves.forEach(function (w) {
      var active, hw, top, W;
      if (w.stats) {
        active = mob; hw = 46; W = w.host.clientWidth;
        w.rise = 120; w.cv.style.left = '0'; w.cv.style.top = -(hw + w.rise - 1) + 'px';
      } else {
        active = getComputedStyle(w.svg).display !== 'none';
        hw = w.svg.getBoundingClientRect().height; W = w.host.clientWidth;
        w.rise = mob ? 120 : 170;
        w.cv.style.left = '0';
        if (w.svg.classList.contains('wave-t')) { w.cv.style.bottom = ''; w.cv.style.top = (1 - w.rise - hw) + 'px'; }
        else { w.cv.style.top = 'auto'; w.cv.style.bottom = '-1px'; }
      }
      w.active = active && hw > 0;
      w.cv.style.display = w.active ? '' : 'none';
      if (w.svg) w.svg.style.visibility = w.active ? 'hidden' : '';
      if (w.stats) w.host.classList.toggle('wfx', w.active);
      if (!w.active) return;
      w.hw = hw; w.W = W; w.H = hw + w.rise;
      var d = Math.min(2, window.devicePixelRatio || 1);
      w.cv.width = Math.round(W * d); w.cv.height = Math.round(w.H * d);
      w.cv.style.width = W + 'px'; w.cv.style.height = w.H + 'px';
      w.x.setTransform(d, 0, 0, d, 0, 0);
      w.max = Math.round(W / (mob ? 9 : 13));
    });
  }
  function surf(w, x, layer) {
    var k = x / w.W * Math.PI * 2, t = waveT, base = w.H - w.hw * (layer ? 0.78 : 0.5);
    return base + w.hw * 0.22 * Math.sin(k * 1.05 + t * 0.55 + w.ph + layer * 1.3) + w.hw * 0.12 * Math.sin(k * 2.4 - t * 0.8 + w.ph * 2 - layer);
  }
  function tickWaves() {
    var dt = 1 / 60; waveT += dt;
    scrollV *= 0.9;
    for (var i = 0; i < waves.length; i++) {
      var w = waves[i]; if (!w.on || !w.active) continue;
      var x = w.x, W = w.W, H = w.H, s;
      x.clearRect(0, 0, W, H);
      /* back wave, then the crumbs, then the front wave so they seem to come out of it */
      x.fillStyle = 'rgba(' + w.rgb + ',.15)'; x.beginPath(); x.moveTo(0, H);
      for (s = 0; s <= W + 16; s += 16) x.lineTo(s, surf(w, s, 1));
      x.lineTo(W, H); x.closePath(); x.fill();
      w.acc += dt * w.max / 3.2;
      while (w.acc > 1 && w.ps.length < w.max) {
        w.acc -= 1;
        var px = Math.random() * W, drop = Math.random() < 0.16;
        w.ps.push({ x: px, y: surf(w, px, 0) + 2, vy: -(10 + Math.random() * 26), sw: 6 + Math.random() * 14, f: 0.6 + Math.random() * 1.4, ph: Math.random() * 6, r: drop ? 2.6 + Math.random() * 2.6 : 0.7 + Math.random() * 1.8, a: 0.35 + Math.random() * 0.55, age: 0, life: 2.2 + Math.random() * 3.2, drop: drop });
      }
      if (w.acc > 1) w.acc = 1;
      for (var j = w.ps.length - 1; j >= 0; j--) {
        var p = w.ps[j]; p.age += dt;
        if (p.age > p.life) { w.ps.splice(j, 1); continue; }
        p.y += (p.vy - Math.abs(scrollV) * 1.6) * dt;
        var u = p.age / p.life, al = Math.min(1, p.age / 0.35) * Math.pow(1 - u, 1.3) * p.a;
        var r = p.drop ? p.r * (1 - u * 0.7) : p.r;
        x.fillStyle = 'rgba(' + w.rgb + ',' + al.toFixed(3) + ')';
        x.beginPath(); x.arc(p.x + Math.sin(p.age * p.f + p.ph) * p.sw, p.y, r, 0, 7); x.fill();
      }
      x.fillStyle = w.fill; x.beginPath(); x.moveTo(0, H);
      for (s = 0; s <= W + 16; s += 16) x.lineTo(s, surf(w, s, 0));
      x.lineTo(W, H); x.closePath(); x.fill();
    }
    if (mq.on && mq.in) {
      mq.x -= (0.45 + Math.min(6, Math.abs(scrollV) * 0.35)) * mq.dir;
      var half = mq.in.scrollWidth / 2; if (half) { if (mq.x <= -half) mq.x += half; if (mq.x > 0) mq.x -= half; }
      mq.in.style.transform = 'translate3d(' + mq.x.toFixed(1) + 'px,0,0) skewX(' + Math.max(-12, Math.min(12, -scrollV * 0.5)).toFixed(2) + 'deg)';
    }
  }
  var mq = { on: false, x: 0, dir: 1, in: null };
  function initFlow() {
    splitHeads();
    initWaves();
    mq.in = $('.mq-in');
    if (mq.in && !reduce && 'IntersectionObserver' in window) new IntersectionObserver(function (es) { mq.on = es[0].isIntersecting; }).observe(mq.in.parentElement);
    if (lenis) lenis.on('scroll', function (l) { scrollV = l.velocity || 0; mq.dir = l.direction < 0 ? -1 : 1; });
    else window.addEventListener('scroll', (function () { var ly = window.scrollY; return function () { scrollV = (window.scrollY - ly) * 0.5; ly = window.scrollY; }; })(), { passive: true });
    if (!hasGsap || reduce) return;
    /* headings rise line by line out of a mask */
    $$('h2.h2[data-split]').forEach(function (h) {
      gsap.fromTo($$('.li', h), { yPercent: 118, rotate: 4 }, { yPercent: 0, rotate: 0, duration: 1.4, ease: 'expo.out', stagger: 0.12, scrollTrigger: { trigger: h, start: 'top 90%', once: true }, onComplete: function () { $$('.ln', h).forEach(function (l) { l.style.overflow = 'visible'; }); } });
    });
    $$('main section:not(.hero) .kick').forEach(function (k) {
      gsap.fromTo(k, { letterSpacing: '0.9em', opacity: 0 }, { letterSpacing: '', opacity: 1, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: k, start: 'top 92%', once: true } });
    });
    /* jelly: blocks lean with the speed of the scroll and settle */
    var jelly = $$('.cards, .pst, .compare-grid, .book-grid').map(function (el) { return gsap.quickTo(el, 'skewY', { duration: 0.6, ease: 'power3.out' }); });
    gsap.ticker.add(function () { var sk = Math.max(-2.6, Math.min(2.6, -scrollV * 0.09)); jelly.forEach(function (q) { q(sk); }); });
    /* cards tilt toward the finger or mouse, with a moving glare */
    if (finePointer) {
      $$('.card').forEach(function (c) {
        var rx = gsap.quickTo(c, 'rotationX', { duration: 0.6, ease: 'power3.out' }), ry = gsap.quickTo(c, 'rotationY', { duration: 0.6, ease: 'power3.out' });
        gsap.set(c, { transformPerspective: 900 });
        c.addEventListener('mousemove', function (e) {
          var b = c.getBoundingClientRect(), u = (e.clientX - b.left) / b.width, v = (e.clientY - b.top) / b.height;
          rx((0.5 - v) * 9); ry((u - 0.5) * 11);
          c.style.setProperty('--mx', (u * 100) + '%'); c.style.setProperty('--my', (v * 100) + '%');
        });
        c.addEventListener('mouseleave', function () { rx(0); ry(0); });
      });
      /* a soft cursor that trails and swells over things you can press */
      var cur = document.createElement('div'); cur.className = 'cursor'; cur.setAttribute('aria-hidden', 'true'); document.body.appendChild(cur);
      var cx = gsap.quickTo(cur, 'x', { duration: 0.45, ease: 'power3.out' }), cy = gsap.quickTo(cur, 'y', { duration: 0.45, ease: 'power3.out' });
      window.addEventListener('mousemove', function (e) { cx(e.clientX); cy(e.clientY); cur.classList.add('on'); }, { passive: true });
      document.addEventListener('mouseleave', function () { cur.classList.remove('on'); });
      document.addEventListener('mouseover', function (e) { cur.classList.toggle('big', !!e.target.closest('a, button, .card, .bead')); });
    }
  }

  /* ---------- boot ---------- */
  function boot() {
    buildGallery();
    setWa();
    var saved = 'he'; try { saved = localStorage.getItem(K_LANG) || 'he'; } catch (e) {}
    if (saved === 'en') setLang('en', true);
    heroPrep();
    drawAll();
    splitHeads();
    scrollMotion();
    initFlow();
    intro(heroIn);
    var rt, lastW = window.innerWidth;
    if (hasGsap) ScrollTrigger.config({ ignoreMobileResize: true });
    window.addEventListener('load', function () { drawAll(); layoutWaves(); if (hasGsap) ScrollTrigger.refresh(); });
    if (document.readyState === 'complete' && hasGsap) setTimeout(function () { ScrollTrigger.refresh(); }, 50);
    window.addEventListener('resize', function () {
      if (window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      clearTimeout(rt);
      rt = setTimeout(function () { drawAll(); if (gal.cfg) { galCfg(); galFrame(); } layoutWaves(); if (hasGsap) ScrollTrigger.refresh(); }, 160);
    });
    if ('ResizeObserver' in window) {
      var first = true;
      new ResizeObserver(function () { if (first) { first = false; return; } drawArt(); drawConnectors(); placeHl(); }).observe($('.cards'));
      new ResizeObserver(function () { buildPath(); }).observe($('#pstage'));
    }
  }
  var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 1500); })]).then(boot);
})();
