# המניות שלי

אתר אישי למעקב אחרי מניות אמריקאיות. עברית, ימין לשמאל, קודם כול לטלפון.

המשתמש כותב מה הוא הבין; האתר מביא לבד לוגו, תחום, מחיר, גרף וממוצע 150, ומחשב את הפוזיציה.

## מבנה
- `src/` הממשק (Preact, Lightweight Charts). `src/lib/` חישובים שמשותפים לממשק ולשרת.
- `worker/` השרת (Cloudflare Worker): התחברות, שמירה ב-D1, ומחירים עם מטמון.
- `test/` בדיקות חישוב ושרת. `scripts/e2e.cjs` מעבר על כל האתר בדפדפן בגודל טלפון.

## הרצה מקומית
```
npm install
npm test && npm run check
npm run db:local
npm run dev
```
מפתחות נשמרים ב-`.dev.vars` (לא נכנס לגיט, ראו `.dev.vars.example`).

לבדיקת הדפדפן: `npm run demo` יוצר נתונים, ואז `node scripts/fake-sources.mjs`, `npm run dev -- --port 8799` ו-`node scripts/e2e.cjs`, עם
`APP_PASSWORD=local-test-password`, `TWELVE_KEY=x`, `FINNHUB_KEY=x`, `SOURCES_URL=http://localhost:8798`.

## העלאה
צריך חשבון Cloudflare. יוצרים מסד עם `npx wrangler d1 create stocks`, שמים את המזהה ב-`wrangler.jsonc`, מגדירים את הסודות
`APP_PASSWORD` (לפחות 10 תווים), `FINNHUB_KEY` ו-`TWELVE_KEY` עם `npx wrangler secret put`, ואז `npm run deploy`.

## כללים
- הריפו ציבורי: לא מכניסים אליו מפתחות, גיבויים או מידע אישי.
- רווח לפי מחיר ממוצע, כולל עמלות. נתון חסר מוצג כחסר, ונתון ישן מסומן.
- פיצול מניה לא מתקן עסקאות שכבר נרשמו.
