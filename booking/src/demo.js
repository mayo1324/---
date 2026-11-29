// Demo business: a link you can send to any business owner. They chat with
// the bot as a customer, see what the owner would get, and can start their
// own free trial with one button.

import { config } from './config.js';
import { get, run, randomToken } from './db.js';
import { Business, Hours, Services } from './models.js';
import { clock } from './time.js';

export const DEMO_CODE = 'demo01';
const DEMO_OWNER = '000000000000'; // not a real number; demo never messages its "owner"

/** Fixed busy times so the demo shows alternatives (e.g. 17:00 is taken). */
export const DEMO_BUSY = [[13 * 60, 14 * 60], [17 * 60, 17 * 60 + 30]];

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
  return biz;
}

/** Demo bookings are removed after a day so the demo calendar never fills up. */
export function cleanupDemo() {
  const biz = get('SELECT id FROM businesses WHERE is_demo = 1');
  if (!biz) return;
  const cutoff = clock.now() - 24 * 60 * 60 * 1000;
  run('DELETE FROM appointments WHERE business_id = ? AND created_at < ?', biz.id, cutoff);
  run("DELETE FROM waitlist WHERE business_id = ? AND created_at < ?", biz.id, cutoff);
}

export function demoLink() {
  return `${config.baseUrl}/demo`;
}
