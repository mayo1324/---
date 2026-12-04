# Builds site-blueprint.md: the guide plus the full template source.
import os
H=os.path.dirname(os.path.abspath(__file__)); S=os.path.join(H,'..','bars-eyebrows')
parts=[open(os.path.join(H,'guide.md'),encoding='utf-8').read().rstrip()+'\n']
files=[('index.html','html'),('styles.css','css'),('main.js','js'),('brow.js','js'),('sound.js','js'),('i18n.js','js'),
       ('accessibility.html','html'),('privacy.html','html'),('404.html','html'),('assets/favicon.svg','svg')]
for f,lang in files:
    parts.append(f'\n### `{f}`\n\n````{lang}\n'+open(os.path.join(S,f),encoding='utf-8').read().rstrip()+'\n````\n')
parts.append('\n## 13. נספח: ערכת הכלים לנכסים (kit)\n\nפונטים ותמונות הם לא טקסט, ולכן הם לא בתוך המסמך. הכלים האלה מייצרים את כולם מאפס. שומרים אותם בתיקייה `kit` ליד תיקיית האתר. צריך Node ו Playwright (`npm i playwright`).\n\nסדר העבודה:\n1. `bash kit/fonts.sh <תיקיית האתר> <מזהי פונטים מ fontsource.org>`\n2. ממלאים `kit/assets.config.json` לפי הלקוח (צבעים, שם, פונטים, צבעי המוצר, תיקיית תמונות הגלריה).\n3. `node kit/make-assets.js kit/assets.config.json`\n4. מדביקים ב `main.js` את השורה של AR_C, AR_O ו AR_W שהסקריפט מדפיס, ומעדכנים את מערך `IM` בשמות התמונות שנוצרו ב `images`.\n5. `node kit/qa.js <תיקיית האתר> mob`, ואחר כך `se` ו `desk`.\n\nאם ה CDN חסום בסביבה, מגדירים משתנה `LIBS` לתיקייה עם three.min.js (r128), gsap.min.js, ScrollTrigger.min.js ו lenis.min.js.\n')
for f,lang,title in [('fonts.sh','bash','הורדת פונטים'),('assets.config.json','json','ההגדרות של הלקוח (הדוגמה של בר)'),('make-assets.js','js','ייצור כל התמונות'),('render.html','html','סצנת התלת ממד של המוצר. מקבלת פרמטרים: mode, brand, sub, tag, body, cap, label, italic, sans. דורשת three.js r128 (בגרסאות חדשות יותר outputEncoding הוחלף ב outputColorSpace)'),('qa.js','js','בדיקות Playwright. שימוש: INTRO_KEY=<מפתח הפתיחה> node qa.js <תיקיית האתר> mob|se|desk [intro]')]:
    parts.append(f'\n### `kit/{f}`\n\n{title}\n\n````{lang}\n'+open(os.path.join(H,'kit',f),encoding='utf-8').read().rstrip()+'\n````\n')
parts.append('\n---\n\nסוף המסמך. עכשיו שאל את המשתמש בצ׳אט את השאלות מסעיף 3 (רק מה שעוד לא נמסר), ואחרי התשובות הצע כיוון לפני שאתה בונה.\n')
open(os.path.join(H,'site-blueprint.md'),'w',encoding='utf-8').write(''.join(parts))
print('ok', sum(len(p) for p in parts))
