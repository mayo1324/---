import React, {useMemo} from 'react';
import * as THREE from 'three';
import type {ThreeElements} from '@react-three/fiber';
import {hash01} from '../three/hash';

// Stylised 3D food. All solids with real thickness, no textures, deterministic (hash01) detail.
export const C = {
  red: '#DA291C', yellow: '#FFC72C', bg: '#0d0806', bun: '#e09a48', bunTop: '#d0812f', seed: '#f6e6c2',
  patty: '#4a2814', cheese: '#ffb21f', lettuce: '#6cbf3a', sauce: '#f2c98a', white: '#f4f1ea',
};

const lathe = (pts: [number, number][], seg = 64) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);

// ---- geometries (module level, created once) ----
const domePts: [number, number][] = [];
for (let i = 0; i <= 24; i++) { const a = (i / 24) * (Math.PI / 2); domePts.push([Math.sin(a) * 1.0, Math.cos(a) * 0.62 + 0.08]); }
domePts.push([1.0, 0.02], [0.97, 0], [0, 0]);
const G_TOP = lathe(domePts);
const G_HEEL = lathe([[0, 0], [0.92, 0], [0.99, 0.05], [1.0, 0.16], [0.97, 0.24], [0, 0.24]]);
const G_CLUB = lathe([[0, 0], [0.93, 0], [0.99, 0.04], [1.0, 0.1], [0.99, 0.16], [0.93, 0.2], [0, 0.2]]);
const G_PATTY = (() => {
  const g = new THREE.CylinderGeometry(1.04, 1.06, 0.2, 72, 3);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z); if (r < 0.5) continue;
    const a = Math.atan2(z, x); const k = 1 + (hash01(Math.round(a * 40), 3) - 0.5) * 0.05;
    p.setX(i, x * k); p.setZ(i, z * k);
  }
  g.computeVertexNormals(); return g;
})();
const G_CHEESE = (() => {
  const g = new THREE.BoxGeometry(1.75, 0.035, 1.75, 16, 1, 16);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); const d = Math.max(0, Math.hypot(x, z) - 0.85); p.setY(i, p.getY(i) - d * d * 0.9); }
  g.rotateY(Math.PI / 4); g.computeVertexNormals(); return g;
})();
const G_LETTUCE = (() => {
  const g = new THREE.TorusGeometry(0.98, 0.07, 10, 160);
  g.rotateX(Math.PI / 2);
  const p = g.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i); const a = Math.atan2(z, x);
    p.setY(i, p.getY(i) * 0.5 + Math.sin(a * 13) * 0.035 + Math.sin(a * 5 + 1) * 0.02);
    const k = 1 + Math.sin(a * 13 + 0.6) * 0.035; p.setX(i, x * k); p.setZ(i, z * k);
  }
  g.computeVertexNormals(); return g;
})();
const G_SAUCE = new THREE.CylinderGeometry(1.0, 1.0, 0.05, 64);
const G_SEED = new THREE.SphereGeometry(0.045, 10, 6);

const M = {
  top: new THREE.MeshPhysicalMaterial({color: C.bunTop, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.35, sheen: 0.4}),
  bun: new THREE.MeshStandardMaterial({color: C.bun, roughness: 0.6}),
  seed: new THREE.MeshStandardMaterial({color: C.seed, roughness: 0.5}),
  patty: new THREE.MeshStandardMaterial({color: C.patty, roughness: 0.92}),
  cheese: new THREE.MeshPhysicalMaterial({color: C.cheese, roughness: 0.3, clearcoat: 0.5}),
  lettuce: new THREE.MeshStandardMaterial({color: C.lettuce, roughness: 0.55}),
  sauce: new THREE.MeshStandardMaterial({color: C.sauce, roughness: 0.35}),
};

const seeds = Array.from({length: 46}, (_, i) => {
  const a = hash01(i, 11) * Math.PI * 2, el = 0.12 + hash01(i, 12) * 1.15; // polar angle from top
  const dir = new THREE.Vector3(Math.sin(el) * Math.cos(a), Math.cos(el), Math.sin(el) * Math.sin(a));
  const pos = new THREE.Vector3(dir.x * 1.0, dir.y * 0.62 + 0.08, dir.z * 1.0);
  const n = new THREE.Vector3(dir.x / 1.0, dir.y / 0.62, dir.z / 1.0).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
  q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash01(i, 13) * 6));
  return {pos: pos.toArray() as [number, number, number], q};
});

// Layer list of a stacked double burger, bottom to top. y = resting height; spread = how much each layer floats apart.
export const LAYERS = [
  {k: 'heel', h: 0.24}, {k: 'sauce', h: 0.05}, {k: 'lettuce', h: 0.08}, {k: 'cheese', h: 0.04}, {k: 'patty', h: 0.2},
  {k: 'club', h: 0.2}, {k: 'sauce', h: 0.05}, {k: 'lettuce', h: 0.08}, {k: 'patty', h: 0.2}, {k: 'top', h: 0.7},
] as const;

const Layer: React.FC<{k: string}> = ({k}) => {
  switch (k) {
    case 'heel': return <mesh geometry={G_HEEL} material={M.bun} />;
    case 'club': return <mesh geometry={G_CLUB} material={M.bun} />;
    case 'patty': return <mesh geometry={G_PATTY} material={M.patty} position={[0, 0.1, 0]} />;
    case 'cheese': return <mesh geometry={G_CHEESE} material={M.cheese} position={[0, 0.02, 0]} />;
    case 'lettuce': return <mesh geometry={G_LETTUCE} material={M.lettuce} position={[0, 0.04, 0]} />;
    case 'sauce': return <mesh geometry={G_SAUCE} material={M.sauce} position={[0, 0.025, 0]} />;
    case 'top': return (
      <group>
        <mesh geometry={G_TOP} material={M.top} />
        {seeds.map((s, i) => <mesh key={i} geometry={G_SEED} material={M.seed} position={s.pos} quaternion={s.q} scale={[1, 0.35, 0.6]} />)}
      </group>
    );
    default: return null;
  }
};

// spread 0 = stacked burger, 1 = fully exploded (layers float apart).
export const Burger: React.FC<{spread?: number; gap?: number} & ThreeElements['group']> = ({spread = 0, gap = 0.55, ...rest}) => {
  let y = 0;
  return (
    <group {...rest}>
      {LAYERS.map((l, i) => {
        const yy = y + i * gap * spread; y += l.h * 0.92;
        const tilt = spread * (hash01(i, 21) - 0.5) * 0.35;
        return <group key={i} position={[0, yy, 0]} rotation={[tilt, hash01(i, 22) * 3, tilt * 0.6]}><Layer k={l.k} /></group>;
      })}
    </group>
  );
};

// ---- fries ----
const G_CARTON = (() => { const g = new THREE.CylinderGeometry(0.62, 0.45, 1.25, 4, 1, false); g.rotateY(Math.PI / 4); g.scale(1, 1, 0.55); return g; })();
const G_FRY = new THREE.BoxGeometry(0.075, 1.0, 0.075);
const M_CARTON = new THREE.MeshPhysicalMaterial({color: C.red, roughness: 0.4, clearcoat: 0.4});
const M_FRY = new THREE.MeshStandardMaterial({color: '#ffcf4a', roughness: 0.55, emissive: '#6a3c00', emissiveIntensity: 0.25});
const fries = Array.from({length: 26}, (_, i) => ({
  x: (hash01(i, 31) - 0.5) * 0.75, z: (hash01(i, 32) - 0.5) * 0.3, y: 0.55 + hash01(i, 33) * 0.35,
  rz: (hash01(i, 34) - 0.5) * 0.35, rx: (hash01(i, 35) - 0.5) * 0.2,
}));
export const Fries: React.FC<ThreeElements['group']> = (props) => (
  <group {...props}>
    {fries.map((f, i) => <mesh key={i} geometry={G_FRY} material={M_FRY} position={[f.x, f.y, f.z]} rotation={[f.rx, 0, f.rz]} />)}
    <mesh geometry={G_CARTON} material={M_CARTON} />
  </group>
);
export const FRY_GEO = G_FRY; export const FRY_MAT = M_FRY;

// ---- drink cup ----
const G_CUP = new THREE.CylinderGeometry(0.55, 0.42, 1.5, 48);
const G_BAND = new THREE.CylinderGeometry(0.535, 0.505, 0.28, 48);
const G_LID = new THREE.CylinderGeometry(0.6, 0.58, 0.1, 48);
const G_STRAW = new THREE.CylinderGeometry(0.045, 0.045, 1.0, 12);
const M_CUP = new THREE.MeshPhysicalMaterial({color: C.red, roughness: 0.35, clearcoat: 0.6});
const M_BAND = new THREE.MeshStandardMaterial({color: C.yellow, roughness: 0.4});
const M_LID = new THREE.MeshPhysicalMaterial({color: C.white, roughness: 0.25, clearcoat: 0.8});
export const Cup: React.FC<ThreeElements['group']> = (props) => (
  <group {...props}>
    <mesh geometry={G_CUP} material={M_CUP} />
    <mesh geometry={G_BAND} material={M_BAND} position={[0, 0.1, 0]} />
    <mesh geometry={G_LID} material={M_LID} position={[0, 0.8, 0]} />
    <mesh geometry={G_STRAW} material={M_LID} position={[0.12, 1.25, 0]} rotation={[0, 0, -0.18]} />
  </group>
);

// ---- golden arches (stylised, extruded, real thickness) ----
// Each arch: outer parabola-like curve from foot to foot, inner curve back. u in [-1,1].
const archShape = (cx: number, hw: number, H: number, t: number) => {
  const s = new THREE.Shape(); const N = 60;
  const f = (u: number, w: number, h: number) => h * (1 - Math.pow(Math.abs(u), 2.35));
  for (let i = 0; i <= N; i++) { const u = -1 + (2 * i) / N; const x = cx + u * hw; const y = f(u, hw, H); i ? s.lineTo(x, y) : s.moveTo(x, y); }
  const hw2 = hw - t, H2 = H - t * 1.25;
  for (let i = N; i >= 0; i--) { const u = -1 + (2 * i) / N; s.lineTo(cx + u * hw2, Math.max(0, f(u, hw2, H2))); }
  s.closePath(); return s;
};
export const ARCH = {hw: 0.56, H: 1.75, t: 0.2, gap: 0.5};
export const archShapes = () => [archShape(-ARCH.gap, ARCH.hw, ARCH.H, ARCH.t), archShape(ARCH.gap, ARCH.hw, ARCH.H, ARCH.t)];
// signed test used for voxel assembly: is point inside one of the arch ribbons?
export const insideArches = (x: number, y: number) => {
  const f = (u: number, h: number) => h * (1 - Math.pow(Math.abs(u), 2.35));
  for (const cx of [-ARCH.gap, ARCH.gap]) {
    const u1 = (x - cx) / ARCH.hw, u2 = (x - cx) / (ARCH.hw - ARCH.t);
    if (Math.abs(u1) > 1 || y < 0) continue;
    const yo = f(u1, ARCH.H); const yi = Math.abs(u2) <= 1 ? Math.max(0, f(u2, ARCH.H - ARCH.t * 1.25)) : -1;
    if (y <= yo && y >= yi) return true;
  }
  return false;
};
const M_ARCH = new THREE.MeshPhysicalMaterial({color: C.yellow, roughness: 0.28, metalness: 0.35, clearcoat: 0.7, emissive: '#5a3a00', emissiveIntensity: 0.35});
export const Arches: React.FC<ThreeElements['group'] & {mat?: THREE.Material}> = ({mat = M_ARCH, ...props}) => {
  const geo = useMemo(() => {
    const g = new THREE.ExtrudeGeometry(archShapes(), {depth: 0.22, bevelEnabled: true, bevelThickness: 0.03, bevelSize: 0.02, bevelSegments: 3, curveSegments: 8});
    g.translate(0, 0, -0.11); return g;
  }, []);
  return <group {...props}><mesh geometry={geo} material={mat} /></group>;
};
export const ARCH_MAT = M_ARCH;
