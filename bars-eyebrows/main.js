/* Bar Eyebrows: motion, smooth scroll, canvas art and the small things that make it feel good. */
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

  var CREAM = [[241, 232, 226], [228, 216, 208], [250, 245, 241], [218, 204, 194], [236, 226, 219]];
  var CREAM_UNDER = 'rgba(241,232,226,';

  /* without the animation library, show everything as is */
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
  function outline(x, o, color) {
    x.save(); x.strokeStyle = color; x.setLineDash([4, 5]); x.lineWidth = 1.1; x.beginPath();
    for (var i = 0; i <= 60; i++) { var p = browPoint(i / 60, o); x.lineTo(p[0], p[1] - o.width * 0.05); }
    x.stroke(); x.restore();
  }
  function gloss(x, o) {
    x.save(); x.globalCompositeOperation = 'screen';
    if ('filter' in x) x.filter = 'blur(' + Math.max(3, o.width * 0.035) + 'px)';
    x.strokeStyle = 'rgba(255,250,246,.6)'; x.lineWidth = Math.max(4, o.width * 0.035); x.lineCap = 'round'; x.beginPath();
    for (var i = 8; i <= 40; i++) { var p = browPoint(i / 60, o); x.lineTo(p[0], p[1] - o.width * 0.045); }
    x.stroke(); x.restore();
  }
  function lash(x, W, H) {
    var cx = W * 0.5, cy = H * 0.62, R = W * 0.33, z = 9;
    var rr = function () { z = (z * 16807) % 2147483647; return z / 2147483647; };
    x.strokeStyle = 'rgba(42,28,22,.75)'; x.lineWidth = 1.4; x.beginPath();
    for (var q = 0; q <= 40; q++) { var u = q / 40; x.lineTo(cx - R + 2 * R * u, cy + Math.sin(Math.PI * u) * R * 0.16); }
    x.stroke();
    for (var j = 0; j < 140; j++) {
      var uu = 0.04 + 0.92 * rr(), bx = cx - R + 2 * R * uu, by = cy + Math.sin(Math.PI * uu) * R * 0.16, s = (uu - 0.5) * 2;
      var L = R * (0.2 + 0.2 * Math.sin(Math.PI * uu)) * (0.75 + rr() * 0.4);
      x.strokeStyle = 'rgba(34,22,18,' + (0.45 + rr() * 0.45) + ')'; x.lineWidth = 0.6 + rr() * 0.7;
      x.beginPath(); x.moveTo(bx, by); x.quadraticCurveTo(bx + s * L * 0.35, by + L * 0.9, bx + s * L * 0.9, by + L * 0.75); x.stroke();
    }
    drawBrow(x, { x: W * 0.5, y: H * 0.32, width: W * 0.7, progress: 1, seed: 11, count: Math.round(W * 1.6) });
  }

  /* static art: treatment cards and step medallions */
  function drawArt() {
    $$('canvas[data-art]').forEach(function (cv) {
      var c = fit(cv), x = c.x, W = c.w, H = c.h, k = cv.dataset.art;
      var o = { x: W * 0.5, y: H * 0.6, width: W * 0.8, progress: 1, seed: k === 'res' ? 5 : 11 };
      if (k === 'lam') drawBrow(x, o);
      if (k === 'map') { drawBrow(x, o); mapLines(x, o, 'rgba(30,21,18,.4)', '#1E1512'); }
      if (k === 'res') { outline(x, o, 'rgba(30,21,18,.4)'); o.count = Math.round(W * 1.0); o.underlay = false; drawBrow(x, o); }
      if (k === 'lash') lash(x, W, H);
    });
    $$('canvas[data-step]').forEach(function (cv) {
      var c = fit(cv), x = c.x, W = c.w, H = c.h, k = +cv.dataset.step;
      var o = { x: W * 0.5, y: H * 0.56, width: W * 0.8, progress: 1, seed: 11 };
      if (k === 1) { outline(x, o, 'rgba(30,21,18,.4)'); mapLines(x, o, 'rgba(30,21,18,.4)', '#1E1512'); }
      if (k === 2) { o.count = Math.round(W * 0.85); o.underlay = false; drawBrow(x, o); mapLines(x, o, 'rgba(30,21,18,.35)', '#1E1512'); }
      if (k === 3) drawBrow(x, o);
      if (k === 4) { drawBrow(x, o); gloss(x, o); }
    });
  }

  /* hero brow (dark, on cream) */
  var hero = { p: reduce || !hasGsap ? 1 : 0 };
  function drawHero() {
    var cv = $('#heroBrow'); if (!cv) return;
    var c = fit(cv), w = Math.min(c.w * 0.7, c.h * 3.3);
    drawBrow(c.x, { x: c.w * 0.52, y: c.h * 0.5 + w * 0.06, width: w, progress: hero.p, seed: 7, underlay: hero.p >= 1 });
  }

  /* booking brow (cream, on dark) */
  function drawBook() {
    var cv = $('#bookBrow'); if (!cv) return;
    var c = fit(cv), w = c.w * 0.92;
    drawBrow(c.x, { x: c.w * 0.5, y: c.h * 0.5 + w * 0.06, width: w, progress: 1, seed: 7, tones: CREAM, under: CREAM_UNDER });
  }

  /* method: cream brow drawn by scroll, mapping lines and connectors to the callouts */
  var method = { p: reduce || !hasGsap ? 1 : 0, o: null };
  var METHOD_T = [0.02, 0.5, 0.985, 0.24];
  function drawMethod() {
    var cv = $('#methodBrow'); if (!cv) return;
    var c = fit(cv), x = c.x, w = c.w * (c.w < 500 ? 0.88 : 0.78);
    var o = { x: c.w * 0.5, y: c.h * 0.5 + w * 0.06, width: w, progress: 1, seed: 7, tones: CREAM, under: CREAM_UNDER, count: Math.round(w * 2.6) };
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
      mapLines(x, o, 'rgba(241,232,226,.32)', 'rgba(241,232,226,.95)');
      x.restore();
    }
    if (method.p > 0) {
      /* the head is on the right, so the brow grows leftward as you scroll */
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
        /* soft leading edge: fade the hairs in just behind the drawing point */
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
      out += '<line x1="' + dx.toFixed(1) + '" y1="' + dy.toFixed(1) + '" x2="' + ex.toFixed(1) + '" y2="' + ey.toFixed(1) + '" stroke="rgba(241,232,226,.28)" stroke-width="1"/>';
      if (a >= 1) out += '<circle cx="' + bx.toFixed(1) + '" cy="' + by.toFixed(1) + '" r="3.5" fill="none" stroke="rgba(241,232,226,.7)"/>';
    });
    svg.innerHTML = out;
  }

  /* compare: the soft column highlight sits behind the Bar column */
  function placeHl() {
    var hl = $('#hl'), th = $('.table .th.bar'), tb = $('.table');
    if (!hl || !th) return;
    var a = th.getBoundingClientRect(), b = tb.getBoundingClientRect();
    hl.style.left = (a.left - b.left) + 'px'; hl.style.width = a.width + 'px';
  }

  function drawAll() { drawArt(); drawHero(); drawBook(); drawMethod(); placeHl(); }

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

  /* ---------- gallery: beads riding a moving wave ---------- */
  var IM = [['brow-sculpt', 'הרמת גבות'], ['lash-lift', 'הרמת ריסים'], ['before-after', 'לפני ואחרי'], ['mapping', 'מיפוי'], ['brow-soft', 'עיצוב גבות'], ['lash-curl', 'הרמת ריסים'], ['brow-lash', 'גבות וריסים'], ['client-fresh', 'הרמת גבות'], ['before-after-2', 'לפני ואחרי'], ['blue-eyes', 'הרמת ריסים'], ['client-smile', 'גבות וריסים'], ['lash-blue', 'הרמת ריסים'], ['lash-brown', 'הרמת ריסים'], ['tint', 'צבע לגבות']];
  var gal = { sec: $('#work'), box: $('#beads'), svg: $('#gWave'), beads: [], W: 0, H: 0, cfg: null, t: 0, off: 0, run: false, last: 0, held: false };
  function galCfg() {
    var W = gal.sec.clientWidth, H = gal.sec.clientHeight, m = W < 820;
    gal.W = W; gal.H = H;
    gal.cfg = m
      ? { base: H * 0.59, A: 22, f: 0.016 * 390 / Math.max(W, 320), D: 104, step: 128, speed: 22 }
      : { base: H * 0.53, A: 34, f: 0.0062 * 1440 / Math.max(W, 900), D: Math.min(150, W * 0.105), step: Math.min(190, W * 0.132), speed: 30 };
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
      gal.svg.innerHTML = '<path fill="#F1E8E2"/><path fill="none" stroke="#F1E8E2" stroke-width="1" transform="translate(0 -14)" opacity=".35"/>';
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
    els.forEach(function (el, i) {
      var sib = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
      gsap.fromTo(el, { opacity: 0, y: 60 }, {
        opacity: 1, y: 0, ease: 'power2.out',
        scrollTrigger: { trigger: el, start: 'top ' + (100 - Math.min(sib, 3) * 2) + '%', end: 'top 70%', scrub: 1.1 }
      });
    });
    /* each section's content drifts in a little slower than the page, so the next part floats into place */
    gsap.utils.toArray('main > section:not(.hero)').forEach(function (sec) {
      var inner = sec.querySelectorAll(':scope > .wrap, :scope > .stage');
      if (!inner.length) return;
      gsap.fromTo(inner, { y: 90 }, { y: 0, ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top 25%', scrub: 1.2 } });
    });
    /* the hero gently sinks and softens as you leave it */
    gsap.fromTo('.hero-copy > [data-hero]:not(.stats)', { y: 0 }, { y: -40, ease: 'none', immediateRender: false, scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero-arch', { scale: 1.06, transformOrigin: '50% 100%', ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    /* the cream stroke between hero and method draws itself from the right, like a brow hair */
    var rib = $('#ribReveal');
    if (rib) gsap.fromTo(rib, { attr: { x: 1440, width: 0 } }, { attr: { x: 0, width: 1440 }, ease: 'power1.inOut', scrollTrigger: { trigger: '.method', start: 'top 98%', end: 'top 55%', scrub: 0.8 } });
    gsap.fromTo('.rib-dot', { opacity: 0, scale: 0 }, { opacity: 1, scale: 1, ease: 'back.out(2)', stagger: 0.3, scrollTrigger: { trigger: '.method', start: 'top 75%', end: 'top 50%', scrub: 0.8 } });
    /* method brow drawn as you scroll */
    gsap.to(method, {
      p: 1, ease: 'none', onUpdate: drawMethod,
      scrollTrigger: { trigger: '#methodGrid', start: 'top 80%', end: 'center 45%', scrub: 0.8 }
    });

    /* parallax */
    gsap.to('#heroBottle, #heroGlint', { yPercent: -10, rotate: -2, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.fromTo('.method .ghost', { xPercent: -42 }, { xPercent: -58, ease: 'none', scrollTrigger: { trigger: '.method', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('#cmpBottle', { y: 60 }, { y: -60, ease: 'none', scrollTrigger: { trigger: '.compare', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('.book .blob', { rotate: -12 }, { rotate: 12, ease: 'none', scrollTrigger: { trigger: '.book', start: 'top bottom', end: 'bottom top', scrub: true } });

    /* treatment cards rise in a little wave */
    if (window.innerWidth > 820) gsap.utils.toArray('.card').forEach(function (c, i) {
      gsap.fromTo(c, { yPercent: 0 }, { yPercent: i % 2 ? -4 : 4, ease: 'none', scrollTrigger: { trigger: '.cards', start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    /* steps: the arc draws itself, medallions arrive one by one */
    var arc = $('#arc');
    if (arc && getComputedStyle(arc.ownerSVGElement).display !== 'none') {
      var len = arc.getTotalLength();
      gsap.fromTo(arc, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: '#stage', start: 'top 85%', end: 'bottom 70%', scrub: 0.8 } });
    }
    gsap.utils.toArray('.stage .pair').forEach(function (p, i) {
      var m = $('.med', p), t = $('.stx', p);
      gsap.set(m, { scale: 0.6, opacity: 0 }); gsap.set(t, { opacity: 0, y: 24 });
      ScrollTrigger.create({
        trigger: '#stage', start: 'top ' + (78 - i * 9) + '%', once: true,
        onEnter: function () {
          gsap.to(m, { scale: 1, opacity: 1, duration: 1.1, ease: 'back.out(1.6)', delay: i * 0.08 });
          gsap.to(t, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out', delay: i * 0.08 + 0.15 });
        }
      });
    });

    /* compare rows tick in */
    gsap.utils.toArray('.trow .d1').forEach(function (d) {
      gsap.from(d, { scale: 0, duration: 0.8, ease: 'back.out(2.4)', scrollTrigger: { trigger: d, start: 'top 90%', once: true } });
    });

    /* gallery beads float up from the wave */
    gsap.fromTo('.beads', { opacity: 0 }, { opacity: 1, ease: 'none', scrollTrigger: { trigger: '#work', start: 'top 85%', end: 'top 45%', scrub: 1 } });

    /* footer wordmark */
    gsap.from('.wordmark', { yPercent: 40, opacity: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.wordmark', start: 'top 95%', once: true } });
  }

  /* ---------- hero entrance ---------- */
  function heroIn() {
    if (!hasGsap || reduce) { hero.p = 1; drawHero(); return; }
    var tl = gsap.timeline();
    tl.to('[data-hero]', { opacity: 1, y: 0, duration: 1.3, ease: 'expo.out', stagger: 0.1 }, 0)
      .to('.hero-arch', { opacity: 1, y: 0, duration: 1.6, ease: 'expo.out' }, 0)
      .to('#heroBottle, #heroGlint', { opacity: 1, y: 0, duration: 1.6, ease: 'expo.out' }, 0.15)
      .to('.hero .badge', { opacity: 1, scale: 1, duration: 1.2, ease: 'back.out(1.5)' }, 0.5)
      .to('.hero .chip', { opacity: 1, scale: 1, y: 0, duration: 1, ease: 'back.out(1.8)', stagger: 0.12 }, 0.6)
      .to(hero, { p: 1, duration: 1.5, ease: 'power2.inOut', onUpdate: drawHero }, 0.35);
  }
  function heroPrep() {
    if (!hasGsap || reduce) return;
    gsap.set('[data-hero]', { opacity: 0, y: 36 });
    gsap.set('.hero-arch', { opacity: 0, y: 60 });
    gsap.set('#heroBottle, #heroGlint', { opacity: 0, y: 80 });
    gsap.set('.hero .badge', { opacity: 0, scale: 0.6 });
    gsap.set('.hero .chip', { opacity: 0, scale: 0.8, y: 14 });
  }

  /* ---------- intro: the bottle opens and draws a brow ---------- */
  function intro(done) {
    var box = $('#intro');
    var seen = false; try { seen = sessionStorage.getItem('bar-intro') === '1'; } catch (e) {}
    if (!box || !hasGsap || reduce || seen) { if (box) box.hidden = true; done(); return; }
    try { sessionStorage.setItem('bar-intro', '1'); } catch (e) {}
    if (lenis) lenis.stop();
    doc.style.overflow = 'hidden';

    var cv = $('#introCanvas'), closed = $('#ibClosed'), open = $('#ibOpen'), wand = $('#ibWand'), shadow = $('#ibShadow');
    var brand = $('#ibBrand'), count = $('#ibCount'), skip = $('#ibSkip'), glint = $('#ibGlint'), bars = $$('.ib-bar', box), grain = $('.ib-grain', box);
    var AR_C = 510 / 1800, AR_O = 655 / 1800, AR_W = 476 / 1800;
    var W, H, u, mob, B, bo;
    var st = { g: 0, by: 0, cx: 0, cOp: 0, cY: 30, bx: 0, bOp: 0, tipX: 0, tipY: 0, rot: 0, wOp: 0, wFront: 0, prog: 0, under: 0, fx: 0, fy: 0, fr: 0, fOp: 0, n: 0 };

    function layout() {
      W = window.innerWidth; H = window.innerHeight; mob = W < 820;
      u = Math.min(H * (mob ? 0.5 : 0.52), W * (mob ? 0.95 : 0.6)) / 3.14;
      B = H / 2 + 1.57 * u;
      bo = mob ? { x: W * 0.5, y: H * 0.3, width: W * 0.9 } : { x: W * 0.56, y: H * 0.36, width: Math.min(W * 0.58, H * 1.1) };
      bo.seed = 7; bo.underlay = false;
      closed.style.height = (3.14 * u) + 'px'; open.style.height = (2.42 * u) + 'px'; wand.style.height = (3.34 * u) + 'px';
      [closed, open, wand].forEach(function (i) { i.style.width = 'auto'; });
      wand.style.transformOrigin = '50% 93%';
    }
    function img(el, cx, bottom, h, ar, rot, op, extraY) {
      var w = h * ar;
      el.style.transform = 'translate(' + (cx - w / 2).toFixed(1) + 'px,' + (bottom - h + (extraY || 0)).toFixed(1) + 'px) rotate(' + (rot || 0) + 'deg)';
      el.style.opacity = op;
    }
    function render() {
      var c = fit(cv);
      if (st.prog > 0) {
        var o = Object.assign({}, bo, { progress: st.prog, underlay: st.under > 0 });
        var tip = drawBrow(c.x, o);
        if (st.follow) { st.tipX = tip.x; st.tipY = tip.y; }
      }
      img(closed, st.cx, B, 3.14 * u, AR_C, 0, st.cOp, st.cY);
      img(open, st.bx, B + st.by, 2.42 * u, AR_O, 0, st.bOp, 0);
      var wh = 3.34 * u, ww = wh * AR_W;
      wand.style.transform = 'translate(' + (st.tipX - ww / 2).toFixed(1) + 'px,' + (st.tipY - wh * 0.93).toFixed(1) + 'px) rotate(' + st.rot + 'deg)';
      wand.style.opacity = st.wOp; wand.style.zIndex = st.wFront ? 3 : 1; open.style.zIndex = 2; closed.style.zIndex = 2;
      var fh = 3.14 * u * (mob ? 0.5 : 0.72), fw = fh * AR_C;
      if (st.fOp > 0) {
        closed.style.opacity = Math.max(st.cOp, st.fOp);
        closed.style.height = fh + 'px';
        closed.style.transform = 'translate(' + (st.fx - fw / 2).toFixed(1) + 'px,' + (st.fy - fh / 2).toFixed(1) + 'px) rotate(' + st.fr + 'deg)';
      }
      /* the light sweep rides on the closed bottle */
      glint.style.height = closed.style.height; glint.style.width = (parseFloat(closed.style.height) * AR_C) + 'px';
      glint.style.transform = closed.style.transform;
      glint.style.backgroundPosition = (125 - 160 * st.g) + '% 0';
      glint.style.opacity = st.g > 0 && st.g < 1 ? closed.style.opacity : 0;
      var sw = 1.3 * u, bx = st.fOp > 0 ? st.fx : (st.bOp > 0 ? st.bx : st.cx);
      shadow.style.width = sw + 'px'; shadow.style.height = (sw * 0.16) + 'px';
      shadow.style.transform = 'translate3d(' + (bx - sw / 2) + 'px,' + (B + st.by - sw * 0.06 + (st.fOp > 0 ? 9999 : 0)) + 'px,0)';
      shadow.style.opacity = Math.max(st.cOp, st.bOp) * 0.9;
      count.textContent = String(Math.round(st.n)).padStart(3, '0');
    }
    layout();
    st.cx = W / 2; st.bx = W / 2;
    /* where the wand starts: seated in the bottle, raised a touch */
    var wandTop0 = B - 3.102 * u - 0.3 * u;
    st.tipX = W / 2; st.tipY = wandTop0 + 3.34 * u * 0.93;
    var head = browPoint(0.002, bo);
    var bodyX = mob ? W * 0.5 : W * 0.16, bodyY = mob ? H * 0.2 : 0;
    var finX = mob ? W * 0.5 : W * 0.86, finY = mob ? H * 0.77 : H * 0.62;

    gsap.set(brand, { opacity: 0, y: 26, top: mob ? H * 0.38 : H * 0.56 });
    /* fine film grain, drawn once */
    try {
      var gc = document.createElement('canvas'); gc.width = gc.height = 180; var gx = gc.getContext('2d'), id = gx.createImageData(180, 180);
      for (var q = 0; q < id.data.length; q += 4) { var v = Math.random() * 255; id.data[q] = id.data[q + 1] = id.data[q + 2] = v; id.data[q + 3] = 255; }
      gx.putImageData(id, 0, 0); grain.style.backgroundImage = 'url(' + gc.toDataURL() + ')';
    } catch (e) {}
    render();

    var tl = gsap.timeline({ onUpdate: render, onComplete: finish });
    tl.to(st, { n: 100, duration: 5.6, ease: 'power1.inOut' }, 0)
      .to(bars, { scaleY: 1, duration: 1.1, ease: 'expo.out' }, 0)
      .to(st, { cOp: 1, cY: 0, duration: 1, ease: 'expo.out' }, 0.1)
      .to(st, { g: 1, duration: 0.9, ease: 'power2.inOut' }, 0.35)
      .set(st, { g: 0 }, 1.25)
      .add(function () { S.pop(); }, 1.25)
      .set(st, { cOp: 0, bOp: 1, wOp: 1 }, 1.25)
      .to(st, { tipY: '-=' + (2.55 * u), duration: 0.75, ease: 'power3.inOut' }, 1.3)
      .set(st, { wFront: 1 }, 1.75)
      .to(st, { bx: bodyX, by: bodyY, duration: 1.1, ease: 'expo.inOut' }, 1.6)
      .to(st, { tipX: head[0], tipY: head[1], rot: 26, duration: 0.8, ease: 'power3.inOut' }, 2.0)
      .add(function () { st.follow = true; S.whoosh(); }, 2.8)
      .to(st, { prog: 1, duration: 1.6, ease: 'sine.inOut' }, 2.8)
      .add(function () { st.follow = false; st.under = 1; }, 4.4)
      .to(st, { tipY: '-=' + (0.8 * u), wOp: 0, rot: 34, duration: 0.6, ease: 'power2.in' }, 4.4)
      .to(st, { bOp: 0, duration: 0.5 }, 4.45)
      .set(st, { fx: finX, fy: finY + 30, fr: -4 }, 4.5)
      .to(st, { fOp: 1, fy: finY, duration: 0.9, ease: 'expo.out' }, 4.6)
      .to(st, { g: 1, duration: 1, ease: 'power2.inOut' }, 5.0)
      .to(brand, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out' }, 4.55)
      .add(function () { S.chime(); }, 4.7)
      .to(skip, { opacity: 0, duration: 0.4 }, 4.5)
      .to(count, { opacity: 0, duration: 0.4 }, 5.4)
      .to({}, { duration: 0.5 }, 5.6);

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
  var WA_HE = 'https://wa.me/972537203041?text=' + encodeURIComponent('היי בר, יש לי שאלה לפני קביעת תור');
  var WA_EN = 'https://wa.me/972537203041?text=' + encodeURIComponent('Hi Bar, I have a question before booking');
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
        if (el.dataset['he' + a.replace('-', '')] == null) el.dataset['he' + a.replace('-', '')] = el.getAttribute(a);
        var he = el.dataset['he' + a.replace('-', '')];
        el.setAttribute(a, l === 'en' && EN.attr[he] ? EN.attr[he] : he);
      });
    });
    $$('.bead').forEach(function (b) { b.setAttribute('aria-label', beadLabel(+b.dataset.i)); });
    $$('a[href^="https://wa.me/972537203041?text"]').forEach(function (a) { a.href = l === 'en' ? WA_EN : WA_HE; });
    doc.lang = l;
    if (!setLang.he) setLang.he = document.title;
    document.title = l === 'en' ? EN.title : setLang.he;
    var lb = $('#lang');
    if (lb) { lb.textContent = l === 'en' ? 'עב' : 'EN'; lb.setAttribute('lang', l === 'en' ? 'he' : 'en'); }
    try { localStorage.setItem('bar-lang', l); } catch (e) {}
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
    var saved = 'he'; try { saved = localStorage.getItem('bar-lang') || 'he'; } catch (e) {}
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
      rt = setTimeout(function () { drawAll(); if (gal.cfg) { galCfg(); galFrame(); } if (hasGsap) ScrollTrigger.refresh(); }, 160);
    });
    if ('ResizeObserver' in window) {
      var first = true;
      new ResizeObserver(function () { if (first) { first = false; return; } drawArt(); drawConnectors(); placeHl(); }).observe($('.cards'));
    }
  }
  var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 1500); })]).then(boot);
})();
