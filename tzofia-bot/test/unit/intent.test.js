import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchIntent, wantsToBookNow } from '../../src/core/intent.js';
import { INTENT_CORPUS, BOOK_NOW_CORPUS, NONSENSE_CORPUS } from '../fixtures/intent-corpus.js';

test('כל השאלות במאגר מזוהות נכון', () => {
  const wrong = [];
  for (const [text, expected] of INTENT_CORPUS) {
    const got = matchIntent(text)?.id;
    if (got !== expected) wrong.push(`${text} → ${got}, צריך ${expected}`);
  }
  assert.deepEqual(wrong, []);
});

test('ביטויי "רוצה להזמין" מזוהים', () => {
  for (const text of BOOK_NOW_CORPUS) assert.ok(wantsToBookNow(text), text);
  assert.ok(!wantsToBookNow('כמה עולה?'));
});

test('טקסט לא קשור לא מזוהה כשאלה', () => {
  for (const text of NONSENSE_CORPUS) {
    const m = matchIntent(text);
    assert.ok(!m || m.score < 1.5, `${text} → ${m?.id}`);
  }
});

test('"מעולה" הוא לא שאלת מחיר', () => {
  assert.equal(matchIntent('מעולה, תודה')?.id, 'thanks');
  assert.equal(matchIntent('כמה עולה שעה נוספת?')?.id, 'extra_hour');
});
