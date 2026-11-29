// Demo business: a link you can send to any business owner. They chat with
// the bot as a customer, see what the owner would get, and can start their
// own free trial with one button.

import { config } from './config.js';
import { get, run, randomToken } from './db.js';
import { Business, Hours, Services, Customers, Appointments } from './models.js';
import { clock, localNow, addDays } from './time.js';

export const DEMO_CODE = 'demo01';
const DEMO_OWNER = '000000000000'; // not a real number; demo never messages its "owner"

// Sample customers that fill the demo week, so the dashboard and the evening
// summary look like a real business. 13:00 and 17:00 are always taken, which
// shows how the bot offers alternatives.
const SAMPLE = [
  { min: 9 * 60 + 30, name: 'יוסי כהן', svc: 0 },
  { min: 11 * 60, name: 'נועם לוי', svc: 2 },
  { min: 13 * 60, name: 'אור דהן', svc: 2 },
  { min: 15 * 60, name: 'איתי שמש', svc: 1 },
  { min: 16 * 60, name: 'רועי מזרחי', svc: 0 },
  { min: 17 * 60, name: 'עידו פרץ', svc: 0 },
  { min: 18 * 60 + 30, name: 'משה ביטון', svc: 2 },
];

export function ensureDemoBusiness() {
  if (!config.demoEnabled) return null;
  let biz = Business.byCode(DEMO_CODE);
  if (!biz) {
    run(`INSERT INTO businesses (code, name, business_type, address, owner_phone, wa_mode, show_prices, dashboard_token,
         active, is_demo, created_at) VALUES (?, ?, 'barber', ?, ?, 'shared', 1, ?, 1, 1, ?)`,
    DEMO_CODE, 'מספרת הדגמה', 'רחוב הדוגמה 1, תל אביב', DEMO_OWNER, randomToken(), clock.now());
    biz = Business.byCode(DEMO_CODE);
    for (let wd = 0; wd < 7; wd++) Hours.set(biz.id, wd, 9 * 60, 20 * 60);
    Services.replaceAll(biz.id, [
      { name: 'תספורת', price: 60, duration: 30 },
      { name: 'זקן', price: 30, duration: 15 },
      { name: 'תספורת וזקן', price: 80, duration: 45 },
    ]);
  }
  seedDemoWeek(biz);
  return biz;
}

/** Make sure today and the next 7 days have sample appointments. */
export function seedDemoWeek(biz = get('SELECT * FROM businesses WHERE is_demo = 1')) {
  if (!biz) return;
  const services = Services.list(biz.id);
  if (!services.length) return;
  const today = localNow().date;
  for (let i = 0; i <= 7; i++) {
    const date = addDays(today, i);
    if (get("SELECT 1 FROM appointments WHERE business_id = ? AND date = ? AND source = 'seed'", biz.id, date)) continue;
    SAMPLE.forEach((s, idx) => {
      // a lighter day every other day, but 13:00 and 17:00 are always taken
      if ((i + idx) % 3 === 0 && s.min !== 13 * 60 && s.min !== 17 * 60) return;
      const svc = services[s.svc] || services[0];
      const customer = Customers.ensure(biz.id, `97200000000${idx}`, s.name);
      const a = Appointments.create({ businessId: biz.id, customerId: customer.id, serviceId: svc.id, date, start: s.min, end: s.min + svc.duration, source: 'seed' });
      // a realistic mix of "confirmed" and "didn't answer yet" (sample customers never get real reminders)
      const fields = { reminder_sent_at: clock.now() };
      if (idx % 3 !== 2) Object.assign(fields, { status: 'confirmed', confirmed_at: clock.now() });
      Appointments.update(a.id, fields);
    });
  }
}

/** Demo bookings are removed after a day so the demo calendar never fills up. */
export function cleanupDemo() {
  const biz = get('SELECT id FROM businesses WHERE is_demo = 1');
  if (!biz) return;
  const cutoff = clock.now() - 24 * 60 * 60 * 1000;
  run("DELETE FROM appointments WHERE business_id = ? AND (date < ? OR (source != 'seed' AND created_at < ?))", biz.id, localNow().date, cutoff);
  seedDemoWeek();
  run("DELETE FROM waitlist WHERE business_id = ? AND created_at < ?", biz.id, cutoff);
}

export function demoLink() {
  return `${config.baseUrl}/demo`;
}
