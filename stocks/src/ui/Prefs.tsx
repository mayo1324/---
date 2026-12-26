import { useState } from 'preact/hooks';
import { backend } from '#backend';
import type { NoteData, Rec, StateDef } from '../lib/types.ts';
import { allRecords, app, put, restore, stateDefs, stateLog, stocks, useStore } from '../store.ts';
import { localDate } from '../lib/format.ts';
import { confirmDelete, Grow, Icon, toast } from './bits.tsx';
import { go } from '../route.ts';

const toData = (b: Blob) => new Promise<string>((ok, no) => { const f = new FileReader(); f.onload = () => ok(String(f.result)); f.onerror = () => no(f.error); f.readAsDataURL(b); });

const fromData = (url: string) => { const [head, body] = url.split(','); return new Blob([Uint8Array.from(atob(body), (c) => c.charCodeAt(0))], { type: /data:([^;]+)/.exec(head)?.[1] ?? 'image/jpeg' }); };

export function Prefs() {
  useStore();
  const defs = stateDefs();
  const [busy, setBusy] = useState('');
  const save = (list: StateDef[]) => put('setting', null, list, 'setting:states');
  const edit = (id: string, x: Partial<StateDef>) => save(defs.map((d) => (d.id === id ? { ...d, ...x } : d)));

  const backup = async () => {
    setBusy('מכין גיבוי');
    try {
      const records = allRecords(), images: Record<string, string> = {};
      for (const id of records.filter((r) => r.kind === 'note').flatMap((r) => (r.data as NoteData).images)) {
        const r = await fetch(backend.imageUrl(id));
        if (!r.ok) throw new Error('image');
        images[id] = await toData(await r.blob());
      }
      await backend.download(`stocks-backup-${localDate()}.json`, new Blob([JSON.stringify({ app: 'stocks', version: 1, savedAt: new Date().toISOString(), records, images })], { type: 'application/json' }));
    } catch { toast('הגיבוי לא הושלם. כדאי לבדוק את החיבור ולנסות שוב'); }
    setBusy('');
  };
  const load = async (file: File) => {
    setBusy('משחזר');
    try {
      const d = JSON.parse(await file.text()) as { app?: string; records?: Rec[]; images?: Record<string, string> };
      if (d.app !== 'stocks' || !Array.isArray(d.records)) throw new Error('format');
      const moved = new Map<string, string>();
      for (const [id, url] of Object.entries(d.images ?? {})) moved.set(id, await backend.putImage(fromData(url)));
      restore(d.records.map((r) => (r.kind === 'note' ? { ...r, data: { ...(r.data as NoteData), images: (r.data as NoteData).images.map((i) => moved.get(i) ?? i) } } : r)));
      toast('שוחזר הכול מהגיבוי');
    } catch { toast('הקובץ הזה לא נקרא כגיבוי של האתר'); }
    setBusy('');
  };

  return (
    <main class="prefs">
      <header class="top"><button class="round" onClick={() => go('')} aria-label="חזרה"><Icon name="back" /></button><h1>הגדרות</h1></header>
      <section class="part">
        <h2>המצבים שלי</h2>
        {defs.map((d) => (
          <div class="def" key={d.id}>
            <input id={'name-' + d.id} aria-label="שם המצב" value={d.name} onChange={(e) => { const name = e.currentTarget.value.trim(); if (name) edit(d.id, { name }); else e.currentTarget.value = d.name; }} />
            <Grow id={'about-' + d.id} aria-label={'הסבר על ' + d.name} value={d.about} rows={1} onInput={(e: Event) => edit(d.id, { about: (e.currentTarget as HTMLTextAreaElement).value })} />
            {defs.length > 1 && <button class="round" aria-label={'מחיקת המצב ' + d.name} onClick={() => {
              const used = stocks().filter((s) => stateLog(s.ticker!)[0]?.data.state === d.id).length;
              confirmDelete({ title: `למחוק את "${d.name}"?`, text: used ? `המצב הזה מסומן כרגע ב-${used} מניות, והן יישארו בלי מצב.` : 'אף מניה לא נמצאת בו כרגע.', go: 'מחיקה', done: 'המצב נמחק', run: () => { save(defs.filter((x) => x.id !== d.id)); return () => save(defs); } });
            }}><Icon name="trash" /></button>}
          </div>
        ))}
        <button class="btn" onClick={() => save([...defs, { id: 's' + Date.now().toString(36), name: 'מצב חדש', about: '' }])}>הוספת מצב</button>
      </section>
      <section class="part">
        <h2>גיבוי</h2>
          <p class="soft">קובץ אחד עם כל המניות, ההערות, העסקאות והתמונות. שחזור מוסיף ומעדכן, ולא מוחק דבר.</p>
          <div class="row"><button class="btn main" disabled={Boolean(busy)} onClick={backup}>{busy || 'הורדת גיבוי'}</button>
            <label class="btn">שחזור מקובץ<input type="file" accept="application/json,.json" hidden disabled={Boolean(busy)} onChange={(e) => { const el = e.currentTarget, f = el.files?.[0]; if (f) load(f).then(() => { el.value = ''; }); }} /></label></div>
      </section>
      {!backend.page && <section class="part"><button class="btn" onClick={async () => { await backend.logout(); app.phase = 'login'; location.hash = ''; location.reload(); }}>יציאה מהחשבון</button></section>}
    </main>
  );
}
