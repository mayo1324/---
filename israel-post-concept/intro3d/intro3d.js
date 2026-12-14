/* Opening for the homepage concept: light streaks, a particle swarm that assembles into the
   real logo (extruded from its traced outline), a glossy 3D logo, a light sweep, a shockwave
   and a white flash. Built into a classic script (IIFE) so it also runs from file://. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import { LOGO } from './logo-shapes.js';

const RED = new THREE.Color('#FF1626');
const HOT = new THREE.Color('#FF5A4E');
const clamp01 = x => Math.min(1, Math.max(0, x));
const seg = (t, a, b) => clamp01((t - a) / (b - a));
const easeOut = x => 1 - Math.pow(1 - x, 3);
const easeInOut = x => (x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);

function supported() {
  try {
    const c = document.createElement('canvas');
    return !!(window.WebGL2RenderingContext && c.getContext('webgl2'));
  } catch (e) { return false; }
}

function logoGeometry() {
  const shapes = LOGO.shapes.map(s => {
    const sh = new THREE.Shape(s.o.map(([x, y]) => new THREE.Vector2(x, y)));
    s.h.forEach(h => sh.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))));
    return sh;
  });
  const g = new THREE.ExtrudeGeometry(shapes, {
    depth: 64, bevelEnabled: true, bevelThickness: 12, bevelSize: 3.5, bevelSegments: 6, curveSegments: 6,
  });
  g.center();
  const k = 10 / LOGO.w;           // logo is 10 units wide
  g.scale(k, k, k);
  g.computeVertexNormals();
  return g;
}

function play(canvas, { onFlash = () => {}, onEnd = () => {}, at = null } = {}) {
  const mobile = Math.min(innerWidth, innerHeight) < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mobile ? 2 : 1.75));
  renderer.setSize(innerWidth, innerHeight, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#050002');
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const camera = new THREE.PerspectiveCamera(34, innerWidth / innerHeight, 0.1, 400);
  const fit = () => {
    const a = innerWidth / innerHeight, t = Math.tan(THREE.MathUtils.degToRad(34 / 2));
    return Math.max(5.3 / (t * a), 2.9 / t);
  };
  let dist = fit();

  /* atmosphere: a deep crimson glow behind everything */
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    depthWrite: false, transparent: true,
    uniforms: { uAmt: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform float uAmt; varying vec2 vUv; void main(){ float d = length(vUv - .5) * 2.; vec3 c = mix(vec3(.26,.0,.018), vec3(.01,0.,.004), smoothstep(0., .55, d)); gl_FragColor = vec4(c, uAmt * (1. - smoothstep(.55, 1., d))); }',
  }));
  glow.scale.set(120, 80, 1); glow.position.z = -30; scene.add(glow);

  /* lights: white key, red rim, and a hot spot that sweeps across the bevels */
  const key = new THREE.DirectionalLight('#ffffff', 3.2); key.position.set(-5, 7, 8); scene.add(key);
  const rim = new THREE.PointLight('#ff2030', 60, 40, 1.6); rim.position.set(-6, 3, -6); scene.add(rim);
  const sweep = new THREE.PointLight('#ffffff', 0, 14, 1.4); sweep.position.set(-9, 1.5, 3.2); scene.add(sweep);

  /* the logo */
  const geo = logoGeometry();
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#F0000E', metalness: .82, roughness: .2, clearcoat: 1, clearcoatRoughness: .04,
    emissive: '#5A0004', emissiveIntensity: .25, envMapIntensity: 1.25, transparent: true, opacity: 0,
  });
  const logo = new THREE.Mesh(geo, mat);
  const group = new THREE.Group(); group.add(logo); scene.add(group);

  /* particle swarm that assembles on the logo surface */
  const N = mobile ? 9000 : 16000;
  const sampler = new MeshSurfaceSampler(logo).build();
  const target = new Float32Array(N * 3), start = new Float32Array(N * 3), rnd = new Float32Array(N * 2), col = new Float32Array(N * 3);
  const v = new THREE.Vector3(), white = new THREE.Color('#ffffff');
  for (let i = 0; i < N; i++) {
    sampler.sample(v); target.set([v.x, v.y, v.z], i * 3);
    const r = 14 + Math.random() * 30, th = Math.random() * Math.PI * 2, ph = Math.acos(2 * Math.random() - 1);
    start.set([r * Math.sin(ph) * Math.cos(th), r * Math.sin(ph) * Math.sin(th) * .6, -Math.abs(r * Math.cos(ph)) - 6], i * 3);
    rnd[i * 2] = Math.random(); rnd[i * 2 + 1] = Math.random();
    const c = Math.random() < .22 ? white : (Math.random() < .5 ? RED : HOT);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(target, 3));
  pg.setAttribute('aStart', new THREE.BufferAttribute(start, 3));
  pg.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 2));
  pg.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  const pmat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: 0 }, uFade: { value: 1 }, uPx: { value: renderer.getPixelRatio() } },
    vertexShader: `
      attribute vec3 aStart; attribute vec2 aRnd; attribute vec3 aCol;
      uniform float uT; uniform float uPx; varying vec3 vCol; varying float vA;
      void main(){
        float k = clamp((uT - aRnd.x * .55) / 1.25, 0., 1.);
        float e = 1. - pow(1. - k, 3.);
        vec3 p = mix(aStart, position, e);
        float sw = (1. - e) * (2.2 + aRnd.y * 2.);           /* swirl while travelling */
        float s = sin(sw), c = cos(sw);
        p.xy = mat2(c, -s, s, c) * p.xy;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (1.4 + aRnd.y * 2.4 + (1. - e) * 3.) * uPx * (22. / -mv.z);
        vCol = aCol * (1.2 + (1. - e) * 1.6);
        vA = smoothstep(0., .15, uT - aRnd.x * .55);
      }`,
    fragmentShader: `
      uniform float uFade; varying vec3 vCol; varying float vA;
      void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d); gl_FragColor = vec4(vCol, a * vA * uFade); }`,
  });
  const swarm = new THREE.Points(pg, pmat); group.add(swarm);

  /* hyperspace light streaks */
  const S = mobile ? 360 : 620;
  const sp = new Float32Array(S * 6), sc = new Float32Array(S * 6), st = [];
  for (let i = 0; i < S; i++) {
    const a = Math.random() * Math.PI * 2, r = 1.6 + Math.pow(Math.random(), .7) * 16;
    st.push({ x: Math.cos(a) * r, y: Math.sin(a) * r * .75, z0: Math.random() * 170, v: 70 + Math.random() * 110 });
    const c = Math.random() < .35 ? white : RED;
    sc.set([c.r * 1.6, c.g * 1.6, c.b * 1.6, 0, 0, 0], i * 6);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const smat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const streaks = new THREE.LineSegments(sg, smat); scene.add(streaks);

  /* shockwave rings */
  const ringMat = () => new THREE.MeshBasicMaterial({ color: '#ff2a2a', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const ring1 = new THREE.Mesh(new THREE.RingGeometry(.96, 1, 160), ringMat());
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 160), ringMat());
  ring2.material.color.set('#ffb3b0');
  [ring1, ring2].forEach(r => { r.visible = false; scene.add(r); });

  /* post: bloom for the glow */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), .8, .5, .52);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const onResize = () => {
    renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); dist = fit();
  };
  addEventListener('resize', onResize);

  let raf = 0, t0 = at !== null ? 0 : performance.now(), last = t0, stopped = false, flashed = false;
  const FLASH = 4.15, END = 4.55;

  const frame = now => {
    if (stopped) return;
    const t = (now - t0) / 1000, dt = Math.min(.05, (now - last) / 1000); last = now;

    /* camera: rush forward through the streaks, then swing round to face the logo */
    const rush = easeOut(seg(t, 0, 1.7)), swing = easeInOut(seg(t, 1.2, 3.4));
    const ang = (1 - swing) * .55, d = dist + 34 * (1 - rush) + 1.2 * (1 - swing);
    camera.position.set(Math.sin(ang) * d, .35 * (1 - swing) + .05, Math.cos(ang) * d);
    camera.rotation.z = (1 - rush) * .12;
    camera.lookAt(0, 0, 0);
    const shake = Math.max(0, 1 - Math.abs(t - 3.2) / .25) * .035;
    camera.position.x += (Math.random() - .5) * shake; camera.position.y += (Math.random() - .5) * shake;

    /* streaks fly past, then die away */
    const sFade = 1 - seg(t, 1.3, 2.1);
    const travel = 1.7 * (1 - Math.pow(1 - seg(t, 0, 1.7), 2));   /* extra distance while rushing */
    for (let i = 0; i < S; i++) {
      const s = st[i], z = ((s.z0 + s.v * (t * 1.4 + travel)) % 170) - 158;
      const len = s.v * .07;
      sp.set([s.x, s.y, z, s.x, s.y, z - len], i * 6);
    }
    sg.attributes.position.needsUpdate = true;
    smat.opacity = sFade; streaks.visible = sFade > 0;

    /* swarm assembles, solid logo materialises underneath it */
    pmat.uniforms.uT.value = Math.max(0, t - .35);
    const solid = easeOut(seg(t, 1.75, 2.75));
    mat.opacity = solid;
    pmat.uniforms.uFade.value = 1 - seg(t, 2.3, 3.1);
    group.rotation.y = (1 - easeInOut(seg(t, .6, 3.3))) * -.85 - .2 + Math.sin(t * 1.1) * .03;
    group.rotation.x = (1 - easeInOut(seg(t, .6, 3.3))) * .18 + .1;
    glow.material.uniforms.uAmt.value = .55 * easeOut(seg(t, .2, 2.2));

    /* light sweep across the bevels, then the energy pulse */
    const sw = seg(t, 2.55, 3.45);
    sweep.intensity = Math.sin(sw * Math.PI) * 220;
    sweep.position.x = -9 + sw * 18;
    const pulse = seg(t, 3.15, 3.95);
    mat.emissiveIntensity = .25 + Math.sin(Math.min(1, pulse * 1.4) * Math.PI) * 1.8;
    [ring1, ring2].forEach((r, i) => {
      const p = seg(t, 3.15 + i * .08, 3.95 + i * .1);
      r.visible = p > 0 && p < 1;
      r.scale.setScalar(.6 + easeOut(p) * (14 + i * 4));
      r.material.opacity = (1 - p) * (i ? .3 : .6);
    });
    bloom.strength = .9 * (1 - rush) + .38 + Math.sin(Math.min(1, pulse * 1.3) * Math.PI) * .8;

    composer.render();

    if (at === null && !flashed && t >= FLASH) { flashed = true; onFlash(); }
    if (at !== null) return;
    if (t >= END) { stop(); onEnd(); return; }
    raf = requestAnimationFrame(frame);
  };

  function stop() {
    if (stopped) return; stopped = true;
    cancelAnimationFrame(raf); removeEventListener('resize', onResize);
    setTimeout(() => {
      geo.dispose(); pg.dispose(); sg.dispose(); mat.dispose(); pmat.dispose(); smat.dispose();
      composer.dispose?.(); pmrem.dispose(); renderer.dispose();
    }, 600);
  }

  if (at !== null) {                 /* QA / preview: render chosen seconds on demand */
    const seek = sec => { last = sec * 1000 - 16; frame(sec * 1000); };
    seek(at);
    return { stop, seek };
  }
  raf = requestAnimationFrame(now => { t0 = last = now; frame(now); });
  return { stop };
}

window.PostIntro = { supported, play };
