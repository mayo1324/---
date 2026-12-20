// תאריכים ושעות לפי שעון ישראל. תאריך נשמר כ-YYYY-MM-DD ושעה כ-HH:MM.

export const TZ = 'Asia/Jerusalem';

const MONTHS = [
  ['ינואר', 'ינו'],
  ['פברואר', 'פבר'],
  ['מרץ', 'מרס'],
  ['אפריל', 'אפר'],
  ['מאי'],
  ['יוני'],
  ['יולי'],
  ['אוגוסט', 'אוג'],
  ['ספטמבר', 'ספט'],
  ['אוקטובר', 'אוק'],
  ['נובמבר', 'נוב'],
  ['דצמבר', 'דצמ'],
];

const MONTH_NAMES = MONTHS.map((m) => m[0]);
const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

const pad = (n) => String(n).padStart(2, '0');

// החלקים של רגע מסוים לפי שעון ישראל.
export function israelParts(ms) {
  const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    weekday: 'short',
  });
  const parts = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((p) => [p.type, p.value]));
  const weekday = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday);
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    weekday,
  };
}

export function todayIn(ms) {
  return israelParts(ms).date;
}

export function addDays(date, days) {
  const [y, m, d] = date.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

export function daysBetween(from, to) {
  const a = Date.UTC(...from.split('-').map((v, i) => (i === 1 ? Number(v) - 1 : Number(v))));
  const b = Date.UTC(...to.split('-').map((v, i) => (i === 1 ? Number(v) - 1 : Number(v))));
  return Math.round((b - a) / 86400000);
}

function validDate(y, m, d) {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function weekdayOf(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

// מפענח תאריך מטקסט חופשי. מחזיר YYYY-MM-DD או null.
export function parseDate(text, nowMs) {
  const today = todayIn(nowMs);
  const [ty] = today.split('-').map(Number);
  const t = String(text || '').replace(/[״"׳']/g, '').trim();

  if (/מחרתיים/.test(t)) return addDays(today, 2);
  if (/(^|\s|ב)מחר(\s|$|,|\.)/.test(` ${t} `)) return addDays(today, 1);
  if (/(^|\s)היום(\s|$|,|\.)/.test(` ${t} `)) return today;

  const pick = (d, m, y) => {
    let year = y;
    if (year === undefined) {
      year = ty;
      const candidate = `${year}-${pad(m)}-${pad(d)}`;
      if (validDate(year, m, d) && candidate < today) year += 1;
    } else if (year < 100) year += 2000;
    if (!validDate(year, m, d)) return null;
    return `${year}-${pad(m)}-${pad(d)}`;
  };

  const numeric = t.match(/(\d{1,2})\s*[./-]\s*(\d{1,2})(?:\s*[./-]\s*(\d{2,4}))?/);
  if (numeric) {
    const d = Number(numeric[1]);
    const m = Number(numeric[2]);
    const y = numeric[3] ? Number(numeric[3]) : undefined;
    return pick(d, m, y);
  }

  for (let i = 0; i < MONTHS.length; i += 1) {
    for (const name of MONTHS[i]) {
      const re = new RegExp(`(\\d{1,2})\\s*(?:ב|ל)?\\s*${name}(?:\\s+(\\d{4}))?`);
      const match = t.match(re);
      if (match) return pick(Number(match[1]), i + 1, match[2] ? Number(match[2]) : undefined);
    }
  }

  const dayMatch = t.match(/(?:ב?יום\s+)(ראשון|שני|שלישי|רביעי|חמישי|שישי)(?:\s+הקרוב)?/);
  if (dayMatch) {
    const target = DAY_NAMES.indexOf(dayMatch[1]);
    let diff = (target - weekdayOf(today) + 7) % 7;
    if (diff === 0) diff = 7;
    return addDays(today, diff);
  }
  return null;
}

// מפענח שעה מטקסט חופשי. מחזיר HH:MM או null.
export function parseTime(text) {
  const t = String(text || '').replace(/[״"׳']/g, '').trim();
  const evening = /(ערב|אחה?צ|אחרי הצהריים|בלילה)/.test(t);
  const morning = /בבוקר/.test(t);
  const words = {
    אחת: 1, שתיים: 2, שלוש: 3, ארבע: 4, חמש: 5, שש: 6, שבע: 7, שמונה: 8, תשע: 9, עשר: 10, 'אחת עשרה': 11, 'שתים עשרה': 12,
  };
  let h = null;
  let m = 0;
  const match = t.match(/(\d{1,2})(?:\s*[:.]\s*(\d{2}))?/);
  if (match) {
    h = Number(match[1]);
    m = match[2] ? Number(match[2]) : 0;
  } else {
    const keys = Object.keys(words).sort((a, b) => b.length - a.length);
    for (const key of keys) {
      if (new RegExp(`(^|\\s|ב)${key}(\\s|$)`).test(` ${t} `)) {
        h = words[key];
        if (/וחצי/.test(t)) m = 30;
        else if (/ורבע/.test(t)) m = 15;
        break;
      }
    }
  }
  if (h === null || h > 23 || m > 59) return null;
  if (evening && h < 12) h += 12;
  if (!evening && !morning && h >= 1 && h <= 7) h += 12; // "ב-5" באירוע = אחר הצהריים
  return `${pad(h)}:${pad(m)}`;
}

export function shiftTime(time, minutes) {
  const [h, m] = time.split(':').map(Number);
  let total = h * 60 + m + minutes;
  total = ((total % 1440) + 1440) % 1440;
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

// "יום שלישי, 14 בינואר"
export function formatDate(date) {
  const [, m, d] = date.split('-').map(Number);
  return `יום ${DAY_NAMES[weekdayOf(date)]}, ${d} ב${MONTH_NAMES[m - 1]}`;
}

export function formatShortDate(date) {
  const [, m, d] = date.split('-').map(Number);
  return `${d}.${m}`;
}

// רגע (מילישניות) של תאריך ושעה בשעון ישראל.
export function israelMs(date, time = '00:00') {
  const [y, mo, d] = date.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  let guess = Date.UTC(y, mo - 1, d, h, mi);
  for (let i = 0; i < 3; i += 1) {
    const p = israelParts(guess);
    const shown = Date.UTC(...p.date.split('-').map((v, k) => (k === 1 ? Number(v) - 1 : Number(v))), p.hour, p.minute);
    guess += Date.UTC(y, mo - 1, d, h, mi) - shown;
  }
  return guess;
}

// לשימוש בתוך משפט: "יום חמישי ה־14 בינואר"
export function inlineDate(date) {
  const [, m, d] = date.split('-').map(Number);
  return `יום ${DAY_NAMES[weekdayOf(date)]} ה־${d} ב${MONTH_NAMES[m - 1]}`;
}
