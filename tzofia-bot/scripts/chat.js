// שיחה עם הבוט בטרמינל, בלי וואטסאפ. מצוין לבדיקות מהירות.
// הרצה: npm run chat
// כותבים טקסט כמו לקוח, או מספר 1-3 כדי ללחוץ על כפתור.
// פקודות: /צלמת  (עובר לצד של הצלמת)  /לקוח  (חוזר ללקוח)  /זמן 1d או 5h  (מקדם את השעון ומריץ תזכורות)

import readline from 'node:readline';
import { stdin, stdout } from 'node:process';
import { createBot } from '../src/core/bot.js';
import { createMemoryStore } from '../src/core/store.js';
import { israelParts } from '../src/core/dates.js';

const ADMIN = '972500000000';
const CUSTOMER = '972520000000';
let t = Date.now();
const bot = createBot({ store: createMemoryStore(), now: () => t, adminPhones: [ADMIN] });
const lastButtons = { [ADMIN]: [], [CUSTOMER]: [] };
let me = CUSTOMER;

function show(messages) {
  for (const m of messages) {
    const who = m.to === ADMIN ? 'לצופיה' : 'ללקוח';
    console.log(`\n── ${who} ${m.kind === 'template' ? '(תבנית)' : ''}`);
    console.log(m.body);
    if (m.buttons?.length) {
      lastButtons[m.to] = m.buttons;
      m.buttons.forEach((b, i) => console.log(`  [${i + 1}] ${b.title}${b.url ? ` → ${b.url}` : ''}`));
    }
  }
}

const rl = readline.createInterface({ input: stdin, output: stdout });
const prompt = () => {
  const p = israelParts(t);
  rl.setPrompt(`\n[${p.date} ${p.time}] ${me === ADMIN ? 'צופיה' : 'לקוח'} > `);
  rl.prompt();
};
console.log('שיחה עם הבוט. כתבו "היי" כדי להתחיל. יציאה: Ctrl+C');
prompt();
for await (const raw of rl) {
  const line = raw.trim();
  await handle(line);
  prompt();
}

async function handle(line) {
  if (!line) return;
  if (line === '/צלמת') { me = ADMIN; return; }
  if (line === '/לקוח') { me = CUSTOMER; return; }
  const time = line.match(/^\/זמן\s+(\d+)([dh])$/);
  if (time) {
    const steps = Number(time[1]) * (time[2] === 'd' ? 24 : 1) * 4;
    for (let i = 0; i < steps; i += 1) { t += 15 * 60_000; show(bot.runScheduler()); }
    return;
  }
  t += 30_000;
  const n = Number(line);
  const button = Number.isInteger(n) && n >= 1 && n <= 3 ? lastButtons[me][n - 1] : null;
  const msg = button && !button.url ? { from: me, name: 'דנה', buttonId: button.id } : { from: me, name: 'דנה', text: line };
  show(await bot.handleInbound(msg));
}
