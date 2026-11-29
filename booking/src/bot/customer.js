// Customer conversation: book, confirm, change, cancel, waitlist.
// Button/list ids start with "c:" so the router knows they belong here.

import { Services, Customers, Appointments, Waitlist } from '../models.js';
import { freeSlots, availableDays, alternatives, spreadSlots, hoursFor } from '../availability.js';
import { book, cancel, confirm, takeOffer, upcomingFor, SlotTakenError } from '../booking.js';
import { extractCustomer } from '../ai.js';
import { toCustomer, apptSummary, dashboardLink } from '../notify.js';
import { summaryText } from '../scheduler.js';
import { saveConv } from '../conversation.js';
import { localNow, fmtTime, fmtDay, fmtDayShort, addDays } from '../time.js';
import { config } from '../config.js';

const PART_RANGES = { morning: [0, 12 * 60], noon: [12 * 60, 16 * 60], evening: [16 * 60, 24 * 60] };

export async function handleCustomer(ctx) {
  const { biz, conv, phone } = ctx;
  const reply = (msg) => toCustomer(biz, phone, msg);
  const customer = Customers.ensure(biz.id, phone, ctx.name);
  const services = Services.list(biz.id);
  const today = localNow().date;
  conv.role = 'customer';
  conv.business_id = biz.id;
  conv.data ||= {};
  const d = conv.data;
  const save = () => saveConv(conv);
  const reset = () => { for (const k of Object.keys(d)) delete d[k]; conv.state = null; };

  if (!services.length) {
    await reply({ type: 'text', text: 'העסק עוד לא סיים להגדיר את התורים. נסו שוב בקרוב 🙏' });
    return;
  }

  // ---------- button / list replies ----------
  const id = ctx.replyId || '';
  if (id.startsWith('c:')) {
    const [, kind, a, b] = id.split(':');
    switch (kind) {
      case 'book': reset(); d.flow = 'book'; save(); return askService();
      case 'mine': return showMine();
      case 'svc': {
        const s = services.find((x) => x.id === Number(a));
        if (!s) return askService();
        d.svc = s.id; save();
        return proceed();
      }
      case 'day': d.date = a; d.time = null; save(); return proceed();
      case 'days': return askDay(a || today);
      case 'time': d.date = a; d.time = Number(b); save(); return finalize(a, Number(b));
      case 'times': d.date = a; d.time = null; d.pod = null; save(); return askTime(a, null, true);
      case 'wait': return joinWaitlist(a, Number(b) || d.svc);
      case 'confirm': {
        const appt = Appointments.byId(Number(a));
        if (!appt || appt.customer_id !== customer.id || appt.status === 'cancelled') return reply({ type: 'text', text: 'לא מצאתי את התור הזה 🤔' });
        confirm(appt.id);
        return reply({ type: 'text', text: `מעולה, נתראה ${fmtDayShort(appt.date, today)} ב־${fmtTime(appt.start_min)}! 👋` });
      }
      case 'change': return changeAppt(Number(a));
      case 'cancel': return askCancel(Number(a));
      case 'cancelyes': return doCancel(Number(a));
      case 'keep': return reply({ type: 'text', text: 'סבבה, התור נשאר במקומו 👍' });
      case 'tour': return demoTour(a, Number(b) || null);
      case 'offer': {
        const r = await takeOffer(biz, customer, Number(a));
        if (!r.ok) return reply({ type: 'text', text: 'אוי, התור כבר נתפס 😕 אם יתפנה עוד משהו אעדכן.' });
        return reply({ type: 'text', text: `✅ התור שלך!\n\n${apptSummary(biz, r.appt, r.service)}` });
      }
      default: break;
    }
  }

  // ---------- free text ----------
  const text = (ctx.text || '').trim();
  if (!text) return askService();
  const ex = await extractCustomer(text, services, today);

  if (ex.intent === 'cancel') return pickAppointment('cancel');
  if (ex.intent === 'reschedule') return pickAppointment('change');
  if (ex.intent === 'my_appointments') return showMine();

  const nothingUseful = !ex.serviceId && !ex.date && ex.time == null;
  if (nothingUseful) {
    // a number answer while we wait for a time ("17", "5 וחצי") is handled by extraction already
    if (upcomingFor(biz, phone).length && (ex.intent === 'greeting' || ex.intent === 'other')) {
      return reply({
        type: 'buttons',
        text: `היי${customer.name ? ` ${customer.name}` : ''}! 👋 מה תרצה לעשות?`,
        buttons: [{ id: 'c:book', title: 'תור חדש' }, { id: 'c:mine', title: 'התורים שלי' }],
      });
    }
    reset(); d.flow = 'book'; save();
    return askService(ex.intent === 'greeting' || ex.intent === 'book' || conv.isNew ? `היי${customer.name ? ` ${customer.name}` : ''}! 👋 ` : '');
  }

  // merge new details into what we already know
  if (ex.serviceId) d.svc = ex.serviceId;
  if (ex.date) { d.date = ex.date; if (ex.time == null) d.time = null; }
  if (ex.time != null) d.time = ex.time;
  if (ex.partOfDay) d.pod = ex.partOfDay;
  d.flow ||= 'book';
  save();
  return proceed();

  // ======================================================================

  async function proceed() {
    if (!d.svc && services.length === 1) d.svc = services[0].id;
    const service = services.find((s) => s.id === d.svc);
    if (!service) { save(); return askService(); }
    if (!d.date) {
      if (d.time != null) return suggestForTimeOnly(service, d.time);
      return askDay(today);
    }
    if (d.date < today) { d.date = null; save(); return askDay(today); }
    if (d.time == null) return askTime(d.date, d.pod);
    return offerRequested(service, d.date, d.time);
  }

  function serviceRows() {
    return services.map((s) => ({
      id: `c:svc:${s.id}`,
      title: s.name,
      description: biz.show_prices && s.price != null ? `${s.price} ₪` : undefined,
    }));
  }

  async function askService(prefix = '') {
    conv.state = 'service'; save();
    const textMsg = `${prefix}מה תרצה לקבוע?`;
    if (services.length <= 3) {
      return reply({ type: 'buttons', text: textMsg, buttons: services.map((s) => ({ id: `c:svc:${s.id}`, title: s.name })) });
    }
    return reply({ type: 'list', text: textMsg, button: 'בחירת שירות', sectionTitle: 'שירותים', rows: serviceRows().slice(0, 10) });
  }

  async function askDay(fromDate) {
    conv.state = 'day'; save();
    const service = services.find((s) => s.id === d.svc);
    const days = await availableDays(biz, service, fromDate < today ? today : fromDate, 9);
    if (!days.length) return reply({ type: 'text', text: 'אין כרגע תורים פנויים בתקופה הקרובה 😕 נסו שוב בעוד כמה ימים.' });
    const rows = days.map((x) => ({
      id: `c:day:${x.date}`,
      title: fmtDayShort(x.date, today),
      description: `${x.slots.length} שעות פנויות · מ־${fmtTime(x.slots[0])}`,
    }));
    const last = days[days.length - 1].date;
    if (rows.length === 9) rows.push({ id: `c:days:${addDays(last, 1)}`, title: 'ימים נוספים ←' });
    return reply({ type: 'list', text: `${service.name} – לאיזה יום?`, button: 'בחירת יום', sectionTitle: 'ימים פנויים', rows });
  }

  async function askTime(date, pod, forceList = false) {
    conv.state = 'time'; save();
    const service = services.find((s) => s.id === d.svc);
    let slots = await freeSlots(biz, service, date);
    if (!slots.length) return dayFull(service, date);
    let note = '';
    if (pod && !forceList) {
      const [from, to] = PART_RANGES[pod];
      const inPart = slots.filter((s) => s >= from && s < to);
      if (inPart.length) slots = inPart;
      else note = 'בשעות האלה אין מקום, אבל יש: ';
    }
    const pick = spreadSlots(slots, 9);
    const header = `${note || ''}${note ? '' : 'אלה השעות הפנויות '}${fmtDay(date, today)}:`;
    if (pick.length <= 3) {
      return reply({ type: 'buttons', text: header, buttons: pick.map((s) => ({ id: `c:time:${date}:${s}`, title: fmtTime(s) })) });
    }
    const rows = pick.map((s) => ({ id: `c:time:${date}:${s}`, title: fmtTime(s) }));
    rows.push({ id: `c:days:${today}`, title: 'יום אחר' });
    return reply({ type: 'list', text: header, button: 'בחירת שעה', sectionTitle: fmtDayShort(date, today), rows });
  }

  async function dayFull(service, date) {
    const closed = !hoursFor(biz, date);
    const next = await availableDays(biz, service, addDays(date, 1), 2);
    const rows = [];
    for (const x of next) {
      for (const s of spreadSlots(x.slots, 3)) rows.push({ id: `c:time:${x.date}:${s}`, title: `${fmtDayShort(x.date, today)} ${fmtTime(s)}` });
    }
    const text = closed
      ? `${fmtDay(date, today)} העסק סגור. אפשר באחד מהזמנים האלה:`
      : `${fmtDay(date, today)} הכל תפוס 😕 אפשר באחד מהזמנים האלה, או להצטרף לרשימת ההמתנה:`;
    const list = rows.slice(0, closed ? 9 : 8);
    if (!closed) list.push({ id: `c:wait:${date}:${service.id}`, title: 'רשימת המתנה', description: `אעדכן אם יתפנה ${fmtDayShort(date, today)}` });
    list.push({ id: `c:days:${today}`, title: 'יום אחר' });
    return reply({ type: 'list', text, button: 'אפשרויות', sectionTitle: 'זמנים פנויים', rows: list });
  }

  async function offerRequested(service, date, time) {
    const slots = await freeSlots(biz, service, date);
    if (!hoursFor(biz, date) || !slots.length) return dayFull(service, date);
    if (slots.includes(time)) {
      conv.state = 'confirm_time'; save();
      return reply({
        type: 'buttons',
        text: `${fmtDay(date, today)} ב־${fmtTime(time)} פנוי ✨\nלקבוע לך ${service.name}?`,
        buttons: [{ id: `c:time:${date}:${time}`, title: `כן, ${fmtTime(time)}` }, { id: `c:times:${date}`, title: 'שעה אחרת' }],
      });
    }
    const alts = await alternatives(biz, service, date, time, 3);
    const sameDay = alts.filter((x) => x.date === date).map((x) => fmtTime(x.start));
    const otherDays = alts.filter((x) => x.date !== date).map((x) => `${fmtDayShort(x.date, today)} ב־${fmtTime(x.start)}`);
    let text = `ב־${fmtTime(time)} תפוס`;
    const parts = [];
    if (sameDay.length) parts.push(`${sameDay.join(' או ')} באותו יום`);
    if (otherDays.length) parts.push(otherDays.join(' או '));
    text += parts.length ? `, אבל יש ${parts.join(', או ')}.` : '.';
    conv.state = 'time'; save();
    const rows = alts.map((x) => ({
      id: `c:time:${x.date}:${x.start}`,
      title: x.date === date ? fmtTime(x.start) : `${fmtDayShort(x.date, today)} ${fmtTime(x.start)}`,
    }));
    rows.push({ id: `c:times:${date}`, title: 'כל השעות באותו יום' });
    rows.push({ id: `c:wait:${date}:${service.id}`, title: 'רשימת המתנה', description: `אם יתפנה ${fmtDayShort(date, today)}` });
    return reply({ type: 'list', text, button: 'בחירת זמן', sectionTitle: 'זמנים פנויים', rows });
  }

  async function suggestForTimeOnly(service, time) {
    // "יש משהו ב־17:00?" without a day: find the next days with that time free
    const days = await availableDays(biz, service, today, 14);
    const withTime = days.filter((x) => x.slots.includes(time)).slice(0, 3);
    if (!withTime.length) return askDay(today);
    conv.state = 'time'; save();
    const buttons = withTime.map((x) => ({ id: `c:time:${x.date}:${time}`, title: `${fmtDayShort(x.date, today)} ${fmtTime(time)}`.slice(0, 20) }));
    return reply({ type: 'buttons', text: `ב־${fmtTime(time)} יש מקום ב:`, buttons });
  }

  async function finalize(date, time) {
    const service = services.find((s) => s.id === d.svc) || services[0];
    try {
      const appt = await book(biz, customer, service, date, time);
      reset(); save();
      await reply({
        type: 'text',
        text: `✅ נקבע!\n\n${apptSummary(biz, appt, service)}\n\nיום לפני אשלח תזכורת. לביטול או שינוי פשוט כתבו לי.`,
      });
      if (biz.is_demo) return demoFollowUp(appt, service);
      return null;
    } catch (e) {
      if (!(e instanceof SlotTakenError)) throw e;
      d.time = time; save();
      await reply({ type: 'text', text: 'אוי, מישהו תפס את השעה הזו הרגע 😅' });
      return offerRequested(service, date, time);
    }
  }

  // ---------- demo only: a guided tour of everything the owner gets ----------
  function ctaButton() {
    return { id: 'r:owner', title: 'אני רוצה לעסק שלי' };
  }

  async function demoFollowUp(appt, service) {
    const who = customer.name || 'הלקוח';
    return reply({
      type: 'buttons',
      text: [
        '👆 ככה הלקוחות שלך יקבעו תור, לבד, בלי שתענה לאף הודעה.',
        '',
        'ובאותו רגע, בעל העסק מקבל:',
        `"📅 תור חדש: ${who} – ${service.name}, ${fmtDayShort(appt.date, today)} ב־${fmtTime(appt.start_min)}"`,
        '',
        'בוא נראה עוד: מה קורה יום לפני התור?',
      ].join('\n'),
      buttons: [{ id: `c:tour:rem:${appt.id}`, title: 'התזכורת ללקוח' }, ctaButton()],
    });
  }

  async function demoTour(step, apptId) {
    const a = apptId ? Appointments.byId(apptId) : null;
    if (step !== 'setup' && (!a || a.customer_id !== customer.id)) return askService();
    switch (step) {
      case 'rem': {
        const svc = Services.byId(a.service_id);
        await reply({
          type: 'buttons',
          text: `היי ${customer.name ? `${customer.name}, ` : ''}מחר ב־${fmtTime(a.start_min)} יש לך תור ב${biz.name} (${svc.name}). מגיע/ה?`,
          buttons: [{ id: `c:confirm:${a.id}`, title: 'מגיע ✓' }, { id: `c:change:${a.id}`, title: 'צריך לשנות' }],
        });
        return reply({
          type: 'buttons',
          text: [
            '☝️ זו התזכורת שהלקוח מקבל יום לפני (אפשר ללחוץ).',
            '• "צריך לשנות": הלקוח מקבל מיד שעות אחרות, והתור שהתפנה נשלח לרשימת ההמתנה. הראשון שלוחץ מקבל.',
            '• מי שלא עונה: בעל העסק מקבל התראה עם הטלפון שלו, כדי להתקשר.',
          ].join('\n'),
          buttons: [{ id: `c:tour:sum:${a.id}`, title: 'סיכום הערב' }, ctaButton()],
        });
      }
      case 'sum':
        return reply({
          type: 'buttons',
          text: `🌙 כל ערב בעל העסק מקבל סיכום של מחר. ככה הוא נראה:\n\n${summaryText(biz, a.date, { viewerCustomerId: customer.id })}`,
          buttons: [{ id: `c:tour:dash:${a.id}`, title: 'לוח הניהול' }, ctaButton()],
        });
      case 'dash':
        return reply({
          type: 'buttons',
          text: [
            '📊 למי שרוצה לראות הכל בעין אחת, יש גם לוח ניהול בטלפון: תצוגת שבוע, מי אישר ומי לא, הכנסה צפויה, שירותים ושעות.',
            'התור שקבעת עכשיו כבר מופיע שם (בהדגמה הוא מוצג כ״לקוח מההדגמה״, לשמירה על פרטיות):',
            dashboardLink(biz),
            '',
            '📆 וכל תור נכנס גם ליומן גוגל של בעל העסק. פגישות פרטיות ביומן חוסמות את השעות האלה אוטומטית.',
          ].join('\n'),
          buttons: [{ id: 'c:tour:setup', title: 'איך ההתקנה?' }, ctaButton()],
        });
      case 'setup':
      default:
        return reply({
          type: 'buttons',
          text: [
            '⚙️ ההתקנה לוקחת כ־10 דקות, כאן בוואטסאפ, בלי טפסים:',
            '1. שם העסק, כתובת וטלפון',
            '2. ימים ושעות פתיחה',
            '3. שירותים ומחירים בהודעה אחת ("תספורת 60, זקן 30")',
            '4. חיבור הוואטסאפ של העסק (אותו מספר, ממשיכים להשתמש בו כרגיל)',
            '5. יומן גוגל וכפתור לאתר (לא חובה)',
            '',
            `🎁 ${config.trialDays === 60 ? 'חודשיים' : `${config.trialDays} ימים`} ניסיון בחינם, בלי התחייבות. אחר כך ${config.priceText}.`,
          ].join('\n'),
          buttons: [ctaButton()],
        });
    }
  }

  async function joinWaitlist(date, serviceId) {
    Waitlist.add(biz.id, customer.id, date, serviceId || null);
    reset(); save();
    return reply({ type: 'text', text: `👍 הוספתי אותך לרשימת ההמתנה ל${fmtDay(date, today)}. אם יתפנה תור אשלח לך הודעה מיד.` });
  }

  async function showMine() {
    const list = upcomingFor(biz, phone);
    if (!list.length) {
      return reply({ type: 'buttons', text: 'אין לך תורים קרובים.', buttons: [{ id: 'c:book', title: 'קביעת תור' }] });
    }
    const lines = list.map((a) => `• ${fmtDayShort(a.date, today)} ${fmtTime(a.start_min)} – ${a.service?.name}`);
    if (list.length === 1) {
      const a = list[0];
      return reply({
        type: 'buttons',
        text: `התור שלך:\n${apptSummary(biz, a, a.service)}`,
        buttons: [{ id: `c:change:${a.id}`, title: 'לשנות' }, { id: `c:cancel:${a.id}`, title: 'לבטל' }, { id: 'c:book', title: 'תור נוסף' }],
      });
    }
    return reply({ type: 'buttons', text: `התורים שלך:\n${lines.join('\n')}`, buttons: [{ id: 'c:book', title: 'תור נוסף' }] });
  }

  async function pickAppointment(action) {
    const list = upcomingFor(biz, phone);
    if (!list.length) {
      return reply({ type: 'buttons', text: 'לא מצאתי תורים קרובים על המספר הזה.', buttons: [{ id: 'c:book', title: 'קביעת תור' }] });
    }
    if (list.length === 1) return action === 'cancel' ? askCancel(list[0].id) : changeAppt(list[0].id);
    const rows = list.slice(0, 10).map((a) => ({
      id: `c:${action}:${a.id}`, title: `${fmtDayShort(a.date, today)} ${fmtTime(a.start_min)}`, description: a.service?.name,
    }));
    return reply({ type: 'list', text: action === 'cancel' ? 'איזה תור לבטל?' : 'איזה תור לשנות?', button: 'בחירת תור', rows });
  }

  async function askCancel(apptId) {
    const a = Appointments.byId(apptId);
    if (!a || a.customer_id !== customer.id || a.status === 'cancelled') return reply({ type: 'text', text: 'התור הזה כבר לא פעיל.' });
    return reply({
      type: 'buttons',
      text: `לבטל את התור ${fmtDayShort(a.date, today)} ב־${fmtTime(a.start_min)}?`,
      buttons: [{ id: `c:cancelyes:${a.id}`, title: 'כן, לבטל' }, { id: `c:change:${a.id}`, title: 'בעצם לשנות' }, { id: 'c:keep', title: 'לא, להשאיר' }],
    });
  }

  async function doCancel(apptId) {
    const a = Appointments.byId(apptId);
    if (!a || a.customer_id !== customer.id || a.status === 'cancelled') return reply({ type: 'text', text: 'התור הזה כבר בוטל.' });
    await cancel(biz, a.id, 'customer');
    reset(); save();
    return reply({ type: 'buttons', text: 'התור בוטל. תודה שעדכנת! 🙏', buttons: [{ id: 'c:book', title: 'קביעת תור חדש' }] });
  }

  async function changeAppt(apptId) {
    const a = Appointments.byId(apptId);
    if (!a || a.customer_id !== customer.id || a.status === 'cancelled') return reply({ type: 'text', text: 'התור הזה כבר לא פעיל.' });
    // The slot is released now (as the spec says) and alternatives are offered right away.
    await cancel(biz, a.id, 'reschedule');
    reset();
    Object.assign(d, { flow: 'book', svc: a.service_id });
    save();
    const service = services.find((s) => s.id === a.service_id) || Services.byId(a.service_id);
    const alts = await alternatives(biz, service, a.date, a.start_min, 3);
    if (!alts.length) {
      await reply({ type: 'text', text: 'שחררתי את התור הקודם.' });
      return askDay(today);
    }
    const rows = alts.filter((x) => !(x.date === a.date && x.start === a.start_min)).map((x) => ({
      id: `c:time:${x.date}:${x.start}`, title: `${fmtDayShort(x.date, today)} ${fmtTime(x.start)}`,
    }));
    rows.push({ id: `c:days:${today}`, title: 'יום אחר' });
    return reply({ type: 'list', text: 'שחררתי את התור הקודם. אלה הזמנים הקרובים שפנויים:', button: 'בחירת זמן', sectionTitle: 'זמנים פנויים', rows });
  }
}
