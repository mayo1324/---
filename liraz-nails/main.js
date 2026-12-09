/* Liraz Benami: smooth scroll, scrubbed motion, nav, sounds and the language switch. */
(function () {
  'use strict';
  var doc = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var hasGsap = !!(window.gsap && window.ScrollTrigger);
  if (hasGsap) gsap.registerPlugin(ScrollTrigger);
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var S = window.HSSound || { tap: function () {}, soft: function () {}, hover: function () {}, pop: function () {}, whoosh: function () {}, chime: function () {}, unlock: function () {}, set: function () {}, isOn: function () { return false; } };
  var isMob = function () { return window.innerWidth <= 760; };

  /* ---------- smooth scroll ---------- */
  var lenis = null;
  if (hasGsap && !reduce && window.Lenis) {
    lenis = new Lenis({ lerp: 0.075, smoothWheel: true, wheelMultiplier: 0.95, touchMultiplier: 1.4 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
    gsap.ticker.lagSmoothing(0);
  }
  var navLock = 0;
  function scrollToEl(el) {
    if (!el) return;
    navLock = Date.now() + 1800;
    var off = el.id === 'top' ? 0 : -60;
    if (lenis) lenis.scrollTo(el, { offset: off, duration: 1.5, easing: function (t) { return 1 - Math.pow(1 - t, 4); } });
    else el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    setTimeout(function () { el.focus({ preventScroll: true }); }, reduce ? 0 : 900);
  }

  /* ---------- nav and menu ---------- */
  var nav = $('#nav'), sheet = $('#sheet'), scrim = $('#scrim'), menuBtn = $('#menuBtn');
  function setSheet(open) {
    if (open === sheet.classList.contains('open')) return;
    sheet.classList.toggle('open', open); scrim.classList.toggle('on', open);
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) { nav.classList.remove('away'); nav.classList.add('solid'); S.soft(); if (lenis) lenis.stop(); var f = $('a', sheet); if (f) setTimeout(function () { f.focus(); }, 300); }
    else { if (lenis) lenis.start(); onScroll(lastY, true); }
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
  $$('#sheet a[data-wa]').forEach(function (a) { a.addEventListener('click', function () { setSheet(false); }); });
  var lastY = 0;
  function onScroll(y, force) {
    var down = y > lastY + 2, up = y < lastY - 2;
    nav.classList.toggle('solid', y > 40 || sheet.classList.contains('open'));
    if (y < 200 || up || Date.now() < navLock) nav.classList.remove('away');
    else if (down && !sheet.classList.contains('open')) nav.classList.add('away');
    if (!force) lastY = y;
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
    var t = e.target.closest('a, button'); if (!t || t.hasAttribute('data-snd') || t === menuBtn) return;
    S.tap();
  });
  if (finePointer) $$('.btn, .go, .track').forEach(function (b) { b.addEventListener('mouseenter', function () { S.hover(); }); });

  /* ---------- magnetic buttons ---------- */
  if (hasGsap && finePointer && !reduce) {
    $$('.btn, .hero .go').forEach(function (b) {
      var qx = gsap.quickTo(b, 'x', { duration: 0.6, ease: 'power3.out' }), qy = gsap.quickTo(b, 'y', { duration: 0.6, ease: 'power3.out' });
      b.addEventListener('mousemove', function (e) {
        var r = b.getBoundingClientRect();
        qx((e.clientX - r.left - r.width / 2) * 0.2); qy((e.clientY - r.top - r.height / 2) * 0.28);
      });
      b.addEventListener('mouseleave', function () { qx(0); qy(0); });
    });
  }

  /* ---------- hero entrance ---------- */
  function heroPrep() {
    if (!hasGsap || reduce) return;
    gsap.set('.hero .ttl span', { opacity: 0, yPercent: 30 });
    gsap.set('.hero .her img', { opacity: 0, y: 70, scale: 1.04, transformOrigin: '50% 100%' });
    gsap.set('.hero .tag, .hero .txt, .hero .go, .hero .hwa', { opacity: 0, y: 26 });
    gsap.set('.hero .chip', { opacity: 0, scale: 0.8, y: 20 });
    gsap.set('.hero .ball', { opacity: 0, scale: 0.5 });
    gsap.set('.hero .fg', { opacity: 0, x: -40 });
  }
  function heroIn() {
    doc.classList.add('booted');
    if (!hasGsap || reduce) return;
    var tl = gsap.timeline({ delay: 0.1 });
    tl.to('.hero .ttl span', { opacity: 1, yPercent: 0, duration: 1.5, ease: 'expo.out', stagger: 0.12 }, 0)
      .to('.hero .her img', { opacity: 1, y: 0, scale: 1, duration: 1.7, ease: 'expo.out' }, 0.15)
      .to('.hero .tag, .hero .txt, .hero .go, .hero .hwa', { opacity: 1, y: 0, duration: 1.2, ease: 'expo.out', stagger: 0.08 }, 0.55)
      .to('.hero .chip', { opacity: 1, scale: 1, y: 0, duration: 1.1, ease: 'back.out(1.7)' }, 0.75)
      .to('.hero .ball', { opacity: function (i, el) { return el.classList.contains('blur') ? 0.9 : 1; }, scale: 1, duration: 1, ease: 'back.out(1.8)', stagger: 0.07 }, 0.7)
      .to('.hero .fg', { opacity: 0.95, x: 0, duration: 1.4, ease: 'expo.out' }, 0.6)
      .add(idle, 1.8);
  }
  /* the little spheres keep breathing after they land */
  function idle() {
    $$('.hero .ball').forEach(function (b, i) {
      gsap.to(b, { y: i % 2 ? 10 : -12, duration: 2.6 + i * 0.35, ease: 'sine.inOut', yoyo: true, repeat: -1 });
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
    /* each section's content drifts in a little slower than the page */
    gsap.utils.toArray('main > section:not(.hero)').forEach(function (sec) {
      var inner = sec.querySelectorAll(':scope > .wrap');
      if (!inner.length) return;
      gsap.fromTo(inner, { y: 90 }, { y: 0, ease: 'none', scrollTrigger: { trigger: sec, start: 'top bottom', end: 'top 25%', scrub: 1.2 } });
    });

    /* the silk background drifts a touch slower than the page */
    gsap.fromTo('.bgfx .bg-img', { yPercent: 0 }, { yPercent: -6, ease: 'none', scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 1.5 } });
    /* hero: the name sinks, she stays, the spheres drift away */
    var hs = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true };
    gsap.to('.hero .ttl', { yPercent: 30, opacity: 0.25, ease: 'none', scrollTrigger: hs });
    gsap.to('.hero .her img', { yPercent: 6, ease: 'none', scrollTrigger: hs });
    gsap.to('.hero .scene', { scale: 1.08, transformOrigin: '50% 40%', ease: 'none', scrollTrigger: hs });
    gsap.to('.hero .chip', { yPercent: -60, ease: 'none', scrollTrigger: hs });
    gsap.to('.hero .fg', { yPercent: -50, ease: 'none', scrollTrigger: hs });

    /* story: the nails rise one after another, the shine slides, the chapters fill in */
    gsap.fromTo('.fingers .nail', { y: 160, opacity: 0 }, { y: 0, opacity: 1, ease: 'power2.out', stagger: 0.18, scrollTrigger: { trigger: '.fingers', start: 'top 92%', end: 'top 35%', scrub: 1 } });
    gsap.fromTo('.fingers .gloss', { xPercent: -120 }, { xPercent: 260, ease: 'none', scrollTrigger: { trigger: '.fingers', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('.fingers .sig', { xPercent: -40 }, { xPercent: -60, ease: 'none', scrollTrigger: { trigger: '.fingers', start: 'top bottom', end: 'bottom top', scrub: true } });
    var chap = $('.chap');
    if (chap) {
      var line = document.createElement('span'); line.className = 'line'; line.setAttribute('aria-hidden', 'true'); chap.appendChild(line);
      gsap.to(line, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: chap, start: 'top 75%', end: 'bottom 55%', scrub: 0.8 } });
      $$('.chap li').forEach(function (li) {
        gsap.fromTo($('.fill', li), { backgroundPosition: '0% 0' }, { backgroundPosition: '100% 0', ease: 'none', scrollTrigger: { trigger: li, start: 'top 82%', end: 'bottom 50%', scrub: 0.6 } });
        gsap.fromTo($('.dot', li), { scale: 0.4 }, { scale: 1, backgroundColor: '#6E6053', ease: 'back.out(2)', scrollTrigger: { trigger: li, start: 'top 78%', end: 'top 62%', scrub: 0.6 } });
        gsap.fromTo($('.ct', li), { opacity: 0, x: 30 }, { opacity: 1, x: 0, ease: 'power2.out', scrollTrigger: { trigger: li, start: 'top 92%', end: 'top 70%', scrub: 0.8 } });
      });
    }
    $$('.words .w').forEach(function (w) {
      ScrollTrigger.create({ trigger: w, start: 'top 72%', end: 'bottom top', toggleClass: 'on' });
      gsap.fromTo($('b', w), { yPercent: 40 }, { yPercent: 0, ease: 'power2.out', scrollTrigger: { trigger: w, start: 'top bottom', end: 'top 60%', scrub: 1 } });
    });

    /* treatments: the cards drift in from the side */
    gsap.fromTo('.rail .card', { x: -80, opacity: 0 }, { x: 0, opacity: 1, ease: 'power2.out', stagger: 0.08, scrollTrigger: { trigger: '.rail', start: 'top 95%', end: 'top 60%', scrub: 1 } });

    /* messages: the stage pins, each message arrives, the reaction bar opens, a heart lands and bursts */
    msgStage();

    /* learn: the arrows draw themselves */
    $$('.zig svg.lines path').forEach(function (p, i) {
      if (getComputedStyle(p.ownerSVGElement).display === 'none') return;
      var len = p.getTotalLength();
      gsap.fromTo(p, { strokeDasharray: len, strokeDashoffset: len }, { strokeDashoffset: 0, ease: 'none', scrollTrigger: { trigger: $$('.zcard')[i + 1] || p, start: 'top 95%', end: 'top 65%', scrub: 0.8 } });
    });

    /* who: medals turn in */
    gsap.utils.toArray('.medal .half').forEach(function (h) {
      gsap.fromTo(h, { rotate: -90 }, { rotate: 0, ease: 'none', scrollTrigger: { trigger: h, start: 'top 95%', end: 'top 55%', scrub: 1 } });
    });

    /* the gallery strip loops by itself in CSS; the ticker runs with the scroll */
    gsap.fromTo('.ticker .tk', { xPercent: 0 }, { xPercent: -18, ease: 'none', scrollTrigger: { trigger: '.ticker', start: 'top bottom', end: 'bottom top', scrub: 0.6 } });

    /* final: the avatar settles */
    gsap.fromTo('.final .mini', { scale: 0.6, rotate: -14 }, { scale: 1, rotate: 0, ease: 'back.out(1.6)', scrollTrigger: { trigger: '.final .box', start: 'top 95%', end: 'top 60%', scrub: 1 } });
  }

  /* ---------- messages stage ---------- */
  function msgStage() {
    var sec = $('.msgs'); if (!sec) return;
    var msgs = $$('.msg', sec), bars = $$('.sbars b', sec), count = $('.mcount b', sec), N = msgs.length;
    sec.classList.add('live');
    var tl = gsap.timeline({ scrollTrigger: { trigger: '.stage', start: 'center center', end: '+=' + (N * 90) + '%', pin: true, scrub: 0.7,
      onUpdate: function (s) { if (count) count.textContent = Math.min(N, Math.floor(s.progress * N * 0.999) + 1); } } });
    msgs.forEach(function (m, i) {
      var t = i * 4, react = $('.react', m), hit = $('.hit', m), stamp = $('.stamp', m), hearts = $$('.burst i', m);
      gsap.set(m, { opacity: 0, y: 90, scale: 0.92 });
      gsap.set(react, { opacity: 0, scale: 0.3, y: 16 });
      gsap.set(stamp, { scale: 0 });
      tl.to(m, { opacity: 1, y: 0, scale: 1, duration: 1, ease: 'power3.out' }, t)
        .to(react, { opacity: 1, scale: 1, y: 0, duration: 0.6, ease: 'back.out(2.2)' }, t + 0.8)
        .to(hit, { scale: 1.7, '--ring': 1, duration: 0.3, ease: 'power2.out' }, t + 1.5)
        .to(hit, { scale: 1, duration: 0.3 }, t + 1.85)
        .to(react, { opacity: 0, scale: 0.7, y: 14, duration: 0.4 }, t + 2.05)
        .to(stamp, { scale: 1, duration: 0.45, ease: 'back.out(3.5)' }, t + 2.1)
        .to(bars[i], { scaleX: 1, duration: 3.6, ease: 'none' }, t);
      hearts.forEach(function (h, k) {
        var a = (-150 + k * 22) * Math.PI / 180, r = 70 + (k % 3) * 26;
        tl.fromTo(h, { opacity: 1, x: 0, y: 0, scale: 0.4 }, { opacity: 0, x: Math.cos(a) * r, y: Math.sin(a) * r, scale: 1.3, duration: 1, ease: 'power2.out', immediateRender: false }, t + 2.15);
      });
      if (i < N - 1) tl.to(m, { opacity: 0, y: -100, scale: 0.94, filter: 'blur(6px)', duration: 0.8, ease: 'power2.in' }, t + 3.3);
    });
  }

  /* ---------- treatments rail arrows ---------- */
  var rail = $('#rail');
  if (rail) {
    var arrs = $$('.arr');
    var step = function () { var c = $('.card', rail); return c ? c.getBoundingClientRect().width + 16 : 300; };
    arrs.forEach(function (b) { b.addEventListener('click', function () { rail.scrollBy({ left: +b.dataset.dir * step(), behavior: reduce ? 'auto' : 'smooth' }); }); });
    rail.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); rail.scrollBy({ left: (e.key === 'ArrowLeft' ? -1 : 1) * step(), behavior: reduce ? 'auto' : 'smooth' }); }
    });
    var syncArr = function () {
      var max = rail.scrollWidth - rail.clientWidth, x = Math.abs(rail.scrollLeft);
      if (arrs[0]) arrs[0].disabled = x < 4;
      if (arrs[1]) arrs[1].disabled = x > max - 4;
    };
    rail.addEventListener('scroll', syncArr, { passive: true }); window.addEventListener('resize', syncArr); syncArr();
  }

  /* ---------- floating WhatsApp appears after the opening ---------- */
  var fab = $('.fab'), heroEl = $('.hero');
  function syncFab(y) { if (fab && heroEl) fab.classList.toggle('show', y > heroEl.offsetHeight * 0.75); }
  if (lenis) lenis.on('scroll', function (l) { syncFab(l.scroll); });
  else window.addEventListener('scroll', function () { syncFab(window.scrollY); }, { passive: true });

  /* ---------- language ---------- */
  var EN = window.HS_EN || { text: {}, attr: {} }, lang = 'he';
  var WA_HE = 'https://wa.me/972502257666?text=' + encodeURIComponent('היי לירז, אשמח לתאם תור');
  var WA_EN = 'https://wa.me/972502257666?text=' + encodeURIComponent('Hi Liraz, I would like to book an appointment');
  function setLang(l, quiet) {
    lang = l;
    /* headings whose word order differs in English are swapped whole */
    $$('[data-en]').forEach(function (el) {
      if (el.__heHtml == null) el.__heHtml = el.innerHTML;
      el.innerHTML = l === 'en' ? el.getAttribute('data-en') : el.__heHtml;
    });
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
    $$('a[data-wa]').forEach(function (a) { a.href = l === 'en' ? WA_EN : WA_HE; });
    doc.lang = l;
    if (!setLang.he) setLang.he = document.title;
    document.title = l === 'en' ? EN.title : setLang.he;
    var lb = $('#lang');
    if (lb) { lb.textContent = l === 'en' ? 'עב' : 'EN'; lb.setAttribute('lang', l === 'en' ? 'he' : 'en'); }
    try { localStorage.setItem('lb-lang', l); } catch (e) {}
    if (!quiet && hasGsap) ScrollTrigger.refresh();
  }
  var langBtn = $('#lang');
  if (langBtn) langBtn.addEventListener('click', function () {
    var next = lang === 'en' ? 'he' : 'en';
    if (hasGsap && !reduce) {
      gsap.to('main', { opacity: 0, duration: 0.25, ease: 'power1.in', onComplete: function () {
        setLang(next); gsap.to('main', { opacity: 1, duration: 0.5, ease: 'power2.out' });
      } });
    } else setLang(next);
  });

  /* ---------- boot ---------- */
  function boot() {
    var saved = 'he'; try { saved = localStorage.getItem('lb-lang') || 'he'; } catch (e) {}
    if (saved === 'en') setLang('en', true);
    heroPrep();
    doc.classList.add('booted');
    scrollMotion();
    heroIn();
    var rt, lastW = window.innerWidth;
    if (hasGsap) ScrollTrigger.config({ ignoreMobileResize: true });
    window.addEventListener('resize', function () {
      if (window.innerWidth === lastW) return;
      lastW = window.innerWidth;
      clearTimeout(rt);
      rt = setTimeout(function () { if (hasGsap) ScrollTrigger.refresh(); }, 160);
    });
  }
  var fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  Promise.race([fontsReady, new Promise(function (r) { setTimeout(r, 1500); })]).then(boot);
})();
