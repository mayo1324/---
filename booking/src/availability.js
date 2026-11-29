// Computes free slots from working hours, closures, existing appointments
// and busy times in the owner's Google Calendar.

import { Hours, Closures, Appointments } from './models.js';
import { addDays, localNow, weekdayOf } from './time.js';
import { calendarBusy } from './calendar.js';
import { DEMO_BUSY } from './demo.js';

const MIN_LEAD_MINUTES = 15; // can't book a slot starting in less than this

/** Working window for a date, or null when closed. */
export function hoursFor(biz, date) {
  const wd = weekdayOf(date);
  let base = Hours.list(biz.id).find((h) => h.weekday === wd);
  let open = base ? base.open_min : null;
  let close = base ? base.close_min : null;
  for (const o of Hours.overrides(biz.id)) {
    if (o.from_date > date) continue;
    if (o.weekday != null && o.weekday !== wd) continue;
    if (o.weekday == null && !base) continue; // "all days" override only touches working days
    if (o.open_min != null) open = o.open_min;
    if (o.close_min != null) close = o.close_min;
  }
  if (open == null || close == null || close <= open) return null;
  return { open, close };
}

async function busyIntervals(biz, date) {
  const busy = [];
  for (const a of Appointments.activeOnDate(biz.id, date)) busy.push([a.start_min, a.end_min]);
  for (const c of Closures.forDate(biz.id, date)) {
    if (c.from_min == null) return null; // closed all day
    busy.push([c.from_min, c.to_min ?? 24 * 60]);
  }
  for (const b of await calendarBusy(biz, date)) busy.push(b);
  if (biz.is_demo) busy.push(...DEMO_BUSY);
  return busy;
}

const overlaps = (s, e, busy) => busy.some(([bs, be]) => s < be && e > bs);

/** All free start times (minutes) for a service on a date. */
export async function freeSlots(biz, service, date, { ignoreAppointmentId } = {}) {
  const win = hoursFor(biz, date);
  if (!win) return [];
  let busy = await busyIntervals(biz, date);
  if (busy === null) return [];
  if (ignoreAppointmentId) {
    const a = Appointments.byId(ignoreAppointmentId);
    if (a && a.date === date) busy = busy.filter(([s, e]) => !(s === a.start_min && e === a.end_min));
  }
  const now = localNow(biz.timezone);
  const step = biz.slot_step || 15;
  const dur = service.duration || 30;
  const out = [];
  for (let s = win.open; s + dur <= win.close; s += step) {
    if (date < now.date) break;
    if (date === now.date && s < now.minutes + MIN_LEAD_MINUTES) continue;
    if (!overlaps(s, s + dur, busy)) out.push(s);
  }
  return out;
}

export async function isFree(biz, service, date, start, opts) {
  return (await freeSlots(biz, service, date, opts)).includes(start);
}

/** Next days (from fromDate) that have at least one free slot. */
export async function availableDays(biz, service, fromDate, count = 7, maxScan = 45) {
  const days = [];
  for (let i = 0; i < maxScan && days.length < count; i++) {
    const d = addDays(fromDate, i);
    const slots = await freeSlots(biz, service, d);
    if (slots.length) days.push({ date: d, slots });
  }
  return days;
}

/**
 * Requested time is taken: closest times on the same day and the same time
 * on nearby days. Returns [{date, start}] (max `limit`).
 */
export async function alternatives(biz, service, date, start, limit = 3) {
  const out = [];
  const sameDay = await freeSlots(biz, service, date);
  const byDistance = [...sameDay].sort((a, b) => Math.abs(a - start) - Math.abs(b - start));
  // one before and one after when possible, so the choice feels natural
  const before = byDistance.find((s) => s < start);
  const after = byDistance.find((s) => s > start);
  for (const s of [before, after]) if (s != null) out.push({ date, start: s });
  if (out.length < 2) {
    for (const s of byDistance) if (out.length < 2 && !out.some((o) => o.start === s)) out.push({ date, start: s });
  }
  const today = localNow(biz.timezone).date;
  for (const delta of [1, -1, 2, 3, 4, 5, 6, 7]) {
    if (out.length >= limit) break;
    const d = addDays(date, delta);
    if (d < today) continue;
    const slots = await freeSlots(biz, service, d);
    if (slots.includes(start)) out.push({ date: d, start });
  }
  // still short (e.g. day closed): fill from the soonest free times after the date
  if (out.length < limit) {
    for (const day of await availableDays(biz, service, date < today ? today : date, 4)) {
      for (const s of day.slots) {
        if (out.length >= limit) break;
        if (!out.some((o) => o.date === day.date && o.start === s)) out.push({ date: day.date, start: s });
      }
      if (out.length >= limit) break;
    }
  }
  return out.slice(0, limit).sort((a, b) => (a.date === b.date ? a.start - b.start : a.date < b.date ? -1 : 1));
}

/** Pick up to n spread-out times from a list of free slots (for list messages). */
export function spreadSlots(slots, n = 10, near = null) {
  if (slots.length <= n) return slots;
  if (near != null) {
    return [...slots].sort((a, b) => Math.abs(a - near) - Math.abs(b - near)).slice(0, n).sort((a, b) => a - b);
  }
  // prefer round times (:00 / :30), evenly spread through the day
  const round = slots.filter((s) => s % 30 === 0);
  const pool = round.length >= n ? round : slots;
  const out = [];
  for (let i = 0; i < n; i++) out.push(pool[Math.floor((i * pool.length) / n)]);
  return [...new Set(out)];
}
