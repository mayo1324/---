(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined';
  const root = document.documentElement;
  const nav = document.getElementById('nav');
  const burger = document.querySelector('.burger');
  const sheet = document.getElementById('sheet');

  // mobile menu
  const setSheet = open => {
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'סגירת תפריט' : 'פתיחת תפריט');
    sheet.hidden = !open;
    onScroll();
  };
  burger.addEventListener('click', () => setSheet(burger.getAttribute('aria-expanded') !== 'true'));
  sheet.addEventListener('click', e => { if (e.target.closest('a')) setSheet(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') setSheet(false); });
  const onScroll = () => nav.classList.toggle('solid', (scrollY > innerHeight * 1.2) || !sheet.hidden);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // club form (demo: nothing is sent anywhere)
  const form = document.querySelector('.join');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const v = form.querySelector('input').value.trim();
    form.querySelector('.msg').textContent = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
      ? 'זה אתר לדוגמה, אז שום דבר לא נשלח. באתר אמיתי, כאן תגיע ההרשמה.' : 'צריך כתובת מייל מלאה.';
  });

  // film grain: one noise tile drawn once
  const grain = document.querySelector('.grain');
  {
    const c = document.createElement('canvas'); c.width = c.height = 180;
    const x = c.getContext('2d'), d = x.createImageData(180, 180);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255 | 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = Math.random() * 26 | 0; }
    x.putImageData(d, 0, 0);
    grain.style.backgroundImage = `url(${c.toDataURL()})`;
  }

  if (reduce || !hasGsap) return;

  root.classList.add('js');
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  if (typeof Lenis !== 'undefined') {
    const lenis = new Lenis({ lerp: 0.08, wheelMultiplier: 0.95, touchMultiplier: 1.3 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
      const el = document.querySelector(a.getAttribute('href'));
      if (el) { e.preventDefault(); lenis.scrollTo(el, { offset: a.getAttribute('href') === '#top' ? 0 : -10 }); }
    }));
  }

  const css = getComputedStyle(root);
  const BG = css.getPropertyValue('--bg').trim(), INK = css.getPropertyValue('--ink').trim();
  const mobile = () => innerWidth < 861;
  const splitLines = el => {
    el.innerHTML = el.innerHTML.split(/<br\s*\/?>/i).map(l => `<span class="ln"><span>${l.trim()}</span></span>`).join('');
    return el.querySelectorAll('.ln>span');
  };
  const splitWords = el => {
    el.innerHTML = el.textContent.trim().split(/\s+/).map(w => `<span class="w">${w}</span>`).join(' ');
    return el.querySelectorAll('.w');
  };

  /* ---------- HERO: letters rise, cup frame lands; then scroll opens the frame to full screen ---------- */
  const hero = document.querySelector('.hero');
  const side = hero.querySelector('.hero-side');
  const h1Lines = splitLines(hero.querySelector('.hero-h1'));
  // geometry: where the cup sits in the cover-fitted photo, and how to shrink it into the frame
  const IW = 1122, IH = 1402, CUP = [0.255, 0.475, 0.883, 0.835];
  let G = null;
  ScrollTrigger.addEventListener('refreshInit', () => { G = null; });
  const geo = () => {
    if (G) return G;
    const W = innerWidth, H = innerHeight, k = Math.max(W / IW, H / IH), dw = IW * k, dh = IH * k;
    const ox = (W - dw) * 0.5, oy = (H - dh) * 0.62;
    const x0 = ox + CUP[0] * dw, y0 = oy + CUP[1] * dh, x1 = ox + CUP[2] * dw, y1 = oy + CUP[3] * dh;
    const cw = x1 - x0, ch = y1 - y0, ccx = (x0 + x1) / 2, ccy = (y0 + y1) / 2, mob = W < 861;
    const T = mob ? W * 0.74 : Math.min(W * 0.3, H * 0.42 * cw / ch), s = T / cw, th = ch * s;
    const tx = W / 2, ty = H * (mob ? 0.5 : 0.53);
    const fw = T * (mob ? 0.86 : 0.96), top = ty - th * 0.1, bottom = Math.min(H * 0.92, ty + th / 2 + H * (mob ? 0.12 : 0.26));
    G = { box: [ox, oy, dw, dh], o: `${ccx - ox}px ${ccy - oy}px`, x: tx - ccx, y: ty - ccy, s,
      ins: [top / H, (W - tx - fw / 2) / W, (H - bottom) / H, (tx - fw / 2) / W].map(v => v * 100), r: mob ? 18 : 22 };
    return G;
  };
  const layers = '.hero-media img, .hero-pop img';

  gsap.timeline({ delay: 0.15 })
    .from('.wordmark span', { yPercent: 105, duration: 1.7, ease: 'expo.out', stagger: 0.08 })
    .from('.hero-media', { y: 140, opacity: 0, duration: 1.7, ease: 'expo.out' }, 0.2)
    .from('.hero-pop', { y: 260, opacity: 0, duration: 2, ease: 'expo.out' }, 0.45)
    .from(h1Lines, { yPercent: 110, duration: 1.4, ease: 'expo.out', stagger: 0.1 }, 0.55)
    .from('.hero-kick, .cue', { opacity: 0, y: 14, duration: 1.1, ease: 'power3.out' }, 0.9);

  // the frame is drawn by hand: GSAP mangles multi value clip-path strings
  const media = document.querySelector('.hero-media'), frame = { p: 0 };
  const drawFrame = () => {
    const g = geo(), q = 1 - frame.p, v = g.ins.map(n => (n * q).toFixed(3) + '%').join(' ');
    media.style.clipPath = `inset(${v} round ${(g.r * q).toFixed(2)}px)`;
  };
  // both layers get the full cover size (not object-fit), so the photo still exists below the screen edge once it shrinks
  const sizeLayers = () => {
    const [l, t, w, h] = geo().box;
    document.querySelectorAll(layers).forEach(im => Object.assign(im.style, { left: l + 'px', top: t + 'px', width: w + 'px', height: h + 'px' }));
  };
  sizeLayers(); drawFrame();
  ScrollTrigger.addEventListener('refresh', () => { sizeLayers(); drawFrame(); });
  const spread = [-0.62, -0.34, 0.34, 0.62];
  gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: '+=150%', pin: true, scrub: 1, invalidateOnRefresh: true } })
    .fromTo(frame, { p: 0 }, { p: 1, ease: 'power2.inOut', duration: 1, onUpdate: drawFrame }, 0)
    .fromTo(layers, { x: () => geo().x, y: () => geo().y, scale: () => geo().s, transformOrigin: () => geo().o },
      { x: 0, y: 0, scale: 1, transformOrigin: () => geo().o, ease: 'power2.inOut', duration: 1 }, 0)
    .to('.hero-pop', { opacity: 0, duration: 0.12, ease: 'none' }, 0.62)
    .to('.wordmark span', { x: i => spread[i] * innerWidth, opacity: 0, ease: 'power2.in', duration: 0.75 }, 0)
    .to('.cue', { opacity: 0, duration: 0.2 }, 0)
    .to('.hero-kick', { opacity: 0, y: -20, duration: 0.3 }, 0.1)
    .fromTo('.hero-h1', { color: BG }, { color: INK, duration: 0.15, ease: 'none' }, 0.3)
    .to('.hero-veil', { opacity: 1, duration: 0.45, ease: 'none' }, 0.55)
    .to('.hero-h1', { y: () => mobile() ? -(side.offsetHeight + 30) : 0, duration: 0.5, ease: 'power2.inOut' }, 0.55)
    .fromTo(side, { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.45, ease: 'power2.out' }, 0.65)
    .to({}, { duration: 0.2 });

  /* ---------- shared reveals ---------- */
  gsap.utils.toArray('[data-lines]').forEach(el => {
    gsap.from(splitLines(el), { yPercent: 110, duration: 1.3, ease: 'expo.out', stagger: 0.11, scrollTrigger: { trigger: el, start: 'top 86%' } });
  });
  gsap.utils.toArray('[data-in]').forEach(el => {
    gsap.to(el, { opacity: 1, y: 0, ease: 'none', scrollTrigger: { trigger: el, start: 'top 96%', end: 'top 74%', scrub: 1 } });
  });
  gsap.utils.toArray('[data-reveal]').forEach(el => {
    const img = el.querySelector('img');
    gsap.fromTo(el, { clipPath: 'inset(100% 0% 0% 0% round 20px)' }, { clipPath: 'inset(0% 0% 0% 0% round 20px)', duration: 1.5, ease: 'expo.inOut', scrollTrigger: { trigger: el, start: 'top 85%' } });
    gsap.fromTo(img, { scale: 1.3 }, { scale: 1, duration: 1.8, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 85%' } });
    gsap.fromTo(img, { yPercent: -5 }, { yPercent: 5, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } });
  });
  gsap.utils.toArray('[data-float]').forEach(el => {
    gsap.fromTo(el, { y: 90 }, { y: -90, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  // beans drift at their own speed and cross section edges
  gsap.utils.toArray('.bean').forEach(b => {
    const s = parseFloat(b.dataset.speed) || 1;
    gsap.fromTo(b, { y: 140 * s, rotate: -30 * s }, { y: -240 * s, rotate: 40 * s, ease: 'none', scrollTrigger: { trigger: b.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  // story: a giant italic line slides behind the text
  gsap.fromTo('.ghost-line', { xPercent: 0 }, { xPercent: -30, ease: 'none', scrollTrigger: { trigger: '.story', start: 'top bottom', end: 'bottom top', scrub: true } });

  // band on the seam moves with the scroll
  gsap.fromTo('.band-in', { xPercent: -6 }, { xPercent: -36, ease: 'none', scrollTrigger: { trigger: '.band-wrap', start: 'top bottom', end: 'top top-=60%', scrub: true } });

  /* ---------- MENU: pinned horizontal reel on desktop ---------- */
  const mm = gsap.matchMedia();
  mm.add('(min-width: 861px)', () => {
    const track = document.querySelector('.track');
    const dist = () => track.scrollWidth - innerWidth;
    const tl = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '.menu', start: 'top top', end: () => '+=' + dist(), pin: true, scrub: 1, invalidateOnRefresh: true } });
    tl.to(track, { x: dist, duration: 1 }, 0)
      .fromTo('.reel-bar i', { scaleX: 0 }, { scaleX: 1, duration: 1 }, 0);
    // panel widths are in vw (intro 44, items 72), so every window is a fixed share of the reel
    const D = 44 + 72 * 4 - 100;
    document.querySelectorAll('.item').forEach((p, i) => {
      const S = 44 + 72 * i, a = Math.max(0, (S - 100) / D), b = Math.min(1, (S - 14) / D), end = Math.min(1, (S + 72) / D);
      tl.fromTo(p.querySelector('.cut'), { rotate: -18, scale: 0.7, yPercent: 14 }, { rotate: 0, scale: 1, yPercent: 0, duration: b - a, ease: 'power2.out' }, a)
        .fromTo(p.querySelector('.ghost-word'), { xPercent: -22 }, { xPercent: 22, duration: end - a }, a)
        .fromTo(p.querySelectorAll('.meta, .price'), { opacity: 0, y: 30 }, { opacity: 1, y: 0, duration: (b - a) * 0.5, ease: 'power2.out' }, a + (b - a) * 0.45);
    });
  });
  mm.add('(max-width: 860px)', () => {
    document.querySelectorAll('.item').forEach(p => {
      gsap.fromTo(p.querySelector('.cut'), { rotate: -14, scale: 0.75 }, { rotate: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: p, start: 'top 95%', end: 'center 55%', scrub: 1 } });
      gsap.fromTo(p.querySelector('.ghost-word'), { xPercent: -15 }, { xPercent: 15, ease: 'none', scrollTrigger: { trigger: p, start: 'top bottom', end: 'bottom top', scrub: true } });
    });
  });

  /* ---------- MOMENT: photo drifts, the quote fills word by word ---------- */
  gsap.fromTo('.moment-media img', { yPercent: -8 }, { yPercent: 8, ease: 'none', scrollTrigger: { trigger: '.moment', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.fromTo(splitWords(document.querySelector('.quote p')), { opacity: 0.14 }, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: '.quote', start: 'top 85%', end: 'bottom 55%', scrub: true } });

  // gallery columns at different speeds
  gsap.fromTo('.gal-col.a', { y: 60 }, { y: -60, ease: 'none', scrollTrigger: { trigger: '.gallery', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.fromTo('.gal-col.b', { y: 180 }, { y: -180, ease: 'none', scrollTrigger: { trigger: '.gallery', start: 'top bottom', end: 'bottom top', scrub: true } });

  // club video opens from a pill into its frame
  gsap.fromTo('.club-vid', { clipPath: 'inset(10% 14% 10% 14% round 400px)' }, { clipPath: 'inset(0% 0% 0% 0% round 20px)', ease: 'none', scrollTrigger: { trigger: '.club', start: 'top 85%', end: 'center 60%', scrub: 1 } });

  // footer wordmark rises out of the page
  gsap.from('.foot-mark span', { yPercent: 70, ease: 'none', scrollTrigger: { trigger: '.foot', start: 'top bottom', end: 'bottom bottom', scrub: true } });

  /* ---------- THE PAGE COLOR: dark and cream trade places as sections arrive ---------- */
  const setTheme = t => gsap.to(root, { '--page': t === 'cream' ? INK : BG, '--fg': t === 'cream' ? BG : INK, duration: 0.9, ease: 'power2.out', overwrite: true });
  // the opening starts on cream (the dark photo frame reads against it) and turns dark as the frame fills the screen
  gsap.set(root, { '--page': INK, '--fg': BG });
  ScrollTrigger.create({ trigger: hero, start: () => 'top top-=' + innerHeight * 1.5 * 0.3, onEnter: () => setTheme('dark'), onLeaveBack: () => setTheme('cream') });
  const themed = [...document.querySelectorAll('[data-theme]')];
  themed.forEach((s, i) => {
    if (!i) return;
    ScrollTrigger.create({ trigger: s, start: 'top 45%', onEnter: () => setTheme(s.dataset.theme), onLeaveBack: () => setTheme(themed[i - 1].dataset.theme) });
  });

  addEventListener('load', () => ScrollTrigger.refresh());
})();
