import type { ComponentChildren, JSX } from 'preact';
import { useEffect, useRef, useState } from 'preact/hooks';

/** Numbers and tickers always read left to right. */
export const N = ({ children, class: c = '' }: { children: ComponentChildren; class?: string }) => <bdi dir="ltr" class={'n ' + c}>{children}</bdi>;
export const tone = (v: number | null | undefined) => (v == null || Math.abs(v) < 0.005 ? '' : v > 0 ? 'up' : 'down');

const PATHS = {
  back: 'M9 5l7 7-7 7', plus: 'M12 5v14M5 12h14', search: 'M11 18a7 7 0 100-14 7 7 0 000 14zM20 20l-4-4',
  expand: 'M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7', close: 'M6 6l12 12M18 6L6 18', trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v5M14 11v5',
  sort: 'M4 7h16M7 12h10M10 17h4', next: 'M15 5l-7 7 7 7', out: 'M17 17L7 7M7 15V7h8', spark: 'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z',
  globe: 'M12 21a9 9 0 100-18 9 9 0 000 18zM3.5 9.5h17M3.5 14.5h17M12 3c-5 5.500-5 12.500 0 18M12 3c5 5.500 5 12.500 0 18',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15.5 9.5h.01', gear: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4', pen: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3', down: 'M6 9l6 6 6-6',
};
export const Icon = ({ name }: { name: keyof typeof PATHS }) => (
  <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>
);

export function Logo({ ticker, src, big }: { ticker: string; src: string | null; big?: boolean }) {
  const [bad, setBad] = useState(false);
  return (
    <span class={'logo' + (big ? ' big' : '')} aria-hidden="true">
      {src && !bad ? <img src={src} alt="" referrerpolicy="no-referrer" onError={() => setBad(true)} /> : <span dir="ltr">{ticker.slice(0, 2)}</span>}
    </span>
  );
}

/** A dialog that rises from the bottom on a phone. Escape, the back gesture area and a tap outside close it. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ComponentChildren }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current!.showModal(); }, []);
  return (
    <dialog ref={ref} class="sheet" aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      <div class="sheet-in">
        <header><h2>{title}</h2><button class="round" onClick={onClose} aria-label="סגירה"><Icon name="close" /></button></header>
        {children}
      </div>
    </dialog>
  );
}

/** A textarea as tall as its text. */
export function Grow(p: JSX.IntrinsicElements['textarea']) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const fit = () => { const el = ref.current!; el.style.height = 'auto'; el.style.height = el.scrollHeight + 'px'; };
  useEffect(fit, [p.value]);
  return <textarea rows={2} dir="auto" {...p} ref={ref} />;
}

// ---------- confirm and undo ----------
interface Ask { title: string; text: string; go: string; run: () => (() => void) | void; done: string }
let show: (a: Ask) => void = () => {};
let say: (text: string, undo?: () => void) => void = () => {};
/** Asks first, then deletes, then offers to undo. */
export const confirmDelete = (a: Ask) => show(a);
export const toast = (text: string, undo?: () => void) => say(text, undo);

export function Overlays() {
  const [ask, setAsk] = useState<Ask | null>(null);
  const [msg, setMsg] = useState<{ text: string; undo?: () => void } | null>(null);
  const t = useRef(0);
  show = setAsk;
  say = (text, undo) => { clearTimeout(t.current); setMsg({ text, undo }); t.current = window.setTimeout(() => setMsg(null), undo ? 10_000 : 4000); };
  return (
    <>
      {ask && (
        <Sheet title={ask.title} onClose={() => setAsk(null)}>
          <p>{ask.text}</p>
          <div class="row">
            <button class="btn danger" onClick={() => { const undo = ask.run(); setAsk(null); say(ask.done, undo ?? undefined); }}>{ask.go}</button>
            <button class="btn" onClick={() => setAsk(null)}>השאר</button>
          </div>
        </Sheet>
      )}
      <div class="toast-area" role="status">
        {msg && <div class="toast"><span>{msg.text}</span>{msg.undo && <button onClick={() => { msg.undo!(); setMsg(null); }}>בטל</button>}</div>}
      </div>
    </>
  );
}

export const errorText = (code: string | null | undefined): string => ({
  not_covered: 'זה עוד לא במאגר הנתונים', no_claude: 'אין לעמוד אישור להשתמש ב-Claude. אפשר לאשר אותו בפעם הבאה שהעמוד נפתח', claude_busy: 'הגעת למגבלת השימוש ב-Claude. אפשר לנסות שוב מאוחר יותר', bad_brief: 'הסיכום לא נכתב כמו שצריך ולכן לא נשמר. אפשר לנסות שוב', store_full: 'האחסון מלא',
  offline: 'אין חיבור לרשת', source_busy: 'מקור הנתונים עמוס, הנתון ייטען בעוד דקה', source_down: 'מקור הנתונים לא עונה כרגע',
  no_history: 'אין היסטוריית מחירים', no_finnhub_key: 'עוד לא חובר מפתח של Finnhub', no_twelve_key: 'עוד לא חובר מפתח של Twelve Data',
  bad_finnhub_key: 'המפתח של Finnhub לא תקין', bad_twelve_key: 'המפתח של Twelve Data לא תקין', wrong_password: 'הסיסמה לא נכונה',
  too_many_tries: 'יותר מדי ניסיונות. אפשר לנסות שוב בעוד רבע שעה', no_password: 'עוד לא הוגדרה סיסמה בשרת (לפחות 10 תווים)', image_too_big: 'התמונה גדולה מדי',
}[code ?? ''] ?? 'משהו השתבש, אפשר לנסות שוב');
