// Routes every incoming WhatsApp message to the right conversation:
// business number → customer flow; system number → owner flow or a
// customer of a business that works from the shared system number.

import { config } from '../config.js';
import { Business, Customers, normalize } from '../models.js';
import { get } from '../db.js';
import { logMessage, send } from '../channels/whatsapp.js';
import { loadConv, saveConv, touchInbound } from '../conversation.js';
import { handleCustomer } from './customer.js';
import { handleOwner } from './owner.js';
import { clock } from '../time.js';
import { reportError } from '../alerts.js';

const locks = new Map();

/** Serialize messages from the same chat so state updates never interleave. */
function withLock(key, fn) {
  const prev = locks.get(key) || Promise.resolve();
  const next = prev.then(fn, fn).finally(() => {
    if (locks.get(key) === next) locks.delete(key);
  });
  locks.set(key, next);
  return next;
}

export function handleInbound(msg) {
  const channel = !msg.channel || msg.channel === config.whatsapp.systemNumberId ? 'system' : msg.channel;
  const inbound = { ...msg, channel };
  return withLock(`${channel}:${msg.from}`, () => route(inbound).catch((e) => {
    let biz = null;
    try { biz = channel === 'system' ? Business.byOwner(msg.from) : Business.byNumberId(channel); } catch { /* context is best-effort */ }
    reportError('router', e, `${biz?.name ? `${biz.name} · ` : ''}${msg.from}: "${(msg.text || msg.replyId || '').slice(0, 60)}"`);
    return send(channel, msg.from, { type: 'text', text: 'אוי, משהו השתבש אצלי 🙈 נסו שוב בעוד רגע.' });
  }));
}

async function route(msg) {
  const { channel, from } = msg;
  touchInbound(channel, from);
  logMessage(channel, from, 'in', { type: msg.replyId ? 'reply' : 'text', text: msg.text, replyId: msg.replyId });
  const conv = loadConv(channel, from);
  const ctx = { channel, phone: from, name: msg.name, text: msg.text, replyId: msg.replyId, conv };

  // ---- a business's own number: everyone here is a customer ----
  if (channel !== 'system') {
    const biz = Business.byNumberId(channel);
    if (!biz || !biz.active) return null;
    return handleCustomer({ ...ctx, biz });
  }

  // ---- system number ----
  const id = msg.replyId || '';
  const owned = Business.byOwner(from);

  if (id.startsWith('o:')) return handleOwner({ ...ctx, biz: owned });
  if (id === 'r:owner') return handleOwner({ ...ctx, biz: owned });
  if (id.startsWith('r:biz:')) {
    const biz = Business.byId(Number(id.slice(6)));
    if (biz?.active) return handleCustomer({ ...ctx, biz, replyId: null, text: conv.data?.pendingText || '' });
  }
  if (id === 'r:customer') {
    conv.state = 'pick_business'; conv.role = 'unknown'; saveConv(conv);
    return send('system', from, { type: 'text', text: 'לאיזה עסק תרצה לקבוע תור? כתוב את השם שלו.' });
  }

  // prefilled message from a booking link / website button: "... #code"
  const codeMatch = (msg.text || '').match(/#([a-z0-9]{6})\b/i);
  const byCode = codeMatch ? Business.byCode(codeMatch[1]) : null;
  if (byCode?.active) return handleCustomer({ ...ctx, biz: byCode, text: msg.text.replace(codeMatch[0], '').trim() });

  if (id.startsWith('c:')) {
    // Buttons from reminders/offers carry a record id: take the business from it,
    // so a customer of several businesses on the shared number is never mixed up.
    const [, kind, ref] = id.split(':');
    let bizId = conv.business_id;
    if (['confirm', 'change', 'cancel', 'cancelyes'].includes(kind)) bizId = get('SELECT business_id FROM appointments WHERE id = ?', Number(ref))?.business_id ?? bizId;
    if (kind === 'offer') bizId = get('SELECT business_id FROM slot_offers WHERE id = ?', Number(ref))?.business_id ?? bizId;
    const biz = bizId ? Business.byId(bizId) : null;
    if (biz?.active) return handleCustomer({ ...ctx, biz });
  }

  if (owned) {
    // Owner testing as a customer keeps the customer flow for a while.
    const recentCustomer = conv.role === 'customer' && conv.business_id && clock.now() - conv.updated_at < 30 * 60 * 1000;
    if (recentCustomer && !/^(תפריט|ניהול|עזרה)$/.test((msg.text || '').trim())) {
      const biz = Business.byId(conv.business_id);
      if (biz?.active) return handleCustomer({ ...ctx, biz });
    }
    return handleOwner({ ...ctx, biz: owned });
  }

  // a customer of a business on the shared number
  if (conv.business_id && conv.role === 'customer') {
    const biz = Business.byId(conv.business_id);
    if (biz?.active && biz.wa_mode === 'shared') return handleCustomer({ ...ctx, biz });
  }

  if (conv.state === 'pick_business') {
    const biz = findSharedByName(msg.text);
    if (biz) {
      conv.state = null; saveConv(conv);
      return handleCustomer({ ...ctx, biz, text: '' });
    }
    return send('system', from, { type: 'text', text: 'לא מצאתי עסק בשם הזה 🤔 נסה לכתוב שוב, או לחץ על הקישור שהעסק שלח לך.' });
  }

  const known = Customers.businessesOf(from);
  if (known.length === 1) return handleCustomer({ ...ctx, biz: known[0] });
  if (known.length > 1) {
    const byName = findSharedByName(msg.text, known);
    if (byName) return handleCustomer({ ...ctx, biz: byName });
    conv.data = { ...(conv.data || {}), pendingText: msg.text || '' };
    saveConv(conv);
    return send('system', from, {
      type: 'list', text: 'לאיזה עסק?', button: 'בחירת עסק',
      rows: known.slice(0, 10).map((b) => ({ id: `r:biz:${b.id}`, title: b.name })),
    });
  }

  const byName = findSharedByName(msg.text);
  if (byName) return handleCustomer({ ...ctx, biz: byName });

  if (/(בעל עסק|בעלת עסק|להצטרף|הרשמה|להירשם)/.test(msg.text || '')) return handleOwner({ ...ctx, biz: null });

  return send('system', from, {
    type: 'buttons',
    text: 'היי! 👋 זה המספר של מערכת קביעת התורים.\nמה מתאים לך?',
    buttons: [{ id: 'r:customer', title: 'לקבוע תור בעסק' }, { id: 'r:owner', title: 'אני בעל עסק' }],
  });
}

function findSharedByName(text, list = Business.sharedActive()) {
  const t = normalize(text);
  if (!t) return null;
  return list.find((b) => b.name && t.includes(normalize(b.name)))
    || list.find((b) => b.name && normalize(b.name).includes(t) && t.length >= 3)
    || null;
}
