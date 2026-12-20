// כלי טקסט: נרמול עברית, ספירת אימוג'ים וספירת משפטים.

const NIQQUD = /[\u0591-\u05C7]/g;
const PICTO = /\p{Extended_Pictographic}/u;
const PREFIXES = ['ו', 'ה', 'ב', 'ל', 'מ', 'ש', 'כ'];

export function normalize(text) {
  return String(text || '')
    .replace(NIQQUD, '')
    .replace(/[״"׳'`]/g, '')
    .replace(/[^\p{L}\p{N}\s:/.]/gu, ' ')
    .replace(/[.]/g, ' ')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// מחזיר את כל הצורות של מילה: המילה עצמה, ובלי אות או שתיים של תחילית (ו, ה, ב, ל...).
export function wordForms(word) {
  const forms = new Set([word]);
  let rest = word;
  for (let i = 0; i < 2; i += 1) {
    if (rest.length > 2 && PREFIXES.includes(rest[0])) {
      rest = rest.slice(1);
      forms.add(rest);
    } else break;
  }
  return forms;
}

export function tokenSet(text) {
  const set = new Set();
  for (const word of normalize(text).split(' ')) {
    if (!word) continue;
    for (const form of wordForms(word)) set.add(form);
  }
  return set;
}

const segmenter = new Intl.Segmenter('he', { granularity: 'grapheme' });

export function countEmoji(text) {
  let count = 0;
  for (const { segment } of segmenter.segment(String(text || ''))) {
    if (PICTO.test(segment)) count += 1;
  }
  return count;
}

export function stripEmoji(text) {
  let out = '';
  for (const { segment } of segmenter.segment(String(text || ''))) {
    if (!PICTO.test(segment)) out += segment;
  }
  return out;
}

// סופר משפטים: כל רצף שמסתיים בנקודה, סימן שאלה או קריאה, ועוד שארית בלי סיום.
export function countSentences(text) {
  const clean = stripEmoji(text)
    .replace(/https?:\/\/\S+/g, 'קישור')
    .replace(/\d[.:]\d/g, '0')
    .replace(/\n+/g, ' ')
    .trim();
  if (!clean) return 0;
  const parts = clean.match(/[^.!?]+[.!?]+/g) || [];
  const consumed = parts.join('').length;
  const rest = clean.slice(consumed).trim();
  return parts.length + (rest.replace(/[\s:)(-]/g, '') ? 1 : 0);
}
