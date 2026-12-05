/* Hadas Nails: motion, smooth scroll, the intro and the small things that make it feel good.
   The illustrations live in art.js (window.HadasArt); this file drives them. */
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
  var A = window.HadasArt;
  var hero = A.hero, method = A.method, steps = A.steps, IM = A.IM, gal = A.gal;

  /* without the animation library, show everything as is */
  if (!hasGsap) {
    doc.classList.remove('js');
    var ib = $('#intro'); if (ib) ib.hidden = true;
  } else {
    gsap.registerPlugin(ScrollTrigger);
  }

  function fit(cv) {
    var r = cv.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (cv.width !== w * DPR || cv.height !== h * DPR) { cv.width = w * DPR; cv.height = h * DPR; }
    var x = cv.getContext('2d'); x.setTransform(DPR, 0, 0, DPR, 0, 0); x.clearRect(0, 0, w, h);
    return { x: x, w: w, h: h };
  }
  function drawAll() { A.drawAll(); }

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
  $$('a[data-wa]').forEach(function (a) { a.addEventListener('click', function () { if (sheet.classList.contains('open')) setSheet(false); }); });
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
  if (finePointer) $$('.btn, .fcard, .card .go').forEach(function (b) { b.addEventListener('mouseenter', function () { S.hover(); }); });
  if (finePointer) document.addEventListener('mouseover', function (e) { var b = e.target.closest && e.target.closest('.bead'); if (b && !b.contains(e.relatedTarget)) S.hover(); });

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

  /* ---------- gallery lightbox ---------- */
  var lb = $('#lb'), lbFrom = null;
  function wireGallery() {
    if (!gal.box) return;
    gal.box.addEventListener('click', function (e) {
      var b = e.target.closest('.bead'); if (!b) return;
      openLb(+b.dataset.i, b);
    });
  }
  function openLb(i, from) {
    var it = IM[i]; lbFrom = from;
    $('#lbImg').src = 'images/' + it[0] + '.jpg'; $('#lbImg').alt = tr(it[1]);
    $('#lbCap').textContent = tr(it[1]);
    S.soft();
    if (lb.showModal) lb.showModal(); else lb.setAttribute('open', '');
    if (lenis) lenis.stop();
    /* animate what is inside the dialog, never the dialog itself: GSAP measures a fixed element by moving it in the DOM, which drops it out of modal mode */
    if (hasGsap && !reduce) gsap.fromTo('#lbImg, #lbCap, #lbClose', { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 0.6, ease: 'expo.out', stagger: 0.05 });
  }
  function closeLb() { if (lb.close) lb.close(); else lb.removeAttribute('open'); }
  lb.addEventListener('close', function () { if (lenis) lenis.start(); if (lbFrom) lbFrom.focus({ preventScroll: true }); });
  $('#lbClose').addEventListener('click', closeLb);
  lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });

  /* ---------- steps: the nail changes with the step you are reading ---------- */
  var stepLis = $$('.steps-list li'), svNum = $('#svNum'), rail = $$('.sv-rail i');
  function setStep(i) {
    i = Math.max(0, Math.min(stepLis.length - 1, i));
    if (steps.i === i && setStep.done) return;
    setStep.done = true; steps.i = i;
    stepLis.forEach(function (li, k) { li.classList.toggle('on', k === i); });
    rail.forEach(function (r, k) { r.classList.toggle('on', k === i); });
    if (svNum) svNum.textContent = String(i + 1).padStart(2, '0');
    A.drawStep();
    var cv = $('#stepNail');
    if (hasGsap && !reduce && cv) gsap.fromTo(cv, { opacity: 0.35, scale: 0.97 }, { opacity: 1, scale: 1, duration: 0.7, ease: 'expo.out', overwrite: true });
  }
  function stepMotion() {
    if (!hasGsap) { setStep(2); return; }
    setStep(0);
    var mm = gsap.matchMedia();
    /* the nail and the list stay pinned while the steps change (it fits on a phone screen too) */
    mm.add('(prefers-reduced-motion: no-preference)', function () {
      ScrollTrigger.create({
        trigger: '#stepsStick', start: window.innerWidth > 820 ? 'center 52%' : 'center 54%', end: '+=' + Math.round(window.innerHeight * 1.5), pin: true, pinSpacing: true,
        onUpdate: function (s) { setStep(Math.min(3, Math.floor(s.progress * 4))); }
      });
    });
    /* with reduced motion: each step lights up as it reaches the middle of the screen */
    mm.add('(prefers-reduced-motion: reduce)', function () {
      stepLis.forEach(function (li, i) {
        ScrollTrigger.create({ trigger: li, start: 'top 62%', end: 'bottom 62%', onToggle: function (s) { if (s.isActive) setStep(i); } });
      });
    });
  }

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
    /* each section's content drifts in a little slower than the page, so the next part floats into place */
    gsap.utils.toArray('main > section:not(.hero):not(.steps)').forEach(function (sec) {
      var inner = sec.querySelectorAll(':scope > .wrap');
      if (!inner.length) return;
      gsap.fromTo(inner, { y: 90 }, { y: 0, ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top 25%', scrub: 1.2 } });
    });
    /* the hero gently sinks and softens as you leave it */
    gsap.fromTo('.hero-copy > .hero-a, .hero-copy > .hero-b', { y: 0 }, { y: -40, ease: 'none', immediateRender: false, scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero-almond', { scale: 1.06, transformOrigin: '50% 100%', ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    /* the cream stroke between hero and method draws itself from the right */
    var rib = $('#ribReveal');
    if (rib) gsap.fromTo(rib, { attr: { x: 1440, width: 0 } }, { attr: { x: 0, width: 1440 }, ease: 'power1.inOut', scrollTrigger: { trigger: '.method', start: 'top 98%', end: 'top 55%', scrub: 0.8 } });
    gsap.fromTo('.rib-dot', { opacity: 0, scale: 0 }, { opacity: 1, scale: 1, ease: 'back.out(2)', stagger: 0.3, scrollTrigger: { trigger: '.method', start: 'top 75%', end: 'top 50%', scrub: 0.8 } });
    /* the method nail is painted as you scroll */
    method.p = 0; A.drawMethod();
    gsap.to(method, {
      p: 1, ease: 'none', onUpdate: A.drawMethod,
      scrollTrigger: { trigger: '#methodGrid', start: 'top 80%', end: 'center 45%', scrub: 0.8 }
    });

    /* parallax */
    gsap.to('#heroBottle, #heroGlint', { yPercent: -10, rotate: -6, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.fromTo('.hero .ghost', { x: 0 }, { x: -60, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.fromTo('.method .ghost', { xPercent: -42, yPercent: -50 }, { xPercent: -58, yPercent: -50, ease: 'none', scrollTrigger: { trigger: '.method', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('.gallery .ghost', { xPercent: -44 }, { xPercent: -56, ease: 'none', scrollTrigger: { trigger: '.gallery', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('#cmpBottle', { y: 60 }, { y: -60, ease: 'none', scrollTrigger: { trigger: '.compare', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('.book .blob', { rotate: -12 }, { rotate: 12, ease: 'none', scrollTrigger: { trigger: '.book', start: 'top bottom', end: 'bottom top', scrub: true } });

    /* treatment cards rise in a little wave */
    if (window.innerWidth > 820) gsap.utils.toArray('.card').forEach(function (c, i) {
      gsap.fromTo(c, { yPercent: 0 }, { yPercent: i % 2 ? -4 : 4, ease: 'none', scrollTrigger: { trigger: '.cards', start: 'top bottom', end: 'bottom top', scrub: true } });
    });

    /* compare rows tick in */
    gsap.utils.toArray('.trow .d1').forEach(function (d) {
      gsap.from(d, { scale: 0, duration: 0.8, ease: 'back.out(2.4)', scrollTrigger: { trigger: d, start: 'top 90%', once: true } });
    });
    gsap.from('.cross-chip', { scale: 0.7, opacity: 0, duration: 1, ease: 'back.out(1.8)', scrollTrigger: { trigger: '.compare', start: 'top 85%', once: true } });

    /* steps: the almond rises behind the nail */
    gsap.fromTo('.sv-almond', { y: 50, scale: 0.94 }, { y: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: '#stepsStick', start: 'top bottom', end: 'top 40%', scrub: 1 } });

    /* gallery beads float up from the wave */
    gsap.fromTo('.beads', { opacity: 0 }, { opacity: 1, ease: 'none', scrollTrigger: { trigger: '#work', start: 'top 85%', end: 'top 45%', scrub: 1 } });

    /* footer wordmark */
    gsap.from('.wordmark', { yPercent: 40, opacity: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.wordmark', start: 'top 95%', once: true } });
  }

  /* ---------- hero entrance ---------- */
  function heroIn() {
    if (!hasGsap || reduce) { hero.p = 1; A.drawHero(); return; }
    var tl = gsap.timeline();
    tl.to('[data-hero]', { opacity: 1, y: 0, duration: 1.3, ease: 'expo.out', stagger: 0.1 }, 0)
      .to('.hero-almond', { opacity: 1, y: 0, duration: 1.6, ease: 'expo.out' }, 0)
      .to('#heroBottle, #heroGlint', { opacity: 1, y: 0, duration: 1.6, ease: 'expo.out' }, 0.15)
      .to('.hero .badge', { opacity: 1, duration: 1.2, ease: 'power2.out' }, 0.5)
      .to('.hero .chip', { opacity: 1, scale: 1, y: 0, duration: 1, ease: 'back.out(1.8)', stagger: 0.12 }, 0.6)
      .to(hero, { p: 1, duration: 1.6, ease: 'power2.inOut', onUpdate: A.drawHero }, 0.35);
  }
  function heroPrep() {
    if (!hasGsap) return;
    /* the bottle and glint are centred with CSS; hand that over to GSAP so the transforms add up */
    gsap.set('#heroBottle, #heroGlint', { xPercent: -50, x: 0, rotate: -4 });
    gsap.set('.hero .ghost', { xPercent: -50 });
    if (reduce) return;
    hero.p = 0;
    gsap.set('[data-hero]', { opacity: 0, y: 36 });
    gsap.set('.hero-almond', { opacity: 0, y: 60 });
    gsap.set('#heroBottle, #heroGlint', { opacity: 0, y: 80 });
    gsap.set('.hero .badge', { opacity: 0 });
    gsap.set('.hero .chip', { opacity: 0, scale: 0.8, y: 14 });
  }

  /* ---------- intro: the gel bottle opens and the brush paints one nail ---------- */
  function intro(done) {
    var box = $('#intro');
    var seen = false; try { seen = sessionStorage.getItem('hadas-intro') === '1'; } catch (e) {}
    if (!box || !hasGsap || reduce || seen) { if (box) box.hidden = true; done(); return; }
    try { sessionStorage.setItem('hadas-intro', '1'); } catch (e) {}
    box.hidden = false;
    if (lenis) lenis.stop();
    doc.style.overflow = 'hidden';

    var cv = $('#introCanvas'), closed = $('#ibClosed'), open = $('#ibOpen'), wand = $('#ibWand'), shadow = $('#ibShadow');
    var brand = $('#ibBrand'), count = $('#ibCount'), skip = $('#ibSkip'), glint = $('#ibGlint'), grain = $('.ib-grain', box);
    /* image ratios (width / height) and the open bottle's height as a share of the closed one */
    var AR_C = 1053 / 2400, AR_O = 1317 / 1795, AR_W = 371 / 2400, OPEN_H = 1795 * (1053 / 1317) / 2400, WAND_H = 1.02, WT = 0.985;
    var W, H, u, mob, B, N0, N1;
    var st = { g: 0, cOp: 0, cY: 30, bx: 0, bb: 0, bs: 1, bOp: 0, tipX: 0, tipY: 0, rot: 0, ws: 1, wOp: 0, wFront: 0, nOp: 0, prog: 0, nk: 0, n: 0 };

    function layout() {
      W = window.innerWidth; H = window.innerHeight; mob = W < 820;
      u = Math.min(H * 0.6, W * (mob ? 1.1 : 0.6));
      B = H * 0.5 + u * 0.5;
      /* the big nail being painted, and where it settles above the name */
      N0 = mob ? { x: W * 0.53, y: H * 0.74, len: Math.min(H * 0.36, W * 0.82) } : { x: W * 0.6, y: H * 0.8, len: H * 0.56 };
      N1 = mob ? { x: W * 0.5, y: H * 0.5, len: H * 0.2 } : { x: W * 0.5, y: H * 0.53, len: H * 0.3 };
      brand.style.top = (mob ? H * 0.56 : H * 0.58) + 'px';
    }
    function put(el, cx, bottom, h, ar, rot, op, originY) {
      var w = h * ar;
      el.style.height = h + 'px'; el.style.width = w + 'px';
      el.style.transformOrigin = '50% ' + (originY == null ? 100 : originY) + '%';
      el.style.transform = 'translate(' + (cx - w / 2).toFixed(1) + 'px,' + (bottom - h).toFixed(1) + 'px) rotate(' + (rot || 0) + 'deg)';
      el.style.opacity = op;
    }
    function nailNow() {
      var k = st.nk, len = N0.len + (N1.len - N0.len) * k;
      return { x: N0.x + (N1.x - N0.x) * k, y: N0.y + (N1.y - N0.y) * k, len: len, width: len * 0.5, seed: 7, strokes: 460 };
    }
    function render() {
      var c = fit(cv);
      if (st.nOp > 0) {
        c.x.save(); c.x.globalAlpha = st.nOp;
        var tip = drawNail(c.x, Object.assign(nailNow(), { progress: st.prog, bare: true }));
        c.x.restore();
        if (st.follow) { st.tipX = tip.x; st.tipY = tip.y; }
      }
      put(closed, W / 2, B + st.cY, u, AR_C, 0, st.cOp);
      var oh = u * OPEN_H * st.bs;
      put(open, st.bx, st.bb, oh, AR_O, 0, st.bOp);
      put(wand, st.tipX, st.tipY + u * WAND_H * st.ws * (1 - WT), u * WAND_H * st.ws, AR_W, st.rot, st.wOp, WT * 100);
      wand.style.zIndex = st.wFront ? 3 : 1; open.style.zIndex = 2; closed.style.zIndex = 2;
      /* the light sweep rides on the closed bottle */
      glint.style.height = closed.style.height; glint.style.width = closed.style.width;
      glint.style.transform = closed.style.transform;
      glint.style.backgroundPosition = (125 - 160 * st.g) + '% 0';
      glint.style.opacity = st.g > 0 && st.g < 1 ? st.cOp : 0;
      var sw = (st.bOp > 0 ? u * 0.5 * st.bs : u * 0.5), sx = st.bOp > 0 ? st.bx : W / 2, sy = st.bOp > 0 ? st.bb : B;
      shadow.style.width = sw + 'px'; shadow.style.height = (sw * 0.16) + 'px';
      shadow.style.transform = 'translate3d(' + (sx - sw / 2) + 'px,' + (sy - sw * 0.06) + 'px,0)';
      shadow.style.opacity = Math.max(st.cOp, st.bOp) * 0.9;
      count.textContent = String(Math.round(st.n)).padStart(3, '0');
    }
    layout();
    st.bx = W / 2; st.bb = B;
    /* the brush starts seated in the bottle, its cap where the closed cap was */
    st.tipX = W / 2; st.tipY = B - u + u * WAND_H * WT;
    var side = mob ? { x: W * 0.2, b: H * 0.2, s: 0.34 } : { x: W * 0.24, b: B, s: 0.7 };
    var start = nailNow();
    var startTip = [start.x, start.y - start.len * 0.04];

    /* fine film grain, drawn once */
    try {
      var gc = document.createElement('canvas'); gc.width = gc.height = 180; var gx = gc.getContext('2d'), id = gx.createImageData(180, 180);
      for (var q = 0; q < id.data.length; q += 4) { var v = Math.random() * 255; id.data[q] = id.data[q + 1] = id.data[q + 2] = v; id.data[q + 3] = 255; }
      gx.putImageData(id, 0, 0); grain.style.backgroundImage = 'url(' + gc.toDataURL() + ')';
    } catch (e) {}
    gsap.set(brand, { opacity: 0, y: 26 });
    render();

    var tl = gsap.timeline({ onUpdate: render, onComplete: finish });
    tl.to(st, { n: 100, duration: 5.8, ease: 'power1.inOut' }, 0)
      .to(st, { cOp: 1, cY: 0, duration: 1, ease: 'expo.out' }, 0.1)
      .to(st, { g: 1, duration: 0.9, ease: 'power2.inOut' }, 0.35)
      .set(st, { g: 0 }, 1.25)
      .add(function () { S.pop(); }, 1.25)
      .set(st, { cOp: 0, bOp: 1, wOp: 1 }, 1.25)
      /* the brush lifts out of the bottle */
      .to(st, { tipY: B - u * 0.72, duration: 0.75, ease: 'power3.inOut' }, 1.3)
      .set(st, { wFront: 1 }, 1.7)
      /* the bottle steps aside, the bare nail appears, the brush comes to the cuticle */
      .to(st, { bx: side.x, bb: side.b, bs: side.s, duration: 1.1, ease: 'expo.inOut' }, 1.75)
      .to(st, { nOp: 1, duration: 0.6, ease: 'power2.out' }, 2.35)
      .to(st, { tipX: startTip[0], tipY: startTip[1], rot: 24, ws: 0.7, duration: 0.85, ease: 'power3.inOut' }, 2.0)
      .add(function () { st.follow = true; S.whoosh(); }, 2.85)
      .to(st, { prog: 1, duration: 1.55, ease: 'sine.inOut' }, 2.85)
      .add(function () { st.follow = false; }, 4.4)
      /* the brush leaves, the bottle fades, the nail settles above the name */
      .to(st, { tipY: '-=' + (0.5 * u), tipX: '+=' + (0.12 * u), wOp: 0, rot: 34, duration: 0.6, ease: 'power2.in' }, 4.4)
      .to(st, { bOp: 0, duration: 0.5 }, 4.45)
      .to(st, { nk: 1, duration: 1, ease: 'expo.inOut' }, 4.5)
      .to(brand, { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out' }, 4.95)
      .add(function () { S.chime(); }, 5.0)
      .to(skip, { opacity: 0, duration: 0.4 }, 4.6)
      .to(count, { opacity: 0, duration: 0.4 }, 5.6)
      .to({}, { duration: 0.5 }, 5.8);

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
  var WA = 'https://wa.me/972557774237?text=';
  var WA_HE = WA + encodeURIComponent('היי הדס, אשמח לקבוע תור');
  var WA_EN = WA + encodeURIComponent('Hi Hadas, I would love to book an appointment');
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
    if (lb2) { lb2.textContent = l === 'en' ? 'עב' : 'EN'; lb2.setAttribute('lang', l === 'en' ? 'he' : 'en'); }
    try { localStorage.setItem('hadas-lang', l); } catch (e) {}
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
    drawAll();
    wireGallery();
    var saved = 'he'; try { saved = localStorage.getItem('hadas-lang') || 'he'; } catch (e) {}
    if (saved === 'en') setLang('en', true);
    heroPrep();
    A.drawHero();
    stepMotion();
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
      new ResizeObserver(function () { if (first) { first = false; return; } A.drawCards(); A.drawConnectors(); A.placeHl(); }).observe($('.cards'));
    }
  }
  var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 1500); })]).then(boot);
})();
