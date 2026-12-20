// נתוני העסק. כל המחירים והתנאים כאן לקוחים מקובץ החבילות של צילום ברית.
// שינוי מחיר או תנאי נעשה רק כאן, וכל התשובות של הבוט מתעדכנות לבד.

export const defaultBusiness = {
  photographerName: 'צופיה',
  photographerFullName: 'צופיה קזיוף',
  shootType: 'ברית',
  packages: [
    {
      id: 'basic',
      name: 'בסיסית',
      hours: 2,
      price: 1750,
      fit: 'בעיקר התמונות שלכם לפני הברית והטקס עצמו',
    },
    {
      id: 'extended',
      name: 'מורחבת',
      hours: 3,
      price: 1950,
      fit: 'תיעוד מקיף של כל האירוע והאורחים, בלי לחץ של זמנים',
    },
  ],
  extraHourPrice: 200,
  travelFee: 250,
  deposit: 300,
  balanceMethods: 'מזומן, ביט, פייבוקס או העברה',
  deliveryBusinessDays: 14,
  meetMinutesBefore: 30,
  // איך מעבירים את המקדמה. עדיין לא נקבע, ולכן ברירת המחדל לא ממציאה פרטים.
  depositInstructions: '',
  // קישור לכתיבת ביקורת בגוגל. ריק = הבוט לא שולח בקשת ביקורת.
  googleReviewUrl: '',
};

export function formatPrice(amount) {
  return `${amount.toLocaleString('en-US')} ₪`;
}

export function getPackage(business, id) {
  return business.packages.find((p) => p.id === id) || null;
}
