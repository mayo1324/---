// End-to-end conversation tests through the router (simulator mode, no AI).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:';
process.env.WHATSAPP_MODE = 'sim';
process.env.AI_DISABLED = '1';
delete process.env.ANTHROPIC_API_KEY;

const { openDb, all, get } = await import('../src/db.js');
const { handleInbound } = await import('../src/bot/router.js');
const { clock, localNow, toUtcMs, addDays, weekdayOf } = await import('../src/time.js');
const { tick } = await import('../src/scheduler.js');
const { Business } = await import('../src/models.js');

const OWNER = '972501111111';
const CUST = '972502222222';
const CUST2 = '972503333333';

function lastOut(channel, phone) {
  const r = get("SELECT payload FROM messages WHERE channel = ? AND phone = ? AND direction = 'out' ORDER BY id DESC LIMIT 1", channel, phone);
  return r ? JSON.parse(r.payload) : null;
}
function outs(channel, phone, n = 5) {
  return all("SELECT payload FROM messages WHERE channel = ? AND phone = ? AND direction = 'out' ORDER BY id DESC LIMIT ?", channel, phone, n)
    .map((r) => JSON.parse(r.payload)).reverse();
}
const say = (phone, text, channel = 'system', name = null) => handleInbound({ channel, from: phone, text, name });
const press = (phone, replyId, channel = 'system') => handleInbound({ channel, from: phone, replyId, text: '' });

before(() => {
  openDb(':memory:');
  // Freeze "now" to a Sunday 10:00 Israel time for predictable results.
  let d = localNow().date;
  while (weekdayOf(d) !== 0) d = addDays(d, 1);
  clock.setOffset(toUtcMs(d, 10 * 60) - Date.now());
});

test('owner onboarding end to end', async () => {
  await say(OWNER, 'היי');
  // new phone on the system number → role question
  assert.equal(lastOut('system', OWNER).type, 'buttons');
  await press(OWNER, 'r:owner');
  assert.match(lastOut('system', OWNER).text, /שם העסק/);
  await say(OWNER, 'מספרת יוסי');
  await press(OWNER, 'o:type:barber');
  await say(OWNER, 'הרצל 10, תל אביב');
  await press(OWNER, 'o:phone_same');
  await press(OWNER, 'o:days:0-5');
  await say(OWNER, '9 עד 19');
  assert.match(lastOut('system', OWNER).text, /שישי/);
  await press(OWNER, 'o:fri:diff');
  await say(OWNER, '8 עד 14');
  await say(OWNER, 'תספורת 60, זקן 30, תספורת וזקן 80');
  const svcMsg = lastOut('system', OWNER);
  assert.match(svcMsg.text, /תספורת – 60/);
  assert.match(svcMsg.text, /תספורת וזקן – 80/);
  await press(OWNER, 'o:svc_ok');
  assert.match(lastOut('system', OWNER).text, /זקן – רבע שעה/);
  assert.match(lastOut('system', OWNER).text, /תספורת וזקן – 45 דק׳/);
  await press(OWNER, 'o:dur_ok');
  await press(OWNER, 'o:prices:yes');
  // demo is sent and whatsapp question follows
  assert.match(lastOut('system', OWNER).text, /וואטסאפ ביזנס/);
  await press(OWNER, 'o:wa:keep');
  // calendar skipped (no google config) → website
  await press(OWNER, 'o:site:none');
  assert.match(lastOut('system', OWNER).text, /בוא נבדוק/);
  await press(OWNER, 'o:test_ok');
  const biz = Business.byOwner(OWNER);
  assert.equal(biz.active, 1);
  assert.equal(biz.onboarding_step, null);
  assert.equal(biz.wa_mode, 'shared');
});

test('customer books with free text on the shared number', async () => {
  const biz = Business.byOwner(OWNER);
  await say(CUST, `היי, אני רוצה לקבוע תור במספרת יוסי #${biz.code}`, 'system', 'דני');
  let m = lastOut('system', CUST);
  assert.equal(m.type, 'buttons'); // 3 services → buttons
  assert.match(m.text, /מספרת יוסי/); // signed with business name
  await say(CUST, 'תספורת ביום שלישי ב-5');
  m = lastOut('system', CUST);
  assert.match(m.text, /17:00 פנוי/);
  await press(CUST, m.buttons[0].id);
  m = lastOut('system', CUST);
  assert.match(m.text, /נקבע/);
  assert.match(m.text, /60 ₪/);
  assert.match(m.text, /הרצל 10/);
  // owner got a new-appointment alert
  assert.match(lastOut('system', OWNER).text, /תור חדש: דני/);
});

test('taken time → alternatives; then waitlist and cancellation fill', async () => {
  const biz = Business.byOwner(OWNER);
  await say(CUST2, `#${biz.code} יש משהו בשלישי ב17:00 לתספורת?`, 'system', 'רונית');
  let m = lastOut('system', CUST2);
  assert.equal(m.type, 'list');
  assert.match(m.text, /17:00 תפוס/);
  const waitRow = m.rows.find((r) => r.id.startsWith('c:wait:'));
  assert.ok(waitRow);
  await press(CUST2, waitRow.id);
  assert.match(lastOut('system', CUST2).text, /רשימת ההמתנה/);

  // Dani cancels → Ronit gets the offer and takes it
  await say(CUST, 'אני רוצה לבטל את התור');
  m = lastOut('system', CUST);
  assert.match(m.text, /לבטל את התור/);
  await press(CUST, m.buttons[0].id);
  m = lastOut('system', CUST2);
  assert.match(m.text, /התפנה תור/);
  await press(CUST2, m.buttons[0].id);
  assert.match(lastOut('system', CUST2).text, /התור שלך/);
  const ownerMsgs = outs('system', OWNER, 3).map((x) => x.text).join('\n');
  assert.match(ownerMsgs, /התור כבר התמלא/);
});

test('reminder the day before, confirm, evening summary', async () => {
  const biz = Business.byOwner(OWNER);
  // move the clock to Monday 18:05 (the day before Tuesday)
  const now = localNow();
  let monday = now.date;
  while (weekdayOf(monday) !== 1) monday = addDays(monday, 1);
  clock.setOffset(toUtcMs(monday, 18 * 60 + 5) - Date.now());
  await tick();
  const m = lastOut('system', CUST2);
  assert.match(m.text, /מחר ב־17:00/);
  await press(CUST2, m.buttons[0].id);
  assert.match(lastOut('system', CUST2).text, /נתראה/);
  clock.setOffset(toUtcMs(monday, 21 * 60 + 35) - Date.now());
  await tick();
  const summary = outs('system', OWNER, 1)[0];
  assert.match(summary.text, /🌙 מחר/);
  assert.match(summary.text, /כולם אישרו/);
  await press(OWNER, summary.buttons[0].id); // "לכל התורים"
  assert.match(lastOut('system', OWNER).text, /17:00  רונית/);
  assert.equal(biz.active, 1);
});

test('owner changes settings in plain words', async () => {
  await say(OWNER, 'תעלה את המחיר של תספורת ל־70');
  let m = lastOut('system', OWNER);
  assert.match(m.text, /70/);
  await press(OWNER, 'o:apply');
  const price = get("SELECT price FROM services WHERE name = 'תספורת' AND active = 1").price;
  assert.equal(price, 70);
  await say(OWNER, 'מה יש לי מחר?');
  m = lastOut('system', OWNER);
  assert.match(m.text, /רונית/);
  await say(OWNER, 'ביום שישי הקרוב אני סגור');
  m = lastOut('system', OWNER);
  assert.match(m.text, /לסגור/);
  await press(OWNER, 'o:apply');
  assert.ok(get('SELECT * FROM closures'));
});
