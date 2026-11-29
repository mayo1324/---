import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseDate, parseTime, parseServiceList, parseHoursRange, parseWeekdays, extractCustomerRules, parseDurationText,
} from '../src/nlp.js';

const SUNDAY = '2026-11-29'; // a Sunday
const services = [
  { id: 1, name: 'תספורת' }, { id: 2, name: 'זקן' }, { id: 3, name: 'תספורת וזקן' }, { id: 4, name: 'לק ג\'ל' },
];

test('dates', () => {
  assert.equal(parseDate('יש תור מחר?', SUNDAY), '2026-11-30');
  assert.equal(parseDate('היום בערב', SUNDAY), SUNDAY);
  assert.equal(parseDate('מחרתיים', SUNDAY), '2026-12-01');
  assert.equal(parseDate('ביום שלישי', SUNDAY), '2026-12-01');
  assert.equal(parseDate('ברביעי ב17', SUNDAY), '2026-12-02');
  assert.equal(parseDate('בשני בבוקר', SUNDAY), '2026-11-30');
  assert.equal(parseDate('שני תורים', SUNDAY), null);
  assert.equal(parseDate('ראשון', SUNDAY), SUNDAY);
  assert.equal(parseDate('בחמישי בשבוע הבא', SUNDAY), '2026-12-10');
  assert.equal(parseDate('ב-15/12', SUNDAY), '2026-12-15');
  assert.equal(parseDate('3.1', SUNDAY), '2027-01-03');
  assert.equal(parseDate('ב17:00', SUNDAY), null);
});

test('times', () => {
  assert.equal(parseTime('ב-17:00'), 17 * 60);
  assert.equal(parseTime('ב17'), 17 * 60);
  assert.equal(parseTime('ב־5'), 17 * 60);
  assert.equal(parseTime('בחמש'), 17 * 60);
  assert.equal(parseTime('בעשר בבוקר'), 10 * 60);
  assert.equal(parseTime('ב-9'), 9 * 60);
  assert.equal(parseTime('בשש וחצי'), 18 * 60 + 30);
  assert.equal(parseTime('בשמונה בערב'), 20 * 60);
  assert.equal(parseTime('09:30'), 9 * 60 + 30);
  assert.equal(parseTime('יש תור מחר?'), null);
  assert.equal(parseTime('ב-15/12'), null);
});

test('customer extraction', () => {
  let r = extractCustomerRules('יש תור לתספורת ביום שלישי?', services, SUNDAY);
  assert.deepEqual([r.intent, r.serviceId, r.date, r.time], ['book', 1, '2026-12-01', null]);
  r = extractCustomerRules('תספורת וזקן מחר ב5', services, SUNDAY);
  assert.deepEqual([r.serviceId, r.date, r.time], [3, '2026-11-30', 17 * 60]);
  r = extractCustomerRules('יש משהו ברביעי ב־17:00?', services, SUNDAY);
  assert.deepEqual([r.intent, r.date, r.time], ['book', '2026-12-02', 17 * 60]);
  assert.equal(extractCustomerRules('אני צריך לבטל', services, SUNDAY).intent, 'cancel');
  assert.equal(extractCustomerRules('אפשר להזיז את התור?', services, SUNDAY).intent, 'reschedule');
  assert.equal(extractCustomerRules('היי', services, SUNDAY).intent, 'greeting');
  assert.equal(extractCustomerRules('לק גל ביום חמישי', services, SUNDAY).serviceId, 4);
});

test('onboarding parsing', () => {
  assert.deepEqual(parseServiceList('תספורת 60, זקן 30, תספורת וזקן 80'), [
    { name: 'תספורת', price: 60 }, { name: 'זקן', price: 30 }, { name: 'תספורת וזקן', price: 80 },
  ]);
  assert.deepEqual(parseServiceList('תספורת - 60 ₪\nפן 40 ש"ח'), [{ name: 'תספורת', price: 60 }, { name: 'פן', price: 40 }]);
  assert.deepEqual(parseHoursRange('9 עד 19'), { open: 540, close: 1140 });
  assert.deepEqual(parseHoursRange('מ-10 עד 8'), { open: 600, close: 1200 });
  assert.deepEqual(parseHoursRange('09:30-18:00'), { open: 570, close: 1080 });
  assert.deepEqual(parseWeekdays('א עד ה'), [0, 1, 2, 3, 4]);
  assert.deepEqual(parseWeekdays('ראשון עד רביעי'), [0, 1, 2, 3]);
  assert.deepEqual(parseWeekdays('א, ג, ה'), [0, 2, 4]);
  assert.equal(parseDurationText('חצי שעה'), 30);
  assert.equal(parseDurationText('שעה וחצי'), 90);
  assert.equal(parseDurationText('45 דקות'), 45);
});
