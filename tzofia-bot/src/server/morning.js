// חיבור למורנינג (חשבונית ירוקה): הפקת קבלה על המקדמה, כשהצלמת מאשרת שהמקדמה התקבלה.
// לפני הפעלה אמיתית: לבדוק בסביבת הבדיקות של מורנינג (MORNING_SANDBOX=true) את סוג המסמך ואת סוג התשלום.

import { todayIn } from '../core/dates.js';

const PROD = 'https://api.greeninvoice.co.il/api/v1';
const SANDBOX = 'https://sandbox.d.greeninvoice.co.il/api/v1';

export function createMorningClient({
  apiId,
  apiSecret,
  sandbox = false,
  documentType = 400, // 400 = קבלה. לעוסק מורשה ייתכן שצריך 320 (חשבונית מס קבלה)
  paymentType = 4, // 4 = העברה בנקאית. לבדוק מול הקודים של מורנינג
  fetchImpl = globalThis.fetch,
} = {}) {
  if (!apiId || !apiSecret) return null;
  const base = sandbox ? SANDBOX : PROD;
  let token = null;
  let tokenExpires = 0;

  async function request(path, body, auth = true) {
    const headers = { 'Content-Type': 'application/json' };
    if (auth) headers.Authorization = `Bearer ${await getToken()}`;
    const res = await fetchImpl(`${base}${path}`, { method: 'POST', headers, body: JSON.stringify(body) });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = { raw: text }; }
    if (!res.ok) {
      const message = data?.errorMessage || data?.message || `HTTP ${res.status}`;
      throw new Error(`מורנינג: ${message}`);
    }
    return data;
  }

  async function getToken() {
    if (token && Date.now() < tokenExpires - 60_000) return token;
    const data = await request('/account/token', { id: apiId, secret: apiSecret }, false);
    token = data.token;
    // התוקף מגיע בשניות (expires). אם לא הגיע, מניחים שעה.
    tokenExpires = data.expires ? Number(data.expires) * 1000 : Date.now() + 3600_000;
    return token;
  }

  async function createDepositReceipt({ booking, business }) {
    const today = todayIn(Date.now());
    const doc = await request('/documents', {
      type: documentType,
      lang: 'he',
      currency: 'ILS',
      vatType: 0,
      description: `מקדמה ל${business.services?.[booking.service || 'brit']?.label || 'צילום'}, ${booking.date}`,
      client: { name: booking.fullName, phone: booking.phone, add: true },
      income: documentType === 400 ? undefined : [
        { description: `מקדמה ל${business.services?.[booking.service || 'brit']?.label || 'צילום'} (${booking.date})`, quantity: 1, price: business.deposit, currency: 'ILS', vatType: 1 },
      ],
      payment: [{ date: today, type: paymentType, price: business.deposit, currency: 'ILS' }],
      remarks: 'המקדמה שומרת את התאריך ויורדת מהמחיר הכולל.',
    });
    const url = doc?.url?.he || doc?.url?.origin || (typeof doc?.url === 'string' ? doc.url : null);
    return { id: doc?.id ?? null, number: doc?.number ?? null, url };
  }

  return { createDepositReceipt };
}
