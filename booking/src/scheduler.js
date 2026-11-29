// Runs every minute: reminders the day before, "didn't answer" alerts,
// the evening summary, and expiring waitlist offers.

import { config } from './config.js';
import { Business, Appointments, Services, Customers } from './models.js';
import { kv } from './db.js';
import { clock, localNow, addDays, fmtTime, fmtDay, fmtDayShort } from './time.js';
import { toCustomer, toOwner } from './notify.js';
import { expireOldOffers } from './booking.js';
import { reportError } from './alerts.js';

let running = false;

export async function tick() {
  if (running) return;
  running = true;
  try {
    expireOldOffers();
    for (const biz of Business.active()) {
      try {
        await sendReminders(biz);
        await alertNoAnswer(biz);
        await eveningSummary(biz);
      } catch (e) {
        reportError('scheduler', e, biz.name || `עסק ${biz.id}`);
      }
    }
  } finally {
    running = false;
  }
}

export function startScheduler() {
  const t = setInterval(() => tick().catch((e) => reportError('scheduler', e)), config.scheduler.intervalMs);
  t.unref?.();
  return t;
}

async function sendReminders(biz) {
  const now = localNow();
  if (now.minutes < biz.reminder_hour) return;
  const tomorrow = addDays(now.date, 1);
  const list = Appointments.range(biz.id, tomorrow, tomorrow)
    .filter((a) => a.status === 'booked' && !a.reminder_sent_at);
  for (const a of list) {
    const name = a.customer_name ? `${a.customer_name}, ` : '';
    const when = `מחר ב־${fmtTime(a.start_min)}`;
    Appointments.update(a.id, { reminder_sent_at: clock.now() });
    await toCustomer(biz, a.customer_phone, {
      type: 'buttons',
      text: `היי ${name}${when} יש לך תור ב${biz.name} (${a.service_name}). מגיע/ה?`,
      buttons: [{ id: `c:confirm:${a.id}`, title: 'מגיע ✓' }, { id: `c:change:${a.id}`, title: 'צריך לשנות' }],
      template: {
        name: config.whatsapp.templates.reminder,
        params: [a.customer_name || 'שלום', biz.name, fmtTime(a.start_min), a.service_name],
        buttons: [`c:confirm:${a.id}`, `c:change:${a.id}`],
      },
    });
  }
}

async function alertNoAnswer(biz) {
  const now = localNow();
  if (now.minutes < biz.noanswer_alert_hour) return;
  const tomorrow = addDays(now.date, 1);
  const list = Appointments.range(biz.id, tomorrow, tomorrow)
    .filter((a) => a.status === 'booked' && a.reminder_sent_at && !a.noanswer_alerted);
  if (!list.length) return;
  for (const a of list) Appointments.update(a.id, { noanswer_alerted: 1 });
  const lines = list.map((a) => `• ${fmtTime(a.start_min)} ${a.customer_name || ''} – wa.me/${a.customer_phone}`);
  await toOwner(biz, {
    type: 'text',
    text: `⏳ ${list.length === 1 ? 'לקוח לא אישר' : `${list.length} לקוחות לא אישרו`} את התור של מחר. כדאי להתקשר:\n${lines.join('\n')}`,
  });
}

async function eveningSummary(biz) {
  const now = localNow();
  if (now.minutes < biz.summary_hour) return;
  const key = `summary:${biz.id}:${now.date}`;
  if (kv.get(key)) return;
  kv.set(key, '1');
  await toOwner(biz, { type: 'text', text: summaryText(biz, addDays(now.date, 1)) });
}

export function summaryText(biz, date) {
  const today = localNow().date;
  const all = Appointments.range(biz.id, date, date);
  const active = all.filter((a) => a.status !== 'cancelled');
  const cancelled = all.filter((a) => a.status === 'cancelled' && a.cancelled_by !== 'reschedule');
  if (!active.length) {
    return `🌙 סיכום ל${fmtDay(date, today)}: אין תורים.${cancelled.length ? `\n❌ ביטלו: ${cancelled.map((a) => a.customer_name || a.customer_phone).join(', ')}` : ''}`;
  }
  const confirmed = active.filter((a) => a.status === 'confirmed');
  const noAnswer = active.filter((a) => a.status === 'booked' && a.reminder_sent_at);
  const name = (a) => a.customer_name || `+${a.customer_phone}`;
  const lines = [
    `🌙 סיכום ל${fmtDay(date, today)}: ${active.length} תורים. הראשון ב־${fmtTime(active[0].start_min)}.`,
  ];
  if (confirmed.length) lines.push(`✅ אישרו: ${confirmed.map(name).join(', ')}`);
  if (cancelled.length) lines.push(`❌ ביטלו: ${cancelled.map(name).join(', ')}`);
  if (noAnswer.length) lines.push(`⏳ לא ענו: ${noAnswer.map(name).join(', ')}`);
  lines.push('');
  for (const a of active) lines.push(`${a.status === 'confirmed' ? '✅' : '•'} ${fmtTime(a.start_min)} ${name(a)} – ${a.service_name}`);
  return lines.join('\n');
}

export { fmtDayShort, Services, Customers };
