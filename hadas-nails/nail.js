/* Procedural almond nail: a glossy gel coat laid down in hundreds of fine brush strokes.
   drawNail(ctx, {x, y, len, width, angle, progress, seed, ink, light, french, bare, gloss, shadow})
     x, y      the middle of the cuticle line, in canvas pixels
     len       nail length; width is the nail width (defaults to len * .5)
     angle     radians, 0 points straight up
     progress  how much of the nail is painted, from the cuticle (0) to the tip (1)
     ink       polish colour as [r,g,b]; light is the highlight colour
     french    paint only the tip, behind a smile line
     bare      draw the unpainted nail plate (otherwise only the painted part shows)
   Returns the screen point where the brush is at `progress` (for placing the brush in the intro).
   Only the two brand colours are used: every tone is a blend of ink and light. */
(function (g) {
  function rng(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1e6) / 1e6; }; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rgba(c, a) { return 'rgba(' + Math.round(c[0]) + ',' + Math.round(c[1]) + ',' + Math.round(c[2]) + ',' + a.toFixed(3) + ')'; }
  var INK = [42, 20, 24], LIGHT = [244, 233, 234];

  /* half width of the almond at v (0 cuticle, 1 tip), as a share of the half width */
  function hw(v) {
    if (v < 0.5) return 0.94 + 0.06 * Math.sin(Math.min(1, v / 0.12) * Math.PI / 2) - 0.03 * v;
    var t = (v - 0.5) / 0.5;
    return 0.955 * Math.pow(Math.max(0, 1 - Math.pow(t, 1.9)), 0.62);
  }
  /* the cuticle is a soft U: the middle sits lower than the sides */
  function cut(u) { return 0.2 * (1 - Math.sqrt(Math.max(0, 1 - u * u * 0.985))); }
  function smile(u) { return 0.6 + 0.13 * (1 - u * u); }

  function shape(ctx, P, vMax) {
    var n = 48, i, v, u;
    ctx.beginPath();
    for (i = 0; i <= n; i++) { u = -1 + 2 * i / n; var p = P(u * hw(cut(u)), cut(u)); i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]); }
    for (i = 0; i <= n; i++) { v = cut(1) + (vMax - cut(1)) * i / n; var q = P(hw(v), v); ctx.lineTo(q[0], q[1]); }
    for (i = n; i >= 0; i--) { v = cut(1) + (vMax - cut(1)) * i / n; var r = P(-hw(v), v); ctx.lineTo(r[0], r[1]); }
    ctx.closePath();
  }

  function drawNail(ctx, o) {
    var L = o.len, Wd = (o.width || L * 0.5) / 2, a = o.angle || 0, prog = o.progress == null ? 1 : o.progress;
    var ink = o.ink || INK, lt = o.light || LIGHT, r = rng(o.seed || 3);
    var ca = Math.cos(a), sa = Math.sin(a);
    /* local (u across, v along) to canvas */
    function P(u, v) { var lx = u * Wd, ly = -v * L; return [o.x + lx * ca - ly * sa, o.y + lx * sa + ly * ca]; }

    ctx.save();
    /* soft contact shadow under the nail */
    if (o.shadow !== false) {
      ctx.save();
      ctx.shadowColor = rgba(ink, 0.22); ctx.shadowBlur = L * 0.12; ctx.shadowOffsetY = L * 0.05;
      shape(ctx, P, 1); ctx.fillStyle = rgba(o.bare === false ? lt : mix(lt, ink, 0.05), o.bare === false ? 0.01 : 1); ctx.fill();
      ctx.restore();
    }
    shape(ctx, P, 1); ctx.clip();

    /* bare plate: a pale, slightly translucent nail */
    if (o.bare !== false) {
      var gb = ctx.createLinearGradient(P(-1, 0.5)[0], P(-1, 0.5)[1], P(1, 0.5)[0], P(1, 0.5)[1]);
      gb.addColorStop(0, rgba(mix(lt, ink, 0.2), 1)); gb.addColorStop(0.45, rgba(mix(lt, ink, 0.07), 1)); gb.addColorStop(1, rgba(mix(lt, ink, 0.24), 1));
      ctx.fillStyle = gb; ctx.fillRect(-1e4, -1e4, 2e4, 2e4);
      /* lunula and free edge */
      ctx.fillStyle = rgba(lt, 0.45); ctx.beginPath();
      for (var k = 0; k <= 30; k++) { var uu = -0.7 + 1.4 * k / 30, pp = P(uu, cut(uu) + 0.1 * Math.sqrt(1 - Math.pow(uu / 0.7, 2))); k ? ctx.lineTo(pp[0], pp[1]) : ctx.moveTo(pp[0], pp[1]); }
      ctx.fill();
    }

    /* painted area: from the cuticle up to `prog`, or the tip only for a french */
    if (prog > 0) {
      ctx.save();
      ctx.beginPath();
      var n = 40, i, u, v;
      if (o.french) {
        for (i = 0; i <= n; i++) { u = -1.2 + 2.4 * i / n; var sp = P(u, smile(Math.max(-1, Math.min(1, u)))); i ? ctx.lineTo(sp[0], sp[1]) : ctx.moveTo(sp[0], sp[1]); }
        var t1 = P(1.2, 1.2), t2 = P(-1.2, 1.2); ctx.lineTo(t1[0], t1[1]); ctx.lineTo(t2[0], t2[1]);
      } else {
        var top = Math.min(1.02, prog * 1.04);
        for (i = 0; i <= n; i++) { u = -1.2 + 2.4 * i / n; var ep = P(u, top - 0.035 * (1 - u * u) + (prog >= 1 ? 0.2 : 0)); i ? ctx.lineTo(ep[0], ep[1]) : ctx.moveTo(ep[0], ep[1]); }
        var b1 = P(1.2, -0.2), b2 = P(-1.2, -0.2); ctx.lineTo(b1[0], b1[1]); ctx.lineTo(b2[0], b2[1]);
      }
      ctx.closePath(); ctx.clip();
      /* the C curve: darker at the side walls, fuller in the middle */
      var gp = ctx.createLinearGradient(P(-1, 0.5)[0], P(-1, 0.5)[1], P(1, 0.5)[0], P(1, 0.5)[1]);
      gp.addColorStop(0, rgba(mix(ink, [0, 0, 0], 0.25), 1)); gp.addColorStop(0.32, rgba(mix(ink, lt, 0.1), 1));
      gp.addColorStop(0.58, rgba(ink, 1)); gp.addColorStop(1, rgba(mix(ink, [0, 0, 0], 0.35), 1));
      ctx.fillStyle = gp; ctx.fillRect(-1e4, -1e4, 2e4, 2e4);
      /* brush strokes: hundreds of fine streaks running along the nail */
      var N = o.strokes || Math.round(L * 1.6);
      for (i = 0; i < N; i++) {
        var su = -1 + 2 * r(), lift = r() < 0.5, v0 = r() * 0.3, v1 = 0.6 + r() * 0.5, bend = (r() - 0.5) * 0.12;
        var c0 = P(su, v0), c1 = P(su + bend, (v0 + v1) / 2), c2 = P(su + bend * 0.3, v1);
        ctx.strokeStyle = rgba(lift ? mix(ink, lt, 0.35) : mix(ink, [0, 0, 0], 0.4), (0.03 + r() * 0.05) * (o.texture == null ? 1 : o.texture));
        ctx.lineWidth = Wd * (0.012 + r() * 0.03);
        ctx.beginPath(); ctx.moveTo(c0[0], c0[1]); ctx.quadraticCurveTo(c1[0], c1[1], c2[0], c2[1]); ctx.stroke();
      }
      /* wet leading edge while painting */
      if (prog < 1 && !o.french) {
        var e0 = P(0, prog * 1.04 - 0.08), e1 = P(0, prog * 1.04);
        var ge = ctx.createLinearGradient(e0[0], e0[1], e1[0], e1[1]);
        ge.addColorStop(0, rgba(lt, 0)); ge.addColorStop(1, rgba(lt, 0.22));
        ctx.fillStyle = ge; ctx.fillRect(-1e4, -1e4, 2e4, 2e4);
      }
      ctx.restore();
    }

    /* gloss: a long soft window reflection, a crisp highlight and a rim light */
    if (o.gloss !== false && (prog > 0.3 || o.bare !== false)) {
      var gA = o.french ? 0.75 : Math.min(1, prog * 1.2);
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      var h0 = P(-0.42, 0.14), h1 = P(-0.42, 0.86);
      var hg = ctx.createLinearGradient(P(-0.75, 0.5)[0], P(-0.75, 0.5)[1], P(-0.1, 0.5)[0], P(-0.1, 0.5)[1]);
      hg.addColorStop(0, rgba(lt, 0)); hg.addColorStop(0.45, rgba(lt, 0.42 * gA)); hg.addColorStop(0.6, rgba(lt, 0.5 * gA)); hg.addColorStop(1, rgba(lt, 0));
      ctx.strokeStyle = hg; ctx.lineCap = 'round'; ctx.lineWidth = Wd * 0.34;
      ctx.beginPath(); ctx.moveTo(h0[0], h0[1]); var hm = P(-0.5, 0.5); ctx.quadraticCurveTo(hm[0], hm[1], h1[0], h1[1]); ctx.stroke();
      ctx.lineWidth = Wd * 0.07; ctx.strokeStyle = rgba([255, 255, 255], 0.75 * gA);
      var s0 = P(-0.4, 0.22), s1 = P(-0.44, 0.52); ctx.beginPath(); ctx.moveTo(s0[0], s0[1]); ctx.lineTo(s1[0], s1[1]); ctx.stroke();
      var d0 = P(0.38, 0.2); ctx.fillStyle = rgba([255, 255, 255], 0.55 * gA); ctx.beginPath(); ctx.ellipse(d0[0], d0[1], Wd * 0.07, Wd * 0.04, a, 0, 7); ctx.fill();
      ctx.lineWidth = Wd * 0.05; ctx.strokeStyle = rgba(lt, 0.28 * gA); ctx.beginPath();
      for (var j = 0; j <= 30; j++) { var vv = 0.12 + 0.8 * j / 30, rp = P(hw(vv) * 0.9, vv); j ? ctx.lineTo(rp[0], rp[1]) : ctx.moveTo(rp[0], rp[1]); }
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    /* fine edge and cuticle line */
    ctx.save();
    shape(ctx, P, 1); ctx.lineWidth = Math.max(0.6, L * 0.004); ctx.strokeStyle = rgba(ink, o.bare === false && prog <= 0 ? 0.0 : 0.22); ctx.stroke();
    ctx.restore();
    var tip = P(0, Math.min(1, prog * 1.04));
    return { x: tip[0], y: tip[1] };
  }

  /* a fan of nails, like swatches held in a hand */
  function drawFan(ctx, o) {
    var n = o.count || 5, spread = o.spread || 0.62, out = null;
    for (var i = 0; i < n; i++) {
      var t = n === 1 ? 0 : i / (n - 1) - 0.5, a = t * spread + (o.angle || 0);
      var lf = 1 - Math.abs(t) * (o.taper == null ? 0.38 : o.taper);
      var px = o.x + Math.sin(a) * o.radius, py = o.y - Math.cos(a) * o.radius + Math.abs(t) * o.len * 0.18;
      var p = o.progress == null ? 1 : Math.max(0, Math.min(1, o.progress * n - i));
      var r = drawNail(ctx, Object.assign({}, o, { x: px, y: py, len: o.len * lf, width: o.len * lf * (o.ratio || 0.5), angle: a, progress: p, seed: (o.seed || 3) + i * 7, french: o.frenchAt ? o.frenchAt.indexOf(i) > -1 : o.french }));
      if (p > 0 && p < 1) out = r;
    }
    return out;
  }
  g.drawNail = drawNail;
  g.drawFan = drawFan;
})(window);
