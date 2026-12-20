// נתוני העסק. כל המחירים והתנאים כאן לקוחים מקבצי החבילות של צופיה (צילום ברית וצילומי הריון).
// שינוי מחיר או תנאי נעשה רק כאן, וכל התשובות של הבוט מתעדכנות לבד.

export const defaultBusiness = {
  photographerName: 'צופיה',
  photographerFullName: 'צופיה קזיוף',
  contactPhone: '050-3636315',
  services: {
    brit: { label: 'צילום ברית', of: 'צילום הברית', admin: 'צילום ברית' },
    pregnancy: { label: 'צילומי הריון', of: 'צילומי ההריון', admin: 'צילומי הריון' },
  },
  packages: [
    {
      id: 'basic',
      service: 'brit',
      name: 'בסיסית',
      hours: 2,
      duration: '2 שעות',
      price: 1750,
      fit: 'בעיקר התמונות שלכם לפני הברית והטקס עצמו',
    },
    {
      id: 'extended',
      service: 'brit',
      name: 'מורחבת',
      hours: 3,
      duration: '3 שעות',
      price: 1950,
      fit: 'תיעוד מקיף של כל האירוע והאורחים, בלי לחץ של זמנים',
    },
    {
      id: 'preg_short',
      service: 'pregnancy',
      name: 'קצרה',
      hours: 1,
      duration: 'שעה',
      photos: 80,
      price: 1250,
      fit: 'זוג או למשפחה עם ילד אחד, שרוצים תמונות בזמן מתומצת וקולע, בלי החלפת בגדים',
    },
    {
      id: 'preg_extended',
      service: 'pregnancy',
      name: 'מורחבת',
      hours: 1.5,
      duration: 'שעה וחצי',
      photos: 120,
      price: 1450,
      fit: 'משפחה עם כמה ילדים, או אם רוצים לגוון במיקומים ובבגדים וליהנות מיותר זמן ביחד',
    },
  ],
  // צילום ברית: שעה נוספת ותוספת נסיעות. צילומי הריון: חצי שעה נוספת, והמחיר כולל נסיעות.
  extraHourPrice: 200,
  travelFee: 250,
  pregnancyExtraHalfHourPrice: 200,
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

export function packagesOf(business, service) {
  return business.packages.filter((p) => p.service === service);
}
