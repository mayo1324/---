/* Elian Golan: line art drawn in code. An almond eye whose lashes lift one by one,
   and brows in three techniques: fine microblading strokes, soft powder, and laminated (brushed up).
   drawEye(ctx, o)   o: {x, y, w, lid, lift, open, iris, crease, rgb, alpha, seed}  returns the tip of the lid line.
   drawBrow(ctx, o)  o: {x, y, w, p, style:'blade'|'powder'|'lam', rgb, alpha, seed, flip} */
(function (g) {
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1e6) / 1e6; }; }
  function cl(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function ss(v) { v = cl(v); return v * v * (3 - 2 * v); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function col(rgb, a) { return 'rgba(' + rgb + ',' + a.toFixed(3) + ')'; }

  /* upper lid in eye units: x from -0.5 (inner corner) to 0.5 (outer corner) */
  function lidY(t, open) {
    var s = Math.sin(Math.PI * t), corner = -0.035 * t;
    var closed = 0.075 * s;
    var opened = -0.2 * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.9)), 0.95);
    return corner + lerp(closed, opened, ss(open));
  }
  function lowY(t, open) { return -0.035 * t + 0.105 * Math.pow(Math.sin(Math.PI * t), 1.1) * ss(open); }
  function lidN(t, open) {
    var a = lidY(Math.max(0, t - 0.01), open), b = lidY(Math.min(1, t + 0.01), open);
    var tx = 0.02, ty = b - a, l = Math.hypot(tx, ty); return [ty / l, -tx / l]; /* points up */
  }

  var lashCache = {};
  function lashes(seed, n) {
    var k = seed + ':' + n; if (lashCache[k]) return lashCache[k];
    var r = rng(seed), list = [];
    for (var i = 0; i < n; i++) {
      var t = 0.06 + 0.92 * Math.pow((i + r() * 0.8) / n, 0.92);
      var peak = Math.exp(-Math.pow((t - 0.72) / 0.3, 2));
      list.push({ t: t, len: (0.035 + 0.1 * peak) * (0.8 + r() * 0.35), w: 0.0032 + r() * 0.0022, a: 0.7 + r() * 0.3, j: (r() - 0.5) * 0.25, row: r() < 0.35 ? 1 : 0 });
    }
    lashCache[k] = list; return list;
  }

  function drawEye(x, o) {
    var W = o.w, X = o.x, Y = o.y, rgb = o.rgb || '238,233,226', A = o.alpha == null ? 1 : o.alpha;
    var lid = o.lid == null ? 1 : o.lid, lift = o.lift || 0, open = o.open || 0;
    function P(u, v) { return [X + u * W, Y + v * W]; }
    var lw = Math.max(1, W * 0.0042);
    x.save(); x.lineCap = 'round'; x.lineJoin = 'round';

    /* crease, a whisper above the lid once the eye is open */
    var cr = (o.crease == null ? 1 : o.crease) * ss((open - 0.4) / 0.6);
    if (cr > 0) {
      x.strokeStyle = col(rgb, 0.28 * cr * A); x.lineWidth = lw * 0.7; x.beginPath();
      for (var i = 0; i <= 40; i++) { var t = 0.14 + 0.74 * i / 40, q = P(t - 0.5, lidY(t, open) - 0.07 * Math.sin(Math.PI * t) - 0.012); i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }
      x.stroke();
    }

    /* iris and pupil, held between the lids */
    var ir = (o.iris == null ? 1 : o.iris) * ss((open - 0.35) / 0.65);
    if (ir > 0) {
      x.save(); x.beginPath();
      for (i = 0; i <= 40; i++) { t = i / 40; q = P(t - 0.5, lidY(t, open)); i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }
      for (i = 40; i >= 0; i--) { t = i / 40; q = P(t - 0.5, lowY(t, open)); x.lineTo(q[0], q[1]); }
      x.closePath(); x.clip();
      var c = P(-0.02, -0.035), R = W * 0.125;
      x.strokeStyle = col(rgb, 0.55 * ir * A); x.lineWidth = lw * 0.8;
      x.beginPath(); x.arc(c[0], c[1], R, 0, 7); x.stroke();
      x.strokeStyle = col(rgb, 0.16 * ir * A); x.lineWidth = lw * 0.5;
      for (i = 0; i < 28; i++) { var an = i / 28 * Math.PI * 2; x.beginPath(); x.moveTo(c[0] + Math.cos(an) * R * 0.48, c[1] + Math.sin(an) * R * 0.48); x.lineTo(c[0] + Math.cos(an) * R * 0.92, c[1] + Math.sin(an) * R * 0.92); x.stroke(); }
      x.fillStyle = col(rgb, 0.9 * ir * A); x.beginPath(); x.arc(c[0], c[1], R * 0.4, 0, 7); x.fill();
      x.fillStyle = 'rgba(0,0,0,' + (0.35 * ir * A).toFixed(3) + ')'; x.beginPath(); x.arc(c[0] + R * 0.14, c[1] - R * 0.16, R * 0.1, 0, 7); x.fill();
      x.restore();
    }

    /* lower lid */
    var lo = ss((open - 0.25) / 0.75);
    if (lo > 0) {
      x.strokeStyle = col(rgb, 0.5 * lo * A); x.lineWidth = lw * 0.75; x.beginPath();
      for (i = 0; i <= 40; i++) { t = 0.05 + 0.9 * i / 40; q = P(t - 0.5, lowY(t, open)); i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }
      x.stroke();
    }

    /* upper lid line, drawn up to `lid` */
    x.strokeStyle = col(rgb, A); x.lineWidth = lw; x.beginPath();
    var n = Math.max(2, Math.round(60 * lid));
    for (i = 0; i <= n; i++) { t = lid * i / n; q = P(t - 0.5, lidY(t, open)); i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }
    if (lid > 0) x.stroke();

    /* lashes: hanging down while closed, then lifted and curled, inner to outer */
    var L = lashes(o.seed || 3, o.count || Math.round(Math.min(110, Math.max(36, W * 0.16))));
    for (i = 0; i < L.length; i++) {
      var h = L[i]; if (h.t > lid) continue;
      var grow = cl((lid - h.t) / 0.06);
      var e = ss(lift * 1.8 - h.t * 0.8 - h.row * 0.05);
      var base = P(h.t - 0.5, lidY(h.t, open));
      var side = h.t > 0.5 ? 1 : -1, s = (h.t - 0.5) * 2;
      var thC = 90 - s * 38 + h.j * 30;              /* closed: down and outward */
      var thL = -90 + s * 56 + h.j * 20;             /* lifted: up and outward */
      if (side < 0) thL += 360;
      var th = lerp(thC, thL, e) * Math.PI / 180;
      var curl = lerp(-10 * side, -24 * side * (0.3 + 0.7 * Math.abs(s)), e) * Math.PI / 180;
      var len = h.len * W * grow * lerp(0.82, 1, e) * (h.row ? 0.78 : 1);
      var d1x = Math.cos(th), d1y = Math.sin(th), th2 = th + curl, d2x = Math.cos(th2), d2y = Math.sin(th2);
      var mx = base[0] + d1x * len * 0.55, my = base[1] + d1y * len * 0.55;
      var ex = mx + d2x * len * 0.5, ey = my + d2y * len * 0.5;
      /* tapered: three passes, thinner toward the tip */
      var wv = h.w * W;
      for (var k = 0; k < 3; k++) {
        var f0 = k / 3, f1 = (k + 1) / 3;
        var a0 = bez(base, [mx, my], [ex, ey], f0), a1 = bez(base, [mx, my], [ex, ey], f1);
        x.strokeStyle = col(rgb, h.a * A * (1 - k * 0.18)); x.lineWidth = Math.max(0.5, wv * (1 - k * 0.32));
        x.beginPath(); x.moveTo(a0[0], a0[1]); x.quadraticCurveTo(lerp(a0[0], a1[0], 0.5) + (k === 1 ? 0 : 0), lerp(a0[1], a1[1], 0.5), a1[0], a1[1]); x.stroke();
      }
    }
    x.restore();
    var tp = P(lid - 0.5, lidY(lid, open));
    return { x: tp[0], y: tp[1] };
  }
  function bez(a, b, c, t) { var u = 1 - t; return [u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]; }

  /* brow centre line, head at the left (inner), tail at the right */
  var BC = [[-0.5, 0.02], [-0.32, -0.06], [-0.1, -0.11], [0.12, -0.13], [0.3, -0.1], [0.42, -0.05], [0.5, 0.0]];
  function bc(t) {
    var n = BC.length - 1, f = Math.min(t * n, n - 1e-6), i = Math.floor(f), u = f - i, a = BC[Math.max(0, i - 1)], b = BC[i], c = BC[i + 1], d = BC[Math.min(n, i + 2)];
    function cr(p0, p1, p2, p3) { var u2 = u * u, u3 = u2 * u; return 0.5 * (2 * p1 + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3); }
    return [cr(a[0], b[0], c[0], d[0]), cr(a[1], b[1], c[1], d[1])];
  }
  function bth(t) { return 0.034 + 0.05 * Math.pow(1 - t, 0.8) * (t < 0.08 ? 0.7 + t * 3.7 : 1); }
  var browCache = {};
  function strokes(seed, n, style) {
    var k = seed + ':' + n + style; if (browCache[k]) return browCache[k];
    var r = rng(seed), list = [];
    for (var i = 0; i < n; i++) {
      var t = Math.pow(r(), 0.95), v = (r() - 0.5) * 2;
      var ang, jit = 4;
      if (style === 'lam') { ang = lerp(-82, -58, t); jit = 10; }
      else if (t < 0.16) ang = lerp(-84, -66, t / 0.16);
      else { var u = (t - 0.16) / 0.84; ang = v > 0 ? lerp(-58, -26, u) : lerp(-36, -4, u); }
      list.push({ t: t, v: v, ang: (ang + (r() - 0.5) * jit) * Math.PI / 180, len: (style === 'lam' ? 0.075 : 0.065) * (0.7 + r() * 0.5) * (t > 0.8 ? 1 - (t - 0.8) * 1.6 : 1), bend: (r() - 0.5) * (style === 'lam' ? 0.5 : 0.25), a: 0.55 + r() * 0.45 });
    }
    list.sort(function (a, b) { return a.t - b.t; });
    browCache[k] = list; return list;
  }
  function drawBrow(x, o) {
    var W = o.w, X = o.x, Y = o.y, p = o.p == null ? 1 : o.p, rgb = o.rgb || '238,233,226', A = o.alpha == null ? 1 : o.alpha, fl = o.flip ? -1 : 1;
    function P(u, v) { return [X + u * W * fl, Y + v * W]; }
    x.save(); x.lineCap = 'round';
    if (o.style === 'powder') {
      var r = rng(o.seed || 5), N = Math.round(W * 7);
      for (var i = 0; i < N; i++) {
        var t = r(), v = (r() - 0.5) * 2, c = bc(t), th = bth(t);
        if (t > p) continue;
        var dens = Math.pow(t, 0.6) * (1 - Math.pow(Math.abs(v), 3));
        if (r() > dens * 0.95 + 0.04) continue;
        var q = P(c[0] + (r() - 0.5) * 0.004, c[1] + v * th * 0.5);
        x.fillStyle = col(rgb, (0.25 + r() * 0.5) * A);
        x.beginPath(); x.arc(q[0], q[1], Math.max(0.5, W * (0.0016 + r() * 0.0016)), 0, 7); x.fill();
      }
    } else {
      var L = strokes(o.seed || 5, o.count || Math.round(Math.min(150, W * 0.36)), o.style || 'blade');
      for (i = 0; i < L.length; i++) {
        var s = L[i]; if (s.t > p) break;
        var fade = cl((p - s.t) / 0.04);
        c = bc(s.t); th = bth(s.t);
        var bx = c[0], by = c[1] + s.v * th * 0.5 + th * 0.18;
        var dx = Math.cos(s.ang) * fl, dy = Math.sin(s.ang);
        var a0 = P(bx, by), a2 = P(bx + Math.cos(s.ang) * s.len, by + dy * s.len), a1 = P(bx + Math.cos(s.ang) * s.len * 0.5 - dy * s.len * s.bend * 0.3, by + dy * s.len * 0.5 + Math.cos(s.ang) * s.len * s.bend * 0.3);
        x.strokeStyle = col(rgb, s.a * fade * A); x.lineWidth = Math.max(0.6, W * (o.style === 'lam' ? 0.0042 : 0.0036));
        x.beginPath(); x.moveTo(a0[0], a0[1]); x.quadraticCurveTo(a1[0], a1[1], a2[0], a2[1]); x.stroke();
      }
    }
    x.restore();
    var e = bc(cl(p)); var tp = P(e[0], e[1]); return { x: tp[0], y: tp[1] };
  }
  /* a dashed guide following the brow outline, for the mapping step */
  function browGuide(x, o) {
    var W = o.w, X = o.x, Y = o.y, rgb = o.rgb || '238,233,226', A = o.alpha == null ? 1 : o.alpha, fl = o.flip ? -1 : 1;
    x.save(); x.strokeStyle = col(rgb, 0.5 * A); x.lineWidth = 1; x.setLineDash([3, 4]);
    [-1, 1].forEach(function (sd) {
      x.beginPath();
      for (var i = 0; i <= 50; i++) { var t = i / 50, c = bc(t), th = bth(t); var q = [X + c[0] * W * fl, Y + (c[1] + sd * th * 0.62) * W]; i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1]); }
      x.stroke();
    });
    x.setLineDash([]); x.fillStyle = col(rgb, 0.9 * A);
    [0.0, 0.62, 1].forEach(function (t) { var c = bc(t); x.beginPath(); x.arc(X + c[0] * W * fl, Y + c[1] * W - bth(t) * W * 0.9, Math.max(2, W * 0.008), 0, 7); x.fill(); });
    x.restore();
  }
  g.drawEye = drawEye; g.drawBrowArt = drawBrow; g.browGuide = browGuide; g.eyeLid = function (t, o) { return [o.x + (t - 0.5) * o.w, o.y + lidY(t, o.open || 0) * o.w]; };
})(window);
