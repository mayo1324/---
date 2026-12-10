import React, {useMemo} from 'react';
import * as THREE from 'three';
import {AbsoluteFill, interpolate, useCurrentFrame} from 'remotion';
import {FontLoader} from 'three/examples/jsm/loaders/FontLoader.js';
import {TextGeometry} from 'three/examples/jsm/geometries/TextGeometry.js';
import fontJson from '../public/fonts/inter-900.typeface.json';
import {World} from './three/World';
import {Post} from './three/Post';
import {Word3D} from './three/Type3D';
import {CamCfg} from './three/camPath';
import {useT} from './three/time';
import {hash01} from './three/hash';
import {EASE, lerp, prog} from './three/ease';
import {C} from './props/Food';
import {Card, cardGeo, Glow, useHeebo, useTex, WALL} from './StyleFrames';

// Test clip (7 s): endless photo wall -> CRAVINGS flies in -> camera dives through the counter of the A -> exploded burger -> STACKED.
// The burger world is visible ONLY inside the A's counter (stencil window) until the camera passes the word plane.
export const TEST_FRAMES = 180;
const WORD_Z = -2.6;          // world plane of the word
const PASS = 118;             // frame where the camera crosses the word plane (computed below, used for switches)
const CARD_Z = WORD_Z - 1.6;  // burger photo plane

// ---------- word layout in world space ----------
const font = new FontLoader().parse(fontJson as never);
const G = fontJson as unknown as {glyphs: Record<string, {ha: number}>; resolution: number};
const WORD = 'CRAVINGS';
const S = 0.205;              // world size of 1 em
const LAY = (() => {
  let x = 0; const L: {ch: string; x: number; w: number; geo: THREE.BufferGeometry}[] = [];
  for (const ch of WORD) { const w = G.glyphs[ch].ha / G.resolution; L.push({ch, x, w, geo: new TextGeometry(ch, {font, size: 1, depth: 0.32, curveSegments: 8, bevelEnabled: false})}); x += w - 0.01; }
  const width = x + 0.01; return {L, x0: -(width / 2) * S, y0: -0.365 * S};
})();
const AI = WORD.indexOf('A');
// counter (hole) of the A, as a flat shape in the same local units as its TextGeometry
const COUNTER = (() => {
  const sh = font.generateShapes('A', 1)[0];
  const hole = sh.holes[0]; const pts = hole.getPoints(24);
  const shape = new THREE.Shape(pts);
  const bb = new THREE.Box2().setFromPoints(pts); const c = bb.getCenter(new THREE.Vector2());
  // centroid weighted lower, the A's counter is a triangle
  const cy = bb.min.y + (bb.max.y - bb.min.y) * 0.38;
  return {geo: new THREE.ShapeGeometry(shape), cx: c.x, cy, pts};
})();
const A_WORLD = {x: LAY.x0 + LAY.L[AI].x * S + COUNTER.cx * S, y: LAY.y0 + COUNTER.cy * S};

// ---------- camera: one continuous function, sampled densely (PCHIP keeps velocity smooth) ----------
// Dive = constant zoom RATE toward the word plane (distance decays exponentially), so the A grows evenly every frame.
// The hand-off happens when the A's counter covers the whole frame (FO), not when the camera physically crosses the letter.
const FRONT = WORD_Z + 0.32 * S;                                   // front face of the letters
const K = 0.105;                                                    // zoom rate per frame (12 %/frame)
const D_START = 58, SOFT = 16;                                      // dive starts, eases in over SOFT frames
const zHold = (f: number) => lerp(0.45, 0.0, EASE.smooth(prog(f, [0, 70])));
const ramp = (f: number) => { const u = Math.max(0, f - D_START); return u < SOFT ? (u * u) / (2 * SOFT) : u - SOFT / 2; };
const zPre = (f: number) => FRONT + (zHold(f) - FRONT) * Math.exp(-K * ramp(f));
const aimAt = (f: number) => EASE.io(prog(f, [50, 100]));
const xyAt = (f: number) => { const a = aimAt(f); return [lerp(0.06 * Math.sin(f / 30), A_WORLD.x, a), lerp(0.04 * Math.cos(f / 36), A_WORLD.y, a)]; };
const fovAt = (f: number) => 62 + 6 * Math.sin(Math.PI * prog(f, [70, 150])) ** 2;
const inPoly = (u: number, v: number) => { let c = false; const P = COUNTER.pts; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a.y > v) !== (b.y > v) && u < ((b.x - a.x) * (v - a.y)) / (b.y - a.y) + a.x) c = !c; } return c; };
const covered = (f: number) => {
  const [x, y] = xyAt(f); const d = zPre(f) - FRONT; const hh = d * Math.tan((fovAt(f) * Math.PI) / 360) * 1.04, hw = hh * (1080 / 1920);
  const ox = LAY.x0 + LAY.L[AI].x * S;
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].every(([sx, sy]) => inPoly((x + sx * hw - ox) / S, (y + sy * hh - LAY.y0) / S));
};
export const PASS_F = (() => { for (let f = D_START; f < TEST_FRAMES; f += 0.05) if (covered(f)) return f; return PASS; })();
const Z_END = CARD_Z + 1.3;
const camAt = (f: number) => {
  const zo = zPre(PASS_F);
  const z = f <= PASS_F ? zPre(f) : lerp(zo, Z_END, EASE.dec(prog(f, [PASS_F, PASS_F + 55])));
  const [x, y] = xyAt(f);
  const lookZ = Math.min(z - 0.3, f < PASS_F ? WORD_Z : CARD_Z);
  return {pos: [x, y, z], look: [x, y, lookZ], fov: fovAt(f)};
};
const CAM: CamCfg = {fps: 30, frames: TEST_FRAMES, keys: Array.from({length: TEST_FRAMES + 1}, (_, f) => ({f, ...camAt(f)}))};

// ---------- stencil materials ----------
const MASK = new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: THREE.AlwaysStencilFunc, stencilZPass: THREE.ReplaceStencilOp});
const masked = <T extends THREE.Material>(m: T) => { m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.EqualStencilFunc; m.stencilZPass = THREE.KeepStencilOp; m.stencilFail = THREE.KeepStencilOp; m.stencilZFail = THREE.KeepStencilOp; return m; };

const Letters: React.FC<{t: number}> = ({t}) => {
  const mats = useMemo(() => [new THREE.MeshBasicMaterial({color: '#ffffff', toneMapped: false}), new THREE.MeshStandardMaterial({color: '#5a1008', roughness: 0.5, emissive: '#2a0604'})], []);
  return (
    <group>
      {LAY.L.map((l, i) => {
        const p = EASE.dec(prog(t, [8 + i * 3, 32 + i * 3]));
        const z = lerp(WORD_Z - 7, WORD_Z, p), dx = (1 - p) * (i - 3.5) * 0.25, ry = (1 - p) * (hash01(i, 71) - 0.5) * 1.6;
        return (
          <group key={i} position={[LAY.x0 + l.x * S + l.w * S / 2 + dx, LAY.y0, z]} rotation={[0, ry, 0]} visible={p > 0}>
            <mesh geometry={l.geo} material={mats} position={[-l.w * S / 2, 0, 0]} scale={[S, S, S]} />
            {i === AI && <mesh geometry={COUNTER.geo} material={MASK} position={[-l.w * S / 2, 0, 0.32 * S + 0.0005]} scale={[S, S, 1]} renderOrder={1} />}
          </group>
        );
      })}
    </group>
  );
};

// The burger world behind the word: photo + seeds + glow. Masked to the counter until the pass.
const BurgerWorld: React.FC<{t: number; open: boolean}> = ({t, open}) => {
  const map = useTex('img/09.jpg');
  const mats = useMemo(() => ({
    photo: masked(new THREE.MeshBasicMaterial({map, toneMapped: false})),
    back: masked(new THREE.MeshBasicMaterial({color: '#0a0504'})),
    seed: masked(new THREE.MeshStandardMaterial({color: C.seed, roughness: 0.5, emissive: '#5a3a10', emissiveIntensity: 0.4})),
  }), [map]);
  Object.values(mats).forEach((m) => { m.stencilFunc = open ? THREE.AlwaysStencilFunc : THREE.EqualStencilFunc; m.depthTest = open; });
  const shadeMap = useTex('tex/shade.png');
  const shade = useMemo(() => masked(new THREE.MeshBasicMaterial({map: shadeMap, transparent: true, depthWrite: false, toneMapped: false})), [shadeMap]);
  shade.stencilFunc = open ? THREE.AlwaysStencilFunc : THREE.EqualStencilFunc; shade.depthTest = open;
  shade.opacity = interpolate(t, [PASS_F + 4, PASS_F + 24], [0, 1], {extrapolateLeft: 'clamp', extrapolateRight: 'clamp'});
  const h = 2.1; const drift = t * 0.0012;
  return (
    <group>
      <mesh material={mats.back} position={[A_WORLD.x, A_WORLD.y, CARD_Z - 0.2]} renderOrder={2}><planeGeometry args={[12, 12]} /></mesh>
      <mesh geometry={cardGeo(h * 0.5625, h)} material={[mats.photo, mats.photo]} position={[A_WORLD.x, A_WORLD.y + 0.05 - drift, CARD_Z]} rotation={[0, 0.04, 0]} renderOrder={3} />
      <mesh material={shade} position={[A_WORLD.x, A_WORLD.y, CARD_Z + 0.08]} renderOrder={4}><planeGeometry args={[2.4, 2.6]} /></mesh>
      {Array.from({length: 40}, (_, i) => (
        <mesh key={i} material={mats.seed} renderOrder={5}
          position={[A_WORLD.x + (hash01(i, 51) - 0.5) * 1.4, A_WORLD.y + (hash01(i, 52) - 0.5) * 2.2 + t * 0.002 * (0.5 + hash01(i, 57)), CARD_Z + 0.15 + hash01(i, 53) * 1.2]}
          rotation={[hash01(i, 54) * 6 + t * 0.03, hash01(i, 55) * 6, 0]}>
          <sphereGeometry args={[0.008 + hash01(i, 56) * 0.01, 8, 6]} />
        </mesh>
      ))}
    </group>
  );
};

const Scene: React.FC = () => {
  const t = useT();
  const open = t >= PASS_F;
  const wallOn = t < PASS_F;
  return (
    <>
      <group visible={wallOn} rotation={[0, 0.3 - t * 0.0045, 0]}>
        {WALL.map((w, i) => <Card key={i} img={w.img} h={1.15} dim={0.9} position={[Math.sin(w.a) * w.r, w.y, -Math.cos(w.a) * w.r]} rotation={[0, -w.a, 0]} />)}
      </group>
      <group visible={wallOn}><Glow pos={[0, 0, WORD_Z - 0.4]} size={[4, 4]} opacity={0.5} /></group>
      <group visible={t < PASS_F}><Letters t={t} /></group>
      <BurgerWorld t={t} open={open} />
      <Word3D word="STACKED" cam={CAM} t={t} frac={0.84} refDist={1.0} yOff={-0.36} visible={t >= PASS_F + 8}
        dist={(i) => lerp(5, 1.0, EASE.dec(prog(t, [PASS_F + 8 + i * 2, PASS_F + 30 + i * 2])))}
        color={new THREE.Color(C.yellow)} side={new THREE.Color('#7a1a0c')} />
    </>
  );
};

export const TestClip: React.FC<{sub?: number}> = ({sub = 0}) => {
  useHeebo();
  return (
    <AbsoluteFill style={{background: C.bg}}>
      <World cam={CAM} sub={sub} bg={C.bg} near={0.004}
        post={({t, frame, look}) => {
          const v = {range: lerp(0.9, 1.6, prog(t, [PASS_F, PASS_F + 20])), bokeh: lerp(4, 2.5, prog(t, [PASS_F, PASS_F + 20])), bloom: 0.6};
          return <Post t={t} frame={frame} look={look} vals={v} bloomThreshold={0.6} />;
        }}>
        <pointLight position={[2.5, 3, 2]} intensity={20} color="#fff1d6" />
        <pointLight position={[-3, 1, -2]} intensity={10} color={C.red} />
        <Scene />
      </World>
    </AbsoluteFill>
  );
};
