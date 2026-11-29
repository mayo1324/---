// Demo business: try as a customer, see the follow-up, start your own trial.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:';
process.env.WHATSAPP_MODE = 'sim';
process.env.AI_DISABLED = '1';
process.env.ADMIN_PHONE = '0509999999';

const { openDb, all, get } = await import('../src/db.js');
const { handleInbound } = await import('../src/bot/router.js');
const { ensureDemoBusiness, DEMO_CODE } = await import('../src/demo.js');
const { clock, localNow, toUtcMs, addDays } = await import('../src/time.js');
const { Business } = await import('../src/models.js');
const { tick } = await import('../src/scheduler.js');

const P = '972507777777';
const last = () => JSON.parse(get("SELECT payload FROM messages WHERE phone = ? AND direction = 'out' ORDER BY id DESC LIMIT 1", P).payload);
const lastN = (n) => all("SELECT payload FROM messages WHERE phone = ? AND direction = 'out' ORDER BY id DESC LIMIT ?", P, n).map((r) => JSON.parse(r.payload)).reverse();
const admin = () => all("SELECT payload FROM messages WHERE phone = '972509999999' AND direction = 'out'").map((r) => JSON.parse(r.payload).text);

before(() => {
  openDb(':memory:');
  clock.setOffset(toUtcMs(localNow().date, 10 * 60) - Date.now());
  ensureDemoBusiness();
  ensureDemoBusiness(); // idempotent
});

test('demo: 17:00 is busy, booking works, follow-up offers own trial', async () => {
  assert.equal(all('SELECT * FROM businesses WHERE is_demo = 1').length, 1);
  await handleInbound({ channel: 'system', from: P, name: 'אבי', text: `היי, אני רוצה לקבוע תור במספרת הדגמה #${DEMO_CODE}` });
  assert.match(last().text, /מספרת הדגמה/);
  await handleInbound({ channel: 'system', from: P, text: 'תספורת מחר ב17:00' });
  const alt = last();
  assert.match(alt.text, /17:00 תפוס/);
  await handleInbound({ channel: 'system', from: P, replyId: alt.rows[0].id });
  const [confirmMsg, follow] = lastN(2);
  assert.match(confirmMsg.text, /נקבע/);
  assert.match(follow.text, /בעל העסק קיבל/);
  await handleInbound({ channel: 'system', from: P, replyId: follow.buttons[0].id });
  const [rem, explain] = lastN(2);
  assert.match(rem.text, /מגיע/);
  await handleInbound({ channel: 'system', from: P, replyId: explain.buttons[0].id });
  const [summary, sum] = lastN(2);
  assert.match(summary.text, /🌙/);
  assert.match(summary.text, /עוד לא אישרו/);
  assert.match(summary.text, /אבי/); // the tester's own booking (not confirmed yet)
  assert.match(sum.text, /סיכום/);
  await handleInbound({ channel: 'system', from: P, replyId: sum.buttons[0].id });
  const dash = last();
  assert.match(dash.text, /\/d\//);
  await handleInbound({ channel: 'system', from: P, replyId: dash.buttons[0].id });
  assert.match(last().text, /חודשיים חינם/);
  assert.match(last().text, /₪99 לחודש/);
  // no alerts went to the fake demo owner
  assert.equal(all("SELECT * FROM messages WHERE phone = '000000000000'").length, 0);

  // start own business from the demo
  await handleInbound({ channel: 'system', from: P, replyId: 'r:owner' });
  assert.match(last().text, /שם העסק/);
  const biz = Business.byOwner(P);
  assert.ok(biz && !biz.is_demo);
});

test('finishing setup starts a 60-day trial and tells the admin; notice a week before the end', async () => {
  const say = (text) => handleInbound({ channel: 'system', from: P, text });
  const press = (replyId) => handleInbound({ channel: 'system', from: P, replyId });
  await say('הספרייה של אבי');
  await press('o:type:barber');
  await press('o:addr_skip');
  await press('o:phone_same');
  await press('o:days:0-4');
  await say('9 עד 18');
  await say('תספורת 50');
  await press('o:svc_ok');
  await press('o:dur_ok');
  await press('o:prices:yes');
  await press('o:wa:keep');
  await press('o:site:none');
  await press('o:test_ok');
  const biz = Business.byOwner(P);
  assert.equal(biz.active, 1);
  assert.ok(Math.abs(biz.trial_ends_at - clock.now() - 60 * 86400000) < 60000);
  assert.ok(lastN(4).some((m) => /חודשיים ניסיון בחינם/.test(m.text)));
  assert.ok(admin().some((t) => /עסק חדש נרשם: "הספרייה של אבי"/.test(t)));

  clock.setOffset(biz.trial_ends_at - 6 * 86400000 - Date.now());
  await tick();
  assert.ok(lastN(3).some((m) => /תקופת הניסיון שלך מסתיימת/.test(m.text)));
  assert.ok(admin().some((t) => /הניסיון של "הספרייה של אבי" נגמר/.test(t)));
  await tick(); // only once
  assert.equal(admin().filter((t) => /הניסיון של/.test(t)).length, 1);
  assert.equal(addDays('2026-01-01', 1), '2026-01-02');
});
