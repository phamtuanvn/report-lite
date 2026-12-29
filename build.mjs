// Bundles everything into one file, dist/report-lite.html, with the English, Japanese and Vietnamese interfaces
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { build, transform } from 'esbuild';
import { hasVietnamese } from './src/i18n/has-vietnamese.mjs';
import { collectLicenses } from './src/licenses/collect.mjs';

const ROOT = path.dirname(fileURLToPath(import.meta.url)), p = (...x) => path.join(ROOT, ...x), read = f => fs.readFileSync(p(f));
const NM = 'node_modules/@myriaddreamin/';
const dropNode = { name: 'drop-node', setup(b) {
  b.onResolve({ filter: /^(node:|fs$|path$|url$)/ }, a => ({ path: a.path, namespace: 'empty' }));
  b.onLoad({ filter: /.*/, namespace: 'empty' }, () => ({ contents: 'export default {}' }));
} };
// Interface dictionaries: src/i18n/<language>.txt
const KEPT = ['Tiếng Việt', 'Chú thích', 'Bản đầu']; // text that belongs to Vietnamese reports, present in every version
const dropKept = s => KEPT.reduce((a, x) => a.replaceAll(x, ''), s);
function loadDictionary(f) {
  const d = { js: [], html: new Map() }, used = new Set(); let part;
  for (const l of read(f).toString().split(/\r?\n/)) {
    if (!l || l.startsWith('//')) continue; if (/^\[\w+\]$/.test(l)) { part = l.slice(1, -1); continue; }
    const [a, b, extra] = l.split(' ⇒ '); if (b == null || extra != null || (part === 'html' && b.startsWith('<'))) throw new Error(`${f}: bad line: ${l}`);
    if (part === 'js') d.js.push([a, b]); else d.html.set(a, b);
  }
  d.js.sort((a, b) => b[0].length - a[0].length);
  const missing = [];
  return {
    async js(s, name) {
      for (const [a, b] of d.js) if (s.includes(a)) { used.add('js ' + a); s = s.replaceAll(a, () => b); }
      for (const l of (await transform(s, { charset: 'utf8' })).code.split('\n')) if (hasVietnamese(dropKept(l))) missing.push(`${name}: ${l.trim().slice(0, 160)}`);
      return s;
    },
    html(s) {
      const translate = x => { const k = x.trim(); if (d.html.has(k)) { used.add('html ' + k); return x.replace(k, () => d.html.get(k)); } if (hasVietnamese(dropKept(k))) missing.push('index.html: ' + k); return x; };
      let tag = ''; // when a text needs different translations in different places, the dictionary gives the tag right before it
      return s.split(/(<[^>]*>)/).map(x => d.html.has(tag + x) && x ? (used.add('html ' + tag + x), d.html.get(tag + x)) : x.startsWith('<') ? (tag = x).replace(/ (title|placeholder)="([^"]*)"/g, (_, k, t) => ` ${k}="${translate(t)}"`) : translate(x)).join('');
    },
    finish() {
      const unused = [...d.js.map(x => 'js ' + x[0]), ...[...d.html.keys()].map(x => 'html ' + x)].filter(x => !used.has(x));
      if (missing.length || unused.length) throw new Error(`${f}\nNOT TRANSLATED:\n${missing.join('\n')}\nNOT USED:\n${unused.join('\n')}`);
    },
  };
}
const translator = dictionary => ({ name: 'translate', setup(b) { b.onLoad({ filter: /[\\/]src[\\/]js[\\/]\w+\.js$/ }, async a => ({ contents: await dictionary.js(fs.readFileSync(a.path, 'utf8'), path.basename(a.path)), loader: 'js' })); } });
// @codemirror/merge joins two changes that are only one line apart, and paragraphs are exactly one empty line apart. One less, so that each paragraph can be accepted on its own
const splitChanges = { name: 'split-changes', setup(b) { b.onLoad({ filter: /@codemirror[\\/]merge[\\/]dist[\\/]index\.js$/ }, a => {
  const s = fs.readFileSync(a.path, 'utf8'), old = 'nextA > toA + 1 && nextB > toB + 1'; if (s.split(old).length !== 2) throw new Error('@codemirror/merge has changed, review the patch in build.mjs'); return { contents: s.replace(old, 'nextA > toA && nextB > toB'), loader: 'js' }; }); } };
const usedPackages = new Set(['mathlive']); // npm packages with code in dist, for the license list
const bundle = async (entry, dictionary) => {
  const k = await build({
    entryPoints: [p(entry)], bundle: true, minify: true, write: false, format: 'iife', target: 'chrome120', legalComments: 'none', logLevel: 'error', charset: 'utf8',
    define: { 'import.meta.url': '"file:///x.js"' }, plugins: dictionary ? [dropNode, splitChanges, translator(dictionary)] : [dropNode, splitChanges], metafile: true,
  });
  for (const o of Object.values(k.metafile.outputs)) for (const [f, x] of Object.entries(o.inputs)) { const g = /.*node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(f)?.[1]; if (g && x.bytesInOutput) usedPackages.add(g); }
  return k.outputFiles[0].text;
};
const safe = s => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const pack = (id, b) => `<script type="application/octet-stream" id="${id}">${zlib.gzipSync(b, { level: 9 }).toString('base64')}</script>`;

// Typst templates
const files = {};
(function walk(d, r = '') {
  for (const f of fs.readdirSync(p(d), { withFileTypes: true })) {
    const k = r + '/' + f.name;
    if (f.isDirectory()) walk(d + '/' + f.name, k);
    else if (/\.typ$|\.toml$/.test(f.name)) files[k] = read(d + '/' + f.name).toString('utf8').replace(/\r\n/g, '\n');
    else if (/\.wasm$/.test(f.name)) files[k] = { b64: read(d + '/' + f.name).toString('base64') };
  }
})('src/typ');

// CSS + MathLive fonts
let css = read('src/style.css').toString();
for (const f of fs.readdirSync(p('node_modules/mathlive/fonts'))) {
  const m = /^(KaTeX_\w+)-(\w+)\.woff2$/.exec(f); if (!m) continue;
  css += `@font-face{font-family:${m[1]};src:url(data:font/woff2;base64,${read('node_modules/mathlive/fonts/' + f).toString('base64')}) format("woff2");font-weight:${/Bold/.test(m[2]) ? 700 : 400};font-style:${/Italic/.test(m[2]) ? 'italic' : 'normal'}}`;
}

const version = JSON.parse(read('package.json')).version, typstVersion = JSON.parse(read(NM + 'typst.ts/package.json')).version;
const fonts = fs.readdirSync(p('src/fonts')).filter(f => /\.(ttf|otf)$/.test(f));
// Report outlines: src/templates/<order>-<name>.<language>.txt. The first 2 lines are the name and the description; then may come "# 2 columns", "# ISSCC" or "# Thesis" (layout), "# on: frame, toc, cover, history" (whatever is not listed is off),
// "# group: office", "# group: school" or "# group: paper" (group in the New dialog, engineering when absent) and "# vi: name | description" (the name in another interface language, when the outline exists in one language only)
const outlines = {};
for (const f of fs.readdirSync(p('src/templates')).sort()) {
  const m = /^(.+)\.(ja|en|vi)\.txt$/.exec(f), k = /^# (.+)\n# (.+)\n((?:# .+\n)*)([\s\S]+)$/.exec(read('src/templates/' + f).toString().replace(/\r\n/g, '\n')); if (!m || !k) throw new Error('outline in a wrong format: ' + f);
  const byLang = outlines[m[1]] ??= {}, o = byLang[m[2]] = { name: k[1], note: k[2], layout: k[3].includes('# 2 columns\n') ? 'two-column' : k[3].includes('# ISSCC\n') ? 'isscc' : k[3].includes('# Thesis\n') ? 'thesis' : '', text: k[4] };
  const on = /^# on: (.*)$/m.exec(k[3])?.[1].split(/, */) ?? []; for (const [field, word] of [['approvalBox', 'frame'], ['tableOfContents', 'toc'], ['coverPage', 'cover'], ['history', 'history']]) o[field] = on.includes(word);
  for (const l of k[3].split('\n')) { const b = /^# on: (.*)$/.exec(l); if (l && !/^# (2 columns|ISSCC|Thesis|(ja|vi): .+ \| .+|group: (office|school|paper))$/.test(l) && !b?.[1].split(/, */).every(x => ['frame', 'toc', 'cover', 'history'].includes(x))) throw new Error(`outline ${f}: unknown line: ${l}`); }
  { const n = /^# group: (.*)$/m.exec(k[3]); if (n) o.group = n[1]; }
  for (const [, n, name, note] of k[3].matchAll(/^# (ja|vi): (.+?) \| (.+)$/gm)) (byLang.ui ??= {})[n] = { name, note };
}
const shared = [
  `<script type="text/plain" id="d-version">Report Lite ${version} · typst.ts ${typstVersion} (Typst 0.14.2)</script>`,
  `<script type="text/plain" id="d-ai-guide">${safe(read('src/ai-guide.md').toString().replace(/\r\n/g, '\n'))}</script>`,
  `<script type="text/plain" id="d-worker">${safe(await bundle('src/js/worker.js'))}</script>`,
  pack('d-compiler', read(NM + 'typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm')),
  pack('d-renderer', read(NM + 'typst-ts-renderer/pkg/typst_ts_renderer_bg.wasm')),
  ...fonts.map((f, i) => pack('d-font-' + i, read('src/fonts/' + f))),
  pack('d-files', Buffer.from(JSON.stringify(files))), pack('d-outlines', Buffer.from(JSON.stringify(outlines))), ...['vi', 'en', 'ja'].map(l => pack('d-sample-' + l, read(`src/samples/sample.${l}.report.json`))),
  `<script>Object.defineProperty(document, 'currentScript', { value: { src: 'file:///x.js' }, configurable: true })</script>`, // MathLive insists on knowing its own URL
  `<script>${safe(read('node_modules/mathlive/mathlive.min.js').toString())}\nMathfieldElement.fontsDirectory = null; MathfieldElement.soundsDirectory = null; delete document.currentScript;</script>`,
];
// Each interface language has its page (html-…) and code (js-…) already translated, stored in text tags. The script at the top of the page picks the language and opens exactly one set; the engine, fonts and templates are shared
const LANGS = ['en', 'ja', 'vi'], [, pageHead, pageBody] = /^([\s\S]*?<body>\n)([\s\S]*)<!--DATA-->/.exec(read('src/index.html').toString().replace(/\r\n/g, '\n'));
const originals = f => read(f).toString().split(/\r?\n/).flatMap(l => l.startsWith('//') ? [] : [l.split(' ⇒ ')[0]]).filter(Boolean).sort(), EN = originals('src/i18n/en.txt');
const ui = [], js = [];
for (const lang of LANGS) {
  const f = `src/i18n/${lang}.txt`, dictionary = lang === 'vi' ? null : loadDictionary(f);
  if (dictionary) { const g = originals(f), differ = [...EN.filter(x => !g.includes(x)), ...g.filter(x => !EN.includes(x))]; if (differ.length) throw new Error(`${f} and en.txt differ in these lines:\n${differ.join('\n')}`); } // Vietnamese without diacritics that was missed can only be noticed here
  let html = pageBody; if (dictionary) html = dictionary.html(html); html = html.replace('<!--HELP-->', () => read(`src/i18n/help.${lang}.html`).toString().trim());
  if (/<\/?script|<!--/i.test(html)) throw new Error('the page part must not contain script tags or HTML comments');
  js.push(`<script type="text/plain" id="js-${lang}">${safe(await bundle('src/js/main.js', dictionary))}</script>`); ui.push(`<script type="text/plain" id="html-${lang}">${html}</script>`); dictionary?.finish();
}
const pickLang = `<script>{ const all = ${JSON.stringify(LANGS)}; let l; try { l = localStorage['report-lite-lang']; } catch {}
if (!all.includes(l)) l = navigator.languages.map(x => x.slice(0, 2).toLowerCase()).find(x => all.includes(x)) || 'en';
document.documentElement.lang = l; document.currentScript.insertAdjacentHTML('beforebegin', document.getElementById('html-' + l).textContent); }</script>`;
const runLang = `<script>{ const s = document.createElement('script'); s.textContent = document.getElementById('js-' + document.documentElement.lang).textContent; for (const e of document.querySelectorAll('[id^="html-"],[id^="js-"]')) e.remove(); document.body.append(s); }</script>`;
const page = [pageHead.replace('/*CSS*/', () => css) + ui.join('\n'), pickLang, ...shared, pack('d-licenses', Buffer.from(collectLicenses(ROOT, usedPackages, fonts))), ...js, runLang, '</body></html>\n'].join('\n');
fs.mkdirSync(p('dist'), { recursive: true }); fs.writeFileSync(p('dist/report-lite.html'), page); console.log(`dist/report-lite.html ${(Buffer.byteLength(page) / 1e6).toFixed(1)} MB`);
fs.copyFileSync(p('src/ai-guide.md'), p('dist/report-lite-ai-guide.md')); // a separate copy to attach to an AI chat
