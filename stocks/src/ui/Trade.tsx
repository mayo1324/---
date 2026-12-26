import { useEffect, useState } from 'preact/hooks';
import { compact, day, parseNum, pct, qty } from '../lib/format.ts';
import { isYield, RAW } from '../lib/markets.ts';
import { sizeFor, technical, type Technical } from '../lib/technical.ts';
import { app, liveBars, loadBars, MARKET, priceText, stock } from '../store.ts';
import { N, tone } from './bits.tsx';
import { Part } from './motion.tsx';
import { nextIn } from './Research.tsx';

const p1 = (v: number) => `${Math.abs(v).toFixed(1)}%`;

function Track({ lo, hi, at, from, to, label }: { lo: number; hi: number; at: number; from: string; to: string; label: string }) {
  const x = hi > lo ? Math.max(0, Math.min(1, (at - lo) / (hi - lo))) * 100 : 50;
  return <div class="range"><p>{label}</p><div dir="ltr" class="track" style={{ '--x': x + '%' }}><i /></div><div dir="ltr" class="ends"><N>{from}</N><N>{to}</N></div></div>;
}

/** The facts to look at before opening a trade. Arithmetic on the candles only, with no verdict. */
export function TradeFacts({ ticker }: { ticker: string }) {
  const [open, setOpen] = useState(false);
  useEffect(() => { if (ticker !== MARKET) loadBars(MARKET); }, [ticker]);
  const t = technical(liveBars(ticker), ticker === MARKET ? undefined : app.bars[MARKET]?.rows);
  const rec = stock(ticker)?.data, info = app.info[ticker], show = (v: number) => priceText(ticker, v);
  if (!t) return <Part class="trade" id="trade"><h2>לפני טרייד</h2><p class="soft">{app.bars[ticker] ? 'אין מספיק היסטוריית מסחר לחישוב.' : 'הנתונים נטענים'}</p></Part>;
  const ma = t.averages.find((a) => a.size === 150), canBuy = !rec?.market || rec.market === RAW, beat = t.volume && t.volume.ratio;
  return (
    <Part class="trade" id="trade">
      <h2>לפני טרייד</h2>
      <dl class="tiles">
        {ma && <div><dt>ממוצע <N>150</N></dt><dd><N>{p1(ma.off)}</N> <small>{ma.off >= 0 ? 'מעל' : 'מתחת'}</small></dd><p>{ma.rising == null ? <>נמצא ב-<N>{show(ma.value)}</N></> : ma.rising ? 'הממוצע עולה בחודש האחרון' : 'הממוצע יורד בחודש האחרון'}</p></div>}
        {t.atr != null && <div><dt><N>ATR</N>, תנועה ביום רגיל</dt><dd><N>{isYield(ticker) ? t.atr.toFixed(2) : show(t.atr)}</N></dd><p><N>{p1(t.atrPct!)}</N> מהמחיר. ביום האחרון זז <N>{t.range!.toFixed(1)}</N> <N>ATR</N></p></div>}
        {beat != null && <div><dt>מחזור ביום האחרון</dt><dd>פי <N>{beat.toFixed(1)}</N></dd><p>מהממוצע של <N>50</N> יום, <N>{compact(t.volume!.usual)}</N></p></div>}
        {!rec?.market && info && (info.next || rec?.sector !== 'קרן סל') && <div><dt>הדוח הבא</dt><dd class="words">{info.next ? nextIn(info.next.date) : 'לא ידוע'}</dd><p>{info.next ? <N>{day(info.next.date)}</N> : 'עוד לא פורסם תאריך'}</p></div>}
        {t.against != null && (rec?.market || rec?.sector === 'קרן סל') && !isYield(ticker) && <Against v={t.against} />}
      </dl>
      <Track label="איפה המחיר בטווח של 20 ימי המסחר הקודמים" lo={t.low20} hi={t.high20} at={t.close} from={show(t.low20)} to={show(t.high20)} />
      {t.close > t.high20 && <p class="flag">המחיר מעל הגבוה של <N>20</N> הימים הקודמים</p>}
      {t.close < t.low20 && <p class="flag">המחיר מתחת לנמוך של <N>20</N> הימים הקודמים</p>}
      <Ladder t={t} show={show} />
      {open && <div class="deep">
        <Track label="איפה המחיר מול השנה האחרונה" lo={t.low52} hi={t.high52} at={t.close} from={show(t.low52)} to={show(t.high52)} />
        <h3>כמה זז</h3>
        <ul class="moves">{t.moves.map((m) => <li key={m.label}><span>{m.label}</span><N class={tone(m.pct)}>{pct(m.pct, 1)}</N></li>)}</ul>
        <dl class="facts">
          {t.rsi != null && <div><dt><N>RSI 14</N></dt><dd><N>{t.rsi.toFixed(0)}</N></dd><p class="soft">מעל <N>70</N> נחשב מתוח למעלה, מתחת ל-<N>30</N> מתוח למטה</p></div>}
          {t.volume && canBuy && !rec?.market && <div><dt>כסף שמחליף ידיים ביום</dt><dd><N>${compact(t.volume.money)}</N></dd><p class="soft">ממוצע של <N>50</N> יום</p></div>}
          {info?.numbers.beta != null && <div><dt>ביטא</dt><dd><N>{info.numbers.beta.toFixed(2)}</N></dd><p class="soft">כמה היא זזה כשהשוק זז <N>1%</N></p></div>}
          {t.against != null && !rec?.market && rec?.sector !== 'קרן סל' && <Against v={t.against} />}
        </dl>
      </div>}
      <button class="more" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'פחות' : 'טווח שנתי, תנועה, RSI ועוד'}</button>
      {canBuy && <Sizer key={ticker} t={t} show={show} />}
      <p class="soft hint">מחושב מנרות יומיים, נכון ל-<N>{day(liveBars(ticker).at(-1)![0])}</N>. אלה נתונים, לא המלצה.</p>
    </Part>
  );
}
const Against = ({ v }: { v: number }) => <div><dt>מול <N>S&P 500</N></dt><dd><N class={tone(v)}>{pct(v, 1)}</N></dd><p class="soft">הפרש התשואה ב-<N>3</N> חודשים</p></div>;

/** Each average as a bar from the middle: to the right when the price is above it. */
function Ladder({ t, show }: { t: Technical; show: (v: number) => string }) {
  if (!t.averages.length) return null;
  const top = Math.max(5, ...t.averages.map((a) => Math.abs(a.off)));
  return (
    <div class="ladder"><p>המחיר מול הממוצעים</p>
      <ul>{t.averages.map((a, i) => <li key={a.size} dir="ltr" style={{ '--i': i }}>
        <N>{a.size}</N><span class="rail"><i class={a.off >= 0 ? 'over' : 'under-it'} style={{ '--w': `${(Math.abs(a.off) / top) * 50}%` }} /></span><N class={tone(a.off)}>{pct(a.off, 1)}</N><N class="at">{show(a.value)}</N></li>)}</ul>
    </div>
  );
}

const RISK = 'stocks-risk';
/** How many shares fit the loss the person chose. The numbers are theirs; the buttons only fill in a distance. */
function Sizer({ t, show }: { t: Technical; show: (v: number) => string }) {
  const [on, setOn] = useState(false);
  const [f, setF] = useState(() => { let risk = ''; try { risk = localStorage.getItem(RISK) ?? ''; } catch { /* not kept */ } return { risk, entry: t.close.toFixed(2), stop: '' }; });
  const set = (x: Partial<typeof f>) => { setF({ ...f, ...x }); if (x.risk != null) try { localStorage.setItem(RISK, x.risk); } catch { /* not kept */ } };
  const [risk, entry, stop] = [f.risk, f.entry, f.stop].map((s) => parseNum(s)), s = risk != null && entry != null && stop != null ? sizeFor(risk, entry, stop) : null;
  if (!on) return <div class="row"><button class="btn" onClick={() => setOn(true)}>חישוב כמות לפי סיכון</button></div>;
  const field = (k: keyof typeof f, label: string) => <label class="field">{label}<input id={'size-' + k} dir="ltr" inputMode="decimal" autocomplete="off" value={f[k]} onInput={(e) => set({ [k]: e.currentTarget.value })} /></label>;
  const base = entry ?? t.close;
  const jumps: [string, number][] = [...(t.atr != null ? [['1 ATR', base - t.atr], ['2 ATR', base - 2 * t.atr]] as [string, number][] : []), ['נמוך 20 יום', t.low20]];
  return (
    <div class="sizer">
      <h3>חישוב כמות לפי סיכון</h3>
      <div class="grid3">{field('risk', 'כמה מוכן להפסיד ($)')}{field('entry', 'מחיר כניסה')}{field('stop', 'מחיר יציאה בהפסד')}</div>
      <div class="jumps"><span>מרחק:</span>{jumps.filter((j) => j[1] > 0 && j[1] < base).map(([name, v]) => <button key={name} aria-pressed={f.stop === v.toFixed(2)} onClick={() => set({ stop: v.toFixed(2) })}><bdi>{name}</bdi></button>)}</div>
      {s && s.shares > 0 && <p class="answer"><b><N>{qty(s.shares)}</N></b> יחידות, בעלות של <N>{show(s.cost)}</N>. אם המחיר יגיע ליציאה, ההפסד יהיה בערך <N>{show(s.loss)}</N>, <N>{p1(s.pct)}</N> מהכניסה.</p>}
      {s && s.shares === 0 && <p class="soft">הסכום קטן מההפסד על יחידה אחת, <N>{show(s.each)}</N>.</p>}
      {!s && entry != null && stop != null && stop >= entry && <p class="warn">מחיר היציאה צריך להיות נמוך ממחיר הכניסה.</p>}
      <p class="soft hint">לא כולל עמלות או פער בפתיחת המסחר, שיכול להגדיל את ההפסד.</p>
    </div>
  );
}
