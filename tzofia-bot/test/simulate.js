// "בדיקת 1,000": סימולציה של 1,000 שיחות מלאות עם הבוט.
// כל הודעה ללקוח נבדקת מול כללי האיכות (rules.js), וכל תהליך נבדק שהגיע לתוצאה הנכונה.
// הרצה: npm run test:1000

import { createBot, BRIT_TO_PREG, detectService } from '../src/core/bot.js';
import { createMemoryStore } from '../src/core/store.js';
import { defaultBusiness } from '../src/core/business.js';
import { checkCustomerMessage, checkAdminMessage, checkGraph } from '../src/core/rules.js';
import { israelParts, israelMs, addDays, todayIn, daysBetween } from '../src/core/dates.js';
import { INTENT_CORPUS, BOOK_NOW_CORPUS, START_BOOKING_CORPUS, NONSENSE_CORPUS } from './fixtures/intent-corpus.js';

const ADMIN = '972500000001';
const HOUR = 3600000;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const PREFIXES = ['', '', 'היי, ', 'שלום, ', 'רציתי לשאול, ', 'שאלה: ', 'תגידי, ', 'היי צופיה, ', 'ערב טוב, '];
const SUFFIXES = ['', '', '?', ' 🙂', ' תודה', '??', ' בבקשה', '!'];
const LOCATIONS = ['אולם הגן, ירושלים', 'בית כנסת אוהל משה, בני ברק', 'אולמי נוף, מודיעין', 'בבית, רחוב הרצל 5 רחובות', 'גני התערוכה, תל אביב'];
const NAMES = ['דנה כהן', 'יוסי לוי', 'מיכל אברהם', 'שירה ומשה פרץ', 'אורי בן דוד', 'רחל'];
const BAD_INPUTS = ['בלה בלה', '1234567', '?', 'אממ', 'לא יודע מה לכתוב'];

export async function runSimulation({ conversations = 1000, seed = 20261220, onMessage = null, makeStore = createMemoryStore } = {}) {
  const random = rng(seed);
  const pick = (arr) => arr[Math.floor(random() * arr.length)];
  const chance = (p) => random() < p;
  const report = {
    conversations: 0, customerMessages: 0, adminMessages: 0, inbound: 0, scheduled: 0,
    bookingsConfirmed: 0, intentChecks: 0, problems: [],
  };
  const fail = (convNo, what, extra) => {
    if (report.problems.length < 5000) report.problems.push(`שיחה ${convNo}: ${what}${extra ? ` | ${extra}` : ''}`);
  };

  for (const p of checkGraph()) fail(0, `גרף: ${p}`);

  for (let i = 1; i <= conversations; i += 1) {
    report.conversations += 1;
    const startDay = addDays('2027-01-03', Math.floor(random() * 300));
    let t = israelMs(startDay, `${String(9 + Math.floor(random() * 12)).padStart(2, '0')}:${pick(['00', '17', '42'])}`);
    const store = makeStore();
    const business = { ...defaultBusiness, googleReviewUrl: chance(0.5) ? 'https://g.page/r/example/review' : '' };
    const morningMode = pick(['ok', 'ok', 'error', 'none']);
    const morning = morningMode === 'none' ? null : {
      async createDepositReceipt({ booking }) {
        if (morningMode === 'error') throw new Error('שגיאת חיבור');
        return { id: `doc${booking.id}`, number: 1000 + booking.id, url: `https://www.greeninvoice.co.il/d/${booking.id}` };
      },
    };
    const bot = createBot({ store, business, now: () => t, adminPhones: [ADMIN], morning });
    const phone = `9725${String(10000000 + i).slice(-8)}`;
    const profileName = chance(0.8) ? pick(NAMES).split(' ')[0] : '';
    let last = null; // ההודעה האחרונה ללקוח
    const adminInbox = [];

    const check = (out, fromCustomer) => {
      if (process.env.DEBUG_CONV === String(i)) for (const m of out) console.log('   <', m.to === phone ? 'C' : 'A', m.meta?.nodeId || m.meta?.step || m.meta?.type, '|', m.body.slice(0, 70));
      if (onMessage) out.forEach(onMessage);
      const toCustomer = out.filter((m) => m.to === phone);
      for (const m of out) {
        if (m.to === ADMIN) {
          report.adminMessages += 1;
          adminInbox.push(m);
          for (const pr of checkAdminMessage(m)) fail(i, pr);
        } else if (m.to === phone) {
          report.customerMessages += 1;
          for (const pr of checkCustomerMessage(m)) fail(i, pr, m.body);
        } else fail(i, `הודעה לנמען לא צפוי ${m.to}`);
      }
      if (!fromCustomer && toCustomer.length) last = toCustomer[toCustomer.length - 1];
      if (fromCustomer) {
        if (!toCustomer.length) fail(i, 'הלקוח לא קיבל תשובה');
        else {
          const final = toCustomer[toCustomer.length - 1];
          if (final.kind !== 'buttons') fail(i, 'התשובה האחרונה ללקוח בלי כפתורים');
          last = final;
        }
      }
      return out;
    };

    const debug = process.env.DEBUG_CONV === String(i);
    const say = async (text) => {
      if (debug) console.log('>>', text, '| state:', store.getConversation(phone)?.state);
      report.inbound += 1;
      t += 20_000 + Math.floor(random() * 90_000);
      return check(await bot.handleInbound({ from: phone, name: profileName, text }), true);
    };
    const press = async (buttonId) => {
      if (debug) console.log('>> [', buttonId, '] | state:', store.getConversation(phone)?.state);
      report.inbound += 1;
      t += 5_000 + Math.floor(random() * 60_000);
      return check(await bot.handleInbound({ from: phone, name: profileName, buttonId }), true);
    };
    const admin = async (input) => {
      t += 60_000 + Math.floor(random() * 3 * HOUR);
      return check(await bot.handleInbound({ from: ADMIN, ...input }), false);
    };
    const pressAny = () => press(pick(last.buttons).id);

    const persona = i % 20;
    try {
      if (persona < 6) {
        // מטייל בכפתורים
        await say(pick(['היי', 'שלום', 'הי, אשמח לפרטים', 'בוקר טוב']));
        const steps = 3 + Math.floor(random() * 10);
        for (let s = 0; s < steps; s += 1) {
          if (last.meta?.type === 'prompt' && chance(0.5)) break;
          await pressAny();
        }
      } else if (persona < 11) {
        // שואל שאלות בטקסט חופשי, עם ניסוחים שונים
        const n = 2 + Math.floor(random() * 5);
        for (let s = 0; s < n; s += 1) {
          const [q, plain] = pick(INTENT_CORPUS);
          const isSocial = plain === 'welcome' || plain === 'thanks';
          const text = isSocial ? q : `${pick(PREFIXES)}${q}${pick(SUFFIXES)}`;
          // אחרי שאלה על צילומי הריון, "איפה מצלמים?" מקבלת את התשובה של צילומי ההריון.
          const context = detectService(text) || store.getConversation(phone)?.service;
          const expected = context === 'pregnancy' && BRIT_TO_PREG[plain] ? BRIT_TO_PREG[plain] : plain;
          const flowBefore = store.getConversation(phone)?.state?.startsWith('awaiting_');
          const out = await say(text);
          const reply = out.find((m) => m.to === phone);
          report.intentChecks += 1;
          // באמצע הזמנה, טקסט שעונה על השלב (למשל "חבילה של 3 שעות") מקדם את ההזמנה במקום לקבל תשובה.
          const okInFlow = flowBefore && reply?.meta?.type === 'prompt';
          if (reply?.meta?.nodeId !== expected && !okInFlow) fail(i, `זיהוי שגוי: "${text}" → ${reply?.meta?.nodeId || reply?.meta?.type}, צריך ${expected}`);
          if (chance(0.4)) await pressAny();
        }
        if (chance(0.5)) {
          const nonsense = pick(NONSENSE_CORPUS);
          const inFlow = store.getConversation(phone)?.state?.startsWith('awaiting_');
          const prevMeta = last.meta;
          const out = await say(nonsense);
          const got = out.find((m) => m.to === phone)?.meta;
          if (inFlow ? got?.type !== 'prompt' : got?.nodeId !== 'fallback') fail(i, `טקסט לא קשור קיבל תשובה לא נכונה: "${nonsense}"`, `${JSON.stringify(got)} אחרי ${JSON.stringify(prevMeta)}`);
          await pressAny();
        }
      } else if (persona < 18) {
        await simulateBooking();
      } else {
        // שיחה כאוטית: כפתורים ישנים, טקסטים מוזרים, הזמנה שנקטעת
        await say(pick(['', '🙂', 'היי']));
        await press('book');
        await say(pick(BAD_INPUTS));
        await press(pick(['packages', 'resume', 'date_unknown', 'human', 'terms_ok:999', 'pkg:nope', 'zzz', 'avail_yes:1']));
        await say(pick(BOOK_NOW_CORPUS));
        if (last.meta?.type !== 'prompt' && last.meta?.type !== 'notice') fail(i, `"רוצה להזמין" לא התחיל הזמנה`, last.body);
        await say('x'.repeat(2000));
        const [q, d] = pick(START_BOOKING_CORPUS);
        await press('book_restart');
        await press('date_unknown');
        await say(q);
        const conv = store.getConversation(phone);
        const want = d === 'tomorrow' ? addDays(todayIn(t), 1) : null;
        if (want ? conv.draft.date !== want : !String(conv.draft.date || '').endsWith(d)) {
          fail(i, `תאריך לא זוהה מתוך "${q}"`, JSON.stringify(conv.draft));
        }
        await admin({ text: pick(['עזרה', 'ממתינים', 'סיכום', 'צילומים', 'שלום']) });
        await admin({ buttonId: pick(['avail_yes:42', 'deposit_ok:abc', 'weird']) });
      }
    } catch (err) {
      fail(i, `קריסה: ${err.stack}`);
    }

    async function simulateBooking() {
      const daysAhead = 1 + Math.floor(random() * 60);
      const date = addDays(todayIn(t), daysAhead);
      const [y, m, d] = date.split('-').map(Number);
      const svc = chance(0.35) ? 'pregnancy' : 'brit';
      const preg = svc === 'pregnancy';
      const answerService = async () => {
        if (last.meta?.step !== 'service') return;
        if (chance(0.2)) await say(pick(BAD_INPUTS));
        if (chance(0.6)) await press(`svc:${svc}`);
        else await say(preg ? 'צילומי הריון' : 'לברית');
      };
      if (preg) await say(pick(['היי', 'כמה עולה צילומי הריון?', 'שלום, אני בהריון ורוצה צילומים']));
      else await say(pick(['היי', 'שלום, ברית בעוד כמה ימים', 'כמה עולה צילום ברית?']));
      if (chance(0.5)) {
        await say(preg && chance(0.5) ? `רוצים לתאם צילומי הריון ל-${d}/${m}` : `רוצים להזמין ל-${d}/${m}`);
        await answerService();
      } else {
        await press(preg && chance(0.5) ? 'book_preg' : chance(0.5) ? 'book' : 'book_info');
        if (!['date', 'service'].includes(last.meta?.step)) await press('book');
        await answerService();
        if (chance(0.3)) await say(pick(BAD_INPUTS));
        if (chance(0.2)) { await say('מה ללבוש?'); await press('resume'); }
        await say(chance(0.5) ? `${d}/${m}` : `${d}.${m}.${String(y).slice(2)}`);
      }
      if (last.meta?.step !== 'package') { fail(i, 'אחרי התאריך לא נשאלה החבילה', last.body); return; }
      if (chance(0.3)) { await press(preg ? 'preg_diff' : 'pkg_diff'); await press('resume'); }
      const pkg = preg ? pick(['preg_short', 'preg_extended']) : pick(['basic', 'extended']);
      if (chance(0.7)) await press(`pkg:${pkg}`);
      else if (preg) await say(pkg === 'preg_short' ? 'הקצרה' : 'המורחבת, שעה וחצי');
      else await say(pkg === 'basic' ? 'הבסיסית' : 'המורחבת בבקשה');
      if (last.meta?.step !== 'time') { fail(i, 'אחרי החבילה לא נשאלה השעה', last.body); return; }
      const timeMode = pick(['text', 'words', 'unknown', 'bad']);
      if (timeMode === 'bad') { await say('אחרי הטקס'); }
      if (timeMode === 'unknown' || timeMode === 'bad') await press('time_unknown');
      else await say(timeMode === 'text' ? pick(['10:30', '17:00', '9', '11:15']) : pick(['בעשר וחצי', 'בשש בערב', 'בחמש']));
      if (last.meta?.step !== 'location') { fail(i, 'אחרי השעה לא נשאל המקום', last.body); return; }
      if (chance(0.15)) { await say('יש תוספת נסיעות?'); await press('resume'); }
      const hasLocation = chance(0.75);
      if (hasLocation) await say(pick(LOCATIONS));
      else await press('loc_unknown');
      if (last.meta?.step !== 'name') { fail(i, 'אחרי המקום לא נשאל השם', last.body); return; }
      if (profileName && chance(0.5)) await press('name_profile');
      else { if (chance(0.2)) await say('12'); await say(pick(NAMES)); }
      const booking = store.listBookings()[0];
      if (!booking || booking.status !== 'pending_availability') { fail(i, 'ההזמנה לא נוצרה'); return; }
      if (booking.date !== date) fail(i, `תאריך שגוי בהזמנה ${booking.date} במקום ${date}`);
      if (booking.service !== svc) fail(i, `סוג צילום שגוי בהזמנה ${booking.service} במקום ${svc}`);
      if (booking.packageId !== pkg) fail(i, `חבילה שגויה בהזמנה ${booking.packageId} במקום ${pkg}`);
      const card = adminInbox.find((m) => m.buttons?.some((b) => b.id === `avail_yes:${booking.id}`));
      if (!card) { fail(i, 'הצלמת לא קיבלה את הבקשה'); return; }
      if (chance(0.3)) await say('מה קורה עם הבקשה?');
      if (chance(0.2)) await press('book'); // לחיצה כפולה: צריך לקבל סטטוס, לא הזמנה חדשה
      if (store.listBookings().length !== 1) fail(i, 'נוצרה הזמנה כפולה');

      const decision = pick(['yes', 'yes', 'yes', 'no', 'call']);
      if (decision === 'no') {
        await admin({ buttonId: `avail_no:${booking.id}` });
        if (!/תפוסה/.test(last.body)) fail(i, 'הלקוח לא עודכן שהתאריך תפוס');
        await admin({ buttonId: `avail_no:${booking.id}` }); // לחיצה כפולה של הצלמת
        await pressAny();
        return;
      }
      if (decision === 'call') {
        await admin({ buttonId: `avail_call:${booking.id}` });
        await pressAny();
        return;
      }
      const before = last;
      const out = await admin({ buttonId: `avail_yes:${booking.id}` });
      const terms = out.find((m) => m.to === phone);
      if (!terms || terms.meta?.type !== 'terms') { fail(i, 'לא נשלחו תנאים'); return; }
      last = terms;
      if (last === before) fail(i, 'אין הודעה חדשה ללקוח');
      if (chance(0.2)) { await press('payment'); await press('book'); }
      if (chance(0.85)) {
        await press(`terms_ok:${booking.id}`);
        if (store.getBooking(booking.id).status !== 'awaiting_deposit') fail(i, 'אחרי אישור התנאים הסטטוס לא ממתין למקדמה');
        if (chance(0.1)) await press(`terms_ok:${booking.id}`);
      }
      await admin({ buttonId: `deposit_ok:${booking.id}` });
      const confirmed = store.getBooking(booking.id);
      if (confirmed.status !== 'confirmed') { fail(i, 'ההזמנה לא אושרה אחרי מקדמה'); return; }
      if (morningMode === 'ok' && !confirmed.receipt?.url) fail(i, 'לא נשמרה קבלה');
      report.bookingsConfirmed += 1;
      await admin({ buttonId: `deposit_ok:${booking.id}` }); // כפול
      await admin({ text: 'צילומים' });

      // הזמן עובר: תזכורות, ביקורת ויום שנה
      const sentAt = {};
      const end = israelMs(addDays(confirmed.date, 372), '23:00');
      while (t < end) {
        const until = daysBetween(todayIn(t), confirmed.date);
        const nearEvent = (until <= 3 && until >= -1) || (until <= -19 && until >= -37) || (until <= -363 && until >= -370);
        t += nearEvent ? HOUR : 24 * HOUR;
        const out2 = bot.runScheduler();
        for (const msg of out2) {
          if (msg.to !== phone) continue;
          if (onMessage) onMessage(msg);
          report.scheduled += 1;
          for (const pr of checkCustomerMessage(msg)) fail(i, pr, msg.body);
          const name = msg.template.name;
          if (sentAt[name]) fail(i, `התבנית ${name} נשלחה פעמיים`);
          sentAt[name] = t;
          const pt = israelParts(t);
          if (pt.hour < 9 || pt.hour >= 21 || (pt.weekday === 5 && pt.hour >= 14) || (pt.weekday === 6 && pt.hour < 20)) {
            fail(i, `נשלחה הודעה בשעה אסורה: ${name} ב-${pt.date} ${pt.time} (יום ${pt.weekday})`);
          }
          if ((name.startsWith('shoot_') || name === 'anniversary') && preg) fail(i, `תבנית של ברית בצילומי הריון: ${name}`);
          if (name.startsWith('preg_') && !preg) fail(i, `תבנית של הריון בצילום ברית: ${name}`);
          if (name === 'shoot_reminder' || name === 'preg_reminder') {
            if (daysBetween(pt.date, confirmed.date) !== 1) fail(i, 'התזכורת לא נשלחה יום לפני');
            const waze = msg.buttons.find((b) => b.type === 'url');
            if (!waze?.url.startsWith('https://waze.com/ul?q=')) fail(i, 'אין קישור Waze תקין');
            if (!decodeURIComponent(waze.url).includes(confirmed.location)) fail(i, 'קישור Waze לא למקום הנכון');
          }
          if (name.endsWith('_noloc') && confirmed.location) fail(i, 'נשלחה תזכורת בלי מיקום למרות שיש מיקום');
          if (name === 'review_request' && !business.googleReviewUrl) fail(i, 'נשלחה בקשת ביקורת בלי קישור');
          if (name === 'anniversary' && daysBetween(confirmed.date, pt.date) < 365) fail(i, 'ברכת יום שנה מוקדמת');
          if (name === 'lead_followup') fail(i, 'נשלח מעקב ללקוח שכבר הזמין');
        }
      }
      if (daysAhead >= 2 && !sentAt.shoot_reminder && !sentAt.shoot_reminder_noloc && !sentAt.preg_reminder && !sentAt.preg_reminder_noloc) fail(i, `לא נשלחה תזכורת יום לפני (${confirmed.date})`);
      if (business.googleReviewUrl && !sentAt.review_request) fail(i, 'לא נשלחה בקשת ביקורת');
      if (!preg && !sentAt.anniversary) {
        fail(i, `לא נשלחה ברכת יום שנה (${confirmed.date})`);
      }
    }
  }
  report.problems.sort();
  return report;
}

// שלב משותף: הרבה לקוחות באותו מאגר לאורך שנה, כדי לבדוק מעקב אחרי מתעניינים וסיכום שבועי.
export function runSharedSimulation({ customers = 80, seed = 7 } = {}) {
  const random = rng(seed);
  const store = createMemoryStore();
  let t = israelMs('2027-02-01', '10:00');
  const bot = createBot({ store, now: () => t, adminPhones: [ADMIN] });
  const problems = [];
  const summaries = [];
  const followups = new Map();
  return (async () => {
    const tick = () => {
      for (const m of bot.runScheduler()) {
        if (m.to === ADMIN) {
          summaries.push(israelParts(t));
          for (const pr of checkAdminMessage(m)) problems.push(pr);
        } else if (m.template?.name === 'lead_followup') {
          if (followups.has(m.to)) problems.push(`מעקב כפול ל-${m.to}`);
          followups.set(m.to, t);
          for (const pr of checkCustomerMessage(m)) problems.push(pr);
          const conv = store.getConversation(m.to);
          if (store.listBookings().some((b) => b.phone === m.to)) problems.push('מעקב ללקוח עם הזמנה');
          if ((t - conv.lastInboundAt) / HOUR < 72) problems.push('מעקב מוקדם מדי');
        }
      }
    };
    for (let c = 0; c < customers; c += 1) {
      const phone = `97254${String(1000000 + c).slice(-7)}`;
      const next = t + Math.floor(random() * 8 * HOUR);
      while (t + HOUR <= next) { t += HOUR; tick(); }
      t = next;
      await bot.handleInbound({ from: phone, name: 'לקוח', text: 'כמה עולה צילום ברית?' });
      if (random() < 0.3) {
        await bot.handleInbound({ from: phone, name: 'לקוח', text: `רוצים להזמין ל-${addDays(todayIn(t), 10).slice(8)}/${Number(addDays(todayIn(t), 10).slice(5, 7))}` });
      }
    }
    const end = t + 120 * 24 * HOUR;
    while (t < end) { t += HOUR; tick(); }
    const weeks = new Set(summaries.map((s) => s.date));
    if (summaries.some((s) => s.weekday !== 0)) problems.push('סיכום שבועי לא ביום ראשון');
    if (weeks.size !== summaries.length) problems.push('יותר מסיכום אחד באותו יום');
    if (summaries.length < 16) problems.push(`מעט מדי סיכומים שבועיים: ${summaries.length}`);
    if (followups.size < customers * 0.5) problems.push(`מעט מדי הודעות מעקב: ${followups.size}`);
    return { problems, summaries: summaries.length, followups: followups.size };
  })();
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].split('/').pop());
if (isMain) {
  const n = Number(process.argv[2] || 1000);
  const started = Date.now();
  const report = await runSimulation({ conversations: n, ...(process.argv[3] ? { seed: Number(process.argv[3]) } : {}) });
  const shared = await runSharedSimulation();
  const ms = Date.now() - started;
  console.log(`שיחות: ${report.conversations}`);
  console.log(`הודעות נכנסות: ${report.inbound}`);
  console.log(`הודעות ללקוחות: ${report.customerMessages} (+${report.scheduled} מתוזמנות)`);
  console.log(`הודעות לצלמת: ${report.adminMessages}`);
  console.log(`בדיקות זיהוי שאלה: ${report.intentChecks}`);
  console.log(`הזמנות שהושלמו: ${report.bookingsConfirmed}`);
  console.log(`שלב משותף: ${shared.summaries} סיכומים שבועיים, ${shared.followups} הודעות מעקב`);
  const all = [...report.problems, ...shared.problems.map((p) => `משותף: ${p}`)];
  console.log(`זמן: ${(ms / 1000).toFixed(1)} שניות`);
  if (all.length) {
    console.log(`\n❌ ${all.length} בעיות:`);
    const groups = new Map();
    for (const p of all) {
      const key = p.replace(/^שיחה \d+: /, '').replace(/[|(].*$/, '').replace(/".*$/, '').trim();
      groups.set(key, (groups.get(key) || 0) + 1);
    }
    for (const [k, c] of [...groups].sort((a, b) => b[1] - a[1])) console.log(`  ${c} × ${k}`);
    console.log('');
    for (const p of all.slice(0, 40)) console.log(`- ${p}`);
    process.exit(1);
  }
  console.log('\n✅ כל 1,000 השיחות עברו את כל הבדיקות.');
}
