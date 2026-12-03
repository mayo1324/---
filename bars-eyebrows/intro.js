/* Opening sequence: a realistic brow-mascara bottle turns into view, the cap
   unscrews, the wand comes out and paints a pigment stroke, gold dust lifts,
   then the curtain rises on the page. Skippable; skipped for reduced motion. */
(function () {
  var root = document.documentElement;
  var intro = document.getElementById('intro');
  var site = document.getElementById('site');
  if (!intro || intro.hidden) return;

  var S = window.BarSound;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var finished = false, stopLoop = null, tl = null;

  function finish(fast) {
    if (finished) return;
    finished = true;
    intro.classList.add('is-leaving');
    if (fast) intro.classList.add('is-fast');
    root.classList.remove('is-intro');
    if (site) site.removeAttribute('inert');
    window.dispatchEvent(new CustomEvent('intro:leave'));
    setTimeout(function () {
      intro.hidden = true;
      if (stopLoop) stopLoop();
      window.dispatchEvent(new CustomEvent('intro:done'));
    }, fast ? 550 : 1300);
  }
  window.BarIntro = { finish: finish };

  document.getElementById('intro-skip').addEventListener('click', function (e) {
    e.stopPropagation();
    if (S) S.tap();
    finish(true);
  });
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !finished) finish(true); });

  function webgl() {
    try { var c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
    catch (e) { return false; }
  }

  if (reduce || !window.THREE || !window.gsap || !webgl()) {
    window.__introLive = true;
    setTimeout(function () { finish(true); }, reduce ? 300 : 600);
    return;
  }

  window.__introLive = true;
  intro.classList.add('is-live');
  setTimeout(function () { finish(false); }, 12000); // failsafe

  var fontsReady = (document.fonts && document.fonts.load)
    ? Promise.all([
        document.fonts.load('400 120px "Pinyon Script"'),
        document.fonts.load('600 40px "Unbounded"')
      ]).catch(function () {})
    : Promise.resolve();
  var timeout = new Promise(function (r) { setTimeout(r, 1200); });
  Promise.race([fontsReady, timeout]).then(function () {
    try { build(); } catch (err) { if (window.console) console.warn(err); finish(true); }
  });

  function build() {
    var T = window.THREE;
    var glCanvas = document.getElementById('intro-gl');
    var smear = document.getElementById('intro-smear');
    var W = innerWidth, H = innerHeight, DPR = Math.min(window.devicePixelRatio || 1, 2);
    var mobile = W < 700;

    var renderer = new T.WebGLRenderer({ canvas: glCanvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(DPR);
    renderer.setSize(W, H, false);
    renderer.outputEncoding = T.sRGBEncoding;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;

    var scene = new T.Scene();
    var camera = new T.PerspectiveCamera(mobile ? 38 : 30, W / H, 0.1, 100);
    camera.position.set(0, 0.4, mobile ? 17 : 15);
    var look = new T.Vector3(0, 0.1, 0);

    function lin(hex) { return new T.Color(hex).convertSRGBToLinear(); }

    /* studio environment for reflections: soft boxes around a dark room */
    var pm = new T.PMREMGenerator(renderer);
    var env = new T.Scene();
    env.add(new T.Mesh(new T.BoxGeometry(30, 30, 30), new T.MeshBasicMaterial({ color: lin(0x1d1613), side: T.BackSide })));
    function box(w, h, x, y, z, hex, k) {
      var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: lin(hex).multiplyScalar(k), side: T.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m);
    }
    box(10, 3, 0, 9, 3, 0xffffff, 3.2);
    box(2.2, 12, -9, 1, 4, 0xfff3e6, 2.6);
    box(1.4, 12, 9, 1, 2, 0xF9F2E4, 1.6);
    box(8, 2, 0, -4, 9, 0xA8836C, 1.2);
    box(3, 8, 6, 2, -8, 0xA8836C, 1.4);
    scene.environment = pm.fromScene(env, 0.04).texture;

    scene.add(new T.AmbientLight(0xffffff, 0.18));
    var key = new T.DirectionalLight(0xfff0e2, 1.7); key.position.set(3, 5, 6); scene.add(key);
    var rim = new T.DirectionalLight(lin(0xD8B898), 1.6); rim.position.set(-5, 3, -4); scene.add(rim);
    var fill = new T.PointLight(lin(0xA8836C), 0.8, 20); fill.position.set(-3, -1, 4); scene.add(fill);

    /* ---------- materials ---------- */
    var bodyMat = new T.MeshPhysicalMaterial({ color: lin(0x4A3A34), metalness: 0.35, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 });
    var capMat = new T.MeshPhysicalMaterial({ color: lin(0x55433C), metalness: 0.5, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.06 });
    var ringMat = new T.MeshPhysicalMaterial({ color: lin(0xC9A584), metalness: 1, roughness: 0.18 });
    var stemMat = new T.MeshPhysicalMaterial({ color: lin(0x2E2420), metalness: 0.6, roughness: 0.28, clearcoat: 0.6 });
    var bristleMat = new T.MeshStandardMaterial({ color: lin(0x3a2a22), roughness: 0.65, metalness: 0.05 });
    var pigmentMat = new T.MeshStandardMaterial({ color: lin(0x77574A), roughness: 0.55, metalness: 0.15 });

    function lathe(pts, seg) {
      return new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), seg || 128);
    }

    var floatG = new T.Group(); scene.add(floatG);
    var bottle = new T.Group(); floatG.add(bottle);

    /* body: rounded base, straight wall, shoulder into a threaded neck */
    var body = new T.Mesh(lathe([[0, 0], [0.34, 0], [0.41, 0.015], [0.44, 0.06], [0.445, 0.14], [0.445, 1.7], [0.43, 1.735], [0.24, 1.75], [0.2, 1.77], [0.2, 2.2], [0, 2.2]]), bodyMat);
    bottle.add(body);
    var ring = new T.Mesh(new T.CylinderGeometry(0.449, 0.449, 0.028, 128, 1, true), ringMat);
    ring.position.y = 1.712; bottle.add(ring);

    /* printed label */
    var lc = document.createElement('canvas'); lc.width = 820; lc.height = 1000;
    var g = lc.getContext('2d');
    g.clearRect(0, 0, lc.width, lc.height);
    g.save();
    g.translate(lc.width / 2, lc.height / 2);
    g.rotate(-Math.PI / 2);
    g.textAlign = 'center';
    g.fillStyle = '#F9F2E4';
    g.font = '400 250px "Pinyon Script", "Snell Roundhand", cursive';
    g.fillText('Bar', -40, 30);
    g.fillStyle = '#C9A584';
    g.font = '600 46px "Unbounded", "Arial Black", sans-serif';
    var word = 'EYEBROWS', sp = 22, wsum = 0, i;
    for (i = 0; i < word.length; i++) wsum += g.measureText(word[i]).width + sp;
    var x0 = -wsum / 2 - 40;
    g.textAlign = 'left';
    for (i = 0; i < word.length; i++) { g.fillText(word[i], x0, 130); x0 += g.measureText(word[i]).width + sp; }
    g.fillStyle = 'rgba(249,242,228,.6)';
    g.font = '400 24px "Unbounded", sans-serif';
    g.textAlign = 'center';
    g.fillText('BROW  ·  LASH  ·  STUDIO', -40, 190);
    g.strokeStyle = 'rgba(201,165,132,.8)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(-330, -170); g.lineTo(250, -170); g.stroke();
    g.restore();
    var ltex = new T.CanvasTexture(lc);
    ltex.encoding = T.sRGBEncoding;
    ltex.anisotropy = renderer.capabilities.getMaxAnisotropy();
    var labelMat = new T.MeshStandardMaterial({ map: ltex, transparent: true, roughness: 0.4, metalness: 0.25, polygonOffset: true, polygonOffsetFactor: -2 });
    var label = new T.Mesh(new T.CylinderGeometry(0.4465, 0.4465, 1.36, 96, 1, true, -0.38 * Math.PI, 0.76 * Math.PI), labelMat);
    label.position.y = 0.9; bottle.add(label);

    /* cap with the wand attached, as on a real brow mascara */
    var cap = new T.Group(); cap.position.y = 1.735; bottle.add(cap);
    var capShell = new T.Mesh(lathe([[0, 0], [0.446, 0], [0.446, 1.02], [0.44, 1.08], [0.41, 1.12], [0.3, 1.14], [0, 1.14]]), capMat);
    cap.add(capShell);
    var capRing = new T.Mesh(new T.CylinderGeometry(0.449, 0.449, 0.02, 128, 1, true), ringMat);
    capRing.position.y = 0.012; cap.add(capRing);
    var plug = new T.Mesh(new T.CylinderGeometry(0.19, 0.17, 0.42, 48), stemMat);
    plug.position.y = -0.2; cap.add(plug);
    var stem = new T.Mesh(new T.CylinderGeometry(0.032, 0.026, 1.25, 32), stemMat);
    stem.position.y = -0.95; cap.add(stem);
    var core = new T.Mesh(new T.CylinderGeometry(0.02, 0.014, 0.52, 16), stemMat);
    core.position.y = -1.82; cap.add(core);

    /* spoolie brush: instanced bristles on a golden-angle helix, tapered at both ends */
    var NB = mobile ? 520 : 900;
    var bGeo = new T.BoxGeometry(1, 0.011, 0.011); bGeo.translate(0.5, 0, 0);
    var bristles = new T.InstancedMesh(bGeo, bristleMat, NB);
    var tips = new T.InstancedMesh(new T.SphereGeometry(0.014, 6, 6), pigmentMat, NB);
    var dummy = new T.Object3D(), tipD = new T.Object3D();
    for (i = 0; i < NB; i++) {
      var u = i / NB, y = -1.58 - u * 0.48, a = i * 2.39996;
      var r = 0.03 + 0.085 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.05)), 0.55);
      dummy.position.set(0, y, 0);
      dummy.rotation.set(0, -a, (Math.random() - 0.5) * 0.25);
      dummy.scale.set(r, 1, 1);
      dummy.updateMatrix(); bristles.setMatrixAt(i, dummy.matrix);
      tipD.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
      tipD.scale.setScalar(0.6 + Math.random() * 0.8);
      tipD.updateMatrix(); tips.setMatrixAt(i, tipD.matrix);
    }
    cap.add(bristles); cap.add(tips);

    /* contact shadow */
    var sc = document.createElement('canvas'); sc.width = sc.height = 256;
    var sg = sc.getContext('2d'), grd = sg.createRadialGradient(128, 128, 0, 128, 128, 128);
    grd.addColorStop(0, 'rgba(10,6,4,.55)'); grd.addColorStop(1, 'rgba(10,6,4,0)');
    sg.fillStyle = grd; sg.fillRect(0, 0, 256, 256);
    var shadow = new T.Mesh(new T.PlaneGeometry(2.4, 0.9), new T.MeshBasicMaterial({ map: new T.CanvasTexture(sc), transparent: true, depthWrite: false }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = -0.005; bottle.add(shadow);

    /* gold dust */
    var NP = mobile ? 160 : 320;
    var pGeo = new T.BufferGeometry(), pPos = new Float32Array(NP * 3), pVel = [];
    for (i = 0; i < NP; i++) { pVel.push(new T.Vector3()); pPos[i * 3 + 1] = -99; }
    pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3));
    var dc = document.createElement('canvas'); dc.width = dc.height = 64;
    var dg = dc.getContext('2d'), dgr = dg.createRadialGradient(32, 32, 0, 32, 32, 32);
    dgr.addColorStop(0, 'rgba(255,240,220,1)'); dgr.addColorStop(0.35, 'rgba(216,184,152,.8)'); dgr.addColorStop(1, 'rgba(168,131,108,0)');
    dg.fillStyle = dgr; dg.fillRect(0, 0, 64, 64);
    var pMat = new T.PointsMaterial({ size: 0.07, map: new T.CanvasTexture(dc), transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0 });
    var dust = new T.Points(pGeo, pMat); scene.add(dust);
    var dustOn = false;
    function burst(origin) {
      for (var k = 0; k < NP; k++) {
        pPos[k * 3] = origin.x + (Math.random() - 0.5) * 0.3;
        pPos[k * 3 + 1] = origin.y + (Math.random() - 0.5) * 0.3;
        pPos[k * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.3;
        pVel[k].set((Math.random() - 0.5) * 2.2, Math.random() * 1.6 + 0.2, (Math.random() - 0.5) * 1.6).multiplyScalar(0.018);
      }
      pGeo.attributes.position.needsUpdate = true;
      dustOn = true;
      gsap.fromTo(pMat, { opacity: 0 }, { opacity: 1, duration: 0.25 });
      gsap.to(pMat, { opacity: 0, duration: 1.8, delay: 0.9, onComplete: function () { dustOn = false; } });
    }

    bottle.position.set(0, -1.45, 0);
    bottle.scale.setScalar(mobile ? 0.82 : 1);

    /* ---------- pigment smear (2D, behind the bottle) ---------- */
    var sx = smear.getContext('2d');
    var bristleLines = [];
    function sizeSmear() {
      smear.width = Math.round(W * DPR); smear.height = Math.round(H * DPR);
      sx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    sizeSmear();
    (function makeBristles() {
      var cols = ['#4A3A34', '#5c473e', '#77574A', '#A8836C', '#8a6a58', '#3b2e29'];
      for (var k = 0; k < 360; k++) {
        var gy = 0; for (var q = 0; q < 4; q++) gy += Math.random(); gy = (gy / 4 - 0.5) * 2;
        bristleLines.push({
          y: gy, w: 0.8 + Math.random() * 4.2, a: 0.12 + Math.random() * 0.4,
          c: cols[(Math.random() * cols.length) | 0], s: Math.random() * 0.3, e: Math.random() * 0.22,
          ph: Math.random() * 6.28, amp: 1 + Math.random() * 4, gap: Math.random() < 0.3 ? Math.random() : -1
        });
      }
    })();
    var glints = [];
    for (i = 0; i < 140; i++) glints.push({ x: Math.random(), y: (Math.random() - 0.5) * 1.6, r: Math.random() * 1.4 + 0.3, a: Math.random() });
    var sm = { on: false, x0: 0, y0: 0, x1: 0 };
    var tipV = new T.Vector3();
    function tipScreen() {
      cap.updateMatrixWorld(true);
      tipV.set(0, -1.82, 0); cap.localToWorld(tipV); tipV.project(camera);
      return { x: (tipV.x + 1) / 2 * W, y: (1 - tipV.y) / 2 * H };
    }
    function drawSmear() {
      sx.clearRect(0, 0, W, H);
      if (!sm.on) return;
      var L = sm.x0 - sm.x1;
      if (L < 2) return;
      var hh = Math.min(H * 0.15, 130), cy = sm.y0, xR = sm.x0;
      sx.save();
      sx.lineCap = 'round';
      // soft body of pigment
      var body = sx.createLinearGradient(0, cy - hh, 0, cy + hh);
      body.addColorStop(0, 'rgba(119,87,74,0)'); body.addColorStop(0.5, 'rgba(119,87,74,.75)'); body.addColorStop(1, 'rgba(119,87,74,0)');
      sx.fillStyle = body;
      sx.beginPath();
      sx.moveTo(xR, cy - hh * 0.35);
      sx.bezierCurveTo(xR - L * 0.3, cy - hh * 0.95, xR - L * 0.7, cy - hh * 0.8, xR - L, cy - hh * 0.25);
      sx.lineTo(xR - L, cy + hh * 0.3);
      sx.bezierCurveTo(xR - L * 0.7, cy + hh * 0.85, xR - L * 0.3, cy + hh * 0.9, xR, cy + hh * 0.3);
      sx.closePath(); sx.fill();
      for (var k = 0; k < bristleLines.length; k++) {
        var b = bristleLines[k];
        var len = L * (1 - b.e) - L * b.s * 0.3;
        if (len <= 0) continue;
        var by = b.y * hh;
        sx.strokeStyle = b.c; sx.globalAlpha = b.a; sx.lineWidth = b.w;
        sx.beginPath();
        var steps = 30, first = true;
        for (var t = 0; t <= steps; t++) {
          var f = t / steps;
          if (b.gap > 0 && Math.abs(f - b.gap) < 0.035) { first = true; continue; }
          var xx = xR - L * b.s * 0.3 - len * f;
          var env = 0.86 + 0.14 * Math.sin(Math.PI * f);
          var yy = cy + by * env + Math.sin(f * 7 + b.ph) * b.amp;
          if (first) { sx.moveTo(xx, yy); first = false; } else sx.lineTo(xx, yy);
        }
        sx.stroke();
      }
      sx.globalAlpha = 1;
      for (k = 0; k < glints.length; k++) {
        var gl = glints[k];
        sx.fillStyle = 'rgba(255,236,210,' + (0.2 + gl.a * 0.6) + ')';
        sx.beginPath(); sx.arc(xR - L * gl.x, cy + gl.y * hh * 0.7, gl.r, 0, 6.283); sx.fill();
      }
      sx.restore();
    }

    /* ---------- render loop ---------- */
    var running = true, t0 = performance.now(), pct = document.getElementById('intro-pct');
    function loop(now) {
      if (!running) return;
      var t = (now - t0) / 1000;
      floatG.position.y = Math.sin(t * 1.3) * 0.04;
      floatG.rotation.z = Math.sin(t * 0.9) * 0.012;
      if (dustOn) {
        for (var k = 0; k < NP; k++) {
          pPos[k * 3] += pVel[k].x; pPos[k * 3 + 1] += pVel[k].y; pPos[k * 3 + 2] += pVel[k].z;
          pVel[k].multiplyScalar(0.975); pVel[k].y += 0.0006;
        }
        pGeo.attributes.position.needsUpdate = true;
      }
      if (sm.on) { var ts = tipScreen(); sm.x1 = Math.min(sm.x1, ts.x); }
      drawSmear();
      camera.lookAt(look);
      renderer.render(scene, camera);
      if (tl && pct) pct.textContent = String(Math.round(tl.progress() * 100)).padStart(3, '0');
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
    stopLoop = function () {
      running = false;
      renderer.dispose(); pm.dispose();
      scene.traverse(function (o) { if (o.geometry) o.geometry.dispose(); });
    };

    function onResize() {
      W = innerWidth; H = innerHeight;
      renderer.setSize(W, H, false);
      camera.aspect = W / H; camera.updateProjectionMatrix();
      sizeSmear();
    }
    window.addEventListener('resize', onResize);

    /* ---------- choreography ---------- */
    var tip = new T.Vector3();
    bottle.rotation.y = -1.3;
    bottle.position.y = -2.6;
    var sweepX = mobile ? 0.75 : 1.35;

    tl = gsap.timeline({ onComplete: function () { finish(false); } });
    tl.to(bottle.position, { y: -1.45, duration: 1.5, ease: 'power3.out' }, 0)
      .to(bottle.rotation, { y: 0.22, duration: 2.0, ease: 'power3.out' }, 0)
      .to(camera.position, { z: mobile ? 14 : 12, y: 0.3, duration: 2.2, ease: 'power2.out' }, 0)
      .add('open', 1.55)
      .to(cap.rotation, { y: '+=' + Math.PI * 4, duration: 1.1, ease: 'power2.inOut' }, 'open')
      .to(cap.position, { y: '+=0.16', duration: 1.0, ease: 'power1.inOut' }, 'open')
      .call(function () { if (S) S.pop(); }, null, 'open+=0.95')
      .to(cap.position, { y: '+=2.05', duration: 0.85, ease: 'power3.out' }, 'open+=1.0')
      .to(look, { y: 0.9, duration: 1.0, ease: 'power2.inOut' }, 'open+=1.0')
      .to(look, { y: 0.05, duration: 1.2, ease: 'power2.inOut' }, 'open+=1.8')
      .add('sweep', 'open+=1.75')
      .to(bottle.position, { x: mobile ? -0.45 : -0.85, duration: 0.9, ease: 'power2.inOut' }, 'sweep')
      .to(bottle.rotation, { y: 0.5, duration: 0.9, ease: 'power2.inOut' }, 'sweep')
      .to(cap.position, { x: sweepX, y: '-=1.15', duration: 0.6, ease: 'power2.inOut' }, 'sweep')
      .to(cap.rotation, { z: -1.38, x: 0.2, duration: 0.6, ease: 'power2.inOut' }, 'sweep')
      .call(function () { if (S) S.whoosh(); }, null, 'sweep+=0.5')
      .call(function () { var ts = tipScreen(); sm.x0 = ts.x + 6; sm.x1 = ts.x; sm.y0 = ts.y; sm.on = true; }, null, 'sweep+=0.5')
      .to(cap.position, { x: sweepX - (mobile ? 1.5 : 2.4), duration: 1.15, ease: 'power2.inOut' }, 'sweep+=0.5')
      .to(cap.rotation, { z: -1.5, duration: 1.15, ease: 'power2.inOut' }, 'sweep+=0.5')
      .call(function () {
        cap.updateMatrixWorld(true);
        tip.set(0, -1.8, 0); cap.localToWorld(tip);
        burst(tip);
      }, null, 'sweep+=1.35')
      .add('brand', 'sweep+=1.3')
      .to(cap.position, { x: mobile ? 0.95 : 1.05, y: 1.14, duration: 1.2, ease: 'power3.inOut' }, 'brand-=0.1')
      .to(cap.rotation, { z: -Math.PI, x: 0, duration: 1.2, ease: 'power3.inOut' }, 'brand-=0.1')
      .to(bottle.position, { x: mobile ? -0.45 : -0.5, duration: 1.2, ease: 'power3.inOut' }, 'brand-=0.1')
      .to(look, { y: mobile ? -0.9 : -0.4, duration: 1.4, ease: 'power2.inOut' }, 'brand-=0.1')
      .call(function () { intro.classList.add('show-brand'); if (S) S.chime(); }, null, 'brand+=0.5')
      .to(camera.position, { z: mobile ? 13 : 10.5, duration: 1.8, ease: 'power1.inOut' }, 'brand')
      .to(bottle.rotation, { y: 0.75, duration: 1.8, ease: 'power1.inOut' }, 'brand')
      .to({}, { duration: 0.9 });

    /* a tap speeds things up and unlocks sound */
    intro.addEventListener('pointerdown', function (e) {
      if (e.target && e.target.id === 'intro-skip') return;
      if (S) { S.unlock(); S.tap(); }
      if (tl.timeScale() < 2) tl.timeScale(2.2);
      else finish(false);
    });
  }
})();
