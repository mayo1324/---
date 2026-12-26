// Folds the demo build into one HTML file.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
const dir = new URL('../dist-demo/', import.meta.url);
const files = readdirSync(new URL('assets/', dir));
const get = (ext) => files.filter((f) => f.endsWith(ext)).map((f) => readFileSync(new URL('assets/' + f, dir), 'utf8')).join('\n');
const html = readFileSync(new URL('index.html', dir), 'utf8')
  .replace(/<script type="module"[^>]*><\/script>\s*/g, '').replace(/<link rel="stylesheet"[^>]*>\s*/g, '')
  .replace('</head>', () => `<style>${get('.css')}</style>\n</head>`)
  .replace('</body>', () => `<script type="module">${get('.js').replaceAll('</script', '<\\/script')}</script>\n</body>`);
writeFileSync(new URL('site.html', dir), html);
console.log('site.html', (html.length / 1024).toFixed(0) + ' KB');
