import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** A section that settles into place when it first comes into view; what is inside can wait for `.seen` too. */
export function Part({ class: c = '', children, ...rest }: { class?: string; children: ComponentChildren } & Omit<JSX.IntrinsicElements['section'], 'class'>) {
  const ref = useRef<HTMLElement>(null), [seen, setSeen] = useState(calm);
  useEffect(() => {
    if (seen) return;
    const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { setSeen(true); o.disconnect(); } }, { rootMargin: '0px 0px -8% 0px' });
    o.observe(ref.current!); return () => o.disconnect();
  }, []);
  return <section {...rest} ref={ref} class={`part ${c}${seen ? ' seen' : ''}`}>{children}</section>;
}

/** Marks a sticky bar while it is held at the top, so it gets its backing only then. */
export function useStuck<T extends HTMLElement>(ready = true) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const f = () => ref.current?.classList.toggle('stuck', ref.current.getBoundingClientRect().top <= 0);
    f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f);
  }, [ready]);
  return ref;
}

/** A number that runs to its new value. The final text is always the exact one. */
export function Roll({ value, text }: { value: number; text: (v: number) => string }) {
  const [now, setNow] = useState(value), from = useRef<number | null>(null);
  useLayoutEffect(() => {
    const a = from.current ?? value * 0.94; from.current = value;
    if (calm() || a === value) { setNow(value); return; }
    const t0 = performance.now(); let id = 0;
    const step = (t: number) => { const k = Math.min(1, Math.max(0, (t - t0) / 650)); setNow(k === 1 ? value : a + (value - a) * (1 - (1 - k) ** 4)); if (k < 1) id = requestAnimationFrame(step); };
    setNow(a); id = requestAnimationFrame(step);
    // A page in the background gets no frames: the number must still end up right.
    const end = setTimeout(() => setNow(value), 900);
    return () => { cancelAnimationFrame(id); clearTimeout(end); };
  }, [value]);
  return <>{text(now)}</>;
}
