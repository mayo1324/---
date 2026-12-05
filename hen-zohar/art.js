/* Hen Zohar: shapes and canvas art shared by the site.
   Squircles (between a square and a circle), broken brush waves, and every brow, lash and mapping drawing. */
(function (g) {
  'use strict';
  var DPR = Math.min(2, window.devicePixelRatio || 1);
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var DARK = [[42, 21, 25], [58, 30, 34], [72, 42, 44], [34, 17, 20], [50, 26, 28]];
  var LIGHT = [[243, 232, 228], [230, 214, 210], [251, 246, 244], [222, 204, 200], [238, 224, 220]];
  var LIGHT_UNDER = 'rgba(243,232,228,', DARK_UNDER = 'rgba(58,28,32,';

  /* ---------- squircle: a superellipse, smooth all the way round ---------- */
  /* a soft superellipse with a faint organic wobble, so it reads as a pebble and never as an app icon */
  function sqPoint(a, n, wob) {
    var c = Math.cos(a), s = Math.sin(a), k = 1 + (wob == null ? 0.018 : wob) * Math.sin(2 * a + 0.7) - 0.012;
    return [0.5 + 0.5 * k * Math.sign(c) * Math.pow(Math.abs(c), 2 / n), 0.5 + 0.5 * k * Math.sign(s) * Math.pow(Math.abs(s), 2 / n)];
  }
  function squircle(n, w, h, wob, from, off) {
    var N = 120, d = '', o = off || 0;
    for (var i = 0; i <= N; i++) {
      var p = sqPoint((from || 0) + i / N * Math.PI * 2, n || 3.6, wob);
      d += (i ? 'L' : 'M') + (o + p[0] * (w || 1)).toFixed(4) + ' ' + (o + p[1] * (h || 1)).toFixed(4);
    }
    return d + 'Z';
  }
  function shapes() {
    var p = $('#sqPath'); if (p) p.setAttribute('d', squircle(3.6));
    $$('.sqp').forEach(function (el) { el.setAttribute('d', squircle(+(el.dataset.n || 3.6))); });
    /* the badge text runs round a smaller squircle, starting at the top */
    $$('.sqtext').forEach(function (el) { el.setAttribute('d', squircle(3.6, 122, 122, 0, -Math.PI / 2, 24)); });
  }

  /* ---------- broken brush waves: a solid wave plus two tapered strokes that break the colour ---------- */
  function waves() {
    $$('svg.wv').forEach(function (svg, k) {
      var W = 1440, H = 100, fill = svg.dataset.fill, ph = k * 1.9;
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.setAttribute('preserveAspectRatio', 'none');
      function y(x, base, amp, f, p) { return base + Math.sin(x / W * Math.PI * f + p) * amp + Math.sin(x / W * Math.PI * 3.1 + p * 1.7) * amp * 0.35; }
      var solid = 'M0 ' + H, x;
      for (x = 0; x <= W; x += 16) solid += ' L' + x + ' ' + y(x, 76, 15, 2.2, ph).toFixed(1);
      solid += ' L' + W + ' ' + H + ' Z';
      function stroke(base, amp, f, p, th, from, to) {
        var top = [], bot = [];
        for (x = from; x <= to; x += 12) {
          var u = (x - from) / (to - from), t = th * Math.pow(Math.sin(Math.PI * u), 0.75), yy = y(x, base, amp, f, p);
          top.push(x + ' ' + (yy - t / 2).toFixed(1)); bot.unshift(x + ' ' + (yy + t / 2).toFixed(1));
        }
        return 'M' + top.join(' L') + ' L' + bot.join(' L') + ' Z';
      }
      var s1 = stroke(50, 15, 2.2, ph + 0.22, 15, -60, W * 0.8);
      var s2 = stroke(28, 13, 2.2, ph + 0.45, 7, W * 0.26, W + 60);
      svg.innerHTML = '<path d="' + s2 + '" fill="' + fill + '" opacity=".45"/><path d="' + s1 + '" fill="' + fill + '" opacity=".9"/><path d="' + solid + '" fill="' + fill + '"/>';
    });
  }

  /* ---------- canvas helpers ---------- */
  function fit(cv) {
    var r = cv.getBoundingClientRect(), w = Math.max(1, Math.round(r.width)), h = Math.max(1, Math.round(r.height));
    if (cv.width !== w * DPR || cv.height !== h * DPR) { cv.width = w * DPR; cv.height = h * DPR; }
    var x = cv.getContext('2d'); x.setTransform(DPR, 0, 0, DPR, 0, 0); x.clearRect(0, 0, w, h);
    return { x: x, w: w, h: h };
  }
  function rnd(seed) { var z = seed || 9; return function () { z = (z * 16807) % 2147483647; return z / 2147483647; }; }
  /* a tapered hair from (x0,y0) along a quadratic curve */
  function hair(x, x0, y0, cx, cy, x1, y1, w, col) {
    var S = 8, L = [], R = [];
    for (var k = 0; k <= S; k++) {
      var s = k / S, u = 1 - s;
      var qx = u * u * x0 + 2 * u * s * cx + s * s * x1, qy = u * u * y0 + 2 * u * s * cy + s * s * y1;
      var gx = 2 * u * (cx - x0) + 2 * s * (x1 - cx), gy = 2 * u * (cy - y0) + 2 * s * (y1 - cy), gl = Math.hypot(gx, gy) || 1;
      var pr = s < 0.2 ? 0.55 + 0.45 * s / 0.2 : Math.pow(1 - (s - 0.2) / 0.8, 0.85), ww = w * pr / 2;
      L.push([qx - gy / gl * ww, qy + gx / gl * ww]); R.unshift([qx + gy / gl * ww, qy - gx / gl * ww]);
    }
    x.fillStyle = col; x.beginPath(); x.moveTo(L[0][0], L[0][1]);
    L.concat(R).forEach(function (p) { x.lineTo(p[0], p[1]); }); x.closePath(); x.fill();
  }
  function mapLines(x, o, color, dot, extra) {
    var ts = [0.02, 0.5, 0.985], pts = ts.map(function (t) { return browPoint(t, o); });
    x.save(); x.strokeStyle = color; x.lineWidth = 1; x.setLineDash([4, 5]);
    pts.forEach(function (p) { x.beginPath(); x.moveTo(p[0], p[1] - o.width * 0.26); x.lineTo(p[0], p[1] + o.width * (extra || 0.3)); x.stroke(); });
    /* the guide that runs across the top of the brow */
    x.beginPath(); x.moveTo(pts[0][0] + o.width * 0.06, pts[0][1] - o.width * 0.075); x.lineTo(pts[2][0] - o.width * 0.05, pts[2][1] - o.width * 0.075 + (pts[2][1] - pts[0][1]) * 0.2); x.stroke();
    x.setLineDash([]); x.fillStyle = dot;
    pts.forEach(function (p) { var r = Math.min(4.5, Math.max(3, o.width * 0.012)); x.save(); x.translate(p[0], p[1] - o.width * 0.02); x.rotate(Math.PI / 4); x.fillRect(-r, -r, r * 2, r * 2); x.restore(); });
    x.restore();
  }
  function outline(x, o, color) {
    x.save(); x.strokeStyle = color; x.setLineDash([4, 5]); x.lineWidth = 1.1;
    [1, -1].forEach(function (side) {
      x.beginPath();
      for (var i = 0; i <= 60; i++) { var t = i / 60, p = browPoint(t, o), th = (t < 0.12 ? 0.14 : t < 0.6 ? 0.13 - (t - 0.12) * 0.07 : 0.096 - (t - 0.6) * 0.2) * o.width * 0.5; x.lineTo(p[0], p[1] - o.width * 0.035 - side * th * (side > 0 ? 1 : 0.85)); }
      x.stroke();
    });
    x.restore();
  }
  function gloss(x, o) {
    x.save(); x.globalCompositeOperation = 'screen';
    if ('filter' in x) x.filter = 'blur(' + Math.max(3, o.width * 0.035) + 'px)';
    x.strokeStyle = 'rgba(255,250,248,.55)'; x.lineWidth = Math.max(4, o.width * 0.035); x.lineCap = 'round'; x.beginPath();
    for (var i = 8; i <= 40; i++) { var p = browPoint(i / 60, o); x.lineTo(p[0], p[1] - o.width * 0.045); }
    x.stroke(); x.restore();
  }
  /* stray hairs around an unshaped brow */
  function strays(x, o, n, alpha, seed) {
    var r = rnd(seed || 31);
    for (var i = 0; i < n; i++) {
      var t = 0.04 + r() * 0.92, p = browPoint(t, o), side = r() < 0.62 ? 1 : -1;
      var off = (0.09 + r() * 0.07) * o.width * (side > 0 ? 1 : -0.8), bx = p[0] + (r() - 0.5) * o.width * 0.04, by = p[1] + off - o.width * 0.03;
      var L = o.width * (0.018 + r() * 0.022), a = -Math.PI / 2 + (r() - 0.5) * 1.4 + 0.5;
      hair(x, bx, by, bx + Math.cos(a) * L * 0.5 + L * 0.1, by + Math.sin(a) * L * 0.5, bx + Math.cos(a) * L, by + Math.sin(a) * L, Math.max(0.8, o.width * 0.0028), 'rgba(58,30,34,' + (alpha * (0.5 + r() * 0.5)).toFixed(2) + ')');
    }
  }
  /* a lifted lash line: lid curve with lashes curling up from the root */
  function lashes(x, cx, cy, R, opt) {
    opt = opt || {}; var r = rnd(opt.seed || 9), col = opt.col || [42, 21, 25], open = opt.open;
    x.save();
    x.strokeStyle = 'rgba(' + col + ',.5)'; x.lineWidth = Math.max(1, R * 0.012); x.lineCap = 'round';
    x.beginPath(); for (var q = 0; q <= 40; q++) { var u = q / 40; x.lineTo(cx - R + 2 * R * u, cy + Math.sin(Math.PI * u) * R * (open ? -0.12 : 0.18)); } x.stroke();
    if (open) { x.strokeStyle = 'rgba(' + col + ',.22)'; x.beginPath(); for (q = 0; q <= 40; q++) { u = q / 40; x.lineTo(cx - R * 0.94 + 1.88 * R * u, cy + Math.sin(Math.PI * u) * R * 0.34); } x.stroke(); }
    var N = opt.n || 64;
    for (var j = 0; j < N; j++) {
      var uu = 0.05 + 0.9 * (j / N) + (r() - 0.5) * 0.012, bx = cx - R + 2 * R * uu, by = cy + Math.sin(Math.PI * uu) * R * (open ? -0.12 : 0.18), s = (uu - 0.5) * 2;
      var L = R * (0.3 + 0.3 * Math.sin(Math.PI * uu)) * (0.8 + r() * 0.3);
      var ex = bx + s * L * 0.7 + (r() - 0.5) * L * 0.1, ey = by - L * (0.78 - Math.abs(s) * 0.3);
      var mx = bx + s * L * 0.02, my = by - L * 0.72;
      hair(x, bx, by, mx, my, ex, ey, Math.max(1.1, R * 0.022) * (0.8 + r() * 0.4), 'rgba(' + col + ',' + (0.62 + r() * 0.36).toFixed(2) + ')');
    }
    x.restore();
  }

  var A = {
    DPR: DPR, DARK: DARK, LIGHT: LIGHT, LIGHT_UNDER: LIGHT_UNDER, DARK_UNDER: DARK_UNDER,
    fit: fit, squircle: squircle, sqPoint: sqPoint, shapes: shapes, waves: waves,
    mapLines: mapLines, outline: outline, gloss: gloss, strays: strays, lashes: lashes, hair: hair,
    /* treatment cards */
    cards: function () {
      $$('canvas[data-art]').forEach(function (cv) {
        var c = fit(cv), x = c.x, W = c.w, H = c.h, k = cv.dataset.art;
        var o = { x: W * 0.5, y: H * 0.56, width: W * 0.74, progress: 1, seed: k === 'restore' ? 5 : 11, tones: DARK };
        if (k === 'design') { drawBrow(x, o); mapLines(x, o, 'rgba(42,21,25,.38)', '#2A1519', 0.2); }
        if (k === 'restore') { outline(x, o, 'rgba(42,21,25,.4)'); o.count = Math.round(W * 1.7); o.underlay = false; drawBrow(x, o); }
        if (k === 'lash') { lashes(x, W * 0.5, H * 0.74, W * 0.3, { n: 46, seed: 4 }); drawBrow(x, { x: W * 0.5, y: H * 0.34, width: W * 0.6, progress: 1, seed: 11, tones: DARK, count: Math.round(W * 1.1) }); }
      });
    },
    /* the four appointment pictures */
    step: function (cv, k) {
      var c = fit(cv), x = c.x, W = c.w, H = c.h;
      var o = { x: W * 0.5, y: H * 0.54, width: W * 0.7, progress: 1, seed: 7, tones: DARK, count: Math.round(W * 1.9) };
      if (k === 0) { drawBrow(x, o); strays(x, o, 70, 0.75); }
      if (k === 1) { o.count = Math.round(W * 1.5); x.globalAlpha = 0.5; drawBrow(x, o); strays(x, o, 70, 0.6); x.globalAlpha = 1; outline(x, o, 'rgba(42,21,25,.55)'); mapLines(x, o, 'rgba(42,21,25,.42)', '#2A1519', 0.24); }
      if (k === 2) { drawBrow(x, o); outline(x, o, 'rgba(42,21,25,.4)'); strays(x, o, 14, 0.25, 77); }
      if (k === 3) { drawBrow(x, o); gloss(x, o); }
      return o;
    },
    /* hero brow: dark on the powder, turning light where it crosses the wine squircle */
    hero: function (cv, prog, sqEl) {
      var c = fit(cv), x = c.x, w = Math.min(c.w * 0.62, c.h * 3.4);
      var o = { x: c.w * 0.5, y: c.h * 0.48 + w * 0.06, width: w, progress: prog, seed: 7, tones: DARK, underlay: prog >= 1, count: Math.round(w * 2.2) };
      drawBrow(x, o);
      if (sqEl && prog > 0) {
        var a = cv.getBoundingClientRect(), b = sqEl.getBoundingClientRect();
        x.save(); x.beginPath();
        var N = 96; for (var i = 0; i <= N; i++) { var p = sqPoint(i / N * Math.PI * 2, 4.6); x.lineTo(b.left - a.left + p[0] * b.width, b.top - a.top + p[1] * b.height); }
        x.clip(); x.clearRect(0, 0, c.w, c.h);
        drawBrow(x, { x: o.x, y: o.y, width: o.width, progress: prog, seed: 7, tones: LIGHT, under: LIGHT_UNDER, underlay: prog >= 1, count: o.count });
        x.restore();
      }
      return o;
    },
    book: function (cv) {
      var c = fit(cv), w = c.w * 0.92;
      drawBrow(c.x, { x: c.w * 0.5, y: c.h * 0.5 + w * 0.06, width: w, progress: 1, seed: 7, tones: DARK });
    }
  };
  g.HZArt = A;
})(window);
