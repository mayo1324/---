/* Procedural lifted lashes: hundreds of tapered, clumped lashes rising from a lid line.
   drawLashes(ctx, {x, y, width, progress, seed, lift, flip, tones, lower, lid}) draws the eye line with
   the inner corner on the right. lift 0 is a natural droop, 1 is a full lash lift.
   Returns the point on the lid at `progress` (for placing the tweezers). */
(function (g) {
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1e6) / 1e6; }; }
  /* lid line in units of width: inner corner (u=0) at the right, outer corner (u=1) at the left */
  function lid(u) { return [0.5 - u, -0.15 * Math.sin(Math.PI * Math.pow(u, 0.92)) * (1 - 0.12 * u)]; }
  function lower(u) { return [0.5 - u, 0.07 * Math.sin(Math.PI * Math.pow(u, 1.05)) + 0.02 * u]; }
  var cache = {};
  function lashes(seed, count) {
    var key = seed + ':' + count; if (cache[key]) return cache[key];
    var r = rng(seed), list = [], clumps = [], k;
    for (k = 0; k < 40; k++) clumps.push({ u: 0.04 + k * 0.024 + (r() - 0.5) * 0.008, j: (r() - 0.5) * 10, l: 0.85 + r() * 0.3 });
    var tones = [[30, 18, 21], [38, 24, 27], [24, 15, 18], [46, 30, 33]];
    while (list.length < count) {
      var u = r();
      if (u < 0.05 && r() < 0.7) continue;
      if (u > 0.96 && r() < 0.6) continue;
      var c = clumps[Math.min(clumps.length - 1, Math.max(0, Math.round((u - 0.04) / 0.024)))];
      var fine = r() < 0.22;
      list.push({
        u: u, c: c, fine: fine,
        len: (0.07 + 0.13 * Math.sin(Math.PI * Math.min(1, Math.pow(u, 0.75) * 1.05))) * (0.72 + r() * 0.36) * (fine ? 0.7 : 1) * c.l,
        ang: (r() - 0.5) * 9, w: fine ? 0.0011 : 0.0019 + r() * 0.0011,
        tone: tones[(r() * tones.length) | 0], a: fine ? 0.45 + r() * 0.25 : 0.78 + r() * 0.22, pull: 0.45 + r() * 0.35, off: (r() - 0.5) * 0.006
      });
    }
    list.sort(function (a, b) { return a.u - b.u; });
    var low = [];
    for (k = 0; k < Math.round(count * 0.32); k++) { var uu = 0.12 + r() * 0.84; low.push({ u: uu, len: (0.018 + 0.03 * Math.sin(Math.PI * uu)) * (0.6 + r() * 0.6), ang: (r() - 0.5) * 16, a: 0.25 + r() * 0.35, w: 0.0008 + r() * 0.0006 }); }
    cache[key] = { up: list, low: low }; return cache[key];
  }
  function rot(v, deg) { var a = deg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); return [v[0] * c - v[1] * s, v[0] * s + v[1] * c]; }
  function taper(ctx, P, r, m, e, w, W) {
    var S = 7, L = [], R = [], k;
    for (k = 0; k <= S; k++) {
      var s = k / S, q = 1 - s;
      var x = q * q * r[0] + 2 * q * s * m[0] + s * s * e[0], y = q * q * r[1] + 2 * q * s * m[1] + s * s * e[1];
      var gx = 2 * q * (m[0] - r[0]) + 2 * s * (e[0] - m[0]), gy = 2 * q * (m[1] - r[1]) + 2 * s * (e[1] - m[1]), gl = Math.hypot(gx, gy) || 1;
      var prof = s < 0.15 ? 0.7 + 0.3 * (s / 0.15) : Math.pow(1 - (s - 0.15) / 0.85, 1.15);
      var ww = w * prof;
      L.push(P(x - gy / gl * ww, y + gx / gl * ww)); R.push(P(x + gy / gl * ww, y - gx / gl * ww));
    }
    ctx.beginPath(); ctx.moveTo(L[0][0], L[0][1]);
    for (k = 1; k <= S; k++) ctx.lineTo(L[k][0], L[k][1]);
    for (k = S; k >= 0; k--) ctx.lineTo(R[k][0], R[k][1]);
    ctx.closePath(); ctx.fill();
  }
  function drawLashes(ctx, o) {
    var W = o.width, X = o.x, Y = o.y, prog = o.progress == null ? 1 : o.progress, flip = o.flip ? -1 : 1;
    var lift = o.lift == null ? 1 : o.lift;
    var set = lashes(o.seed || 5, o.count || Math.max(80, Math.round(W * 0.42)));
    function P(px, py) { return [X + px * W * flip, Y + py * W]; }
    function col(t, a) { return 'rgba(' + t[0] + ',' + t[1] + ',' + t[2] + ',' + a + ')'; }
    var tones = o.tones;
    ctx.save();
    /* lid line and a faint crease */
    if (o.lid !== false) {
      var lt = tones ? tones[0] : [30, 18, 21];
      ctx.lineCap = 'round';
      ctx.strokeStyle = col(lt, 0.85); ctx.lineWidth = Math.max(1.2, W * 0.006); ctx.beginPath();
      for (var i = 0; i <= 60; i++) { var u = i / 60 * Math.max(prog, 0.0001), p = lid(u), q = P(p[0], p[1]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
      ctx.stroke();
      if (o.lower !== false) {
        ctx.strokeStyle = col(lt, 0.3); ctx.lineWidth = Math.max(1, W * 0.0035); ctx.beginPath();
        for (i = 0; i <= 50; i++) { u = 0.06 + i / 50 * 0.9 * Math.max(prog, 0.0001); p = lower(u); q = P(p[0], p[1]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
        ctx.stroke();
      }
    }
    /* lower lashes, short and soft */
    if (o.lower !== false) set.low.forEach(function (h, n) {
      if (h.u > prog) return;
      var b = lower(h.u), d = rot([-(h.u - 0.5) * 0.6, 1], h.ang + (h.u - 0.4) * 40), L = h.len;
      var e = [b[0] + d[0] * L, b[1] + d[1] * L], m = [b[0] + d[0] * L * 0.5 - 0.004, b[1] + d[1] * L * 0.5];
      ctx.fillStyle = col(tones ? tones[n % tones.length] : [40, 26, 29], h.a); taper(ctx, P, b, m, e, h.w, W);
    });
    /* upper lashes: steeper at the inner corner, sweeping out toward the outer corner */
    var up = set.up;
    for (var j = 0; j < up.length; j++) {
      var h = up[j]; if (h.u > prog) break;
      var fade = Math.min(1, (prog - h.u) / 0.04);
      var b = lid(h.u); b = [b[0], b[1] + 0.004 + h.off];
      var phi = 8 + 52 * Math.pow(h.u, 1.25) + h.ang + h.c.j;
      phi += (1 - lift) * 24;
      var d = rot([0, -1], -phi);
      var L = h.len * (0.82 + 0.18 * lift) * (o.len || 1);
      var curl = lift * (-30 - 14 * h.u) + (1 - lift) * 20;
      var d2 = rot(d, -curl);
      var e = [b[0] + d2[0] * L, b[1] + d2[1] * L];
      /* clumps: lash tips gather toward their clump, the spiky look of a fresh lift */
      var cb = lid(h.c.u), cphi = 8 + 52 * Math.pow(h.c.u, 1.25) + h.c.j + (1 - lift) * 24, cd = rot(rot([0, -1], -cphi), -curl);
      var ce = [cb[0] + cd[0] * L * 1.03, cb[1] + cd[1] * L * 1.03], pull = Math.min(.92, h.pull * 1.25) * (0.35 + 0.65 * lift);
      e = [e[0] + (ce[0] - e[0]) * pull, e[1] + (ce[1] - e[1]) * pull];
      var m = [b[0] + d[0] * L * 0.62, b[1] + d[1] * L * 0.62];
      ctx.fillStyle = col(tones ? tones[j % tones.length] : h.tone, Math.min(1, h.a * fade));
      taper(ctx, P, b, m, e, h.w * (o.weight || 1), W);
    }
    ctx.restore();
    var tp = lid(Math.min(1, Math.max(0, prog))), tip = P(tp[0], tp[1]);
    return { x: tip[0], y: tip[1] };
  }
  g.drawLashes = drawLashes;
  g.lashPoint = function (t, o) { var p = lid(t); return [o.x + p[0] * o.width * (o.flip ? -1 : 1), o.y + p[1] * o.width]; };
})(window);
