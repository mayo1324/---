import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkGraph, checkCustomerMessage } from '../../src/core/rules.js';
import { NODES } from '../../src/core/content.js';
import { TEMPLATES } from '../../src/core/templates.js';
import { defaultBusiness } from '../../src/core/business.js';
import { countSentences, countEmoji } from '../../src/core/text.js';

test('לכל תשובה 3 שאלות המשך קשורות (גרף תקין)', () => {
  assert.deepEqual(checkGraph(), []);
});

test('כל תשובה: עד שני משפטים ועד אימוג\'י אחד', () => {
  for (const [id, node] of Object.entries(NODES)) {
    const text = node.answer(defaultBusiness);
    assert.ok(countSentences(text) <= 2, `${id}: ${text}`);
    assert.ok(countEmoji(text) <= 1, `${id}: ${text}`);
    assert.ok(node.button.length <= 20, `${id}: ${node.button}`);
  }
});

test('תבניות: כפתורים עד 25 תווים, לכל היותר 3', () => {
  for (const [name, tpl] of Object.entries(TEMPLATES)) {
    assert.ok(tpl.buttons.length <= 3, name);
    for (const b of tpl.buttons) assert.ok(b.title.length <= 25, `${name}: ${b.title}`);
    assert.ok(countEmoji(tpl.body) <= 1, name);
  }
});

test('הבודק תופס הודעה ארוכה מדי ובלי כפתורים', () => {
  const bad = { to: '1', kind: 'buttons', body: 'א. ב. ג.', buttons: [{ id: 'a', title: 'א' }], meta: { type: 'answer' } };
  const problems = checkCustomerMessage(bad);
  assert.ok(problems.length >= 2, problems.join(','));
});

test('countSentences לא סופר נקודות בתוך קישור או שעה', () => {
  assert.equal(countSentences('הקבלה כאן: https://www.example.co.il/d/1'), 1);
  assert.equal(countSentences('נפגשים ב־10:30. מגיעים מוקדם!'), 2);
});
