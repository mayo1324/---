// Own-number business, reschedule from reminder, owner closure, dashboard API.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:';
process.env.WHATSAPP_MODE = 'sim';
process.env.AI_DISABLED = '1';

const { openDb, get, all } = await import('../src/db.js');
const { handleInbound } = await import('../src/bot/router.js');
const { clock, localNow, toUtcMs, addDays, weekdayOf } = await import('../src/time.js');
const { tick } = await import('../src/scheduler.js');
const { Business } = await import('../src/models.js');
const { createApp } = await import('../src/server.js');

const OWNER = '972521000000';
const C1 = '972521000001';
let server; let base; let biz; let monday;

const last = (ch, phone) => JSON.parse(get("SELECT payload FROM messages WHERE channel = ? AND phone = ? AND direction = 'out' ORDER BY id DESC LIMIT 1", ch, phone)?.payload || 'null');
const say = (phone, text, channel = 'system', name) => handleInbound({ channel, from: phone, text, name });
const press = (phone, replyId, channel = 'system') => handleInbound({ channel, from: phone, replyId });

before(async () => {
  openDb(':memory:');
  let d = localNow().date;
  while (weekdayOf(d) !== 0) d = addDays(d, 1);
  monday = addDays(d, 1);
  clock.setOffset(toUtcMs(d, 9 * 60) - Date.now());
  server = createApp().listen(0);
  base = `http://localhost:${server.address().port}`;
  // quick onboarding with own number
  await say(OWNER, 'אני בעל עסק');
  await say(OWNER, 'סטודיו נועה');
  await press(OWNER, 'o:type:nails');
  await press(OWNER, 'o:addr_skip');
  await press(OWNER, 'o:phone_same');
  await press(OWNER, 'o:days:0-4');
  await say(OWNER, '10 עד 18');
  await say(OWNER, 'מניקור 120, לק ג\'ל 150');
  await press(OWNER, 'o:svc_ok');
  await say(OWNER, 'מניקור 45, לק ג\'ל שעה');
  assert.match(last('system', OWNER).text, /לק ג'ל – שעה/);
  await press(OWNER, 'o:dur_ok');
  await press(OWNER, 'o:prices:no');
  await press(OWNER, 'o:wa:business');
  await press(OWNER, 'o:wa:go');
  await press(OWNER, 'o:wa:done');
  await press(OWNER, 'o:site:wix');
  await press(OWNER, 'o:test_skip');
  biz = Business.byOwner(OWNER);
});

after(() => server.close());

test('own number: booking without prices', async () => {
  assert.equal(biz.wa_mode, 'own');
  const ch = biz.wa_number_id;
  await say(C1, 'היי', ch, 'שירה');
  assert.equal(last(ch, C1).type, 'buttons');
  await press(C1, last(ch, C1).buttons.find((b) => b.title === 'מניקור').id, ch);
  assert.equal(last(ch, C1).type, 'list'); // day list
  await press(C1, `c:day:${monday}`, ch);
  const times = last(ch, C1);
  assert.equal(times.type, 'list');
  await press(C1, times.rows[0].id, ch);
  const conf = last(ch, C1).text;
  assert.match(conf, /נקבע/);
  assert.doesNotMatch(conf, /₪/);
  assert.doesNotMatch(conf, /\*סטודיו נועה\*/); // not signed on own number
});

test('reminder → "צריך לשנות" frees slot and offers alternatives', async () => {
  const ch = biz.wa_number_id;
  clock.setOffset(toUtcMs(addDays(monday, -1), 18 * 60 + 1) - Date.now());
  await tick();
  const rem = last(ch, C1);
  assert.match(rem.text, /מגיע/);
  await press(C1, rem.buttons[1].id, ch);
  const alt = last(ch, C1);
  assert.equal(alt.type, 'list');
  assert.match(alt.text, /שחררתי/);
  assert.equal(get("SELECT status FROM appointments WHERE id = 1").status, 'cancelled');
  await press(C1, alt.rows[0].id, ch);
  assert.match(last(ch, C1).text, /נקבע/);
});

test('owner closes a day with appointments → customers notified', async () => {
  const appt = get("SELECT * FROM appointments WHERE status != 'cancelled' ORDER BY id DESC LIMIT 1");
  const dayName = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'][weekdayOf(appt.date)];
  await say(OWNER, `ביום ${dayName} אני סגורה`);
  assert.match(last('system', OWNER).text, /יש 1 תורים/);
  await press(OWNER, 'o:apply');
  assert.match(last(biz.wa_number_id, C1).text, /סגור/);
  assert.equal(get('SELECT status FROM appointments WHERE id = ?', appt.id).status, 'cancelled');
});

test('dashboard API', async () => {
  const t = biz.dashboard_token;
  const o = await (await fetch(`${base}/api/d/${t}/`)).json();
  assert.equal(o.business.name, 'סטודיו נועה');
  assert.equal(o.services.length, 2);
  const w = await (await fetch(`${base}/api/d/${t}/week?start=${monday}`)).json();
  assert.equal(w.days.length, 7);
  const r = await fetch(`${base}/api/d/${t}/appointments`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ service: o.services[0].id, date: addDays(monday, 2), start: 600, name: 'טלפוני', phone: '050-1234567' }),
  });
  assert.equal(r.status, 200);
  const dup = await fetch(`${base}/api/d/${t}/appointments`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ service: o.services[0].id, date: addDays(monday, 2), start: 600, name: 'x', phone: '0501111111' }),
  });
  assert.equal(dup.status, 409);
  assert.equal((await fetch(`${base}/api/d/bad-token/`)).status, 404);
  const js = await (await fetch(`${base}/w/${biz.code}.js`)).text();
  assert.match(js, /\/sim\?as=customer/); // no real WhatsApp in tests → opens the simulator
  const link = await fetch(`${base}/b/${biz.code}`, { redirect: 'manual' });
  assert.equal(link.status, 302);
  assert.ok(all('SELECT * FROM customers').length >= 2);
});
