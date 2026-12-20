import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDate, parseTime, shiftTime, formatDate, inlineDate, israelMs, israelParts, addDays, daysBetween } from '../../src/core/dates.js';

const NOW = israelMs('2027-03-10', '12:00'); // יום רביעי

test('parseDate: פורמטים מספריים', () => {
  assert.equal(parseDate('14/3', NOW), '2027-03-14');
  assert.equal(parseDate('ברית ב-20.4', NOW), '2027-04-20');
  assert.equal(parseDate('3/2/28', NOW), '2028-02-03');
  assert.equal(parseDate('3/2/2028', NOW), '2028-02-03');
});

test('parseDate: תאריך שעבר בלי שנה עובר לשנה הבאה', () => {
  assert.equal(parseDate('1/2', NOW), '2028-02-01');
});

test('parseDate: מילים', () => {
  assert.equal(parseDate('מחר', NOW), '2027-03-11');
  assert.equal(parseDate('מחרתיים', NOW), '2027-03-12');
  assert.equal(parseDate('ב-10 במרץ', NOW), '2028-03-10'.replace('2028', '2027'));
  assert.equal(parseDate('25 באפריל', NOW), '2027-04-25');
});

test('parseDate: טקסט בלי תאריך', () => {
  assert.equal(parseDate('כמה עולה?', NOW), null);
  assert.equal(parseDate('3 שעות', NOW), null);
});

test('parseTime', () => {
  assert.equal(parseTime('10:30'), '10:30');
  assert.equal(parseTime('בעשר וחצי'), '10:30');
  assert.equal(parseTime('בשש בערב'), '18:00');
  assert.equal(parseTime('בחמש'), '17:00');
  assert.equal(parseTime('9'), '09:00');
  assert.equal(parseTime('אחרי הטקס'), null);
});

test('shiftTime', () => {
  assert.equal(shiftTime('10:00', -30), '09:30');
  assert.equal(shiftTime('00:15', -30), '23:45');
});

test('formatDate ו-inlineDate', () => {
  assert.equal(formatDate('2027-01-14'), 'יום חמישי, 14 בינואר');
  assert.equal(inlineDate('2027-01-14'), 'יום חמישי ה־14 בינואר');
});

test('שעון ישראל, כולל מעבר לשעון קיץ', () => {
  assert.equal(israelParts(israelMs('2027-07-01', '09:00')).time, '09:00');
  assert.equal(israelParts(israelMs('2027-12-01', '21:30')).time, '21:30');
  assert.equal(addDays('2027-03-25', 7), '2027-04-01');
  assert.equal(daysBetween('2027-03-20', '2027-04-02'), 13);
});
