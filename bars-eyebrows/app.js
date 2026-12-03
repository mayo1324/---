/* Page behaviour: smooth scroll, scroll-linked motion, hero look picker,
   marquees, centred gallery, tilt cards, magnetic buttons, cursor, FAQ, sounds. */
(function () {
  var root = document.documentElement;
  var S = window.BarSound;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia && matchMedia('(pointer: fine)').matches;
  var G = window.gsap, ST = window.ScrollTrigger;
  var hasG = !!(G && ST);
  if (hasG) G.registerPlugin(ST);
  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }

  /* ---------- smooth scroll ---------- */
  var lenis = null;
  if (!reduce && window.Lenis) {
    try {
      lenis = new Lenis({
        duration: 1.25,
        easing: function (t) { return Math.min(1, 1.001 - Math.pow(2, -10 * t)); },
        smoothWheel: true, wheelMultiplier: 0.95, touchMultiplier: 1.4
      });
      if (hasG) {
        lenis.on('scroll', ST.update);
        G.ticker.add(function (t) { lenis.raf(t * 1000); });
        G.ticker.lagSmoothing(0);
      } else {
        (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(0);
      }
      if (root.classList.contains('is-intro')) lenis.stop();
    } catch (e) { lenis = null; }
  }
  function introLeft() {
    if (lenis) lenis.start();
    if (hasG) setTimeout(function () { ST.refresh(); }, 60);
  }
  window.addEventListener('intro:leave', introLeft);
  window.addEventListener('intro:done', introLeft);
  if (!root.classList.contains('is-intro')) introLeft();
  window.addEventListener('load', function () { if (hasG) ST.refresh(); });

  function scrollToEl(el, offset) {
    if (lenis) lenis.scrollTo(el, { offset: offset, duration: 1.6 });
    else {
      var y = el.getBoundingClientRect().top + window.scrollY + offset;
      window.scrollTo({ top: y, behavior: reduce ? 'auto' : 'smooth' });
    }
  }

  /* ---------- sound wiring ---------- */
  var soundBtn = $('#sound-btn');
  if (S && soundBtn) {
    soundBtn.setAttribute('aria-pressed', S.isOn() ? 'true' : 'false');
    soundBtn.addEventListener('click', function () {
      var v = !S.isOn(); S.set(v);
      soundBtn.setAttribute('aria-pressed', v ? 'true' : 'false');
    });
    document.addEventListener('pointerdown', function () { S.unlock(); }, { capture: true, once: true });
    document.addEventListener('click', function (e) {
      var t = e.target.closest && e.target.closest('a,button');
      if (!t || t.id === 'sound-btn' || t.closest('#intro')) return;
      if (t.closest('.qa')) return; // FAQ plays its own sound
      S.tap();
    }, true);
    var lastHover = null;
    document.addEventListener('pointerover', function (e) {
      if (!fine) return;
      var t = e.target.closest && e.target.closest('.btn,.round,.icon-btn,.picker button,.pill-nav a,.qa button');
      if (t && t !== lastHover) { lastHover = t; S.hover(); }
      if (!t) lastHover = null;
    });
  } else if (soundBtn) { soundBtn.hidden = true; }

  /* ---------- in-page links ---------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="#"]');
    if (!a) return;
    var id = a.getAttribute('href');
    if (!id || id.length < 2) return;
    var el = document.getElementById(id.slice(1));
    if (!el) return;
    e.preventDefault();
    closeMenu();
    scrollToEl(el, id === '#home' ? 0 : -90);
  });

  /* ---------- scroll progress ---------- */
  var bar = $('#progress');
  function onScroll() {
    var max = document.documentElement.scrollHeight - innerHeight;
    if (bar) bar.style.transform = 'scaleX(' + (max > 0 ? Math.min(1, window.scrollY / max) : 0) + ')';
  }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- pill nav with sliding highlight ---------- */
  var nav = $('#pill-nav'), blob = nav && $('.blob', nav), links = nav ? $$('a', nav) : [];
  var current = links[0];
  function moveBlob(a) {
    if (!blob || !a) return;
    blob.style.left = a.offsetLeft + 'px';
    blob.style.width = a.offsetWidth + 'px';
    links.forEach(function (l) { l.classList.toggle('is-on', l === a); });
  }
  if (nav) {
    links.forEach(function (a) {
      a.addEventListener('pointerenter', function () { moveBlob(a); });
    });
    nav.addEventListener('pointerleave', function () { moveBlob(current); });
    var ids = links.map(function (a) { return a.getAttribute('href').slice(1); });
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (ents) {
        ents.forEach(function (en) {
          if (en.isIntersecting) {
            var i = ids.indexOf(en.target.id);
            if (i > -1) { current = links[i]; moveBlob(current); }
          }
        });
      }, { rootMargin: '-45% 0px -50% 0px' });
      ids.forEach(function (id) { var s = document.getElementById(id); if (s) io.observe(s); });
    }
    requestAnimationFrame(function () { moveBlob(current); });
    window.addEventListener('resize', function () { moveBlob(current); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { moveBlob(current); });
  }

  /* ---------- mobile menu ---------- */
  var menu = $('#menu'), menuBtn = $('#menu-btn');
  function closeMenu() {
    if (!menu || !menu.classList.contains('is-open')) return;
    menu.classList.remove('is-open');
    menuBtn.setAttribute('aria-expanded', 'false');
    if (lenis) lenis.start();
  }
  if (menuBtn) menuBtn.addEventListener('click', function () {
    var open = !menu.classList.contains('is-open');
    if (!open) return closeMenu();
    menu.classList.add('is-open');
    menuBtn.setAttribute('aria-expanded', 'true');
    if (lenis) lenis.stop();
    var f = $('a', menu); if (f) setTimeout(function () { f.focus(); }, 300);
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
  window.addEventListener('resize', function () { if (innerWidth > 980) closeMenu(); });

  /* ---------- hero look picker ---------- */
  var looks = [
    { src: 'images/brow-sculpt.jpg', alt: 'גבה אחרי הרמת גבות, שערות מסודרות כלפי מעלה', v: 'LAMINATION', en: 'BROW LAMINATION', he: 'גבה מלאה ומסודרת ל־6–8 שבועות' },
    { src: 'images/lash-curl.jpg', alt: 'ריסים מורמים ומסולסלים מהשורש', v: 'LASH LIFT', en: 'LASH LIFT', he: 'ריסים מורמים, בלי מסקרה ובלי תוספות' },
    { src: 'images/brow-lash.jpg', alt: 'גבה מורמת וריסים מסולסלים', v: 'FULL FRAME', en: 'BROW + LASH', he: 'גבות וריסים בתור אחד' }
  ];
  var photo = $('.hero-photo'), vert = $('#vert-word'), capEn = $('#cap-en'), capHe = $('#cap-he');
  var lookBtns = $$('.picker button'), lookIdx = 0;
  function setLook(i) {
    if (i === lookIdx || !photo) return;
    lookIdx = i;
    var L = looks[i];
    var old = $('img', photo);
    var img = new Image();
    img.src = L.src; img.alt = L.alt; img.className = 'is-out';
    photo.appendChild(img);
    requestAnimationFrame(function () { requestAnimationFrame(function () {
      img.classList.remove('is-out');
      if (old) old.classList.add('is-out');
      setTimeout(function () { if (old && old.parentNode) old.parentNode.removeChild(old); }, 1400);
    }); });
    lookBtns.forEach(function (b, k) { b.setAttribute('aria-pressed', k === i ? 'true' : 'false'); });
    if (capEn) capEn.textContent = L.en;
    if (capHe) capHe.textContent = L.he;
    if (vert) {
      if (G && !reduce) {
        G.to(vert, { yPercent: -60, opacity: 0, duration: 0.35, ease: 'power2.in', onComplete: function () {
          vert.textContent = L.v;
          G.fromTo(vert, { yPercent: 60, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.6, ease: 'power3.out' });
        } });
      } else vert.textContent = L.v;
    }
  }
  lookBtns.forEach(function (b) { b.addEventListener('click', function () { setLook(+b.dataset.look); }); });
  // preload
  looks.forEach(function (L) { var i = new Image(); i.src = L.src; });

  /* ---------- marquee bands (speed up with scroll velocity) ---------- */
  var star = '<svg class="star" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1.5 14 10l8.5 2-8.5 2-2 8.5-2-8.5L1.5 12 10 10Z"/></svg>';
  var words = ['<span>BAR EYEBROWS' + star + '</span>', '<span class="he">עיצוב ושיקום גבות' + star + '</span>', '<span>BROW LAMINATION' + star + '</span>', '<span class="he">הרמת ריסים' + star + '</span>', '<span>LASH LIFT' + star + '</span>'];
  var tracks = $$('[data-marquee]').map(function (tr, k) {
    var chunk = (k % 2 ? words.slice().reverse() : words).join('');
    tr.innerHTML = chunk;
    var guard = 0;
    while (tr.scrollWidth < innerWidth * 1.4 && guard++ < 12) tr.innerHTML += chunk;
    tr.innerHTML += tr.innerHTML;
    return { el: tr, x: 0, dir: parseFloat(tr.dataset.marquee) || 1, half: tr.scrollWidth / 2 };
  });
  var lastY = window.scrollY, vel = 0;
  function marquee() {
    var y = window.scrollY, d = y - lastY; lastY = y;
    vel += (Math.abs(d) - vel) * 0.1;
    tracks.forEach(function (t) {
      if (!t.half) t.half = t.el.scrollWidth / 2;
      t.x -= t.dir * (0.6 + Math.min(vel, 60) * 0.12);
      if (t.x <= -t.half) t.x += t.half;
      if (t.x > 0) t.x -= t.half;
      t.el.style.transform = 'translate3d(' + t.x + 'px,0,0)';
    });
    requestAnimationFrame(marquee);
  }
  if (!reduce && tracks.length) requestAnimationFrame(marquee);
  window.addEventListener('resize', function () { tracks.forEach(function (t) { t.half = t.el.scrollWidth / 2; }); });

  /* ---------- centred gallery ---------- */
  var car = $('#carousel');
  if (car) {
    car.setAttribute('dir', 'ltr');
    var slides = $$('.slide', car), dotsEl = $('#dots'), active = -1;
    slides.forEach(function () { var i = document.createElement('i'); dotsEl.appendChild(i); });
    var dots = $$('i', dotsEl);
    function centerOf(i) { var s = slides[i]; return s.offsetLeft + s.offsetWidth / 2 - car.clientWidth / 2; }
    function update() {
      var mid = car.scrollLeft + car.clientWidth / 2, best = 0, bd = 1e9;
      slides.forEach(function (s, i) { var c = s.offsetLeft + s.offsetWidth / 2, dd = Math.abs(c - mid); if (dd < bd) { bd = dd; best = i; } });
      if (best !== active) {
        if (active > -1 && S) S.hover();
        active = best;
        slides.forEach(function (s, i) { s.classList.toggle('is-active', i === best); });
        dots.forEach(function (d, i) { d.classList.toggle('on', i === best); });
      }
    }
    var ticking = false;
    car.addEventListener('scroll', function () { if (!ticking) { ticking = true; requestAnimationFrame(function () { ticking = false; update(); }); } }, { passive: true });
    function go(step) {
      var i = Math.max(0, Math.min(slides.length - 1, active + step));
      car.scrollTo({ left: centerOf(i), behavior: reduce ? 'auto' : 'smooth' });
    }
    // buttons sit in an RTL row: the right-hand one moves right, the left-hand one moves left
    $('#car-prev').addEventListener('click', function () { go(1); });
    $('#car-next').addEventListener('click', function () { go(-1); });
    car.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    });
    slides.forEach(function (s, i) { s.addEventListener('click', function () { if (i !== active) car.scrollTo({ left: centerOf(i), behavior: reduce ? 'auto' : 'smooth' }); }); });
    function initCar() { car.scrollLeft = centerOf(Math.floor(slides.length / 2) - 1); update(); }
    initCar();
    window.addEventListener('load', initCar);
    window.addEventListener('resize', update);
    // let vertical wheel pass through to the page instead of the carousel
    car.setAttribute('data-lenis-prevent-touch', '');
  }

  /* ---------- tilt cards ---------- */
  if (fine && !reduce) {
    $$('[data-tilt]').forEach(function (c) {
      c.addEventListener('pointermove', function (e) {
        var r = c.getBoundingClientRect();
        var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        c.style.setProperty('--ry', (x * 7).toFixed(2) + 'deg');
        c.style.setProperty('--rx', (-y * 6).toFixed(2) + 'deg');
      });
      c.addEventListener('pointerleave', function () { c.style.setProperty('--ry', '0deg'); c.style.setProperty('--rx', '0deg'); });
    });
  }

  /* ---------- magnetic buttons ---------- */
  if (fine && !reduce && G) {
    $$('[data-magnetic]').forEach(function (b) {
      var qx = G.quickTo(b, 'x', { duration: 0.6, ease: 'power3' }), qy = G.quickTo(b, 'y', { duration: 0.6, ease: 'power3' });
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        qx((e.clientX - r.left - r.width / 2) * 0.22);
        qy((e.clientY - r.top - r.height / 2) * 0.35);
      });
      b.addEventListener('pointerleave', function () { qx(0); qy(0); });
    });
  }

  /* ---------- cursor ring ---------- */
  var cur = $('#cursor');
  if (cur && fine && !reduce) {
    var mx = 0, my = 0, cx = 0, cy = 0, shown = false;
    window.addEventListener('pointermove', function (e) {
      mx = e.clientX; my = e.clientY;
      if (!shown) { shown = true; cx = mx; cy = my; cur.classList.add('on'); }
      var t = e.target.closest && e.target.closest('a,button,[data-tilt],.slide');
      cur.classList.toggle('big', !!t);
    });
    document.addEventListener('pointerleave', function () { cur.classList.remove('on'); shown = false; });
    (function loop() {
      cx += (mx - cx) * 0.18; cy += (my - cy) * 0.18;
      cur.style.transform = 'translate3d(' + cx + 'px,' + cy + 'px,0)';
      requestAnimationFrame(loop);
    })();
  }

  /* ---------- FAQ ---------- */
  $$('.qa button').forEach(function (b) {
    b.addEventListener('click', function () {
      var qa = b.closest('.qa'), open = !qa.classList.contains('open');
      $$('.qa.open').forEach(function (o) { if (o !== qa) { o.classList.remove('open'); $('button', o).setAttribute('aria-expanded', 'false'); } });
      qa.classList.toggle('open', open);
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
      if (S) open ? S.soft() : S.tap();
      if (hasG) setTimeout(function () { ST.refresh(); }, 650);
    });
  });

  /* ---------- copy phone ---------- */
  var cp = $('#copy-phone');
  if (cp) cp.addEventListener('click', function () {
    var num = $('#phone-num').textContent.trim();
    function done(ok) {
      cp.textContent = ok ? 'הועתק' : 'סמנו והעתיקו';
      setTimeout(function () { cp.textContent = 'העתקה'; }, 1800);
    }
    function selectIt() {
      var r = document.createRange(); r.selectNodeContents($('#phone-num'));
      var s = getSelection(); s.removeAllRanges(); s.addRange(r); done(false);
    }
    try { navigator.clipboard.writeText(num).then(function () { done(true); }, selectIt); }
    catch (e) { selectIt(); }
  });

  /* ---------- lash timeline auto-highlight ---------- */
  var tli = $$('.timeline li'), ti = 0;
  if (tli.length && !reduce) setInterval(function () {
    tli[ti].classList.remove('on'); ti = (ti + 1) % tli.length; tli[ti].classList.add('on');
  }, 2400);

  /* ---------- scroll-linked motion ---------- */
  if (hasG && !reduce) {
    $$('[data-speed]').forEach(function (el) {
      var sp = parseFloat(el.dataset.speed) || 0;
      G.fromTo(el, { yPercent: -sp }, { yPercent: sp, ease: 'none', scrollTrigger: { trigger: el.closest('section') || el, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    $$('[data-zoom]').forEach(function (img) {
      G.fromTo(img, { scale: 1.22 }, { scale: 1.02, ease: 'none', scrollTrigger: { trigger: img.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
    $$('[data-drift]').forEach(function (el) {
      var d = parseFloat(el.dataset.drift) || 1;
      G.fromTo(el, { xPercent: d * 8 }, { xPercent: d * -14, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
    });
    var stepsEl = $('#steps');
    if (stepsEl) ST.create({ trigger: stepsEl, start: 'top 70%', end: 'bottom 55%', scrub: true, onUpdate: function (s) { stepsEl.style.setProperty('--fill', s.progress.toFixed(3)); } });
    $$('.head').forEach(function (h) {
      G.from(h.children, { y: 46, duration: 1.1, ease: 'power3.out', stagger: 0.09, scrollTrigger: { trigger: h, start: 'top 88%' } });
    });
    G.from('.bento > .card', { y: 70, duration: 1.2, ease: 'power3.out', stagger: 0.08, clearProps: 'transform', scrollTrigger: { trigger: '.bento', start: 'top 85%' } });
    G.from('.step', { x: -40, duration: 1, ease: 'power3.out', stagger: 0.1, clearProps: 'transform', scrollTrigger: { trigger: '#steps', start: 'top 80%' } });
    G.from('.why-grid > div', { y: 40, duration: 1, ease: 'power3.out', stagger: 0.1, scrollTrigger: { trigger: '.why-grid', start: 'top 85%' } });
    G.from('.hour', { x: 50, duration: 1, ease: 'power3.out', stagger: 0.08, scrollTrigger: { trigger: '.hours', start: 'top 85%' } });
    G.fromTo('.st-orb', { rotate: -12, scale: 0.85 }, { rotate: 6, scale: 1.05, ease: 'none', scrollTrigger: { trigger: '.statement', start: 'top bottom', end: 'bottom top', scrub: true } });
    G.fromTo('.giant', { yPercent: 45 }, { yPercent: 12, ease: 'none', scrollTrigger: { trigger: 'footer', start: 'top bottom', end: 'bottom bottom', scrub: true } });
    G.fromTo('.orbit .core', { rotate: -8 }, { rotate: 8, ease: 'none', scrollTrigger: { trigger: '.orbit-panel', start: 'top bottom', end: 'bottom top', scrub: true } });
  }
})();
