// תוכן השיחה: כל שאלה שהבוט יודע לענות עליה.
// לכל צומת: נושא, כיתוב כפתור (עד 20 תווים), תשובה (עד שני משפטים), 3 שאלות המשך ומילות זיהוי.
// כל העובדות לקוחות מנתוני העסק (business.js), כך ששינוי מחיר מתעדכן בכל מקום.

import { formatPrice, getPackage } from './business.js';

// אילו נושאים קשורים זה לזה. שאלות ההמשך של צומת חייבות להיות מאותו נושא או מנושא קשור.
// הנושא pregnancy הוא כל מה שקשור לצילומי הריון (חבילות, לבוש, מקום).
export const RELATED_TOPICS = {
  intro: ['intro', 'packages', 'shoot', 'delivery', 'payment', 'booking', 'pregnancy'],
  packages: ['packages', 'payment', 'booking', 'shoot', 'intro'],
  shoot: ['shoot', 'packages', 'delivery', 'booking', 'intro'],
  pregnancy: ['pregnancy', 'payment', 'booking', 'delivery', 'intro'],
  delivery: ['delivery', 'shoot', 'intro', 'booking', 'pregnancy'],
  payment: ['payment', 'packages', 'booking', 'pregnancy', 'intro'],
  booking: ['booking', 'payment', 'packages', 'shoot', 'delivery', 'intro', 'pregnancy'],
};

const p = (b, id) => getPackage(b, id);

export const NODES = {
  welcome: {
    topic: 'intro',
    button: 'מה אפשר לשאול?',
    answer: (b) => `היי, נעים מאוד! 😊 אני העוזר הדיגיטלי של ${b.photographerFullName}, שמצלמת בריתות וצילומי הריון.`,
    followups: ['packages', 'preg_packages', 'book_info'],
    phrases: ['היי', 'הי', 'שלום', 'אהלן', 'הלו', 'בוקר טוב', 'ערב טוב', 'צהריים טובים', 'מה נשמע', 'מה שלומך', 'התחלה', 'תפריט', 'מה אפשר לשאול'],
  },
  prices: {
    topic: 'intro',
    button: 'החבילות והמחירים',
    answer: (b) =>
      `צילום ברית מתחיל ב־${formatPrice(p(b, 'basic').price)}, וצילומי הריון מתחילים ב־${formatPrice(p(b, 'preg_short').price)}. על איזה צילום תרצו לשמוע?`,
    followups: ['packages', 'preg_packages', 'book_info'],
    phrases: ['חבילות', 'חבילה', 'מחירים', 'מחירון', 'תמחור', 'הצעת מחיר', '~מחיר', '~כמה עולה', '~כמה זה עולה', '~עלות', '~כמה כסף', '~כמה לוקחת', '~כמה גובה', '~מה המחיר', '~כמה זה', '~עולה'],
  },
  packages: {
    topic: 'packages',
    button: 'מחירי צילום ברית',
    answer: (b) =>
      `יש שתי חבילות לצילום ברית: ${p(b, 'basic').name} של ${p(b, 'basic').hours} שעות ב־${formatPrice(p(b, 'basic').price)}, ו${p(b, 'extended').name} של ${p(b, 'extended').hours} שעות ב־${formatPrice(p(b, 'extended').price)}. בשתיהן מקבלים את כל התמונות הערוכות בגלריה אישית. 📸`,
    followups: ['pkg_diff', 'extra_hour', 'book'],
    phrases: ['כמה עולה צילום ברית', 'כמה עולה ברית', 'לוקחת לברית', 'גובה לברית', 'מחיר צילום ברית', 'מחיר ברית', 'מחיר לברית', 'חבילות ברית', 'חבילות לברית', 'חבילה לברית', 'מחירי צילום ברית', 'עולה צילום ברית', '~צילום ברית', '~צילום לברית', '~לברית', '~ברית'],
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
    answer: (b) => `בצילום ברית, כשהנסיעה לאירוע ארוכה משעה, יש תוספת נסיעות של ${formatPrice(b.travelFee)}. בצילומי הריון המחיר כבר כולל נסיעות.`,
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
      `${b.photographerFullName} מצלמת בריתות וצילומי הריון, והיא הכי אוהבת לתפוס את הרגעים המרגשים: דמעות של אמא, סנדק מתרגש ומבט של אהבה ביניכם. היא מדריכה ומכוונת אתכם בצילומים, ויוצרת תמונות משפחתיות שיישארו איתכם שנים.`,
    followups: ['editing', 'prices', 'shoot_flow'],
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
      'מקבלים את כל התמונות הערוכות בקישור אישי לגלריה, כמו אלבום אינטרנטי. את הקישור אפשר לשלוח גם למשפחה ולחברים. 🖼️',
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
    followups: ['book', 'prices', 'travel'],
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
    followups: ['deposit', 'prices', 'book'],
    phrases: ['יתרה', 'היתרה', 'שאר התשלום', 'שאר הכסף', 'מתי משלמים', 'יום הצילומים לשלם'],
  },
  book_info: {
    topic: 'booking',
    button: 'איך מזמינים תאריך?',
    answer: (b) =>
      `כותבים לי את התאריך שמתאים לכם, ואני בודק מול ${b.photographerName} אם הוא פנוי. אם כן, שומרים אותו במקדמה של ${formatPrice(b.deposit)}. 📅`,
    followups: ['book', 'deposit', 'prices'],
    phrases: ['איך מזמינים', 'איך סוגרים', 'איך קובעים', 'להזמין', 'הזמנה', 'לסגור', 'לקבוע', 'תאריכים פנויים', '~פנויה', '~פנוי', 'זמינה', 'זמינות', 'יש לך תאריך', 'תאריך פנוי', 'רוצים להזמין', 'רוצה להזמין', 'רוצים לסגור', 'לשריין', 'שריון'],
  },
  other_events: {
    topic: 'intro',
    button: 'יש עוד סוגי צילום?',
    answer: (b) =>
      `${b.photographerName} מצלמת בריתות וצילומי הריון. על סוגי צילום אחרים כדאי לדבר איתה ישירות.`,
    followups: ['human', 'packages', 'preg_packages'],
    phrases: ['בר מצווה', 'בת מצווה', 'חתונה', 'חתונות', 'אירוסין', 'חינה', 'צילומי משפחה בטבע', 'ניו בורן', 'ניובורן', 'יום הולדת', 'בריתה', 'זבד הבת', 'פדיון הבן', 'פדיון', 'בוק', 'גיל מצוות', 'סוגי צילום', 'עוד צילומים'],
  },
  preg_packages: {
    topic: 'pregnancy',
    button: 'מחירי צילומי הריון',
    answer: (b) =>
      `לצילומי הריון יש שתי חבילות: ${p(b, 'preg_short').name} של ${p(b, 'preg_short').duration} (כ־${p(b, 'preg_short').photos} תמונות) ב־${formatPrice(p(b, 'preg_short').price)}, ו${p(b, 'preg_extended').name} של ${p(b, 'preg_extended').duration} (כ־${p(b, 'preg_extended').photos} תמונות) ב־${formatPrice(p(b, 'preg_extended').price)}. המחיר כולל נסיעות. 🤍`,
    followups: ['preg_diff', 'preg_prepare', 'book_preg'],
    phrases: ['כמה עולה צילומי הריון', 'כמה עולה צילום הריון', 'מחיר צילומי הריון', 'מחיר צילום הריון', 'מחירי צילומי הריון', 'חבילות הריון', 'חבילות לצילומי הריון', 'חבילה להריון', 'עולה צילומי הריון', 'עולה צילום הריון', '~צילומי הריון', '~צילום הריון', '~הריון', '~בהריון', '~מצלמת הריון'],
  },
  preg_diff: {
    topic: 'pregnancy',
    button: 'קצרה או מורחבת?',
    answer: (b) =>
      `ה${p(b, 'preg_short').name} מתאימה ל${p(b, 'preg_short').fit}. ה${p(b, 'preg_extended').name} מתאימה ל${p(b, 'preg_extended').fit}.`,
    followups: ['preg_short', 'preg_extended', 'book_preg'],
    phrases: ['קצרה או מורחבת', 'החבילה הקצרה או', 'הבדל בין הקצרה'],
  },
  preg_short: {
    topic: 'pregnancy',
    button: 'החבילה הקצרה',
    answer: (b) =>
      `בחבילה ה${p(b, 'preg_short').name} יש ${p(b, 'preg_short').duration} של צילומים וכ־${p(b, 'preg_short').photos} תמונות, והיא עולה ${formatPrice(p(b, 'preg_short').price)} כולל נסיעות. היא מתאימה ל${p(b, 'preg_short').fit}.`,
    followups: ['book_preg', 'preg_extended', 'preg_extra'],
    phrases: ['קצרה', 'החבילה הקצרה', 'חבילה קצרה', '1250', '80 תמונות'],
  },
  preg_extended: {
    topic: 'pregnancy',
    button: 'שעה וחצי של צילום',
    answer: (b) =>
      `בחבילה ה${p(b, 'preg_extended').name} יש ${p(b, 'preg_extended').duration} של צילומים וכ־${p(b, 'preg_extended').photos} תמונות, והיא עולה ${formatPrice(p(b, 'preg_extended').price)} כולל נסיעות. היא מתאימה ל${p(b, 'preg_extended').fit}.`,
    followups: ['book_preg', 'preg_short', 'preg_extra'],
    phrases: ['שעה וחצי', '1450', '120 תמונות'],
  },
  preg_extra: {
    topic: 'pregnancy',
    button: 'אפשר להאריך?',
    answer: (b) => `כן, בצילומי הריון אפשר להוסיף חצי שעה של צילומים ב־${formatPrice(b.pregnancyExtraHalfHourPrice)}.`,
    followups: ['preg_packages', 'preg_prepare', 'book_preg'],
    phrases: ['חצי שעה נוספת', 'עוד חצי שעה', 'להוסיף חצי שעה', 'תוספת חצי שעה'],
  },
  preg_prepare: {
    topic: 'pregnancy',
    button: 'מה ללבוש בצילומים?',
    answer: (b) =>
      `לפני הצילומים אפשר להתייעץ עם ${b.photographerName} על לבוש ושילובי בגדים, והיא גם שולחת לכם מדריך מפורט. 👗`,
    followups: ['preg_where', 'preg_diff', 'book_preg'],
    phrases: ['שילובי בגדים', 'מדריך לבוש', 'החלפת בגדים', 'להחליף בגדים'],
  },
  preg_where: {
    topic: 'pregnancy',
    button: 'איפה מצלמים הריון?',
    answer: (b) => `את המקום לצילומים מתאמים עם ${b.photographerName}, ובחבילה המורחבת אפשר גם לגוון במיקומים. 🌿`,
    followups: ['preg_prepare', 'preg_packages', 'book_preg'],
    phrases: ['לגוון במיקומים', 'כמה מיקומים'],
  },
  preg_flow: {
    topic: 'pregnancy',
    button: 'איך זה מתנהל?',
    answer: (b) => `בצילומי ההריון ${b.photographerName} מדריכה ומכוונת אתכם לאורך כל הזמן, ומתעדת את השמחה שלכם יחד עם המשפחה. 😊`,
    followups: ['preg_prepare', 'preg_where', 'what_get'],
    phrases: ['להדריך', 'מדריכה', 'מכוונת', 'פוזות', 'אנחנו לא מצטלמים טוב', 'לא פוטוגניים', 'מתביישים', 'עם הילדים'],
  },
  human: {
    topic: 'intro',
    button: 'לדבר עם צופיה',
    answer: (b) => `אין בעיה, העברתי את הפנייה ל${b.photographerName}, והיא תחזור אליכם בהקדם. 🙏`,
    followups: ['prices', 'what_get', 'about'],
    phrases: ['לדבר עם צופיה', 'לדבר איתה', 'נציג', 'בן אדם', 'אדם אמיתי', 'שתתקשר', 'תתקשר', 'להתקשר', '~טלפון', '~לדבר', '~שיחה', 'תחזור אליי', 'תחזרי אליי'],
  },
  thanks: {
    topic: 'intro',
    button: 'תודה',
    answer: () => 'בשמחה! 😊 יש עוד משהו שאפשר לעזור בו?',
    followups: ['prices', 'book_info', 'about'],
    phrases: ['תודה', 'תודה רבה', 'תודה רבה רבה', 'מעולה תודה', 'סבבה', 'אחלה', 'מצוין', 'מעולה', 'יופי', 'הבנתי', 'אוקיי', 'אוקי', 'בסדר'],
  },
  fallback: {
    topic: 'intro',
    button: 'מה אפשר לשאול?',
    answer: () => 'לא בטוח שהבנתי. 🙂 אפשר לבחור נושא מהכפתורים או לכתוב שוב במילים אחרות.',
    followups: ['prices', 'book_info', 'human'],
    phrases: [],
  },
};

// כפתורים מיוחדים שאינם צמתים של שאלה ותשובה.
export const ACTION_BUTTONS = {
  book: { title: 'לבדוק תאריך', topic: 'booking' },
  book_preg: { title: 'לתאם צילומי הריון', topic: 'booking' },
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
