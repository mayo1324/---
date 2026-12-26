import { useEffect, useState } from 'preact/hooks';
import { backend } from '#backend';
import { ApiError } from '../backend.ts';
import { compact, day, localDate, usd } from '../lib/format.ts';
import { changes, growth, reportOld, yearBefore, type Change } from '../lib/report.ts';
import { wordFor } from '../lib/markets.ts';
import type { Brief, NewsItem, Quarter, WorldItem } from '../lib/types.ts';
import { app, briefOf, loadInfo, notes, plan, positionOf, loadWorld, priceOf, priceText, put, stateOf, stock, useStore } from '../store.ts';
import { errorText, Icon, N, toast, tone } from './bits.tsx';
import { go } from '../route.ts';
import { Part } from './motion.tsx';
import { leadOf, mixed, Story } from './World.tsx';

const HOUR = 36e5;
/** "לפני 3 שעות", "אתמול", or the date. */
export function ago(at: number, now = Date.now()) {
  const h = (now - at) / HOUR;
  if (h < 1) return 'בשעה האחרונה';
  if (h < 2) return 'לפני שעה';
  if (h < 24) return <>לפני <N>{Math.floor(h)}</N> שעות</>;
  if (h < 48) return 'אתמול';
  return h < 24 * 7 ? <>לפני <N>{Math.floor(h / 24)}</N> ימים</> : <N>{day(at)}</N>;
}
export function nextIn(date: string) {
  const d = Math.round((Date.parse(date) - Date.parse(localDate())) / 864e5);
  return d <= 0 ? 'היום' : d === 1 ? 'מחר' : <>בעוד <N>{d}</N> ימים</>;
}
const money = (v: number, cur = 'USD') => `${v < 0 ? '-' : ''}${cur === 'USD' ? '$' : ''}${compact(Math.abs(v))}${cur === 'USD' ? '' : ' ' + cur}`;

export function Research({ ticker }: { ticker: string }) {
  useStore();
  const d = stock(ticker)?.data, plain = Boolean(d?.market) || d?.sector === 'קרן סל' || Boolean(app.info[ticker]?.what);
  return <div class="research"><Summary ticker={ticker} />{plain ? <Inside ticker={ticker} /> : <ReportPart ticker={ticker} />}<News ticker={ticker} />{!d?.market && <More ticker={ticker} />}</div>;
}

// ---------- summary ----------
const writing = new Set<string>();
const writeErrors: Record<string, string> = {};
async function write(ticker: string, redraw: () => void) {
  if (writing.has(ticker) || !backend.write) return;
  writing.add(ticker); delete writeErrors[ticker]; redraw();
  try { put<Brief>('brief', ticker, await backend.write(ticker, briefOf(ticker)), 'brief:' + ticker); }
  catch (e) { writeErrors[ticker] = e instanceof ApiError ? e.code : 'server'; }
  writing.delete(ticker); redraw();
}

function Summary({ ticker }: { ticker: string }) {
  const [, tick] = useState(0), [open, setOpen] = useState(false);
  const d = stock(ticker)?.data, thing = Boolean(d?.market) || d?.sector === 'קרן סל';
  const b = briefOf(ticker), busy = writing.has(ticker), err = writeErrors[ticker];
  const ask = () => write(ticker, () => tick((n) => n + 1));
  const button = backend.write && <button class={'btn ' + (b ? 'small' : 'main')} disabled={busy} onClick={ask}><Icon name="spark" />{busy ? 'Claude קורא וכותב, עד שתי דקות' : b ? 'עדכון הסיכום' : `סיכום על ${ticker} בעברית`}</button>;
  return (
    <Part id="brief">
      <h2>מה קורה עכשיו</h2>
      {!b && <p class="soft">{backend.write ? <>עוד אין סיכום. Claude יחפש ברשת מה מזיז את {wordFor(d?.market, d?.sector)} עכשיו, ויתרגם את הכותרות האחרונות.</> : 'הסיכום ייכתב בעדכון היומי הקרוב.'}</p>}
      {b && <>
        <p class="lead">{b.moving}</p>
        <div class={'sides' + (open ? '' : ' short')}>
          <div><h3>בעד</h3><ul>{b.pros.map((x) => <li key={x}>{x}</li>)}</ul></div>
          <div><h3>נגד</h3><ul>{b.cons.map((x) => <li key={x}>{x}</li>)}</ul></div>
        </div>
        {open && <>
          <h3>{thing ? 'מה זה' : 'מה החברה עושה'}</h3><p>{b.does}</p>
          <h3>{thing ? 'מה מזיז את זה בדרך כלל' : 'ממה היא מרוויחה'}</h3><p>{b.earns}</p>{thing && b.guidance && <><h3>מה צפוי בקרוב</h3><p>{b.guidance}</p></>}
          {b.sources.length > 0 && <><h3>מקורות</h3><ul class="from">{b.sources.map((s) => <li key={s.url}><a href={s.url} target="_blank" rel="noreferrer"><bdi>{s.name}</bdi>{s.date && <N>{day(s.date)}</N>}<Icon name="out" /></a></li>)}</ul></>}
        </>}
        <button class="more" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'פחות' : thing ? 'מה זה, מה מזיז את זה ומקורות' : 'מה היא עושה, ממה היא מרוויחה ומקורות'}</button>
        <p class="soft hint">נכתב על ידי Claude ב-<N>{day(b.writtenAt)}</N>. {Date.now() - b.writtenAt > 14 * 24 * HOUR && 'הסיכום ישן. '}לא המלצה לפעולה.</p>
      </>}
      {err && <p class="warn" role="alert">{errorText(err)}</p>}
      {button && <div class="row">{button}</div>}
    </Part>
  );
}

// ---------- report ----------
function Bars({ quarters, k, label, cur }: { quarters: Quarter[]; k: 'revenue' | 'income' | 'free'; label: string; cur: string }) {
  const have = quarters.filter((q) => q[k] != null);
  if (have.length < 2) return null;
  const top = Math.max(0, ...have.map((q) => q[k]!)), low = Math.min(0, ...have.map((q) => q[k]!)), span = top - low || 1;
  const last = have.at(-1)!;
  return (
    <figure class="bars">
      <figcaption>{label}<N>{money(last[k]!, cur)}</N></figcaption>
      <div class="cols-in" dir="ltr" role="img" aria-label={have.map((q) => `${day(q.end)}: ${money(q[k]!, cur)}`).join(', ')}>
        {have.map((q) => <span key={q.end} class={(q[k]! < 0 ? 'neg' : '') + (q === last ? ' last' : '')}>
          <i style={{ bottom: `${((Math.min(0, q[k]!) - low) / span) * 100}%`, height: `${Math.max(2, (Math.abs(q[k]!) / span) * 100)}%` }} /></span>)}
      </div>
      <div class="ends" dir="ltr"><N>{day(have[0].end)}</N><N>{day(last.end)}</N></div>
    </figure>
  );
}
const say = (c: Change, cur: string) => (c.kind === 'margin'
  ? <><b>{c.label}</b> <N>{c.to.toFixed(1)}%</N> <span class="soft">במקום <N>{c.from.toFixed(1)}%</N></span></>
  : <><b>{c.label}</b> <N>{money(c.to, cur)}</N> <span class="soft">במקום <N>{money(c.from, cur)}</N></span></>);

function ReportPart({ ticker }: { ticker: string }) {
  const [open, setOpen] = useState(false);
  const r = app.reports[ticker], info = app.info[ticker], b = briefOf(ticker), err = app.reportErrors[ticker];
  const q = r?.quarters.at(-1), cur = r?.currency ?? 'USD', before = r && q ? yearBefore(r, q) : undefined;
  const all = r ? changes(r) : [], up = all.filter((c) => c.better), down = all.filter((c) => !c.better), up1 = growth(q?.revenue, before?.revenue), hit = info?.surprises.at(-1), ahead = Boolean(hit && q && Date.parse(hit.period) - Date.parse(q.end) > 45 * 864e5);
  const Row = ({ label, v }: { label: string; v: number | null | undefined }) => (v == null ? null : <div><dt>{label}</dt><dd><N>{money(v, cur)}</N></dd></div>);
  return (
    <Part id="report">
      <h2>הדוח האחרון</h2>
      {r === undefined && !err && <p class="soft">הדוח נטען</p>}
      {err && <p class="warn">{errorText(err)} <button class="more" onClick={() => loadInfo(ticker, true)}>לנסות שוב</button></p>}
      {r === null && <p class="soft">לא נמצא דוח רבעוני שאפשר לקרוא למניה הזו.</p>}
      {r && q && <>
        <p class="lead">{up1 != null && q.revenue != null ? <>ההכנסות {up1 >= 0 ? 'עלו' : 'ירדו'} ב-<N>{Math.abs(up1).toFixed(0)}%</N> מול הרבעון המקביל, ל-<N>{money(q.revenue, cur)}</N>.</> : q.revenue != null ? <>ההכנסות היו <N>{money(q.revenue, cur)}</N>.</> : null}{' '}
          {hit && <>הרווח למניה היה <N>{hit.actual.toFixed(2)}</N>, {hit.actual > hit.estimate ? 'מעל לתחזית' : hit.actual < hit.estimate ? 'מתחת לתחזית' : 'בדיוק כמו התחזית'} של <N>{hit.estimate.toFixed(2)}</N>.</>}</p>
        <p class={'soft hint' + (reportOld(r) ? ' old' : '')}>{ahead ? 'הרווח למניה הוא מהרבעון החדש, ושאר המספרים מ' : 'ה'}רבעון שהסתיים ב-<N>{day(q.end)}</N>{ahead ? ', כי הדוח המלא החדש עוד לא נקלט' : reportOld(r) && '. ייתכן שכבר יצא דוח חדש יותר'}</p>
        <div class="bar-row"><Bars quarters={r.quarters} k="revenue" label="הכנסות" cur={cur} /><Bars quarters={r.quarters} k="income" label="רווח נקי" cur={cur} /></div>
        {all.length > 0 && <div class={'sides' + (open ? '' : ' short')}>
          <div><h3>השתפר</h3><ul>{up.length ? up.map((c) => <li key={c.label}>{say(c, cur)}</li>) : <li class="soft">שום מדד מרכזי</li>}</ul></div>
          <div><h3>נחלש</h3><ul>{down.length ? down.map((c) => <li key={c.label}>{say(c, cur)}</li>) : <li class="soft">שום מדד מרכזי</li>}</ul></div>
        </div>}
        {open && <>
          <dl class="facts"><Row label="תזרים מפעילות" v={q.cash} /><Row label="תזרים אחרי השקעות" v={q.free} /><Row label="חוב" v={r.debt?.now} /><Row label="מזומן" v={r.cash?.now} /><Row label="מלאי" v={r.inventory?.now} /></dl>
          {b?.guidance && <><h3>התחזית של החברה</h3><p>{b.guidance}</p></>}
          {info && info.surprises.length > 1 && <><h3>רווח למניה מול התחזית</h3><ul class="beats">{info.surprises.map((s) => (
            <li key={s.period}><N>{day(s.period)}</N><N>{s.actual.toFixed(2)}</N><span class="soft">תחזית <N>{s.estimate.toFixed(2)}</N></span><span class={tone(s.actual - s.estimate)}>{s.actual > s.estimate ? 'מעל' : s.actual < s.estimate ? 'מתחת' : 'כמו'}</span></li>))}</ul></>}
        </>}
        <button class="more" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? 'פחות' : 'תזרים, חוב, תחזית והיסטוריה'}</button>
      </>}
      {info && <p class="next">{info.next ? <>הדוח הבא <N>{day(info.next.date)}</N>, {nextIn(info.next.date)}. {info.next.eps != null && <span class="soft">תחזית לרווח למניה <N>{info.next.eps.toFixed(2)}</N></span>}</> : <span class="soft">תאריך הדוח הבא עוד לא ידוע.</span>}</p>}
      {info?.filing && <p><a class="link" href={info.filing.url} target="_blank" rel="noreferrer">הדוח המקורי <N>{info.filing.form}</N>, <N>{day(info.filing.filed)}</N><Icon name="out" /></a></p>}
    </Part>
  );
}

// ---------- news ----------
function Article({ n, ticker, tag }: { n: NewsItem; ticker: string; tag?: boolean }) {
  const he = briefOf(ticker)?.news[n.url], pic = n.image ?? app.pictures[ticker]?.[n.url];
  const [gone, setGone] = useState(false);
  return (
    <article class={'news' + (pic && !gone ? '' : ' bare')}>
      {pic && !gone && <img src={pic} alt="" loading="lazy" referrerpolicy="no-referrer" onError={() => setGone(true)} />}
      <div>
        <h3 dir={he ? 'rtl' : 'ltr'}><a href={n.url} target="_blank" rel="noreferrer">{he?.title ?? n.title}</a></h3>
        <p class="by">{tag && <button onClick={() => go('s-' + ticker)}><N>{ticker}</N></button>}<bdi>{n.source}</bdi><span>{ago(n.at)}</span></p>
      </div>
      {he ? <div class="told"><p>{he.what}</p>{he.why && <p class="why"><b>למה זה חשוב</b> {he.why}</p>}{he.basis === 'headline' && <p class="soft hint">נכתב לפי הכותרת, בלי קריאת הכתבה המלאה.</p>}</div>
        : n.summary ? <p class="told soft" dir="ltr">{n.summary}</p> : null}
    </article>
  );
}

const NEAR: Record<string, string> = { 'אירופה': 'europe', 'אסיה': 'asia', 'ריבית ודולר': 'economy', 'סחורות וקריפטו': 'metals', 'ישראל': 'israel' };

/** What an index or a fund is made of. */
function Inside({ ticker }: { ticker: string }) {
  const info = app.info[ticker], b = info?.basket, top = Math.max(1, ...(b?.top ?? []).map((h) => h.pct));
  if (!info) return null;
  return (
    <Part id="inside">
      <h2>{b ? 'מה יש בפנים' : 'מה זה'}</h2>
      {info.what && <p class="lead">{info.what}</p>}
      {b && <ol class="holds">{b.top.map((h, i) => <li key={h.t + h.name} style={{ '--i': i, '--w': `${(h.pct / top) * 100}%` }}><i /><N class="sym">{h.t}</N><span dir="ltr">{h.name}</span><N>{h.pct.toFixed(1)}%</N></li>)}</ol>}
      {b && b.sectors.length > 1 && <p class="mix">{b.sectors.slice(0, 5).map(([name, v]) => <span key={name}>{name} <N>{v}%</N></span>)}</p>}
      {b && b.source !== ticker && <p class="soft hint">לפי האחזקות של קרן הסל <N>{b.source}</N> שעוקבת אחרי המדד או קרובה אליו, אז ייתכנו הבדלים קטנים.</p>}
    </Part>
  );
}

function News({ ticker }: { ticker: string }) {
  const [all, setAll] = useState(false);
  const info = app.info[ticker], err = app.infoErrors[ticker], b = briefOf(ticker), d = stock(ticker)?.data;
  // An index few people write about still has news from its part of the world.
  const topic = d?.market ? NEAR[d.market] ?? 'markets' : 'markets', lonely = Boolean(info && info.news.length < 2 && (d?.market || d?.sector === 'קרן סל'));
  useEffect(() => { if (lonely) loadWorld(); }, [lonely]);
  const around: WorldItem[] = lonely ? (app.world?.news ?? []).filter((n) => n.topic === topic).sort((x, y) => Number(Boolean(y.he)) - Number(Boolean(x.he))).slice(0, 4) : [];
  const plain = info?.news.some((n) => !b?.news[n.url]);
  // What is already in Hebrew comes first.
  const list = [...(info?.news ?? [])].sort((x, y) => Number(Boolean(b?.news[y.url])) - Number(Boolean(b?.news[x.url])) || y.at - x.at);
  return (
    <Part id="news">
      <h2>חדשות</h2>
      {!info && <p class={err ? 'warn' : 'soft'}>{err ? errorText(err) : 'החדשות נטענות'}</p>}
      {info && !info.news.length && <p class="soft">לא נמצאו כתבות מהימים האחרונים על {wordFor(d?.market, d?.sector)}{around.length > 0 && '. אלה כתבות מהתחום'}.</p>}
      {around.length > 0 && <div class="stories few">{around.map((n) => <Story key={n.url} n={n} />)}</div>}
      {info && <div class="feed">{(all ? list : list.slice(0, 4)).map((n) => <Article key={n.url} n={n} ticker={ticker} />)}</div>}
      {plain && <p class="soft hint">כתבות באנגלית עוד לא תורגמו.{backend.write && ' הן יתורגמו כשהסיכום מתעדכן.'}</p>}
      {info && info.news.length > 4 && <button class="more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'פחות' : <>עוד <N>{info.news.length - 4}</N> כתבות</>}</button>}
    </Part>
  );
}

// ---------- numbers ----------
function More({ ticker }: { ticker: string }) {
  const info = app.info[ticker];
  if (!info) return null;
  const { numbers: n, ratings: r } = info, sum = r ? r.buy + r.hold + r.sell : 0;
  if (n.marketCap == null && n.pe == null && n.dividend == null && !sum) return null;
  return (
    <Part id="numbers">
      <h2>המספרים</h2>
      <dl class="facts">
        {n.marketCap != null && <div><dt>שווי שוק</dt><dd><N>{money(n.marketCap)}</N></dd></div>}
        {n.pe != null && <div><dt>מכפיל רווח</dt><dd><N>{n.pe.toFixed(1)}</N></dd></div>}
        {n.dividend != null && <div><dt>דיבידנד שנתי</dt><dd><N>{n.dividend.toFixed(2)}%</N></dd></div>}
      </dl>
      {r && sum > 0 && <div class="crowd"><p>מה חושבים <N>{sum}</N> אנליסטים</p>
        <div class="split" aria-hidden="true">{r.buy > 0 && <i class="b" style={{ flex: r.buy }} />}{r.hold > 0 && <i class="h" style={{ flex: r.hold }} />}{r.sell > 0 && <i class="s" style={{ flex: r.sell }} />}</div>
        <p class="soft">קנייה <N>{r.buy}</N>, החזקה <N>{r.hold}</N>, מכירה <N>{r.sell}</N>. דעות של אנליסטים, לא המלצה.</p></div>}
    </Part>
  );
}

// ---------- home ----------
export function Feed({ tickers }: { tickers: string[] }) {
  const [count, setCount] = useState(8);
  useEffect(() => { loadWorld(); }, []);
  const lead = app.world && leadOf(app.world.news), world = lead ? [lead, ...mixed(app.world!.news.filter((n) => n !== lead), 8)] : [];
  const items = tickers.flatMap((t) => [...(app.info[t]?.news ?? [])].sort((a, b) => Number(Boolean(briefOf(t)?.news[b.url])) - Number(Boolean(briefOf(t)?.news[a.url]))).slice(0, 4).map((n) => ({ n, t }))).sort((a, b) => Number(Boolean(briefOf(b.t)?.news[b.n.url])) - Number(Boolean(briefOf(a.t)?.news[a.n.url])) || b.n.at - a.n.at)
    .filter((x, i, all) => all.findIndex((y) => y.n.url === x.n.url) === i);
  const soon = tickers.flatMap((t) => { const d = app.info[t]?.next?.date; return d && d >= localDate() ? [{ t, d }] : []; }).sort((a, b) => a.d.localeCompare(b.d)).slice(0, 5);
  return (
    <div class="under">
      {soon.length > 0 && <section class="part seen"><h2>דוחות קרובים</h2><ul class="soon">{soon.map(({ t, d }) => <li key={t}><button onClick={() => go('s-' + t)}><N>{t}</N><span>{nextIn(d)}</span><N>{day(d)}</N></button></li>)}</ul></section>}
      {world.length > 0 && <Part class="around"><h2>מה קורה בעולם</h2><div class="stories few">{world.map((n, i) => <Story key={n.url} n={n} big={i === 0} />)}</div>
        <button class="btn main wide" onClick={() => go('world')}><Icon name="globe" />לכל <N>{app.world!.news.length}</N> הכתבות</button></Part>}
      {items.length > 0 && <Part class="mine"><h2>חדשות על הרשימה שלי</h2><div class="feed">{items.slice(0, count).map(({ n, t }) => <Article key={n.url} n={n} ticker={t} tag />)}</div>{items.length > count && <button class="more" onClick={() => setCount(count + 10)}>עוד כתבות על הרשימה שלי</button>}</Part>}
    </div>
  );
}

/** Everything about one stock as plain text, to paste into a conversation. */
export async function copyPack(t: string) {
  const b = briefOf(t), r = app.reports[t], i = app.info[t], p = positionOf(t), q = r?.quarters.at(-1);
  const parts = [
    `${stock(t)?.data.name} (${t}), ${localDate()}`, `מחיר: ${priceOf(t) == null ? 'לא ידוע' : priceText(t, priceOf(t)!)}. מצב: ${stateOf(t)?.name ?? 'לא סומן'}.`,
    p && p.qty > 0 ? `פוזיציה: ${p.qty} מניות, מחיר ממוצע ${usd(p.avg)}.` : 'אין פוזיציה פתוחה.',
    'מה אני חושב:\n' + (notes(t).map((n) => `${day(n.data.createdAt)}: ${n.data.body}`).join('\n') || 'עוד לא כתבתי.'), plan(t)?.data.body && 'המהלך שלי:\n' + plan(t)!.data.body,
    b && `סיכום מ-${day(b.writtenAt)}:\n${b.moving}\nבעד: ${b.pros.join('; ')}\nנגד: ${b.cons.join('; ')}`,
    r && q && `דוח לרבעון שהסתיים ב-${day(q.end)} (${r.currency ?? 'USD'}):\n` + r.quarters.map((x) => `${day(x.end)}: הכנסות ${x.revenue ?? '?'}, רווח נקי ${x.income ?? '?'}, תזרים ${x.cash ?? '?'}`).join('\n') + `\nחוב ${r.debt?.now ?? '?'}, מזומן ${r.cash?.now ?? '?'}`,
    i?.next && `הדוח הבא: ${day(i.next.date)}`, i?.news.length && 'חדשות:\n' + i.news.map((n) => `${day(n.at)} ${n.source}: ${n.title} ${n.url}`).join('\n'),
  ];
  try { await navigator.clipboard.writeText(parts.filter(Boolean).join('\n\n')); toast('התיק הועתק'); } catch { toast('הדפדפן לא אישר להעתיק'); }
}
