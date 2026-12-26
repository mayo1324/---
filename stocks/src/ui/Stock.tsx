import { useEffect, useRef, useState } from 'preact/hooks';
import { backend } from '#backend';
import { marketOpen } from '../lib/market.ts';
import { computePosition, daysBetween, sortTrades, unrealized } from '../lib/position.ts';
import { clock, day, localDate, parseNum, pct, qty, usd, usdSigned } from '../lib/format.ts';
import { SECTORS } from '../lib/sectors.ts';
import type { NoteData, PlanData, Rec, StateData, StockData, TradeData } from '../lib/types.ts';
import { RAW, wordFor } from '../lib/markets.ts';
import { app, changeOf, changeText, loadBars, loadInfo, notes, plan, positionOf, priceOf, priceText, put, refreshQuotes, remove, removeStock, stateDefs, stateLog, stateOf, stock, trades, useStore } from '../store.ts';
import { confirmDelete, errorText, Grow, Icon, Logo, N, Sheet, toast, tone } from './bits.tsx';
import { Chart } from './Chart.tsx';
import { Average, tint } from './Home.tsx';
import { calm, Part, Roll, useStuck } from './motion.tsx';
import { TradeFacts } from './Trade.tsx';
import { copyPack, Research } from './Research.tsx';
import { go } from '../route.ts';

export function Stock({ ticker }: { ticker: string }) {
  useStore();
  const rec = stock(ticker);
  const [picking, setPicking] = useState(false);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  useEffect(() => { loadBars(ticker); refreshQuotes(ticker); loadInfo(ticker, true); }, [ticker]);
  if (!rec) return <main class="stock"><a class="round" href="#" aria-label="חזרה"><Icon name="back" /></a><div class="empty"><p><N>{ticker}</N> לא נמצאת אצלך.</p><a class="btn" href="#">לכל המניות</a></div></main>;

  const price = priceOf(ticker), change = changeOf(ticker);
  // An index itself cannot be bought, only a fund that follows it.
  const holds = !rec.data.market || rec.data.market === RAW || trades(ticker).length > 0;
  return (
    <main class="stock">
      <header class="head">
        <button class="round" onClick={() => go('')} aria-label="חזרה לכל המניות"><Icon name="back" /></button>
        <Logo ticker={ticker} src={rec.data.logo} big />
        <div class="who"><h1 dir="auto">{rec.data.name}</h1><p><N>{ticker}</N> · {rec.data.sector}</p></div>
        <button class="round" onClick={() => setEditing(true)} aria-label="עריכת הפרטים"><Icon name="gear" /></button>
        <div class="big-price"><N class="now">{price == null ? '—' : <Roll value={price} text={(v) => priceText(ticker, v)} />}</N>{change != null && <N class={'pill ' + tone(change)}>{changeText(ticker)}</N>}<small><Updated ticker={ticker} /></small></div>
        <div class="moods" role="group" aria-label="מצב">
          {stateDefs().map((s) => <button key={s.id} style={tint(s.id)} aria-pressed={stateOf(ticker)?.id === s.id} onClick={() => {
            if (stateOf(ticker)?.id === s.id) return setPicking(true);
            const id = put<StateData>('state', ticker, { state: s.id, at: Date.now(), price });
            toast(`${ticker} עברה ל"${s.name}"`, () => { remove([id]); });
          }}>{s.name}</button>)}
        </div>
        <button class="state" onClick={() => setPicking(true)}><Average ticker={ticker} /><span class="past">היסטוריית מצבים</span><Icon name="down" /></button>
      </header>
      <Jump key={ticker} ticker={ticker} />
      <Chart ticker={ticker} />
      <TradeFacts ticker={ticker} />
      <div id="mine" class={'cols' + (holds ? '' : ' one')}>
        {holds && <PositionPart ticker={ticker} />}
        <div>
          <Thoughts ticker={ticker} open={setNote} />
          <Plan ticker={ticker} key={ticker} />
        </div>
      </div>
      <Research ticker={ticker} />
      {note === null && <button class="write" onClick={() => setNote('')}><Icon name="pen" /><span>מה הבנת על <N>{ticker}</N>?</span></button>}
      {note !== null && <Composer ticker={ticker} id={note} onClose={() => setNote(null)} />}
      {picking && <StatePicker ticker={ticker} onClose={() => setPicking(false)} />}
      {editing && <EditStock rec={rec} onClose={() => setEditing(false)} />}
    </main>
  );
}

/** Stays at the top while reading: where you are, and one tap to every part. */
function Jump({ ticker }: { ticker: string }) {
  const [at, setAt] = useState('chart'), row = useRef<HTMLDivElement>(null);
  const nav = useStuck<HTMLElement>();
  const d = stock(ticker)!.data, thing = Boolean(d.market) || d.sector === 'קרן סל';
  const parts: [string, string][] = [['chart', 'גרף'], ['trade', 'לפני טרייד'], ['mine', 'שלי'], ['brief', 'מה קורה'], thing ? ['inside', 'מה בפנים'] : ['report', 'דוח'], ['news', 'חדשות']];
  useEffect(() => {
    const spy = () => {
      let now = 'chart';
      for (const [id] of parts) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top < innerHeight * 0.38) now = id; }
      setAt(now);
    };
    addEventListener('scroll', spy, { passive: true }); return () => removeEventListener('scroll', spy);
  }, []);
  useEffect(() => { const r = row.current!, b = r.querySelector<HTMLElement>('[aria-current]'); if (b) r.scrollTo({ left: b.offsetLeft - (r.clientWidth - b.offsetWidth) / 2, behavior: calm() ? 'auto' : 'smooth' }); }, [at]);
  return <nav ref={nav} class="jump" aria-label="חלקי העמוד"><div ref={row}>{parts.map(([id, name]) => <button key={id} aria-current={at === id ? 'true' : undefined} onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' })}>{name}</button>)}</div></nav>;
}

function Updated({ ticker }: { ticker: string }) {
  const q = app.quotes[ticker];
  if (!q) return <>{app.quoteError ? errorText(app.quoteError) : app.bars[ticker] ? <>סגירה מ-<N>{day(app.bars[ticker].rows.at(-1)![0])}</N></> : 'מחיר נטען'}</>;
  const now = Date.now(), open = !backend.page && marketOpen(now);
  if (open && now - q.fetchedAt > 5 * 60_000) return <span class="old">נתון ישן, מ-<N>{day(q.at)}</N> <N>{clock(q.at)}</N></span>;
  if (open && now - q.at < 20 * 60_000) return <>עודכן <N>{clock(q.at)}</N></>;
  if (backend.page && now - q.at > 5 * 864e5) return <span class="old">נתון ישן, מ-<N>{day(q.at)}</N></span>;
  return <>מחיר אחרון, <N>{day(q.at)}</N> <N>{clock(q.at)}</N></>;
}

// ---------- state ----------
function StatePicker({ ticker, onClose }: { ticker: string; onClose: () => void }) {
  const now = stateOf(ticker), log = stateLog(ticker), defs = stateDefs();
  const pick = (id: string) => {
    if (now?.id !== id) put<StateData>('state', ticker, { state: id, at: Date.now(), price: priceOf(ticker) });
    onClose();
  };
  return (
    <Sheet title={`מה המצב של ${ticker}?`} onClose={onClose}>
      <div class="states">{defs.map((s) => <button key={s.id} aria-pressed={now?.id === s.id} onClick={() => pick(s.id)}><b>{s.name}</b><span>{s.about}</span></button>)}</div>
      {log.length > 0 && <><h3>איך היא התפתחה</h3>
        <ol class="log">{log.map((r) => (
          <li key={r.id}><N>{day(r.data.at)}</N><span>{defs.find((s) => s.id === r.data.state)?.name ?? 'מצב שנמחק'}{r.data.price != null && <> במחיר <N>{priceText(ticker, r.data.price)}</N></>}</span>
            <button class="round" aria-label="מחיקת השינוי מההיסטוריה" onClick={() => { onClose(); confirmDelete({ title: 'למחוק את שינוי המצב?', text: 'הוא יימחק מההיסטוריה. אם זה השינוי האחרון, המצב יחזור לקודם.', go: 'מחיקה', done: 'שינוי המצב נמחק', run: () => remove([r.id]) }); }}><Icon name="trash" /></button></li>
        ))}</ol></>}
    </Sheet>
  );
}

function EditStock({ rec, onClose }: { rec: Rec<StockData>; onClose: () => void }) {
  const save = (x: Partial<StockData>) => put('stock', rec.ticker, { ...stock(rec.ticker!)!.data, ...x }, rec.id);
  return (
    <Sheet title="פרטים" onClose={onClose}>
      <label class="field">שם<input id="stock-name" dir="auto" value={rec.data.name} onChange={(e) => { const name = e.currentTarget.value.trim(); if (name) save({ name }); }} /></label>
      <label class="field">תחום<select id="stock-sector" value={rec.data.sector} onChange={(e) => save({ sector: e.currentTarget.value })}>{SECTORS.map((s) => <option key={s}>{s}</option>)}</select></label>
      <p><button class="btn" onClick={() => copyPack(rec.ticker!)}>העתקת כל התיק</button></p>
      <p class="soft hint">כל מה שיש כאן כטקסט אחד, כולל מה שכתבת, להדבקה בשיחה.</p>
      <button class="btn danger" onClick={() => { onClose(); confirmDelete({
        title: `למחוק את ${rec.ticker}?`, text: 'יימחקו גם ההערות, המהלך, המצבים והעסקאות.', go: 'מחיקה מהרשימה', done: `${rec.ticker} נמחקה`,
        run: () => { const undo = removeStock(rec.ticker!); go(''); return undo; },
      }); }}><Icon name="trash" />מחיקה מהרשימה</button>
    </Sheet>
  );
}

// ---------- position ----------
function PositionPart({ ticker }: { ticker: string }) {
  const [form, setForm] = useState<{ side: 'buy' | 'sell'; rec?: Rec<TradeData> } | null>(null);
  const list = trades(ticker), p = positionOf(ticker), price = priceOf(ticker);
  const u = p?.qty && price != null ? unrealized(p, price) : null;
  const sorted = sortTrades(list.map((r) => ({ ...r.data, rec: r }))).reverse();
  return (
    <Part>
      <h2>הפוזיציה שלי</h2>
      {!list.length && <p class="soft">עוד לא נכנסת. {wordFor(stock(ticker)?.data.market, stock(ticker)?.data.sector)} במעקב בלבד.</p>}
      {!p && <p class="warn">העסקאות לא מסתדרות: נמכרו יותר מניות ממה שנקנו. כדאי לבדוק את התאריכים והכמויות.</p>}
      {p && p.qty > 0 && <>
        <p class="gain">{u ? <span class={'glow ' + tone(u.gain)}><N>{usdSigned(u.gain)}</N> <N>{pct(u.pct)}</N></span> : 'אין מחיר עדכני'}<small>רווח או הפסד על הנייר</small></p>
        <dl class="facts">
          <div><dt>מחיר ממוצע</dt><dd><N>{usd(p.avg)}</N></dd></div><div><dt>כמות</dt><dd><N>{qty(p.qty)}</N></dd></div>
          <div><dt>שווי</dt><dd><N>{u ? usd(u.value) : '—'}</N></dd></div><div><dt>ימי החזקה</dt><dd><N>{daysBetween(p.openedOn!, localDate())}</N></dd></div>
        </dl></>}
      {p && p.qty === 0 && list.length > 0 && <p class="soft">הפוזיציה נסגרה ב-<N>{day(p.closedOn!)}</N>, אחרי <N>{daysBetween(p.openedOn!, p.closedOn!)}</N> ימים.</p>}
      {p && p.soldCost > 0 && <p class="realized">רווח שמומש <span class={'glow ' + tone(p.realized)}><N>{usdSigned(p.realized)}</N> <N>{pct((p.realized / p.soldCost) * 100)}</N></span></p>}
      {list.length > 0 && <ul class="trades">{sorted.map((t) => (
        <li key={t.rec.id}><button onClick={() => setForm({ side: t.side, rec: t.rec })}><b>{t.side === 'buy' ? 'קנייה' : 'מכירה'}</b><span><N>{qty(t.qty)}</N> במחיר <N>{usd(t.price)}</N>{t.fee > 0 && <>, עמלה <N>{usd(t.fee)}</N></>}</span><N>{day(t.date)}</N></button></li>
      ))}</ul>}
      <div class="row"><button class="btn" onClick={() => setForm({ side: 'buy' })}>{list.length ? 'עוד קנייה' : 'נכנסתי'}</button>{p && p.qty > 0 && <button class="btn" onClick={() => setForm({ side: 'sell' })}>מכרתי</button>}</div>
      {form && <TradeForm ticker={ticker} side={form.side} rec={form.rec} held={p?.qty ?? 0} onClose={() => setForm(null)} />}
    </Part>
  );
}

function TradeForm({ ticker, side, rec, held, onClose }: { ticker: string; side: 'buy' | 'sell'; rec?: Rec<TradeData>; held: number; onClose: () => void }) {
  const [f, setF] = useState({ date: rec?.data.date ?? localDate(), price: rec ? String(rec.data.price) : '', qty: rec ? String(rec.data.qty) : '', fee: rec ? String(rec.data.fee) : '' });
  const [err, setErr] = useState('');
  const others = trades(ticker).filter((t) => t.id !== rec?.id).map((t) => t.data);
  const save = (e: Event) => {
    e.preventDefault();
    const price = parseNum(f.price), q = parseNum(f.qty), fee = f.fee.trim() ? parseNum(f.fee) : 0;
    if (!f.date || f.date > localDate()) return setErr('התאריך חסר או עתידי.');
    if (!price) return setErr('המחיר צריך להיות מספר גדול מאפס.');
    if (!q) return setErr('הכמות צריכה להיות מספר גדול מאפס. אפשר גם שבר, למשל 0.5.');
    if (fee == null) return setErr('העמלה צריכה להיות מספר, או להישאר ריקה.');
    const data: TradeData = { side, date: f.date, price, qty: q, fee, createdAt: rec?.data.createdAt ?? Date.now() };
    if (!computePosition([...others, data])) return setErr(side === 'sell' ? 'בתאריך הזה לא היו לך מספיק מניות למכירה כזו.' : 'השינוי משאיר מכירה בלי מספיק מניות שנקנו לפניה.');
    put('trade', ticker, data, rec?.id);
    onClose();
  };
  const field = (k: 'price' | 'qty' | 'fee', label: string, hint = '') => (
    <label class="field">{label}<input id={'trade-' + k} dir="ltr" inputMode="decimal" autocomplete="off" placeholder={hint} value={f[k]} onInput={(e) => { setF({ ...f, [k]: e.currentTarget.value }); setErr(''); }} /></label>
  );
  return (
    <Sheet title={`${rec ? 'עריכת ' : ''}${side === 'buy' ? 'קנייה' : 'מכירה'} של ${ticker}`} onClose={onClose}>
      <form onSubmit={save}>
        <div class="grid2">
          {field('price', 'מחיר למניה', '$')}{field('qty', 'כמות')}
          <label class="field">תאריך<input id="trade-date" type="date" dir="ltr" max={localDate()} value={f.date} onInput={(e) => setF({ ...f, date: e.currentTarget.value })} /></label>
          {field('fee', 'עמלה', '$0')}
        </div>
        {side === 'sell' && !rec && <button type="button" class="btn small" onClick={() => setF({ ...f, qty: String(held) })}>כל ה-<N>{qty(held)}</N></button>}
        {err && <p class="warn" role="alert">{err}</p>}
        <div class="row"><button class="btn main">שמירה</button>
          {rec && <button type="button" class="btn danger" onClick={() => {
            if (!computePosition(others)) return setErr('אי אפשר למחוק את הקנייה הזו לפני שמוחקים את המכירה שבאה אחריה.');
            onClose(); confirmDelete({ title: 'למחוק את העסקה?', text: 'הרווח והמחיר הממוצע יחושבו מחדש בלעדיה.', go: 'מחיקה', done: 'העסקה נמחקה', run: () => remove([rec.id]) });
          }}>מחיקה</button>}</div>
      </form>
    </Sheet>
  );
}

// ---------- writing ----------
function Thoughts({ ticker, open }: { ticker: string; open: (id: string) => void }) {
  const [all, setAll] = useState(false);
  const list = notes(ticker), shown = all ? list : list.slice(0, 2);
  return (
    <Part>
      <h2>מה אני חושב</h2>
      {!list.length && <button class="blank" onClick={() => open('')}>עוד לא כתבת כאן. מה תפס אותך כאן?</button>}
      <div class={'notes' + (all ? ' all' : '')}>{shown.map((n) => (
        <article key={n.id}>
          <button class="note" onClick={() => open(n.id)}><N class="date">{day(n.data.createdAt)}</N><span class="text" dir="auto">{n.data.body || 'צילום מסך'}</span></button>
          {n.data.images.length > 0 && <div class="pics">{n.data.images.map((id) => <button key={id} onClick={() => open(n.id)} aria-label="פתיחת ההערה עם התמונה"><img src={backend.imageUrl(id)} alt="צילום מסך שצורף" loading="lazy" /></button>)}</div>}
        </article>
      ))}</div>
      {(list.length > 2 || list.some((n) => n.data.body.length > 180)) && <button class="more" onClick={() => setAll(!all)}>{all ? 'לצמצם' : list.length > 2 ? <>לכל <N>{list.length}</N> העדכונים</> : 'להמשיך לקרוא'}</button>}
    </Part>
  );
}

function SaveMark() {
  useStore();
  return <span class="saved" role="status">{app.save === 'saved' ? 'נשמר' : app.save === 'saving' ? 'שומר' : 'לא נשמר בשרת. שמור בטלפון ואנסה שוב'}</span>;
}

async function shrink(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1800 / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  for (const q of [0.86, 0.7, 0.5]) {
    const b = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/jpeg', q));
    if (b && b.size < 1_700_000) return b;
  }
  throw new Error('image_too_big');
}

/** Sits at the bottom so the chart stays in view while writing. Every keystroke is saved. */
function Composer({ ticker, id: first, onClose }: { ticker: string; id: string; onClose: () => void }) {
  const id = useRef(first);
  const start = notes(ticker).find((n) => n.id === first)?.data;
  const [data, setData] = useState<NoteData>(start ?? { body: '', images: [], createdAt: Date.now() });
  const [busy, setBusy] = useState(false);
  const box = useRef<HTMLDivElement>(null), area = useRef<HTMLTextAreaElement>(null), now = useRef(data);
  const save = (x: Partial<NoteData>) => {
    const next = now.current = { ...now.current, ...x };
    setData(next);
    if (id.current || next.body.trim() || next.images.length) id.current = put('note', ticker, next, id.current || undefined);
  };
  const close = () => { if (id.current && !now.current.body.trim() && !now.current.images.length) remove([id.current]); onClose(); };
  useEffect(() => {
    const el = area.current!; el.focus(); el.setSelectionRange(el.value.length, el.value.length);
    // iOS slides the keyboard over fixed elements: lift the paper above it.
    const vv = window.visualViewport;
    const lift = () => box.current?.style.setProperty('--kb', Math.max(0, innerHeight - vv!.height - vv!.offsetTop) + 'px');
    vv?.addEventListener('resize', lift); vv?.addEventListener('scroll', lift);
    return () => { vv?.removeEventListener('resize', lift); vv?.removeEventListener('scroll', lift); };
  }, []);
  const attach = async (files: Iterable<File>) => {
    setBusy(true);
    for (const f of files) {
      if (!f.type.startsWith('image/')) continue;
      try { const img = await backend.putImage(await shrink(f)); save({ images: [...now.current.images, img] }); }
      catch { toast('התמונה לא נשמרה. אפשר לנסות שוב או לבחור תמונה אחרת'); }
    }
    setBusy(false);
  };
  return (
    <div class="paper" ref={box} role="dialog" aria-label={`כתיבה על ${ticker}`} onKeyDown={(e) => { if (e.key === 'Escape') close(); }}>
      <header><N class="date">{day(data.createdAt)}</N>{id.current && <SaveMark />}<button class="btn main small" onClick={close}>סיימתי</button></header>
      <textarea id="note" ref={area} dir="auto" aria-label="מה אני חושב" placeholder="מה ראית, מה הבנת, ומה עוד לא ברור לך" value={data.body}
        onInput={(e) => save({ body: e.currentTarget.value })}
        onPaste={(e) => { const files = [...(e.clipboardData?.files ?? [])]; if (files.length) { e.preventDefault(); attach(files); } }} />
      {data.images.length > 0 && <div class="pics">{data.images.map((img) => (
        <span key={img}><img src={backend.imageUrl(img)} alt="צילום מסך שצורף" /><button class="round" aria-label="הסרת התמונה" onClick={() => {
          const before = now.current.images; save({ images: before.filter((x) => x !== img) }); toast('התמונה הוסרה', () => put('note', ticker, { ...(notes(ticker).find((n) => n.id === id.current)?.data ?? now.current), images: (now.current = { ...now.current, images: before }).images }, id.current)); }}><Icon name="close" /></button></span>))}</div>}
      <footer>
        <label class="btn small"><Icon name="image" />{busy ? 'מצרף' : 'צילום מסך'}<input type="file" accept="image/*" multiple hidden onChange={(e) => { const el = e.currentTarget; attach([...(el.files ?? [])]).then(() => { el.value = ''; }); }} /></label>
        {id.current && <button class="round" aria-label="מחיקת ההערה" onClick={() => { const gone = id.current; onClose(); confirmDelete({ title: 'למחוק את ההערה?', text: 'גם התמונות שצורפו אליה יוסרו.', go: 'מחיקה', done: 'ההערה נמחקה', run: () => remove([gone]) }); }}><Icon name="trash" /></button>}
      </footer>
    </div>
  );
}

function Plan({ ticker }: { ticker: string }) {
  const rec = plan(ticker);
  const [text, setText] = useState(rec?.data.body ?? '');
  const [dirty, setDirty] = useState(false);
  const area = useRef(false);
  // Undo and other devices change the record from outside; typing here wins while the field is in use.
  useEffect(() => { if (!area.current) setText(rec?.data.body ?? ''); }, [rec?.updatedAt, rec?.id]);
  return (
    <Part>
      <h2>המהלך שלי</h2>
      <Grow id="plan" class="free" aria-label="המהלך שלי" placeholder="מה אני מתכנן, ולמה" value={text}
        onFocus={() => { area.current = true; }} onBlur={() => { area.current = false; }}
        onInput={(e: Event) => { const v = (e.currentTarget as HTMLTextAreaElement).value; setText(v); setDirty(true); put<PlanData>('plan', ticker, { body: v }, 'plan:' + ticker); }} />
      {rec && <p class="soft foot">עודכן <N>{day(rec.updatedAt)}</N>{dirty && <> · <SaveMark /></>}
        <button class="more" onClick={() => confirmDelete({ title: 'למחוק את המהלך?', text: 'הטקסט של "המהלך שלי" יימחק.', go: 'מחיקה', done: 'המהלך נמחק', run: () => { area.current = false; return remove([rec.id]); } })}>מחיקה</button></p>}
    </Part>
  );
}
