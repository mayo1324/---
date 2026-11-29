// Runs every minute: reminders the day before, "didn't answer" alerts,
// the evening summary, and expiring waitlist offers.

import { config } from './config.js';
import { Business, Appointments, Services, Customers } from './models.js';
import { kv } from './db.js';
import { clock, localNow, addDays, fmtTime, fmtDay, fmtDayShort } from './time.js';
import { toCustomer, toOwner } from './notify.js';
import { expireOldOffers } from './booking.js';
import { reportError, notifyAdmin } from './alerts.js';
import { cleanupDemo } from './demo.js';

let running = false;

export async function tick() {
  if (running) return;
  running = true;
  try {
    expireOldOffers();
    cleanupDemo();
    for (const biz of Business.active()) {
      try {
        await sendReminders(biz);
        await alertNoAnswer(biz);
        await eveningSummary(biz);
        await trialEndingNotice(biz);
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
  const tomorrow = addDays(now.date, 1);
  await toOwner(biz, {
    type: 'buttons',
    text: summaryText(biz, tomorrow),
    buttons: [{ id: `o:agenda:${tomorrow}`, title: 'לכל התורים' }],
  });
}

async function trialEndingNotice(biz) {
  if (!biz.trial_ends_at || biz.trial_notice_sent) return;
  const daysLeft = (biz.trial_ends_at - clock.now()) / 86400000;
  if (daysLeft > 7) return;
  Business.update(biz.id, { trial_notice_sent: 1 });
  const end = localNow(undefined, biz.trial_ends_at).date;
  const [, m, d] = end.split('-');
  await toOwner(biz, {
    type: 'text',
    text: `היי! תקופת הניסיון שלך מסתיימת ב־${Number(d)}/${Number(m)}. כדי להמשיך, המחיר הוא ${config.priceText}, בלי התחייבות. ניצור איתך קשר לגבי התשלום 🙏`,
  });
  notifyAdmin(`⏰ הניסיון של "${biz.name}" נגמר ב־${Number(d)}/${Number(m)}. לחזור אליו לגבי תשלום: wa.me/${biz.owner_phone}`);
}

export function summaryText(biz, date, { viewerCustomerId = null } = {}) {
  const today = localNow().date;
  // In the demo, other people's bookings are anonymized.
  const all = Appointments.range(biz.id, date, date).map((a) => (biz.is_demo && a.source !== 'seed' && a.customer_id !== viewerCustomerId
    ? { ...a, customer_name: 'לקוח מההדגמה', customer_phone: '' } : a));
  const active = all.filter((a) => a.status !== 'cancelled');
  const cancelled = all.filter((a) => a.status === 'cancelled' && a.cancelled_by !== 'reschedule');
  const name = (a) => a.customer_name || `+${a.customer_phone}`;
  const lines = [`🌙 ${dayTitle(date, today)}`];
  if (!active.length) lines.push('אין תורים');
  else {
    lines.push(`${active.length === 1 ? 'תור אחד' : `${active.length} תורים`}, הראשון ב־${fmtTime(active[0].start_min)}`);
    const pending = active.filter((a) => a.status !== 'confirmed');
    lines.push('');
    if (!pending.length) lines.push('✅ כולם אישרו הגעה');
    else {
      lines.push('⏳ עוד לא אישרו:');
      for (const a of pending) lines.push(`${fmtTime(a.start_min)} ${name(a)}`);
    }
  }
  if (cancelled.length) lines.push('', `❌ ביטלו: ${cancelled.map(name).join(', ')}`);
  return lines.join('\n');
}

/** "מחר · יום שני 30/11" */
export function dayTitle(date, today = localNow().date) {
  const [, m, d] = date.split('-');
  const rel = date === today ? 'היום · ' : date === addDays(today, 1) ? 'מחר · ' : '';
  return `${rel}יום ${['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'][new Date(`${date}T00:00:00Z`).getUTCDay()]} ${Number(d)}/${Number(m)}`;
}

export { fmtDayShort, Services, Customers };
