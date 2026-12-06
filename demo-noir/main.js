{
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = typeof gsap !== 'undefined' && typeof ScrollTrigger !== 'undefined';
  const nav = document.getElementById('nav');
  const burger = document.querySelector('.burger');
  const sheet = document.getElementById('sheet');

  // mobile menu
  const setSheet = open => {
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'סגירת תפריט' : 'פתיחת תפריט');
    sheet.hidden = !open;
    if (open) nav.classList.add('solid');
  };
  burger.addEventListener('click', () => setSheet(burger.getAttribute('aria-expanded') !== 'true'));
  sheet.addEventListener('click', e => { if (e.target.closest('a')) setSheet(false); });
  addEventListener('keydown', e => { if (e.key === 'Escape') setSheet(false); });

  // nav turns solid after the hero starts to scroll
  const onScroll = () => nav.classList.toggle('solid', scrollY > 40 || !sheet.hidden);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // menu filter
  const tabs = [...document.querySelectorAll('.chips button')];
  const cards = [...document.querySelectorAll('.card')];
  tabs.forEach(t => t.addEventListener('click', () => {
    tabs.forEach(x => x.setAttribute('aria-selected', String(x === t)));
    const f = t.dataset.f;
    cards.forEach(c => c.classList.toggle('off', f !== 'all' && c.dataset.c !== f));
  }));

  // club form (demo: nothing is sent anywhere)
  const form = document.querySelector('.join');
  form.addEventListener('submit', e => {
    e.preventDefault();
    const v = form.querySelector('input').value.trim();
    const msg = form.querySelector('.msg');
    msg.textContent = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? 'זה אתר לדוגמה, אז שום דבר לא נשלח. באתר אמיתי, כאן תגיע ההרשמה.' : 'צריך כתובת מייל מלאה.';
  });

  if (!reduce && hasGsap) {
    document.documentElement.classList.add('js');
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });

    if (typeof Lenis !== 'undefined') {
      const lenis = new Lenis({ lerp: 0.075, wheelMultiplier: 0.95, touchMultiplier: 1.4 });
      lenis.on('scroll', ScrollTrigger.update);
      gsap.ticker.add(t => lenis.raf(t * 1000));
      gsap.ticker.lagSmoothing(0);
      document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
        const el = document.querySelector(a.getAttribute('href'));
        if (el) { e.preventDefault(); lenis.scrollTo(el, { offset: -70 }); }
      }));
    }

    // hero enters once
    gsap.to('.hero [data-in]', { opacity: 1, y: 0, duration: 1.3, ease: 'expo.out', stagger: 0.09, delay: 0.15 });
    gsap.fromTo('.hero-ph img', { scale: 1.08, opacity: 0 }, { scale: 1, opacity: 1, duration: 1.8, ease: 'expo.out' });

    // everything else rises with the scroll
    gsap.utils.toArray('[data-in]').filter(el => !el.closest('.hero')).forEach(el => {
      gsap.to(el, { opacity: 1, y: 0, ease: 'none', scrollTrigger: { trigger: el, start: 'top 98%', end: 'top 72%', scrub: 1.2 } });
    });

    // photos settle from a slight zoom
    gsap.utils.toArray('[data-zoom]').forEach(el => {
      const m = el.querySelector('img,video'); if (!m) return;
      gsap.fromTo(m, { scale: 1.1 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'center center', scrub: 1.2 } });
    });

    // cut-out products rise and straighten
    gsap.utils.toArray('.card .cut').forEach((el, i) => {
      gsap.fromTo(el, { y: 60, rotate: i % 2 ? 4 : -4 }, { y: 0, rotate: 0, ease: 'none', scrollTrigger: { trigger: el.parentElement, start: 'top 100%', end: 'top 65%', scrub: 1.2 } });
    });

    // hero photo drifts up as you leave
    gsap.to('.hero-art', { yPercent: -8, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  }
}
