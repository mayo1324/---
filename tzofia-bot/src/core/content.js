// תוכן השיחה: כל שאלה שהבוט יודע לענות עליה.
// לכל צומת: נושא, כיתוב כפתור (עד 20 תווים), תשובה (עד שני משפטים), 3 שאלות המשך ומילות זיהוי.
// כל העובדות לקוחות מנתוני העסק (business.js), כך ששינוי מחיר מתעדכן בכל מקום.

import { formatPrice, getPackage } from './business.js';

// אילו נושאים קשורים זה לזה. שאלות ההמשך של צומת חייבות להיות מאותו נושא או מנושא קשור.
export const RELATED_TOPICS = {
  intro: ['intro', 'packages', 'shoot', 'delivery', 'payment', 'booking'],
  packages: ['packages', 'payment', 'booking', 'shoot', 'intro'],
  shoot: ['shoot', 'packages', 'delivery', 'booking', 'intro'],
  delivery: ['delivery', 'shoot', 'intro', 'booking'],
  payment: ['payment', 'packages', 'booking'],
  booking: ['booking', 'payment', 'packages', 'shoot', 'delivery', 'intro'],
};

const p = (b, id) => getPackage(b, id);

export const NODES = {
  welcome: {
    topic: 'intro',
    button: 'מה אפשר לשאול?',
    answer: (b) => `היי, נעים מאוד! 😊 אני העוזר הדיגיטלי של ${b.photographerFullName}, צלמת בריתות.`,
    followups: ['packages', 'book_info', 'what_get'],
    phrases: ['היי', 'הי', 'שלום', 'אהלן', 'הלו', 'בוקר טוב', 'ערב טוב', 'צהריים טובים', 'מה נשמע', 'מה שלומך', 'התחלה', 'תפריט', 'מה אפשר לשאול'],
  },
  packages: {
    topic: 'packages',
    button: 'החבילות והמחירים',
    answer: (b) =>
      `יש שתי חבילות לצילום ברית: ${p(b, 'basic').name} של ${p(b, 'basic').hours} שעות ב־${formatPrice(p(b, 'basic').price)}, ו${p(b, 'extended').name} של ${p(b, 'extended').hours} שעות ב־${formatPrice(p(b, 'extended').price)}. בשתיהן מקבלים את כל התמונות הערוכות בגלריה אישית. 📸`,
    followups: ['pkg_diff', 'extra_hour', 'book'],
    phrases: ['חבילות', 'חבילה', 'מחירים', 'מחירון', 'תמחור', 'הצעת מחיר', 'כמה עולה צילום', 'מחיר צילום', '~מחיר', '~כמה עולה', '~כמה זה עולה', '~עלות', '~כמה כסף', '~כמה לוקחת', '~כמה גובה', '~מה המחיר', '~כמה זה', '~עולה'],
  },
  pkg_diff: {
    topic: 'packages',
    button: 'מה ההבדל ביניהן?',
    answer: (b) =>
      `ה${p(b, 'basic').name} מתאימה אם חשובים לכם ${p(b, 'basic').fit}. ה${p(b, 'extended').name} מתאימה אם חשוב לכם ${p(b, 'extended').fit}.`,
    followups: ['pkg_basic', 'pkg_extended', 'book'],
    phrases: ['הבדל', 'ההבדל', 'מה ההבדל', 'איזו חבילה', 'איזה חבילה', 'מה מתאים', 'מה עדיף', 'מה כדאי לקחת', 'להשוות', 'השוואה', 'מה מתאים לנו'],
  },
  pkg_basic: {
    topic: 'packages',
    button: 'פרטי החבילה הבסיסית',
    answer: (b) =>
      `בחבילה ה${p(b, 'basic').name} יש ${p(b, 'basic').hours} שעות צילום, והיא עולה ${formatPrice(p(b, 'basic').price)}. היא מתאימה אם חשובים לכם ${p(b, 'basic').fit}.`,
    followups: ['book', 'pkg_extended', 'extra_hour'],
    phrases: ['בסיסית', 'החבילה הבסיסית', 'שעתיים', 'חבילה קטנה', '1750'],
  },
  pkg_extended: {
    topic: 'packages',
    button: 'פרטי החבילה המורחבת',
    answer: (b) =>
      `בחבילה ה${p(b, 'extended').name} יש ${p(b, 'extended').hours} שעות צילום, והיא עולה ${formatPrice(p(b, 'extended').price)}. ${b.photographerName} נשארת לצלם כמה שיותר, כך שמקבלים תיעוד מקיף של כל האירוע והאורחים.`,
    followups: ['book', 'pkg_basic', 'extra_hour'],
    phrases: ['מורחבת', 'החבילה המורחבת', 'שלוש שעות', '3 שעות', 'חבילה גדולה', '1950'],
  },
  extra_hour: {
    topic: 'packages',
    button: 'אפשר להוסיף שעה?',
    answer: (b) => `כן, אפשר להוסיף שעת צילום ב־${formatPrice(b.extraHourPrice)}.`,
    followups: ['travel', 'packages', 'book'],
    phrases: ['שעה נוספת', 'שעה נוסף', 'להוסיף שעה', 'עוד שעה', 'תוספת שעה', 'שעות נוספות', 'להאריך', 'הארכה', 'יותר זמן', 'זמן נוסף', 'מתארך', 'יתארך', 'נמשך יותר', 'מחיר לשעה'],
  },
  travel: {
    topic: 'packages',
    button: 'יש תוספת נסיעות?',
    answer: (b) => `כשהנסיעה לאירוע ארוכה משעה, יש תוספת נסיעות של ${formatPrice(b.travelFee)}.`,
    followups: ['where_shoot', 'payment', 'book'],
    phrases: ['נסיעות', 'נסיעה', 'תוספת נסיעות', 'דמי נסיעה', 'מגיעה לכל הארץ', 'כל הארץ', 'רחוק', 'מרחק', '~אזור', 'באיזה אזור', 'צפון', 'דרום', 'מגיעה ל', 'מגיעה עד'],
  },
  shoot_flow: {
    topic: 'shoot',
    button: 'איך נראה יום הצילום?',
    answer: (b) =>
      `בדרך כלל נפגשים לצילומי משפחה מצומצמת חצי שעה לפני תחילת האירוע, ליד האולם או במקום יפה קרוב. משם ממשיכים לצילומים עם המשפחות בקבלת הפנים, ובמהלך האירוע ${b.photographerName} מצלמת את הטקס, את האורחים ואתכם.`,
    followups: ['prepare', 'where_shoot', 'what_get'],
    phrases: ['יום הצילום', 'איך זה עובד', 'איך זה נראה', 'מה קורה ביום', 'תהליך', 'מה מצלמים', 'מה היא מצלמת', 'סדר', 'מתי מגיעה', 'מתי היא מגיעה', 'מתי מתחילים', '~לפני האירוע', 'מצלמת באירוע', 'מצלמים באירוע', 'צילומי משפחה', 'מה כולל הצילום', 'מה כולל'],
  },
  where_shoot: {
    topic: 'shoot',
    button: 'איפה מצלמים?',
    answer: (b) => `${b.photographerName} מגיעה לאולם של האירוע, ואת צילומי המשפחה עושים לידו או במקום יפה קרוב. 🌿`,
    followups: ['travel', 'shoot_flow', 'book'],
    phrases: ['איפה מצלמים', '~איפה', 'מיקום', '~מקום', 'לוקיישן', 'באולם', 'אולם', 'בחוץ', 'בטבע', 'בבית כנסת', 'בית כנסת', 'בבית'],
  },
  prepare: {
    topic: 'shoot',
    button: 'מה כדאי להכין?',
    answer: (b) =>
      `כדאי שהמשפחה הקרובה תהיה מוכנה חצי שעה לפני תחילת האירוע, לצילומי המשפחה. על לבוש וסגנון אפשר להתייעץ עם ${b.photographerName}. 😊`,
    followups: ['shoot_flow', 'human', 'book'],
    phrases: ['להכין', 'להתכונן', 'הכנה', 'מה ללבוש', 'ללבוש', 'לבוש', 'בגדים', 'צבעים', 'מה להביא', 'טיפים', 'טיפ'],
  },
  about: {
    topic: 'intro',
    button: 'מי הצלמת?',
    answer: (b) =>
      `${b.photographerFullName} היא צלמת בריתות, והיא הכי אוהבת לתפוס את הרגעים המרגשים: דמעות של אמא, סנדק מתרגש ומבט של אהבה ביניכם. לפני האירוע היא אוהבת ליצור לכם תמונות משפחתיות שיישארו איתכם שנים.`,
    followups: ['editing', 'packages', 'shoot_flow'],
    phrases: ['מי הצלמת', 'מי את', 'מי זו', 'על הצלמת', 'ניסיון', '~סגנון', '~הסגנון', 'סגנון צילום', 'מי מצלמת', 'תיק עבודות', 'דוגמאות', 'עבודות'],
  },
  editing: {
    topic: 'delivery',
    button: 'איך העריכה?',
    answer: (b) => `העריכה טבעית, ו${b.photographerName} מקפידה שכל תמונה תחמיא לכם. ✨`,
    followups: ['what_get', 'raw_files', 'about'],
    phrases: ['עריכה', 'עורכת', 'ערוכות', 'פוטושופ', 'מעובדות', 'עיבוד'],
  },
  what_get: {
    topic: 'delivery',
    button: 'מה מקבלים בסוף?',
    answer: () =>
      'מקבלים את כל התמונות הערוכות בקישור אישי לגלריה, כמו אלבום אינטרנטי. את הקישור אפשר לשלוח גם לאורחים. 🖼️',
    followups: ['delivery_time', 'raw_files', 'backup'],
    phrases: ['מה מקבלים', 'גלריה', 'אלבום', 'קישור', 'לינק', 'איך מקבלים', 'כמה תמונות', 'תמונות מודפסות', 'הדפסה', 'לשלוח לאורחים', 'אורחים'],
  },
  delivery_time: {
    topic: 'delivery',
    button: 'מתי מקבלים תמונות?',
    answer: (b) => `כל התמונות מגיעות תוך ${b.deliveryBusinessDays} ימי עסקים.`,
    followups: ['backup', 'what_get', 'raw_files'],
    phrases: ['מתי מקבלים', 'תוך כמה זמן', 'כמה זמן לוקח', '~כמה זמן', 'לקבל תמונות', 'מתי התמונות', 'מתי יהיו', 'זמן מסירה', 'מסירה', 'מוכנות', 'יהיו מוכנות'],
  },
  raw_files: {
    topic: 'delivery',
    button: 'יש חומר גלם?',
    answer: () => 'נמסרות תמונות ערוכות בלבד, בלי חומר גלם.',
    followups: ['editing', 'delivery_time', 'what_get'],
    phrases: ['חומר גלם', 'גלם', 'raw', 'קבצים מקוריים', 'לא ערוכות', 'כל הקבצים', 'מקוריות'],
  },
  backup: {
    topic: 'delivery',
    button: 'עד מתי להוריד?',
    answer: () =>
      'את התמונות צריך להוריד ולגבות תוך שבועיים מקבלת הקישור. הקישור כנראה יישאר פעיל עוד הרבה זמן, אבל אין על זה אחריות.',
    followups: ['delivery_time', 'what_get', 'raw_files'],
    phrases: ['להוריד', 'הורדה', 'גיבוי', 'לגבות', '~עד מתי', 'הקישור יפוג', 'יפוג', 'הקישור יימחק', 'הקישור נשמר', 'נשמר לתמיד', 'לתמיד', '~יימחק', '~נשמר', 'כמה זמן הקישור'],
  },
  payment: {
    topic: 'payment',
    button: 'איך משלמים?',
    answer: (b) =>
      `שומרים את התאריך במקדמה של ${formatPrice(b.deposit)}, שיורדת מהמחיר הכולל. את היתרה משלמים ביום הצילומים, ב${b.balanceMethods}.`,
    followups: ['book', 'packages', 'travel'],
    phrases: ['איך משלמים', 'תשלום', 'לשלם', 'משלמים', 'אמצעי תשלום', 'ביט', 'פייבוקס', 'העברה', 'מזומן', 'אשראי', 'כרטיס אשראי', 'תשלומים'],
  },
  deposit: {
    topic: 'payment',
    button: 'כמה המקדמה?',
    answer: (b) => `המקדמה היא ${formatPrice(b.deposit)}, והיא שומרת לכם את התאריך. הסכום יורד מהמחיר הכולל.`,
    followups: ['balance', 'book', 'payment'],
    phrases: ['מקדמה', 'המקדמה', 'כמה מקדמה', 'לשמור תאריך', 'לשמור את התאריך', 'שומרים תאריך', 'שומרים את התאריך', 'שמירת תאריך', 'דמי רצינות'],
  },
  balance: {
    topic: 'payment',
    button: 'מתי משלמים יתרה?',
    answer: (b) => `את היתרה משלמים ביום הצילומים, ב${b.balanceMethods}.`,
    followups: ['deposit', 'packages', 'book'],
    phrases: ['יתרה', 'היתרה', 'שאר התשלום', 'שאר הכסף', 'מתי משלמים', 'יום הצילומים לשלם'],
  },
  book_info: {
    topic: 'booking',
    button: 'איך מזמינים תאריך?',
    answer: (b) =>
      `כותבים לי את תאריך הברית, ואני בודק מול ${b.photographerName} אם הוא פנוי. אם כן, שומרים אותו במקדמה של ${formatPrice(b.deposit)}. 📅`,
    followups: ['book', 'deposit', 'packages'],
    phrases: ['איך מזמינים', 'איך סוגרים', 'איך קובעים', 'להזמין', 'הזמנה', 'לסגור', 'לקבוע', 'תאריכים פנויים', '~פנויה', '~פנוי', 'זמינה', 'זמינות', 'יש לך תאריך', 'תאריך פנוי', 'רוצים להזמין', 'רוצה להזמין', 'רוצים לסגור', 'לשריין', 'שריון'],
  },
  other_events: {
    topic: 'intro',
    button: 'יש עוד סוגי צילום?',
    answer: (b) =>
      `כרגע אני יודע לענות על צילומי ברית. על סוגי צילום אחרים כדאי לדבר עם ${b.photographerName} ישירות.`,
    followups: ['human', 'packages', 'about'],
    phrases: ['בר מצווה', 'בת מצווה', 'חתונה', 'חתונות', 'אירוסין', 'חינה', 'צילומי משפחה בטבע', 'צילומי הריון', 'הריון', 'ניו בורן', 'ניובורן', 'יום הולדת', 'בריתה', 'זבד הבת', 'פדיון הבן', 'פדיון', 'בוק', 'גיל מצוות', 'סוגי צילום', 'עוד צילומים'],
  },
  human: {
    topic: 'intro',
    button: 'לדבר עם צופיה',
    answer: (b) => `אין בעיה, העברתי את הפנייה ל${b.photographerName}, והיא תחזור אליכם בהקדם. 🙏`,
    followups: ['packages', 'shoot_flow', 'what_get'],
    phrases: ['לדבר עם צופיה', 'לדבר איתה', 'נציג', 'בן אדם', 'אדם אמיתי', 'שתתקשר', 'תתקשר', 'להתקשר', '~טלפון', '~לדבר', '~שיחה', 'תחזור אליי', 'תחזרי אליי'],
  },
  thanks: {
    topic: 'intro',
    button: 'תודה',
    answer: () => 'בשמחה! 😊 יש עוד משהו שאפשר לעזור בו?',
    followups: ['packages', 'book_info', 'shoot_flow'],
    phrases: ['תודה', 'תודה רבה', 'תודה רבה רבה', 'מעולה תודה', 'סבבה', 'אחלה', 'מצוין', 'מעולה', 'יופי', 'הבנתי', 'אוקיי', 'אוקי', 'בסדר'],
  },
  fallback: {
    topic: 'intro',
    button: 'מה אפשר לשאול?',
    answer: () => 'לא בטוח שהבנתי. 🙂 אפשר לבחור נושא מהכפתורים או לכתוב שוב במילים אחרות.',
    followups: ['packages', 'book_info', 'human'],
    phrases: [],
  },
};

// כפתורים מיוחדים שאינם צמתים של שאלה ותשובה.
export const ACTION_BUTTONS = {
  book: { title: 'לבדוק תאריך', topic: 'booking' },
  resume: { title: 'להמשיך בהזמנה', topic: 'booking' },
};

export function buttonFor(id) {
  if (ACTION_BUTTONS[id]) return { id, title: ACTION_BUTTONS[id].title };
  const node = NODES[id];
  if (!node) throw new Error(`Unknown button target: ${id}`);
  return { id, title: node.button };
}

export function topicOf(id) {
  if (ACTION_BUTTONS[id]) return ACTION_BUTTONS[id].topic;
  return NODES[id]?.topic;
}

// אילו צמתים אפשר לזהות מטקסט חופשי (לסיווג).
export const INTENT_IDS = Object.keys(NODES).filter((id) => id !== 'fallback');
