import React, {useLayoutEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame} from 'remotion';
import {World} from './three/World';
import {Post} from './three/Post';
import {Word3D} from './three/Type3D';
import {CamCfg} from './three/camPath';
import {useT} from './three/time';
import {hash01} from './three/hash';
import {EASE, lerp, prog} from './three/ease';
import {Arches, ARCH, ARCH_MAT, Burger, C, Cup, FRY_GEO, FRY_MAT, Fries, insideArches} from './props/Food';

// ---------- shared helpers ----------
const cam = (pos: number[], look: number[], fov: number, pos2?: number[], look2?: number[]): CamCfg =>
  ({fps: 30, frames: 60, keys: [{f: 0, pos, look, fov}, {f: 60, pos: pos2 ?? pos, look: look2 ?? look, fov}]});

const texCache: Record<string, THREE.Texture> = {};
const useTex = (file: string) => {
  const [tex] = useState(() => {
    if (texCache[file]) return texCache[file];
    const h = delayRender('tex ' + file);
    const t = new THREE.TextureLoader().load(staticFile(file), () => continueRender(h), undefined, () => continueRender(h));
    t.colorSpace = THREE.SRGBColorSpace; texCache[file] = t; return t;
  });
  return tex;
};
const Glow: React.FC<{file?: string; pos: [number, number, number]; size: [number, number]; opacity?: number}> = ({file = 'tex/glow-red.png', pos, size, opacity = 1}) => {
  const map = useTex(file);
  return (
    <mesh position={pos} renderOrder={-1}>
      <planeGeometry args={size} />
      <meshBasicMaterial map={map} transparent opacity={opacity * (file === 'tex/glow-red.png' ? 0.5 : 1)} depthWrite={false} toneMapped={false} blending={THREE.AdditiveBlending} />
    </mesh>
  );
};
const Lights: React.FC = () => (
  <>
    <pointLight position={[2.5, 3, 4]} intensity={30} color="#fff1d6" />
    <pointLight position={[-3, 1, -2]} intensity={25} color={C.red} />
    <spotLight position={[0, 6, 2]} intensity={40} angle={0.6} penumbra={1} color="#ffe2a8" />
  </>
);

let fontReady: Promise<void> | null = null;
const useHeebo = () => {
  useState(() => {
    const h = delayRender('font');
    fontReady ??= new FontFace('Heebo', `url(${staticFile('fonts/Heebo-VariableFont_wght.ttf')})`, {weight: '100 900'}).load().then((f) => { (document.fonts as unknown as {add: (x: FontFace) => void}).add(f); });
    fontReady.then(() => continueRender(h), () => continueRender(h));
    return 0;
  });
};

const Frame: React.FC<{c: CamCfg; vals: {range: number; bokeh: number; bloom: number}; overlay?: React.ReactNode; children: React.ReactNode}> = ({c, vals, overlay, children}) => {
  useHeebo();
  return (
    <AbsoluteFill style={{background: C.bg}}>
      <World cam={c} bg={C.bg} post={({t, frame, look}) => <Post t={t} frame={frame} look={look} vals={vals} bloomThreshold={0.6} />}>
        <Lights />
        {children}
      </World>
      {overlay && <AbsoluteFill style={{fontFamily: 'Heebo', color: 'white'}}>{overlay}</AbsoluteFill>}
    </AbsoluteFill>
  );
};

// ---------- 1. arches assemble from glowing voxels ----------
const STEP = 0.068;
const VOX = (() => {
  const v: {x: number; y: number; s: number; ox: number; oy: number; oz: number}[] = [];
  for (let x = -1.2; x <= 1.2; x += STEP) for (let y = 0; y <= 1.9; y += STEP) {
    if (!insideArches(x, y)) continue; const i = v.length;
    v.push({x, y, s: 0.1 + y * 0.18 + hash01(i, 1) * 0.35, ox: (hash01(i, 2) - 0.5) * 6, oy: (hash01(i, 3) - 0.3) * 4, oz: 2 + hash01(i, 4) * 6});
  }
  return v;
})();
const Voxels: React.FC<{k: number; mirror?: boolean}> = ({k, mirror}) => {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => new THREE.BoxGeometry(STEP * 0.9, STEP * 0.9, 0.2), []);
  const mat = useMemo(() => new THREE.MeshPhysicalMaterial({color: C.yellow, roughness: 0.3, metalness: 0.3, clearcoat: 0.6, emissive: '#ff9a00', emissiveIntensity: 0.25, transparent: !!mirror, opacity: mirror ? 0.22 : 1}), [mirror]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    VOX.forEach((v, i) => {
      const a = EASE.dec(Math.min(1, Math.max(0, (k - v.s) / 0.45)));
      p.set(v.x + v.ox * (1 - a), v.y + v.oy * (1 - a), v.oz * (1 - a)); if (mirror) p.y = -p.y;
      e.set((1 - a) * 3 * hash01(i, 5), (1 - a) * 3 * hash01(i, 6), 0); q.setFromEuler(e);
      const sc = 0.4 + 0.6 * a; s.set(sc, sc, sc); m.compose(p, q, s); ref.current!.setMatrixAt(i, m);
    });
    ref.current!.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geo, mat, VOX.length]} />;
};
export const SF1: React.FC = () => {
  const k = 0.86; // assembly moment shown in the still (0..1)
  return (
    <Frame c={cam([0.2, 0.75, 4.6], [0, 0.95, 0], 46)} vals={{range: 3, bokeh: 3, bloom: 1.1}}>
      <Glow pos={[0, 1.2, -3]} size={[9, 9]} opacity={0.9} />
      <Voxels k={k} />
      <Voxels k={k} mirror />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]}>
        <planeGeometry args={[30, 30]} />
        <meshPhysicalMaterial color="#0d0806" roughness={0.25} metalness={0.2} clearcoat={1} transparent opacity={0.9} />
      </mesh>
      <Glow file="tex/glow-yellow.png" pos={[0, 0.02, 0.3]} size={[4, 0.6]} opacity={0.5} />
    </Frame>
  );
};

// ---------- 2. endless food wall + CRAVINGS ----------
const WALL = (() => {
  const w: {a: number; y: number; kind: number; r: number; spin: number}[] = [];
  for (let c = 0; c < 13; c++) for (let r = 0; r < 11; r++) {
    const i = w.length; w.push({a: (c - 6) * 0.26 + (r % 2) * 0.13, y: (r - 5) * 0.9, kind: Math.floor(hash01(i, 41) * 3), r: 4.4 + hash01(i, 42) * 0.6, spin: hash01(i, 43) * 6});
  }
  return w;
})();
const Wall: React.FC<{rot: number; t: number}> = ({rot, t}) => (
  <group rotation={[0, rot, 0]}>
    {WALL.map((w, i) => {
      const x = Math.sin(w.a) * w.r, z = -Math.cos(w.a) * w.r;
      const s = 0.36; const ry = w.spin + t * 0.02;
      return (
        <group key={i} position={[x, w.y, z]} rotation={[0.25, ry, 0]} scale={s}>
          {w.kind === 0 ? <Burger position={[0, -0.6, 0]} /> : w.kind === 1 ? <Fries /> : <Cup />}
        </group>
      );
    })}
  </group>
);
const SF2CAM = cam([0, 0, 0], [0, 0.05, -5], 62);
export const SF2: React.FC = () => {
  const t = useT();
  return (
    <Frame c={SF2CAM} vals={{range: 1.2, bokeh: 4, bloom: 0.9}}>
      <Glow pos={[0, 0, -9]} size={[16, 16]} opacity={0.75} />
      <Wall rot={0.12 + t * 0.002} t={t} />
      <Word3D word="CRAVINGS" cam={SF2CAM} t={t} frac={0.86} refDist={2.6} dist={(i) => 2.6 + Math.abs(i - 3.5) * 0.04} color={new THREE.Color(C.yellow)} side={new THREE.Color('#9a1a10')} />
    </Frame>
  );
};

// ---------- 3. dive through the O -> exploded burger ----------
export const SF3: React.FC = () => {
  const t = useT();
  const c = cam([0, 2.6, 8.4], [0, 2.05, 0], 42);
  return (
    <Frame c={c} vals={{range: 2.2, bokeh: 3, bloom: 0.8}}>
      <Glow pos={[0, 2, -4]} size={[12, 12]} opacity={0.85} />
      <Burger spread={0.85} gap={0.42} position={[0, 0.0, 0]} rotation={[0.18, t * 0.01 + 0.4, 0]} />
      {Array.from({length: 40}, (_, i) => (
        <mesh key={i} position={[(hash01(i, 51) - 0.5) * 5, hash01(i, 52) * 4.5, (hash01(i, 53) - 0.5) * 4]} rotation={[hash01(i, 54) * 6, hash01(i, 55) * 6, 0]}>
          <sphereGeometry args={[0.03 + hash01(i, 56) * 0.03, 8, 6]} />
          <meshStandardMaterial color={C.seed} roughness={0.5} />
        </mesh>
      ))}
      <Word3D word="STACKED" cam={c} t={t} frac={0.78} refDist={2.4} yOff={-0.37} dist={() => 2.4} color={new THREE.Color('#ffffff')} side={new THREE.Color(C.red)} />
    </Frame>
  );
};

// ---------- 4. order in the app ----------
const Pill: React.FC<{children: React.ReactNode; style?: React.CSSProperties}> = ({children, style}) => (
  <div style={{display: 'flex', alignItems: 'center', gap: 26, padding: '0 40px', height: 118, borderRadius: 70, background: 'rgba(20,10,8,0.72)', border: `4px solid ${C.yellow}`,
    boxShadow: `0 0 40px rgba(255,199,44,0.55), inset 0 0 24px rgba(255,199,44,0.18)`, ...style}}>{children}</div>
);
export const SF4: React.FC = () => {
  const t = useT();
  const overlay = (
    <>
      <div style={{position: 'absolute', top: 250, left: 90, right: 90}}>
        <Pill>
          <svg width="54" height="54" viewBox="0 0 24 24" fill="none" stroke={C.yellow} strokeWidth="2.6" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>
          <span style={{fontSize: 58, fontWeight: 700, letterSpacing: -0.5}}>Big Mac<span style={{color: C.yellow, fontWeight: 300}}>|</span></span>
        </Pill>
      </div>
      <div style={{position: 'absolute', top: 1330, left: 0, right: 0, textAlign: 'center'}}>
        <div style={{fontSize: 96, fontWeight: 900, letterSpacing: -2, textShadow: '0 6px 30px rgba(0,0,0,0.8)'}}>Big Mac</div>
        <div style={{fontSize: 40, fontWeight: 500, opacity: 0.75, marginTop: 4}}>Two patties. One legend.</div>
      </div>
      <div style={{position: 'absolute', top: 1560, left: 0, right: 0, display: 'flex', justifyContent: 'center'}}>
        <div style={{position: 'relative', background: C.yellow, color: '#1a0d06', fontSize: 52, fontWeight: 900, padding: '34px 110px', borderRadius: 80, boxShadow: '0 0 60px rgba(255,199,44,0.6)'}}>
          ADD TO BAG
          <div style={{position: 'absolute', right: 70, top: 40, width: 90, height: 90, borderRadius: 50, border: '5px solid white', opacity: 0.85}} />
        </div>
      </div>
    </>
  );
  return (
    <Frame c={cam([0, 1.3, 7.2], [0, 0.6, 0], 44)} vals={{range: 2.5, bokeh: 2, bloom: 0.7}} overlay={overlay}>
      <Glow pos={[0, 1, -3]} size={[10, 10]} opacity={0.8} />
      <Burger position={[0, 0.55, 0]} scale={0.95} rotation={[0.12, 0.6 + t * 0.01, 0]} />
      <Glow file="tex/glow-yellow.png" pos={[0, 0.5, 0.6]} size={[5, 1.2]} opacity={0.35} />
      <Fries position={[-2.3, 2.6, -3]} rotation={[0.3, 0.6, 0.3]} scale={0.8} />
      <Cup position={[2.4, 2.2, -3.4]} rotation={[0.2, 0, -0.3]} scale={0.8} />
    </Frame>
  );
};

// ---------- 5. HOT. FRESH. FAST. ----------
const SF5CAM = cam([0, 0, 6], [0, 0, 0], 55);
export const SF5: React.FC = () => {
  const t = useT();
  return (
    <Frame c={SF5CAM} vals={{range: 1.0, bokeh: 5, bloom: 1.0}}>
      <Glow pos={[0, 0, -6]} size={[18, 18]} opacity={1} />
      {Array.from({length: 70}, (_, i) => (
        <mesh key={i} geometry={FRY_GEO} material={FRY_MAT}
          position={[(hash01(i, 61) - 0.5) * 7, (hash01(i, 62) - 0.5) * 12, -4 + hash01(i, 63) * 8]}
          rotation={[hash01(i, 64) * 6, hash01(i, 65) * 6, hash01(i, 66) * 6]} scale={0.9} />
      ))}
      <Word3D word="HOT" cam={SF5CAM} t={t} frac={0.5} refDist={3} yOff={0.24} dist={(i) => 2.0 + i * 0.15} color={new THREE.Color('#ffffff')} side={new THREE.Color('#888')} />
      <Word3D word="FRESH" cam={SF5CAM} t={t} frac={0.9} refDist={3} dist={(i) => 3 + (i - 2) * 0.05} color={new THREE.Color(C.yellow)} side={new THREE.Color('#a01c10')} />
      <Word3D word="FAST" cam={SF5CAM} t={t} frac={0.55} refDist={3} yOff={-0.22} dist={(i) => 5.5 + i * 0.4} color={new THREE.Color('#ffffff')} side={new THREE.Color('#888')} opacity={0.85} />
    </Frame>
  );
};

// ---------- 6. end card ----------
export const SF6: React.FC = () => {
  const overlay = (
    <div style={{position: 'absolute', bottom: 150, left: 0, right: 0, textAlign: 'center', fontSize: 34, fontWeight: 500, letterSpacing: 3, opacity: 0.6}}>
      SPEC AD BY @YEHUDATZABARI
    </div>
  );
  return (
    <Frame c={cam([0, 1.0, 6.2], [0, 0.9, 0], 42)} vals={{range: 3, bokeh: 1, bloom: 1.0}} overlay={overlay}>
      <Glow pos={[0, 1.2, -3]} size={[8, 8]} opacity={0.55} />
      <Arches position={[0, 0.02, 0]} />
      <Arches position={[0, -0.02, 0]} scale={[1, -1, 1]} mat={useMemo(() => { const m = ARCH_MAT.clone(); m.transparent = true; m.opacity = 0.16; m.side = THREE.DoubleSide; return m; }, [])} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[30, 30]} /><meshPhysicalMaterial color="#120806" roughness={0.3} clearcoat={1} transparent opacity={0.85} /></mesh>
      <Glow file="tex/streak.png" pos={[0, 0.0, 0.4]} size={[7, 0.45]} opacity={1} />
    </Frame>
  );
};
void ARCH; void lerp; void prog; void useCurrentFrame;
