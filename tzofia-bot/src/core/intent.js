// זיהוי כוונה מטקסט חופשי: התאמת ביטויי מפתח בעברית, כולל תחיליות (ו, ה, ב, ל...).
// מילות הביטוי צריכות להופיע לפי הסדר, ומותרת מילה אחת באמצע ("כמה זה עולה" מתאים ל"כמה עולה").
// החזרה: { id, score } או null.

import { NODES } from './content.js';
import { normalize, wordForms } from './text.js';

// ביטוי שמתחיל ב-~ הוא "חלש": מילה כללית. התאמה חזקה תמיד מנצחת התאמה חלשה.
function compilePhrase(phrase) {
  const weak = phrase.startsWith('~');
  const words = normalize(weak ? phrase.slice(1) : phrase).split(' ').filter(Boolean);
  // בצד הביטוי מורידים רק ה' הידיעה ("הבסיסית" = "בסיסית"). בצד הטקסט מורידים את כל התחיליות.
  const forms = words.map((w) => new Set(w.length > 3 && w.startsWith('ה') ? [w, w.slice(1)] : [w]));
  return { words, forms, chars: words.join('').length, weak };
}

// צמתים "חברתיים" (פתיחה, תודה) מנצחים רק כשאין שום שאלה אחרת בהודעה: "היי, כמה עולה?" היא שאלת מחיר.
// סדר העדיפות: התאמה חזקה, אחריה התאמה חלשה (מילה כללית), ובסוף פתיחה או תודה.
const SOCIAL = new Set(['welcome', 'thanks']);

const COMPILED = Object.entries(NODES).map(([id, node]) => ({
  id,
  social: SOCIAL.has(id),
  phrases: node.phrases.map(compilePhrase).filter((ph) => ph.words.length),
}));

// הצורה הקרובה: המילה, ובלי ו' החיבור או ה' הידיעה בלבד ("והמחיר" = "מחיר", אבל "מעולה" לא = "עולה").
function nearForms(w) {
  const forms = new Set([w]);
  let rest = w;
  if (rest.length > 3 && rest.startsWith('ו')) { rest = rest.slice(1); forms.add(rest); }
  if (rest.length > 3 && rest.startsWith('ה')) forms.add(rest.slice(1));
  return forms;
}

// לכל מילה בטקסט: כל הצורות שלה (בלי תחיליות), וגם הצורות הקרובות.
function textWords(text) {
  return normalize(text).split(' ').filter(Boolean).map((w) => ({
    all: wordForms(w),
    near: nearForms(w),
  }));
}

// ביטוי חלש (מילה כללית) מתאים רק למילה כמו שהיא, כדי ש"מעולה" לא ייחשב "עולה".
function sameWord(phraseForms, textWord, weak) {
  const forms = weak ? textWord.near : textWord.all;
  for (const f of phraseForms) if (forms.has(f)) return true;
  return false;
}

function phraseMatches(phrase, words) {
  const n = phrase.forms.length;
  const search = (wi, pi) => {
    if (pi === n) return true;
    const maxGap = pi === 0 ? words.length : 2;
    for (let k = wi; k < Math.min(words.length, wi + maxGap); k += 1) {
      if (sameWord(phrase.forms[pi], words[k], phrase.weak) && search(k + 1, pi + 1)) return true;
    }
    return false;
  };
  return search(0, 0);
}

export function matchIntent(text) {
  const words = textWords(text);
  if (!words.length) return null;
  let best = null;
  for (const { id, social, phrases } of COMPILED) {
    const hits = phrases.filter((ph) => phraseMatches(ph, words));
    if (!hits.length) continue;
    const strong = hits.filter((h) => !h.weak);
    const pool = strong.length ? strong : hits;
    const top = Math.max(...pool.map((h) => h.words.length * 3 + h.chars * 0.1));
    const score = (strong.length ? top : top * 0.5) + 0.3 * (pool.length - 1);
    const tier = strong.length && !social ? 2 : strong.length ? 0 : 1;
    if (!best || tier > best.tier || (tier === best.tier && score > best.score)) best = { id, score, tier };
  }
  return best ? { id: best.id, score: best.score } : null;
}

// ביטויים שאומרים "אני רוצה להזמין עכשיו", ולא רק "איך מזמינים".
const BOOK_NOW = [
  'רוצה להזמין', 'רוצים להזמין', 'רוצה לסגור', 'רוצים לסגור', 'רוצה לשריין', 'רוצים לשריין',
  'לבדוק תאריך', 'לבדוק אם פנוי', 'בואו נסגור', 'בוא נסגור', 'אפשר לסגור', 'אפשר להזמין', 'נשמח להזמין', 'נשמח לסגור',
  'רוצה לקבוע', 'רוצים לקבוע', 'רוצה לתאם', 'רוצים לתאם', 'נשמח לתאם', 'אפשר לתאם', 'לתאם צילומי', 'לתאם צילום', 'פנויה ב', 'את פנויה ב', 'יש לך פנוי ב', 'מעוניינים', 'מעוניינת', 'מעוניין',
].map(compilePhrase);

export function wantsToBookNow(text) {
  const words = textWords(text);
  return BOOK_NOW.some((ph) => phraseMatches(ph, words));
}

// מילים שמסמנות שאלה כללית (ולא תשובה לשאלה של הבוט).
export function looksLikeQuestion(text) {
  const n = normalize(text);
  return /\?/.test(text) || /(^|\s)(כמה|איך|מה|מתי|איפה|האם|למה|יש|אפשר)(\s|$)/.test(n);
}
