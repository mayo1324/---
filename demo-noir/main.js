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

  /* ---------- HERO: the cup alone, floating over the wordmark ---------- */
  const hero = document.querySelector('.hero');
  const h1Lines = splitLines(hero.querySelector('.hero-h1'));
  gsap.timeline({ delay: 0.15 })
    .from('.wordmark span', { yPercent: 105, duration: 1.7, ease: 'expo.out', stagger: 0.08 })
    .from('.hero-glow', { scale: 0.4, opacity: 0, duration: 2, ease: 'expo.out' }, 0.1)
    .from('.hero-cup', { y: 200, opacity: 0, duration: 2, ease: 'expo.out' }, 0.3)
    .from(h1Lines, { yPercent: 110, duration: 1.4, ease: 'expo.out', stagger: 0.1 }, 0.55)
    .from('.hero-kick, .hero-side', { opacity: 0, y: 18, duration: 1.2, ease: 'power3.out', stagger: 0.1 }, 0.85);
  // on scroll the cup rises a little faster than the page, the wordmark sinks and fades
  gsap.timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } })
    .to('.hero-cup', { yPercent: -18, ease: 'none' }, 0)
    .to('.wordmark .m', { yPercent: 22, opacity: 0.25, ease: 'none' }, 0)
    .to('.hero-glow', { opacity: 0.35, ease: 'none' }, 0);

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
  // the smoke video rises in on desktop, the glow behind it breathes in
  gsap.matchMedia().add('(min-width: 861px)', () => {
    gsap.from('.mv', { y: 80, opacity: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.moment', start: 'top 75%' } });
    gsap.from('.moment-vid .glow', { scale: 0.4, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.moment', start: 'top 85%', end: 'center 55%', scrub: 1 } });
  });
  gsap.fromTo(splitWords(document.querySelector('.quote p')), { opacity: 0.14 }, { opacity: 1, stagger: 0.1, ease: 'none', scrollTrigger: { trigger: '.quote', start: 'top 85%', end: 'bottom 55%', scrub: true } });

  // club video rises in, its glow breathes in
  gsap.from('.club-vid', { y: 80, opacity: 0, duration: 1.4, ease: 'expo.out', scrollTrigger: { trigger: '.club', start: 'top 75%' } });
  gsap.from('.vid-wrap .glow', { scale: 0.4, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.club', start: 'top 85%', end: 'center 60%', scrub: 1 } });

  // footer wordmark rises out of the page
  gsap.from('.foot-mark span', { yPercent: 70, ease: 'none', scrollTrigger: { trigger: '.foot', start: 'top bottom', end: 'bottom bottom', scrub: true } });

  /* ---------- FLOW between sections ---------- */
  // each section drifts up and dims as the next one arrives, so the page reads as one stream, not slides
  gsap.utils.toArray('.menu > .wrap, .moment-grid, .club-grid').forEach(el => {
    gsap.to(el, { y: -70, opacity: 0.3, ease: 'none', scrollTrigger: { trigger: el, start: 'bottom 55%', end: 'bottom 5%', scrub: true } });
  });

  // the steam thread: starts at the cup and weaves side to side down the whole page, drawn up to the reading line
  {
    const main = document.getElementById('main'), svg = main.querySelector('.thread');
    const bg = svg.querySelector('.thread-bg'), line = svg.querySelector('.thread-line');
    const dot = svg.querySelector('.thread-dot'), halo = svg.querySelector('.thread-halo');
    let L = 0, cur = 0;
    const build = () => {
      const W = main.offsetWidth, H = main.offsetHeight, top = main.getBoundingClientRect().top + scrollY;
      svg.setAttribute('height', H); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
      const y = el => el.getBoundingClientRect().top + scrollY - top;
      const cup = document.querySelector('.hero-cup');
      const m = W < 861 ? 0.05 : 0.07;
      const pts = [[W / 2, cup.offsetTop + cup.offsetHeight * 0.6]];
      const stops = ['.hero-side', '.steps-head', '.steps-list .step:nth-child(2)', '.steps-list .step:nth-child(4)', '.menu-head', '.cards', '.moment', '.club', '.visit'];
      stops.forEach((sel, i) => { const el = document.querySelector(sel); if (el) pts.push([W * (i % 2 ? 1 - m : m), y(el) + el.offsetHeight * 0.5]); });
      pts.push([W / 2, H - 2]);
      // smooth curve through the points (Catmull Rom to cubic Bezier)
      let d = `M${pts[0][0]},${pts[0][1]}`;
      for (let i = 0; i < pts.length - 1; i++) {
        const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
        d += ` C${p1[0] + (p2[0] - p0[0]) / 6},${p1[1] + (p2[1] - p0[1]) / 6} ${p2[0] - (p3[0] - p1[0]) / 6},${p2[1] - (p3[1] - p1[1]) / 6} ${p2[0]},${p2[1]}`;
      }
      bg.setAttribute('d', d); line.setAttribute('d', d);
      L = line.getTotalLength(); line.style.strokeDasharray = L;
    };
    // find the length on the path whose point sits at the reading line (60% down the screen)
    const target = () => {
      const top = main.getBoundingClientRect().top, want = innerHeight * 0.6 - top;
      let lo = 0, hi = L;
      for (let k = 0; k < 22; k++) { const mid = (lo + hi) / 2; (line.getPointAtLength(mid).y < want ? lo = mid : hi = mid); }
      return lo;
    };
    gsap.ticker.add(() => {
      if (!L) return;
      cur += (target() - cur) * 0.12;
      line.style.strokeDashoffset = L - cur;
      const p = line.getPointAtLength(cur);
      dot.setAttribute('cx', p.x); dot.setAttribute('cy', p.y); halo.setAttribute('cx', p.x); halo.setAttribute('cy', p.y);
    });
    ScrollTrigger.addEventListener('refresh', build);
    build();
  }

  addEventListener('load', () => ScrollTrigger.refresh());
})();
