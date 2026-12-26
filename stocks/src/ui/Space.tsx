import { useEffect, useRef } from 'preact/hooks';

// Drawn once into images; after that only the GPU moves them, so the phone stays cool.
function random(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function stars(size: number, count: number, max: number, seed: number) {
  const c = document.createElement('canvas');
  c.width = c.height = size * 2;
  const g = c.getContext('2d')!, r = random(seed);
  g.scale(2, 2);
  for (let i = 0; i < count; i++) {
    const s = 0.35 + r() ** 4 * max, x = 4 + r() * (size - 8), y = 4 + r() * (size - 8);
    g.fillStyle = `hsl(${r() < 0.2 ? 32 : 205 + r() * 30} 80% ${84 + r() * 14}% / ${0.35 + r() * 0.65})`;
    g.beginPath(); g.arc(x, y, s, 0, 7); g.fill();
  }
  return `url(${c.toDataURL()})`;
}

function nebula(w: number, h: number) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!, img = g.createImageData(w, h), r = random(11), P = Array.from({ length: 4096 }, r);
  const at = (x: number, y: number) => P[((y & 63) << 6) | (x & 63)];
  const noise = (x: number, y: number) => {
    const X = Math.floor(x), Y = Math.floor(y), s = (t: number) => t * t * (3 - 2 * t), u = s(x - X), v = s(y - Y);
    return (at(X, Y) * (1 - u) + at(X + 1, Y) * u) * (1 - v) + (at(X, Y + 1) * (1 - u) + at(X + 1, Y + 1) * u) * v;
  };
  const fbm = (x: number, y: number) => { let a = 0.5, s = 0; for (let i = 0; i < 6; i++) { s += a * noise(x, y); x = x * 2.03 + 7; y = y * 2.03 + 3; a /= 2; } return s; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / w * 3.2, v = y / w * 3.2, q = fbm(u + 1.7, v + 9.2), f = fbm(u + 2.4 * q, v + 2.4 * q + 4);
    // A diagonal river of gas, thin at the edges, with dark dust cut out of it.
    const band = Math.exp(-(((y / h - 0.18 - 0.55 * (x / w)) * 2.6) ** 2));
    const d = Math.max(0, f - 0.36) * 2.6 * band, dust = Math.max(0, q - 0.52) * 2.2, i = (y * w + x) * 4;
    img.data[i] = 40 + 90 * q; img.data[i + 1] = 80 + 90 * f; img.data[i + 2] = 190 + 50 * f;
    img.data[i + 3] = 255 * Math.min(0.62, Math.max(0, d - dust * 0.6));
  }
  g.putImageData(img, 0, 0);
  return `url(${c.toDataURL()})`;
}

export function Space() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const [gas, far, mid, near] = [...ref.current!.children] as HTMLElement[];
    gas.style.backgroundImage = nebula(300, 460);
    far.style.backgroundImage = stars(420, 190, 0.5, 3);
    mid.style.backgroundImage = stars(520, 60, 1.1, 5);
    near.style.backgroundImage = stars(640, 16, 1.9, 8);
    ref.current!.classList.add('on');
  }, []);
  return <div ref={ref} class="space" aria-hidden="true"><i class="gas" /><i class="far" /><i class="mid" /><i class="near" /></div>;
}
