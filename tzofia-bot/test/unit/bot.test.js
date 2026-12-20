import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createBot } from '../../src/core/bot.js';
import { createMemoryStore } from '../../src/core/store.js';
import { israelMs } from '../../src/core/dates.js';

const ADMIN = '972500000001';
const C = '972521234567';

function setup(extra = {}) {
  let t = israelMs('2027-03-10', '11:00');
  const store = createMemoryStore();
  const bot = createBot({ store, now: () => t, adminPhones: [ADMIN], ...extra });
  return { store, bot, advance: (h) => { t += h * 3600000; }, setTime: (d, h) => { t = israelMs(d, h); } };
}

test('שאלה מקבלת תשובה עם 3 כפתורים', async () => {
  const { bot } = setup();
  const [m] = await bot.handleInbound({ from: C, name: 'דנה', text: 'כמה עולה צילום ברית?' });
  assert.equal(m.meta.nodeId, 'packages');
  assert.equal(m.buttons.length, 3);
});

test('תהליך הזמנה מלא, עד קבלה ממורנינג', async () => {
  const receipts = [];
  const morning = { async createDepositReceipt({ booking }) { receipts.push(booking.id); return { id: 'x', number: 7, url: 'https://example.com/r' }; } };
  const { bot, store } = setup({ morning });
  await bot.handleInbound({ from: C, name: 'דנה', text: 'רוצים להזמין ל-20/4' });
  await bot.handleInbound({ from: C, name: 'דנה', buttonId: 'pkg:extended' });
  await bot.handleInbound({ from: C, name: 'דנה', text: '10:30' });
  await bot.handleInbound({ from: C, name: 'דנה', text: 'אולם הגן, ירושלים' });
  const out = await bot.handleInbound({ from: C, name: 'דנה', text: 'דנה כהן' });
  const card = out.find((m) => m.to === ADMIN);
  const [b] = store.listBookings();
  assert.equal(b.status, 'pending_availability');
  assert.equal(b.date, '2027-04-20');
  assert.equal(b.packageId, 'extended');
  assert.ok(card.buttons.some((x) => x.id === `avail_yes:${b.id}`));

  const yes = await bot.handleInbound({ from: ADMIN, buttonId: `avail_yes:${b.id}` });
  assert.equal(yes.find((m) => m.to === C).meta.type, 'terms');
  await bot.handleInbound({ from: C, name: 'דנה', buttonId: `terms_ok:${b.id}` });
  assert.equal(store.getBooking(b.id).status, 'awaiting_deposit');
  const dep = await bot.handleInbound({ from: ADMIN, buttonId: `deposit_ok:${b.id}` });
  assert.equal(store.getBooking(b.id).status, 'confirmed');
  assert.match(dep.find((m) => m.to === C).body, /https:\/\/example\.com\/r/);
  await bot.handleInbound({ from: ADMIN, buttonId: `deposit_ok:${b.id}` });
  assert.equal(receipts.length, 1, 'קבלה אחת בלבד גם בלחיצה כפולה');
});

test('תזכורת יום לפני עם קישור Waze, ולא בשבת בבוקר', async () => {
  const { bot, store, setTime } = setup();
  const id = store.createBooking({ phone: C, status: 'confirmed', date: '2027-03-21', time: '10:00', location: 'אולם הגן, ירושלים', fullName: 'דנה כהן', packageId: 'basic', createdAt: 0 });
  setTime('2027-03-20', '12:00'); // שבת
  assert.equal(bot.runScheduler().filter((m) => m.to === C).length, 0);
  setTime('2027-03-20', '20:10'); // מוצאי שבת
  const [r] = bot.runScheduler().filter((m) => m.to === C);
  assert.equal(r.template.name, 'shoot_reminder');
  assert.match(r.body, /ב־09:30/);
  assert.ok(r.buttons[0].url.startsWith('https://waze.com/ul?q='));
  assert.equal(bot.runScheduler().filter((m) => m.to === C).length, 0, 'לא שולחים פעמיים');
  assert.ok(store.getBooking(id).sent.reminder);
});

test('בקשה לדבר עם צופיה מגיעה אליה עם קישור', async () => {
  const { bot } = setup();
  const out = await bot.handleInbound({ from: C, name: 'דנה', text: 'אפשר לדבר עם צופיה?' });
  const admin = out.find((m) => m.to === ADMIN);
  assert.match(admin.body, /wa\.me\/972521234567/);
});

test('פקודות הצלמת', async () => {
  const { bot } = setup();
  for (const cmd of ['ממתינים', 'צילומים', 'סיכום', 'עזרה']) {
    const [m] = await bot.handleInbound({ from: ADMIN, text: cmd });
    assert.ok(m.body.length > 5, cmd);
  }
});

test('אם Claude מחזיר נושא, עונים מהתוכן המאושר; אם הוא נופל, עונים "לא הבנתי"', async () => {
  const ok = setup({ classify: async () => 'backup' });
  const [a] = await ok.bot.handleInbound({ from: C, name: '', text: 'משהו שהמילים לא תופסות' });
  assert.equal(a.meta.nodeId, 'backup');
  const broken = setup({ classify: async () => { throw new Error('down'); }, log: () => {} });
  const [b] = await broken.bot.handleInbound({ from: C, name: '', text: 'משהו שהמילים לא תופסות' });
  assert.equal(b.meta.nodeId, 'fallback');
});

test('צילומי הריון: שאלה, הזמנה, תנאים ותזכורת בשעה שנקבעה', async () => {
  const { bot, store, setTime } = setup();
  const [p] = await bot.handleInbound({ from: C, name: 'דנה', text: 'כמה עולה צילומי הריון?' });
  assert.equal(p.meta.nodeId, 'preg_packages');
  assert.match(p.body, /1,250 ₪/);
  // אחרי שדיברו על הריון, "מה ללבוש?" מקבלת את התשובה של צילומי ההריון
  const [w] = await bot.handleInbound({ from: C, name: 'דנה', text: 'מה ללבוש?' });
  assert.equal(w.meta.nodeId, 'preg_prepare');
  const [s] = await bot.handleInbound({ from: C, name: 'דנה', buttonId: 'book_preg' });
  assert.equal(s.meta.step, 'date');
  await bot.handleInbound({ from: C, name: 'דנה', text: '20/4' });
  const [pk] = await bot.handleInbound({ from: C, name: 'דנה', text: 'שעה וחצי' });
  assert.equal(pk.meta.step, 'time');
  await bot.handleInbound({ from: C, name: 'דנה', text: '17:00' });
  await bot.handleInbound({ from: C, name: 'דנה', text: 'ירושלים' });
  const out = await bot.handleInbound({ from: C, name: 'דנה', text: 'דנה כהן' });
  assert.match(out.find((m) => m.to === ADMIN).body, /צילומי הריון/);
  const [b] = store.listBookings();
  assert.equal(b.service, 'pregnancy');
  assert.equal(b.packageId, 'preg_extended');
  const yes = await bot.handleInbound({ from: ADMIN, buttonId: `avail_yes:${b.id}` });
  assert.match(yes.find((m) => m.to === C).body, /חצי שעה נוספת/);
  store.updateBooking(b.id, { status: 'confirmed' });
  setTime('2027-04-19', '18:30');
  const [r] = bot.runScheduler().filter((m) => m.to === C);
  assert.equal(r.template.name, 'preg_reminder');
  assert.match(r.body, /ב־17:00/);
  setTime('2028-04-20', '12:00');
  assert.equal(bot.runScheduler().filter((m) => m.template?.name === 'anniversary').length, 0);
});

test('כשלא ידוע איזה צילום, ההזמנה שואלת קודם', async () => {
  const { bot } = setup();
  const [q] = await bot.handleInbound({ from: C, name: 'דנה', text: 'רוצים להזמין ל-20/4' });
  assert.equal(q.meta.step, 'service');
  const [n] = await bot.handleInbound({ from: C, name: 'דנה', buttonId: 'svc:brit' });
  assert.equal(n.meta.step, 'package');
  assert.deepEqual(n.buttons.map((x) => x.id), ['pkg:basic', 'pkg:extended', 'pkg_diff']);
});
