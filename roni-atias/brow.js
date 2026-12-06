/* Procedural laminated brow: thousands of tapered hairs combed into a neat shape.
   drawBrow(ctx, {x, y, width, progress, seed, flip, comb}) draws the brow with its head at the right.
   Returns the screen point where the brush is at `progress` (for placing the wand). */
(function (g) {
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1e6) / 1e6; }; }
  var CP = [[1.0, 0.0], [0.82, -0.06], [0.6, -0.105], [0.4, -0.128], [0.22, -0.098], [0.08, -0.03], [-0.02, 0.03]];
  function cr(p0, p1, p2, p3, t) {
    var t2 = t * t, t3 = t2 * t;
    return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
  }
  function center(t) {
    var n = CP.length - 1, f = Math.min(t * n, n - 1e-6), i = Math.floor(f), u = f - i;
    var p0 = CP[Math.max(i - 1, 0)], p1 = CP[i], p2 = CP[i + 1], p3 = CP[Math.min(i + 2, n)];
    return [cr(p0[0], p1[0], p2[0], p3[0], u), cr(p0[1], p1[1], p2[1], p3[1], u)];
  }
  var TH = [[0, 0.135], [0.12, 0.145], [0.4, 0.125], [0.62, 0.1], [0.82, 0.058], [1, 0.01]];
  function thick(t) {
    for (var i = 1; i < TH.length; i++) if (t <= TH[i][0]) { var a = TH[i - 1], b = TH[i], u = (t - a[0]) / (b[0] - a[0]); u = u * u * (3 - 2 * u); return a[1] + (b[1] - a[1]) * u; }
    return 0.01;
  }
  function frame(t) {
    var a = center(Math.max(0, t - 0.004)), b = center(Math.min(1, t + 0.004));
    var tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    // normal pointing "up" (negative y)
    var nx = ty, ny = -tx; if (ny > 0) { nx = -nx; ny = -ny; }
    return { c: center(t), tx: tx, ty: ty, nx: nx, ny: ny };
  }
  var cache = {};
  function hairs(seed, count) {
    var key = seed + ':' + count; if (cache[key]) return cache[key];
    var r = rng(seed), list = [];
    var tones = [[34, 22, 18], [44, 29, 23], [56, 38, 30], [68, 47, 37], [30, 20, 17]];
    while (list.length < count) {
      var t = r();
      if (r() > thick(t) / 0.17 * 0.9 + 0.1) continue; // density follows thickness
      var v = r() - 0.5;
      if (r() < Math.pow(Math.abs(v) * 2, 3) * 0.7) continue; // softer edges
      if (t < 0.06 && r() < (0.06 - t) * 9) continue; // soft blunt head
      var fine = r() < 0.16;
      var tone = tones[(r() * tones.length) | 0];
      // angle from the tangent toward "up": steep at the head, flattening to the tail
      var base = t < 0.1 ? 68 - t * 20 : t < 0.62 ? 66 - (t - 0.1) / 0.52 * 42 : 24 - (t - 0.62) / 0.38 * 20;
      var ang = base + (v < 0 ? -v * 18 : -v * 12) + (r() - 0.5) * 12;
      var len = (t < 0.15 ? 0.055 : t < 0.7 ? 0.078 : 0.07 - (t - 0.7) * 0.08) * (0.75 + r() * 0.5) * (fine ? 0.6 : 1);
      list.push({ t: t, v: v, ang: ang * Math.PI / 180, len: len, w: (fine ? 0.00045 : 0.0007 + r() * 0.0005), tone: fine ? [96, 72, 60] : tone, a: fine ? 0.25 + r() * 0.2 : 0.42 + r() * 0.45, bend: (r() - 0.3) * 0.25 });
    }
    list.sort(function (a, b) { return a.t - b.t; });
    cache[key] = list; return list;
  }

  function drawBrow(ctx, o) {
    var W = o.width, X = o.x, Y = o.y, prog = o.progress == null ? 1 : o.progress, flip = o.flip ? -1 : 1;
    var list = hairs(o.seed || 7, o.count || Math.round(W * 2.1));
    function P(px, py) { return [X + (px - 0.5) * W * flip, Y + py * W]; }
    // soft pigment underlay
    if (o.underlay !== false && prog > 0) {
      /* soft pigment underlay: a shadow cast from a shape drawn far off canvas, so it blurs the same in every browser */
      ctx.save();
      var m = ctx.getTransform ? ctx.getTransform() : { a: 1 }, OFF = 20000;
      ctx.shadowColor = (o.under || 'rgba(52,34,26,') + ((o.under ? 0.22 : 0.1) * Math.min(1, prog * 1.4)) + ')';
      ctx.shadowBlur = Math.max(3, W * 0.012) * m.a;
      ctx.shadowOffsetX = OFF * m.a;
      ctx.fillStyle = '#000';
      ctx.beginPath();
      var n = 60, k, f, h, q;
      for (k = 0; k <= n; k++) { f = frame(k / n * prog); h = thick(k / n * prog) * 0.42; q = P(f.c[0] + f.nx * h, f.c[1] + f.ny * h); q[0] -= OFF; k ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
      for (k = n; k >= 0; k--) { f = frame(k / n * prog); h = thick(k / n * prog) * 0.42; q = P(f.c[0] - f.nx * h, f.c[1] - f.ny * h); q[0] -= OFF; ctx.lineTo(q[0], q[1]); }
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }
    ctx.save();
    for (var i = 0; i < list.length; i++) {
      var hr = list[i];
      if (hr.t > prog) break;
      var fade = Math.min(1, (prog - hr.t) / 0.03);
      var fr = frame(hr.t), th = thick(hr.t);
      var rx = fr.c[0] + fr.nx * hr.v * th, ry = fr.c[1] + fr.ny * hr.v * th;
      var ca = Math.cos(hr.ang), sa = Math.sin(hr.ang);
      var dx = ca * fr.tx + sa * fr.nx, dy = ca * fr.ty + sa * fr.ny;
      var L = hr.len;
      if (o.comb) { /* lamination: every hair brushed up and slightly back toward the tail */
        var cb = o.comb * 0.72, ux = -0.32, uy = -0.95;
        dx = dx * (1 - cb) + ux * cb; dy = dy * (1 - cb) + uy * cb;
        var dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl; L *= 1 + 0.22 * o.comb;
      }
      var ex = rx + dx * L, ey = ry + dy * L;
      var mx = rx + dx * L * 0.5 + fr.tx * L * hr.bend, my = ry + dy * L * 0.5 + fr.ty * L * hr.bend;
      // tapered hair: thin root, fullest near a quarter of its length, fine tip
      var wpx = hr.w * W, S = 6, left = [], right = [];
      for (var k = 0; k <= S; k++) {
        var s = k / S, u = 1 - s;
        var qx = u * u * rx + 2 * u * s * mx + s * s * ex, qy = u * u * ry + 2 * u * s * my + s * s * ey;
        var gx = 2 * u * (mx - rx) + 2 * s * (ex - mx), gy = 2 * u * (my - ry) + 2 * s * (ey - my), gl = Math.hypot(gx, gy) || 1;
        var prof = s < 0.22 ? 0.45 + 0.55 * (s / 0.22) : Math.pow(1 - (s - 0.22) / 0.78, 0.9);
        var ww = wpx * prof / W;
        var nx2 = -gy / gl * ww, ny2 = gx / gl * ww;
        left.push(P(qx + nx2, qy + ny2)); right.push(P(qx - nx2, qy - ny2));
      }
      var tn = o.tones ? o.tones[i % o.tones.length] : hr.tone; if (o.tones && hr.tone[0] > 90) tn = o.tones[o.tones.length - 1];
      ctx.fillStyle = 'rgba(' + tn[0] + ',' + tn[1] + ',' + tn[2] + ',' + (Math.min(1, hr.a * fade * (o.tones ? 1.4 : 1))) + ')';
      ctx.beginPath();
      ctx.moveTo(left[0][0], left[0][1]);
      for (k = 1; k <= S; k++) ctx.lineTo(left[k][0], left[k][1]);
      for (k = S; k >= 0; k--) ctx.lineTo(right[k][0], right[k][1]);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    var fp = frame(Math.min(1, Math.max(0, prog)));
    var tip = P(fp.c[0], fp.c[1]);
    return { x: tip[0], y: tip[1] };
  }
  g.drawBrow = drawBrow;
  g.browPoint = function (t, o) { var f = frame(t); return [o.x + (f.c[0] - 0.5) * o.width * (o.flip ? -1 : 1), o.y + f.c[1] * o.width]; };
})(window);
