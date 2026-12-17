// Builds dist/Dronaki.html: one self-contained file with the whole application.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';

const out = await build({ entryPoints: ['src/main.js'], bundle: true, minify: true, format: 'iife', write: false, logLevel: 'error' });
const js = out.outputFiles[0].text.replaceAll('</script', '<\\/script');
const html = readFileSync('index.html', 'utf8').replace('<script src="bundle.js"></script>', () => `<script>${js}</script>`);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/Dronaki.html', html);
console.log(`dist/Dronaki.html ${(html.length / 1024).toFixed(0)} KB`);
