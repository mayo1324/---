// AI extraction layer. The AI only extracts structured fields from free text;
// the conversation itself is driven by code. Every function falls back to the
// rule-based parser (nlp.js) when AI is disabled or fails.

import Anthropic from '@anthropic-ai/sdk';
import { config } from './config.js';
import { HEB_DAYS, weekdayOf } from './time.js';
import {
  extractCustomerRules, parseServiceList, parseDurations, parseDate, parseTime, matchService,
  parseHoursRange, parseWeekdays,
} from './nlp.js';

let client = null;
function getClient() {
  if (!config.ai.enabled) return null;
  if (!client) client = new Anthropic({ apiKey: config.ai.apiKey, timeout: 20_000, maxRetries: 1 });
  return client;
}

async function extractJson(system, user, schema) {
  const c = getClient();
  if (!c) return null;
  try {
    const res = await c.beta.messages.create({
      model: config.ai.model,
      max_tokens: 2000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema } },
      system,
      messages: [{ role: 'user', content: user }],
    });
    if (res.stop_reason === 'refusal') return null;
    const text = res.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    return JSON.parse(text);
  } catch (e) {
    console.error('[ai] extraction failed:', e.message);
    return null;
  }
}

const nullable = (type) => ({ anyOf: [{ type }, { type: 'null' }] });

function todayLine(today) {
  return `היום: ${today} (יום ${HEB_DAYS[weekdayOf(today)]}). שעון ישראל.`;
}

// ---------- customer messages ----------

const CUSTOMER_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['intent', 'service_id', 'date', 'time', 'part_of_day', 'confident'],
  properties: {
    intent: { type: 'string', enum: ['book', 'cancel', 'reschedule', 'my_appointments', 'greeting', 'other'] },
    service_id: nullable('integer'),
    date: { ...nullable('string'), description: 'YYYY-MM-DD' },
    time: { ...nullable('string'), description: 'HH:MM 24h' },
    part_of_day: { anyOf: [{ type: 'string', enum: ['morning', 'noon', 'evening'] }, { type: 'null' }] },
    confident: { type: 'boolean' },
  },
};

export async function extractCustomer(text, services, today) {
  const rules = extractCustomerRules(text, services, today);
  const system = `אתה מחלץ נתונים מהודעת וואטסאפ של לקוח שרוצה לקבוע תור בעסק קטן בישראל.
אתה לא עונה ללקוח. רק מחזיר JSON.
${todayLine(today)}
שירותים (id: שם): ${services.map((s) => `${s.id}: ${s.name}`).join(' | ')}
כללים:
- service_id רק אם ברור לאיזה שירות הכוונה, אחרת null.
- date: תאריך מלא. "רביעי" = הרביעי הקרוב (היום אם היום רביעי). "שבוע הבא" = השבוע שמתחיל ביום ראשון הבא.
- time: "ב-5" או "בחמש" בלי הקשר = 17:00 (שעות עסק). "בבוקר" ו"בערב" מכריעים.
- intent: book לבקשת תור או שאלה על זמינות; cancel לביטול; reschedule להזזת תור קיים; my_appointments לשאלה מתי התור שלו.
- confident=false אם ההודעה לא ברורה.`;
  const ai = await extractJson(system, text, CUSTOMER_SCHEMA);
  if (!ai) return { ...rules, source: 'rules' };
  const svc = services.find((s) => s.id === ai.service_id);
  const date = /^\d{4}-\d{2}-\d{2}$/.test(ai.date || '') && ai.date >= today ? ai.date : rules.date;
  const time = ai.time && /^\d{1,2}:\d{2}$/.test(ai.time) ? Number(ai.time.split(':')[0]) * 60 + Number(ai.time.split(':')[1]) : rules.time;
  return {
    intent: ai.confident || ai.intent !== 'other' ? ai.intent : rules.intent,
    serviceId: svc ? svc.id : rules.serviceId,
    date,
    time,
    partOfDay: ai.part_of_day || rules.partOfDay,
    source: 'ai',
  };
}

// ---------- onboarding ----------

const SERVICES_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['services'],
  properties: {
    services: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['name', 'price'],
        properties: { name: { type: 'string' }, price: nullable('integer') },
      },
    },
  },
};

export async function extractServices(text) {
  const ai = await extractJson(
    'פרק את ההודעה של בעל העסק לרשימת שירותים ומחירים בשקלים. שם השירות קצר, כמו שכתב. מחיר חסר = null. רק JSON.',
    text, SERVICES_SCHEMA,
  );
  const list = ai?.services?.filter((s) => s.name?.trim()) || [];
  return list.length ? list.map((s) => ({ name: s.name.trim(), price: s.price })) : parseServiceList(text);
}

const DURATIONS_SCHEMA = {
  type: 'object', additionalProperties: false, required: ['durations'],
  properties: {
    durations: {
      type: 'array',
      items: {
        type: 'object', additionalProperties: false, required: ['service_id', 'minutes'],
        properties: { service_id: { type: 'integer' }, minutes: { type: 'integer' } },
      },
    },
  },
};

export async function extractDurations(text, services) {
  const ai = await extractJson(
    `בעל העסק כותב כמה זמן לוקח כל שירות. החזר דקות לכל שירות שהוזכר. "חצי שעה"=30, "רבע שעה"=15, "שעה"=60. אם כתב משך אחד לכולם, החזר אותו לכל השירותים.
שירותים (id: שם): ${services.map((s) => `${s.id}: ${s.name}`).join(' | ')}`,
    text, DURATIONS_SCHEMA,
  );
  const out = {};
  for (const d of ai?.durations || []) {
    if (services.some((s) => s.id === d.service_id) && d.minutes > 0 && d.minutes <= 600) out[d.service_id] = d.minutes;
  }
  return Object.keys(out).length ? out : parseDurations(text, services);
}

// ---------- owner settings commands ----------

const OWNER_SCHEMA = {
  type: 'object', additionalProperties: false,
  required: ['action', 'date', 'end_date', 'from_time', 'to_time', 'service_name', 'price', 'duration', 'weekdays', 'effective_from'],
  properties: {
    action: {
      type: 'string',
      enum: ['close', 'open_hours', 'set_price', 'set_duration', 'add_service', 'remove_service',
        'agenda', 'show_prices', 'hide_prices', 'dashboard', 'help', 'calendar', 'widget', 'link', 'other'],
    },
    date: nullable('string'),
    end_date: nullable('string'),
    from_time: nullable('string'),
    to_time: nullable('string'),
    service_name: nullable('string'),
    price: nullable('integer'),
    duration: nullable('integer'),
    weekdays: { type: 'array', items: { type: 'integer' } },
    effective_from: nullable('string'),
  },
};

export async function extractOwnerCommand(text, services, today) {
  const system = `בעל עסק כותב לבוט שמנהל לו תורים, כדי לשנות הגדרות או לשאול שאלה. חלץ פעולה אחת. רק JSON.
${todayLine(today)}
שירותים קיימים: ${services.map((s) => s.name).join(', ') || 'אין'}
פעולות:
- close: סגור ביום/ימים/שעות (date, end_date לטווח ימים, from_time/to_time לחלק מהיום).
- open_hours: שינוי שעות פתיחה (from_time=פתיחה, to_time=סגירה, weekdays 0=ראשון..6=שבת אם צוינו, effective_from=מאיזה תאריך).
- set_price: מחיר חדש לשירות. set_duration: משך חדש בדקות. add_service: שירות חדש (service_name, price, duration). remove_service: הסרת שירות.
- agenda: "מה יש לי מחר/היום/ביום X" (date).
- show_prices / hide_prices. dashboard: בקשה לקישור ללוח הניהול. calendar: חיבור יומן גוגל. widget: כפתור/קוד לאתר. link: קישור לקביעת תור. help: עזרה.
- other: לא ברור.
תאריכים בפורמט YYYY-MM-DD, שעות HH:MM.`;
  const ai = await extractJson(system, text, OWNER_SCHEMA);
  if (ai) return { ...ai, source: 'ai' };
  return { ...ownerRules(text, services, today), source: 'rules' };
}

function ownerRules(text, services, today) {
  const t = text.replace(/[־–—]/g, '-');
  const base = { date: null, end_date: null, from_time: null, to_time: null, service_name: null, price: null, duration: null, weekdays: [], effective_from: null };
  const svc = matchService(t, services);
  const num = (t.match(/(\d{1,5})(?![\d:./])/) || [])[1];
  const hhmm = (m) => (m == null ? null : `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  if (/(סגור|סגורה|לא עובד|לא עובדת|חופש|מבוטל|חופשה)/.test(t)) {
    const range = parseHoursRange(t);
    return { ...base, action: 'close', date: parseDate(t, today) || today, from_time: range ? hhmm(range.open) : null, to_time: range ? hhmm(range.close) : null };
  }
  if (/(פותח|פותחת|סוגר|סוגרת|שעות)/.test(t)) {
    const range = parseHoursRange(t);
    const single = parseTime(t.replace(/(מהשבוע הבא|שבוע הבא)/, ''));
    const opens = /(פותח|פותחת)/.test(t);
    const eff = /(שבוע הבא|מהשבוע)/.test(t) ? parseDate('שבוע הבא', today) : (parseDate(t, today) || today);
    return {
      ...base, action: 'open_hours', effective_from: eff, weekdays: parseWeekdays(t).filter((d) => d >= 0),
      from_time: range ? hhmm(range.open) : opens ? hhmm(single) : null,
      to_time: range ? hhmm(range.close) : !opens ? hhmm(single) : null,
    };
  }
  if (/(מחיר|תעלה|תוריד|עולה)/.test(t) && svc && num) return { ...base, action: 'set_price', service_name: svc.name, price: Number(num) };
  if (/(לוקח|משך|דקות)/.test(t) && svc) return { ...base, action: 'set_duration', service_name: svc.name, duration: Number(num) || null };
  if (/(תוסיף|הוסף|שירות חדש)/.test(t)) {
    const parsed = parseServiceList(t.replace(/(תוסיף|הוסף|שירות חדש|שירות)/g, ''))[0];
    return { ...base, action: 'add_service', service_name: parsed?.name || null, price: parsed?.price ?? null };
  }
  if (/(תוריד את|תמחק|הסר)/.test(t) && svc) return { ...base, action: 'remove_service', service_name: svc.name };
  if (/(מה יש לי|מי מגיע|כמה תורים|תורים ל|התורים)/.test(t)) return { ...base, action: 'agenda', date: parseDate(t, today) || today };
  if (/(להסתיר|תסתיר).*(מחיר)/.test(t)) return { ...base, action: 'hide_prices' };
  if (/(להציג|תציג).*(מחיר)/.test(t)) return { ...base, action: 'show_prices' };
  if (/(לוח|ניהול|דשבורד)/.test(t)) return { ...base, action: 'dashboard' };
  if (/(יומן|גוגל|calendar)/i.test(t)) return { ...base, action: 'calendar' };
  if (/(אתר|כפתור|קוד)/.test(t)) return { ...base, action: 'widget' };
  if (/(קישור|לינק|אינסטגרם)/.test(t)) return { ...base, action: 'link' };
  if (/(עזרה|help|מה אפשר|תפריט)/i.test(t)) return { ...base, action: 'help' };
  return { ...base, action: 'other' };
}

export { parseHoursRange, parseWeekdays };
