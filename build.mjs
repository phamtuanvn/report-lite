// Gộp mọi thứ thành một file dist/report-lite.html, có đủ giao diện Anh, Nhật, Việt
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { build, transform } from 'esbuild';
import { coViet as conViet } from './src/i18n/has-vietnamese.mjs';
import { gomGiayPhep } from './src/licenses/collect.mjs';

const R = path.dirname(fileURLToPath(import.meta.url)), p = (...x) => path.join(R, ...x), doc = f => fs.readFileSync(p(f));
const NM = 'node_modules/@myriaddreamin/';
const boNode = { name: 'bo-node', setup(b) {
  b.onResolve({ filter: /^(node:|fs$|path$|url$)/ }, a => ({ path: a.path, namespace: 'rong' }));
  b.onLoad({ filter: /.*/, namespace: 'rong' }, () => ({ contents: 'export default {}' }));
} };
// Từ điển giao diện: src/i18n/<ngôn ngữ>.txt
const GIU = ['Tiếng Việt', 'Chú thích', 'Bản đầu']; // chữ thuộc report tiếng Việt, có trong mọi bản
const boGiu = s => GIU.reduce((a, x) => a.replaceAll(x, ''), s);
function tuDien(f) {
  const d = { js: [], html: new Map() }, dung = new Set(); let phan;
  for (const l of doc(f).toString().split(/\r?\n/)) {
    if (!l || l.startsWith('//')) continue; if (/^\[\w+\]$/.test(l)) { phan = l.slice(1, -1); continue; }
    const [a, b, thua] = l.split(' ⇒ '); if (b == null || thua != null || (phan === 'html' && b.startsWith('<'))) throw new Error(`${f}: dòng sai: ${l}`);
    if (phan === 'js') d.js.push([a, b]); else d.html.set(a, b);
  }
  d.js.sort((a, b) => b[0].length - a[0].length);
  const sot = [];
  return {
    async js(s, ten) {
      for (const [a, b] of d.js) if (s.includes(a)) { dung.add('js ' + a); s = s.replaceAll(a, () => b); }
      for (const l of (await transform(s, { charset: 'utf8' })).code.split('\n')) if (conViet(boGiu(l))) sot.push(`${ten}: ${l.trim().slice(0, 160)}`);
      return s;
    },
    html(s) {
      const doi = x => { const k = x.trim(); if (d.html.has(k)) { dung.add('html ' + k); return x.replace(k, () => d.html.get(k)); } if (conViet(boGiu(k))) sot.push('index.html: ' + k); return x; };
      let the = ''; // chữ dịch khác nhau tuỳ chỗ thì từ điển ghi kèm thẻ đứng ngay trước
      return s.split(/(<[^>]*>)/).map(x => d.html.has(the + x) && x ? (dung.add('html ' + the + x), d.html.get(the + x)) : x.startsWith('<') ? (the = x).replace(/ (title|placeholder)="([^"]*)"/g, (_, k, t) => ` ${k}="${doi(t)}"`) : doi(x)).join('');
    },
    xong() {
      const thua = [...d.js.map(x => 'js ' + x[0]), ...[...d.html.keys()].map(x => 'html ' + x)].filter(x => !dung.has(x));
      if (sot.length || thua.length) throw new Error(`${f}\nCHƯA DỊCH:\n${sot.join('\n')}\nKHÔNG DÙNG TỚI:\n${thua.join('\n')}`);
    },
  };
}
const dich = td => ({ name: 'dich', setup(b) { b.onLoad({ filter: /[\\/]src[\\/]js[\\/]\w+\.js$/ }, async a => ({ contents: await td.js(fs.readFileSync(a.path, 'utf8'), path.basename(a.path)), loader: 'js' })); } });
// @codemirror/merge gộp hai chỗ sửa chỉ cách nhau một dòng, mà các đoạn văn cách nhau đúng một dòng trống. Bớt đi một để duyệt được từng đoạn
const tachCho = { name: 'tach-cho', setup(b) { b.onLoad({ filter: /@codemirror[\\/]merge[\\/]dist[\\/]index\.js$/ }, a => {
  const s = fs.readFileSync(a.path, 'utf8'), cu = 'nextA > toA + 1 && nextB > toB + 1'; if (s.split(cu).length !== 2) throw new Error('@codemirror/merge đã đổi, xem lại chỗ sửa trong build.mjs'); return { contents: s.replace(cu, 'nextA > toA && nextB > toB'), loader: 'js' }; }); } };
const goiDung = new Set(['mathlive']); // gói npm có mã trong dist, để kèm giấy phép
const goi = async (vao, td) => {
  const k = await build({
    entryPoints: [p(vao)], bundle: true, minify: true, write: false, format: 'iife', target: 'chrome120', legalComments: 'none', logLevel: 'error', charset: 'utf8',
    define: { 'import.meta.url': '"file:///x.js"' }, plugins: td ? [boNode, tachCho, dich(td)] : [boNode, tachCho], metafile: true,
  });
  for (const o of Object.values(k.metafile.outputs)) for (const [f, x] of Object.entries(o.inputs)) { const g = /.*node_modules\/((?:@[^/]+\/)?[^/]+)/.exec(f)?.[1]; if (g && x.bytesInOutput) goiDung.add(g); }
  return k.outputFiles[0].text;
};
const an = s => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
const kho = (id, b) => `<script type="application/octet-stream" id="${id}">${zlib.gzipSync(b, { level: 9 }).toString('base64')}</script>`;

// mẫu Typst
const tep = {};
(function di(d, r = '') {
  for (const f of fs.readdirSync(p(d), { withFileTypes: true })) {
    const k = r + '/' + f.name;
    if (f.isDirectory()) di(d + '/' + f.name, k);
    else if (/\.typ$|\.toml$/.test(f.name)) tep[k] = doc(d + '/' + f.name).toString('utf8').replace(/\r\n/g, '\n');
    else if (/\.wasm$/.test(f.name)) tep[k] = { b64: doc(d + '/' + f.name).toString('base64') };
  }
})('src/typ');

// CSS + font của MathLive
let css = doc('src/style.css').toString();
for (const f of fs.readdirSync(p('node_modules/mathlive/fonts'))) {
  const m = /^(KaTeX_\w+)-(\w+)\.woff2$/.exec(f); if (!m) continue;
  css += `@font-face{font-family:${m[1]};src:url(data:font/woff2;base64,${doc('node_modules/mathlive/fonts/' + f).toString('base64')}) format("woff2");font-weight:${/Bold/.test(m[2]) ? 700 : 400};font-style:${/Italic/.test(m[2]) ? 'italic' : 'normal'}}`;
}

const ban = JSON.parse(doc('package.json')).version, vt = JSON.parse(doc(NM + 'typst.ts/package.json')).version;
const fonts = fs.readdirSync(p('src/fonts')).filter(f => /\.(ttf|otf)$/.test(f));
// khung report: src/templates/<thứ tự>-<tên>.<ngôn ngữ>.txt, 2 dòng đầu là tên và mô tả, sau đó có thể có "# 2 columns", "# ISSCC" hoặc "# Thesis" (bố cục), "# on: frame, toc, cover, history" (thứ nào không ghi là tắt) "# group: school" hoặc "# group: paper" (nhóm trong hộp Mới, không ghi là công việc) và "# vi: tên | mô tả" (tên ở giao diện khác khi khung chỉ có một ngôn ngữ)
const khung = {};
for (const f of fs.readdirSync(p('src/templates')).sort()) {
  const m = /^(.+)\.(ja|en|vi)\.txt$/.exec(f), k = /^# (.+)\n# (.+)\n((?:# .+\n)*)([\s\S]+)$/.exec(doc('src/templates/' + f).toString().replace(/\r\n/g, '\n')); if (!m || !k) throw new Error('khung sai dạng: ' + f);
  const K = khung[m[1]] ??= {}; K[m[2]] = { ten: k[1], mota: k[2], kieu: k[3].includes('# 2 columns\n') ? 'hai' : k[3].includes('# ISSCC\n') ? 'isscc' : k[3].includes('# Thesis\n') ? 'luan' : '', text: k[4] }; const bat = /^# on: (.*)$/m.exec(k[3])?.[1].split(/, */) ?? []; for (const [c, t] of [['khung', 'frame'], ['mucLuc', 'toc'], ['bia', 'cover'], ['lichSu', 'history']]) K[m[2]][c] = bat.includes(t);
  for (const l of k[3].split('\n')) { const b = /^# on: (.*)$/.exec(l); if (l && !/^# (2 columns|ISSCC|Thesis|(ja|vi): .+ \| .+|group: (school|paper))$/.test(l) && !b?.[1].split(/, */).every(x => ['frame', 'toc', 'cover', 'history'].includes(x))) throw new Error(`khung ${f}: không hiểu dòng: ${l}`); }
  { const n = /^# group: (.*)$/m.exec(k[3]); if (n) K[m[2]].nhom = n[1]; }
  for (const [, n, ten, mota] of k[3].matchAll(/^# (ja|vi): (.+?) \| (.+)$/gm)) (K.ui ??= {})[n] = { ten, mota };
}
const chung = [
  `<script type="text/plain" id="d-ban">Report Lite ${ban} · typst.ts ${vt} (Typst 0.14.2)</script>`,
  `<script type="text/plain" id="d-ai">${an(doc('src/ai-guide.md').toString().replace(/\r\n/g, '\n'))}</script>`,
  `<script type="text/plain" id="d-worker">${an(await goi('src/js/worker.js'))}</script>`,
  kho('d-compiler', doc(NM + 'typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm')),
  kho('d-renderer', doc(NM + 'typst-ts-renderer/pkg/typst_ts_renderer_bg.wasm')),
  ...fonts.map((f, i) => kho('d-font-' + i, doc('src/fonts/' + f))),
  kho('d-tep', Buffer.from(JSON.stringify(tep))), kho('d-khung', Buffer.from(JSON.stringify(khung))), ...['vi', 'en', 'ja'].map(l => kho('d-mau-' + l, doc(`src/samples/sample.${l}.report.json`))),
  `<script>Object.defineProperty(document, 'currentScript', { value: { src: 'file:///x.js' }, configurable: true })</script>`, // MathLive đòi biết URL của chính nó
  `<script>${an(doc('node_modules/mathlive/mathlive.min.js').toString())}\nMathfieldElement.fontsDirectory = null; MathfieldElement.soundsDirectory = null; delete document.currentScript;</script>`,
];
// Mỗi ngôn ngữ giao diện có phần trang (ui-…) và mã (js-…) đã dịch sẵn, nằm trong thẻ text. Đoạn mã ở đầu trang chọn ngôn ngữ rồi mở đúng một bộ; engine, font, mẫu dùng chung
const NGON_NGU = ['en', 'ja', 'vi'], [, dauTrang, thanTrang] = /^([\s\S]*?<body>\n)([\s\S]*)<!--DATA-->/.exec(doc('src/index.html').toString().replace(/\r\n/g, '\n'));
const goc = f => doc(f).toString().split(/\r?\n/).flatMap(l => l.startsWith('//') ? [] : [l.split(' ⇒ ')[0]]).filter(Boolean).sort(), EN = goc('src/i18n/en.txt');
const ui = [], js = [];
for (const nn of NGON_NGU) {
  const f = `src/i18n/${nn}.txt`, td = nn === 'vi' ? null : tuDien(f);
  if (td) { const g = goc(f), lech = [...EN.filter(x => !g.includes(x)), ...g.filter(x => !EN.includes(x))]; if (lech.length) throw new Error(`${f} và en.txt khác nhau ở các dòng:\n${lech.join('\n')}`); } // chữ Việt không dấu bị sót thì chỉ nhận ra được ở đây
  let html = thanTrang; if (td) html = td.html(html); html = html.replace('<!--GIUP-->', () => doc(`src/i18n/help.${nn}.html`).toString().trim());
  if (/<\/?script|<!--/i.test(html)) throw new Error('phần trang không được có thẻ script hay chú thích HTML');
  js.push(`<script type="text/plain" id="js-${nn}">${an(await goi('src/js/main.js', td))}</script>`); ui.push(`<script type="text/plain" id="ui-${nn}">${html}</script>`); td?.xong();
}
const chonNN = `<script>{ const co = ${JSON.stringify(NGON_NGU)}; let l; try { l = localStorage['report-lite-lang']; } catch {}
if (!co.includes(l)) l = navigator.languages.map(x => x.slice(0, 2).toLowerCase()).find(x => co.includes(x)) || 'en';
document.documentElement.lang = l; document.currentScript.insertAdjacentHTML('beforebegin', document.getElementById('ui-' + l).textContent); }</script>`;
const chayNN = `<script>{ const s = document.createElement('script'); s.textContent = document.getElementById('js-' + document.documentElement.lang).textContent; for (const e of document.querySelectorAll('[id^="ui-"],[id^="js-"]')) e.remove(); document.body.append(s); }</script>`;
const trang = [dauTrang.replace('/*CSS*/', () => css) + ui.join('\n'), chonNN, ...chung, kho('d-giay-phep', Buffer.from(gomGiayPhep(R, goiDung, fonts))), ...js, chayNN, '</body></html>\n'].join('\n');
fs.mkdirSync(p('dist'), { recursive: true }); fs.writeFileSync(p('dist/report-lite.html'), trang); console.log(`dist/report-lite.html ${(Buffer.byteLength(trang) / 1e6).toFixed(1)} MB`);
fs.copyFileSync(p('src/ai-guide.md'), p('dist/report-lite-ai-guide.md')); // bản rời, để đính kèm vào AI chat
