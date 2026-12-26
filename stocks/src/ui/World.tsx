import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { backend } from '#backend';
import { ApiError } from '../backend.ts';
import type { WorldItem } from '../lib/types.ts';
import { app, loadWorld, titleOf, translateTitles, useStore } from '../store.ts';
import { go } from '../route.ts';
import { errorText, Icon, N } from './bits.tsx';
import { useStuck } from './motion.tsx';
import { ago } from './Research.tsx';

export const TOPICS: Record<string, string> = {
  world: 'גאופוליטיקה וסחר', oil: 'נפט, גז וחשמל', economy: 'ריבית וכלכלה', markets: 'שווקים', tech: 'טכנולוגיה ובינה מלאכותית',
  metals: 'זהב וסחורות', asia: 'אסיה', europe: 'אירופה', israel: 'ישראל', crypto: 'קריפטו',
};
const HUE: Record<string, number> = { world: 348, oil: 28, economy: 205, markets: 228, tech: 262, metals: 44, asia: 12, europe: 218, israel: 212, crypto: 172 };

export function Story({ n, big }: { n: WorldItem; big?: boolean }) {
  const he = titleOf(n), pic = app.worldPictures[n.url];
  return (
    <a class={'story' + (big ? ' big' : '')} href={n.url} target="_blank" rel="noreferrer" style={{ '--h': HUE[n.topic] }}>
      {pic ? <img src={pic} alt="" loading="lazy" /> : <span class="nopic" aria-hidden="true">{TOPICS[n.topic]}</span>}
      <div>
        <p class="topic">{TOPICS[n.topic]}</p>
        <h3 dir={he ? 'rtl' : 'ltr'}>{he ?? n.title}</h3>
        {big && !he && n.summary && <p class="soft" dir="ltr">{n.summary}</p>}
        <p class="by"><bdi>{n.source}</bdi><span>{ago(n.at)}</span></p>
      </div>
    </a>
  );
}

/** One fresh story from each topic first, so the short list shows the whole world and not one busy subject. */
export function mixed(news: WorldItem[], count: number): WorldItem[] {
  const by = new Map<string, WorldItem[]>();
  for (const n of [...news].sort((a, b) => Number(Boolean(b.he)) - Number(Boolean(a.he)) || (a.c ?? 0) - (b.c ?? 0) || b.at - a.at)) by.set(n.topic, [...(by.get(n.topic) ?? []), n]);
  const out: WorldItem[] = [], order = Object.keys(TOPICS);
  for (let i = 0; out.length < count && i < news.length; i++) for (const t of order) { const n = by.get(t)?.[i]; if (n && out.length < count) out.push(n); }
  return out;
}

/** The large story needs a picture. */
export const leadOf = (news: WorldItem[]) => mixed(news.filter((n) => app.worldPictures[n.url]), 1)[0] ?? mixed(news, 1)[0];

const PAGE = 18;
const kept = { topic: '', q: '', count: PAGE };
export function World() {
  useStore();
  const [f, setF] = useState(kept), [busy, setBusy] = useState(false), [err, setErr] = useState('');
  const set = (x: Partial<typeof kept>) => setF({ ...Object.assign(kept, x) });
  useEffect(() => { loadWorld(); }, []);
  const all = app.world?.news ?? [], q = f.q.trim().toLowerCase();
  const list = all.filter((n) => (!f.topic || n.topic === f.topic) && (!q || `${n.title} ${titleOf(n) ?? ''} ${n.summary} ${n.source}`.toLowerCase().includes(q)));
  const lead = leadOf(list), pictures = Object.keys(app.worldPictures).length;
  const rest = useMemo(() => (f.topic || q ? list : mixed(all, all.length)).filter((n) => n !== lead), [list.length, lead, f, pictures]);
  const shown = rest.slice(0, f.count), plain = [lead, ...shown].filter((n) => n && !titleOf(n)) as WorldItem[];
  const bar = useStuck<HTMLDivElement>(Boolean(app.world));
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (shown.length >= rest.length) return;
    const o = new IntersectionObserver((e) => { if (e[0].isIntersecting) set({ count: kept.count + PAGE }); }, { rootMargin: '500px' });
    o.observe(end.current!); return () => o.disconnect();
  }, [shown.length, rest.length]);
  const translate = async () => {
    setBusy(true); setErr('');
    try { await translateTitles(plain.slice(0, 40)); } catch (e) { setErr(e instanceof ApiError ? e.code : 'server'); }
    setBusy(false);
  };
  const topics = Object.keys(TOPICS).filter((t) => all.some((n) => n.topic === t));
  return (
    <main class="world">
      <header class="top"><button class="round" onClick={() => go('')} aria-label="חזרה למניות"><Icon name="back" /></button><h1>מה קורה בעולם</h1></header>
      {!app.world && <p class={app.worldError ? 'warn' : 'soft'}>{app.worldError ? <>{errorText(app.worldError)} <button class="more" onClick={() => loadWorld()}>לנסות שוב</button></> : 'הכתבות נטענות'}</p>}
      {app.world && <>
        <p class="soft hint"><N>{all.length}</N> כתבות, נאספו {ago(app.world.at)}. {Date.now() - app.world.at > 3 * 864e5 && <span class="old">האוסף ישן.</span>}</p>
        <div class="bar" ref={bar}>
          <label class="find"><Icon name="search" /><input type="search" id="find-news" placeholder="חיפוש: נפט, Fed, איראן" value={f.q} onInput={(e) => set({ q: e.currentTarget.value, count: PAGE })} /></label>
          <div class="topics" role="group" aria-label="נושאים">{['', ...topics].map((t) => <button key={t} style={{ '--h': HUE[t] ?? 220 }} aria-pressed={f.topic === t} onClick={() => { set({ topic: t, count: PAGE }); scrollTo({ top: 0 }); }}>{t ? TOPICS[t] : 'הכול'}</button>)}</div>
        </div>
        {!lead && <div class="empty"><p>אין כתבה שמתאימה לחיפוש.</p><button class="btn" onClick={() => set({ q: '', topic: '' })}>ניקוי</button></div>}
        {lead && <div class="stories" key={f.topic}><Story n={lead} big />{shown.map((n) => <Story key={n.url} n={n} />)}</div>}
        <div ref={end} />
        {plain.length > 0 && backend.translate && <div class="translate"><button class="btn" disabled={busy} onClick={translate}><Icon name="spark" />{busy ? 'Claude מתרגם' : 'תרגום הכותרות באנגלית'}</button>{err && <p class="warn" role="alert">{errorText(err)}</p>}</div>}
        {shown.length < rest.length && <button class="btn wide" onClick={() => set({ count: f.count + PAGE })}>עוד כתבות</button>}
        <p class="soft hint">הכותרות בעברית נכתבו לפי הכותרת המקורית, בלי קריאת הכתבה המלאה. לחיצה פותחת את הכתבה באתר שפרסם אותה.</p>
      </>}
    </main>
  );
}
