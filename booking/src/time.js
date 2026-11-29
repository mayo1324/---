// Date/time helpers. All business logic works with local wall-clock values:
// a date string 'YYYY-MM-DD' and minutes since midnight.

import { config } from './config.js';

let offsetMs = 0; // simulator can move the clock forward for testing

export const clock = {
  now: () => Date.now() + offsetMs,
  setOffset: (ms) => { offsetMs = ms; },
  getOffset: () => offsetMs,
};

const fmtCache = new Map();
function partsFormatter(tz) {
  if (!fmtCache.has(tz)) {
    fmtCache.set(tz, new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }));
  }
  return fmtCache.get(tz);
}

/** Local date + minutes for a timestamp in the given timezone. */
export function localNow(tz = config.timezone, ms = clock.now()) {
  const p = Object.fromEntries(partsFormatter(tz).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  const date = `${p.year}-${p.month}-${p.day}`;
  return { date, minutes: Number(p.hour) * 60 + Number(p.minute), weekday: weekdayOf(date) };
}

/** Convert local date + minutes in tz to a UTC timestamp (ms). */
export function toUtcMs(date, minutes, tz = config.timezone) {
  const [y, m, d] = date.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, Math.floor(minutes / 60), minutes % 60);
  // Iterate twice to settle DST edges.
  let ts = guess;
  for (let i = 0; i < 2; i++) {
    const l = localNow(tz, ts);
    const [ly, lm, ld] = l.date.split('-').map(Number);
    const localAsUtc = Date.UTC(ly, lm - 1, ld, Math.floor(l.minutes / 60), l.minutes % 60);
    ts += guess - localAsUtc;
  }
  return ts;
}

export function weekdayOf(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0 = Sunday
}

export function addDays(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

export function diffDays(a, b) {
  const [y1, m1, d1] = a.split('-').map(Number);
  const [y2, m2, d2] = b.split('-').map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

export function fmtTime(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function parseTime(str) {
  const m = String(str).trim().match(/^(\d{1,2})(?::|\.)?(\d{2})?$/);
  if (!m) return null;
  const h = Number(m[1]);
  const mm = Number(m[2] || 0);
  if (h > 24 || mm > 59) return null;
  return h * 60 + mm;
}

export const HEB_DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
export const HEB_DAYS_SHORT = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];

/** "יום שלישי 12/12" / "היום" / "מחר" relative to today. */
export function fmtDay(date, today) {
  const diff = today ? diffDays(today, date) : null;
  const [, m, d] = date.split('-');
  const base = `יום ${HEB_DAYS[weekdayOf(date)]} ${Number(d)}/${Number(m)}`;
  if (diff === 0) return `היום (${base})`;
  if (diff === 1) return `מחר (${base})`;
  return base;
}

export function fmtDayShort(date, today) {
  const diff = today ? diffDays(today, date) : null;
  if (diff === 0) return 'היום';
  if (diff === 1) return 'מחר';
  const [, m, d] = date.split('-');
  return `${HEB_DAYS[weekdayOf(date)]} ${Number(d)}/${Number(m)}`;
}
