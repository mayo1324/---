// Owner conversation on the system number: guided setup, then settings
// changes in plain words, agenda questions and links. Ids start with "o:".

import { config } from '../config.js';
import { Business, Hours, Services, Closures, Appointments } from '../models.js';
import { extractServices, extractDurations, extractOwnerCommand, parseHoursRange, parseWeekdays } from '../ai.js';
import { send } from '../channels/whatsapp.js';
import { saveConv } from '../conversation.js';
import { BUSINESS_TYPES, suggestDuration, fmtDuration } from './defaults.js';
import { availableDays } from '../availability.js';
import { cancel } from '../booking.js';
import { authUrl, connectLink, isConnected } from '../calendar.js';
import {
  bookingLink, publicLink, dashboardLink, customerNumber, toCustomer,
} from '../notify.js';
import { notifyAdmin } from '../alerts.js';
import { dayTitle } from '../scheduler.js';
import { clock, localNow, fmtTime, fmtDay, fmtDayShort, addDays, HEB_DAYS, HEB_DAYS_SHORT } from '../time.js';

const ORDER = ['name', 'type', 'address', 'phone', 'days', 'hours', 'friday', 'services', 'durations', 'prices',
  'demo', 'whatsapp', 'calendar', 'website', 'test', 'done'];

export function widgetSnippet(biz) {
  return `<script src="${config.baseUrl}/w/${biz.code}.js" async></script>`;
}

export async function handleOwner(ctx) {
  const { conv, phone } = ctx;
  let biz = ctx.biz || Business.byOwner(phone);
  const reply = (msg) => send('system', phone, msg);
  conv.role = 'owner';
  conv.data ||= {};
  const save = () => { conv.business_id = biz?.id ?? null; saveConv(conv); };
  const text = (ctx.text || '').trim();
  const id = ctx.replyId || '';
  const today = localNow().date;

  if (!biz) {
    biz = Business.create(phone);
    save();
    return startOnboarding();
  }

  const inOnboarding = Boolean(biz.onboarding_step);
  const afterWhatsapp = () => (inOnboarding ? nextStep('whatsapp') : null);

  if (biz.onboarding_step) {
    if (id === 'o:restart' || /^(התחל מחדש|מההתחלה)$/.test(text)) return askStep(ORDER[0]);
    return answerStep(biz.onboarding_step);
  }

  return handleCommand();

  // ====================== onboarding ======================

  async function startOnboarding() {
    await reply({ type: 'text', text: 'היי! 👋 אני העוזר שיקבע תורים בשבילך.\nניקח 5 דקות להכיר, ומשם הלקוחות שלך קובעים לבד.' });
    return askStep('name');
  }

  function setStep(step, extra = {}) {
    biz = Business.update(biz.id, { onboarding_step: step, ...extra });
  }

  function nextStep(after) {
    let i = ORDER.indexOf(after) + 1;
    // Friday question only when Friday is a working day
    if (ORDER[i] === 'friday' && !Hours.list(biz.id).some((h) => h.weekday === 5)) i++;
    if (ORDER[i] === 'calendar' && !config.google.enabled) i++;
    return askStep(ORDER[i]);
  }

  async function askStep(step) {
    setStep(step);
    switch (step) {
      case 'name':
        return reply({ type: 'text', text: 'מה שם העסק? (כמו שהלקוחות מכירים אותו)' });
      case 'type':
        return reply({
          type: 'list', text: `נעים מאוד, ${biz.name}! איזה סוג עסק?`, button: 'סוג העסק',
          rows: BUSINESS_TYPES.map((t) => ({ id: `o:type:${t.id}`, title: t.title })),
        });
      case 'address':
        return reply({ type: 'buttons', text: 'מה הכתובת של העסק? (היא תופיע ללקוחות באישור התור)', buttons: [{ id: 'o:addr_skip', title: 'אין כתובת קבועה' }] });
      case 'phone':
        return reply({ type: 'buttons', text: 'איזה טלפון להציג ללקוחות?', buttons: [{ id: 'o:phone_same', title: 'המספר הזה' }] });
      case 'days':
        return reply({
          type: 'buttons', text: 'באיזה ימים העסק עובד?',
          buttons: [{ id: 'o:days:0-4', title: 'א׳ עד ה׳' }, { id: 'o:days:0-5', title: 'א׳ עד ו׳' }, { id: 'o:days:custom', title: 'אחר' }],
        });
      case 'hours':
        return reply({ type: 'text', text: 'ובאיזה שעות? כתוב שעת פתיחה וסגירה, למשל: 9 עד 19' });
      case 'friday':
        return reply({
          type: 'buttons', text: 'ובשישי? אותן שעות?',
          buttons: [{ id: 'o:fri:same', title: 'אותן שעות' }, { id: 'o:fri:diff', title: 'שעות אחרות' }],
        });
      case 'services':
        return reply({
          type: 'text',
          text: 'עכשיו השירותים והמחירים. כתוב הכל בהודעה אחת, למשל:\nתספורת 60, זקן 30, תספורת וזקן 80',
        });
      case 'durations': {
        const list = Services.list(biz.id);
        const lines = list.map((s) => `• ${s.name} – ${fmtDuration(s.duration)}`).join('\n');
        return reply({
          type: 'buttons',
          text: `כמה זמן בערך לוקח כל אחד? הכנתי הצעה:\n${lines}\n\n(ללקוחות זה לא מוצג, רק משמש לחישוב שעות פנויות)`,
          buttons: [{ id: 'o:dur_ok', title: 'מתאים ✓' }, { id: 'o:dur_fix', title: 'לתקן' }],
        });
      }
      case 'prices':
        return reply({
          type: 'buttons', text: 'להציג ללקוחות את המחירים?',
          buttons: [{ id: 'o:prices:yes', title: 'כן, להציג' }, { id: 'o:prices:no', title: 'לא להציג' }],
        });
      case 'demo':
        await sendDemo();
        return nextStep('demo');
      case 'whatsapp':
        return reply({
          type: 'buttons',
          text: 'עכשיו נחבר את הוואטסאפ של העסק, כדי שהלקוחות יקבעו מול המספר שהם כבר מכירים.\nיש לך וואטסאפ ביזנס?',
          buttons: [{ id: 'o:wa:business', title: 'כן, ביזנס' }, { id: 'o:wa:regular', title: 'וואטסאפ רגיל' }, { id: 'o:wa:keep', title: 'לא לגעת במספר' }],
        });
      case 'calendar': {
        const link = connectLink(biz);
        return reply({
          type: 'buttons',
          text: `📆 חיבור יומן גוגל: כל תור ייכנס אוטומטית ליומן שלך, ופגישות פרטיות שתכניס ליומן יחסמו את השעות האלה.\n\nלחץ כאן, בחר את חשבון הגוגל שלך ואשר:\n${link}`,
          buttons: [{ id: 'o:cal_done', title: 'חיברתי ✓' }, { id: 'o:cal_skip', title: 'דלג' }],
        });
      }
      case 'website':
        return reply({
          type: 'list', text: 'אפשר להוסיף לאתר שלך כפתור "קביעת תור" שפותח את הוואטסאפ. איזה אתר יש לך?', button: 'סוג האתר',
          rows: [
            { id: 'o:site:wix', title: 'Wix' }, { id: 'o:site:wordpress', title: 'WordPress' },
            { id: 'o:site:shopify', title: 'Shopify' }, { id: 'o:site:other', title: 'אחר / בנה לי מתכנת' },
            { id: 'o:site:none', title: 'אין לי אתר' },
          ],
        });
      case 'test': {
        const num = customerNumber(biz);
        return reply({
          type: 'buttons',
          text: `🧪 בוא נבדוק שהכל עובד: שלח הודעה כאילו אתה לקוח, למשל "יש תור מחר?".\nלחץ כאן כדי לפתוח את השיחה:\n${bookingLink(biz)}\n\n(המספר: +${num})`,
          buttons: [{ id: 'o:test_ok', title: 'עבד ✓' }, { id: 'o:test_skip', title: 'דלג' }],
        });
      }
      case 'done':
        return finishOnboarding();
      default:
        return null;
    }
  }

  async function answerStep(step) {
    switch (step) {
      case 'welcome':
        return startOnboarding();
      case 'name': {
        if (!text || text.length > 60) return reply({ type: 'text', text: 'רק השם של העסק בבקשה 🙂' });
        setStep('name', { name: text });
        return nextStep('name');
      }
      case 'type': {
        const t = id.startsWith('o:type:') ? id.slice(7) : BUSINESS_TYPES.find((x) => text && x.title.includes(text))?.id;
        setStep('type', { business_type: t || 'other' });
        return nextStep('type');
      }
      case 'address': {
        if (id === 'o:addr_skip') { setStep('address', { address: null }); return nextStep('address'); }
        if (!text) return askStep('address');
        setStep('address', { address: text });
        return nextStep('address');
      }
      case 'phone': {
        let p = id === 'o:phone_same' ? phone : text.replace(/[^\d+]/g, '');
        if (!id && p.replace(/\D/g, '').length < 9) return reply({ type: 'text', text: 'לא הצלחתי לקרוא את המספר. נסה שוב, למשל 050-1234567' });
        if (p.startsWith('0')) p = `972${p.slice(1)}`;
        setStep('phone', { phone: p.replace(/\D/g, '') });
        return nextStep('phone');
      }
      case 'days': {
        let days = null;
        if (id === 'o:days:0-4') days = [0, 1, 2, 3, 4];
        else if (id === 'o:days:0-5') days = [0, 1, 2, 3, 4, 5];
        else if (id === 'o:days:custom') return reply({ type: 'text', text: 'כתוב את הימים, למשל: א, ג, ה או ראשון עד רביעי' });
        else days = parseWeekdays(text);
        if (!days?.length) return reply({ type: 'text', text: 'לא הבנתי אילו ימים 🤔 נסה למשל: א עד ה' });
        conv.data.days = days; save();
        return nextStep('days');
      }
      case 'hours': {
        const r = parseHoursRange(text);
        if (!r) return reply({ type: 'text', text: 'לא הבנתי 🤔 כתוב למשל: 9 עד 19, או 09:00-19:00' });
        const days = conv.data.days || [0, 1, 2, 3, 4];
        Hours.replaceAll(biz.id, days, r.open, r.close);
        await reply({ type: 'text', text: `👍 ${days.map((x) => HEB_DAYS_SHORT[x]).join(' ')} · ${fmtTime(r.open)} עד ${fmtTime(r.close)}` });
        return nextStep('hours');
      }
      case 'friday': {
        if (id === 'o:fri:same') return nextStep('friday');
        if (id === 'o:fri:diff') return reply({ type: 'text', text: 'מה השעות בשישי? למשל: 8 עד 14' });
        const r = parseHoursRange(text);
        if (!r) return reply({ type: 'text', text: 'כתוב למשל: 8 עד 14' });
        Hours.set(biz.id, 5, r.open, r.close);
        return nextStep('friday');
      }
      case 'services': {
        if (id === 'o:svc_ok') {
          const list = conv.data.services || [];
          Services.replaceAll(biz.id, list.map((s) => ({ ...s, duration: suggestDuration(s.name, biz.business_type) })));
          conv.data.services = null; save();
          return nextStep('services');
        }
        if (id === 'o:svc_fix') return reply({ type: 'text', text: 'אין בעיה, כתוב את כל הרשימה שוב:' });
        if (!text) return askStep('services');
        const list = (await extractServices(text)).slice(0, 30);
        if (!list.length) return reply({ type: 'text', text: 'לא הצלחתי לפרק את הרשימה 🤔 נסה כך: תספורת 60, זקן 30' });
        conv.data.services = list; save();
        const lines = list.map((s) => `• ${s.name}${s.price != null ? ` – ${s.price} ₪` : ''}`).join('\n');
        return reply({ type: 'buttons', text: `הבנתי כך:\n${lines}\n\nנכון?`, buttons: [{ id: 'o:svc_ok', title: 'נכון ✓' }, { id: 'o:svc_fix', title: 'לתקן' }] });
      }
      case 'durations': {
        if (id === 'o:dur_ok') return nextStep('durations');
        if (id === 'o:dur_fix') return reply({ type: 'text', text: 'כתוב כמה זמן כל שירות, למשל:\nתספורת 30, זקן 15, תספורת וזקן 45' });
        const services = Services.list(biz.id);
        const map = await extractDurations(text, services);
        if (!Object.keys(map).length) return reply({ type: 'text', text: 'לא הבנתי 🤔 כתוב למשל: תספורת 30, זקן 15' });
        for (const [sid, minutes] of Object.entries(map)) Services.update(Number(sid), { duration: minutes });
        return askStep('durations');
      }
      case 'prices': {
        const show = id === 'o:prices:yes' ? 1 : id === 'o:prices:no' ? 0 : /לא/.test(text) ? 0 : /כן/.test(text) ? 1 : null;
        if (show == null) return askStep('prices');
        setStep('prices', { show_prices: show });
        return nextStep('prices');
      }
      case 'demo':
        return nextStep('demo');
      case 'whatsapp':
        return answerWhatsapp();
      case 'calendar': {
        if (id === 'o:cal_skip') return nextStep('calendar');
        biz = Business.byId(biz.id);
        if (isConnected(biz)) {
          await reply({ type: 'text', text: '✅ היומן מחובר!' });
          return nextStep('calendar');
        }
        return reply({
          type: 'buttons', text: `עוד לא רואה חיבור ליומן. נסה שוב בקישור:\n${connectLink(biz)}`,
          buttons: [{ id: 'o:cal_done', title: 'חיברתי ✓' }, { id: 'o:cal_skip', title: 'דלג' }],
        });
      }
      case 'website': {
        const site = id.startsWith('o:site:') ? id.slice(7) : /wix|ויקס/i.test(text) ? 'wix' : /word|וורד/i.test(text) ? 'wordpress' : /אין/.test(text) ? 'none' : 'other';
        await reply({ type: 'text', text: websiteInstructions(site) });
        if (site !== 'none') await reply({ type: 'text', text: widgetSnippet(biz) });
        return nextStep('website');
      }
      case 'test':
        if (id === 'o:test_ok' || id === 'o:test_skip' || /עבד|דלג|סיימתי/.test(text)) return nextStep('test');
        return askStep('test');
      default:
        return askStep(ORDER[0]);
    }
  }

  async function answerWhatsapp() {
    const caveats = [
      '1. עובד רק עם אפליקציית וואטסאפ ביזנס (לא הרגילה).',
      '2. אחרי החיבור מכשירים נלווים (מחשב, טאבלט) מתנתקים, ורק הטלפון הראשי נשאר מחובר.',
      '3. צריך לפתוח את האפליקציה לפחות פעם ב־13 יום כדי שהחיבור יישאר פעיל.',
      '4. אין וי ירוק של חשבון רשמי (לעסק קטן כמעט תמיד לא רלוונטי).',
      '5. חלק מהחיבור עובר במסך של מטא. אני אסביר בדיוק מה ללחוץ.',
    ].join('\n');
    const connectUrl = `${config.baseUrl}/connect/${biz.dashboard_token}`;

    switch (id) {
      case 'o:wa:business':
        return reply({
          type: 'buttons',
          text: `מעולה! החיבור נעשה דרך פיצ'ר רשמי של מטא, ואתה ממשיך לכתוב ללקוחות מהטלפון כרגיל. הבוט עונה מאותו מספר.\n\nכמה דברים שחשוב לדעת:\n${caveats}\n\nמוכן?`,
          buttons: [{ id: 'o:wa:go', title: 'יאללה, לחבר' }, { id: 'o:wa:keep', title: 'לא עכשיו' }],
        });
      case 'o:wa:regular':
        return reply({
          type: 'buttons',
          text: [
            'צריך לעבור לוואטסאפ ביזנס עם אותו מספר. זו אפליקציה חינמית של וואטסאפ, לוקח כדקתיים:',
            '1. בוואטסאפ הרגיל: הגדרות ← צ׳אטים ← גיבוי צ׳אטים ← גבה עכשיו.',
            '2. הורד מהחנות את "WhatsApp Business".',
            '3. פתח אותה, בחר "המשך" עם אותו מספר. השיחות שלך עוברות איתך.',
            '4. מלא שם עסק וקטגוריה.',
            '',
            'כשסיימת, לחץ "עברתי לביזנס".',
          ].join('\n'),
          buttons: [{ id: 'o:wa:business', title: 'עברתי לביזנס' }, { id: 'o:wa:keep', title: 'לא לגעת במספר' }],
        });
      case 'o:wa:go': {
        if (config.whatsapp.mode !== 'cloud') {
          return reply({
            type: 'buttons',
            text: `במצב הדגמה: לחיצה על "סיימתי" תחבר מספר וירטואלי לעסק.\n(בפועל הקישור הוא: ${connectUrl})`,
            buttons: [{ id: 'o:wa:done', title: 'סיימתי ✓' }, { id: 'o:wa:keep', title: 'מספר המערכת' }],
          });
        }
        if (!config.whatsapp.signupEnabled) {
          Business.update(biz.id, { wa_mode: 'shared' });
          await reply({ type: 'text', text: 'החיבור האוטומטי עוד לא פתוח. בינתיים הלקוחות יקבעו מול המספר של המערכת, ונציג יחזור אליך כדי לחבר את המספר שלך.' });
          return afterWhatsapp();
        }
        return reply({
          type: 'buttons',
          text: [
            'לחץ על הקישור, ובמסך של מטא:',
            '1. התחבר עם הפייסבוק שלך.',
            '2. בחר "חיבור אפליקציית וואטסאפ ביזנס קיימת".',
            '3. הכנס את המספר של העסק וסרוק את הקוד שיופיע באפליקציה (הגדרות ← מכשירים מקושרים).',
            '4. אשר שיתוף היסטוריית צ׳אטים.',
            '',
            connectUrl,
            '',
            'כשסיימת לחץ "סיימתי".',
          ].join('\n'),
          buttons: [{ id: 'o:wa:done', title: 'סיימתי ✓' }, { id: 'o:wa:keep', title: 'מספר המערכת' }],
        });
      }
      case 'o:wa:done': {
        biz = Business.byId(biz.id);
        if (config.whatsapp.mode !== 'cloud' && biz.wa_mode !== 'own') {
          biz = Business.update(biz.id, { wa_mode: 'own', wa_number_id: `biz-${biz.code}`, wa_display_number: biz.phone || phone });
        }
        if (biz.wa_mode === 'own') {
          await reply({ type: 'text', text: '✅ הוואטסאפ של העסק מחובר! מעכשיו הבוט עונה ללקוחות מהמספר שלך.' });
          return afterWhatsapp();
        }
        return reply({
          type: 'buttons', text: 'עוד לא רואה את החיבור 🤔 אפשר לנסות שוב בקישור, או להמשיך בינתיים עם מספר המערכת.',
          buttons: [{ id: 'o:wa:go', title: 'לנסות שוב' }, { id: 'o:wa:keep', title: 'מספר המערכת' }],
        });
      }
      case 'o:wa:keep': {
        Business.update(biz.id, { wa_mode: 'shared' });
        await reply({
          type: 'text',
          text: 'סבבה. הלקוחות יקבעו מול המספר של המערכת, וכל הודעה תיחתם בשם העסק.\nהכפתור באתר והקישור לאינסטגרם יפתחו שיחה עם הודעה מוכנה, ככה הבוט יודע שזה העסק שלך.\nאפשר לעבור למספר שלך מתי שתרצה: פשוט כתוב לי "לחבר וואטסאפ".',
        });
        return afterWhatsapp();
      }
      default:
        return askStep('whatsapp');
    }
  }

  async function sendDemo() {
    const services = Services.list(biz.id);
    const s = services[0];
    const days = s ? await availableDays(biz, s, addDays(today, 1), 1) : [];
    const day = days[0];
    const times = day ? day.slots.filter((x) => x % 30 === 0).slice(0, 3).map(fmtTime) : ['10:00', '11:30', '17:00'];
    const dayName = day ? `יום ${HEB_DAYS[new Date(`${day.date}T00:00:00Z`).getUTCDay()]}` : 'יום שלישי';
    const priceLine = biz.show_prices && s?.price != null ? `\n💰 ${s.price} ₪` : '';
    const addr = biz.address ? `\n📍 ${biz.address}` : '';
    const lines = [
      'ככה זה ייראה אצל הלקוחות שלך 👇',
      '',
      `👤 לקוח: "יש תור ל${s?.name || 'תספורת'} ב${dayName.replace('יום ', '')}?"`,
      `🤖 בוט: "אלה השעות הפנויות ב${dayName}:" [${times.join('] [')}]`,
      `👤 לקוח: לוחץ על ${times[0]}`,
      `🤖 בוט: "✅ נקבע!\n📅 ${dayName}\n🕐 ${times[0]}\n✨ ${s?.name || ''}${priceLine}${addr}"`,
      '',
      'ויום לפני, הלקוח מקבל תזכורת עם כפתורים "מגיע" ו"צריך לשנות".',
    ];
    await reply({ type: 'text', text: lines.join('\n') });
  }

  async function finishOnboarding() {
    const firstTime = !biz.trial_ends_at;
    const trialEnds = biz.trial_ends_at || clock.now() + config.trialDays * 86400000;
    biz = Business.update(biz.id, { onboarding_step: null, active: 1, trial_ends_at: trialEnds });
    conv.data = {}; save();
    const endDate = localNow(undefined, trialEnds).date.split('-');
    await reply({
      type: 'text',
      text: `🎉 הכל מוכן! מעכשיו הלקוחות שלך קובעים לבד.\n\n🎁 ${config.trialDays === 60 ? 'חודשיים' : `${config.trialDays} ימי`} ניסיון בחינם, עד ${Number(endDate[2])}/${Number(endDate[1])}. בלי התחייבות.`,
    });
    if (firstTime) {
      const svcCount = Services.list(biz.id).length;
      notifyAdmin(`🎉 עסק חדש נרשם: "${biz.name}" (${svcCount} שירותים, ${biz.wa_mode === 'own' ? 'מספר העסק' : 'מספר המערכת'}).\nבעל העסק: wa.me/${biz.owner_phone}`);
    }
    await reply({
      type: 'text',
      text: [
        `🔗 קישור לקביעת תור (לביו באינסטגרם, לגוגל מפות, לסטטוס):\n${publicLink(biz)}`,
        '',
        `📊 לוח ניהול (לא חובה):\n${dashboardLink(biz)}`,
      ].join('\n'),
    });
    return reply({ type: 'text', text: helpText() });
  }

  // ====================== commands after setup ======================

  async function handleCommand() {
    if (id === 'o:apply' && conv.data.pending) return applyPending();
    if (id === 'o:discard') { conv.data.pending = null; save(); return reply({ type: 'text', text: 'בוטל, לא שיניתי כלום.' }); }
    if (id.startsWith('o:wa:')) return answerWhatsapp();
    if (id.startsWith('o:agenda:')) return sendAgenda(id.slice(9));
    if (id.startsWith('o:remind:')) return null;
    if (/(לחבר וואטסאפ|חיבור וואטסאפ)/.test(text)) return answerWhatsappStart();
    if (!text) return reply({ type: 'text', text: helpText() });

    const services = Services.list(biz.id);
    const cmd = await extractOwnerCommand(text, services, today);
    switch (cmd.action) {
      case 'agenda': return sendAgenda(validDate(cmd.date) || today);
      case 'help': return reply({ type: 'text', text: helpText() });
      case 'dashboard': return reply({ type: 'text', text: `📊 לוח הניהול שלך:\n${dashboardLink(biz)}` });
      case 'link': return reply({ type: 'text', text: `🔗 קישור לקביעת תור:\n${publicLink(biz)}\n\nאפשר לשים אותו בביו באינסטגרם, בגוגל מפות ובסטטוס.` });
      case 'widget': return reply({ type: 'text', text: `${websiteInstructions('other')}\n\n${widgetSnippet(biz)}` });
      case 'calendar': {
        if (!config.google.enabled) return reply({ type: 'text', text: 'חיבור יומן גוגל עוד לא זמין.' });
        if (isConnected(biz)) return reply({ type: 'text', text: '✅ היומן כבר מחובר. לחיבור מחדש:\n' + connectLink(biz) });
        return reply({ type: 'text', text: `📆 לחיבור יומן גוגל:\n${connectLink(biz)}` });
      }
      case 'other':
        return reply({ type: 'text', text: `לא בטוח שהבנתי 🤔\n\n${helpText()}` });
      default:
        return proposeChange(cmd, services);
    }
  }

  async function answerWhatsappStart() {
    conv.data = {}; save();
    return reply({
      type: 'buttons', text: 'יש לך וואטסאפ ביזנס?',
      buttons: [{ id: 'o:wa:business', title: 'כן, ביזנס' }, { id: 'o:wa:regular', title: 'וואטסאפ רגיל' }, { id: 'o:wa:keep', title: 'לא לגעת במספר' }],
    });
  }

  function validDate(x) {
    return /^\d{4}-\d{2}-\d{2}$/.test(x || '') ? x : null;
  }
  function minutesOf(x) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(x || '');
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  }

  async function proposeChange(cmd, services) {
    const svc = cmd.service_name ? Services.findByName(biz.id, cmd.service_name) : null;
    let desc = '';
    const pending = { action: cmd.action };
    switch (cmd.action) {
      case 'close': {
        const date = validDate(cmd.date) || today;
        const end = validDate(cmd.end_date) && cmd.end_date >= date ? cmd.end_date : date;
        const from = minutesOf(cmd.from_time);
        const to = minutesOf(cmd.to_time);
        Object.assign(pending, { date, end, from, to });
        const range = end !== date ? `מ${fmtDay(date, today)} עד ${fmtDay(end, today)}` : fmtDay(date, today);
        desc = from != null ? `לחסום ${range} בין ${fmtTime(from)} ל־${fmtTime(to ?? 24 * 60)}` : `לסגור ${range}`;
        const affected = affectedAppointments(date, end, from, to);
        if (affected.length) desc += `\n⚠️ יש ${affected.length} תורים בזמן הזה. אבטל אותם ואודיע ללקוחות שיקבעו מחדש.`;
        break;
      }
      case 'open_hours': {
        const open = minutesOf(cmd.from_time);
        const close = minutesOf(cmd.to_time);
        if (open == null && close == null) return reply({ type: 'text', text: 'לא הבנתי אילו שעות 🤔 למשל: "מהשבוע הבא אני פותח ב־10:00"' });
        const from = validDate(cmd.effective_from) || today;
        const days = (cmd.weekdays || []).filter((x) => x >= 0 && x <= 6);
        Object.assign(pending, { from, days, open, close });
        const what = [open != null ? `פתיחה ב־${fmtTime(open)}` : null, close != null ? `סגירה ב־${fmtTime(close)}` : null].filter(Boolean).join(', ');
        desc = `${what}${days.length ? ` בימים ${days.map((x) => HEB_DAYS_SHORT[x]).join(' ')}` : ''}, החל מ${fmtDay(from, today)}`;
        break;
      }
      case 'set_price':
        if (!svc || cmd.price == null) return reply({ type: 'text', text: `לא מצאתי את השירות. השירותים: ${services.map((s) => s.name).join(', ')}` });
        Object.assign(pending, { serviceId: svc.id, price: cmd.price });
        desc = `לשנות את המחיר של ${svc.name} ל־${cmd.price} ₪ (היה ${svc.price ?? '—'})`;
        break;
      case 'set_duration':
        if (!svc || !cmd.duration) return reply({ type: 'text', text: 'לא הבנתי איזה שירות או כמה זמן 🤔' });
        Object.assign(pending, { serviceId: svc.id, duration: cmd.duration });
        desc = `לשנות את המשך של ${svc.name} ל־${fmtDuration(cmd.duration)}`;
        break;
      case 'add_service': {
        if (!cmd.service_name) return reply({ type: 'text', text: 'איך קוראים לשירות החדש וכמה הוא עולה?' });
        const duration = cmd.duration || suggestDuration(cmd.service_name, biz.business_type);
        Object.assign(pending, { name: cmd.service_name, price: cmd.price, duration });
        desc = `להוסיף שירות: ${cmd.service_name}${cmd.price != null ? `, ${cmd.price} ₪` : ''}, ${fmtDuration(duration)}`;
        break;
      }
      case 'remove_service':
        if (!svc) return reply({ type: 'text', text: 'לא מצאתי את השירות הזה.' });
        Object.assign(pending, { serviceId: svc.id });
        desc = `להסיר את השירות ${svc.name}`;
        break;
      case 'show_prices': desc = 'להציג מחירים ללקוחות'; break;
      case 'hide_prices': desc = 'להסתיר מחירים מהלקוחות'; break;
      default:
        return reply({ type: 'text', text: helpText() });
    }
    conv.data.pending = pending; save();
    return reply({ type: 'buttons', text: `${desc}\n\nלאשר?`, buttons: [{ id: 'o:apply', title: 'כן, לאשר' }, { id: 'o:discard', title: 'ביטול' }] });
  }

  function affectedAppointments(date, end, from, to) {
    return Appointments.range(biz.id, date, end).filter((a) => a.status !== 'cancelled'
      && (from == null || (a.start_min < (to ?? 24 * 60) && a.end_min > from)));
  }

  async function applyPending() {
    const p = conv.data.pending;
    conv.data.pending = null; save();
    switch (p.action) {
      case 'close': {
        for (let dte = p.date; dte <= p.end; dte = addDays(dte, 1)) Closures.add(biz.id, dte, p.from, p.from != null ? (p.to ?? 24 * 60) : null);
        const affected = affectedAppointments(p.date, p.end, p.from, p.to);
        for (const a of affected) {
          await cancel(biz, a.id, 'owner');
          await toCustomer(biz, a.customer_phone, {
            type: 'buttons',
            text: `היי${a.customer_name ? ` ${a.customer_name}` : ''}, מצטערים 🙏 העסק סגור ${fmtDayShort(a.date, today)} והתור שלך ב־${fmtTime(a.start_min)} בוטל. אפשר לקבוע מחדש:`,
            buttons: [{ id: 'c:book', title: 'קביעת תור חדש' }],
          });
        }
        return reply({ type: 'text', text: `✅ עודכן.${affected.length ? ` ביטלתי ${affected.length} תורים והודעתי ללקוחות.` : ''}` });
      }
      case 'open_hours':
        if (p.days.length) for (const wd of p.days) Hours.addOverride(biz.id, p.from, wd, p.open, p.close);
        else Hours.addOverride(biz.id, p.from, null, p.open, p.close);
        return reply({ type: 'text', text: '✅ השעות עודכנו.' });
      case 'set_price': Services.update(p.serviceId, { price: p.price }); break;
      case 'set_duration': Services.update(p.serviceId, { duration: p.duration }); break;
      case 'add_service': Services.add(biz.id, p.name, p.price, p.duration, 99); break;
      case 'remove_service': Services.remove(p.serviceId); break;
      case 'show_prices': Business.update(biz.id, { show_prices: 1 }); break;
      case 'hide_prices': Business.update(biz.id, { show_prices: 0 }); break;
      default: break;
    }
    return reply({ type: 'text', text: '✅ עודכן.' });
  }

  async function sendAgenda(date) {
    return reply({ type: 'text', text: formatAgenda(biz, date) });
  }

  function helpText() {
    return [
      'אפשר לכתוב לי במילים שלך, למשל:',
      '• "מה יש לי מחר?"',
      '• "ביום שישי הקרוב אני סגור"',
      '• "תעלה את המחיר של תספורת ל־70"',
      '• "מהשבוע הבא אני פותח ב־10:00"',
      '• "תוסיף שירות החלקה 300"',
      '• "תסתיר מחירים"',
      '• "קישור" / "לוח ניהול" / "קוד לאתר"',
    ].join('\n');
  }
}

export function websiteInstructions(site) {
  switch (site) {
    case 'wix':
      return 'ב־Wix (דורש חבילה בתשלום):\n1. הגדרות ← קוד מותאם אישית (Custom Code).\n2. "הוסף קוד מותאם אישית".\n3. הדבק את השורה שאשלח עכשיו.\n4. בחר "כל העמודים" ומיקום "Body – end".\n5. שמור ופרסם.';
    case 'wordpress':
      return 'ב־WordPress:\n1. תוספים ← הוסף חדש ← חפש "WPCode" והתקן.\n2. Code Snippets ← Header & Footer.\n3. הדבק את השורה שאשלח עכשיו בתיבת Footer.\n4. שמור.';
    case 'shopify':
      return 'ב־Shopify:\n1. Online Store ← Themes ← ⋯ ← Edit code.\n2. פתח את theme.liquid.\n3. הדבק את השורה שאשלח עכשיו ממש לפני </body>.\n4. שמור.';
    case 'none':
      return 'אין בעיה! את קישור קביעת התור אפשר לשים בביו באינסטגרם, בגוגל מפות ובסטטוס. אשלח לך אותו בסוף.';
    default:
      return 'שלח את השורה הבאה למי שבנה לך את האתר, ובקש להדביק אותה לפני </body> בכל העמודים.\nאם רוצים את הכפתור בתוך הדף (ולא צף), מוסיפים במקום הרצוי: <div data-tor-bot></div>';
  }
}

export function formatAgenda(biz, date) {
  const today = localNow().date;
  const list = Appointments.range(biz.id, date, date).filter((a) => a.status !== 'cancelled');
  const title = dayTitle(date, today);
  if (!list.length) return `📅 ${title}\nאין תורים`;
  const lines = list.map((a) => `${fmtTime(a.start_min)}  ${a.customer_name || `+${a.customer_phone}`}${a.status === 'confirmed' ? '' : ' ⏳'}`);
  const pending = list.some((a) => a.status !== 'confirmed');
  return `📅 ${title} · ${list.length === 1 ? 'תור אחד' : `${list.length} תורים`}\n\n${lines.join('\n')}${pending ? '\n\n⏳ = עוד לא אישר' : ''}`;
}

export { authUrl };
