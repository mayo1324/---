/* Elian Golan: motion, smooth scroll, line art and the small things that make it feel good. */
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
  var LIGHT = '238,233,226', DARK = '34,35,39';
  var PHONE = '972506762283';
  var cl = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var isMob = function () { return window.innerWidth <= 820; };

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

  /* treatment art: light lines inside the small ovals */
  function drawArt() {
    $$('canvas[data-art]').forEach(function (cv) {
      var c = fit(cv), x = c.x, W = c.w, H = c.h, k = cv.dataset.art;
      var b = { x: W * 0.5, y: H * 0.56, w: W * 0.74, rgb: LIGHT, seed: 9 };
      if (k === 'natural') { browGuide(x, Object.assign({ alpha: 0.6 }, b)); drawBrowArt(x, Object.assign({ style: 'blade', alpha: 0.75, count: 70 }, b)); }
      if (k === 'lam') drawBrowArt(x, Object.assign({ style: 'lam' }, b));
      if (k === 'blade') drawBrowArt(x, Object.assign({ style: 'blade' }, b));
      if (k === 'powder') drawBrowArt(x, Object.assign({ style: 'powder' }, b));
      if (k === 'pmu') { drawBrowArt(x, { x: W * 0.5, y: H * 0.36, w: W * 0.62, rgb: LIGHT, style: 'powder', seed: 4 }); drawEye(x, { x: W * 0.5, y: H * 0.7, w: W * 0.5, lift: 1, open: 1, rgb: LIGHT, seed: 3, count: 34 }); }
      if (k === 'lash') drawEye(x, { x: W * 0.5, y: H * 0.62, w: W * 0.7, lift: 1, open: 1, rgb: LIGHT, seed: 3, count: 44 });
    });
  }

  /* hero: a faint open eye behind the name */
  var hero = { lift: reduce || !hasGsap ? 1 : 0, open: reduce || !hasGsap ? 1 : 0 };
  function drawHero() {
    var cv = $('#heroEye'); if (!cv) return;
    var c = fit(cv);
    drawEye(c.x, { x: c.w * 0.5, y: c.h * 0.6, w: c.w * 0.86, lift: hero.lift, open: hero.open, rgb: LIGHT, seed: 3 });
  }
  function drawBook() {
    var cv = $('#bookEye'); if (!cv) return;
    var c = fit(cv);
    drawEye(c.x, { x: c.w * 0.5, y: c.h * 0.62, w: c.w * 0.9, lift: 1, open: 1, rgb: LIGHT, seed: 3 });
  }

  /* method: inside the dark oval, the brow fills in stroke by stroke, then the lashes lift and the eye opens */
  var method = { p: reduce || !hasGsap ? 1 : 0 };
  function drawMethod() {
    var cv = $('#methodArt'); if (!cv) return;
    var c = fit(cv), x = c.x, W = c.w, H = c.h, p = method.p;
    var bw = W * 0.8;
    drawBrowArt(x, { x: W * 0.5, y: H * 0.38, w: bw, p: cl(p / 0.45), style: 'blade', rgb: LIGHT, seed: 5, count: 120 });
    drawEye(x, { x: W * 0.5, y: H * 0.6, w: W * 0.72, lid: 1, lift: cl((p - 0.35) / 0.35), open: cl((p - 0.6) / 0.35), rgb: LIGHT, seed: 3 });
  }

  /* compare: the dark column sits exactly behind Elian's column */
  function placeHl() {
    var hl = $('#hl'), th = $('.table .th.me'), tb = $('.table');
    if (!hl || !th) return;
    var a = th.getBoundingClientRect(), b = tb.getBoundingClientRect();
    hl.style.left = (a.left - b.left) + 'px'; hl.style.width = a.width + 'px';
  }

  function drawAll() { drawArt(); drawHero(); drawBook(); drawMethod(); placeHl(); }

  /* ---------- smooth scroll ---------- */
  var lenis = null;
  if (hasGsap && !reduce && window.Lenis) {
    lenis = new Lenis({ lerp: 0.085, smoothWheel: true, wheelMultiplier: 0.95, touchMultiplier: 1.4 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
  }
  function scrollToEl(el) {
    if (!el) return;
    var off = el.id === 'top' ? 0 : -10;
    if (lenis) lenis.scrollTo(el, { offset: off, duration: 1.4, easing: function (t) { return 1 - Math.pow(1 - t, 4); } });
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
    var t = e.target.closest('a, button'); if (!t || t.hasAttribute('data-snd') || t.classList.contains('tile')) return;
    S.tap();
  });
  if (finePointer) $$('.btn, .fcard, .mi-go').forEach(function (b) { b.addEventListener('mouseenter', function () { S.hover(); }); });

  /* ---------- magnetic buttons ---------- */
  if (hasGsap && finePointer && !reduce) {
    $$('.btn').forEach(function (b) {
      var qx = gsap.quickTo(b, 'x', { duration: 0.5, ease: 'power3.out' }), qy = gsap.quickTo(b, 'y', { duration: 0.5, ease: 'power3.out' });
      b.addEventListener('mousemove', function (e) {
        var r = b.getBoundingClientRect();
        qx((e.clientX - r.left - r.width / 2) * 0.18); qy((e.clientY - r.top - r.height / 2) * 0.26);
      });
      b.addEventListener('mouseleave', function () { qx(0); qy(0); });
    });
  }

  /* ---------- gallery: an oval mosaic in columns that drift at different speeds ---------- */
  var IM = [['brows-blue', 'גבות'], ['lash-after', 'הרמת ריסים'], ['before-after', 'לפני ואחרי'], ['brow-green', 'גבות'], ['client', 'גבות'], ['lash-lift', 'הרמת ריסים'],
    ['brow-lash', 'גבות וריסים'], ['lash-before-after', 'לפני ואחרי'], ['brow-bold', 'גבות'], ['client-2', 'גבות'], ['lash-set', 'הרמת ריסים'], ['brow-lash-2', 'גבות וריסים']];
  var mosaic = $('#mosaic'), galCols = 0;
  function buildGallery() {
    if (!mosaic) return;
    var n = isMob() ? 2 : 4; if (n === galCols) return; galCols = n;
    var cols = []; for (var c = 0; c < n; c++) cols.push('');
    IM.forEach(function (it, i) {
      cols[i % n] += '<button type="button" class="tile" role="listitem" data-i="' + i + '" aria-label="' + tileLabel(i) + '">' +
        '<img src="images/' + it[0] + '.jpg" alt="" loading="lazy" decoding="async" width="600" height="800">' +
        '<span class="lab" aria-hidden="true">' + tr(it[1]) + '</span></button>';
    });
    mosaic.innerHTML = cols.map(function (h) { return '<div class="mcol">' + h + '</div>'; }).join('');
  }
  if (mosaic) mosaic.addEventListener('click', function (e) {
    var b = e.target.closest('.tile'); if (!b) return;
    openLb(+b.dataset.i, b);
  });

  var lb = $('#lb'), lbFrom = null;
  function openLb(i, from) {
    var it = IM[i]; lbFrom = from;
    $('#lbImg').src = 'images/' + it[0] + '.jpg'; $('#lbImg').alt = tr(it[1]);
    $('#lbCap').textContent = tr(it[1]);
    S.soft();
    if (lb.showModal) lb.showModal(); else lb.setAttribute('open', '');
    if (lenis) lenis.stop();
    if (hasGsap && !reduce) gsap.fromTo(lb, { opacity: 0, scale: 0.95 }, { opacity: 1, scale: 1, duration: 0.5, ease: 'power3.out' });
  }
  function closeLb() { if (lb.close) lb.close(); else lb.removeAttribute('open'); }
  lb.addEventListener('close', function () { if (lenis) lenis.start(); if (lbFrom) lbFrom.focus({ preventScroll: true }); });
  $('#lbClose').addEventListener('click', closeLb);
  lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });

  /* ---------- scroll motion: short, precise, always tied to the scroll ---------- */
  var galTweens = [];
  function galParallax() {
    galTweens.forEach(function (t) { t.scrollTrigger && t.scrollTrigger.kill(); t.kill(); }); galTweens = [];
    if (!hasGsap || reduce) return;
    $$('.mcol').forEach(function (col, i) {
      var amt = isMob() ? [0, -40][i % 2] : [30, -50, 10, -80][i % 4];
      galTweens.push(gsap.fromTo(col, { y: -amt * 0.5 }, { y: amt, ease: 'none', scrollTrigger: { trigger: mosaic, start: 'top bottom', end: 'bottom top', scrub: 0.6 } }));
    });
  }
  function scrollMotion() {
    if (!hasGsap) return;
    var els = $$('[data-reveal]');
    if (reduce) { gsap.set(els, { opacity: 1, y: 0 }); return; }
    els.forEach(function (el) {
      var sib = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
      gsap.fromTo(el, { opacity: 0, y: 50 }, {
        opacity: 1, y: 0, ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top ' + (100 - Math.min(sib, 3) * 2) + '%', end: 'top 74%', scrub: 0.6 }
      });
    });
    /* the hairline draws out from its dot as each section arrives */
    $$('.sep').forEach(function (s) {
      gsap.fromTo(s, { '--s': 0, '--d': 0 }, { '--s': 1, '--d': 1, ease: 'power2.out', scrollTrigger: { trigger: s.parentElement, start: 'top 96%', end: 'top 55%', scrub: 0.6 } });
    });
    gsap.utils.toArray('main > section:not(.hero):not(.steps)').forEach(function (sec) {
      var inner = sec.querySelectorAll(':scope > .wrap');
      if (!inner.length) return;
      gsap.fromTo(inner, { y: 70 }, { y: 0, ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top 30%', scrub: 0.8 } });
    });

    /* hero: the name rises slower than the page, the pen turns a little as you leave */
    gsap.to('.hn-mask', { yPercent: 18, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.pen-rot', { rotate: 50, yPercent: -4, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    gsap.to('.hero-copy, .hero-meta', { y: -40, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    /* method art drawn by the scroll */
    gsap.to(method, { p: 1, ease: 'none', onUpdate: drawMethod, scrollTrigger: { trigger: '.method-vis', start: 'top 85%', end: 'bottom 55%', scrub: 0.6 } });
    gsap.fromTo('.method .ghost', { xPercent: 8 }, { xPercent: -14, ease: 'none', scrollTrigger: { trigger: '.method', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('.mv-tag', { scale: 0.6, opacity: 0 }, { scale: 1, opacity: 1, ease: 'back.out(2)', stagger: 0.25, scrollTrigger: { trigger: '.method-vis', start: 'top 70%', end: 'top 40%', scrub: 0.6 } });

    /* menu rows: the name slides in from the side as the row arrives */
    $$('.mi h3').forEach(function (h) {
      gsap.fromTo(h, { xPercent: -6 }, { xPercent: 0, ease: 'power3.out', scrollTrigger: { trigger: h, start: 'top 100%', end: 'top 70%', scrub: 0.6 } });
    });

    /* compare */
    gsap.fromTo('#cmpPen', { y: 70, rotate: 22 }, { y: -70, rotate: 8, ease: 'none', scrollTrigger: { trigger: '.compare', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.utils.toArray('.trow .d1').forEach(function (d) {
      gsap.fromTo(d, { scale: 0 }, { scale: 1, ease: 'back.out(2.4)', scrollTrigger: { trigger: d, start: 'top 92%', end: 'top 80%', scrub: 0.5 } });
    });

    /* steps: pinned on larger screens, the big number rolls over and the list lights up in turn */
    var mm = gsap.matchMedia();
    mm.add('(min-width: 821px)', function () {
      var nums = $$('.big-num span'), items = $$('#slist li'), bar = $('#sbar');
      gsap.set(nums, { yPercent: function (i) { return i ? 110 : 0; }, opacity: function (i) { return i ? 0 : 1; } });
      var tl = gsap.timeline({ defaults: { ease: 'power3.inOut', duration: 1 } });
      for (var i = 1; i < nums.length; i++) {
        tl.to(nums[i - 1], { yPercent: -110, opacity: 0, duration: 0.6 }, i - 1 + 0.5).to(nums[i], { yPercent: 0, opacity: 1, duration: 0.6 }, i - 1 + 0.75);
      }
      tl.to({}, { duration: 0.5 });
      tl.fromTo(bar, { scaleY: 0.25 }, { scaleY: 1, ease: 'none', duration: tl.duration() }, 0);
      ScrollTrigger.create({
        trigger: '#stepsPin', start: 'top top', end: '+=' + Math.round(window.innerHeight * 2.4), pin: true, scrub: 0.6, animation: tl,
        onUpdate: function (s) { var k = Math.min(items.length - 1, Math.floor(s.progress * items.length * 0.999)); items.forEach(function (li, j) { li.classList.toggle('on', j === k); }); }
      });
      items[0].classList.add('on');
      return function () { items.forEach(function (li) { li.classList.remove('on'); }); };
    });

    galParallax();
    gsap.from('.wordmark', { yPercent: 30, opacity: 0, ease: 'power3.out', scrollTrigger: { trigger: '.wordmark', start: 'top 100%', end: 'top 75%', scrub: 0.6 } });
  }

  /* ---------- hero entrance ---------- */
  function heroIn() {
    if (!hasGsap || reduce) { hero.lift = hero.open = 1; drawHero(); return; }
    var tl = gsap.timeline();
    tl.to('.hn-in', { yPercent: 0, duration: 1.4, ease: 'expo.out' }, 0)
      .to('.pen-rot', { opacity: 1, x: 0, y: 0, rotate: 62, duration: 1.6, ease: 'expo.out' }, 0.2)
      .to('[data-hero]', { opacity: 1, y: 0, duration: 1.1, ease: 'expo.out', stagger: 0.08 }, 0.3)
      .to(hero, { lift: 1, duration: 1.4, ease: 'power2.inOut', onUpdate: drawHero }, 0.4)
      .to(hero, { open: 1, duration: 1.1, ease: 'power2.inOut', onUpdate: drawHero }, 1.2);
  }
  function heroPrep() {
    if (!hasGsap || reduce) return;
    gsap.set('[data-hero]', { opacity: 0, y: 30 });
    gsap.set('.hn-in', { yPercent: 105 });
    gsap.set('.pen-rot', { opacity: 0, x: -120, y: -80, rotate: 40 });
  }

  /* ---------- intro: the pen draws a closed eye, the lashes lift, the eye opens ---------- */
  function intro(done) {
    var box = $('#intro');
    var seen = false; try { seen = sessionStorage.getItem('elian-intro') === '1'; } catch (e) {}
    if (!box || !hasGsap || reduce || seen) { if (box) box.hidden = true; done(); return; }
    try { sessionStorage.setItem('elian-intro', '1'); } catch (e) {}
    if (lenis) lenis.stop();
    doc.style.overflow = 'hidden';

    var cv = $('#introCanvas'), pen = $('#ibPen'), brand = $('#ibBrand'), count = $('#ibCount'), skip = $('#ibSkip');
    var AR = 168 / 2400, W, H, mob, eo, ph;
    var st = { lid: 0, lift: 0, open: 0, tx: 0, ty: 0, rot: 34, pOp: 0, follow: false, n: 0, ey: 0, eA: 1 };
    function layout() {
      W = window.innerWidth; H = window.innerHeight; mob = W < 820;
      eo = { x: W / 2, y: H * (mob ? 0.42 : 0.44), w: Math.min(W * (mob ? 0.8 : 0.5), 640), seed: 3, rgb: LIGHT };
      ph = Math.min(H * (mob ? 0.5 : 0.62), 640);
      pen.style.height = ph + 'px'; pen.style.width = (ph * AR) + 'px';
      pen.style.transformOrigin = '50% 100%';
    }
    function render() {
      var c = fit(cv);
      var o = Object.assign({}, eo, { y: eo.y + st.ey, lid: st.lid, lift: st.lift, open: st.open, alpha: st.eA });
      if (st.lid > 0) { var tip = drawEye(c.x, o); if (st.follow) { st.tx = tip.x; st.ty = tip.y; } }
      pen.style.transform = 'translate(' + (st.tx - ph * AR / 2).toFixed(1) + 'px,' + (st.ty - ph).toFixed(1) + 'px) rotate(' + st.rot.toFixed(2) + 'deg)';
      pen.style.opacity = st.pOp;
      count.textContent = String(Math.round(st.n)).padStart(3, '0');
    }
    layout();
    var start = eyeLid(0, eo);
    st.tx = W * (mob ? 0.86 : 0.72); st.ty = H * (mob ? 0.2 : 0.16);
    gsap.set(brand, { opacity: 0, y: 24, top: eo.y + eo.w * (mob ? 0.26 : 0.2) });
    render();

    var tl = gsap.timeline({ onUpdate: render, onComplete: finish });
    tl.to(st, { n: 100, duration: 5.4, ease: 'power1.inOut' }, 0)
      .to(st, { pOp: 1, duration: 0.5, ease: 'power1.out' }, 0.1)
      .to(st, { tx: start[0], ty: start[1], rot: 24, duration: 0.9, ease: 'expo.inOut' }, 0.1)
      .add(function () { st.follow = true; S.whoosh(); }, 1.0)
      .to(st, { lid: 1, duration: 1.1, ease: 'sine.inOut' }, 1.0)
      .add(function () { st.follow = false; }, 2.1)
      .to(st, { tx: '+=' + (W * 0.2), ty: '-=' + (H * 0.3), rot: 40, pOp: 0, duration: 0.7, ease: 'power2.in' }, 2.1)
      .add(function () { S.pop(); }, 2.3)
      .to(st, { lift: 1, duration: 1.3, ease: 'power1.inOut' }, 2.25)
      .add(function () { S.soft(); }, 3.45)
      .to(st, { open: 1, duration: 0.9, ease: 'power2.inOut' }, 3.4)
      .to(st, { ey: -H * 0.04, duration: 1.2, ease: 'power2.inOut' }, 4.1)
      .to(brand, { opacity: 1, y: 0, duration: 1, ease: 'expo.out' }, 4.25)
      .add(function () { S.chime(); }, 4.35)
      .to(skip, { opacity: 0, duration: 0.4 }, 4.3)
      .to(count, { opacity: 0, duration: 0.4 }, 5.2)
      .to({}, { duration: 0.5 }, 5.4);

    var ended = false;
    function finish() {
      if (ended) return; ended = true;
      tl.kill();
      gsap.to(box, {
        clipPath: 'inset(0 0 100% 0)', duration: 1, ease: 'expo.inOut',
        onComplete: function () { box.hidden = true; doc.style.overflow = ''; if (lenis) lenis.start(); }
      });
      setTimeout(done, 300);
    }
    skip.addEventListener('click', function () { S.unlock(); finish(); });
    window.addEventListener('resize', function () { if (!ended) { layout(); render(); } });
  }

  /* ---------- language ---------- */
  var EN = window.ELIAN_EN || { text: {}, attr: {} }, lang = 'he';
  function tr(he) { return lang === 'en' && EN.text[he] ? EN.text[he] : he; }
  function tileLabel(i) {
    var it = IM[i];
    return lang === 'en' ? tr(it[1]) + ', photo ' + (i + 1) + ', open larger' : it[1] + ', תמונה ' + (i + 1) + ', לפתיחה בגדול';
  }
  function waLink(topic) {
    var msg = lang === 'en'
      ? (topic ? 'Hi Elian, I would love to hear about ' + tr(topic).toLowerCase() : 'Hi Elian, I would like to book an appointment')
      : (topic ? 'היי אליאן, אשמח לשמוע על ' + topic : 'היי אליאן, אשמח לתאם תור');
    return 'https://wa.me/' + PHONE + '?text=' + encodeURIComponent(msg);
  }
  function setWa() { $$('a[data-wa]').forEach(function (a) { a.href = waLink(a.getAttribute('data-wa')); }); }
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
    $$('.tile').forEach(function (b) { b.setAttribute('aria-label', tileLabel(+b.dataset.i)); });
    setWa();
    doc.lang = l;
    if (!setLang.he) setLang.he = document.title;
    document.title = l === 'en' ? EN.title : setLang.he;
    var lbtn = $('#lang');
    if (lbtn) { lbtn.textContent = l === 'en' ? 'עב' : 'EN'; lbtn.setAttribute('lang', l === 'en' ? 'he' : 'en'); }
    try { localStorage.setItem('elian-lang', l); } catch (e) {}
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
    setWa();
    var saved = 'he'; try { saved = localStorage.getItem('elian-lang') || 'he'; } catch (e) {}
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
      rt = setTimeout(function () {
        var before = galCols; buildGallery(); if (galCols !== before) { if (lang === 'en') setLang('en', true); galParallax(); }
        drawAll(); if (hasGsap) ScrollTrigger.refresh();
      }, 160);
    });
  }
  var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 1500); })]).then(boot);
})();
