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

  /* steps lens: one illustration that changes from step to step */
  var stepNow = 0;
  function drawStep(k) {
    var cv = $('#stepArt'); if (!cv) return;
    var c = fit(cv), x = c.x, W = c.w, H = c.h;
    var o = { x: W * 0.5, y: H * 0.5, width: W * 0.72, progress: 1, seed: 7 };
    if (k === 0) {
      /* a quiet conversation: two soft bubbles */
      x.save(); x.strokeStyle = INK + '.5)'; x.lineWidth = 1.2;
      [[0.42, 0.42, 0.2], [0.6, 0.58, 0.16]].forEach(function (b, i) {
        var bx = W * b[0], by = H * b[1], r = W * b[2];
        x.beginPath(); x.ellipse(bx, by, r, r * 0.72, 0, 0, 7); x.stroke();
        x.fillStyle = INK + (i ? '.85)' : '.35)');
        for (var d = -1; d <= 1; d++) { x.beginPath(); x.arc(bx + d * r * 0.32, by, Math.max(2.2, W * 0.008), 0, 7); x.fill(); }
      });
      x.restore();
    }
    if (k === 1) { outline(x, o, INK + '.45)'); mapLines(x, o, INK + '.4)', '#111C24'); thread(x, o, INK + '.3)'); }
    if (k === 2) { o.count = Math.round(W * 1.2); o.underlay = false; drawBrow(x, o); mapLines(x, o, INK + '.2)', 'rgba(17,28,36,.6)'); }
    if (k === 3) { o.count = Math.round(W * 2.2); drawBrow(x, o); gloss(x, o); }
  }
  function setStep(k) {
    if (k === stepNow && $('#stepArt').dataset.done) return;
    stepNow = k; $('#stepArt').dataset.done = '1';
    $$('#slist li').forEach(function (li, i) { li.classList.toggle('on', i === k); });
    var bn = $('#bigN'); if (bn) bn.textContent = '0' + (k + 1);
    var pa = $('#progArc'); if (pa) pa.style.strokeDashoffset = String(1 - (k + 1) / 4);
    if (hasGsap && !reduce) {
      gsap.killTweensOf('#stepArt');
      gsap.to('#stepArt', { opacity: 0, scale: 0.96, duration: 0.25, ease: 'power1.in', onComplete: function () {
        drawStep(k); gsap.to('#stepArt', { opacity: 1, scale: 1, duration: 0.7, ease: 'expo.out' });
      } });
      S.soft();
    } else drawStep(k);
  }

  /* hero brow (dark, on ivory) */
  var hero = { p: reduce || !hasGsap ? 1 : 0 };
  function drawHero() {
    var cv = $('#heroBrow'); if (!cv) return;
    var c = fit(cv), w = Math.min(c.w * (c.w < 500 ? 0.94 : 0.74), c.h * 3.3);
    drawBrow(c.x, { x: c.w * 0.5, y: c.h * 0.5 + w * 0.06, width: w, progress: hero.p, seed: 7, underlay: hero.p >= 1 });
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
    var c = fit(cv), x = c.x, w = c.w * (c.w < 500 ? 0.88 : 0.78);
    var o = { x: c.w * 0.5, y: c.h * 0.5 + w * 0.06, width: w, progress: 1, seed: 7, tones: IVORY, under: IVORY_UNDER, count: Math.round(w * 2.6) };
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
      mapLines(x, o, 'rgba(237,233,225,.32)', 'rgba(237,233,225,.95)');
      thread(x, o, 'rgba(237,233,225,.22)');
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
      var ex = dx + (bx - dx) * a, ey = dy + (by - dy) * a;
      out += '<line x1="' + dx.toFixed(1) + '" y1="' + dy.toFixed(1) + '" x2="' + ex.toFixed(1) + '" y2="' + ey.toFixed(1) + '" stroke="rgba(237,233,225,.28)" stroke-width="1"/>';
      if (a >= 1) out += '<circle cx="' + bx.toFixed(1) + '" cy="' + by.toFixed(1) + '" r="3.5" fill="none" stroke="rgba(237,233,225,.7)"/>';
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

  function drawAll() { drawArt(); drawHero(); drawBook(); drawMethod(); drawStep(stepNow); placeHl(); }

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
    if (t.classList.contains('shot')) return;
    S.tap();
  });
  if (finePointer) $$('.btn, .fcard').forEach(function (b) { b.addEventListener('mouseenter', function () { S.hover(); }); });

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

  /* ---------- gallery: a hand picked strip in three sizes ---------- */
  var IM = [['client', 'עיצוב גבות'], ['brow-green', 'גבות טבעיות'], ['lash-curl', 'הרמת ריסים'], ['brows-lifted', 'הרמת גבות'], ['brow-bold', 'עיצוב גבות'], ['lash-lift', 'הרמת ריסים'], ['client-2', 'עיצוב גבות'], ['brow-lash-2', 'גבות וריסים'], ['brow-lash', 'גבות וריסים']];
  function buildGallery() {
    var box = $('#strip'); if (!box) return;
    var h = '';
    IM.forEach(function (it, i) {
      h += '<button type="button" class="shot s' + ((i % 3) + 1) + '" role="listitem" data-i="' + i + '" aria-label="' + shotLabel(i) + '">' +
        '<span class="ph"><img src="images/' + it[0] + '.jpg" alt="" loading="lazy" decoding="async"></span>' +
        '<span class="cap" aria-hidden="true"><i>' + String(i + 1).padStart(2, '0') + '</i><span>' + it[1] + '</span></span></button>';
    });
    box.innerHTML = h;
    box.addEventListener('click', function (e) {
      var b = e.target.closest('.shot'); if (!b) return;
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
    gsap.utils.toArray('main > section:not(.hero):not(.steps):not(.gallery)').forEach(function (sec) {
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
    gsap.to('#heroPen', { yPercent: -8, rotate: 22, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.fromTo('.method .ghost', { xPercent: -42 }, { xPercent: -58, ease: 'none', scrollTrigger: { trigger: '.method', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('#cmpPen', { y: 70, rotate: -24 }, { y: -70, rotate: -12, ease: 'none', scrollTrigger: { trigger: '.compare', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('.g-ghost', { xPercent: -40 }, { xPercent: -60, ease: 'none', scrollTrigger: { trigger: '.gallery', start: 'top bottom', end: 'bottom top', scrub: true } });

    if (!mobile) gsap.utils.toArray('.card').forEach(function (c, i) {
      gsap.fromTo(c, { yPercent: 0 }, { yPercent: i % 2 ? -5 : 5, ease: 'none', scrollTrigger: { trigger: '.cards', start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    /* steps: on wide screens the section holds still and the lens changes; on phones each step takes over as it passes */
    if (!mobile) {
      ScrollTrigger.create({
        trigger: '#stepsPin', start: 'top top', end: '+=' + Math.round(window.innerHeight * 1.8), pin: true, pinSpacing: true,
        onUpdate: function (s) { setStep(Math.min(3, Math.floor(s.progress * 4))); }
      });
    } else {
      $$('#slist li').forEach(function (li, i) {
        ScrollTrigger.create({ trigger: li, start: 'top 62%', end: 'bottom 62%', onToggle: function (s) { if (s.isActive) setStep(i); } });
      });
    }
    gsap.fromTo('.lens', { scale: 0.85, opacity: 0 }, { scale: 1, opacity: 1, ease: 'power2.out', scrollTrigger: { trigger: '.steps', start: 'top 80%', end: 'top 30%', scrub: 1 } });

    /* gallery: the strip moves sideways while the section holds */
    var strip = $('#strip'), sw = $('.strip-wrap');
    if (strip && sw) {
      var dist = function () { return Math.max(0, strip.scrollWidth - sw.clientWidth + parseFloat(getComputedStyle(sw).paddingLeft) * 2); };
      var en = function () { return doc.lang === 'en'; };
      gsap.fromTo(strip, { x: 0 }, {
        x: function () { return en() ? -dist() : dist(); }, ease: 'none',
        scrollTrigger: { trigger: '#work', start: mobile ? 'top top' : 'top top', end: function () { return '+=' + dist(); }, pin: true, scrub: 0.6, invalidateOnRefresh: true }
      });
      gsap.fromTo('.shot .ph', { y: 50, opacity: 0 }, { y: 0, opacity: 1, ease: 'power2.out', stagger: 0.04, scrollTrigger: { trigger: '#work', start: 'top 85%', end: 'top 25%', scrub: 1 } });
    }

    gsap.utils.toArray('.trow .d1').forEach(function (d) {
      gsap.from(d, { scale: 0, duration: 0.8, ease: 'back.out(2.4)', scrollTrigger: { trigger: d, start: 'top 90%', once: true } });
    });
    gsap.from('.wordmark', { yPercent: 40, opacity: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.wordmark', start: 'top 95%', once: true } });
  }

  /* ---------- hero entrance ---------- */
  function heroIn() {
    if (!hasGsap || reduce) { hero.p = 1; drawHero(); return; }
    var tl = gsap.timeline();
    tl.to('[data-hero]', { opacity: 1, y: 0, duration: 1.3, ease: 'expo.out', stagger: 0.1 }, 0)
      .to('.hero-orb', { opacity: 1, scale: 1, duration: 1.8, ease: 'expo.out' }, 0)
      .to('#heroPen', { opacity: 1, y: 0, duration: 1.6, ease: 'expo.out' }, 0.15)
      .to('.hero .badge', { opacity: 1, scale: 1, duration: 1.2, ease: 'back.out(1.5)' }, 0.5)
      .to('.hero .chip', { opacity: 1, scale: 1, y: 0, duration: 1, ease: 'back.out(1.8)', stagger: 0.12 }, 0.6)
      .to(hero, { p: 1, duration: 1.5, ease: 'power2.inOut', onUpdate: drawHero }, 0.35);
  }
  function heroPrep() {
    if (!hasGsap || reduce) return;
    gsap.set('[data-hero]', { opacity: 0, y: 36 });
    gsap.set('.hero-orb', { opacity: 0, scale: 0.9 });
    gsap.set('#heroPen', { opacity: 0, y: 80 });
    gsap.set('.hero .badge', { opacity: 0, scale: 0.6 });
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
      var tf = 'translate(' + (st.tipX - PH * AR / 2).toFixed(1) + 'px,' + (st.tipY - PH).toFixed(1) + 'px) rotate(' + (180 + st.rot).toFixed(2) + 'deg)';
      pen.style.transformOrigin = '50% 100%';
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
  function shotLabel(i) {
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
    $$('.shot').forEach(function (b) { b.setAttribute('aria-label', shotLabel(+b.dataset.i)); });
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

  /* ---------- boot ---------- */
  function boot() {
    buildGallery();
    setWa();
    var saved = 'he'; try { saved = localStorage.getItem(K_LANG) || 'he'; } catch (e) {}
    if (saved === 'en') setLang('en', true);
    heroPrep();
    drawAll();
    scrollMotion();
    intro(heroIn);
    var rt, lastW = window.innerWidth;
    if (hasGsap) ScrollTrigger.config({ ignoreMobileResize: true });
    window.addEventListener('resize', function () {
      if (window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      clearTimeout(rt);
      rt = setTimeout(function () { drawAll(); if (hasGsap) ScrollTrigger.refresh(); }, 160);
    });
    if ('ResizeObserver' in window) {
      var first = true;
      new ResizeObserver(function () { if (first) { first = false; return; } drawArt(); drawConnectors(); placeHl(); }).observe($('.cards'));
    }
  }
  var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 1500); })]).then(boot);
})();
