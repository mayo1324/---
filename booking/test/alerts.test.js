// Admin gets a WhatsApp alert when handling a message fails (rate-limited).
import { test, before } from 'node:test';
import assert from 'node:assert/strict';

process.env.DB_PATH = ':memory:';
process.env.WHATSAPP_MODE = 'sim';
process.env.AI_DISABLED = '1';
process.env.ADMIN_PHONE = '050-9999999';

const { openDb, all } = await import('../src/db.js');
const { handleInbound } = await import('../src/bot/router.js');
const { Business } = await import('../src/models.js');
const { reportError } = await import('../src/alerts.js');

const ADMIN = '972509999999';
const adminMsgs = () => all("SELECT payload FROM messages WHERE phone = ? AND direction = 'out'", ADMIN).map((r) => JSON.parse(r.payload).text);

before(() => openDb(':memory:'));

test('router failure alerts the admin and apologizes to the user', async () => {
  const original = Business.byOwner;
  Business.byOwner = () => { throw new Error('boom in owner lookup'); };
  try {
    await handleInbound({ channel: 'system', from: '972501234567', text: 'היי' });
  } finally {
    Business.byOwner = original;
  }
  const alerts = adminMsgs();
  assert.equal(alerts.length, 1);
  assert.match(alerts[0], /טיפול בהודעה נכשל/);
  assert.match(alerts[0], /boom in owner lookup/);
  assert.match(alerts[0], /972501234567/);
  const toUser = all("SELECT payload FROM messages WHERE phone = '972501234567' AND direction = 'out'").map((r) => JSON.parse(r.payload).text);
  assert.match(toUser.at(-1), /משהו השתבש/);
});

test('same error is not repeated within 30 minutes', () => {
  reportError('scheduler', new Error('db locked'), 'עסק א');
  reportError('scheduler', new Error('db locked'), 'עסק א');
  reportError('scheduler', new Error('other failure'), 'עסק ב');
  const scheduler = adminMsgs().filter((t) => /משימה מתוזמנת/.test(t));
  assert.equal(scheduler.length, 2);
});
