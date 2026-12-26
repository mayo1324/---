import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { backend } from '#backend';
import { ApiError } from '../backend.ts';
import { fromMa150 } from '../lib/market.ts';
import { unrealized } from '../lib/position.ts';
import { sectorOf } from '../lib/sectors.ts';
import { pct, pctPlain, usd, usdSigned } from '../lib/format.ts';
import type { Rec, SearchHit, StockData } from '../lib/types.ts';
import { app, changeOf, liveBars, loadBars, notes, positionOf, priceOf, put, refreshQuotes, stateDefs, stateOf, stock, stocks, trades, useStore } from '../store.ts';
import { errorText, Icon, Logo, N, Sheet, toast, tone } from './bits.tsx';
import { go } from '../route.ts';

export function Spark({ ticker }: { ticker: string }) {
  // 30 trading days of movement means 31 closes.
  const c = liveBars(ticker).slice(-31).map((r) => r[4]);
  if (c.length < 2) return <p class="spark-none">{app.barErrors[ticker] ? errorText(app.barErrors[ticker]) : 'הגרף נטען'}</p>;
  const lo = Math.min(...c), span = Math.max(...c) - lo || 1, W = 320, H = 72, pad = 9;
  const pts = c.map((v, i) => [pad + (i / (c.length - 1)) * (W - 2 * pad), pad + (1 - (v - lo) / span) * (H - 2 * pad)]);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join('');
  const move = (c.at(-1)! / c[0] - 1) * 100, end = pts.at(-1)!;
  return (
    <svg class={'spark ' + (move < 0 ? 'down' : 'up')} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`30 ימי מסחר: ${pct(move, 1)}`}>
      <path class="halo" d={d} /><path d={d} /><circle cx={end[0]} cy={end[1]} r="3" />
    </svg>
  );
}

export function Status({ ticker }: { ticker: string }) {
  const s = stateOf(ticker), d = fromMa150(liveBars(ticker));
  return (
    <>{s?.name ?? 'עוד בלי מצב'}{d != null && <>, <N>{pctPlain(d)}</N> {d >= 0 ? 'מעל ממוצע ' : 'מתחת לממוצע '}<N>150</N></>}</>
  );
}

function Card({ rec }: { rec: Rec<StockData> }) {
  const t = rec.ticker!, price = priceOf(t), change = changeOf(t);
  const p = positionOf(t), u = p && p.qty > 0 && price != null ? unrealized(p, price) : null;
  const line = notes(t).map((n) => n.data.body.trim().split('\n')[0]).find(Boolean);
  return (
    <a class="card" href={'#s-' + t} data-t={t} onClick={(e) => { if (e.metaKey || e.ctrlKey) return; e.preventDefault(); go('s-' + t, e.currentTarget as HTMLElement); }}>
      <div class="card-top">
        <Logo ticker={t} src={rec.data.logo} />
        <div class="who"><h2 dir="auto">{rec.data.name}</h2><p><N>{t}</N> · {rec.data.sector}</p></div>
        <div class="price"><N class="now">{price == null ? '—' : usd(price)}</N>{change != null && <N class={tone(change)}>{pct(change)}</N>}</div>
      </div>
      <Spark ticker={t} />
      <p class="status"><Status ticker={t} /></p>
      {line && <p class="line" dir="auto">{line}</p>}
      {u && <p class="held">מאז שנכנסתי <span class={'glow ' + tone(u.gain)}><N>{usdSigned(u.gain)}</N> <N>{pct(u.pct)}</N></span></p>}
      {p && p.qty === 0 && p.closedOn && <p class="held">נסגרה <span class={'glow ' + tone(p.realized)}><N>{usdSigned(p.realized)}</N></span></p>}
    </a>
  );
}

const SORTS = { recent: 'עודכנו לאחרונה', change: 'שינוי יומי', gain: 'רווח שלי', ma: 'מרחק מממוצע 150', name: 'לפי שם' };
type Sort = keyof typeof SORTS;
const keep = { q: '', state: '', sector: '', sort: 'recent' as Sort };

export function Home() {
  const v = useStore();
  const [f, setF] = useState(keep);
  const [adding, setAdding] = useState(false);
  const set = (x: Partial<typeof keep>) => setF(Object.assign(keep, x) && { ...keep });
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
      {backend.demo && <p class="demo">הדגמה: המחירים אמיתיים ונכונים ל-<N>24.12.26</N>, וההערות והעסקאות הן דוגמאות שהומצאו.</p>}
      {app.quoteError && <p class="warn">{errorText(app.quoteError)}. המחירים שמוצגים הם האחרונים שנשמרו.</p>}
      {all.length > 0 && (
        <div class="tools">
          <label class="find"><Icon name="search" /><input id="find" type="search" placeholder="חיפוש בשם, בטיקר או במה שכתבתי" value={f.q} onInput={(e) => set({ q: e.currentTarget.value })} /></label>
          <div class="chips" role="group" aria-label="סינון לפי מצב">
            {[{ id: '', name: 'הכול' }, { id: 'held', name: 'נכנסתי' }, ...stateDefs()].map((s) => (
              <button key={s.id} aria-pressed={f.state === s.id} onClick={() => set({ state: s.id })}>{s.name}</button>
            ))}
          </div>
          <div class="picks">
            <select aria-label="תחום" value={f.sector} onChange={(e) => set({ sector: e.currentTarget.value })}>
              <option value="">כל התחומים</option>{sectors.map((s) => <option key={s}>{s}</option>)}
            </select>
            <select aria-label="מיון" value={f.sort} onChange={(e) => set({ sort: e.currentTarget.value as Sort })}>
              {Object.entries(SORTS).map(([k, n]) => <option key={k} value={k}>{n}</option>)}
            </select>
          </div>
        </div>
      )}
      <div class="cards">{list.map((r) => <Card key={r.id} rec={r} />)}</div>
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
      refreshQuotes(h.ticker); loadBars(h.ticker);
      onClose(); go('s-' + h.ticker); toast(`${h.ticker} נוספה`);
    } catch (e) { setErr(errorText(e instanceof ApiError ? e.code : null)); setBusy(''); }
  };
  return (
    <Sheet title="איזו מניה להוסיף?" onClose={onClose}>
      <label class="find"><Icon name="search" /><input id="add-stock" dir="ltr" autofocus autocomplete="off" autocapitalize="characters" spellcheck={false} placeholder="NVDA / Nvidia" value={q} onInput={(e) => setQ(e.currentTarget.value)} /></label>
      {err && <p class="warn">{err}</p>}
      {hits && !hits.length && <p class="soft">לא נמצאה מניה אמריקאית כזו. כדאי לנסות את הטיקר או את השם באנגלית.</p>}
      <div class="hits">{hits?.map((h) => (
        <button key={h.ticker} disabled={Boolean(busy)} onClick={() => add(h)}>
          <N>{h.ticker}</N><span dir="ltr">{h.name}</span><small>{busy === h.ticker ? 'מוסיף' : stock(h.ticker) ? 'כבר אצלך' : ''}</small>
        </button>))}</div>
    </Sheet>
  );
}
