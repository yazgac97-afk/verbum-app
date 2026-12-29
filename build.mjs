// Build: bundle src/ into ONE self-contained index.html (JS, CSS, fonts, pdf.js worker inlined),
// so the same file runs in a browser, in the Windows app window and inside the Android APK.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.dirname(new URL(import.meta.url).pathname);
const out = path.join(root, 'dist');
fs.mkdirSync(out, { recursive: true });

const r = await esbuild.build({
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true, format: 'iife', minify: true, write: false, target: ['chrome100', 'edge100', 'safari15'],
  legalComments: 'none', define: { 'import.meta.url': '"file:///verbum/"' },
  logLevel: 'warning',
});
let js = r.outputFiles[0].text;

const fontDir = (pkg) => path.join(root, 'node_modules/@fontsource', pkg, 'files');
const RANGES = { latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD', 'latin-ext': 'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF', arabic: 'U+0600-06FF,U+0750-077F,U+08A0-08FF,U+200C-200E,U+FB50-FDFF,U+FE70-FEFC' };
const face = (family, pkg, file, weight, style, sub) => {
  const b64 = fs.readFileSync(path.join(fontDir(pkg), file)).toString('base64');
  return `@font-face{font-family:'${family}';font-style:${style};font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${b64}) format('woff2');unicode-range:${RANGES[sub]};}`;
};
const fonts = [];
for (const sub of ['latin', 'latin-ext']) {
  for (const [w, st] of [[400, 'normal'], [400, 'italic'], [500, 'normal'], [600, 'normal'], [700, 'normal']]) fonts.push(face('Inter', 'inter', `inter-${sub}-${w}-${st}.woff2`, w, st, sub));
}
// Literata (OFL): optional serif for headwords, quotations and book reading. Three styles only.
for (const sub of ['latin', 'latin-ext']) {
  for (const [w, st] of [[400, 'normal'], [400, 'italic'], [600, 'normal']]) fonts.push(face('Literata', 'literata', `literata-${sub}-${w}-${st}.woff2`, w, st, sub));
}
fonts.push(face('Amiri', 'amiri', 'amiri-arabic-400-normal.woff2', 400, 'normal', 'arabic'));
// Brand mark (brand/mark.svg) — used for the start-up splash. The tab icon (favicon) is the app icon, brand/app-icon-64.png (v0.8.1).
const markPath = fs.readFileSync(path.join(root, 'brand/mark.svg'), 'utf8').match(/<path d="([^"]+)"/)[1];
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#0C0D10"/><path fill="#C5AA80" transform="translate(9 9) scale(.72)" d="${markPath}"/></svg>`;
const splash = `<div class="splash" aria-hidden="true"><svg viewBox="0 0 64 64" width="56" height="56"><path fill="currentColor" d="${markPath}"/></svg><div class="splash-wm">VERBUM</div><div class="splash-tag">LINGUA · RATIO · ELOQUENTIA</div></div>`;
// Content packs (src/packs/*.mjs default export, *.json): embedded as JSON, parsed on demand.
const packDir = path.join(root, 'src/packs');
const packTags = [];
for (const f of fs.readdirSync(packDir).sort()) {
  const name = f.replace(/\.(mjs|json)$/, ''); let data;
  if (f.endsWith('.json')) data = JSON.parse(fs.readFileSync(path.join(packDir, f), 'utf8'));
  else if (f.endsWith('.mjs')) data = (await import(pathToFileURL(path.join(packDir, f)).href + '?t=' + Date.now())).default;
  else continue;
  packTags.push(`<script type="application/json" id="vpack-${name}">${JSON.stringify(data).replace(/<\/script/gi, '<\\/script')}</script>`);
}
const css = fs.readFileSync(path.join(root, 'src/styles/app.css'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'node_modules/pdfjs-dist/build/pdf.worker.min.mjs'), 'utf8');

const htmlDoc = `<!DOCTYPE html>
<html lang="tr" data-theme="graphite" data-density="comfortable"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="color-scheme" content="dark light">
<meta name="theme-color" content="#121212">
<title>Verbum</title>
<link rel="icon" type="image/png" href="data:image/png;base64,${fs.readFileSync(path.join(root, 'brand/app-icon-64.png')).toString('base64')}">
<style>${fonts.join('')}${css}</style>
</head><body><div id="app">${splash}</div>
${packTags.join('\n')}
<script type="text/plain" id="pdfw">${worker.replace(/<\/script/gi, '<\\/script')}</script>
<script>(function(){try{var t=document.getElementById('pdfw').textContent;globalThis.__PDF_WORKER_URL__=URL.createObjectURL(new Blob([t],{type:'text/javascript'}));}catch(e){}})();</script>
<script>${js.replace(/<\/script/gi, '<\\/script')}</script>
</body></html>`;
fs.writeFileSync(path.join(out, 'index.html'), htmlDoc);
console.log('dist/index.html', (htmlDoc.length / 1024 / 1024).toFixed(2), 'MB');
