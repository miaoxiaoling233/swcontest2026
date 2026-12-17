import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = dirname(fileURLToPath(import.meta.url));
const src = join(root, 'src');
const outDir = join(root, '..', 'deliverables', '回血实验室');
const read = (name) => readFileSync(join(src, name), 'utf8');

let html = read('template.html');
html = html.replace('/*__STYLE__*/', () => read('style.css'));
html = html.replace('/*__ENGINE__*/', () => read('engine.js'));
html = html.replace('/*__APP__*/', () => read('app.js'));

mkdirSync(outDir, { recursive: true });
const out = join(outDir, 'index.html');
writeFileSync(out, html, 'utf8');
console.log('built:', out, (html.length / 1024).toFixed(1) + ' KB');

