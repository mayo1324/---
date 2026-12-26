import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { backend } from '#backend';
import { ApiError } from '../backend.ts';
import { fromMa150 } from '../lib/market.ts';
import { unrealized } from '../lib/position.ts';
import { sectorOf } from '../lib/sectors.ts';
import { day, pct, pctPlain, usd, usdSigned } from '../lib/format.ts';
import type { Rec, SearchHit, StockData } from '../lib/types.ts';
import { app, briefOf, changeOf, liveBars, loadBars, loadInfo, notes, positionOf, priceOf, put, refreshQuotes, stateDefs, stateOf, stock, stocks, trades, useStore } from '../store.ts';
import { Feed, nextIn } from './Research.tsx';
import { errorText, Icon, Logo, N, Sheet, toast, tone } from './bits.tsx';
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
      <path class="halo" d={d} /><path d={d} /><circle cx={end[0]} cy={end[1]} r="3" />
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

function Card({ rec }: { rec: Rec<StockData> }) {
  const t = rec.ticker!, price = priceOf(t), change = changeOf(t);
  const p = positionOf(t), u = p && p.qty > 0 && price != null ? unrealized(p, price) : null;
  const list = app.info[t]?.news ?? [], next = app.info[t]?.next, told = briefOf(t)?.news;
  const head = list.map((n) => told?.[n.url]?.title).find(Boolean) ?? list[0]?.title;
  const s = stateOf(t);
  const line = notes(t).map((n) => n.data.body.trim().split('\n')[0]).find(Boolean);
  return (
    <a class="card" draggable={false} href={'#s-' + t} data-t={t} onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); go('s-' + t, e.currentTarget as HTMLElement); }}>
      <div class="card-top">
        <Logo ticker={t} src={rec.data.logo} />
        <div class="who"><h2 dir="auto">{rec.data.name}</h2><p><N>{t}</N> · {rec.data.sector}</p></div>
      </div>
      <p class="price"><N class="now">{price == null ? '—' : usd(price)}</N>{change != null && <N class={tone(change)}>{pct(change)}</N>}</p>
      <Spark ticker={t} />
      <p class={'mood' + (s ? '' : ' none')} style={tint(s?.id)}>{s?.name ?? 'עוד בלי מצב'}</p>
      <p class="status"><Average ticker={t} /></p>
      {line ? <p class="line" dir="auto">{line}</p> : <p class="line none">עוד לא כתבת עליה</p>}
      <div class="card-end">
      {head && <p class="fresh" dir="auto">{head}</p>}
      {next && <p class="when">דוח <N>{day(next.date)}</N>, {nextIn(next.date)}</p>}
      {u && <p class="held">מאז שנכנסתי <span class={'glow ' + tone(u.gain)}><N>{usdSigned(u.gain)}</N> <N>{pct(u.pct)}</N></span></p>}
      {p && p.qty === 0 && p.closedOn && <p class="held">נסגרה <span class={'glow ' + tone(p.realized)}><N>{usdSigned(p.realized)}</N></span></p>}
      </div>
    </a>
  );
}

/** Cards side by side, moved by a finger, the arrow keys or the buttons a mouse gets. */
function Carousel({ children }: { children: ComponentChildren }) {
  const box = useRef<HTMLDivElement>(null);
  const [end, setEnd] = useState({ a: true, b: false });
  const look = () => { const e = box.current; if (e) setEnd({ a: Math.abs(e.scrollLeft) < 8, b: Math.abs(e.scrollLeft) + e.clientWidth > e.scrollWidth - 8 }); };
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  // The page reads right to left, so forward is to the left.
  const move = (n: number) => { const e = box.current!; e.scrollBy({ left: -n * Math.max(e.firstElementChild!.clientWidth + 12, e.clientWidth * 0.7), behavior: calm() ? 'auto' : 'smooth' }); };
  useLayoutEffect(() => { const e = box.current!, t = cameFrom(), at = t ? [...e.children].findIndex((c) => (c as HTMLElement).dataset.t === t) : -1;
    e.scrollLeft = at < 0 ? -kept : -at * ((e.firstElementChild as HTMLElement).offsetWidth + 12);
    look(); const o = new ResizeObserver(look); o.observe(e); return () => { o.disconnect(); }; }, []);
  // A mouse can hold the row and drag it, like a finger does. Letting go settles on the nearest card.
  const grab = (d: PointerEvent) => {
    if (d.pointerType !== 'mouse' || d.button !== 0) return;
    const e = box.current!, from = e.scrollLeft; let moved = false;
    const drag = (m: PointerEvent) => { if (!moved && Math.abs(m.clientX - d.clientX) < 6) return; moved = true; e.classList.add('held-by-mouse'); e.scrollLeft = from - (m.clientX - d.clientX); };
    const drop = () => {
      removeEventListener('pointermove', drag); removeEventListener('pointerup', drop); removeEventListener('pointercancel', drop);
      if (!moved) return;
      const stop = (c: Event) => { c.preventDefault(); c.stopPropagation(); };
      e.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => e.removeEventListener('click', stop, true), 0);
      const step = (e.firstElementChild as HTMLElement).offsetWidth + 12;
      e.scrollTo({ left: Math.round(e.scrollLeft / step) * step, behavior: calm() ? 'auto' : 'smooth' });
      setTimeout(() => e.classList.remove('held-by-mouse'), 450);
    };
    addEventListener('pointermove', drag); addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  };
  return (
    <div class="reel">
      <div class="cards" ref={box} onPointerDown={grab} role="group" aria-label="המניות, גלילה לצדדים" onScroll={() => { kept = Math.abs(box.current!.scrollLeft); look(); }}
        onKeyDown={(e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); move(e.key === 'ArrowLeft' ? 1 : -1); } }}>{children}</div>
      {!end.a && <button class="round side prev" onClick={() => move(-1)} aria-label="המניות הקודמות"><Icon name="back" /></button>}
      {!end.b && <button class="round side next" onClick={() => move(1)} aria-label="המניות הבאות"><Icon name="next" /></button>}
    </div>
  );
}
let kept = 0;

const SORTS = { recent: 'עודכנו לאחרונה', change: 'שינוי יומי', gain: 'רווח שלי', ma: 'מרחק מממוצע 150', name: 'לפי שם' };
type Sort = keyof typeof SORTS;
const keep = { q: '', state: '', sector: '', sort: 'recent' as Sort };

export function Home() {
  const v = useStore();
  const [f, setF] = useState(keep);
  const [adding, setAdding] = useState(false), [more, setMore] = useState(false);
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
      <header class="top">
        <h1>המניות שלי</h1>
        <button class="round" onClick={() => go('prefs')} aria-label="הגדרות"><Icon name="gear" /></button>
        <button class="btn add" onClick={() => setAdding(true)}><Icon name="plus" />מניה</button>
      </header>
      {app.quoteError && <p class="warn">{errorText(app.quoteError)}. המחירים שמוצגים הם האחרונים שנשמרו.</p>}
      {all.length > 0 && (
        <div class="tools">
          <div class="moods" role="group" aria-label="סינון לפי מצב">
            {[{ id: '', name: 'הכול' }, { id: 'held', name: 'נכנסתי' }, ...stateDefs()].map((s) => (
              <button key={s.id} style={tint(s.id)} aria-pressed={f.state === s.id} onClick={() => set({ state: s.id })}>{s.name}</button>
            ))}
          </div>
          <div class="seek"><label class="find"><Icon name="search" /><input id="find" type="search" placeholder="חיפוש בשם, בטיקר או במה שכתבתי" value={f.q} onInput={(e) => set({ q: e.currentTarget.value })} /></label>
            <button class={'round' + (f.sector || f.sort !== 'recent' ? ' on' : '')} aria-expanded={more} aria-label="תחום ומיון" onClick={() => setMore(!more)}><Icon name="sort" /></button></div>
          {more && <div class="picks">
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
      {list.length > 0 && <Feed tickers={list.map((r) => r.ticker!)} />}
      {!all.length && <div class="empty"><h2>השמיים ריקים</h2><p>מוסיפים מניה ראשונה, והלוגו, התחום, המחיר והגרף מתמלאים לבד.</p><button class="btn main" onClick={() => setAdding(true)}>הוספת מניה</button></div>}
      {all.length > 0 && !list.length && <div class="empty"><p>אין מניה שמתאימה לסינון.</p><button class="btn" onClick={() => set({ q: '', state: '', sector: '' })}>ניקוי הסינון</button></div>}
      {adding && <Add onClose={() => setAdding(false)} />}
    </main>
  );
}

function Add({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<SearchHit[] | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState('');
  const run = useRef(0);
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
      put<StockData>('stock', h.ticker, { name: p.name || h.name, sector: p.name ? sectorOf(p.industry) : 'קרן סל', logo: p.logo, addedAt: Date.now() }, 'stock:' + h.ticker);
      refreshQuotes(h.ticker); loadBars(h.ticker); loadInfo(h.ticker);
      onClose(); go('s-' + h.ticker); toast(`${h.ticker} נוספה`);
    } catch (e) { setErr(errorText(e instanceof ApiError ? e.code : null)); setBusy(''); }
  };
  return (
    <Sheet title="איזו מניה להוסיף?" onClose={onClose}>
      <label class="find"><Icon name="search" /><input id="add-stock" dir="ltr" autofocus autocomplete="off" autocapitalize="characters" spellcheck={false} placeholder="NVDA / Nvidia" value={q} onInput={(e) => setQ(e.currentTarget.value)} /></label>
      {err && <p class="warn">{err}</p>}
      {hits && !hits.length && <p class="soft">{backend.page ? 'לא נמצאה. יש כאן את 2,400 המניות הגדולות בארה"ב, בלי קרנות סל. כדאי לנסות את הטיקר או את השם באנגלית.' : 'לא נמצאה מניה אמריקאית כזו. כדאי לנסות את הטיקר או את השם באנגלית.'}</p>}
      <div class="hits">{hits?.map((h) => (
        <button key={h.ticker} disabled={Boolean(busy)} onClick={() => add(h)}>
          <N>{h.ticker}</N><span dir="ltr">{h.name}</span><small>{busy === h.ticker ? 'מוסיף' : stock(h.ticker) ? 'כבר אצלך' : ''}</small>
        </button>))}</div>
    </Sheet>
  );
}
