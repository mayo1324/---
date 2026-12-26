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

## שתי גרסאות מאותו קוד
- **עמוד פרטי ב-claude.ai** (`src/backend.page.ts`): `npm run page` יוצר `dist-page/site.html`. נתוני השוק הם קבצים לידו, ב-`page/data`, ונכונים ליום שבו נוצרו.
- **שרת Cloudflare** (`src/backend.remote.ts` ו-`worker/`): מחירים חיים.

נתוני השוק: `python3 scripts/market-pack.py LOGO_DIR 2500` (צריך curl, node ו-Pillow; הלוגואים מחבילת npm בשם `us-stock-logos`). ריצה שנקטעה ממשיכה מאותו מקום. המדדים והסחורות רשומים ב-`page/markets.txt` וקרנות הסל ב-`page/funds.txt`.

חדשות העולם: `python3 scripts/world-news.py`, אחרי `market-pack.py`. כותרות בעברית נשמרות ב-`page/world-he.json` לפי כתובת הכתבה. מדדים וחדשות עולם קיימים רק בגרסת העמוד.

נתוני "לפני טרייד" (`src/lib/technical.ts`): ATR ו-RSI לפי Wilder ל-14 ימים, ממוצעים פשוטים, מחזור מול 50 ימי המסחר הקודמים.

עדכון יומי: `scripts/daily.sh` מכין את כל הנתונים מאפס, ו-`scripts/ready.py` בודק אותם ומדפיס את רשימות הקבצים להעלאה. משימה מתוזמנת ב-Claude מריצה את שניהם, מתרגמת כותרות ומעדכנת את קובצי הנתונים של העמוד.

בדיקות דפדפן: `npm run page:check` לעמוד. לשרת: `node scripts/fake-sources.mjs`, `npm run dev -- --port 8799` ו-`node scripts/e2e.cjs`, עם
`APP_PASSWORD=local-test-password`, `TWELVE_KEY=x`, `FINNHUB_KEY=x`, `SOURCES_URL=http://localhost:8798`.

## העלאה
צריך חשבון Cloudflare. יוצרים מסד עם `npx wrangler d1 create stocks`, שמים את המזהה ב-`wrangler.jsonc`, מגדירים את הסודות
`APP_PASSWORD` (לפחות 10 תווים), `FINNHUB_KEY` ו-`TWELVE_KEY` עם `npx wrangler secret put`, ואז `npm run deploy`.

## כללים
- הריפו ציבורי: לא מכניסים אליו מפתחות, גיבויים או מידע אישי.
- רווח לפי מחיר ממוצע, כולל עמלות. נתון חסר מוצג כחסר, ונתון ישן מסומן.
- פיצול מניה לא מתקן עסקאות שכבר נרשמו.
