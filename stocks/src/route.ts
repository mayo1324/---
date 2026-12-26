import { useEffect, useState } from 'preact/hooks';

export const route = () => decodeURIComponent(location.hash.slice(1));
export const openTicker = () => (route().startsWith('s-') ? route().slice(2) : null);
const scroll: Record<string, number> = {};
let last = route();
/** The stock whose page was open last, once: the home page brings its card into view. */
export const cameFrom = () => { const t = opened; opened = ''; return t; };
let opened = '';
let redraw: (r: string) => void = () => {};
const settle = () => new Promise((r) => setTimeout(r, 30));

async function draw(from?: HTMLElement) {
  const next = route();
  if (next === last) return;
  scroll[last] = scrollY;
  const back = last.startsWith('s-') ? last.slice(2) : '';
  if (back) opened = back;
  const update = async () => {
    if (from) from.style.viewTransitionName = '';
    last = next; redraw(next); await settle();
    scrollTo(0, next.startsWith('s-') ? 0 : scroll[next] ?? 0);
    // On the way back the page folds into its card.
    const card = !next && back ? document.querySelector<HTMLElement>(`.card[data-t="${CSS.escape(back)}"]`) : null;
    if (card) { card.style.viewTransitionName = 'stock'; setTimeout(() => { card.style.viewTransitionName = ''; }, 700); }
  };
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { await update(); return; }
  if (from) from.style.viewTransitionName = 'stock';
  document.startViewTransition(update).finished.catch(() => {});
}
let tapped: HTMLElement | undefined;
export function go(to: string, from?: HTMLElement) { tapped = from; if (route() === to) return; location.hash = to; }
export function useRoute() {
  const [r, set] = useState(route());
  useEffect(() => { redraw = set; const f = () => { draw(tapped); tapped = undefined; }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return r;
}
