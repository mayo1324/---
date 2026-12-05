  /* ---------- gallery: round beads riding a moving wave, an endless loop (as at Bar) ---------- */
  var IM = [
    ['red-french', 'פרנץ׳ אדום'], ['lilac-french', 'פרנץ׳ סגול'], ['nude-glitter', 'ניוד ונצנצים'], ['floral-french', 'פרנץ׳ פרחוני'], ['cobalt', 'כחול מלא'],
    ['dot-french', 'פרנץ׳ נקודות'], ['white-french', 'פרנץ׳ לבן'], ['bow-french', 'פרנץ׳ עם פפיון'], ['nude-ombre', 'ניוד בגוון חם'], ['lace-french', 'פרנץ׳ תחרה']
  ];
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var gal = { sec: null, box: null, svg: null, beads: [], W: 0, H: 0, cfg: null, t: 0, off: 0, run: false, last: 0, held: false };
  function galCfg() {
    var W = gal.sec.clientWidth, H = gal.sec.clientHeight, m = W < 820;
    gal.W = W; gal.H = H;
    gal.cfg = m
      ? { base: H * 0.6, A: 22, f: 0.016 * 390 / Math.max(W, 320), D: 104, step: 128, speed: 22 }
      : { base: H * 0.56, A: 34, f: 0.0062 * 1440 / Math.max(W, 900), D: Math.min(150, W * 0.105), step: Math.min(190, W * 0.132), speed: 30 };
    gal.svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    gal.beads.forEach(function (b, i) {
      var d = i % 2 === 0 ? gal.cfg.D : gal.cfg.D * 0.78; b.d = d;
      b.el.style.width = d + 'px'; b.el.style.height = d + 'px';
    });
  }
  function galY(x) { var c = gal.cfg; return c.base + c.A * Math.sin(x * c.f + 0.6 + gal.t * 0.35); }
  function galFrame() {
    var c = gal.cfg, W = gal.W, H = gal.H, L = IM.length * c.step, d = 'M0 ' + H + ' L0 ' + galY(0).toFixed(1), line = 'M0 ' + galY(0).toFixed(1);
    for (var x = 12; x <= W + 12; x += 12) { var y = galY(x).toFixed(1); d += ' L' + x + ' ' + y; line += ' L' + x + ' ' + y; }
    d += ' L' + (W + 12) + ' ' + H + ' Z';
    if (!gal.p1) {
      gal.svg.innerHTML = '<path fill="#F4E9EA"/><path fill="none" stroke="#F4E9EA" stroke-width="1" transform="translate(0 -14)" opacity=".35"/>';
      gal.p1 = gal.svg.firstChild; gal.p2 = gal.svg.lastChild;
    }
    gal.p1.setAttribute('d', d); gal.p2.setAttribute('d', line);
    var start = W + c.D * 0.6;
    gal.beads.forEach(function (b, i) {
      var pos = ((i * c.step + gal.off) % L + L) % L, cx = start - pos;
      var out = cx < -c.D || cx > W + c.D;
      if (out !== b.out) { b.out = out; b.el.style.visibility = out ? 'hidden' : ''; b.el.tabIndex = out ? -1 : 0; }
      if (out) return;
      b.el.style.transform = 'translate3d(' + (cx - b.d / 2).toFixed(1) + 'px,' + (galY(cx) - b.d / 2).toFixed(1) + 'px,0)';
    });
  }
  function galLoop(now) {
    if (!gal.run) return;
    var dt = Math.min(0.05, (now - (gal.last || now)) / 1000); gal.last = now;
    if (!gal.held) { gal.t += dt; gal.off += gal.cfg.speed * dt; }
    galFrame();
    requestAnimationFrame(galLoop);
  }
  function buildGallery() {
    gal.sec = $('#work'); gal.box = $('#beads'); gal.svg = $('#gWave');
    if (!gal.box) return;
    if (gal.built) { galCfg(); galFrame(); return; }
    gal.built = true;
    var h = '';
    IM.forEach(function (it, i) {
      h += '<button type="button" class="bead" role="listitem" data-i="' + i + '" aria-label="' + it[1] + ', תמונה ' + (i + 1) + ', לפתיחה בגדול">' +
        '<img src="images/' + it[0] + '.jpg" alt="" loading="lazy" decoding="async">' +
        '<span class="lab" aria-hidden="true"><i>' + String(i + 1).padStart(2, '0') + '</i>' + it[1] + '</span></button>';
    });
    gal.box.innerHTML = h;
    gal.beads = $$('.bead', gal.box).map(function (el) { return { el: el, d: 0 }; });
    galCfg();
    gal.off = gal.cfg.D * 1.1 + 30;
    galFrame();
    /* keyboard users: hold the row still while a photo has focus */
    gal.box.addEventListener('focusin', function () { gal.held = true; });
    gal.box.addEventListener('focusout', function () { gal.held = false; });
    if (!reduce && 'IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting && !gal.run) { gal.run = true; gal.last = 0; requestAnimationFrame(galLoop); }
          if (!e.isIntersecting) gal.run = false;
        });
      }, { rootMargin: '100px' }).observe(gal.sec);
    }
  }

