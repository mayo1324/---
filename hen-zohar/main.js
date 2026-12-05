/* Hen Zohar: motion, smooth scroll, the intro, and the small things that make it feel good. Drawing lives in art.js. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var hasGsap = !!(window.gsap && window.ScrollTrigger);
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var A = window.HZArt, DPR = A.DPR;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var S = window.HZSound || { tap: function () {}, soft: function () {}, hover: function () {}, pop: function () {}, whoosh: function () {}, chime: function () {}, unlock: function () {}, set: function () {}, isOn: function () { return false; } };
  var PHONE = '972533328823';

  if (!hasGsap) { doc.classList.remove('js'); var ib0 = $('#intro'); if (ib0) ib0.hidden = true; }
  else gsap.registerPlugin(ScrollTrigger);

  /* ---------- language data ---------- */
  var EN = window.HZ_EN || { text: {}, attr: {} }, lang = 'he';
  function tr(he) { return lang === 'en' && EN.text[he] ? EN.text[he] : he; }

  /* ---------- whatsapp links carry a ready message ---------- */
  var WA = {
    he: { '': 'היי חן, אשמח לקבוע תור', design: 'היי חן, אשמח לקבוע תור לעיצוב גבות', restore: 'היי חן, אשמח לקבוע תור לשיקום גבות', lash: 'היי חן, אשמח לקבוע תור להרמת ריסים' },
    en: { '': 'Hi Hen, I would like to book an appointment', design: 'Hi Hen, I would like to book a brow design', restore: 'Hi Hen, I would like to book a brow restoration', lash: 'Hi Hen, I would like to book a lash lift' }
  };
  function setWa() { $$('a[data-wa]').forEach(function (a) { a.href = 'https://wa.me/' + PHONE + '?text=' + encodeURIComponent(WA[lang][a.dataset.wa] || WA[lang]['']); }); }

  /* ---------- static art ---------- */
  var hero = { p: reduce || !hasGsap ? 1 : 0 };
  function drawHero() { var cv = $('#heroBrow'); if (cv) A.hero(cv, hero.p, $('.hero-sq')); }

  /* method: the light brow draws itself with the scroll, then the lines reach the three points */
  var method = { p: reduce || !hasGsap ? 1 : 0, o: null, key: '' };
  var METHOD_T = [0.02, 0.5, 0.985];
  function drawMethod() {
    var cv = $('#methodBrow'); if (!cv) return;
    var c = A.fit(cv), x = c.x, w = Math.min(c.w * (c.w < 600 ? 0.86 : 0.56), c.h * 2.6);
    var o = { x: c.w * 0.5, y: c.h * 0.44 + w * 0.06, width: w, progress: 1, seed: 7, tones: A.LIGHT, under: A.LIGHT_UNDER, count: Math.round(w * 2.6) };
    method.o = o;
    var key = c.w + 'x' + c.h;
    if (method.key !== key) {
      var off = document.createElement('canvas'); off.width = c.w * DPR; off.height = c.h * DPR;
      var ox = off.getContext('2d'); ox.setTransform(DPR, 0, 0, DPR, 0, 0); drawBrow(ox, o);
      method.cache = off; method.key = key; method.tmp = null;
    }
    var lp = Math.max(0, Math.min(1, method.p / 0.35));
    if (lp > 0) { x.save(); x.globalAlpha = lp; A.mapLines(x, o, 'rgba(243,232,228,.3)', 'rgba(243,232,228,.95)', 0.22); x.restore(); }
    var bp = Math.max(0, Math.min(1, (method.p - 0.15) / 0.65));
    if (bp >= 1) x.drawImage(method.cache, 0, 0, c.w, c.h);
    else if (bp > 0) {
      /* the head is on the right, so the brow grows leftward as you scroll */
      var edge = browPoint(bp, o)[0], fadeW = w * 0.08;
      if (!method.tmp) { method.tmp = document.createElement('canvas'); method.tmp.width = method.cache.width; method.tmp.height = method.cache.height; }
      var tx = method.tmp.getContext('2d');
      tx.setTransform(1, 0, 0, 1, 0, 0); tx.globalCompositeOperation = 'source-over';
      tx.clearRect(0, 0, method.tmp.width, method.tmp.height); tx.drawImage(method.cache, 0, 0);
      tx.globalCompositeOperation = 'destination-in';
      var g = tx.createLinearGradient((edge - fadeW) * DPR, 0, edge * DPR, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
      tx.fillStyle = g; tx.fillRect(0, 0, method.tmp.width, method.tmp.height);
      tx.globalCompositeOperation = 'source-over';
      x.drawImage(method.tmp, 0, 0, c.w, c.h);
    }
    drawConnectors();
  }
  function drawConnectors() {
    var svg = $('#methodLines'); if (!svg || !method.o || getComputedStyle(svg).display === 'none') return;
    var vr = $('#methodVis').getBoundingClientRect(), out = '';
    $$('.mp').forEach(function (mp, i) {
      var t = METHOD_T[+mp.dataset.pt], bp = browPoint(t, method.o), d = $('.dot', mp).getBoundingClientRect();
      var bx = bp[0], by = bp[1] + method.o.width * 0.05, dx = d.left - vr.left + d.width / 2, dy = d.top - vr.top + d.height / 2, my = (by + dy) / 2;
      var a = Math.max(0, Math.min(1, (method.p - 0.55 - i * 0.06) / 0.3));
      out += '<path pathLength="1" stroke-dasharray="1" stroke-dashoffset="' + (1 - a).toFixed(3) + '" d="M' + bx.toFixed(1) + ' ' + by.toFixed(1) + ' C' + bx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + dx.toFixed(1) + ' ' + my.toFixed(1) + ' ' + dx.toFixed(1) + ' ' + dy.toFixed(1) + '" fill="none" stroke="rgba(243,232,228,.3)" stroke-width="1"/>';
      if (a > 0) out += '<circle cx="' + bx.toFixed(1) + '" cy="' + by.toFixed(1) + '" r="3.5" fill="none" stroke="rgba(243,232,228,' + (0.75 * a).toFixed(2) + ')"/>';
    });
    svg.innerHTML = out;
  }

  /* compare: the soft column highlight sits behind Hen's column */
  function placeHl() {
    var hl = $('#hl'), th = $('.table .th.me'), tb = $('.table'); if (!hl || !th) return;
    var a = th.getBoundingClientRect(), b = tb.getBoundingClientRect();
    hl.style.left = (a.left - b.left) + 'px'; hl.style.width = a.width + 'px';
  }

  /* steps: one picture, four states */
  var step = { k: -1 };
  function setStep(k, force) {
    if (k === step.k && !force) return;
    var first = step.k < 0; step.k = k;
    $$('.st').forEach(function (s, i) { s.classList.toggle('on', i === k); });
    $('#stepNum').textContent = '0' + (k + 1);
    var cv = $('#stepsArt');
    if (hasGsap) gsap.killTweensOf(cv);
    if (!first && hasGsap && !reduce && !force) {
      gsap.to(cv, { opacity: 0, duration: 0.22, ease: 'power1.in', onComplete: function () { A.step(cv, k); gsap.to(cv, { opacity: 1, duration: 0.5, ease: 'power2.out' }); } });
      S.soft();
    } else { A.step(cv, k); if (hasGsap) gsap.set(cv, { opacity: 1 }); }
  }

  /* the turning badge: size the words so they run once around the path, evenly, with no stretched gaps */
  function fitBadge() {
    var tp = $('#badgeText'), cp = $('#cp'); if (!tp || !cp || !cp.getTotalLength) return;
    var L = cp.getTotalLength(), t = tp.parentNode;
    tp.removeAttribute('textLength'); t.style.fontSize = '11px';
    var nat = t.getComputedTextLength(); if (!nat) return;
    t.style.fontSize = Math.max(8, Math.min(13, 11 * (L - 6) / nat)).toFixed(2) + 'px';
    tp.setAttribute('textLength', (L - 6).toFixed(1));
  }

  function drawAll() { fitBadge(); A.cards(); drawHero(); A.book($('#bookBrow')); drawMethod(); placeHl(); setStep(Math.max(0, step.k), true); }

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
    else if (lenis) lenis.start();
  }
  menuBtn.addEventListener('click', function () { setSheet(!sheet.classList.contains('open')); });
  scrim.addEventListener('click', function () { setSheet(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sheet.classList.contains('open')) { setSheet(false); menuBtn.focus(); } });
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
    var t = e.target.closest('a, button'); if (!t || t.hasAttribute('data-snd') || t.classList.contains('frame')) return;
    S.tap();
  });
  if (finePointer) $$('.btn, .fcard, .go-btn').forEach(function (b) { b.addEventListener('mouseenter', function () { S.hover(); }); });

  /* ---------- magnetic buttons ---------- */
  if (hasGsap && finePointer && !reduce) {
    $$('.btn').forEach(function (b) {
      var qx = gsap.quickTo(b, 'x', { duration: 0.6, ease: 'power3.out' }), qy = gsap.quickTo(b, 'y', { duration: 0.6, ease: 'power3.out' });
      b.addEventListener('mousemove', function (e) { var r = b.getBoundingClientRect(); qx((e.clientX - r.left - r.width / 2) * 0.22); qy((e.clientY - r.top - r.height / 2) * 0.3); });
      b.addEventListener('mouseleave', function () { qx(0); qy(0); });
    });
  }

  /* ---------- gallery: small round frames on a strip that moves with the scroll ---------- */
  var IM = [
    ['brows-face', 'עיצוב גבות', 's2', 'hi'], ['lash-macro', 'הרמת ריסים', 's1', 'lo'], ['brow-close', 'עיצוב גבות', 's1', 'hi'],
    ['lash-closed', 'הרמת ריסים', 's3', 'lo'], ['brows-lying', 'שיקום גבות', 's1', 'hi'], ['lash-blue', 'הרמת ריסים', 's2', 'lo'],
    ['brow-eye', 'עיצוב גבות', 's1', 'hi'], ['lash-open', 'הרמת ריסים', 's3', 'lo'], ['brows-lashes', 'גבות וריסים', 's2', 'hi'], ['brows-natural', 'עיצוב גבות', 's1', 'lo']
  ];
  function frameLabel(i) { var it = IM[i]; return lang === 'en' ? tr(it[1]) + ', photo ' + (i + 1) + ', open larger' : it[1] + ', תמונה ' + (i + 1) + ', לפתיחה בגדול'; }
  function buildGallery() {
    var box = $('#strip'); if (!box) return;
    box.innerHTML = IM.map(function (it, i) {
      return '<button type="button" class="frame ' + it[2] + ' ' + it[3] + '" role="listitem" data-i="' + i + '" aria-label="' + frameLabel(i) + '">' +
        '<span class="ph"><img src="images/sm/' + it[0] + '.webp" alt="" loading="lazy" decoding="async" width="360" height="360"></span>' +
        '<span class="lab" aria-hidden="true"><i>' + String(i + 1).padStart(2, '0') + '</i><span>' + it[1] + '</span></span></button>';
    }).join('');
    box.addEventListener('click', function (e) { var b = e.target.closest('.frame'); if (b) openLb(+b.dataset.i, b); });
    /* keyboard users: bring the focused photo into view */
    /* only for keyboard focus: a tap also focuses the frame, and must never move the strip under the finger */
    box.addEventListener('focusin', function (e) {
      var b = e.target.closest('.frame'); if (!b || !gal.tw || !b.matches(':focus-visible')) return;
      var r = b.getBoundingClientRect(), W = window.innerWidth, x = gsap.getProperty(box, 'x'), nx = x;
      if (r.left < 16) nx = x + (16 - r.left);
      else if (r.right > W - 16) nx = x - (r.right - (W - 16));
      if (nx === x) return;
      if (gal.tw.scrollTrigger) gal.tw.scrollTrigger.disable(false);
      gsap.to(box, { x: Math.max(0, Math.min(galDist(), nx)), duration: reduce ? 0 : 0.5, ease: 'power2.out' });
    });
    /* leaving the strip hands it back to the scroll */
    box.addEventListener('focusout', function (e) {
      if (gal.tw && gal.tw.scrollTrigger && !gal.tw.scrollTrigger.enabled && !box.contains(e.relatedTarget)) { gal.tw.scrollTrigger.enable(); ScrollTrigger.refresh(); }
    });
  }
  var gal = { tw: null };
  function galDist() { var box = $('#strip'); return Math.max(0, box.scrollWidth - window.innerWidth); }

  var lb = $('#lb'), lbFrom = null;
  function openLb(i, from) {
    var it = IM[i]; lbFrom = from; lb.dataset.i = i;
    $('#lbImg').src = 'images/lg/' + it[0] + '.webp'; $('#lbImg').alt = tr(it[1]);
    $('#lbCap').textContent = tr(it[1]);
    S.soft();
    if (lb.showModal) lb.showModal(); else lb.setAttribute('open', '');
    if (lenis) lenis.stop();
  }
  function closeLb() { if (lb.close) lb.close(); else lb.removeAttribute('open'); }
  lb.addEventListener('close', function () { if (lenis) lenis.start(); if (lbFrom) lbFrom.focus({ preventScroll: true }); });
  $('#lbClose').addEventListener('click', closeLb);
  lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });

  /* ---------- scroll motion ---------- */
  function scrollMotion() {
    if (!hasGsap) return;
    var els = $$('[data-reveal]');
    if (reduce) { gsap.set(els, { opacity: 1, y: 0 }); setStep(0, true); return; }
    /* everything floats up with the scroll itself, so it never pops or jumps */
    els.forEach(function (el) {
      var sib = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
      gsap.fromTo(el, { opacity: 0, y: 60 }, { opacity: 1, y: 0, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top ' + (100 - Math.min(sib, 3) * 2) + '%', end: 'top 70%', scrub: 1.1 } });
    });
    /* each section's content drifts in a little slower than the page, so the next part floats into place */
    gsap.utils.toArray('main > section:not(.hero):not(.steps)').forEach(function (sec) {
      var inner = sec.querySelectorAll(':scope > .wrap');
      if (inner.length) gsap.fromTo(inner, { y: 90 }, { y: 0, ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top 25%', scrub: 1.2 } });
    });
    /* the brush strokes above every wave glide in from the side */
    $$('svg.wv').forEach(function (svg) {
      var p = svg.querySelectorAll('path');
      gsap.fromTo(p[1], { x: 260 }, { x: 0, ease: 'none', scrollTrigger: { trigger: svg, start: 'top bottom', end: 'top 55%', scrub: 1 } });
      gsap.fromTo(p[0], { x: -220 }, { x: 0, ease: 'none', scrollTrigger: { trigger: svg, start: 'top bottom', end: 'top 50%', scrub: 1 } });
    });

    /* hero: copy sinks a little, the pencil rises and turns as you leave */
    gsap.fromTo('.hero-a, .hero-b', { y: 0 }, { y: -40, ease: 'none', immediateRender: false, scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('#heroPencil, #heroGlint', { yPercent: -8, rotate: -20, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero-sq', { scale: 1.06, transformOrigin: '50% 100%', ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    /* method */
    gsap.to(method, { p: 1, ease: 'none', onUpdate: drawMethod, scrollTrigger: { trigger: '#methodVis', start: 'top 85%', end: 'bottom 35%', scrub: 0.8 } });

    /* treatment cards rise in a little wave */
    gsap.utils.toArray('.card').forEach(function (c, i) {
      gsap.fromTo(c, { y: 0 }, { y: [-18, 14, -10][i] || 0, ease: 'none', scrollTrigger: { trigger: '.cards', start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    /* compare: the pencil drifts and turns across the wave */
    gsap.fromTo('#cmpPencil', { y: 80, rotate: 64 }, { y: -40, rotate: 82, ease: 'none', scrollTrigger: { trigger: '.compare', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.utils.toArray('.trow .d1').forEach(function (d) {
      gsap.from(d, { scale: 0, duration: 0.8, ease: 'back.out(2.4)', scrollTrigger: { trigger: d, start: 'top 90%', once: true } });
    });

    /* steps: the section holds still while the picture walks through the four steps */
    var bar = $('#stepBar');
    ScrollTrigger.create({
      trigger: '#stepsPin', start: 'top top', end: function () { return '+=' + Math.round(window.innerHeight * 1.3); }, pin: true, scrub: true,
      onUpdate: function (s) { setStep(Math.min(3, Math.floor(s.progress * 4))); bar.style.width = (25 + s.progress * 75).toFixed(1) + '%'; }
    });
    gsap.fromTo('.steps-copy, .steps-stage', { y: 70, opacity: 0 }, { y: 0, opacity: 1, ease: 'power2.out', stagger: 0.1, scrollTrigger: { trigger: '.steps', start: 'top 90%', end: 'top 30%', scrub: 1 } });

    /* gallery strip */
    gal.tw = gsap.fromTo('#strip', { x: 0 }, { x: function () { return galDist(); }, ease: 'none', scrollTrigger: { trigger: '#strip', start: 'top 95%', end: 'bottom 50%', scrub: 0.9, invalidateOnRefresh: true } });
    $$('.frame').forEach(function (f, i) {
      gsap.fromTo(f, { y: (i % 3 - 1) * 26 }, { y: (1 - i % 3) * 26, ease: 'none', scrollTrigger: { trigger: '#work', start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    /* booking card and footer name */
    gsap.fromTo('.book-card', { rotate: -4 }, { rotate: -1.5, ease: 'none', scrollTrigger: { trigger: '.book', start: 'top bottom', end: 'center center', scrub: true } });
    gsap.from('.wordmark', { yPercent: 40, opacity: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.wordmark', start: 'top 95%', once: true } });
  }

  /* ---------- hero entrance ---------- */
  function heroPrep() {
    if (!hasGsap || reduce) return;
    gsap.set('[data-hero]', { opacity: 0, y: 36 });
    gsap.set('.hero-sq, .hero-ring', { opacity: 0, y: 60 });
    gsap.set('#heroPencil, #heroGlint', { opacity: 0, y: 80 });
    gsap.set('.hero .badge', { opacity: 0, scale: 0.6 });
    gsap.set('.hero .chip', { opacity: 0, scale: 0.8, y: 14 });
  }
  function heroIn() {
    if (!hasGsap || reduce) { hero.p = 1; drawHero(); return; }
    gsap.timeline()
      .to('[data-hero]', { opacity: 1, y: 0, duration: 1.3, ease: 'expo.out', stagger: 0.1 }, 0)
      .to('.hero-sq, .hero-ring', { opacity: 1, y: 0, duration: 1.6, ease: 'expo.out', stagger: 0.1 }, 0)
      .to('#heroPencil, #heroGlint', { opacity: 1, y: 0, duration: 1.6, ease: 'expo.out' }, 0.15)
      .to('.hero .badge', { opacity: 1, scale: 1, duration: 1.2, ease: 'back.out(1.5)' }, 0.5)
      .to('.hero .chip', { opacity: 1, scale: 1, y: 0, duration: 1, ease: 'back.out(1.8)', stagger: 0.12 }, 0.6)
      .to(hero, { p: 1, duration: 1.6, ease: 'power2.inOut', onUpdate: drawHero }, 0.35);
  }

  /* ---------- intro: the pencil maps the brow, draws it hair by hair, then her name ---------- */
  function intro(done) {
    var box = $('#intro');
    var seen = false; try { seen = sessionStorage.getItem('hz-intro') === '1'; } catch (e) {}
    if (!box || !hasGsap || reduce || seen) { if (box) box.hidden = true; done(); return; }
    try { sessionStorage.setItem('hz-intro', '1'); } catch (e) {}
    if (lenis) lenis.stop();
    doc.style.overflow = 'hidden';

    var cv = $('#introCanvas'), closed = $('#ibClosed'), pen = $('#ibPencil'), cap = $('#ibCap'), shadow = $('#ibShadow');
    var brand = $('#ibBrand'), count = $('#ibCount'), skip = $('#ibSkip'), glint = $('#ibGlint'), grain = $('.ib-grain', box);
    var AR_C = 294 / 2400, AR_P = 271 / 2400, AR_K = 539 / 1465;
    var W, H, mob, PH, bo;
    var st = { cOp: 0, cY: 40, g: 0, pOp: 0, pcx: 0, pcy: 0, pRot: -6, pH: 0, kOp: 0, kx: 0, ky: 0, kr: -6, tip: 0, tx: 0, ty: 0, tRot: 30, lp: 0, la: 1, prog: 0, under: 0, n: 0, follow: false };

    function layout() {
      W = window.innerWidth; H = window.innerHeight; mob = W < 820;
      PH = H * (mob ? 0.5 : 0.62);
      bo = mob ? { x: W * 0.5, y: H * 0.32, width: W * 0.74 } : { x: W * 0.5, y: H * 0.36, width: Math.min(W * 0.5, H * 0.95) };
      bo.seed = 7; bo.tones = A.DARK; bo.count = Math.round(bo.width * 2.3); bo.underlay = false;
    }
    function center(el, cx, cy, h, ar, rot, op) {
      var w = h * ar; el.style.height = h + 'px'; el.style.width = w + 'px';
      el.style.transform = 'translate(' + (cx - w / 2).toFixed(1) + 'px,' + (cy - h / 2).toFixed(1) + 'px) rotate(' + rot + 'deg)'; el.style.opacity = op;
    }
    function render() {
      var c = A.fit(cv), x = c.x;
      /* mapping lines, revealed from the right as the pencil walks across */
      if (st.lp > 0 && st.la > 0) {
        var a0 = browPoint(0, bo)[0] + bo.width * 0.06, a1 = browPoint(1, bo)[0] - bo.width * 0.08, edge = a0 + (a1 - a0) * st.lp;
        x.save(); x.globalAlpha = st.la; x.beginPath(); x.rect(edge - 6, 0, W, H); x.clip();
        A.mapLines(x, bo, 'rgba(42,21,25,.38)', '#2A1519', mob ? 0.26 : 0.3); A.outline(x, bo, 'rgba(42,21,25,.38)');
        x.restore();
        if (st.lp < 1) { st.tx = edge; st.ty = browPoint(Math.min(1, st.lp), bo)[1] - bo.width * 0.02; }
      }
      if (st.prog > 0) {
        var t = drawBrow(x, Object.assign({}, bo, { progress: st.prog, underlay: st.under > 0 }));
        if (st.follow) { st.tx = t.x; st.ty = t.y; }
        if (st.under > 0 && st.prog >= 1) A.gloss(x, bo);
      }
      center(closed, W / 2, H * 0.5 + st.cY, PH, AR_C, -6, st.cOp);
      center(cap, st.kx, st.ky, PH * 0.36, AR_K, st.kr, st.kOp);
      var ph = st.tip ? PH * 0.6 : PH * 0.94, pw = ph * AR_P;
      pen.style.height = ph + 'px'; pen.style.width = pw + 'px';
      if (st.tip) {
        pen.style.transformOrigin = '50% 100%';
        pen.style.transform = 'translate(' + (st.tx - pw / 2).toFixed(1) + 'px,' + (st.ty - ph).toFixed(1) + 'px) rotate(' + st.tRot + 'deg)';
      } else {
        pen.style.transformOrigin = '50% 50%';
        pen.style.transform = 'translate(' + (st.pcx - pw / 2).toFixed(1) + 'px,' + (st.pcy - ph / 2).toFixed(1) + 'px) rotate(' + st.pRot + 'deg)';
      }
      pen.style.opacity = st.pOp;
      /* light sweep rides on the closed pencil */
      glint.style.height = closed.style.height; glint.style.width = closed.style.width; glint.style.transform = closed.style.transform;
      glint.style.backgroundPosition = (125 - 160 * st.g) + '% 0';
      glint.style.opacity = st.g > 0 && st.g < 1 ? st.cOp : 0;
      var sw = PH * 0.32, sy = H * 0.5 + PH / 2 - 6;
      shadow.style.width = sw + 'px'; shadow.style.height = (sw * 0.16) + 'px';
      shadow.style.transform = 'translate3d(' + (W / 2 - sw / 2) + 'px,' + sy + 'px,0)';
      shadow.style.opacity = st.tip ? 0 : Math.max(st.cOp, st.pOp) * 0.9;
      count.textContent = String(Math.round(st.n)).padStart(3, '0');
    }
    layout();
    st.pcx = W / 2; st.pcy = H * 0.53; st.kx = W / 2; st.ky = H * 0.5 - PH * 0.32;
    var head = browPoint(0, bo);
    gsap.set(brand, { opacity: 0, y: 26, top: mob ? H * 0.5 : H * 0.56 });
    try {
      var gc = document.createElement('canvas'); gc.width = gc.height = 180; var gx = gc.getContext('2d'), id = gx.createImageData(180, 180);
      for (var q = 0; q < id.data.length; q += 4) { var v = Math.random() * 255; id.data[q] = id.data[q + 1] = id.data[q + 2] = v; id.data[q + 3] = 255; }
      gx.putImageData(id, 0, 0); grain.style.backgroundImage = 'url(' + gc.toDataURL() + ')';
    } catch (e) {}
    render();

    var tl = gsap.timeline({ onUpdate: render, onComplete: finish });
    tl.to(st, { n: 100, duration: 5.8, ease: 'power1.inOut' }, 0)
      .to(st, { cOp: 1, cY: 0, duration: 1, ease: 'expo.out' }, 0.1)
      .to(st, { g: 1, duration: 0.9, ease: 'power2.inOut' }, 0.35)
      /* the cap pops off */
      .add(function () { S.pop(); }, 1.2)
      .set(st, { cOp: 0, pOp: 1, kOp: 1, pcy: H * 0.5 + PH * 0.03 }, 1.2)
      .to(st, { kx: W / 2 + PH * 0.2, ky: H * 0.12, kr: 28, duration: 0.7, ease: 'power3.out' }, 1.2)
      .to(st, { kOp: 0, duration: 0.4 }, 1.6)
      .to(st, { pcy: H * 0.53, duration: 0.4, ease: 'power2.out' }, 1.2)
      /* the pencil flies to the head of the brow and tilts */
      .add(function () { st.tip = 1; st.tx = st.pcx; st.ty = st.pcy + PH * 0.94 / 2; st.tRot = -6; }, 1.75)
      .to(st, { tx: head[0], ty: head[1] - bo.width * 0.02, tRot: mob ? 14 : 30, duration: 0.6, ease: 'power3.inOut' }, 1.75)
      /* mapping lines */
      .add(function () { S.whoosh(); }, 2.35)
      .to(st, { lp: 1, duration: 0.8, ease: 'sine.inOut' }, 2.35)
      .to(st, { tx: head[0], ty: head[1], duration: 0.35, ease: 'power2.inOut' }, 3.15)
      /* the brow, hair by hair */
      .add(function () { st.follow = true; S.whoosh(); }, 3.5)
      .to(st, { prog: 1, duration: 1.4, ease: 'sine.inOut' }, 3.5)
      .to(st, { la: 0.35, duration: 1.2 }, 3.6)
      .add(function () { st.follow = false; st.under = 1; }, 4.9)
      .to(st, { ty: '-=' + (PH * 0.25), pOp: 0, tRot: mob ? 26 : 42, duration: 0.6, ease: 'power2.in' }, 4.9)
      .to(st, { la: 0, duration: 0.5 }, 4.9)
      .to(brand, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out' }, 5.0)
      .add(function () { S.chime(); }, 5.1)
      .to(skip, { opacity: 0, duration: 0.4 }, 4.9)
      .to(count, { opacity: 0, duration: 0.4 }, 5.6)
      .to({}, { duration: 0.6 }, 5.8);

    var ended = false;
    function finish() {
      if (ended) return; ended = true;
      tl.kill();
      gsap.to(box, { clipPath: 'inset(0 0 100% 0)', duration: 1.1, ease: 'expo.inOut', onComplete: function () { box.hidden = true; doc.style.overflow = ''; if (lenis) lenis.start(); } });
      setTimeout(done, 350);
    }
    skip.addEventListener('click', function () { S.unlock(); finish(); });
    window.addEventListener('resize', function () { if (!ended) { layout(); render(); } });
  }

  /* ---------- language ---------- */
  function setLang(l, quiet) {
    lang = l;
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) { var p = n.parentNode && n.parentNode.nodeName; return p === 'SCRIPT' || p === 'STYLE' ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT; }
    });
    var n;
    while ((n = walker.nextNode())) {
      if (n.__he == null) { if (!n.nodeValue.trim()) continue; n.__he = n.nodeValue; }
      var raw = n.__he, key = raw.trim();
      n.nodeValue = l === 'en' && EN.text[key] ? raw.replace(key, EN.text[key]) : raw;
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
    $$('.frame').forEach(function (b) { b.setAttribute('aria-label', frameLabel(+b.dataset.i)); });
    if (lb.dataset.i != null && lb.dataset.i !== '') { var li = IM[+lb.dataset.i]; $('#lbImg').alt = tr(li[1]); $('#lbCap').textContent = tr(li[1]); }
    setWa();
    doc.lang = l;
    if (!setLang.he) setLang.he = document.title;
    document.title = l === 'en' ? EN.title : setLang.he;
    var lb2 = $('#lang');
    if (lb2) { lb2.textContent = l === 'en' ? 'עב' : 'EN'; lb2.setAttribute('lang', l === 'en' ? 'he' : 'en'); lb2.setAttribute('aria-label', l === 'en' ? 'עברית' : 'English version'); }
    try { localStorage.setItem('hz-lang', l); } catch (e) {}
    if (!quiet) { drawAll(); if (hasGsap) ScrollTrigger.refresh(); }
  }
  var langBtn = $('#lang');
  if (langBtn) langBtn.addEventListener('click', function () {
    var next = lang === 'en' ? 'he' : 'en';
    if (hasGsap && !reduce) {
      gsap.to('main, footer', { opacity: 0, duration: 0.25, ease: 'power1.in', onComplete: function () { setLang(next); gsap.to('main, footer', { opacity: 1, duration: 0.5, ease: 'power2.out' }); } });
    } else setLang(next);
  });

  /* ---------- boot ---------- */
  function boot() {
    A.shapes(); A.waves();
    buildGallery();
    setWa();
    var saved = 'he'; try { saved = localStorage.getItem('hz-lang') || 'he'; } catch (e) {}
    if (saved === 'en') setLang('en', true);
    heroPrep();
    drawAll();
    if (!hasGsap || reduce) setStep(0, true);
    scrollMotion();
    intro(heroIn);
    var rt, lastW = window.innerWidth;
    if (hasGsap) ScrollTrigger.config({ ignoreMobileResize: true });
    window.addEventListener('resize', function () {
      if (window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      clearTimeout(rt);
      rt = setTimeout(function () { method.key = ''; drawAll(); if (hasGsap) ScrollTrigger.refresh(); }, 160);
    });
    if ('ResizeObserver' in window) {
      var first = true;
      new ResizeObserver(function () { if (first) { first = false; return; } A.cards(); drawConnectors(); placeHl(); }).observe($('.cards'));
    }
  }
  var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 1500); })]).then(boot);
})();
