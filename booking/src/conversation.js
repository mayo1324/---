// Per-chat conversation state.

import { get, run } from './db.js';
import { clock } from './time.js';

export function loadConv(channel, phone) {
  const row = get('SELECT * FROM conversations WHERE channel = ? AND phone = ?', channel, phone);
  if (!row) return { channel, phone, business_id: null, role: null, state: null, data: {}, isNew: true };
  return { ...row, data: JSON.parse(row.data || '{}'), isNew: false };
}

export function saveConv(conv) {
  run(`INSERT INTO conversations (channel, phone, business_id, role, state, data, last_inbound_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(channel, phone) DO UPDATE SET business_id = excluded.business_id, role = excluded.role,
         state = excluded.state, data = excluded.data,
         last_inbound_at = COALESCE(excluded.last_inbound_at, conversations.last_inbound_at),
         updated_at = excluded.updated_at`,
  conv.channel, conv.phone, conv.business_id ?? null, conv.role ?? null, conv.state ?? null,
  JSON.stringify(conv.data || {}), conv.last_inbound_at ?? null, clock.now());
}

export function touchInbound(channel, phone) {
  run(`INSERT INTO conversations (channel, phone, data, last_inbound_at, updated_at) VALUES (?, ?, '{}', ?, ?)
       ON CONFLICT(channel, phone) DO UPDATE SET last_inbound_at = excluded.last_inbound_at`,
  channel, phone, clock.now(), clock.now());
}
