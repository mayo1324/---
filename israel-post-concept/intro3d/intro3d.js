/* Opening for the homepage concept, in three shots:
   1. a red delivery van races along a night road, wrapped in air streaks and light ribbons;
   2. a parcel falls from above and hits the ground;
   3. the parcel bursts into a particle swarm that assembles into the real logo (extruded from
      its traced outline): glossy 3D logo, light sweep, shockwave, white flash.
   Built into a classic script (IIFE) so it also runs from file://. */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

let LOGO = null;   /* set by install(): the traced brand outline */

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

function logoShapes() {
  return LOGO.shapes.map(s => {
    const sh = new THREE.Shape(s.o.map(([x, y]) => new THREE.Vector2(x, y)));
    s.h.forEach(h => sh.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))));
    return sh;
  });
}

/* flat logo (for the van livery and the parcel label), `w` units wide, centred */
function logoFlat(w) {
  const g = new THREE.ShapeGeometry(logoShapes(), 4);
  g.center(); const k = w / LOGO.w; g.scale(k, k, k);
  return g;
}

function logoGeometry() {
  const g = new THREE.ExtrudeGeometry(logoShapes(), {
    depth: 64, bevelEnabled: true, bevelThickness: 12, bevelSize: 3.5, bevelSegments: 6, curveSegments: 6,
  });
  g.center();
  const k = 10 / LOGO.w;           // logo is 10 units wide
  g.scale(k, k, k);
  g.computeVertexNormals();
  return g;
}

/* a panel van, built from an extruded side profile; faces -x, wheels on y = 0 */
function buildVan() {
  const van = new THREE.Group();
  const W = 1.95, bt = .13;
  const P = new THREE.Shape();
  P.moveTo(-2.62, .42);
  P.lineTo(-2.7, .95);
  P.quadraticCurveTo(-2.68, 1.2, -2.36, 1.27);
  P.lineTo(-1.82, 1.4);
  P.lineTo(-1.22, 2.28);
  P.quadraticCurveTo(-1.08, 2.46, -.84, 2.47);
  P.lineTo(2.48, 2.47);
  P.quadraticCurveTo(2.6, 2.47, 2.6, 2.35);
  P.lineTo(2.6, .5);
  P.lineTo(2.22, .42);
  P.absarc(1.66, .42, .56, 0, Math.PI, false);
  P.lineTo(-1.16, .42);
  P.absarc(-1.72, .42, .56, 0, Math.PI, false);
  P.lineTo(-2.62, .42);
  const body = new THREE.ExtrudeGeometry(P, { depth: W - 2 * bt, bevelEnabled: true, bevelThickness: bt, bevelSize: .1, bevelSegments: 5, curveSegments: 24 });
  body.translate(0, 0, -(W - 2 * bt) / 2);
  const paint = new THREE.MeshPhysicalMaterial({ color: '#D9000B', metalness: .5, roughness: .3, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1.0 });
  van.add(new THREE.Mesh(body, paint));

  const glass = new THREE.MeshPhysicalMaterial({ color: '#16090b', metalness: .3, roughness: .06, clearcoat: 1, envMapIntensity: 1.8 });
  const dark = new THREE.MeshStandardMaterial({ color: '#1a1416', metalness: .3, roughness: .6 });
  const chrome = new THREE.MeshStandardMaterial({ color: '#d9d4d4', metalness: 1, roughness: .18 });
  const half = W / 2 + .1;

  /* windscreen, along the slope from (-1.82,1.4) to (-1.22,2.28) */
  const ws = new THREE.Mesh(new THREE.BoxGeometry(1.0, .03, W - .2), glass);
  ws.rotation.z = Math.atan2(.88, .6); ws.position.set(-1.52 - .05, 1.84 + .03, 0); van.add(ws);
  /* cab side windows */
  const win = new THREE.Shape([[-1.66, 1.5], [-1.2, 2.2], [-.7, 2.2], [-.7, 1.5]].map(([x, y]) => new THREE.Vector2(x, y)));
  const wg = new THREE.ShapeGeometry(win);
  [1, -1].forEach(sd => { const m = new THREE.Mesh(wg, glass); m.position.z = sd * (half + .004); if (sd < 0) m.scale.z = -1; m.material.side = THREE.DoubleSide; van.add(m); });
  /* grille, bumpers */
  const gr = new THREE.Mesh(new THREE.BoxGeometry(.06, .34, 1.2), dark); gr.position.set(-2.73, .82, 0); van.add(gr);
  const fb = new THREE.Mesh(new THREE.BoxGeometry(.2, .22, W + .1), dark); fb.position.set(-2.66, .5, 0); van.add(fb);
  const rb = new THREE.Mesh(new THREE.BoxGeometry(.18, .2, W + .1), dark); rb.position.set(2.66, .52, 0); van.add(rb);
  /* lights */
  const headM = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.8, 3.4) });
  const tailM = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, .15, .1) });
  [1, -1].forEach(sd => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(.06, .16, .42), headM); h.position.set(-2.71, 1.06, sd * .66); van.add(h);
    const tl = new THREE.Mesh(new THREE.BoxGeometry(.05, .7, .12), tailM); tl.position.set(2.66, 1.35, sd * .9); van.add(tl);
    const mir = new THREE.Mesh(new THREE.BoxGeometry(.12, .26, .2), paint); mir.position.set(-1.55, 1.75, sd * (half + .1)); van.add(mir);
  });
  /* livery: the real logo in white on both cargo sides */
  const liv = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: .35, emissive: '#ffffff', emissiveIntensity: .12, side: THREE.DoubleSide });
  const lg = logoFlat(2.75);
  [1, -1].forEach(sd => { const m = new THREE.Mesh(lg, liv); m.position.set(.95, 1.5, sd * (half + .006)); if (sd < 0) m.rotation.y = Math.PI; van.add(m); });
  /* white swoosh line along the bottom of the body */
  [1, -1].forEach(sd => { const m = new THREE.Mesh(new THREE.BoxGeometry(3.2, .05, .01), liv); m.position.set(.6, .72, sd * (half + .006)); van.add(m); });

  /* dark lower trim along the sills */
  [1, -1].forEach(sd => { const m = new THREE.Mesh(new THREE.BoxGeometry(5.1, .16, .02), dark); m.position.set(0, .5, sd * (half - .005)); van.add(m); });
  /* wheels */
  const tire = new THREE.CylinderGeometry(.47, .47, .34, 40); tire.rotateX(Math.PI / 2);
  const rim = new THREE.CylinderGeometry(.29, .29, .36, 36); rim.rotateX(Math.PI / 2);
  const spoke = new THREE.BoxGeometry(.5, .07, .37);
  const hub = new THREE.CylinderGeometry(.1, .1, .38, 16); hub.rotateX(Math.PI / 2);
  const rubber = new THREE.MeshStandardMaterial({ color: '#0d0b0c', roughness: .75 });
  const wheels = [];
  [1.66, -1.72].forEach(x => [1, -1].forEach(sd => {
    const w = new THREE.Group();
    w.add(new THREE.Mesh(tire, rubber), new THREE.Mesh(rim, chrome), new THREE.Mesh(hub, dark));
    for (let k = 0; k < 5; k++) { const sk = new THREE.Mesh(spoke, dark); sk.rotation.z = k * Math.PI / 5 * 2; sk.position.z = sd * .005; sk.scale.x = .55; sk.position.x = 0; w.add(sk); }
    w.position.set(x, .47, sd * (W / 2 - .12)); van.add(w); wheels.push(w);
  }));
  van.userData.wheels = wheels;
  return van;
}

/* a cardboard parcel with red tape and a shipping label; centred on the origin */
function buildParcel() {
  const box = new THREE.Group();
  const W = 2.2, H = 1.5, D = 1.6;
  const card = new THREE.MeshStandardMaterial({ color: '#B88552', roughness: .85, metalness: 0, envMapIntensity: .7 });
  box.add(new THREE.Mesh(new RoundedBoxGeometry(W, H, D, 4, .07), card));
  const tape = new THREE.MeshPhysicalMaterial({ color: '#E40101', roughness: .3, clearcoat: .6 });
  const t1 = new THREE.Mesh(new THREE.BoxGeometry(W + .02, .015, .46), tape); t1.position.y = H / 2; box.add(t1);
  [1, -1].forEach(sd => { const t = new THREE.Mesh(new THREE.BoxGeometry(.015, H + .02, .46), tape); t.position.x = sd * W / 2; box.add(t); });
  /* label on the front face */
  const paper = new THREE.MeshStandardMaterial({ color: '#a39d9a', roughness: .75, envMapIntensity: .3 });
  const lab = new THREE.Mesh(new THREE.PlaneGeometry(1.22, .82), paper); lab.position.set(-.18, -.05, D / 2 + .004); box.add(lab);
  const ink = new THREE.MeshBasicMaterial({ color: '#E40101' });
  const lg = new THREE.Mesh(logoFlat(.86), ink); lg.position.set(-.18, .12, D / 2 + .008); box.add(lg);
  const black = new THREE.MeshBasicMaterial({ color: '#1d1517' });
  let x = -.7;
  for (let i = 0; i < 26; i++) {
    const w = .008 + ((i * 7) % 5) * .006;
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w, .2), black);
    b.position.set(x + w / 2, -.3, D / 2 + .008); box.add(b); x += w + .012 + ((i * 3) % 4) * .004;
  }
  return box;
}

/* soft round contact shadow on the ground */
function blobShadow(w, d) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uA: { value: .8 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform float uA; varying vec2 vUv; void main(){ float d = length((vUv - .5) * 2.); gl_FragColor = vec4(0.,0.,0., uA * pow(1. - smoothstep(0., 1., d), 1.6)); }',
  }));
  m.rotation.x = -Math.PI / 2;
  return m;
}

/* a glowing ribbon whose points are rewritten every frame */
function ribbon(M, color) {
  const pos = new Float32Array(M * 2 * 3), col = new Float32Array(M * 2 * 3), idx = [];
  for (let i = 0; i < M - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  m.frustumCulled = false;
  m.userData = { M, pos, col, c: new THREE.Color(color) };
  return m;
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

  const FOV = 34, TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  const camera = new THREE.PerspectiveCamera(FOV, innerWidth / innerHeight, 0.1, 500);
  /* distance at which something `w` wide and `h` tall fills the frame */
  const fitTo = (w, h) => Math.max(w / (TAN * camera.aspect), h / TAN);
  let dLogo, dVan, dBox;
  const refit = () => { dLogo = fitTo(5.3, 2.9); dVan = fitTo(mobile ? 3.0 : 3.9, 2.4); dBox = fitTo(2.5, 2.1); };
  refit();

  /* timeline (seconds) */
  const CUT = 2.35;            /* van shot -> parcel shot */
  const LAND = 3.45;           /* parcel hits the ground */
  const BURST = 3.52;          /* parcel bursts into particles */
  const O = 2.65;              /* the logo sequence runs on t - O */
  const FLASH = 4.15 + O, END = 4.55 + O;

  /* atmosphere: a deep crimson glow behind everything */
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
    depthWrite: false, transparent: true,
    uniforms: { uAmt: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'uniform float uAmt; varying vec2 vUv; void main(){ float d = length(vUv - .5) * 2.; vec3 c = mix(vec3(.26,.0,.018), vec3(.01,0.,.004), smoothstep(0., .55, d)); gl_FragColor = vec4(c, uAmt * (1. - smoothstep(.55, 1., d))); }',
  }));
  glow.scale.set(160, 100, 1); glow.position.z = -40; scene.add(glow);

  /* lights: white key, red rim, and a hot spot that sweeps across the bevels */
  const key = new THREE.DirectionalLight('#ffffff', 3.2); key.position.set(-5, 7, 8); scene.add(key);
  const rim = new THREE.PointLight('#ff2030', 60, 40, 1.6); rim.position.set(-6, 3, -6); scene.add(rim);
  const sweep = new THREE.PointLight('#ffffff', 0, 14, 1.4); sweep.position.set(-9, 1.5, 3.2); scene.add(sweep);

  /* ---------- shot 1: the van on a night road ---------- */
  const road = new THREE.Group(); road.position.y = -1.25; scene.add(road);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 80), new THREE.MeshLambertMaterial({ color: '#0a0204' }));
  ground.rotation.x = -Math.PI / 2; road.add(ground);
  const dashM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.5, 1.45) });
  const DASH = 36, dashes = new THREE.InstancedMesh(new THREE.PlaneGeometry(2.4, .1).rotateX(-Math.PI / 2), dashM, DASH * 2);
  road.add(dashes);
  const edgeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, .05, .08) });
  [2.55, -2.55].forEach(z => { const e = new THREE.Mesh(new THREE.PlaneGeometry(400, .05).rotateX(-Math.PI / 2), edgeM); e.position.set(0, .005, z * 1.55); road.add(e); });
  const van = buildVan(); road.add(van);
  const vanShadow = blobShadow(6.4, 2.9); vanShadow.position.y = .01; van.add(vanShadow);
  /* headlight pools on the road ahead of the van */
  const beamM = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec2 vUv; void main(){ float a = (1. - vUv.x) * smoothstep(0., .5, 1. - abs(vUv.y - .5) * 2.); gl_FragColor = vec4(vec3(1., .93, .85) * .2, a * a); }',
  });
  const beam = new THREE.Mesh(new THREE.PlaneGeometry(7, 2.6).rotateX(-Math.PI / 2), beamM);
  beam.scale.x = -1; beam.position.set(-2.7 - 3.5, .012, 0); van.add(beam);

  /* air streaks: the slipstream around the van */
  const S = mobile ? 300 : 460;
  const sp = new Float32Array(S * 6), sc = new Float32Array(S * 6), st = [];
  const white = new THREE.Color('#ffffff');
  for (let i = 0; i < S; i++) {
    let y = .15 + Math.random() * 3.6, z = (Math.random() - .5) * 9;
    if (Math.abs(z) < 1.25 && y < 2.75) { if (Math.random() < .5) y = 2.75 + Math.random() * .9; else z = Math.sign(z || 1) * (1.25 + Math.random() * 2); }
    st.push({ y, z, x0: Math.random() * 60, v: 55 + Math.random() * 80, l: .6 + Math.random() * 2.4 });
    const c = Math.random() < .55 ? white : RED, k = .7 + Math.random() * .9;
    sc.set([c.r * k, c.g * k, c.b * k, 0, 0, 0], i * 6);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  sg.setAttribute('color', new THREE.BufferAttribute(sc, 3));
  const smat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const streaks = new THREE.LineSegments(sg, smat); streaks.frustumCulled = false; road.add(streaks);

  /* light ribbons streaming from the tail lights and the roof edges */
  const ribbons = [
    { m: ribbon(70, '#ff1a22'), y: 1.35, z: .9, w: .085, a: 1.5 },
    { m: ribbon(70, '#ff1a22'), y: 1.35, z: -.9, w: .085, a: 1.5 },
    { m: ribbon(60, '#ffd6d3'), y: 2.5, z: 1.0, w: .03, a: .9 },
    { m: ribbon(60, '#ffd6d3'), y: 2.5, z: -1.0, w: .03, a: .9 },
  ];
  ribbons.forEach(r => road.add(r.m));

  /* ---------- shot 2: the parcel falls ---------- */
  const drop = new THREE.Group(); drop.visible = false; scene.add(drop);
  const floorM = new THREE.MeshLambertMaterial({ color: '#0a0204', transparent: true });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), floorM);
  floor.rotation.x = -Math.PI / 2; floor.position.y = -.76; drop.add(floor);
  const parcel = buildParcel(); drop.add(parcel);
  const boxShadow = blobShadow(3.6, 2.8); boxShadow.position.y = -.75; drop.add(boxShadow);
  const fallN = 90, fp = new Float32Array(fallN * 6), fs = [];
  for (let i = 0; i < fallN; i++) { const a = Math.random() * Math.PI * 2, r = 1.5 + Math.random() * 3.5; fs.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, y0: Math.random() * 14, l: .5 + Math.random() * 1.6 }); }
  const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3));
  const fmat = new THREE.LineBasicMaterial({ color: '#ffd9d6', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const fallLines = new THREE.LineSegments(fg, fmat); fallLines.frustumCulled = false; drop.add(fallLines);
  const impact = new THREE.Mesh(new THREE.RingGeometry(.9, 1, 120).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  impact.position.y = -.74; drop.add(impact);

  /* ---------- shot 3: the logo ---------- */
  const geo = logoGeometry();
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#F0000E', metalness: .82, roughness: .2, clearcoat: 1, clearcoatRoughness: .04,
    emissive: '#5A0004', emissiveIntensity: .25, envMapIntensity: 1.25, transparent: true, opacity: 0,
  });
  const logo = new THREE.Mesh(geo, mat);
  const group = new THREE.Group(); group.add(logo); scene.add(group);

  /* particle swarm: bursts out of the parcel, then settles on the logo surface */
  const N = mobile ? 9000 : 16000;
  const sampler = new MeshSurfaceSampler(logo).build();
  const target = new Float32Array(N * 3), start = new Float32Array(N * 3), dir = new Float32Array(N * 3), rnd = new Float32Array(N * 2), col = new Float32Array(N * 3);
  const v = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    sampler.sample(v); target.set([v.x, v.y, v.z], i * 3);
    start.set([(Math.random() - .5) * 2.2, (Math.random() - .5) * 1.5, (Math.random() - .5) * 1.6], i * 3);
    v.randomDirection(); v.y = Math.abs(v.y) * .8 + .1; v.normalize();
    dir.set([v.x, v.y, v.z], i * 3);
    rnd[i * 2] = Math.random(); rnd[i * 2 + 1] = Math.random();
    const c = Math.random() < .22 ? white : (Math.random() < .5 ? RED : HOT);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const pg = new THREE.BufferGeometry();
  pg.setAttribute('position', new THREE.BufferAttribute(target, 3));
  pg.setAttribute('aStart', new THREE.BufferAttribute(start, 3));
  pg.setAttribute('aDir', new THREE.BufferAttribute(dir, 3));
  pg.setAttribute('aRnd', new THREE.BufferAttribute(rnd, 2));
  pg.setAttribute('aCol', new THREE.BufferAttribute(col, 3));
  const pmat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uT: { value: -1 }, uFade: { value: 1 }, uPx: { value: renderer.getPixelRatio() } },
    vertexShader: `
      attribute vec3 aStart; attribute vec3 aDir; attribute vec2 aRnd; attribute vec3 aCol;
      uniform float uT; uniform float uPx; varying vec3 vCol; varying float vA;
      void main(){
        float k = clamp((uT - aRnd.x * .5) / 1.45, 0., 1.);
        float e = k * k * (3. - 2. * k);
        vec3 p = mix(aStart, position, e);
        float b = 1. - pow(1. - clamp(uT * 2.2, 0., 1.), 3.);          /* the burst */
        p += aDir * (1.4 + aRnd.y * 4.) * b * (1. - e);
        float sw = (1. - e) * (1.4 + aRnd.y * 1.6);                      /* swirl while travelling */
        float s = sin(sw), c = cos(sw);
        p.xz = mat2(c, -s, s, c) * p.xz;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min((1.4 + aRnd.y * 2.4 + (1. - e) * 1.6) * (22. / -mv.z), 9.) * uPx;
        vCol = aCol * (1.15 + (1. - e) * .9);
        vA = step(0., uT);
      }`,
    fragmentShader: `
      uniform float uFade; varying vec3 vCol; varying float vA;
      void main(){ float d = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., d); gl_FragColor = vec4(vCol, a * vA * uFade); }`,
  });
  const swarm = new THREE.Points(pg, pmat); swarm.frustumCulled = false; group.add(swarm);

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
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); refit();
  };
  addEventListener('resize', onResize);

  const mtx = new THREE.Matrix4(), look = new THREE.Vector3(), camB = new THREE.Vector3(), camC = new THREE.Vector3();
  let raf = 0, t0 = at !== null ? 0 : performance.now(), last = t0, stopped = false, flashed = false;

  const frame = now => {
    if (stopped) return;
    const t = (now - t0) / 1000; last = now;
    const L = t - O;                 /* local time of the logo sequence */
    const shot = t < CUT ? 1 : t < BURST ? 2 : 3;
    key.intensity = shot === 2 ? 1.5 : 3.2;
    road.visible = shot === 1; drop.visible = shot === 2 || (shot === 3 && t < BURST + .9);

    if (shot === 1) {
      /* the van holds its lane while the world rushes past; at the end it tears away */
      const go = Math.pow(seg(t, 1.8, CUT), 2.2);
      const vx = -go * 46;
      van.position.set(vx, Math.sin(t * 19) * .012 + Math.sin(t * 7.3) * .008, 0);
      van.rotation.z = -go * .03;
      van.userData.wheels.forEach(w => { w.rotation.z = t * 34; });
      /* road markings */
      const flow = t * 42 + go * 30;
      for (let i = 0; i < DASH * 2; i++) {
        const z = i < DASH ? 1.35 : -1.35, x = ((i % DASH) * 6 + flow) % (DASH * 6) - DASH * 3;
        mtx.makeTranslation(x, .006, z * 1.9 * (i < DASH ? 1 : 1)); dashes.setMatrixAt(i, mtx);
      }
      dashes.instanceMatrix.needsUpdate = true;
      /* slipstream */
      for (let i = 0; i < S; i++) {
        const s = st[i], x = ((s.x0 + s.v * t) % 60) - 30;
        sp.set([x, s.y, s.z, x + s.l * (1 + go * 3), s.y, s.z], i * 6);
      }
      sg.attributes.position.needsUpdate = true;
      smat.opacity = Math.min(1, t * 3);
      /* ribbons: anchored to the tail, trailing back, left hanging when the van tears away */
      ribbons.forEach((r, j) => {
        const { M, pos, col: rc, c } = r.m.userData;
        const x0 = vx + 2.68, x1 = 2.68 + 15;
        for (let i = 0; i < M; i++) {
          const u = i / (M - 1), x = x0 + (x1 - x0) * u;
          const y = r.y + Math.sin(u * 9 - t * 13 + j) * .09 * u + u * u * .35;
          const z = r.z + Math.sin(u * 6 - t * 9 + j * 2) * .14 * u + Math.sign(r.z) * u * .4;
          const w = r.w * (1 - u * .6);
          pos.set([x, y - w, z, x, y + w, z], i * 6);
          const a = Math.pow(1 - u, 1.4) * r.a * Math.min(1, t * 2.5);
          rc.set([c.r * a, c.g * a, c.b * a, c.r * a, c.g * a, c.b * a], i * 6);
        }
        r.m.geometry.attributes.position.needsUpdate = true; r.m.geometry.attributes.color.needsUpdate = true;
      });
      /* camera: tracking shot sweeping from the front quarter down the side */
      const k = easeInOut(seg(t, 0, 2.1)), a = .95 - k * 1.45, R = dVan + 7 * (1 - easeOut(seg(t, 0, .9)));
      const lx = vx * .35;
      camera.position.set(-Math.sin(a) * R + lx * .3, -1.25 + .55 + k * 1.1, Math.cos(a) * R);
      look.set(lx + (mobile ? .35 : -.2), -1.25 + 1.25, 0);
      camera.lookAt(look);
      camera.rotation.z += Math.sin(t * 2.1) * .01;
      bloom.strength = .5 + go * .5; bloom.threshold = .82;
      glow.material.uniforms.uAmt.value = .3;
    }

    if (shot >= 2 && drop.visible) {
      const f = seg(t, CUT, LAND), y = 8.5 * (1 - f * f);
      const sq = Math.max(0, 1 - Math.abs(t - LAND - .03) / .06);
      parcel.visible = t < BURST;
      parcel.position.set(0, y - sq * .08, 0);
      parcel.scale.set(1 + sq * .05, 1 - sq * .1, 1 + sq * .05);
      parcel.rotation.set((1 - f) * 2.1, -.45 + (1 - f) * 1.3, (1 - f) * -1.2);
      boxShadow.material.uniforms.uA.value = .85 * (1 - y / 9) * (t < BURST ? 1 : 0);
      boxShadow.scale.setScalar(1 + y * .12);
      for (let i = 0; i < fallN; i++) {
        const s = fs[i], yy = ((s.y0 + t * 26) % 14) - 4;
        fp.set([s.x, yy, s.z, s.x, yy - s.l, s.z], i * 6);
      }
      fg.attributes.position.needsUpdate = true;
      fmat.opacity = .7 * (1 - seg(t, LAND - .2, LAND));
      const ip = seg(t, LAND, LAND + .7);
      impact.visible = ip > 0 && ip < 1; impact.scale.setScalar(.8 + easeOut(ip) * 9); impact.material.opacity = (1 - ip) * .9;
      floorM.opacity = 1 - seg(t, BURST, BURST + .8);
    }

    /* camera for shots 2 and 3 */
    if (shot >= 2) {
      const f = seg(t, CUT, LAND), y = 8.5 * (1 - f * f);
      const dB = dBox + 1.5 * (1 - easeOut(f)) + 3.5 * easeInOut(seg(t, LAND, BURST + .3));
      camB.set(dB * .3, -.4 + y * .35, dB * .95);
      const k = easeInOut(seg(t, BURST, O + 3.4)), ang = (1 - k) * .3;
      const d = dLogo + 1.2 * (1 - k);
      camC.set(Math.sin(ang) * d, .05 + (1 - k) * .3, Math.cos(ang) * d);
      const m = shot === 2 ? 0 : easeOut(seg(t, BURST, BURST + 1.1));
      camera.position.lerpVectors(camB, camC, m);
      look.set(0, (shot === 2 ? y * .82 + .1 : .1 * (1 - m)), 0);
      camera.lookAt(look);
      const shake = Math.max(0, 1 - Math.abs(t - LAND) / .2) * .09 + Math.max(0, 1 - Math.abs(L - 3.2) / .25) * .035;
      camera.position.x += (Math.random() - .5) * shake; camera.position.y += (Math.random() - .5) * shake;
      glow.material.uniforms.uAmt.value = .3 + .25 * easeOut(seg(t, BURST, BURST + 1.5));
    }

    /* the logo: swarm settles, solid logo materialises underneath it */
    pmat.uniforms.uT.value = t - BURST;
    swarm.visible = t >= BURST;
    mat.opacity = easeOut(seg(L, 1.75, 2.75));
    logo.visible = mat.opacity > 0;
    pmat.uniforms.uFade.value = 1 - seg(L, 2.3, 3.1);
    group.rotation.y = (1 - easeInOut(seg(L, .6, 3.3))) * -.85 - .2 + Math.sin(t * 1.1) * .03;
    group.rotation.x = (1 - easeInOut(seg(L, .6, 3.3))) * .18 + .1;

    /* light sweep across the bevels, then the energy pulse */
    const sw = seg(L, 2.55, 3.45);
    sweep.intensity = Math.sin(sw * Math.PI) * 220;
    sweep.position.x = -9 + sw * 18;
    const pulse = seg(L, 3.15, 3.95);
    mat.emissiveIntensity = .25 + Math.sin(Math.min(1, pulse * 1.4) * Math.PI) * 1.8;
    [ring1, ring2].forEach((r, i) => {
      const p = seg(L, 3.15 + i * .08, 3.95 + i * .1);
      r.visible = p > 0 && p < 1;
      r.scale.setScalar(.6 + easeOut(p) * (14 + i * 4));
      r.material.opacity = (1 - p) * (i ? .3 : .6);
    });
    if (shot >= 2) {
      const pop = t < BURST ? 0 : Math.max(0, 1 - (t - BURST) / .4);
      bloom.threshold = t < BURST ? .97 : .52 + .3 * (1 - seg(t, BURST, BURST + .6));
      bloom.strength = .45 + pop * .7 + Math.sin(Math.min(1, pulse * 1.3) * Math.PI) * .8;
    }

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
      scene.traverse(o => { o.geometry?.dispose(); [].concat(o.material || []).forEach(m => m.dispose()); });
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

export function install(logo) { LOGO = logo; window.PostIntro = { supported, play }; }
