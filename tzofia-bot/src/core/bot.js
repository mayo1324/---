// מנוע השיחה. לא תלוי בוואטסאפ ולא במסד נתונים: מקבל הודעה נכנסת ומחזיר רשימת הודעות לשליחה.
// כל הודעה ללקוח מסתיימת ב-3 כפתורים שממשיכים את השיחה.

import { defaultBusiness, formatPrice, getPackage, packagesOf } from './business.js';
import { NODES, buttonFor, INTENT_IDS, RELATED_TOPICS, topicOf } from './content.js';
import { matchIntent, wantsToBookNow, looksLikeQuestion } from './intent.js';
import { normalize } from './text.js';
import {
  parseDate, parseTime, todayIn, addDays, daysBetween, formatDate, inlineDate, shiftTime, israelParts,
} from './dates.js';
import { renderTemplate, TEMPLATES } from './templates.js';

const ACTIVE = ['pending_availability', 'awaiting_terms', 'awaiting_deposit'];
const MIN_INTENT_SCORE = 1.5;

export function displayPhone(phone) {
  const digits = String(phone).replace(/\D/g, '');
  return digits.startsWith('972') ? `0${digits.slice(3)}` : digits;
}

export function wazeQuery(location) {
  return `q=${encodeURIComponent(location)}&navigate=yes`;
}

// שני סוגי צילום: ברית והריון. אותה שאלה ("כמה זה עולה?", "מה ללבוש?") מקבלת תשובה לפי הצילום
// שהלקוח שואל עליו: לפי מה שכתב בהודעה, ואם לא כתב, לפי מה שדיברו עליו קודם.
export const BRIT_TO_PREG = {
  packages: 'preg_packages', pkg_diff: 'preg_diff', pkg_basic: 'preg_short', pkg_extended: 'preg_extended',
  extra_hour: 'preg_extra', prepare: 'preg_prepare', where_shoot: 'preg_where', shoot_flow: 'preg_flow',
};
const PREG_TO_BRIT = Object.fromEntries(Object.entries(BRIT_TO_PREG).map(([a, b]) => [b, a]));
const PACKAGE_NODES = { pkg_basic: 'basic', pkg_extended: 'extended', preg_short: 'preg_short', preg_extended: 'preg_extended' };

// מילים שמסגירות על איזה צילום מדובר, גם בלי לכתוב "ברית" או "הריון".
export function detectService(text) {
  const n = normalize(text || '');
  if (/הריון|קצרה|שעה וחצי|1250|1450/.test(n)) return 'pregnancy';
  if (/ברית|בסיסית|שעתיים|3 שעות|שלוש שעות|1750|1950|אולם|טקס|סנדק|בית כנסת/.test(n)) return 'brit';
  return null;
}

const svcOf = (booking) => booking.service || 'brit';
const flowNode = (svc) => (svc === 'pregnancy' ? 'preg_flow' : 'shoot_flow');
const prepNode = (svc) => (svc === 'pregnancy' ? 'preg_prepare' : 'prepare');

export function createBot(options) {
  const {
    store,
    business = defaultBusiness,
    now = () => Date.now(),
    adminPhones = [],
    classify = null,
    morning = null,
    settings = {},
    log = () => {},
  } = options;

  const cfg = {
    followupAfterHours: 72,
    followupMaxAgeDays: 7,
    reviewAfterDays: 21,
    weeklySummaryWeekday: 0, // יום ראשון
    weeklySummaryHour: 9,
    ...settings,
  };

  const admins = new Set(adminPhones.map((p) => String(p).replace(/\D/g, '')));
  const isAdmin = (phone) => admins.has(String(phone).replace(/\D/g, ''));
  const adminTargets = () => [...admins];
  const B = business;
  const firstName = (name) => (String(name || '').trim().split(/\s+/)[0] || '').slice(0, 30);

  // ---------- בניית הודעות ----------

  function buttons(to, body, ids, meta = {}) {
    const unique = [...new Set(ids)].slice(0, 3);
    return { to, kind: 'buttons', body, buttons: unique.map((id) => (typeof id === 'string' ? buttonFor(id) : id)), meta };
  }

  function adminButtons(body, btns) {
    return adminTargets().map((to) => ({
      to, kind: 'buttons', body, buttons: btns, meta: { admin: true }, fallbackTemplate: adminAlert(body),
    }));
  }

  function adminText(body) {
    return adminTargets().map((to) => ({ to, kind: 'text', body, meta: { admin: true }, fallbackTemplate: adminAlert(body) }));
  }

  function adminAlert(body) {
    const firstLine = body.split('\n').find((l) => l.trim()) || 'עדכון';
    const clean = firstLine.replace(/\p{Extended_Pictographic}/gu, '').replace(/[.:]+$/, '').trim();
    return { name: 'admin_alert', params: [clean.slice(0, 60)] };
  }

  function template(to, name, params, { urlSuffix, url } = {}) {
    const tpl = TEMPLATES[name];
    const tplButtons = tpl.buttons.map((b) => {
      if (b.type === 'url') return { type: 'url', title: b.title, url: url || b.url.replace('{{1}}', urlSuffix || '') };
      return { type: 'quick_reply', id: b.id, title: b.title };
    });
    return {
      to,
      kind: 'template',
      template: { name, params, urlSuffix: urlSuffix || null },
      body: renderTemplate(name, params),
      buttons: tplButtons,
      meta: { scheduled: name },
    };
  }

  // ---------- שיחה ----------

  function loadConversation(phone, name, t) {
    let conv = store.getConversation(phone);
    if (!conv) {
      conv = {
        phone, name: name || '', state: 'idle', draft: {}, firstSeenAt: t, lastInboundAt: t,
        lastNodeId: null, misses: 0, followupSentAt: null, humanRequestedAt: null,
      };
      store.logEvent('lead', { phone }, t);
    }
    if (name) conv.name = name;
    return conv;
  }

  function activeBooking(phone) {
    return store
      .listBookings()
      .filter((b) => b.phone === phone && ACTIVE.includes(b.status))
      .sort((a, b) => b.createdAt - a.createdAt)[0] || null;
  }

  function inBookingFlow(conv) {
    return conv.state.startsWith('awaiting_');
  }

  // מתאים את הצומת לסוג הצילום שהלקוח מדבר עליו.
  function serviceNode(conv, id, text) {
    const said = text ? detectService(text) : null;
    const svc = said || conv.service;
    if (svc === 'pregnancy' && BRIT_TO_PREG[id]) return BRIT_TO_PREG[id];
    if (said === 'brit' && PREG_TO_BRIT[id]) return PREG_TO_BRIT[id];
    if (id === 'prices' && said === 'pregnancy') return 'preg_packages';
    if (id === 'prices' && said === 'brit') return 'packages';
    return id;
  }

  function answerNode(conv, id) {
    const node = NODES[id];
    conv.lastNodeId = id;
    if (node.topic === 'pregnancy') conv.service = 'pregnancy';
    else if (BRIT_TO_PREG[id] || id === 'travel') conv.service = 'brit';
    if (PACKAGE_NODES[id]) conv.lastPackage = PACKAGE_NODES[id];
    const isBook = (f) => f === 'book' || f === 'book_preg';
    let follow = [...node.followups];
    if (inBookingFlow(conv)) {
      follow = follow.filter((f) => !isBook(f) && f !== 'resume').slice(0, 2);
      follow.push('resume');
    } else if (activeBooking(conv.phone)) {
      follow = follow.map((f) => (isBook(f) ? 'book_info' : f));
      const allowed = RELATED_TOPICS[node.topic];
      const extra = ['book_info', 'payment', 'what_get', 'about', 'prices'].filter((f) => f !== id && allowed.includes(topicOf(f)));
      if (new Set(follow).size < 3) follow = [...new Set([...follow, ...extra])].slice(0, 3);
    }
    return [buttons(conv.phone, node.answer(B), follow, { type: 'answer', nodeId: id })];
  }

  function handleHuman(conv, t) {
    conv.humanRequestedAt = t;
    store.logEvent('human_request', { phone: conv.phone }, t);
    const out = answerNode(conv, 'human');
    const who = conv.name ? `${conv.name} (${displayPhone(conv.phone)})` : displayPhone(conv.phone);
    const about = conv.service ? ` (שאל/ה על ${B.services[conv.service].label})` : '';
    out.push(...adminText(`🙋 ${who} ביקש/ה לדבר איתך${about}.\nאפשר לענות ישירות כאן: https://wa.me/${conv.phone}`));
    return out;
  }

  // ---------- תהליך הזמנה ----------

  const pkgButton = (id) => {
    const pkg = getPackage(B, id);
    return { id: `pkg:${id}`, title: `${pkg.name} · ${pkg.duration}` };
  };

  function askStep(conv, error) {
    const d = conv.draft;
    const to = conv.phone;
    const preg = d.service === 'pregnancy';
    if (d.service === undefined) {
      conv.state = 'awaiting_service';
      const body = error ? 'אפשר לבחור בכפתורים למטה: צילום ברית או צילומי הריון. 👇' : 'בשמחה! איזה צילום תרצו לתאם?';
      return [buttons(to, body, [{ id: 'svc:brit', title: 'צילום ברית' }, { id: 'svc:pregnancy', title: 'צילומי הריון' }, 'human'], { type: 'prompt', step: 'service' })];
    }
    if (d.date === undefined) {
      conv.state = 'awaiting_date';
      const question = preg ? 'איזה תאריך מתאים לכם לצילומים?' : 'מה תאריך הברית?';
      const body = error === 'past'
        ? `התאריך הזה כבר עבר. ${question} 📅`
        : error
          ? 'לא הצלחתי להבין את התאריך. אפשר לכתוב אותו כך: 14/1.'
          : `בשמחה, ${question} 📅 אפשר לכתוב למשל 14/1.`;
      return [buttons(to, body, [{ id: 'date_unknown', title: 'עוד לא ידוע' }, preg ? 'preg_packages' : 'packages', 'human'], { type: 'prompt', step: 'date' })];
    }
    if (d.packageId === undefined) {
      conv.state = 'awaiting_package';
      const body = error
        ? 'אפשר לבחור חבילה בכפתורים למטה. 👇'
        : `רשמתי את ${inlineDate(d.date)}. איזו חבילה מתאימה לכם?`;
      const pkgs = packagesOf(B, d.service).map((pk) => pkgButton(pk.id));
      return [buttons(to, body, [...pkgs, preg ? 'preg_diff' : 'pkg_diff'], { type: 'prompt', step: 'package' })];
    }
    if (d.time === undefined) {
      conv.state = 'awaiting_time';
      const body = error
        ? `לא הצלחתי להבין את השעה. אפשר לכתוב אותה כך: ${preg ? '17:00' : '10:30'}.`
        : preg
          ? 'באיזו שעה נוח לכם להתחיל? אפשר לכתוב למשל 17:00.'
          : 'באיזו שעה מתחיל האירוע? אפשר לכתוב למשל 10:30.';
      return [buttons(to, body, [{ id: 'time_unknown', title: 'עוד לא ידוע' }, flowNode(d.service), 'human'], { type: 'prompt', step: 'time' })];
    }
    if (d.location === undefined) {
      conv.state = 'awaiting_location';
      const body = preg
        ? (error ? 'אפשר לכתוב עיר או מקום, למשל: ירושלים.' : 'באיזה אזור תרצו לצלם? אפשר לכתוב עיר או מקום.')
        : (error ? 'אפשר לכתוב את שם האולם והעיר, למשל: אולם הגן, ירושלים.' : 'איפה מתקיים האירוע? אפשר לכתוב את שם האולם והעיר.');
      return [buttons(to, body, [{ id: 'loc_unknown', title: 'עוד לא סגור' }, preg ? 'preg_where' : 'travel', 'human'], { type: 'prompt', step: 'location' })];
    }
    if (d.fullName === undefined) {
      conv.state = 'awaiting_name';
      const body = error ? 'אפשר לכתוב שם פרטי ושם משפחה, למשל: דנה כהן.' : 'ועל איזה שם לרשום את ההזמנה?';
      const first = conv.name ? { id: 'name_profile', title: 'השם שלי בוואטסאפ' } : 'payment';
      return [buttons(to, body, [first, { id: 'book_restart', title: 'להתחיל מחדש' }, 'human'], { type: 'prompt', step: 'name' })];
    }
    return null;
  }

  // ברירת המחדל להזמנה: סוג הצילום והחבילה שהלקוח כבר דיבר עליהם.
  function presetFor(conv, service = conv.service) {
    const preset = {};
    if (service) preset.service = service;
    const pkg = conv.lastPackage ? getPackage(B, conv.lastPackage) : null;
    if (pkg && pkg.service === service) preset.packageId = pkg.id;
    return preset;
  }

  function startBooking(conv, t, preset = {}) {
    const existing = activeBooking(conv.phone);
    if (existing) return bookingStatus(conv, existing);
    conv.draft = { ...preset };
    if (conv.draft.packageId) conv.draft.service = getPackage(B, conv.draft.packageId).service;
    if (!conv.draft.service) delete conv.draft.service;
    else conv.service = conv.draft.service;
    if (conv.draft.date && conv.draft.date < todayIn(t)) delete conv.draft.date;
    return continueBooking(conv, t);
  }

  function continueBooking(conv, t) {
    const ask = askStep(conv);
    if (ask) return ask;
    return submitBooking(conv, t);
  }

  function submitBooking(conv, t) {
    const d = conv.draft;
    const pkg = getPackage(B, d.packageId);
    const booking = {
      phone: conv.phone,
      fullName: d.fullName,
      date: d.date,
      time: d.time,
      packageId: d.packageId,
      service: d.service,
      location: d.location,
      status: 'pending_availability',
      createdAt: t,
      sent: {},
    };
    const id = store.createBooking(booking);
    store.logEvent('booking_request', { id, phone: conv.phone }, t);
    conv.state = 'idle';
    conv.draft = {};
    const out = [
      buttons(
        conv.phone,
        `תודה, ${firstName(d.fullName)}! ביקשתי מ${B.photographerName} לבדוק את ${inlineDate(d.date)}, ואחזור אליכם ברגע שתענה. ⏳`,
        ['payment', flowNode(d.service), 'what_get'],
        { type: 'notice', bookingId: id },
      ),
    ];
    const lines = [
      `📅 בקשה חדשה ל${B.services[d.service].admin}`,
      '',
      `שם: ${d.fullName}`,
      `טלפון: ${displayPhone(conv.phone)}`,
      `תאריך: ${formatDate(d.date)}`,
      `${d.service === 'pregnancy' ? 'שעה' : 'שעת האירוע'}: ${d.time || 'עוד לא ידועה'}`,
      `${d.service === 'pregnancy' ? 'אזור' : 'מקום'}: ${d.location || 'עוד לא ידוע'}`,
      `חבילה: ${pkg.name}, ${pkg.duration} (${formatPrice(pkg.price)})`,
      '',
      'התאריך פנוי?',
    ];
    out.push(...adminButtons(lines.join('\n'), [
      { id: `avail_yes:${id}`, title: '✅ פנוי' },
      { id: `avail_no:${id}`, title: '❌ תפוס' },
      { id: `avail_call:${id}`, title: '📞 אחזור אליהם' },
    ]));
    return out;
  }

  function termsMessage(booking) {
    const lines = [
      `חדשות טובות, ${inlineDate(booking.date)} פנוי! 🎉 כדי לשמור אותו, אשמח שתאשרו את תנאי ההזמנה:`,
      '',
      `• מקדמה של ${formatPrice(B.deposit)} שומרת את התאריך, והיא יורדת מהמחיר הכולל.`,
      `• את היתרה משלמים ביום הצילומים, ב${B.balanceMethods}.`,
      svcOf(booking) === 'pregnancy'
        ? `• חצי שעה נוספת עולה ${formatPrice(B.pregnancyExtraHalfHourPrice)}, והמחיר כולל נסיעות.`
        : `• שעה נוספת עולה ${formatPrice(B.extraHourPrice)}, ונסיעה של יותר משעה עולה ${formatPrice(B.travelFee)}.`,
      `• נמסרות תמונות ערוכות בלבד, תוך ${B.deliveryBusinessDays} ימי עסקים.`,
      '• את התמונות צריך להוריד ולגבות תוך שבועיים מקבלת הקישור.',
    ];
    return buttons(
      booking.phone,
      lines.join('\n'),
      [{ id: `terms_ok:${booking.id}`, title: 'מאשרים את התנאים' }, 'payment', 'human'],
      { type: 'terms', long: true, bookingId: booking.id },
    );
  }

  function depositRequest(booking) {
    const how = B.depositInstructions
      ? `נשאר רק להעביר מקדמה של ${formatPrice(B.deposit)} ${B.depositInstructions}.`
      : `נשאר רק להעביר מקדמה של ${formatPrice(B.deposit)}, ו${B.photographerName} תשלח לכם את פרטי ההעברה.`;
    return buttons(booking.phone, `${how} ברגע שהמקדמה תגיע, התאריך שמור לכם.`, ['balance', flowNode(svcOf(booking)), 'what_get'], {
      type: 'notice', bookingId: booking.id,
    });
  }

  function bookingStatus(conv, booking) {
    if (booking.status === 'awaiting_terms') return [termsMessage(booking)];
    if (booking.status === 'awaiting_deposit') {
      return [buttons(conv.phone, `${inlineDate(booking.date)} מחכה לכם, ונשאר רק להעביר מקדמה של ${formatPrice(B.deposit)}. 🙂`, ['payment', 'balance', 'human'], { type: 'notice' })];
    }
    return [buttons(conv.phone, `הבקשה ל${inlineDate(booking.date)} כבר אצל ${B.photographerName}, ואחזור אליכם ברגע שתענה. ⏳`, ['payment', flowNode(svcOf(booking)), 'human'], { type: 'notice' })];
  }

  function validName(text) {
    const v = text.trim();
    if (v.length < 2 || v.length > 40) return false;
    if (!/\p{L}/u.test(v) || /\d/.test(v)) return false;
    if (v.split(/\s+/).length > 5) return false;
    return !looksLikeQuestion(v);
  }

  // טקסט חופשי בזמן שהבוט מחכה לפרט מסוים בהזמנה.
  async function bookingText(conv, text, t) {
    const d = conv.draft;
    const intent = matchIntent(text);
    const strongQuestion = intent && intent.score >= MIN_INTENT_SCORE && looksLikeQuestion(text);

    if (conv.state === 'awaiting_service') {
      const svc = detectService(text);
      if (svc) {
        d.service = svc;
        conv.service = svc;
        // "כמה עולה צילומי הריון?" באמצע: עונים על השאלה, והכפתור "להמשיך בהזמנה" ממשיך מהשלב הבא.
        if (strongQuestion && intent.id !== 'book_info') return answerNode(conv, serviceNode(conv, intent.id, text));
        return continueBooking(conv, t);
      }
    } else if (conv.state === 'awaiting_date') {
      const date = parseDate(text, t);
      if (date) {
        if (date < todayIn(t)) return askStep(conv, 'past');
        d.date = date;
        return continueBooking(conv, t);
      }
    } else if (conv.state === 'awaiting_package') {
      const n = normalize(text);
      if (d.service === 'pregnancy') {
        if (/מורחב|וחצי|1450|120|ארוכה|גדולה/.test(n)) { d.packageId = 'preg_extended'; return continueBooking(conv, t); }
        if (/קצרה|קצר|1250|80|קטנה|שעה אחת/.test(n)) { d.packageId = 'preg_short'; return continueBooking(conv, t); }
      } else {
        if (/בסיס|שעתיים|קטנה|1750/.test(n)) { d.packageId = 'basic'; return continueBooking(conv, t); }
        if (/מורחב|שלוש|3 שעות|גדולה|1950/.test(n)) { d.packageId = 'extended'; return continueBooking(conv, t); }
      }
    } else if (conv.state === 'awaiting_time') {
      if (!strongQuestion) {
        const time = parseTime(text);
        if (time) { d.time = time; return continueBooking(conv, t); }
        if (/לא יודע|לא ידוע|עוד לא|לא בטוח|לא סגור/.test(normalize(text))) { d.time = null; return continueBooking(conv, t); }
      }
    } else if (conv.state === 'awaiting_location') {
      if (!strongQuestion && text.trim().length >= 2 && text.trim().length <= 120) {
        if (/^(לא יודע|לא ידוע|עוד לא|לא בטוח|עוד לא סגור|לא סגור)/.test(normalize(text))) d.location = null;
        else d.location = text.trim().replace(/\s+/g, ' ');
        return continueBooking(conv, t);
      }
    } else if (conv.state === 'awaiting_name') {
      if (validName(text)) { d.fullName = text.trim().replace(/\s+/g, ' '); return continueBooking(conv, t); }
    }

    // "רוצים להזמין" באמצע הזמנה: פשוט ממשיכים מאותו שלב.
    if (wantsToBookNow(text) || intent?.id === 'book_info') return askStep(conv);
    if (intent && intent.score >= MIN_INTENT_SCORE) {
      if (intent.id === 'human') return handleHuman(conv, t);
      return answerNode(conv, serviceNode(conv, intent.id, text));
    }
    return askStep(conv, 'invalid');
  }

  // ---------- כפתורים ----------

  async function customerButton(conv, id, t) {
    if (id === 'book') return startBooking(conv, t, presetFor(conv));
    if (id === 'book_preg') return startBooking(conv, t, presetFor(conv, 'pregnancy'));
    if (id.startsWith('svc:')) {
      const svc = id.slice(4);
      if (!B.services[svc]) return answerNode(conv, 'fallback');
      if (conv.state === 'awaiting_service') { conv.draft.service = svc; conv.service = svc; return continueBooking(conv, t); }
      if (inBookingFlow(conv)) return askStep(conv);
      return startBooking(conv, t, presetFor(conv, svc));
    }
    if (id === 'resume') return inBookingFlow(conv) ? askStep(conv) : answerNode(conv, 'book_info');
    if (id === 'date_unknown') {
      conv.state = 'idle';
      conv.draft = {};
      return [buttons(conv.phone, 'אין בעיה, אפשר לכתוב לי ברגע שהתאריך ידוע. 🙂 בינתיים אפשר לשאול כל שאלה.', ['prices', 'what_get', 'payment'], { type: 'notice' })];
    }
    if (id === 'time_unknown' && conv.state === 'awaiting_time') { conv.draft.time = null; return continueBooking(conv, t); }
    if (id === 'loc_unknown' && conv.state === 'awaiting_location') { conv.draft.location = null; return continueBooking(conv, t); }
    if (id === 'name_profile' && conv.state === 'awaiting_name' && conv.name) {
      conv.draft.fullName = conv.name;
      return continueBooking(conv, t);
    }
    if (id === 'book_restart') return startBooking(conv, t);
    if (id.startsWith('pkg:')) {
      const pkgId = id.slice(4);
      const pkg = getPackage(B, pkgId);
      if (!pkg) return answerNode(conv, 'fallback');
      conv.lastPackage = pkgId;
      conv.service = pkg.service;
      if (inBookingFlow(conv)) {
        conv.draft.packageId = pkgId;
        if (conv.draft.service !== pkg.service) { conv.draft.service = pkg.service; }
        return continueBooking(conv, t);
      }
      return startBooking(conv, t, { packageId: pkgId });
    }
    if (id.startsWith('terms_ok:')) {
      const booking = store.getBooking(id.split(':')[1]);
      if (!booking || booking.phone !== conv.phone) return answerNode(conv, 'fallback');
      if (booking.status !== 'awaiting_terms') return bookingStatusAfterTerms(conv, booking);
      const updated = store.updateBooking(booking.id, { status: 'awaiting_deposit', termsAcceptedAt: t });
      store.logEvent('terms_accepted', { id: booking.id }, t);
      const out = [depositRequest(updated)];
      const note = B.depositInstructions ? '' : `\nצריך לשלוח ל${firstName(updated.fullName)} את פרטי ההעברה.`;
      out.push(...adminButtons(
        `✍️ ${updated.fullName} אישר/ה את התנאים ל${inlineDate(updated.date)}.\nממתינים למקדמה של ${formatPrice(B.deposit)}.${note}`,
        [{ id: `deposit_ok:${updated.id}`, title: '💰 המקדמה התקבלה' }],
      ));
      return out;
    }
    if (id === 'human') return handleHuman(conv, t);
    if (NODES[id]) return answerNode(conv, id);
    return answerNode(conv, 'fallback');
  }

  function bookingStatusAfterTerms(conv, booking) {
    if (ACTIVE.includes(booking.status)) return bookingStatus(conv, booking);
    if (booking.status === 'confirmed') {
      return [buttons(conv.phone, `${inlineDate(booking.date)} כבר שמור לכם. 🎉`, [flowNode(svcOf(booking)), prepNode(svcOf(booking)), 'what_get'], { type: 'notice' })];
    }
    return answerNode(conv, 'book_info');
  }

  // ---------- טקסט חופשי ----------

  async function customerText(conv, text, t) {
    if (inBookingFlow(conv)) return bookingText(conv, text, t);

    const date = parseDate(text, t);
    const intent = matchIntent(text);
    if (wantsToBookNow(text) || (date && /\d|מחר|ינואר|פברואר|מרץ|אפריל|מאי|יוני|יולי|אוגוסט|ספטמבר|אוקטובר|נובמבר|דצמבר/.test(text) && (!intent || ['book_info', 'prices', 'packages', 'preg_packages'].includes(intent.id)))) {
      const preset = presetFor(conv, detectService(text) || conv.service);
      return startBooking(conv, t, date ? { ...preset, date } : preset);
    }
    if (intent && intent.score >= MIN_INTENT_SCORE) {
      conv.misses = 0;
      if (intent.id === 'human') return handleHuman(conv, t);
      return answerNode(conv, serviceNode(conv, intent.id, text));
    }
    if (classify) {
      try {
        const id = await classify(text);
        if (id && INTENT_IDS.includes(id)) {
          conv.misses = 0;
          if (id === 'human') return handleHuman(conv, t);
          return answerNode(conv, serviceNode(conv, id, text));
        }
      } catch (err) {
        log('classify_error', String(err?.message || err));
      }
    }
    conv.misses = (conv.misses || 0) + 1;
    store.logEvent('unknown_question', { phone: conv.phone, text }, t);
    return answerNode(conv, 'fallback');
  }

  async function handleCustomer(msg, t) {
    const conv = loadConversation(msg.from, msg.name, t);
    conv.lastInboundAt = t;
    let out;
    if (msg.buttonId) out = await customerButton(conv, msg.buttonId, t);
    else if (msg.text && msg.text.trim()) out = await customerText(conv, msg.text, t);
    else out = answerNode(conv, 'fallback'); // תמונה, הקלטה וכו'
    store.saveConversation(conv);
    return out;
  }

  // ---------- הצלמת ----------

  async function adminButton(id, t) {
    const [action, rawId] = id.split(':');
    const booking = rawId ? store.getBooking(rawId) : null;
    if (!booking) return adminText('לא מצאתי את ההזמנה הזו. כתבי "ממתינים" כדי לראות מה פתוח.');
    const name = firstName(booking.fullName);

    if (action === 'avail_yes' || action === 'avail_no' || action === 'avail_call') {
      if (booking.status !== 'pending_availability') {
        return adminText(`הבקשה של ${booking.fullName} כבר טופלה.`);
      }
      if (action === 'avail_yes') {
        const updated = store.updateBooking(booking.id, { status: 'awaiting_terms', availabilityAt: t });
        store.logEvent('available', { id: booking.id }, t);
        return [termsMessage(updated), ...adminText(`מעולה! שלחתי ל${name} את תנאי ההזמנה, ואחרי האישור אבקש את המקדמה.`)];
      }
      if (action === 'avail_no') {
        store.updateBooking(booking.id, { status: 'unavailable', availabilityAt: t });
        store.logEvent('unavailable', { id: booking.id }, t);
        return [
          buttons(booking.phone, `מצטערים, ${B.photographerName} כבר תפוסה ב${inlineDate(booking.date)}. 😔 אם תרצו לבדוק תאריך אחר או לשאול משהו, אני כאן.`, [{ id: 'book', title: 'לבדוק תאריך אחר' }, 'human', 'prices'], { type: 'notice' }),
          ...adminText(`עדכנתי את ${name} שהתאריך תפוס.`),
        ];
      }
      store.updateBooking(booking.id, { status: 'photographer_contact', availabilityAt: t });
      return [
        buttons(booking.phone, `${B.photographerName} תיצור איתכם קשר בקרוב לגבי ${inlineDate(booking.date)}. 🙏`, ['payment', flowNode(svcOf(booking)), 'what_get'], { type: 'notice' }),
        ...adminText(`עדכנתי את ${name} שתחזרי אליהם.\nאפשר לכתוב להם כאן: https://wa.me/${booking.phone}`),
      ];
    }

    if (action === 'deposit_ok') {
      if (booking.status === 'confirmed') return adminText(`המקדמה של ${booking.fullName} כבר רשומה.`);
      if (!['awaiting_deposit', 'awaiting_terms', 'photographer_contact'].includes(booking.status)) {
        return adminText(`אי אפשר לרשום מקדמה להזמנה במצב הזה (${booking.status}).`);
      }
      let receipt = null;
      let receiptError = null;
      if (morning) {
        try {
          receipt = await morning.createDepositReceipt({ booking, business: B });
        } catch (err) {
          receiptError = String(err?.message || err);
          log('morning_error', receiptError);
        }
      }
      store.updateBooking(booking.id, { status: 'confirmed', depositAt: t, receipt });
      store.logEvent('deposit', { id: booking.id, amount: B.deposit }, t);
      const second = receipt?.url ? ` הקבלה מחכה לכם כאן: ${receipt.url}` : '';
      const out = [
        buttons(booking.phone, `המקדמה התקבלה, ו${inlineDate(booking.date)} שמור לכם! 🎉${second}`, [prepNode(svcOf(booking)), flowNode(svcOf(booking)), 'what_get'], { type: 'notice' }),
      ];
      let adminNote = `✅ רשמתי את המקדמה של ${booking.fullName}, והתאריך שמור.`;
      if (receipt) adminNote += `\nקבלה מספר ${receipt.number} הופקה במורנינג ונשלחה ללקוח.`;
      else if (receiptError) adminNote += `\n⚠️ לא הצלחתי להפיק קבלה במורנינג: ${receiptError}`;
      else adminNote += '\nהחיבור למורנינג עוד לא מוגדר, אז לא הופקה קבלה.';
      out.push(...adminText(adminNote));
      return out;
    }
    return adminText('לא הבנתי את הפעולה. כתבי "עזרה" כדי לראות מה אפשר לעשות.');
  }

  function upcomingLines(t, days) {
    const today = todayIn(t);
    const end = addDays(today, days);
    return store
      .listBookings()
      .filter((b) => b.status === 'confirmed' && b.date >= today && b.date <= end)
      .sort((a, b) => (a.date + (a.time || '')).localeCompare(b.date + (b.time || '')))
      .map((b) => `• ${formatDate(b.date)}${b.time ? `, ${b.time}` : ''}: ${b.fullName}${b.location ? `, ${b.location}` : ''} (${svcOf(b) === 'pregnancy' ? 'הריון' : 'ברית'}, ${getPackage(B, b.packageId).name})`);
  }

  function weeklySummary(t) {
    const since = t - 7 * 86400000;
    const events = store.listEvents(since);
    const count = (type) => events.filter((e) => e.type === type).length;
    const deposits = count('deposit');
    const bookings = store.listBookings();
    const pendingAvail = bookings.filter((b) => b.status === 'pending_availability');
    const pendingDeposit = bookings.filter((b) => b.status === 'awaiting_deposit' || b.status === 'awaiting_terms');
    const upcoming = upcomingLines(t, 7);
    const lines = [
      '📊 סיכום שבועי',
      '',
      'צילומים בשבוע הקרוב:',
      ...(upcoming.length ? upcoming : ['אין צילומים מתוכננים.']),
      '',
      `פניות חדשות השבוע: ${count('lead')}`,
      `בקשות הזמנה: ${count('booking_request')}`,
      `מקדמות שהתקבלו: ${deposits} (${formatPrice(deposits * B.deposit)})`,
      '',
      `ממתינים לתשובה ממך: ${pendingAvail.length}`,
      `ממתינים למקדמה: ${pendingDeposit.length}${pendingDeposit.length ? ` (${pendingDeposit.map((b) => b.fullName).join(', ')})` : ''}`,
    ];
    const unknown = events.filter((e) => e.type === 'unknown_question').slice(-5);
    if (unknown.length) {
      lines.push('', 'שאלות שלא ידעתי לענות עליהן:', ...unknown.map((e) => `• ${String(e.data.text).slice(0, 80)}`));
    }
    return lines.join('\n');
  }

  async function adminCommand(text, t) {
    const n = normalize(text);
    if (/סיכום/.test(n)) return adminText(weeklySummary(t));
    if (/צילומים|הזמנות|לוח|יומן/.test(n)) {
      const lines = upcomingLines(t, 60);
      return adminText(lines.length ? `📅 הצילומים הקרובים:\n${lines.join('\n')}` : 'אין צילומים שמורים בחודשיים הקרובים.');
    }
    if (/ממתינ|פתוח/.test(n)) {
      const open = store.listBookings().filter((b) => ['pending_availability', 'awaiting_terms', 'awaiting_deposit'].includes(b.status));
      if (!open.length) return adminText('אין בקשות פתוחות. 👌');
      const out = [];
      for (const b of open) {
        const head = `${b.fullName}, ${formatDate(b.date)}`;
        if (b.status === 'pending_availability') {
          out.push(...adminButtons(`📅 ממתין לתשובה ממך: ${head}.\nהתאריך פנוי?`, [
            { id: `avail_yes:${b.id}`, title: '✅ פנוי' },
            { id: `avail_no:${b.id}`, title: '❌ תפוס' },
            { id: `avail_call:${b.id}`, title: '📞 אחזור אליהם' },
          ]));
        } else if (b.status === 'awaiting_deposit') {
          out.push(...adminButtons(`💰 ממתין למקדמה: ${head}.`, [{ id: `deposit_ok:${b.id}`, title: '💰 המקדמה התקבלה' }]));
        } else {
          out.push(...adminButtons(`✍️ ממתין לאישור התנאים מהלקוח: ${head}.`, [{ id: `deposit_ok:${b.id}`, title: '💰 המקדמה התקבלה' }]));
        }
      }
      return out;
    }
    return adminText([
      'היי צופיה! 👋 אלה הפקודות שלי:',
      '• ממתינים: בקשות שמחכות לתשובה או למקדמה',
      '• צילומים: הצילומים השמורים בחודשיים הקרובים',
      '• סיכום: הסיכום השבועי, עכשיו',
      '',
      'כשמגיעה בקשה חדשה, אשלח לך אותה עם כפתורים: פנוי, תפוס או אחזור אליהם.',
    ].join('\n'));
  }

  async function handleAdmin(msg, t) {
    if (msg.buttonId) return adminButton(msg.buttonId, t);
    return adminCommand(msg.text || '', t);
  }

  async function handleInbound(msg) {
    const t = now();
    if (isAdmin(msg.from)) return handleAdmin(msg, t);
    return handleCustomer(msg, t);
  }

  // ---------- הודעות מתוזמנות ----------

  // לא שולחים ללקוחות בשבת, בשישי אחרי 14:00 ובשעות הלילה.
  function customerQuietTime(t) {
    const p = israelParts(t);
    if (p.hour < 9 || p.hour >= 21) return true;
    if (p.weekday === 5 && p.hour >= 14) return true;
    if (p.weekday === 6 && p.hour < 20) return true;
    return false;
  }

  function reminderHourFor(dayBeforeWeekday) {
    if (dayBeforeWeekday === 5) return 10;
    if (dayBeforeWeekday === 6) return 20;
    return 18;
  }

  function runScheduler() {
    const t = now();
    const p = israelParts(t);
    const today = p.date;
    const out = [];
    const quiet = customerQuietTime(t);

    for (const b of store.listBookings()) {
      if (b.status !== 'confirmed') continue;
      const sent = b.sent || {};
      const until = daysBetween(today, b.date);
      const conv = store.getConversation(b.phone);
      const hi = firstName(b.fullName) || firstName(conv?.name) || 'חברים';
      const mark = (key) => store.updateBooking(b.id, { sent: { ...sent, [key]: t } });

      const preg = svcOf(b) === 'pregnancy';
      if (!quiet && until === 2 && !sent.tips && p.hour >= 10) {
        out.push(template(b.phone, preg ? 'preg_tips' : 'shoot_tips', [hi]));
        mark('tips');
        continue;
      }
      if (!quiet && until === 1 && !sent.reminder && p.hour >= reminderHourFor(p.weekday)) {
        // בברית נפגשים חצי שעה לפני האירוע. בצילומי הריון נפגשים בשעה שנקבעה.
        const when = preg
          ? (b.time ? `ב־${b.time}` : 'בשעה שתיאמתם')
          : (b.time ? `ב־${shiftTime(b.time, -B.meetMinutesBefore)}` : 'חצי שעה לפני תחילת האירוע');
        const name = preg ? 'preg_reminder' : 'shoot_reminder';
        if (b.location) out.push(template(b.phone, name, [hi, when, b.location], { urlSuffix: wazeQuery(b.location) }));
        else out.push(template(b.phone, `${name}_noloc`, [hi, when]));
        mark('reminder');
        continue;
      }
      const after = daysBetween(b.date, today);
      if (!quiet && B.googleReviewUrl && after >= cfg.reviewAfterDays && after <= cfg.reviewAfterDays + 14 && !sent.review && p.hour >= 11) {
        out.push(template(b.phone, 'review_request', [hi], { url: B.googleReviewUrl }));
        mark('review');
        continue;
      }
      const [y, m, d] = b.date.split('-');
      const ny = Number(y) + 1;
      const leap = (ny % 4 === 0 && ny % 100 !== 0) || ny % 400 === 0;
      const anniversary = `${ny}-${m}-${m === '02' && d === '29' && !leap ? '28' : d}`;
      // "היום לפני שנה": נשלח רק ביום עצמו (בשבת זה יוצא במוצאי שבת).
      if (!preg && !quiet && today === anniversary && !sent.anniversary && p.hour >= 10) {
        out.push(template(b.phone, 'anniversary', [hi]));
        mark('anniversary');
      }
    }

    if (!quiet && p.hour >= 10) {
      const bookedPhones = new Set(store.listBookings().map((b) => b.phone));
      for (const conv of store.listConversations()) {
        if (isAdmin(conv.phone) || bookedPhones.has(conv.phone) || conv.followupSentAt || conv.humanRequestedAt) continue;
        const idleHours = (t - conv.lastInboundAt) / 3600000;
        if (idleHours < cfg.followupAfterHours || idleHours > cfg.followupMaxAgeDays * 24) continue;
        out.push(template(conv.phone, 'lead_followup', [firstName(conv.name) || 'חברים']));
        store.saveConversation({ ...conv, followupSentAt: t });
      }
    }

    if (p.weekday === cfg.weeklySummaryWeekday && p.hour >= cfg.weeklySummaryHour) {
      const key = `weekly:${today}`;
      if (!store.getMeta(key)) {
        store.setMeta(key, t);
        out.push(...adminText(weeklySummary(t)));
      }
    }
    return out;
  }

  return { handleInbound, runScheduler, weeklySummary, isAdmin };
}
