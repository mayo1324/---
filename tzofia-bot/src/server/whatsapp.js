// WhatsApp Cloud API: הפיכת ההודעות של המנוע לבקשות API, קריאת הודעות נכנסות ואימות חתימה.

import crypto from 'node:crypto';
import { TEMPLATES } from '../core/templates.js';

// שגיאה 131047: עברו יותר מ-24 שעות מההודעה האחרונה של הנמען, ואפשר לשלוח רק תבנית מאושרת.
const REENGAGEMENT_ERROR = 131047;

export function toApiPayload(msg, language = 'he') {
  const base = { messaging_product: 'whatsapp', recipient_type: 'individual', to: msg.to };
  if (msg.kind === 'text') return { ...base, type: 'text', text: { body: msg.body, preview_url: true } };
  if (msg.kind === 'buttons') {
    return {
      ...base,
      type: 'interactive',
      interactive: {
        type: 'button',
        body: { text: msg.body },
        action: { buttons: msg.buttons.map((b) => ({ type: 'reply', reply: { id: b.id, title: b.title } })) },
      },
    };
  }
  if (msg.kind === 'template') return { ...base, type: 'template', template: templateComponent(msg.template, language) };
  throw new Error(`Unknown message kind: ${msg.kind}`);
}

export function templateComponent({ name, params, urlSuffix }, language = 'he') {
  const tpl = TEMPLATES[name];
  const components = [];
  if (params?.length) components.push({ type: 'body', parameters: params.map((text) => ({ type: 'text', text: String(text) })) });
  tpl.buttons.forEach((b, index) => {
    if (b.type === 'url' && b.url.includes('{{1}}')) {
      components.push({ type: 'button', sub_type: 'url', index: String(index), parameters: [{ type: 'text', text: urlSuffix || '' }] });
    } else if (b.type === 'quick_reply') {
      components.push({ type: 'button', sub_type: 'quick_reply', index: String(index), parameters: [{ type: 'payload', payload: b.id }] });
    }
  });
  return { name, language: { code: language }, components };
}

export function createWhatsAppClient({ token, phoneNumberId, graphVersion = 'v23.0', language = 'he', fetchImpl = globalThis.fetch, log = () => {} }) {
  const url = `https://graph.facebook.com/${graphVersion}/${phoneNumberId}/messages`;

  async function post(payload) {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data?.error?.message || `WhatsApp HTTP ${res.status}`);
      err.code = data?.error?.code;
      throw err;
    }
    return data;
  }

  async function send(msg) {
    try {
      return await post(toApiPayload(msg, language));
    } catch (err) {
      if (err.code === REENGAGEMENT_ERROR && msg.fallbackTemplate) {
        log('whatsapp_template_fallback', { to: msg.to, template: msg.fallbackTemplate.name });
        return post({
          messaging_product: 'whatsapp', to: msg.to, type: 'template',
          template: templateComponent(msg.fallbackTemplate, language),
        });
      }
      throw err;
    }
  }

  async function markRead(messageId) {
    try {
      await post({ messaging_product: 'whatsapp', status: 'read', message_id: messageId });
    } catch (err) {
      log('whatsapp_mark_read_error', String(err.message));
    }
  }

  return { send, markRead };
}

// מחלץ הודעות נכנסות מגוף ה-webhook.
export function parseWebhook(body) {
  const out = [];
  for (const entry of body?.entry || []) {
    for (const change of entry.changes || []) {
      const value = change.value || {};
      const names = Object.fromEntries((value.contacts || []).map((c) => [c.wa_id, c.profile?.name || '']));
      for (const m of value.messages || []) {
        const msg = { id: m.id, from: m.from, name: names[m.from] || '', timestamp: Number(m.timestamp) * 1000 };
        if (m.type === 'text') msg.text = m.text?.body || '';
        else if (m.type === 'interactive') msg.buttonId = m.interactive?.button_reply?.id || m.interactive?.list_reply?.id;
        else if (m.type === 'button') msg.buttonId = m.button?.payload || undefined;
        else msg.text = ''; // תמונה, הקלטה, מיקום וכו': הבוט עונה עם כפתורים
        out.push(msg);
      }
    }
  }
  return out;
}

export function verifySignature(rawBody, header, appSecret) {
  if (!appSecret) return true;
  if (!header || !header.startsWith('sha256=')) return false;
  const expected = crypto.createHmac('sha256', appSecret).update(rawBody).digest('hex');
  const given = header.slice(7);
  if (given.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(given, 'hex'), Buffer.from(expected, 'hex'));
}
