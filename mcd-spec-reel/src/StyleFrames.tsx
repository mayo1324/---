import React, {useLayoutEffect, useMemo, useRef, useState} from 'react';
import * as THREE from 'three';
import {AbsoluteFill, continueRender, delayRender, Img, staticFile, useCurrentFrame} from 'remotion';
import {World} from './three/World';
import {Post} from './three/Post';
import {Word3D} from './three/Type3D';
import {CamCfg} from './three/camPath';
import {useT} from './three/time';
import {hash01} from './three/hash';
import {EASE, lerp, prog} from './three/ease';
import {Arches, ARCH, ARCH_MAT, C, insideArches} from './props/Food';

// ---------- shared helpers ----------
export const cam = (pos: number[], look: number[], fov: number, pos2?: number[], look2?: number[]): CamCfg =>
  ({fps: 30, frames: 60, keys: [{f: 0, pos, look, fov}, {f: 60, pos: pos2 ?? pos, look: look2 ?? look, fov}]});

const texCache: Record<string, THREE.Texture> = {};
export const useTex = (file: string) => {
  const [tex] = useState(() => {
    if (texCache[file]) return texCache[file];
    const h = delayRender('tex ' + file);
    const t = new THREE.TextureLoader().load(staticFile(file), () => continueRender(h), undefined, () => continueRender(h));
    t.colorSpace = THREE.SRGBColorSpace; texCache[file] = t; return t;
  });
  return tex;
};
export const Glow: React.FC<{file?: string; pos: [number, number, number]; size: [number, number]; opacity?: number}> = ({file = 'tex/glow-red.png', pos, size, opacity = 1}) => {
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
    <pointLight position={[-3, 1, -2]} intensity={12} color={C.red} />
    <spotLight position={[0, 6, 2]} intensity={40} angle={0.6} penumbra={1} color="#ffe2a8" />
  </>
);

let fontReady: Promise<void> | null = null;
export const useHeebo = () => {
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
      <Glow pos={[0, 1.4, -3]} size={[7, 7]} opacity={0.55} />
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

// ---------- photo cards (pre-baked images on thin 3D slabs with rounded corners) ----------
const IMGS = ['01.jpg', '02.png', '03.png', '04.png', '05.jpg', '06.jpg', '07.jpg', '08.jpg', '10.jpg', '12.jpg'];
const ASPECT: Record<string, number> = {'01.jpg': 0.8, '02.png': 0.8, '03.png': 0.8, '04.png': 0.8, '05.jpg': 0.8, '06.jpg': 0.8, '07.jpg': 0.8, '08.jpg': 0.8, '09.jpg': 0.5625, '10.jpg': 1, '11.jpg': 0.5625, '12.jpg': 0.5625};
const geoCache: Record<string, THREE.BufferGeometry> = {};
export const cardGeo = (w: number, h: number) => {
  const key = `${w.toFixed(3)}x${h.toFixed(3)}`; if (geoCache[key]) return geoCache[key];
  const r = Math.min(w, h) * 0.06, s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r); s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, {depth: 0.03, bevelEnabled: false, curveSegments: 6});
  const uv = g.attributes.uv as THREE.BufferAttribute, p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) - x) / w, (p.getY(i) - y) / h);
  g.translate(0, 0, -0.03); return (geoCache[key] = g);
};
const SIDE = new THREE.MeshStandardMaterial({color: '#2a0d08', roughness: 0.5});
const matCache: Record<string, THREE.Material[]> = {};
export const Card: React.FC<{img: string; h?: number; dim?: number} & Omit<React.ComponentProps<'group'>, 'ref'>> = ({img, h = 1, dim = 1, ...rest}) => {
  const map = useTex('img/' + img);
  map.anisotropy = 16;
  const mats = useMemo(() => matCache[img + dim] ??= [new THREE.MeshBasicMaterial({map, toneMapped: false, color: new THREE.Color(dim, dim, dim)}), SIDE], [img, map, dim]);
  return <group {...(rest as object)}><mesh geometry={cardGeo(h * (ASPECT[img] ?? 0.8), h)} material={mats} /></group>;
};

// ---------- 2. endless wall of food photos + CRAVINGS ----------
export const WALL = (() => {
  const w: {a: number; y: number; img: string; r: number}[] = [];
  for (let c = 0; c < 15; c++) for (let r = 0; r < 9; r++) {
    const i = w.length; w.push({a: (c - 7) * 0.235, y: (r - 4) * 1.3 + (c % 2) * 0.65, img: IMGS[Math.floor(hash01(i, 41) * IMGS.length)], r: 4.2 + hash01(i, 42) * 0.25});
  }
  return w;
})();
const SF2CAM = cam([0, 0, 0], [0.4, 0.15, -5], 64, [0, 0, 0], [-0.4, -0.1, -5]);
export const SF2: React.FC = () => {
  const t = useT();
  return (
    <Frame c={SF2CAM} vals={{range: 0.9, bokeh: 4, bloom: 0.6}}>
      <group rotation={[0, 0.1 + t * 0.003, 0]}>
        {WALL.map((w, i) => (
          <Card key={i} img={w.img} h={1.15} dim={0.92} position={[Math.sin(w.a) * w.r, w.y, -Math.cos(w.a) * w.r]} rotation={[0, -w.a, 0]} />
        ))}
      </group>
      <Glow pos={[0, 0, -2.2]} size={[5, 5]} opacity={0.6} />
      <Word3D word="CRAVINGS" cam={SF2CAM} t={t} frac={0.88} refDist={2.4} dist={(i) => 2.4 + Math.abs(i - 3.5) * 0.03} color={new THREE.Color('#ffffff')} side={new THREE.Color('#5a1008')} />
    </Frame>
  );
};

// ---------- 3. dive through the O -> the exploded burger photo, parallax ----------
const SF3CAM = cam([0, 0, 4.2], [0, 0, 0], 50);
export const SF3: React.FC = () => {
  const t = useT();
  return (
    <Frame c={SF3CAM} vals={{range: 1.2, bokeh: 4, bloom: 0.5}}>
      <Card img="09.jpg" h={4.35} position={[0, 0, 0]} rotation={[0.02, -0.06, 0]} />
      {/* the O we just dove through: its edges sweep past the lens */}
      <Word3D word="O" cam={SF3CAM} t={t} frac={3.2} refDist={1.0} dist={() => 0.55} color={new THREE.Color('#ffffff')} side={new THREE.Color('#5a1008')} opacity={1} />
      {Array.from({length: 46}, (_, i) => (
        <mesh key={i} position={[(hash01(i, 51) - 0.5) * 3.2, (hash01(i, 52) - 0.5) * 5, 0.4 + hash01(i, 53) * 2.4]} rotation={[hash01(i, 54) * 6, hash01(i, 55) * 6, 0]}>
          <sphereGeometry args={[0.018 + hash01(i, 56) * 0.02, 8, 6]} />
          <meshStandardMaterial color={C.seed} roughness={0.5} emissive="#5a3a10" emissiveIntensity={0.4} />
        </mesh>
      ))}
      <Word3D word="STACKED" cam={SF3CAM} t={t} frac={0.84} refDist={2.0} yOff={-0.39} dist={() => 2.0} color={new THREE.Color(C.yellow)} side={new THREE.Color('#7a1a0c')} />
    </Frame>
  );
};

// ---------- 4. order in the app (UI over a drifting photo wall) ----------
const Tile: React.FC<{src: string; w: number; h: number; label?: string; hero?: boolean}> = ({src, w, h, label, hero}) => (
  <div style={{position: 'relative', width: w, height: h, borderRadius: 28, overflow: 'hidden', border: hero ? `4px solid ${C.yellow}` : '2px solid rgba(255,255,255,0.14)',
    boxShadow: hero ? '0 0 70px rgba(255,199,44,0.45)' : '0 12px 40px rgba(0,0,0,0.6)'}}>
    <Img src={staticFile('img/' + src)} style={{width: '100%', height: '100%', objectFit: 'cover'}} />
    {label && <div style={{position: 'absolute', left: 0, right: 0, bottom: 0, padding: '60px 26px 20px', background: 'linear-gradient(transparent, rgba(0,0,0,0.85))', fontSize: 34, fontWeight: 800}}>{label}</div>}
  </div>
);
export const SF4: React.FC = () => {
  const t = useT();
  const overlay = (
    <>
      <div style={{position: 'absolute', top: 210, left: 70, right: 70, padding: 34, borderRadius: 54, background: 'rgba(18,8,6,0.78)', border: '2px solid rgba(218,41,28,0.7)',
        boxShadow: '0 0 80px rgba(218,41,28,0.45)', backdropFilter: 'blur(2px)'}}>
        <div style={{display: 'flex', alignItems: 'center', gap: 22, height: 104, padding: '0 34px', borderRadius: 60, background: 'rgba(255,255,255,0.06)', border: `3px solid ${C.yellow}`, boxShadow: '0 0 30px rgba(255,199,44,0.35)'}}>
          <svg width="46" height="46" viewBox="0 0 24 24" fill="none" stroke={C.yellow} strokeWidth="2.6" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></svg>
          <span style={{fontSize: 52, fontWeight: 700}}>Big Mac<span style={{color: C.yellow, fontWeight: 300}}>|</span></span>
        </div>
        <div style={{marginTop: 34}}><Tile src="10.jpg" w={872} h={872} hero /></div>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 30}}>
          <div><div style={{fontSize: 64, fontWeight: 900, letterSpacing: -1.5}}>Big Mac</div><div style={{fontSize: 32, opacity: 0.65, marginTop: -4}}>Two patties. One legend.</div></div>
          <div style={{position: 'relative', background: C.yellow, color: '#1a0d06', fontSize: 38, fontWeight: 900, padding: '26px 44px', borderRadius: 60, boxShadow: '0 0 50px rgba(255,199,44,0.55)'}}>
            ADD TO BAG
            <div style={{position: 'absolute', right: 30, top: 18, width: 74, height: 74, borderRadius: 50, border: '5px solid white', opacity: 0.9}} />
          </div>
        </div>
        <div style={{display: 'flex', gap: 22, marginTop: 34}}>
          <Tile src="02.png" w={276} h={250} label="Fries" /><Tile src="03.png" w={276} h={250} label="Cola" /><Tile src="04.png" w={276} h={250} label="Nuggets" />
        </div>
      </div>
    </>
  );
  return (
    <Frame c={cam([0, 0, 0], [0, 0, -5], 64)} vals={{range: 0.5, bokeh: 6, bloom: 0.4}} overlay={overlay}>
      <group rotation={[0, -0.4 + t * 0.003, 0]}>
        {WALL.map((w, i) => <Card key={i} img={w.img} h={1.15} dim={0.55} position={[Math.sin(w.a) * w.r, w.y, -Math.cos(w.a) * w.r]} rotation={[0, -w.a, 0]} />)}
      </group>
    </Frame>
  );
};

// ---------- 5. HOT. FRESH. FAST. over the fries rain ----------
const SF5CAM = cam([0, 0, 6], [0, 0, 0], 55);
export const SF5: React.FC = () => {
  const t = useT();
  return (
    <Frame c={SF5CAM} vals={{range: 3, bokeh: 2, bloom: 0.7}}>
      <Card img="11.jpg" h={12.2} position={[0, 0, -0.5]} dim={0.8} />
      <Word3D word="HOT" cam={SF5CAM} t={t} frac={0.62} refDist={3} yOff={0.26} dist={(i) => 1.6 + i * 0.12} color={new THREE.Color('#ffffff')} side={new THREE.Color('#5a1008')} />
      <Word3D word="FRESH" cam={SF5CAM} t={t} frac={0.9} refDist={3} dist={(i) => 3 + (i - 2) * 0.04} color={new THREE.Color(C.yellow)} side={new THREE.Color('#7a1a0c')} />
      <Word3D word="FAST" cam={SF5CAM} t={t} frac={0.55} refDist={3} yOff={-0.22} dist={(i) => 4.6 + i * 0.3} color={new THREE.Color('#ffffff')} side={new THREE.Color('#5a1008')} opacity={0.9} />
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
      <Glow pos={[0, 1.3, -3]} size={[6, 6]} opacity={0.4} />
      <Arches position={[0, 0.02, 0]} />
      <Arches position={[0, -0.02, 0]} scale={[1, -1, 1]} mat={useMemo(() => { const m = ARCH_MAT.clone(); m.transparent = true; m.opacity = 0.16; m.side = THREE.DoubleSide; return m; }, [])} />
      <mesh rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[30, 30]} /><meshPhysicalMaterial color="#120806" roughness={0.3} clearcoat={1} transparent opacity={0.85} /></mesh>
      <Glow file="tex/streak.png" pos={[0, 0.0, 0.4]} size={[7, 0.45]} opacity={1} />
    </Frame>
  );
};
void ARCH; void lerp; void prog; void useCurrentFrame;
