// Rule-based Hebrew understanding. Used when AI is off, and as a safety net
// when the AI call fails. Only extracts – never drives the conversation.

import { addDays, weekdayOf, HEB_DAYS } from './time.js';
import { normalize } from './models.js';

const NUM_WORDS = {
  אחת: 1, אחד: 1, שתיים: 2, שתים: 2, שניים: 2, שלוש: 3, ארבע: 4, חמש: 5, שש: 6, שבע: 7,
  שמונה: 8, תשע: 9, עשר: 10, 'אחת עשרה': 11, 'אחת-עשרה': 11, 'שתים עשרה': 12, 'שתיים עשרה': 12,
};

const DAY_ALIASES = [
  ['ראשון', 0], ['שני', 1], ['שלישי', 2], ['רביעי', 3], ['חמישי', 4], ['שישי', 5], ['שבת', 6],
];

function clean(text) {
  return String(text || '').replace(/[֑-ׇ]/g, '').replace(/[־–—]/g, '-').replace(/\s+/g, ' ').trim();
}

/** Returns 'YYYY-MM-DD' or null. */
export function parseDate(text, today) {
  const t = clean(text);
  if (/מחרתיים/.test(t)) return addDays(today, 2);
  if (/(^|[^א-ת])מחר([^א-ת]|$)/.test(t)) return addDays(today, 1);
  if (/(^|[^א-ת])היום([^א-ת]|$)/.test(t) || /עכשיו/.test(t)) return today;

  // explicit date d/m or d.m (optionally /yy)
  const m = t.match(/(?:^|[^\d:])(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?![\d:])/);
  if (m) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) {
      let y = m[3] ? Number(m[3]) : Number(today.slice(0, 4));
      if (y < 100) y += 2000;
      let date = `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      if (!m[3] && date < today) date = `${y + 1}${date.slice(4)}`;
      return date;
    }
  }

  const nextWeek = /(שבוע הבא|בשבוע הבא)/.test(t);
  for (const [name, wd] of DAY_ALIASES) {
    // "יום שני", "בשני", "ביום רביעי", "רביעי" (not "שני" alone: also means "second/two")
    const re = name === 'שני'
      ? new RegExp(`(יום\\s*שני|(^|\\s)ב-?שני([^א-ת]|$)|(^|\\s)ה-?שני([^א-ת]|$))`)
      : new RegExp(`(^|[^א-ת])(ב|ה|ביום\\s|יום\\s)?-?${name}([^א-ת]|$)`);
    if (re.test(t)) {
      const diff = (wd - weekdayOf(today) + 7) % 7;
      if (nextWeek) {
        // the given weekday in the next calendar week (week starts Sunday)
        const startNext = addDays(today, 7 - weekdayOf(today));
        return addDays(startNext, wd);
      }
      return addDays(today, diff);
    }
  }
  if (nextWeek) return addDays(today, 7 - weekdayOf(today)); // Sunday of next week
  return null;
}

/** Returns minutes from midnight or null. Bare hours 1-7 are read as afternoon. */
export function parseTime(text) {
  const t = clean(text);
  let h = null;
  let mi = 0;
  let explicit24 = false;

  const hm = t.match(/(?:^|[^\d/.])([01]?\d|2[0-3])[:.]([0-5]\d)(?![\d/])/);
  if (hm) {
    h = Number(hm[1]); mi = Number(hm[2]); explicit24 = hm[1].length === 2 || h >= 13;
  } else {
    const bare = t.match(/(?:ב|בשעה|שעה|ל|לשעה|סביב|בסביבות|אחרי|לפני|עד)\s*-?\s*(\d{1,2})(?![\d/.:])/) || t.match(/^(\d{1,2})$/);
    if (bare) h = Number(bare[1]);
    else {
      const words = Object.keys(NUM_WORDS).sort((a, b) => b.length - a.length);
      for (const w of words) {
        const re = new RegExp(`(^|\\s)(ב|בשעה\\s|לשעה\\s|ל|סביב\\s)?${w}([^א-ת]|$)`);
        if (re.test(t) && /(ב|בשעה|לשעה|סביב|וחצי|ורבע|בבוקר|בערב|בצהריים|אחה)/.test(t)) { h = NUM_WORDS[w]; break; }
      }
    }
    if (h != null) {
      if (/וחצי/.test(t)) mi = 30;
      else if (/ורבע/.test(t)) mi = 15;
      else if (/רבע ל/.test(t)) { mi = 45; h -= 1; }
    }
  }
  if (h == null || h > 23) return null;
  if (!explicit24) {
    const morning = /בוקר/.test(t);
    const evening = /(ערב|אחה"?צ|אחר הצהריים|לילה)/.test(t);
    if (evening && h < 12) h += 12;
    else if (!morning && h >= 1 && h <= 7) h += 12;
  }
  return h * 60 + mi;
}

export function parsePartOfDay(text) {
  const t = clean(text);
  if (/בוקר/.test(t)) return 'morning';
  if (/צהריים|צהרים/.test(t) && !/אחר הצהריים|אחה/.test(t)) return 'noon';
  if (/ערב|אחה"?צ|אחר הצהריים/.test(t)) return 'evening';
  return null;
}

export function matchService(text, services) {
  const t = normalize(text);
  const sorted = [...services].sort((a, b) => b.name.length - a.name.length);
  for (const s of sorted) if (t.includes(normalize(s.name))) return s;
  // loose: every word of the service name appears (e.g. "תספורת + זקן")
  for (const s of sorted) {
    const words = normalize(s.name).split(' ').filter((w) => w.length > 1 && w !== 'ו');
    const stems = words.map((w) => w.replace(/^ו/, ''));
    if (stems.length && stems.every((w) => t.includes(w))) return s;
  }
  return null;
}

export function detectIntent(text) {
  const t = clean(text);
  if (/(לבטל|ביטול|מבטל|תבטל)/.test(t)) return 'cancel';
  if (/(להזיז|לשנות|לדחות|להקדים|הזזה|שינוי)/.test(t)) return 'reschedule';
  if (/(מתי התור|התור שלי|התורים שלי|יש לי תור\??$|מה התור)/.test(t)) return 'my_appointments';
  if (/(תור|לקבוע|קביעת|פנוי|פנויה|יש מקום|זמין|אפשר להגיע|רוצה)/.test(t)) return 'book';
  if (/^(היי|הי|שלום|בוקר טוב|ערב טוב|אהלן|הלו|מה נשמע)[!. ]*$/.test(t)) return 'greeting';
  return 'other';
}

/** Customer free-text → {intent, service, date, time, partOfDay} */
export function extractCustomerRules(text, services, today) {
  const service = matchService(text, services);
  const date = parseDate(text, today);
  const time = parseTime(text);
  let intent = detectIntent(text);
  if (intent === 'other' && (service || date || time != null)) intent = 'book';
  return { intent, serviceId: service?.id ?? null, date, time, partOfDay: parsePartOfDay(text) };
}

// ---------- onboarding helpers ----------

/** "תספורת 60, זקן 30, תספורת וזקן 80" → [{name, price}] */
export function parseServiceList(text) {
  const t = clean(text).replace(/₪|ש"ח|שח|שקלים|שקל/g, ' ');
  const parts = t.split(/[,\n;]+/).map((s) => s.trim()).filter(Boolean);
  const out = [];
  for (const part of parts) {
    // several "name number" pairs in one chunk
    const re = /([^\d,]+?)\s*[-:=]?\s*(\d{1,5})(?!\d)/g;
    let m;
    let found = false;
    while ((m = re.exec(part))) {
      const name = m[1].replace(/^(ו|וגם|גם)\s+/, '').replace(/[-:=]+$/, '').trim();
      if (name) { out.push({ name, price: Number(m[2]) }); found = true; }
    }
    if (!found && part.length > 1 && part.length < 40) out.push({ name: part, price: null });
  }
  return out;
}

export function parseDurationText(text) {
  const t = clean(text);
  if (/שעה וחצי/.test(t)) return 90;
  if (/שעתיים/.test(t)) return 120;
  if (/שלושת רבעי שעה/.test(t)) return 45;
  if (/חצי שעה/.test(t)) return 30;
  if (/רבע שעה/.test(t)) return 15;
  const m = t.match(/(\d{1,3})\s*(דק|ד'|min)?/);
  if (m) {
    const n = Number(m[1]);
    if (/שע/.test(t) && n <= 5) return n * 60;
    return n;
  }
  if (/שעה/.test(t)) return 60;
  return null;
}

/** "תספורת 30, זקן 15" → {serviceName: minutes} matched to the given services */
export function parseDurations(text, services) {
  const result = {};
  const chunks = clean(text).split(/[,\n;]+/).map((s) => s.trim()).filter(Boolean);
  for (const chunk of chunks) {
    const s = matchService(chunk, services);
    const d = parseDurationText(chunk.replace(s ? new RegExp(s.name, 'g') : /$^/, ''));
    if (s && d) result[s.id] = d;
  }
  // single number for everything: "כולם חצי שעה"
  if (!Object.keys(result).length) {
    const d = parseDurationText(text);
    if (d) for (const s of services) result[s.id] = d;
  }
  return result;
}

/** "9 עד 19" / "09:00-19:00" / "מ-10 עד 8" → {open, close} */
export function parseHoursRange(text) {
  const t = clean(text);
  const m = t.match(/(\d{1,2})(?:[:.](\d{2}))?\s*(?:-|עד|ל|–)\s*(\d{1,2})(?:[:.](\d{2}))?/);
  if (!m) return null;
  let open = Number(m[1]) * 60 + Number(m[2] || 0);
  let close = Number(m[3]) * 60 + Number(m[4] || 0);
  if (close <= open && close < 12 * 60) close += 12 * 60;
  if (open >= 24 * 60 || close > 24 * 60 || close <= open) return null;
  return { open, close };
}

/** "א-ה", "ראשון עד חמישי", "א,ג,ה" → [weekday...] */
export function parseWeekdays(text) {
  const t = clean(text).replace(/[׳']/g, '');
  const letters = { א: 0, ב: 1, ג: 2, ד: 3, ה: 4, ו: 5, ש: 6 };
  const idx = (tok) => {
    const n = DAY_ALIASES.find(([name]) => tok.includes(name));
    if (n) return n[1];
    const l = tok.trim().replace(/^יום\s*/, '');
    return l.length === 1 && l in letters ? letters[l] : null;
  };
  const range = t.match(/(\S+)\s*(?:-|עד)\s*(\S+)/);
  if (range) {
    const a = idx(range[1]);
    const b = idx(range[2]);
    if (a != null && b != null && b >= a) return Array.from({ length: b - a + 1 }, (_, i) => a + i);
  }
  const list = t.split(/[,\s]+/).map(idx).filter((x) => x != null);
  return [...new Set(list)].sort();
}

export { HEB_DAYS };
