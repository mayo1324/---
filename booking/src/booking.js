// Booking operations shared by the bot, the dashboard and the scheduler.

import { tx, get, run, all } from './db.js';
import { config } from './config.js';
import { Appointments, Customers, Services, Business, Waitlist } from './models.js';
import { isFree } from './availability.js';
import { syncAppointment, invalidateBusy } from './calendar.js';
import { clock, localNow, fmtTime, fmtDayShort, toUtcMs, addDays } from './time.js';
import { toOwner, toCustomer, customerLabel } from './notify.js';

export class SlotTakenError extends Error {}

function overlapsDb(bizId, date, start, end, ignoreId) {
  return Boolean(get(
    `SELECT 1 FROM appointments WHERE business_id = ? AND date = ? AND status != 'cancelled'
     AND start_min < ? AND end_min > ? AND id != ?`, bizId, date, end, start, ignoreId || 0));
}

/** Books a slot. Throws SlotTakenError when no longer free. */
export async function book(biz, customer, service, date, start, { source = 'whatsapp', notifyOwner = true } = {}) {
  if (!(await isFree(biz, service, date, start))) throw new SlotTakenError();
  const end = start + service.duration;
  const appt = tx(() => {
    if (overlapsDb(biz.id, date, start, end)) throw new SlotTakenError();
    return Appointments.create({ businessId: biz.id, customerId: customer.id, serviceId: service.id, date, start, end, source });
  });
  // Booked very close to the appointment (after reminders went out): no reminder needed.
  const minutesUntil = (toUtcMs(date, start) - clock.now()) / 60000;
  const today = localNow().date;
  if (minutesUntil < 12 * 60 || (date === addDays(today, 1) && localNow().minutes >= biz.reminder_hour)) {
    Appointments.update(appt.id, { reminder_sent_at: clock.now(), status: 'confirmed', confirmed_at: clock.now() });
  }
  Waitlist.fulfill(biz.id, customer.id, date);
  invalidateBusy(biz.id);
  const full = Appointments.full(appt.id);
  syncAppointment(biz, full);
  if (notifyOwner) {
    await toOwner(biz, {
      type: 'text',
      text: `📅 תור חדש: ${customerLabel(customer)} – ${service.name}, ${fmtDayShort(date, today)} ב־${fmtTime(start)}`,
    });
  }
  return full;
}

/**
 * Cancels an appointment and releases the slot to the waitlist.
 * by: 'customer' | 'owner' | 'reschedule'
 */
export async function cancel(biz, apptId, by = 'customer') {
  const appt = Appointments.byId(apptId);
  if (!appt || appt.status === 'cancelled') return null;
  Appointments.update(apptId, { status: 'cancelled', cancelled_by: by });
  invalidateBusy(biz.id);
  const full = Appointments.full(apptId);
  syncAppointment(biz, full);
  const offered = await offerToWaitlist(biz, full);
  if (by !== 'owner') {
    const who = full.customer_name || `+${full.customer_phone}`;
    const verb = by === 'reschedule' ? 'ביקש/ה לשנות את התור' : 'ביטל/ה';
    const when = `${fmtDayShort(full.date, localNow().date)} ב־${fmtTime(full.start_min)}`;
    let text = `❌ ${who} ${verb} – ${full.service_name}, ${when}.`;
    if (offered > 0) text += `\nשלחתי לרשימת ההמתנה (${offered}). אעדכן כשהתור יתמלא.`;
    await toOwner(biz, { type: 'text', text });
  }
  return full;
}

/** Sends a freed slot to everyone on the waitlist for that day. Returns how many were notified. */
export async function offerToWaitlist(biz, appt) {
  if (biz.is_demo) return 0; // demo testers are strangers to each other
  const lead = (toUtcMs(appt.date, appt.start_min) - clock.now()) / 60000;
  if (lead < (biz.waitlist_min_lead ?? 60)) return 0;
  const waiting = Waitlist.activeForDate(biz.id, appt.date).filter((w) => w.customer_id !== appt.customer_id);
  if (!waiting.length) return 0;
  const r = run(
    `INSERT INTO slot_offers (business_id, date, start_min, service_id, cancelled_appointment_id, created_at)
     VALUES (?, ?, ?, ?, ?, ?)`, biz.id, appt.date, appt.start_min, appt.service_id, appt.id, clock.now());
  const offerId = Number(r.lastInsertRowid);
  const when = `${fmtDayShort(appt.date, localNow().date)} ב־${fmtTime(appt.start_min)}`;
  for (const w of waiting) {
    await toCustomer(biz, w.phone, {
      type: 'buttons',
      text: `🎉 התפנה תור ${when}!\nמי שלוחץ ראשון מקבל.`,
      buttons: [{ id: `c:offer:${offerId}`, title: 'אני רוצה!' }],
      template: { name: config.whatsapp.templates.waitlist, params: [biz.name, when], buttons: [`c:offer:${offerId}`] },
    });
  }
  return waiting.length;
}

/** A waitlisted customer pressed "I want it". */
export async function takeOffer(biz, customer, offerId) {
  const offer = get('SELECT * FROM slot_offers WHERE id = ? AND business_id = ?', offerId, biz.id);
  if (!offer || offer.status !== 'open') return { ok: false, reason: 'taken' };
  const wl = get("SELECT * FROM waitlist WHERE business_id = ? AND customer_id = ? AND date = ? ORDER BY id DESC", biz.id, customer.id, offer.date);
  const service = Services.byId(wl?.service_id || offer.service_id) || Services.byId(offer.service_id);
  // claim the offer atomically: first click wins
  const claimed = run("UPDATE slot_offers SET status = 'taken', taken_by_customer_id = ? WHERE id = ? AND status = 'open'", customer.id, offerId);
  if (!claimed.changes) return { ok: false, reason: 'taken' };
  try {
    const appt = await book(biz, customer, service, offer.date, offer.start_min, { source: 'waitlist', notifyOwner: false });
    const original = offer.cancelled_appointment_id ? Appointments.full(offer.cancelled_appointment_id) : null;
    const who = original ? (original.customer_name || `+${original.customer_phone}`) : 'מישהו';
    await toOwner(biz, {
      type: 'text',
      text: `✅ ${who} ביטל/ה, התור כבר התמלא: ${customerLabel(customer)} – ${service.name}, ${fmtDayShort(offer.date, localNow().date)} ב־${fmtTime(offer.start_min)}`,
    });
    return { ok: true, appt, service };
  } catch (e) {
    if (e instanceof SlotTakenError) {
      run("UPDATE slot_offers SET status = 'expired' WHERE id = ?", offerId);
      return { ok: false, reason: 'taken' };
    }
    throw e;
  }
}

export function confirm(apptId) {
  return Appointments.update(apptId, { status: 'confirmed', confirmed_at: clock.now() });
}

export function upcomingFor(biz, phone) {
  const c = Customers.find(biz.id, phone);
  if (!c) return [];
  const now = localNow();
  return Appointments.upcomingForCustomer(c.id, now.date)
    .filter((a) => a.date > now.date || a.end_min > now.minutes)
    .map((a) => ({ ...a, service: Services.byId(a.service_id) }));
}

export function expireOldOffers() {
  const now = localNow();
  run("UPDATE slot_offers SET status = 'expired' WHERE status = 'open' AND (date < ? OR (date = ? AND start_min <= ?))", now.date, now.date, now.minutes);
}

export { Business, all };
