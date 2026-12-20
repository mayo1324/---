import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { toApiPayload, parseWebhook, verifySignature, createWhatsAppClient } from '../../src/server/whatsapp.js';
import { createMorningClient } from '../../src/server/morning.js';
import { createSqliteStore } from '../../src/server/sqlite-store.js';
import { createApp } from '../../src/server/app.js';
import { defaultBusiness } from '../../src/core/business.js';

test('toApiPayload: כפתורים ותבנית', () => {
  const p = toApiPayload({ to: '1', kind: 'buttons', body: 'שלום', buttons: [{ id: 'a', title: 'א' }] });
  assert.equal(p.interactive.action.buttons[0].reply.id, 'a');
  const t = toApiPayload({ to: '1', kind: 'template', template: { name: 'shoot_reminder', params: ['דנה', 'ב־10:00', 'אולם'], urlSuffix: 'q=x' } });
  assert.equal(t.template.name, 'shoot_reminder');
  const url = t.template.components.find((c) => c.sub_type === 'url');
  assert.equal(url.parameters[0].text, 'q=x');
});

test('parseWebhook: טקסט, כפתור, כפתור תבנית, תמונה', () => {
  const body = { entry: [{ changes: [{ value: {
    contacts: [{ wa_id: '972', profile: { name: 'דנה' } }],
    messages: [
      { id: '1', from: '972', timestamp: '1', type: 'text', text: { body: 'היי' } },
      { id: '2', from: '972', timestamp: '1', type: 'interactive', interactive: { button_reply: { id: 'packages' } } },
      { id: '3', from: '972', timestamp: '1', type: 'button', button: { payload: 'human' } },
      { id: '4', from: '972', timestamp: '1', type: 'image', image: {} },
    ],
  } }] }] };
  const msgs = parseWebhook(body);
  assert.equal(msgs[0].text, 'היי');
  assert.equal(msgs[0].name, 'דנה');
  assert.equal(msgs[1].buttonId, 'packages');
  assert.equal(msgs[2].buttonId, 'human');
  assert.equal(msgs[3].text, '');
});

test('verifySignature', () => {
  const raw = Buffer.from('{"a":1}');
  const sig = `sha256=${crypto.createHmac('sha256', 's3cret').update(raw).digest('hex')}`;
  assert.ok(verifySignature(raw, sig, 's3cret'));
  assert.ok(!verifySignature(raw, sig, 'other'));
  assert.ok(!verifySignature(raw, undefined, 's3cret'));
});

test('וואטסאפ: מחוץ לחלון 24 שעות עוברים לתבנית', async () => {
  const calls = [];
  const fetchImpl = async (url, opts) => {
    const body = JSON.parse(opts.body);
    calls.push(body);
    if (body.type === 'text') return { ok: false, status: 400, json: async () => ({ error: { code: 131047, message: 'outside window' } }) };
    return { ok: true, status: 200, json: async () => ({ messages: [{ id: 'm' }] }) };
  };
  const wa = createWhatsAppClient({ token: 't', phoneNumberId: 'p', fetchImpl });
  await wa.send({ to: '1', kind: 'text', body: 'היי', fallbackTemplate: { name: 'admin_alert', params: ['בקשה חדשה'] } });
  assert.equal(calls[1].type, 'template');
  assert.equal(calls[1].template.name, 'admin_alert');
});

test('מורנינג: טוקן ואז מסמך', async () => {
  const paths = [];
  const fetchImpl = async (url, opts) => {
    paths.push(new URL(url).pathname);
    const body = url.endsWith('/account/token') ? { token: 'tok', expires: Date.now() / 1000 + 3600 } : { id: 'd1', number: 55, url: { he: 'https://r' } };
    return { ok: true, status: 200, text: async () => JSON.stringify(body) };
  };
  assert.equal(createMorningClient({}), null);
  const m = createMorningClient({ apiId: 'a', apiSecret: 'b', sandbox: true, fetchImpl });
  const r = await m.createDepositReceipt({ booking: { fullName: 'דנה', phone: '972', date: '2027-01-01' }, business: defaultBusiness });
  assert.deepEqual(r, { id: 'd1', number: 55, url: 'https://r' });
  await m.createDepositReceipt({ booking: { fullName: 'דנה', phone: '972', date: '2027-01-01' }, business: defaultBusiness });
  assert.equal(paths.filter((p) => p.endsWith('/account/token')).length, 1, 'הטוקן נשמר');
});

test('מאגר SQLite', () => {
  const s = createSqliteStore(':memory:');
  s.saveConversation({ phone: '1', state: 'idle', draft: {} });
  assert.equal(s.getConversation('1').state, 'idle');
  const id = s.createBooking({ phone: '1', status: 'pending_availability', date: '2027-01-01' });
  s.updateBooking(id, { status: 'confirmed' });
  assert.equal(s.getBooking(id).status, 'confirmed');
  assert.equal(s.getBooking(id).id, id);
  assert.equal(s.listBookings().length, 1);
  s.setMeta('k', 5);
  assert.equal(s.getMeta('k'), 5);
  s.logEvent('x', { a: 1 }, 10);
  assert.equal(s.listEvents(0).length, 1);
  s.close();
});

test('שרת: אימות webhook, חתימה, ותשובה להודעה', async () => {
  const sent = [];
  const config = {
    business: defaultBusiness, adminPhones: ['972500000001'], demoPage: false,
    whatsapp: { verifyToken: 'vt', appSecret: 'sec' },
  };
  const store = createSqliteStore(':memory:');
  const app = createApp({ config, store, sender: { send: async (m) => sent.push(m), markRead: () => {} }, log: () => {} });
  await new Promise((r) => app.server.listen(0, r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  try {
    let res = await fetch(`${base}/webhook?hub.mode=subscribe&hub.verify_token=vt&hub.challenge=abc`);
    assert.equal(await res.text(), 'abc');
    res = await fetch(`${base}/webhook?hub.mode=subscribe&hub.verify_token=no&hub.challenge=abc`);
    assert.equal(res.status, 403);

    const body = JSON.stringify({ entry: [{ changes: [{ value: { messages: [{ id: 'w1', from: '972521111111', timestamp: '1', type: 'text', text: { body: 'כמה עולה?' } }] } }] }] });
    res = await fetch(`${base}/webhook`, { method: 'POST', body, headers: { 'x-hub-signature-256': 'sha256=00' } });
    assert.equal(res.status, 401);
    const sig = `sha256=${crypto.createHmac('sha256', 'sec').update(body).digest('hex')}`;
    for (let k = 0; k < 2; k += 1) {
      res = await fetch(`${base}/webhook`, { method: 'POST', body, headers: { 'x-hub-signature-256': sig } });
      assert.equal(res.status, 200);
    }
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(sent.length, 1, 'הודעה כפולה מטופלת פעם אחת');
    assert.equal(sent[0].meta.nodeId, 'packages');
  } finally {
    app.server.close();
    store.close();
  }
});
