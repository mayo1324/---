---
name: luxury-landing-pages
description: Builds luxury, Apple style, Hebrew RTL landing pages for small businesses (beauty studios, salons, clinics, coaches, boutiques, cafes and similar), in the house style first built for the "Bar Eyebrows" brow studio. Two color palette, liquid glass UI, buttery smooth scroll with GSAP and Lenis, a cinematic 3D product intro, soft UI sounds, a full English toggle, accessibility and privacy pages, and a variation system so each new site is a sibling of the template, not a copy. Includes the full template source and scripts that generate fonts, 3D product renders, icons, share images and gallery crops. Use this skill whenever the user wants a website, landing page, דף נחיתה, אתר לעסק, אתר ללקוח, or "another site in our style" for a business, or mentions building a site for a new client, even if they do not name the template, the style or this skill.
---

# דפי נחיתה יוקרתיים לעסקים קטנים

הסקיל הזה בונה דפי נחיתה בסגנון הבית של הסטודיו: האתר הראשון היה של **Bar Eyebrows**, סטודיו לגבות, והקוד שלו הוא התבנית. כל אתר חדש צריך להרגיש שיצא מאותו סטודיו (אותה רמה, אותה גלילה, אותה תחושה של מוצר של אפל), אבל להיות שונה באמת: צבעים, פונטים, צורות, פריסות ורגע פתיחה משלו.

## מה יש בסקיל

* `references/guide.md`: **המדריך המלא.** קרא אותו כולו לפני שאתה מתחיל. הוא כולל את כללי הברזל, מערכת הווריאציות (סעיף 2.5), השאלות למשתמש, מערכת העיצוב עם כל המספרים, מבנה הסקשנים, האנגלית, הנכסים, הביצועים, הבדיקות וההעלאה לאוויר.
* `assets/template/`: האתר של בר, מוכן להעתקה. HTML, CSS ו JS נקיים, בלי framework.
* `scripts/`: ערכת כלים לנכסים. `fonts.sh` מוריד פונטים, `make-assets.js` מייצר את כל התמונות מקובץ `assets.config.json` (יש בו דוגמה), `render.html` היא סצנת התלת ממד של המוצר, ו `qa.js` מריץ בדיקות.

## תהליך העבודה

1. **קרא את `references/guide.md`** מההתחלה ועד הסוף, ועיין בקבצי התבנית. הרמה של התוצאה תלויה בזה שאתה מבין את הפרטים הקטנים, לא רק את המבנה.
2. **שאל את המשתמש בצ׳אט** את השאלות מסעיף 3 במדריך, בהודעה אחת קצרה וממוספרת. שאל רק על מה שהוא עוד לא סיפר. המשתמש לא רוצה למלא טפסים או מסמכים: הוא עונה בצ׳אט, ואם אין לו תשובה לשאלה שאינה קריטית, אתה מציע והוא מאשר.
3. **הצע כרטיס כיוון** (סעיף 2.5): מה נבחר בכל אחד מ 10 החוגים, ובשורה אחת במה זה שונה מבר. לפחות 6 חוגים משתנים, ותמיד הפלטה, הפונטים והרגע המיוחד. חכה לאישור.
4. **ייצר נכסים**: `bash scripts/fonts.sh <site> <font ids>`, מלא `assets.config.json`, הרץ `node scripts/make-assets.js <config>`. אם המוצר של הלקוח הוא לא בקבוקון, שנה את הגיאומטריה ב `render.html` ושמור על התאורה, החומרים והמצלמה.
5. **בנה** מתוך עותק של `assets/template/`: פלטה, פונטים ושפת צורות קודם, אחר כך הפריסות החדשות, התוכן, האיור הייחודי (במקום `brow.js`), ציר הזמן של הפתיחה, ומילון האנגלית ב `i18n.js`.
6. **בדוק** עם `scripts/qa.js` ב 390, 375 ו 1440 פיקסלים, ועם `intro`. הסתכל בעיניים על כל צילום מסך. תקן ובדוק שוב.
7. **הצג** למשתמש, אסוף הערות בסבבים, ובסוף העלה לאוויר לפי סעיף 10.

## הכי חשוב לזכור

* **שני צבעים בלבד**, וכל השאר שקיפויות שלהם. זה מה שנותן את התחושה היוקרתית והשקטה.
* **בלי מקפים בטקסט שהגולש רואה.** זו העדפה חזקה של המשתמש. גם בהודעות שלך אליו, כתוב בלי מקפים.
* **הכל בעברית**, כולל aria-label, alt וכותרת הלשונית, עם כפתור EN שמחליף את הכל לאנגלית טבעית ומושלמת. בסוף בודקים שלא נשארה אף מילה בעברית במצב אנגלית.
* **הגלילה צמודה לגלילה (scrub)**, כדי שדברים יצופו פנימה ולא יקפצו. המשתמש רגיש מאוד לתחושה "רובוטית".
* **הטלפון קודם.** רוב הגולשים מגיעים מאינסטגרם. בטלפון: בלי backdrop-filter, המסך הראשון מראה גם כותרת וגם מוצר, ואין אלמנט שנצמד לקצה המסך.
* **לא ממציאים** המלצות, מספרים או פרסים. תמונות אמיתיות של הלקוח מופיעות רק בגלריה.
* **וריאציה שנראית פחות טוב מהמקור לא נכנסת.** עדיף שינוי קטן ומושלם משינוי גדול ובינוני.
