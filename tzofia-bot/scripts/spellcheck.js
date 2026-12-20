// בדיקת איות: מריץ את הבוט על מאות שיחות, אוסף כל טקסט שהוא שולח (ללקוחות ולצלמת)
// ובודק כל מילה מול מילון hunspell העברי. מילים של המותג ומונחים מוכרים נמצאים ברשימה למטה.
// דרוש: hunspell ו-hunspell-he (apt-get install hunspell hunspell-he).

import { execFileSync } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runSimulation } from '../test/simulate.js';
import { NODES, ACTION_BUTTONS } from '../src/core/content.js';
import { TEMPLATES } from '../src/core/templates.js';
import { defaultBusiness } from '../src/core/business.js';

// מילים תקינות שאינן במילון (שמות, מותגים, מונחי וואטסאפ וכתיב מלא מקובל).
const ALLOWED = new Set(`
צופיה קזיוף וואטסאפ בוואטסאפ לוואטסאפ Waze ב-Waze פייבוקס ביט מורנינג גוגל בגוגל
וייז ניווט לניווט הדיגיטלי RAW ברית הברית לברית בברית בריתות
אמא איתכם איתה איתך איתו איתנו מהבוט הבוט במורנינג למורנינג ההריון
`.split(/\s+/).filter(Boolean));

const texts = new Set();
const add = (s) => { if (s) texts.add(String(s)); };

for (const node of Object.values(NODES)) { add(node.button); add(node.answer(defaultBusiness)); }
for (const b of Object.values(ACTION_BUTTONS)) add(b.title || b);
for (const t of Object.values(TEMPLATES)) { add(t.body); for (const b of t.buttons) add(b.title); }

await runSimulation({
  conversations: 300,
  seed: 99,
  onMessage: (m) => { add(m.body); for (const b of m.buttons || []) add(b.title); },
});

const words = new Map();
for (const text of texts) {
  const clean = text
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/\{\{\d+\}\}/g, ' ')
    .replace(/[^\p{L}\p{M}'"״׳־-]+/gu, ' ');
  for (let w of clean.split(/\s+/)) {
    w = w.replace(/^[-־"'״׳]+|[-־"'״׳]+$/g, '');
    if (!w || !/\p{Script=Hebrew}/u.test(w)) continue;
    for (const part of w.split(/[־-]/)) if (part) words.set(part, text);
  }
}
// מילים שמקורן בנתוני הבדיקה (שמות לקוחות ומקומות) אינן חלק מהבוט.
const SIM_WORDS = /^(דנה|כהן|יוסי|לוי|מיכל|אברהם|שירה|משה|פרץ|אורי|בן|דוד|רחל|אולם|הגן|ירושלים|בית|כנסת|אוהל|בני|ברק|אולמי|נוף|מודיעין|בבית|רחוב|הרצל|רחובות|גני|התערוכה|תל|אביב|לקוח|ומשה)$/;

const dir = mkdtempSync(join(tmpdir(), 'spell-'));
const file = join(dir, 'words.txt');
const list = [...words.keys()].filter((w) => !ALLOWED.has(w) && !SIM_WORDS.test(w));
writeFileSync(file, list.join('\n'));
let bad;
try {
  bad = execFileSync('hunspell', ['-d', 'he_IL', '-l', '-i', 'utf-8', file], { encoding: 'utf8' })
    .split('\n').filter(Boolean);
} catch (err) {
  console.error('hunspell לא מותקן. התקנה: apt-get install hunspell hunspell-he');
  process.exit(2);
}
console.log(`נבדקו ${texts.size} טקסטים, ${words.size} מילים שונות.`);
if (bad.length) {
  console.log(`\n❌ ${bad.length} מילים לא מוכרות:`);
  for (const w of [...new Set(bad)]) console.log(`- ${w}   ←   ${words.get(w)?.slice(0, 90)}`);
  process.exit(1);
}
console.log('✅ אין שגיאות כתיב.');
