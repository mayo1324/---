// WhatsApp messaging layer.
// Internal message shapes:
//   {type:'text', text}
//   {type:'buttons', text, buttons:[{id, title}]}          (max 3)
//   {type:'list', text, button, rows:[{id, title, description?}]} (max 10)
// Proactive messages may carry `template: {name, params, buttons:[payload,...]}`
// which is used instead when the 24h customer-service window is closed.

import { EventEmitter } from 'node:events';
import crypto from 'node:crypto';
import { config } from '../config.js';
import { run, get, all } from '../db.js';
import { clock } from '../time.js';

export const bus = new EventEmitter(); // simulator listens here
bus.setMaxListeners(100);

const WINDOW_MS = 24 * 60 * 60 * 1000;

let sendErrorHook = null;
/** Registered by alerts.js (kept as a hook to avoid an import cycle). */
export function setSendErrorHook(fn) { sendErrorHook = fn; }

const clip = (s, n) => {
  s = String(s ?? '');
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
};

/** Normalize to WhatsApp limits so the simulator shows exactly what users get. */
export function normalizeMessage(msg) {
  if (msg.type === 'buttons') {
    const buttons = msg.buttons.slice(0, 3).map((b) => ({ id: clip(b.id, 256), title: clip(b.title, 20) }));
    return { ...msg, text: clip(msg.text, 1024), buttons };
  }
  if (msg.type === 'list') {
    const rows = msg.rows.slice(0, 10).map((r) => ({
      id: clip(r.id, 200), title: clip(r.title, 24), description: r.description ? clip(r.description, 72) : undefined,
    }));
    return { ...msg, text: clip(msg.text, 4096), button: clip(msg.button || 'בחירה', 20), rows };
  }
  return { ...msg, type: 'text', text: clip(msg.text, 4096) };
}

export function logMessage(channel, phone, direction, payload) {
  const r = run('INSERT INTO messages (channel, phone, direction, payload, created_at) VALUES (?, ?, ?, ?, ?)',
    channel, phone, direction, JSON.stringify(payload), clock.now());
  const row = { id: Number(r.lastInsertRowid), channel, phone, direction, payload, created_at: clock.now() };
  bus.emit('message', row);
  return row;
}

export function history(channel, phone, limit = 200) {
  return all('SELECT * FROM messages WHERE channel = ? AND phone = ? ORDER BY id DESC LIMIT ?', channel, phone, limit)
    .reverse().map((m) => ({ ...m, payload: JSON.parse(m.payload) }));
}

export function windowOpen(channel, phone) {
  const c = get('SELECT last_inbound_at FROM conversations WHERE channel = ? AND phone = ?', channel, phone);
  return Boolean(c?.last_inbound_at && clock.now() - c.last_inbound_at < WINDOW_MS);
}

function toCloudPayload(to, msg) {
  const base = { messaging_product: 'whatsapp', recipient_type: 'individual', to };
  if (msg.type === 'buttons') {
    return { ...base, type: 'interactive', interactive: {
      type: 'button', body: { text: msg.text },
      action: { buttons: msg.buttons.map((b) => ({ type: 'reply', reply: { id: b.id, title: b.title } })) },
    } };
  }
  if (msg.type === 'list') {
    return { ...base, type: 'interactive', interactive: {
      type: 'list', body: { text: msg.text },
      action: { button: msg.button, sections: [{ title: clip(msg.sectionTitle || 'אפשרויות', 24), rows: msg.rows }] },
    } };
  }
  return { ...base, type: 'text', text: { body: msg.text, preview_url: true } };
}

function templatePayload(to, t) {
  const components = [];
  if (t.params?.length) components.push({ type: 'body', parameters: t.params.map((p) => ({ type: 'text', text: String(p) })) });
  (t.buttons || []).forEach((payload, index) => components.push({
    type: 'button', sub_type: 'quick_reply', index: String(index), parameters: [{ type: 'payload', payload }],
  }));
  return {
    messaging_product: 'whatsapp', to, type: 'template',
    template: { name: t.name, language: { code: config.whatsapp.templates.language }, components },
  };
}

async function postCloud(numberId, body) {
  const url = `https://graph.facebook.com/${config.whatsapp.apiVersion}/${numberId}/messages`;
  const biz = get("SELECT wa_token FROM businesses WHERE wa_mode = 'own' AND wa_number_id = ?", numberId);
  const token = biz?.wa_token || config.whatsapp.token;
  const res = await fetch(url, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`whatsapp send ${res.status}: ${j.error?.message || JSON.stringify(j)}`);
  return j;
}

/**
 * Send a message on a channel (phone_number_id, or 'system') to a user.
 * Returns the logged row. Never throws: failures are logged.
 */
export async function send(channel, to, rawMsg) {
  const msg = normalizeMessage(rawMsg);
  const useTemplate = msg.template && !windowOpen(channel, to);
  const logged = logMessage(channel, to, 'out', useTemplate ? { ...msg, viaTemplate: msg.template.name } : msg);
  if (config.whatsapp.mode !== 'cloud') return logged;
  const numberId = channel === 'system' ? config.whatsapp.systemNumberId : channel;
  try {
    const body = useTemplate ? templatePayload(to, msg.template) : toCloudPayload(to, msg);
    await postCloud(numberId, body);
  } catch (e) {
    console.error('[whatsapp] send failed', channel, to, e.message);
    sendErrorHook?.(channel, to, e);
    // fall back to a plain text if interactive was rejected inside the window
    if (!useTemplate && msg.type !== 'text') {
      try {
        const text = `${msg.text}\n\n${(msg.buttons || msg.rows || []).map((b, i) => `${i + 1}. ${b.title}`).join('\n')}`;
        await postCloud(numberId, toCloudPayload(to, { type: 'text', text }));
      } catch (e2) { console.error('[whatsapp] fallback failed', e2.message); }
    }
  }
  return logged;
}

/** Verify X-Hub-Signature-256 from Meta. */
export function verifySignature(rawBody, header) {
  if (!config.whatsapp.appSecret) return true;
  if (!header) return false;
  const expected = `sha256=${crypto.createHmac('sha256', config.whatsapp.appSecret).update(rawBody).digest('hex')}`;
  const a = Buffer.from(expected);
  const b = Buffer.from(String(header));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/** Extract incoming messages from a Cloud API webhook body. */
export function parseWebhook(body) {
  const out = [];
  for (const entry of body?.entry || []) {
    for (const change of entry.changes || []) {
      const v = change.value || {};
      const numberId = v.metadata?.phone_number_id;
      const names = Object.fromEntries((v.contacts || []).map((c) => [c.wa_id, c.profile?.name]));
      for (const m of v.messages || []) {
        const inbound = { wamid: m.id, channel: numberId, from: m.from, name: names[m.from] || null, type: m.type, text: '', replyId: null };
        if (m.type === 'text') inbound.text = m.text?.body || '';
        else if (m.type === 'interactive') {
          const r = m.interactive?.button_reply || m.interactive?.list_reply;
          inbound.replyId = r?.id || null;
          inbound.text = r?.title || '';
        } else if (m.type === 'button') {
          inbound.replyId = m.button?.payload || null;
          inbound.text = m.button?.text || '';
        } else inbound.text = '';
        out.push(inbound);
      }
      // messages the owner sent from the Business app (coexistence echoes) are ignored
    }
  }
  return out;
}

export function alreadyProcessed(wamid) {
  if (!wamid) return false;
  try {
    run('INSERT INTO processed_webhooks (wamid, created_at) VALUES (?, ?)', wamid, clock.now());
    return false;
  } catch {
    return true;
  }
}
