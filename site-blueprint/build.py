# Builds site-blueprint.md: the guide plus the full template source.
import os
H=os.path.dirname(os.path.abspath(__file__)); S=os.path.join(H,'..','bars-eyebrows')
parts=[open(os.path.join(H,'guide.md'),encoding='utf-8').read().rstrip()+'\n']
files=[('index.html','html'),('styles.css','css'),('main.js','js'),('brow.js','js'),('sound.js','js'),('i18n.js','js'),
       ('accessibility.html','html'),('privacy.html','html'),('404.html','html'),('assets/favicon.svg','svg')]
for f,lang in files:
    parts.append(f'\n### `{f}`\n\n````{lang}\n'+open(os.path.join(S,f),encoding='utf-8').read().rstrip()+'\n````\n')
parts.append('\n### `render.html` (רינדור המוצר בתלת ממד, לא עולה לאתר)\n\nמריצים עם `?mode=closed`, `?mode=open` או `?mode=wand`. דורש `three.min.js` בגרסה r128 (https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js; בגרסאות חדשות יותר `outputEncoding` הוחלף ב `outputColorSpace`) ופונטים מקומיים באותה תיקייה.\n\n````html\n'+open(os.path.join(H,'render.html'),encoding='utf-8').read().rstrip()+'\n````\n')
parts.append('\n### `qa.js` (בדיקות Playwright)\n\nשימוש: `INTRO_KEY=<מפתח הפתיחה> node qa.js <תיקיית האתר> mob|se|desk [intro]`. אם ה CDN חסום בסביבה, מגדירים `LIBS` לתיקייה עם gsap.min.js, ScrollTrigger.min.js ו lenis.min.js. במצב רגיל: צילום כל מסך, בדיקת גלילה לצדדים, ובדיקה שלא נשארה עברית במצב אנגלית. גרסאות ה CDN בדף צריכות להיות נגישות מהסביבה.\n\n````js\n'+open(os.path.join(H,'qa.js'),encoding='utf-8').read().rstrip()+'\n````\n')
parts.append('\n---\n\nסוף המסמך. עכשיו בקש מהמשתמש את שאלון הלקוח (סעיף 3), אם הוא עוד לא צורף, והצע כיוון לפני שאתה בונה.\n')
open(os.path.join(H,'site-blueprint.md'),'w',encoding='utf-8').write(''.join(parts))
print('ok', sum(len(p) for p in parts))
