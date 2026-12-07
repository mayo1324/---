/* Jennifer Levi: smooth scroll, scrubbed motion, nav, sounds and the language switch. */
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
  function scrollToEl(el) {
    if (!el) return;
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
    if (y < 200 || up) nav.classList.remove('away');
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
  if (finePointer) $$('.btn, .go, .mlist li').forEach(function (b) { b.addEventListener('mouseenter', function () { S.hover(); }); });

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
    gsap.set('.hero .tag, .hero .txt, .hero .go', { opacity: 0, y: 26 });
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
      .to('.hero .tag, .hero .txt, .hero .go', { opacity: 1, y: 0, duration: 1.2, ease: 'expo.out', stagger: 0.08 }, 0.55)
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

    /* vision portrait: photos fan out as it passes */
    gsap.fromTo('.portrait .stack img', { y: 40 }, { y: -30, ease: 'none', stagger: 0.05, scrollTrigger: { trigger: '.portrait', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('.portrait .rot svg', { rotate: 0 }, { rotate: 200, ease: 'none', scrollTrigger: { trigger: '.portrait', start: 'top bottom', end: 'bottom top', scrub: true } });

    /* reviews: the phone straightens a little, the bubbles float */
    gsap.fromTo('.phone', { rotate: -12, y: 40 }, { rotate: -5, y: -20, ease: 'none', scrollTrigger: { trigger: '.reviews', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('.fb1', { y: 50 }, { y: -40, ease: 'none', scrollTrigger: { trigger: '.reviews', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.fromTo('.fb2', { y: -20 }, { y: 50, ease: 'none', scrollTrigger: { trigger: '.reviews', start: 'top bottom', end: 'bottom top', scrub: true } });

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

  /* ---------- language ---------- */
  var EN = window.HS_EN || { text: {}, attr: {} }, lang = 'he';
  var WA_HE = 'https://wa.me/972555646161?text=' + encodeURIComponent('היי ג׳ניפר, אשמח לקבוע תור');
  var WA_EN = 'https://wa.me/972555646161?text=' + encodeURIComponent('Hi Jennifer, I would like to book an appointment');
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
    try { localStorage.setItem('hs-lang', l); } catch (e) {}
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

  /* ---------- treatments slider: swipe, or the arrows on a computer ---------- */
  var ts = $('#tscroll');
  if (ts) {
    var step = function () { var c = $('.tcard', ts); return c ? c.getBoundingClientRect().width + 14 : 280; };
    /* right to left: the next card sits to the left */
    $('.tnext').addEventListener('click', function () { ts.scrollBy({ left: -step(), behavior: reduce ? 'auto' : 'smooth' }); });
    $('.tprev').addEventListener('click', function () { ts.scrollBy({ left: step(), behavior: reduce ? 'auto' : 'smooth' }); });
  }


  /* ---------- client messages: snap carousel with dots ---------- */
  var qt = $('#qtrack');
  if (qt) {
    var qcards = [].slice.call(qt.querySelectorAll('.qc'));
    var qdots = [].slice.call(document.querySelectorAll('.qdots i'));
    var qgo = function (i) {
      i = Math.max(0, Math.min(qcards.length - 1, i));
      var c = qcards[i];
      qt.scrollTo({ left: c.offsetLeft - (qt.clientWidth - c.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
    };
    var qcur = function () {
      var mid = qt.getBoundingClientRect().left + qt.clientWidth / 2, best = 0, bd = 1e9;
      qcards.forEach(function (c, i) { var r = c.getBoundingClientRect(); var d = Math.abs(r.left + r.width / 2 - mid); if (d < bd) { bd = d; best = i; } });
      return best;
    };
    var qraf = 0;
    qt.addEventListener('scroll', function () {
      cancelAnimationFrame(qraf);
      qraf = requestAnimationFrame(function () { var k = qcur(); qdots.forEach(function (d, i) { d.classList.toggle('on', i === k); }); });
    }, { passive: true });
    $('.qnext').addEventListener('click', function () { qgo(qcur() + 1); });
    $('.qprev').addEventListener('click', function () { qgo(qcur() - 1); });
  }


  /* ---------- phone: the floating booking button waits until the hero scrolls away ---------- */
  var heroEl = $('#top');
  if (heroEl) {
    var pastHero = function () { document.documentElement.classList.toggle('past-hero', window.scrollY > heroEl.offsetHeight * 0.45); };
    window.addEventListener('scroll', pastHero, { passive: true }); pastHero();
  }

  /* ---------- boot ---------- */
  function boot() {
    var saved = 'he'; try { saved = localStorage.getItem('hs-lang') || 'he'; } catch (e) {}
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
