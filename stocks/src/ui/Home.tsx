import { type ComponentChildren, toChildArray, type VNode } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { backend } from '#backend';
import { ApiError } from '../backend.ts';
import { fromMa150 } from '../lib/market.ts';
import { unrealized } from '../lib/position.ts';
import { sectorOf } from '../lib/sectors.ts';
import { day, pct, pctPlain, usdSigned } from '../lib/format.ts';
import type { Rec, SearchHit, StockData } from '../lib/types.ts';
import { app, changeOf, changeText, liveBars, loadBars, loadInfo, notes, positionOf, priceOf, priceText, put, refreshQuotes, stateDefs, stateOf, stock, stocks, trades, useStore } from '../store.ts';
import { Feed, nextIn } from './Research.tsx';
import { errorText, Icon, Logo, N, Sheet, toast, tone } from './bits.tsx';
import { calm } from './motion.tsx';
import { cameFrom, go } from '../route.ts';

export function Spark({ ticker }: { ticker: string }) {
  // 30 trading days of movement means 31 closes.
  const c = liveBars(ticker).slice(-31).map((r) => r[4]);
  if (c.length < 2) return <p class="spark-none">{app.barErrors[ticker] ? errorText(app.barErrors[ticker]) : 'הגרף נטען'}</p>;
  const lo = Math.min(...c), span = Math.max(...c) - lo || 1, W = 240, H = 104, pad = 9;
  const pts = c.map((v, i) => [pad + (i / (c.length - 1)) * (W - 2 * pad), pad + (1 - (v - lo) / span) * (H - 2 * pad)]);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
  const move = (c.at(-1)! / c[0] - 1) * 100, end = pts.at(-1)!;
  return (
    <svg class={'spark ' + (move < 0 ? 'down' : 'up')} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`30 ימי מסחר: ${pct(move, 1)}`}>
      <path class="fill" d={`${d}L${end[0].toFixed(1)} ${H}L${pts[0][0]} ${H}Z`} /><path class="halo" d={d} pathLength={1} /><path class="ink" d={d} pathLength={1} /><circle class="ping" cx={end[0]} cy={end[1]} r="3" /><circle cx={end[0]} cy={end[1]} r="3" />
    </svg>
  );
}

// Each state keeps its own colour everywhere. Green and red stay with prices.
const TINTS = ['#ffb27a', '#ffe07a', '#7fd4ff', '#d3a8ff', '#ff9ed2', '#a9b8ff'];
export const tint = (id?: string) => { const i = stateDefs().findIndex((s) => s.id === id); return { '--tint': i < 0 ? '#c9d6ff' : TINTS[i % TINTS.length] }; };

export function Average({ ticker }: { ticker: string }) {
  const d = fromMa150(liveBars(ticker));
  return d == null ? <>הממוצע נטען</> : <><N>{pctPlain(d)}</N> {d >= 0 ? 'מעל ממוצע ' : 'מתחת לממוצע '}<N>150</N></>;
}

/** With a mouse the front card leans a little towards the pointer and the light on it follows. */
function lean(e: PointerEvent) {
  if (e.pointerType !== 'mouse' || e.buttons || calm()) return;
  const el = e.currentTarget as HTMLElement, r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  el.style.setProperty('--rx', `${(0.5 - y) * 7}deg`); el.style.setProperty('--ry', `${(x - 0.5) * 9}deg`); el.style.setProperty('--mx', `${x * 100}%`); el.style.setProperty('--my', `${y * 100}%`);
}
const straight = (el: HTMLElement) => ['--rx', '--ry', '--mx', '--my'].forEach((k) => el.style.removeProperty(k));

function Card({ rec }: { rec: Rec<StockData> }) {
  const t = rec.ticker!, price = priceOf(t), change = changeOf(t);
  const p = positionOf(t), u = p && p.qty > 0 && price != null ? unrealized(p, price) : null;
  // Only what decides whether to open it. News, reports and the rest wait inside and below.
  const next = app.info[t]?.next, soon = next && Date.parse(next.date) - Date.now() < 14 * 864e5;
  const s = stateOf(t);
  const line = notes(t).map((n) => n.data.body.trim().split('\n')[0]).find(Boolean);
  return (
    <a class="card" draggable={false} href={'#s-' + t} data-t={t} style={tint(s?.id)} onPointerMove={lean} onPointerLeave={(e) => straight(e.currentTarget)} onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); go('s-' + t, e.currentTarget as HTMLElement); }}>
      <div class="card-top">
        <Logo ticker={t} src={rec.data.logo} />
        <div class="who"><h2 dir="auto">{rec.data.name}</h2><p><N>{t}</N> · {rec.data.sector}</p></div>
      </div>
      <p class="price"><N class="now">{price == null ? '—' : priceText(t, price)}</N>{change != null && <N class={'pill ' + tone(change)}>{changeText(t)}</N>}</p>
      <Spark ticker={t} />
      {s && <p class="mood" style={tint(s.id)}>{s.name}</p>}
      <p class="status"><Average ticker={t} /></p>
      {line && <p class="line" dir="auto">{line}</p>}
      <div class="card-end">
      {soon && <p class="when">דוח <N>{day(next.date)}</N>, {nextIn(next.date)}</p>}
      {u && <p class="held">מאז שנכנסתי <span class={'glow ' + tone(u.gain)}><N>{usdSigned(u.gain)}</N> <N>{pct(u.pct)}</N></span></p>}
      {p && p.qty === 0 && p.closedOn && <p class="held">נסגרה <span class={'glow ' + tone(p.realized)}><N>{usdSigned(p.realized)}</N></span></p>}
      </div>
    </a>
  );
}

/** One card in front and one behind it on each side, going round in a circle. Moved by a finger, a mouse, the arrow keys or the buttons. */
function Carousel({ children }: { children: ComponentChildren }) {
  const list = toChildArray(children), n = list.length;
  const box = useRef<HTMLDivElement>(null), anim = useRef(0), pos = useRef(0);
  const [at, setAt] = useState(0);
  const wrap = (x: number) => ((x % n) + n) % n;
  const paint = () => {
    // The stars behind drift with the cards, the near ones more.
    document.querySelector<HTMLElement>('.space')?.style.setProperty('--pan', String(Math.sin((pos.current / n) * Math.PI * 2).toFixed(3)));
    for (const [i, el] of [...box.current!.children].entries()) {
      let d = wrap(i - pos.current); if (d > n / 2) d -= n;
      const a = Math.abs(d), e = el as HTMLElement;
      e.style.setProperty('--d', d.toFixed(4)); e.style.setProperty('--a', Math.min(a, 1).toFixed(4));
      e.style.opacity = String(Math.max(0, Math.min(1, 2.6 - 1.6 * a))); e.style.visibility = a > 1.62 ? 'hidden' : '';
      e.style.zIndex = String(20 - Math.round(a * 4)); e.inert = a > 0.5; e.classList.toggle('front', a <= 0.5);
    }
  };
  const settle = (to: number) => {
    cancelAnimationFrame(anim.current); kept = wrap(to); setAt(kept);
    const from = pos.current, t0 = performance.now(), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const step = (t: number) => {
      const k = calm ? 1 : Math.min(1, Math.max(0, (t - t0) / 420)); pos.current = from + (to - from) * (1 - (1 - k) ** 3);
      if (k === 1) pos.current = wrap(to);
      paint(); if (k < 1) anim.current = requestAnimationFrame(step);
    };
    step(t0);
  };
  const move = (by: number) => { const focused = box.current!.contains(document.activeElement); settle(Math.round(pos.current) + by); if (focused) (box.current!.children[kept].firstElementChild as HTMLElement).focus({ preventScroll: true }); };
  useLayoutEffect(() => {
    const t = cameFrom(), i = t ? [...box.current!.children].findIndex((c) => (c.firstElementChild as HTMLElement)?.dataset.t === t) : -1;
    kept = pos.current = Math.min(i < 0 ? kept : i, n - 1); setAt(kept);
    let rest = 0;
    const wheel = (e: WheelEvent) => { if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); if (Math.abs(e.deltaX) < 12 || e.timeStamp < rest) return; rest = e.timeStamp + 520; mover.current(e.deltaX < 0 ? 1 : -1); };
    const el = box.current!; el.addEventListener('wheel', wheel, { passive: false });
    return () => { cancelAnimationFrame(anim.current); el.removeEventListener('wheel', wheel); };
  }, []);
  const mover = useRef(move); mover.current = move;
  useLayoutEffect(() => { if (pos.current > n - 1) { kept = pos.current = n - 1; setAt(kept); } paint(); });

  // The page reads right to left: the next card waits on the left, and pulling to the right brings it.
  const grab = (d: PointerEvent) => {
    if (n < 2 || d.button !== 0) return;
    const el = box.current!, from = pos.current, width = (el.firstElementChild as HTMLElement).offsetWidth; let moved = false, x = d.clientX, when = d.timeStamp, speed = 0;
    const drag = (m: PointerEvent) => {
      if (m.pointerId !== d.pointerId) return;
      const dx = m.clientX - d.clientX;
      if (!moved && Math.abs(dx) < 7) return;
      if (!moved) { moved = true; cancelAnimationFrame(anim.current); el.classList.add('dragging'); }
      speed = (m.clientX - x) / Math.max(1, m.timeStamp - when); x = m.clientX; when = m.timeStamp;
      pos.current = from + Math.max(-1, Math.min(1, dx / (width * 0.8))); paint();
    };
    const drop = (u: PointerEvent) => {
      if (u.pointerId !== d.pointerId) return;
      removeEventListener('pointermove', drag); removeEventListener('pointerup', drop); removeEventListener('pointercancel', drop); el.classList.remove('dragging');
      if (!moved) return;
      const stop = (c: Event) => { c.preventDefault(); c.stopPropagation(); };
      el.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => el.removeEventListener('click', stop, true), 60);
      const by = pos.current - from, base = Math.round(from);
      settle(Math.abs(speed) > 0.35 && speed * by > 0 ? base + Math.sign(by) : base + (Math.abs(by) > 0.3 ? Math.sign(by) : 0));
    };
    addEventListener('pointermove', drag); addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  };
  return (
    <div class="reel">
      <div class="cards" ref={box} role="group" aria-label="הרשימה שלי, כרטיס אחד בכל פעם" onPointerDown={grab}
        onClick={(e) => { if (e.target !== e.currentTarget || n < 2) return; const r = e.currentTarget.getBoundingClientRect(); move(e.clientX < r.left + r.width / 2 ? 1 : -1); }}
        onKeyDown={(e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); move(e.key === 'ArrowLeft' ? 1 : -1); } }}>
        {list.map((c) => <div class="slot" key={(c as VNode).key}>{c}</div>)}
      </div>
      {n > 1 && <div class="turn">
        <button class="round" onClick={() => move(-1)} aria-label="הקודמת"><Icon name="back" /></button>
        <span aria-live="polite"><N>{at + 1}</N> מתוך <N>{n}</N></span>
        <button class="round" onClick={() => move(1)} aria-label="הבאה"><Icon name="next" /></button>
      </div>}
    </div>
  );
}
let kept = 0;

/** Stays closed on arrival and opens when the person scrolls to it. */
function OnScroll({ children }: { children: ComponentChildren }) {
  const box = useRef<HTMLDivElement>(null), [open, setOpen] = useState(false);
  useEffect(() => { const o = new IntersectionObserver((e) => { if (e[0].isIntersecting) { setOpen(true); o.disconnect(); } }, { rootMargin: '0px 0px -70px 0px' }); o.observe(box.current!); return () => o.disconnect(); }, []);
  return <div id="more" class={'later' + (open ? ' open' : '')} ref={box}>{children}</div>;
}

const SORTS = { recent: 'עודכנו לאחרונה', change: 'שינוי יומי', gain: 'רווח שלי', ma: 'מרחק מממוצע 150', name: 'לפי שם' };
type Sort = keyof typeof SORTS;
const keep = { q: '', state: '', sector: '', sort: 'recent' as Sort };

export function Home() {
  const v = useStore();
  const [f, setF] = useState(keep);
  const [adding, setAdding] = useState(false), [finding, setFinding] = useState(Boolean(keep.q));
  const set = (x: Partial<typeof keep>) => { kept = 0; setF(Object.assign(keep, x) && { ...keep }); };
  const all = stocks(), sectors = [...new Set(all.map((s) => s.data.sector))].sort((a, b) => a.localeCompare(b, 'he'));

  const list = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    const gain = (t: string) => { const p = positionOf(t), pr = priceOf(t); return p?.qty && pr != null ? unrealized(p, pr).pct : -Infinity; };
    const touched = (t: string) => Math.max(stock(t)?.data.addedAt ?? 0, ...notes(t).map((n) => n.updatedAt), ...trades(t).map((n) => n.updatedAt));
    const by: Record<Sort, (r: Rec<StockData>) => number> = {
      recent: (r) => touched(r.ticker!), change: (r) => changeOf(r.ticker!) ?? -Infinity, gain: (r) => gain(r.ticker!),
      ma: (r) => fromMa150(liveBars(r.ticker!)) ?? -Infinity, name: () => 0,
    };
    return all
      .filter((r) => (!q || `${r.ticker} ${r.data.name} ${notes(r.ticker!).map((n) => n.data.body).join(' ')}`.toLowerCase().includes(q)) &&
        (!f.sector || r.data.sector === f.sector) &&
        (!f.state || (f.state === 'held' ? (positionOf(r.ticker!)?.qty ?? 0) > 0 : stateOf(r.ticker!)?.id === f.state)))
      .map((r) => [by[f.sort](r), r] as const)
      .sort((a, b) => (b[0] === a[0] ? a[1].data.name.localeCompare(b[1].data.name) : b[0] > a[0] ? 1 : -1)).map((x) => x[1]);
  }, [v, f]);

  return (
    <main class="home">
      <div class="first">
      <header class="top">
        <h1>המניות שלי</h1>
        {backend.world && <button class="round globe" onClick={() => go('world')} aria-label="חדשות מהעולם"><Icon name="globe" /></button>}
        {all.length > 0 && <button class={'round' + (finding || f.q || f.sector || f.sort !== 'recent' ? ' on' : '')} aria-expanded={finding} aria-label="חיפוש ומיון" onClick={() => { if (finding) set({ q: '' }); setFinding(!finding); }}><Icon name="search" /></button>}
        {!all.length && <button class="round" onClick={() => go('prefs')} aria-label="הגדרות"><Icon name="gear" /></button>}
        <button class="round add" onClick={() => setAdding(true)} aria-label="הוספה"><Icon name="plus" /></button>
      </header>
      {app.quoteError && <p class="warn">{errorText(app.quoteError)}. המחירים שמוצגים הם האחרונים שנשמרו.</p>}
      {all.length > 0 && (
        <div class="tools">
          <div class="moods" role="group" aria-label="סינון לפי מצב">
            {[{ id: '', name: 'הכול' }, { id: 'held', name: 'נכנסתי' }, ...stateDefs()].map((s) => (
              <button key={s.id} style={tint(s.id)} aria-pressed={f.state === s.id} onClick={() => set({ state: s.id })}>{s.name}</button>
            ))}
          </div>
          {finding && <div class="picks"><label class="find"><Icon name="search" /><input id="find" type="search" autofocus placeholder="שם, טיקר או משהו שכתבתי" value={f.q} onInput={(e) => set({ q: e.currentTarget.value })} /></label>
            <select aria-label="תחום" value={f.sector} onChange={(e) => set({ sector: e.currentTarget.value })}>
              <option value="">כל התחומים</option>{sectors.map((s) => <option key={s}>{s}</option>)}
            </select>
            <select aria-label="מיון" value={f.sort} onChange={(e) => set({ sort: e.currentTarget.value as Sort })}>
              {Object.entries(SORTS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            </select>
          </div>}
        </div>
      )}
      {list.length > 0 && <Carousel key={f.q + f.state + f.sector + f.sort}>{list.map((r) => <Card key={r.id} rec={r} />)}</Carousel>}
      {list.length > 0 && <button class="deeper" onClick={() => document.getElementById('more')!.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })}>חדשות ודוחות<Icon name="down" /></button>}
      {!all.length && <div class="empty"><h2>השמיים ריקים</h2><p>מוסיפים מניה, מדד או קרן סל, והמחיר, הגרף והחדשות מתמלאים לבד.</p><button class="btn main" onClick={() => setAdding(true)}>הוספה ראשונה</button></div>}
      {all.length > 0 && !list.length && <div class="empty"><p>אין כאן משהו שמתאים לסינון.</p><button class="btn" onClick={() => set({ q: '', state: '', sector: '' })}>ניקוי הסינון</button></div>}
      </div>
      {list.length > 0 && <OnScroll><Feed tickers={list.map((r) => r.ticker!)} /></OnScroll>}
      {all.length > 0 && <p class="tail"><button class="btn" onClick={() => go('prefs')}><Icon name="gear" />הגדרות וגיבוי</button></p>}
      {adding && <Add onClose={() => setAdding(false)} />}
    </main>
  );
}

const ORDER = ['ארה"ב', 'קרנות סל', 'סקטורים', 'סחורות וקריפטו', 'תנודתיות ופחד', 'ריבית ודולר', 'ישראל', 'אירופה', 'אסיה', 'שאר העולם'];

function Add({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const run = useRef(0);
  const [browse, setBrowse] = useState<SearchHit[]>([]), [group, setGroup] = useState('ארה"ב');
  const groups = [...new Set(browse.map((h) => h.group!))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  useEffect(() => { backend.markets?.().then(setBrowse).catch(() => {}); }, []);
  useEffect(() => {
    const id = ++run.current;
    setErr('');
    if (!q.trim()) { setHits(null); return; }
    const t = setTimeout(async () => {
      try { const r = await backend.search(q.trim()); if (id === run.current) setHits(r); }
      catch (e) { if (id === run.current) { setHits(null); setErr(errorText(e instanceof ApiError ? e.code : null)); } }
    }, 300);
    return () => clearTimeout(t);
  }, [q]);
  const add = async (h: SearchHit) => {
    if (stock(h.ticker)) { onClose(); go('s-' + h.ticker); return; }
    setBusy(h.ticker);
    try {
      const p = await backend.profile(h.ticker);
      put<StockData>('stock', h.ticker, { name: p.name || h.name, sector: p.name ? sectorOf(p.industry) : 'קרן סל', logo: p.logo, addedAt: Date.now(), ...(p.industry.startsWith('index:') && { market: p.industry.slice(6) }) }, 'stock:' + h.ticker);
      refreshQuotes(h.ticker); loadBars(h.ticker); loadInfo(h.ticker);
      onClose(); go('s-' + h.ticker); toast(`${h.ticker} נוסף לרשימה`);
    } catch (e) { setErr(errorText(e instanceof ApiError ? e.code : null)); setBusy(''); }
  };
  return (
    <Sheet title="מה להוסיף?" onClose={onClose}>
      <label class="find"><Icon name="search" /><input id="add-stock" dir={backend.markets ? 'auto' : 'ltr'} autofocus={!backend.markets} autocomplete="off" autocapitalize="off" spellcheck={false} placeholder={backend.markets ? 'נאסד"ק, זהב, NVDA, Nvidia' : 'NVDA / Nvidia'} value={q} onInput={(e) => setQ(e.currentTarget.value)} /></label>
      {err && <p class="warn">{err}</p>}
      {hits && !hits.length && <p class="soft">{backend.page ? 'לא נמצא. יש כאן את 2,400 המניות הגדולות בארה"ב, וגם מדדים, קרנות סל וסחורות. במניות כדאי לנסות את הטיקר או את השם באנגלית.' : 'לא נמצאה מניה אמריקאית כזו. כדאי לנסות את הטיקר או את השם באנגלית.'}</p>}
      {!hits && groups.length > 0 && <div class="topics" role="group" aria-label="מדדים וקרנות לפי קבוצה">{groups.map((g) => <button key={g} aria-pressed={g === group} onClick={() => setGroup(g)}>{g}</button>)}</div>}
      <div class="hits" key={hits ? 'found' : group}>{(hits ?? browse.filter((h) => h.group === group)).map((h) => (
        <button key={h.ticker} disabled={Boolean(busy)} onClick={() => add(h)}>
          <N>{h.ticker}</N><span dir={h.group ? 'rtl' : 'ltr'}>{h.name}</span><small>{busy === h.ticker ? 'מוסיף' : stock(h.ticker) ? 'כבר אצלך' : hits && h.group ? h.group : ''}</small>
        </button>))}</div>
    </Sheet>
  );
}
