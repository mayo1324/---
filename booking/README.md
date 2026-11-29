# תורבוט – קביעת תורים בוואטסאפ

מערכת שמאפשרת ללקוחות של עסק לקבוע תור לבד בוואטסאפ, לפי מסמך האפיון.
בעל העסק מתקין הכל בשיחת וואטסאפ עם הבוט, ומקבל התראות וסיכום ערב.

## מה יש במערכת

| חלק | איפה |
| --- | --- |
| שיחת לקוח: בקשה חופשית, תפריט, הצעת שעות חלופיות, אישור, ביטול, שינוי, רשימת המתנה | `src/bot/customer.js` |
| שיחת בעל עסק: התקנה מודרכת, שינוי הגדרות במילים, "מה יש לי מחר" | `src/bot/owner.js` |
| ניתוב הודעות: מספר העסק / מספר המערכת (גיבוי) / בעלי עסקים | `src/bot/router.js` |
| חישוב שעות פנויות (שעות פעילות, חסימות, תורים, יומן גוגל) | `src/availability.js` |
| תזכורת יום לפני, התראה על מי שלא אישר, סיכום ערב | `src/scheduler.js` |
| ביטול → רשימת המתנה → הראשון שלוחץ מקבל | `src/booking.js` |
| AI (Claude) לחילוץ שירות/יום/שעה, עם גיבוי של חוקים בעברית | `src/ai.js`, `src/nlp.js` |
| וואטסאפ Cloud API + Coexistence (Embedded Signup) | `src/channels/whatsapp.js`, `public/connect.html` |
| יומן גוגל | `src/calendar.js` |
| כפתור לאתר שמתלבש על הצבעים והפונט | `src/widget.js` → `/w/<code>.js` |
| לוח ניהול (טלפון) | `public/dashboard.html` → `/d/<token>` |
| סימולטור וואטסאפ לבדיקות והדגמה | `public/sim.html` → `/sim` |

החלטות בשאלות הפתוחות באפיון:
- רשימת המתנה נשלחת עד **שעה** לפני התור (ניתן לשינוי בלוח הניהול).
- ההודעה נשלחת **לכולם ביחד**, והראשון שלוחץ מקבל.

## הרצה מקומית

```bash
cd booking
npm install
npm start          # http://localhost:3000 , סימולטור: http://localhost:3000/sim
npm test
```

בלי משתני סביבה המערכת רצה במצב סימולציה: כל ההודעות מוצגות בסימולטור, בלי וואטסאפ אמיתי.

## העלאה לאוויר

הקובץ `render.yaml` בשורש הריפו מגדיר שרת ב־Render עם דיסק לשמירת מסד הנתונים.
אפשר גם כל שירות שמריץ Docker (Railway, Fly.io) – רק לחבר דיסק ל־`/data`.

## חיבור לוואטסאפ אמיתי (Meta)

1. ב־[developers.facebook.com](https://developers.facebook.com) יוצרים אפליקציה מסוג Business ומוסיפים את WhatsApp.
2. מוסיפים מספר טלפון ל"מספר המערכת" (המספר שבעלי העסקים מדברים איתו). ממלאים:
   `WHATSAPP_TOKEN` (טוקן קבוע של System User), `WHATSAPP_SYSTEM_NUMBER_ID`, `WHATSAPP_SYSTEM_NUMBER`, `WHATSAPP_APP_SECRET`.
3. Webhook: כתובת `BASE_URL/webhook`, טוקן אימות = `WHATSAPP_VERIFY_TOKEN`, מנויים ל־`messages`.
4. לחיבור המספר של כל עסק (Coexistence): Facebook Login for Business → Configuration מסוג WhatsApp Embedded Signup.
   ממלאים `META_APP_ID`, `META_CONFIG_ID`. ההרשמה דורשת אישור Tech Provider ממטא.
5. תבניות הודעה (לאשר ב־WhatsApp Manager, שפה: עברית, קטגוריה Utility):

| שם | גוף | כפתורים (Quick reply) |
| --- | --- | --- |
| `appointment_reminder` | היי {{1}}, מחר ב־{{3}} יש לך תור ב{{2}} ({{4}}). מגיע/ה? | מגיע ✓ · צריך לשנות |
| `waitlist_slot_open` | 🎉 התפנה תור ב{{1}}, {{2}}! מי שלוחץ ראשון מקבל. | אני רוצה! |
| `owner_alert` | עדכון מהבוט: {{1}} | – |

תבניות נשלחות רק כשעברו 24 שעות מההודעה האחרונה של הלקוח. בתוך החלון נשלחות הודעות רגילות עם כפתורים.

## התראות על תקלות

`ADMIN_PHONE` = מספר הוואטסאפ שלך. כשמשהו נכשל (טיפול בהודעה, תזכורות, שליחה לוואטסאפ, יומן גוגל, AI, שגיאת שרת)
נשלחת אליך הודעה מהמספר של המערכת עם סוג התקלה, העסק והשגיאה. אותה תקלה נשלחת לכל היותר פעם ב־30 דקות.

## AI

`ANTHROPIC_API_KEY` מפעיל הבנה חכמה של הודעות חופשיות (מודל `claude-haiku-5-5`, זול ומהיר; ניתן לשנות ב־`ANTHROPIC_MODEL`).
ה־AI רק מחלץ נתונים. הקוד מנהל את השיחה. בלי מפתח, או אם הקריאה נכשלת, משתמשים במנתח חוקים בעברית.

## יומן גוגל

ב־Google Cloud Console: מפעילים Google Calendar API, יוצרים OAuth Client מסוג Web,
Redirect URI: `BASE_URL/google/callback`. ממלאים `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
