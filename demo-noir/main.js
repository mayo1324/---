(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined';
  const fine = matchMedia('(pointer: fine)').matches;
  const root = document.documentElement;
  const nav = document.getElementById('nav');
  const burger = document.querySelector('.burger');
  const sheet = document.getElementById('sheet');

  // mobile menu
  const onScroll = () => nav.classList.toggle('solid', (scrollY > innerHeight * 1.2) || !sheet.hidden);
  const setSheet = open => {
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'סגירת תפריט' : 'פתיחת תפריט');
    sheet.hidden = !open;
    onScroll();
  };
  burger.addEventListener('click', () => setSheet(burger.getAttribute('aria-expanded') !== 'true'));
  sheet.addEventListener('click', e => { if (e.target.closest('a')) setSheet(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') setSheet(false); });
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // club form (demo: nothing is sent anywhere)
  const form = document.querySelector('.join');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const v = form.querySelector('input').value.trim();
    form.querySelector('.msg').textContent = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)
      ? 'זה אתר לדוגמה, אז שום דבר לא נשלח. באתר אמיתי, כאן תגיע ההרשמה.' : 'צריך כתובת מייל מלאה.';
  });

  // live opening hours, in Israel time
  {
    const HRS = [[420, 1140], [420, 1140], [420, 1140], [420, 1140], [420, 1140], [450, 900], null];
    const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
    const fmt = m => String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    const update = () => {
      const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Jerusalem' }));
      const d = now.getDay(), m = now.getHours() * 60 + now.getMinutes(), t = HRS[d];
      let open = false, txt = '';
      if (t && m >= t[0] && m < t[1]) { open = true; txt = `פתוח עכשיו, עד ${fmt(t[1])}`; }
      else for (let k = 0; k < 8; k++) {
        const dd = (d + k) % 7, h = HRS[dd];
        if (!h || (k === 0 && m >= h[0])) continue;
        txt = `סגור עכשיו, נפתח ${k === 0 ? 'היום' : k === 1 ? 'מחר' : 'ביום ' + DAYS[dd]} ב ${fmt(h[0])}`; break;
      }
      document.querySelectorAll('[data-open]').forEach(p => { p.querySelector('span').textContent = txt; p.querySelector('b').classList.toggle('closed', !open); });
      document.querySelectorAll('.hours [data-days]').forEach(r => r.classList.toggle('today', r.dataset.days.split(',').includes(String(d))));
    };
    update(); setInterval(update, 60000);
  }

  // order tray: the plus on each card adds the item
  const tray = document.querySelector('.tray'), trayTxt = tray.querySelector('.tray-txt');
  let order = [];
  const renderTray = () => {
    tray.hidden = !order.length;
    const sum = order.reduce((a, b) => a + b, 0);
    trayTxt.textContent = `${order.length === 1 ? 'פריט אחד' : order.length + ' פריטים'} · ₪${sum}`;
  };
  tray.querySelector('.tray-x').addEventListener('click', () => { order = []; renderTray(); });
  document.querySelectorAll('.card').forEach(card => {
    const btn = card.querySelector('.add');
    btn.addEventListener('click', () => {
      order.push(+card.dataset.price); renderTray();
      btn.classList.add('done'); btn.textContent = '✓';
      setTimeout(() => { btn.classList.remove('done'); btn.textContent = '+'; }, 1100);
      if (!reduce && hasGsap) fly(card.querySelector('.cut'));
    });
  });
  const fly = img => {
    const r = img.getBoundingClientRect(), t = tray.getBoundingClientRect();
    const f = img.cloneNode(); f.className = 'flyer'; f.removeAttribute('loading');
    Object.assign(f.style, { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' });
    document.body.append(f);
    const dx = t.left + t.width / 2 - (r.left + r.width / 2), dy = t.top + t.height / 2 - (r.top + r.height / 2);
    gsap.to(f, { x: dx, duration: 0.8, ease: 'power1.inOut' });
    gsap.to(f, { y: dy, duration: 0.8, ease: 'back.in(1.4)' });
    gsap.to(f, { scale: 0.12, rotation: 25, duration: 0.8, ease: 'power2.in', onComplete: () => { f.remove(); gsap.fromTo(tray, { scale: 1.12 }, { scale: 1, duration: 0.5, ease: 'elastic.out(1,.5)' }); } });
  };

  // film grain: one noise tile drawn once
  {
    const c = document.createElement('canvas'); c.width = c.height = 180;
    const x = c.getContext('2d'), d = x.createImageData(180, 180);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255 | 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = Math.random() * 26 | 0; }
    x.putImageData(d, 0, 0);
    document.querySelector('.grain').style.backgroundImage = `url(${c.toDataURL()})`;
  }

  // golden dust drifting up through the background
  {
    const cv = document.querySelector('.dust'), ctx = cv.getContext('2d');
    const gold = getComputedStyle(root).getPropertyValue('--accent').trim() || '#B8875A';
    let W, H, dpr, P = [];
    const make = () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() < 0.15 ? 2 + Math.random() * 3 : 0.5 + Math.random() * 1.4,
      v: 0.15 + Math.random() * 0.45, s: Math.random() * 6.28, a: 0.15 + Math.random() * 0.55 });
    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 2); W = innerWidth; H = innerHeight;
      cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      P = Array.from({ length: W < 700 ? 34 : 70 }, make);
    };
    const draw = () => {
      ctx.clearRect(0, 0, W, H); ctx.fillStyle = gold;
      for (const p of P) {
        if (!reduce) { p.y -= p.v; p.s += 0.01; p.x += Math.sin(p.s) * 0.25; if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; } }
        ctx.globalAlpha = p.a * (p.r > 2 ? 0.35 : 1) * (0.7 + 0.3 * Math.sin(p.s * 3));
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
      }
      if (!reduce) requestAnimationFrame(draw);
    };
    size(); addEventListener('resize', size); draw();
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

  // golden cursor that grows over anything you can touch
  if (fine) {
    const c = document.createElement('div'); c.className = 'cursor'; c.setAttribute('aria-hidden', 'true'); document.body.append(c);
    const qx = gsap.quickTo(c, 'x', { duration: 0.3, ease: 'power3' }), qy = gsap.quickTo(c, 'y', { duration: 0.3, ease: 'power3' });
    addEventListener('pointermove', e => { qx(e.clientX); qy(e.clientY); });
    document.addEventListener('pointerover', e => c.classList.toggle('big', !!e.target.closest('a,button,input,.card')));
  }

  const mobile = () => innerWidth < 861;
  const splitLines = el => {
    el.innerHTML = el.innerHTML.split(/<br\s*\/?>/i).map(l => `<span class="ln"><span>${l.trim()}</span></span>`).join('');
    return el.querySelectorAll('.ln>span');
  };
  const splitWords = el => {
    el.innerHTML = el.textContent.trim().split(/\s+/).map(w => `<span class="w">${w}</span>`).join(' ');
    return el.querySelectorAll('.w');
  };

  /* ---------- HERO: a cup breaks out of the photo frame, then the frame opens to full screen ---------- */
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
    .to('.hero-glow', { opacity: 0, scale: 1.5, duration: 0.55, ease: 'power1.in' }, 0)
    .to('.cue', { opacity: 0, duration: 0.2 }, 0)
    .to('.hero-kick', { opacity: 0, y: -20, duration: 0.3 }, 0.1)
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
  });
  gsap.utils.toArray('.bean').forEach(b => {
    const s = parseFloat(b.dataset.speed) || 1;
    gsap.fromTo(b, { y: 140 * s, rotate: -30 * s }, { y: -240 * s, rotate: 40 * s, ease: 'none', scrollTrigger: { trigger: b.parentElement, start: 'top bottom', end: 'bottom top', scrub: true } });
  });

  /* ---------- STORY: the photo wipes to the next one as each step arrives ---------- */
  const figs = gsap.utils.toArray('.sm'), steps = gsap.utils.toArray('.step'), count = document.querySelector('.steps-count b');
  figs.forEach((f, i) => {
    if (!i) return;
    const st = { trigger: steps[i], start: 'top 88%', end: 'top 45%', scrub: true };
    gsap.fromTo(f, { clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'none', scrollTrigger: st });
    gsap.fromTo(f.querySelector('img'), { scale: 1.25 }, { scale: 1, ease: 'none', scrollTrigger: { ...st } });
  });
  steps.forEach((s, i) => ScrollTrigger.create({ trigger: s, start: 'top 62%', end: 'bottom 62%', onToggle: self => {
    s.classList.toggle('on', self.isActive);
    if (self.isActive) { count.textContent = '0' + (i + 1); gsap.fromTo(count, { yPercent: 40, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.5, ease: 'power3.out' }); }
  } }));

  // the band on the seam moves with the scroll
  gsap.fromTo('.band-in', { xPercent: -6 }, { xPercent: -36, ease: 'none', scrollTrigger: { trigger: '.band-wrap', start: 'top bottom', end: 'top top-=60%', scrub: true } });

  /* ---------- MENU: cards rise in, cups drop into place, everything tilts toward the pointer ---------- */
  gsap.utils.toArray('.card').forEach((card, i) => {
    const inn = card.querySelector('.card-in'), cut = card.querySelector('.cut'), glow = card.querySelector('.glow');
    const st = { trigger: card, start: 'top 92%' };
    gsap.from(inn, { y: 80, opacity: 0, duration: 1.2, ease: 'expo.out', delay: (i % 2) * 0.12, scrollTrigger: st });
    gsap.from(cut, { yPercent: -40, rotation: i % 2 ? 16 : -16, scale: 0.6, opacity: 0, duration: 1.4, ease: 'back.out(1.5)', delay: 0.25 + (i % 2) * 0.12, scrollTrigger: { ...st } });
    gsap.from(glow, { scale: 0.3, opacity: 0, duration: 1.6, ease: 'expo.out', delay: 0.35 + (i % 2) * 0.12, scrollTrigger: { ...st } });
    if (!fine) {
      ScrollTrigger.create({ trigger: card, start: 'top 60%', end: 'bottom 40%', toggleClass: 'lit' });
      return;
    }
    const q = (el, p) => gsap.quickTo(el, p, { duration: 0.6, ease: 'power3' });
    const rx = q(inn, 'rotationX'), ry = q(inn, 'rotationY'), cx = q(cut, 'x'), cy = q(cut, 'y'), gx = q(glow, 'x'), gy = q(glow, 'y');
    card.addEventListener('pointermove', e => {
      const r = card.getBoundingClientRect(), px = (e.clientX - r.left) / r.width - 0.5, py = (e.clientY - r.top) / r.height - 0.5;
      rx(-py * 12); ry(px * 14); cx(px * 22); cy(py * 14 - 10); gx(px * 50); gy(py * 50);
    });
    card.addEventListener('pointerleave', () => { rx(0); ry(0); cx(0); cy(0); gx(0); gy(0); });
  });

  /* ---------- MOMENT ---------- */
  // the smoke video opens from a pill on desktop, the glow behind it breathes in
  gsap.matchMedia().add('(min-width: 861px)', () => {
    gsap.fromTo('.mv', { clipPath: 'inset(8% 12% 8% 12% round 400px)' }, { clipPath: 'inset(0% 0% 0% 0% round 20px)', ease: 'none', scrollTrigger: { trigger: '.moment', start: 'top 85%', end: 'center 55%', scrub: 1 } });
    gsap.from('.moment-vid .glow', { scale: 0.4, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.moment', start: 'top 85%', end: 'center 55%', scrub: 1 } });
  });
  gsap.fromTo(splitWords(document.querySelector('.quote p')), { opacity: 0.14 }, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: '.quote', start: 'top 85%', end: 'bottom 55%', scrub: true } });

  // club video opens from a pill, its glow breathes in
  gsap.fromTo('.club-vid', { clipPath: 'inset(10% 14% 10% 14% round 400px)' }, { clipPath: 'inset(0% 0% 0% 0% round 20px)', ease: 'none', scrollTrigger: { trigger: '.club', start: 'top 85%', end: 'center 60%', scrub: 1 } });
  gsap.from('.vid-wrap .glow', { scale: 0.4, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.club', start: 'top 85%', end: 'center 60%', scrub: 1 } });

  // footer wordmark rises out of the page
  gsap.from('.foot-mark span', { yPercent: 70, ease: 'none', scrollTrigger: { trigger: '.foot', start: 'top bottom', end: 'bottom bottom', scrub: true } });

  addEventListener('load', () => ScrollTrigger.refresh());
})();
