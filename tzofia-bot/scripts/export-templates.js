// מייצא את תבניות ההודעה לקובץ JSON בפורמט של מטא, להגשה לאישור.
// הרצה: npm run templates
import { writeFileSync } from 'node:fs';
import { TEMPLATES } from '../src/core/templates.js';

const language = process.env.WHATSAPP_TEMPLATE_LANGUAGE || 'he';
const reviewUrl = process.env.GOOGLE_REVIEW_URL || 'https://g.page/r/YOUR-REVIEW-LINK/review';

const out = Object.entries(TEMPLATES).map(([name, tpl]) => {
  const components = [{
    type: 'BODY',
    text: tpl.body,
    ...(tpl.example?.length ? { example: { body_text: [tpl.example] } } : {}),
  }];
  if (tpl.buttons.length) {
    components.push({
      type: 'BUTTONS',
      buttons: tpl.buttons.map((b) => {
        if (b.type === 'url') {
          const url = b.url === '{{REVIEW_URL}}' ? reviewUrl : b.url;
          return { type: 'URL', text: b.title, url, ...(url.includes('{{1}}') ? { example: [url.replace('{{1}}', b.example)] } : {}) };
        }
        return { type: 'QUICK_REPLY', text: b.title };
      }),
    });
  }
  return { name, language, category: tpl.category, components };
});

writeFileSync(new URL('../templates/whatsapp-templates.json', import.meta.url), `${JSON.stringify(out, null, 2)}\n`);
console.log(`נכתבו ${out.length} תבניות ל-templates/whatsapp-templates.json`);
