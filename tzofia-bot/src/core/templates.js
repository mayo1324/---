// תבניות הודעה של וואטסאפ: הודעות שהבוט יוזם (תזכורות, מעקב וכו').
// את התבניות האלה צריך להגיש לאישור של מטא, בדיוק בנוסח הזה (ראו templates/whatsapp-templates.json).

export const TEMPLATES = {
  shoot_tips: {
    category: 'UTILITY',
    body: 'היי {{1}}, הברית מתקרבת! 😊 כדאי שהמשפחה הקרובה תהיה מוכנה חצי שעה לפני תחילת האירוע, לצילומי המשפחה.',
    example: ['דנה'],
    buttons: [
      { type: 'quick_reply', id: 'shoot_flow', title: 'איך נראה יום הצילום?' },
      { type: 'quick_reply', id: 'prepare', title: 'מה כדאי להכין?' },
      { type: 'quick_reply', id: 'human', title: 'לדבר עם צופיה' },
    ],
  },
  shoot_reminder: {
    category: 'UTILITY',
    body: 'היי {{1}}, תזכורת: מחר {{2}} צופיה מגיעה לצילומי המשפחה, והמקום הוא {{3}}. 📸 לניווט אפשר ללחוץ על הכפתור למטה.',
    example: ['דנה', 'ב־10:00', 'אולם הגן, ירושלים'],
    buttons: [
      { type: 'url', title: 'ניווט ב-Waze', url: 'https://waze.com/ul?{{1}}', example: 'q=Jerusalem&navigate=yes' },
      { type: 'quick_reply', id: 'shoot_flow', title: 'איך נראה יום הצילום?' },
      { type: 'quick_reply', id: 'human', title: 'לדבר עם צופיה' },
    ],
  },
  shoot_reminder_noloc: {
    category: 'UTILITY',
    body: 'היי {{1}}, תזכורת: מחר {{2}} צופיה מגיעה לצילומי המשפחה. 📸 את המיקום המדויק אפשר לתאם איתה.',
    example: ['דנה', 'ב־10:00'],
    buttons: [
      { type: 'quick_reply', id: 'shoot_flow', title: 'איך נראה יום הצילום?' },
      { type: 'quick_reply', id: 'prepare', title: 'מה כדאי להכין?' },
      { type: 'quick_reply', id: 'human', title: 'לדבר עם צופיה' },
    ],
  },
  preg_tips: {
    category: 'UTILITY',
    body: 'היי {{1}}, צילומי ההריון מתקרבים! 😊 אם תרצו להתייעץ על לבוש ושילובי בגדים, זה הזמן לכתוב לצופיה.',
    example: ['דנה'],
    buttons: [
      { type: 'quick_reply', id: 'preg_prepare', title: 'מה ללבוש בצילומים?' },
      { type: 'quick_reply', id: 'preg_flow', title: 'איך זה מתנהל?' },
      { type: 'quick_reply', id: 'human', title: 'לדבר עם צופיה' },
    ],
  },
  preg_reminder: {
    category: 'UTILITY',
    body: 'היי {{1}}, תזכורת: מחר {{2}} נפגשים עם צופיה לצילומי ההריון, והמקום הוא {{3}}. 📸 לניווט אפשר ללחוץ על הכפתור למטה.',
    example: ['דנה', 'ב־17:00', 'ירושלים'],
    buttons: [
      { type: 'url', title: 'ניווט ב-Waze', url: 'https://waze.com/ul?{{1}}', example: 'q=Jerusalem&navigate=yes' },
      { type: 'quick_reply', id: 'preg_prepare', title: 'מה ללבוש בצילומים?' },
      { type: 'quick_reply', id: 'human', title: 'לדבר עם צופיה' },
    ],
  },
  preg_reminder_noloc: {
    category: 'UTILITY',
    body: 'היי {{1}}, תזכורת: מחר {{2}} נפגשים עם צופיה לצילומי ההריון. 📸 את המיקום המדויק אפשר לתאם איתה.',
    example: ['דנה', 'ב־17:00'],
    buttons: [
      { type: 'quick_reply', id: 'preg_prepare', title: 'מה ללבוש בצילומים?' },
      { type: 'quick_reply', id: 'preg_flow', title: 'איך זה מתנהל?' },
      { type: 'quick_reply', id: 'human', title: 'לדבר עם צופיה' },
    ],
  },
  review_request: {
    category: 'MARKETING',
    body: 'היי {{1}}, מקווים שנהניתם מהתמונות! 😊 נשמח מאוד אם תכתבו כמה מילים על הצילום בגוגל.',
    example: ['דנה'],
    buttons: [
      { type: 'url', title: 'לכתיבת ביקורת', url: '{{REVIEW_URL}}' },
      { type: 'quick_reply', id: 'backup', title: 'עד מתי להוריד?' },
      { type: 'quick_reply', id: 'human', title: 'לדבר עם צופיה' },
    ],
  },
  lead_followup: {
    category: 'MARKETING',
    body: 'היי {{1}}, רציתי לבדוק אם נשארו לכם שאלות על הצילומים. 😊',
    example: ['דנה'],
    buttons: [
      { type: 'quick_reply', id: 'prices', title: 'החבילות והמחירים' },
      { type: 'quick_reply', id: 'book_info', title: 'איך מזמינים תאריך?' },
      { type: 'quick_reply', id: 'human', title: 'לדבר עם צופיה' },
    ],
  },
  anniversary: {
    category: 'MARKETING',
    body: 'היי {{1}}, היום לפני שנה צופיה צילמה את הברית שלכם! 🎂 אם תרצו לתאם צילום נוסף, היא תשמח לשמוע.',
    example: ['דנה'],
    buttons: [
      { type: 'quick_reply', id: 'human', title: 'לדבר עם צופיה' },
      { type: 'quick_reply', id: 'about', title: 'מי הצלמת?' },
      { type: 'quick_reply', id: 'thanks', title: 'תודה' },
    ],
  },
  admin_alert: {
    category: 'UTILITY',
    body: 'עדכון חדש מהבוט: {{1}}. כדי לראות את הפרטים, כתבי לי "ממתינים".',
    example: ['בקשה חדשה לצילום ברית'],
    buttons: [],
  },
};

export function renderTemplate(name, params) {
  const tpl = TEMPLATES[name];
  if (!tpl) throw new Error(`Unknown template ${name}`);
  return tpl.body.replace(/\{\{(\d+)\}\}/g, (_, i) => params[Number(i) - 1] ?? '');
}
