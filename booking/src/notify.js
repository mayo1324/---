// Picks the right WhatsApp channel and formats messages for owners/customers.

import { config } from './config.js';
import { send } from './channels/whatsapp.js';
import { fmtDay, fmtTime, localNow } from './time.js';

/** Channel a business's customers talk on. */
export function customerChannel(biz) {
  return biz.wa_mode === 'own' && biz.wa_number_id ? biz.wa_number_id : 'system';
}

/** Digits of the number customers should message (for wa.me links). */
export function customerNumber(biz) {
  return biz.wa_mode === 'own' && biz.wa_display_number ? biz.wa_display_number : config.whatsapp.systemDisplayNumber;
}

export function prefillText(biz) {
  return `היי, אני רוצה לקבוע תור ב${biz.name || 'עסק'} #${biz.code}`;
}

/** Opens a chat with the bot. Without a real WhatsApp connection, it opens the simulator instead. */
export function chatLink(channel, number, text, as = 'customer') {
  if (config.whatsapp.mode !== 'cloud') {
    return `${config.baseUrl}/sim?${new URLSearchParams({ as, ch: channel, text })}`;
  }
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

export function bookingLink(biz) {
  return chatLink(customerChannel(biz), customerNumber(biz), prefillText(biz));
}

export function publicLink(biz) {
  return `${config.baseUrl}/b/${biz.code}`;
}

export function dashboardLink(biz) {
  return `${config.baseUrl}/d/${biz.dashboard_token}`;
}

/** Shared number: every message is signed with the business name. */
function sign(biz, msg) {
  if (customerChannel(biz) !== 'system') return msg;
  return { ...msg, text: `*${biz.name}*\n${msg.text}` };
}

export function toCustomer(biz, phone, msg) {
  return send(customerChannel(biz), phone, sign(biz, msg));
}

export function toOwner(biz, msg) {
  if (biz.is_demo) return Promise.resolve(null); // the demo has no real owner
  // Outside the 24h window owner alerts go through an approved template.
  const withTemplate = msg.template === undefined && msg.type !== 'list'
    ? { ...msg, template: { name: config.whatsapp.templates.ownerAlert, params: [msg.text.replace(/\n+/g, ' | ').slice(0, 1000)] } }
    : msg;
  return send('system', biz.owner_phone, withTemplate);
}

export function apptSummary(biz, appt, service, { withPrice = true } = {}) {
  const today = localNow().date;
  const lines = [
    `📅 ${fmtDay(appt.date, today)}`,
    `🕐 ${fmtTime(appt.start_min)}`,
    `✨ ${service.name}`,
  ];
  if (withPrice && biz.show_prices && service.price != null) lines.push(`💰 ${service.price} ₪`);
  if (biz.address) lines.push(`📍 ${biz.address}`);
  return lines.join('\n');
}

export function customerLabel(c) {
  return c?.name ? c.name : `+${c?.phone}`;
}
