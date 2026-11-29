/* Generates dist/artifact.html — the body-only, fully inlined build that the
   Claude Artifact runtime expects (it supplies its own doctype/head/reset).
   index.html stays the single source of truth for markup. */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => readFileSync(resolve(root, p), 'utf8');

const html = read('index.html');
const body = html.split('<!--#APP-->')[1].split('<!--/#APP-->')[0].trim();
const fonts = html.match(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis[^>]*>/)[0];
const title = html.match(/<title>([^<]*)<\/title>/)[1];
const desc  = html.match(/<meta name="description" content="([^"]*)"/)[1];

const out = [
  `<title>${title}</title>`,
  `<meta name="claude:viewport-fit-sides" content="cover">`,
  `<meta name="description" content="${desc}">`,
  `<link rel="preconnect" href="https://fonts.googleapis.com">`,
  `<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>`,
  fonts,
  `<style>\n${read('assets/css/app.css')}\n</style>`,
  body,
  `<script>\n${read('assets/js/data.js')}\n</script>`,
  `<script>\n${read('assets/js/app.js')}\n</script>`,
].join('\n');

mkdirSync(resolve(root, 'dist'), { recursive: true });
writeFileSync(resolve(root, 'dist/artifact.html'), out);
console.log(`dist/artifact.html — ${(out.length / 1024).toFixed(1)} KB`);
