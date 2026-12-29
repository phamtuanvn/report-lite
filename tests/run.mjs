// npm test: runs the real tool in Chrome, opened from file://. `node tests/run.mjs en` uses the English interface
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { latexToTypst } from '../src/js/latex.js';
import { prepare, findLabels } from '../src/js/scan.js';
import { parseReply } from '../src/js/ai.js';
import { hasVietnamese } from '../src/i18n/has-vietnamese.mjs';

const EN = process.argv[2] === 'en', T = (vi, en) => EN ? en : vi;
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))), APP_URL = pathToFileURL(path.join(ROOT, 'dist/report-lite.html')).href, OUT = path.join(ROOT, 'tests/out', T('vi', 'en'));
fs.mkdirSync(OUT, { recursive: true });
let failed = 0, passed = 0;
const check = (name, ok, extra = '') => { if (ok) passed++; else { failed++; console.log('HỎNG', name, extra); } };
const equal = (name, a, b) => check(name, a === b, `\n   được: ${JSON.stringify(a)}\n   cần:  ${JSON.stringify(b)}`);

// ---- pure part ----
equal('chỉ số chữ', prepare('$V_GS + V_in + V_"x" + omega_max + x_alpha$').text, '$V_"GS" + V_"in" + V_"x" + omega_"max" + x_alpha$');
equal('chỉ số trước ngoặc', prepare('$f_i(x)$').text, '$f_i (x)$');
equal('tham chiếu dính chữ Nhật', prepare('図は@fig-aに、@fig-a を', ['fig-a']).text, '図は@fig-a[]に、@fig-a を');
equal('khoá dài hơn thắng', prepare('@fig-a-2に', ['fig-a', 'fig-a-2']).text, '@fig-a-2[]に');
equal('full-width', prepare('＝ 概要\n＠fig-aに', ['fig-a']).text, '= 概要\n@fig-a[]に');
equal('thiếu dấu cách sau =', prepare('=概要').text, '= 概要');
equal('xuống dòng tiếng Nhật', prepare('ある。\n次').text, 'ある。/*\n*/次');
equal('đoạn mới giữ nguyên', prepare('ある。\n\n次').text, 'ある。\n\n次');
equal('tiêu đề giữ xuống dòng', prepare('= 概要\n本文').text, '= 概要\n本文');
equal('không đụng raw, chú thích', prepare('`@aに $V_GS$` // @aに', ['a']).text, '`@aに $V_GS$` // @aに');
equal('toán trong bảng', prepare('#tbl([x], ```\n$V_rms$ | 1\n```)').text, '#tbl([x], ```\n$V_"rms"$ | 1\n```)');
{ const s = '図は@fig-aに、\n$V_GS + zz$', c = prepare(s, ['fig-a']); equal('đổi vị trí ngược', s.slice(c.toSource(c.text.indexOf('zz')), c.toSource(c.text.indexOf('zz')) + 2), 'zz'); }
equal('nhãn', JSON.stringify(findLabels('= A <a>\n#fig("x(1).svg", [回路 [1]]) <b>\n$ x $ <c>').map(x => [x.key, x.kind])), '[["a","mục"],["b","hình"],["c","công thức"]]');
for (const [a, b] of [['\\frac{g_m}{C_C}', '(g_m)/(C_C)'], ['V_{GS}-V_{\\mathrm{TH}}', 'V_"GS" - V_"TH"'], ['\\left.\\frac{a}{b}\\right|_{V_{DS}}', 'lr((a)/(b) bar.v)_(V_"DS")'], ['|H(j\\omega)|', '|H (j omega)|'], ['\\sqrt{a,b}', 'sqrt(a \\, b)'], ['\\text{入力}', '"入力"'], ['x^{-3}', 'x^(- 3)']]) equal('latex ' + a, latexToTypst(a).typst, b);

// AI replies: take the right block, convert Markdown and LaTeX
const FENCE = '```';
equal('AI: khối ~~~~', parseReply(`Sure!\n\n~~~~report\n= A\n\n#tbl([x], ${FENCE}\na | b\n${FENCE})\n~~~~\nDone.`), `= A\n\n#tbl([x], ${FENCE}\na | b\n${FENCE})`);
equal('AI: khối ``` có bảng bên trong', parseReply(`Here:\n${FENCE}report\n= A\n\n#tbl([x], ${FENCE}\na | b\n${FENCE}) <t>\n\nEnd\n${FENCE}`), `= A\n\n#tbl([x], ${FENCE}\na | b\n${FENCE}) <t>\n\nEnd`);
equal('AI: đúng cú pháp thì giữ nguyên', parseReply('= A <a>\n\n*x* và $V_GS$ ở @t[]。 #fig("a.svg", [b]) <f>\n\n$ x_(k+1) = 2 $ <e>\n\n- a\n+ b'), '= A <a>\n\n*x* và $V_GS$ ở @t[]。 #fig("a.svg", [b]) <f>\n\n$ x_(k+1) = 2 $ <e>\n\n- a\n+ b');
equal('AI: Markdown', parseReply('## 1. Results\n\nThe **gain** is $\\frac{g_m}{C_C}$, see [doc](https://a.b/c).\n\n### 1.1 Sub\n\n* one\n* two\n\n1. x\n2. y\n\n---\n\n$$V_{out} = 2$$\n\n**Table 1: Corners**\n\n| A | B |\n|---|:-:|\n| 1 | 2 |\n'), `= Results\n\nThe *gain* is $(g_m)/(C_C)$, see #link("https://a.b/c")[doc].\n\n== Sub\n\n- one\n- two\n\n+ x\n+ y\n\n$ V_"out" = 2 $\n\n#tbl([Corners], ${FENCE}\nA | B\n1 | 2\n${FENCE})`);

// ---- in the browser ----
const b = await chromium.launch({ channel: 'chrome' }), cx = await b.newContext({ viewport: { width: 1500, height: 900 }, locale: T('vi-VN', 'en-US'), acceptDownloads: true });
await cx.addInitScript(() => { window.__saved = []; const handle = n => ({ name: n, getFile: async () => ({ size: 1 }), createWritable: async () => { let b; return { write: async x => { b = x; }, close: async () => { const u = new Uint8Array(await new Blob([b]).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); window.__saved.push([n, btoa(s)]); } }; } });
  window.showSaveFilePicker = async o => window.__cancel ? Promise.reject(new DOMException('huỷ', 'AbortError')) : handle(o.suggestedName); window.showDirectoryPicker = async () => ({ getFileHandle: async (n, o) => { if (!o?.create) throw new DOMException('không có', 'NotFoundError'); return handle(n); } }); });
const requests = [], jsErrors = [];
async function openPage() {
  const p = await cx.newPage(); p.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) requests.push(r.url()); });
  p.on('pageerror', e => jsErrors.push(e.message)); p.on('console', m => { if (m.type() === 'error') jsErrors.push(m.text()); });
  await p.goto(APP_URL); await p.waitForFunction(() => window.__rl?.ready || window.__rl?.failed, null, { timeout: 60000 }); await p.evaluate(() => document.querySelectorAll('details.group').forEach(d => { d.open = true; })); return p;
}
const p = await openPage(); p.on('download', () => { downloads++; });
const afterBuild = async f => { const n = await p.evaluate(() => __rl.builds); await f(); await p.waitForFunction(n => __rl.builds > n, n, { timeout: 30000 }); await p.waitForTimeout(20); };
const setText = s => afterBuild(() => p.evaluate(s => { const v = __rl.S.v; v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: s } }); }, s));
const errorText = () => p.evaluate(() => document.querySelector('#errors').hidden ? '' : document.querySelector('#errors').innerText);
const pageText = () => p.evaluate(() => [...document.querySelectorAll('.sheet .tsel')].map(e => e.textContent).join(''));
let downloads = 0; const savedAfter = async (n, action) => { await p.evaluate(() => { __saved = []; }); await action(); await p.waitForFunction(n => __saved.length >= n, n, { timeout: 30000 }); return (await p.evaluate(() => __saved)).map(([t, d]) => { fs.writeFileSync(path.join(OUT, t.replace(/^.*(_gui-ngoai|_external)/, 'external')), Buffer.from(d, 'base64')); return [t, Buffer.from(d, 'base64')]; }); };
const exportOne = async x => (await savedAfter(1, async () => { await p.click('#b-pdf'); await p.click(`[data-x=${x}]`); }))[0][1];

check('bài mẫu không lỗi', await errorText() === '', await errorText()); { const n = await p.locator('.sheet').count(); check('số trang bài mẫu', n === 2 || n === 3, String(n)); }
if (!EN) { await p.click('#b-new'); await p.selectOption('#new-lang', 'ja'); await afterBuild(async () => { await p.locator('#new-list button', { hasText: 'Bài mẫu' }).click(); await p.waitForTimeout(300); if (await p.locator('#dlg-ask[open]').count()) await p.click('#ask-yes'); }); } // this suite checks Japanese layout
check('số tham chiếu', T(/回路は図\s*1\s*に、結果は表\s*1\s*に/, /shown in Fig\.\s*1 and the results in Table\s*1/).test((await pageText()).replace(/\u00a0/g, ' ')), (await pageText()).slice(0, 600));

if (EN) { // no Vietnamese left in the interface, including dialogs and button tooltips
  for (const t of ['info', 'figures', 'refs', 'outline', 'help']) await p.click(`[data-t=${t}]`); await p.click('[data-t=help]'); await p.evaluate(() => __rl.S.goTo(0)); await p.keyboard.press('Control+m'); await p.click('#eq-cancel');
  const leftover = await p.evaluate(hasVietnamese => { hasVietnamese = eval(hasVietnamese); const texts = []; const check = s => { if (hasVietnamese(s)) texts.push(s.trim()); };
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) if (!w.currentNode.parentElement.closest('script,style,.cm-content,.sheet')) check(w.currentNode.data);
    for (const e of document.querySelectorAll('[title],[placeholder],[aria-label]')) for (const a of ['title', 'placeholder', 'aria-label']) check(e.getAttribute(a) || ''); return texts; }, String(hasVietnamese));
  equal('giao diện hết chữ Việt', leftover.filter(x => x !== 'Tiếng Việt').join('|'), ''); equal('report mới là tiếng Anh', await p.evaluate(() => __rl.report().meta.lang), 'en');
}

// typing key by key redraws only the pages that changed
await p.evaluate(() => __rl.S.goTo(__rl.S.get().length)); await afterBuild(() => p.keyboard.type('F')); // the first characters push the reference list down, so the links on page 1 change
await p.evaluate(() => document.querySelectorAll('.sheet').forEach(t => { t.querySelector('svg').__old = 1; }));
await afterBuild(() => p.keyboard.type('inished.')); equal('trang 1 không vẽ lại', await p.evaluate(() => !!document.querySelectorAll('.sheet')[0].querySelector('svg').__old), true); check('chữ mới hiện', (await pageText()).includes('Finished.'));

// IME: nothing is built while composing, only afterwards
{ const c = await cx.newCDPSession(p); const n = await p.evaluate(() => __rl.builds); await c.send('Input.imeSetComposition', { text: 'にほん', selectionStart: 3, selectionEnd: 3 }); await p.waitForTimeout(600); equal('đang gõ IME thì chưa dựng', await p.evaluate(() => __rl.builds), n);
  await afterBuild(() => c.send('Input.insertText', { text: '日本語' })); check('chữ IME vào đúng', (await p.evaluate(() => __rl.S.get())).endsWith('Finished.日本語')); }

await p.evaluate(() => { __rl.report().meta.lang = 'ja'; }); // from here on a Japanese report is used in both versions
// errors: the right line, the old page stays, and everything clears once fixed
await setText('= A\n\n本文\n\n図は@fig-khongco を見る。'); check('lỗi đúng dòng', T(/^Dòng 5: Không có hình/, /^Line 5: No figure/).test(await errorText()), await errorText()); check('giữ trang đúng gần nhất', await p.locator('.sheet').count() >= 1);
await setText('= A\n\n$ x + zeb $'); check('lỗi biến + cách sửa', T(/Dòng 3: “zeb” không phải ký hiệu/, /Line 3: “zeb” is not a symbol/).test(await errorText()), await errorText()); check('gạch đỏ trong ô soạn', await p.locator('.cm-lintRange-error').count() === 1);
await setText('= A\n\n$ x + "zeb" $'); equal('hết lỗi', await errorText(), '');
await setText('#fig("thieu.svg", [a])'); check('thiếu hình', T(/Chưa có hình/, /Figure “thieu\.svg” is missing/).test(await errorText()), await errorText());

await setText('#tbl([a], header: false, ```\nx | 1\n```)'); equal('header: false', await errorText(), '');
// horizontal position of each cell: an empty top left cell must not shift the header
{ const column = async s => { await setText('#tbl([a], ```\n' + s + '\n```)'); return p.evaluate(() => { const x = t => { const e = [...document.querySelectorAll('.sheet .tsel')].filter(e => e.textContent.trim() === t).at(-1)?.closest('.typst-text')?.getBoundingClientRect(); return e ? Math.round(e.right) : null; }; return ['QTT', '111', 'QSS', '222'].map(x); }); };
  for (const [name, s] of [['ô góc trống', ' | QTT | QSS\nhàng dài | 111 | 222'], ['dán Excel', ' | QTT | QSS\nhàng dài | 111 | 222 | '], ['kiểu markdown', '| x | QTT | QSS |\n|---|---|---|\n| hàng dài | 111 | 222 |']]) { const c = await column(s); check('bảng thẳng cột: ' + name, c.every(x => x != null) && Math.abs(c[0] - c[1]) <= 3 && Math.abs(c[2] - c[3]) <= 3 && c[2] - c[0] > 8, c.join()); } }
await setText('#tbl([a], ```\nx | y\n--- | ---\n - | - \nq | 1\n```)'); { const t = (await pageText()).replace(/\s/g, ''); check('hàng toàn dấu - không bị bỏ, dòng kẻ thì bỏ', /xy--q1/.test(t) && !t.includes('---'), t.slice(-60)); }

await setText('#zu("rc-filter.svg", [a], troi: true) <zu-1>\n\n#hyo([b], tieu-de: false, ```\n$V_rms$ | 1\n```) <hyo-1>\n\n#youten[@zu-1 @hyo-1]'); equal('tên lệnh cũ vẫn chạy', await errorText(), ''); equal('nhãn của tên cũ', JSON.stringify(findLabels('#zu("a", [b]) <x>\n#hyo([c], `d`) <y>').map(x => x.kind)), '["hình","bảng"]');

// figures
await setText('= 図\n\n本文');
const file = (name, content, layout = 'image/svg+xml') => p.evaluate(([t, n, k]) => __rl.addFigures([new File([k === 'image/png' ? Uint8Array.from(atob(n), c => c.charCodeAt(0)) : n], t, { type: k })]), [name, content, layout]);
const svgOf = fs.readFileSync(path.join(ROOT, 'src/samples/timing.svg'), 'utf8');
await afterBuild(() => file('時間 (1).svg', svgOf)); let s = await p.evaluate(() => __rl.S.get()); check('thả hình chèn lệnh', s.includes('#fig("時間 (1).svg", [説明]) <fig-時間-1>'), s); equal('hình không lỗi', await errorText(), ''); await setText(s.replace('[説明])', '[説明], float: true)')); equal('float: true', await errorText(), '');
await afterBuild(() => file('時間 (1).svg', svgOf.replace('VREG', 'VREF'))); equal('thả lại chỉ cập nhật', (await p.evaluate(() => __rl.S.get())).split('#fig(').length, 2);
{ const x = await p.evaluate(() => __rl.processed.get('時間 (1).svg').data); check('biến CSS đã nướng', !/var\(|<style/.test(x) && x.includes('VREF')); check('bản gốc giữ nguyên', (await p.evaluate(() => __rl.report().images['時間 (1).svg'].data)).includes('<style')); }
await afterBuild(() => file('doc.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40" onload="window.__hack=1"><script>window.__hack=1</script><style>.a{fill:red}</style><rect class="a" width="80" height="40" onclick="window.__hack=1"/><image href="https://example.com/a.png" width="9" height="9"/></svg>'));
{ const x = await p.evaluate(() => [__rl.processed.get('doc.svg').data, window.__hack]); check('SVG lạ bị làm sạch', !/script|onload|onclick|example\.com/.test(x[0]) && !x[1], x[0]); }
await afterBuild(() => file('fo.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60"><foreignObject width="200" height="60"><div xmlns="http://www.w3.org/1999/xhtml">HTML text</div></foreignObject></svg>')); check('foreignObject → ảnh', await p.evaluate(() => __rl.processed.get('fo.svg').data.includes('data:image/png') && __rl.processed.get('fo.svg').warnings.length === 1)); equal('foreignObject không lỗi', await errorText(), '');
await afterBuild(() => file('a.png', 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'image/png')); equal('PNG không lỗi', await errorText(), '');

// replace a figure with a file of another name
{ if (!await p.isVisible('#figure-list')) await p.click('[data-t=figures]'); const cards = p.locator('#figure-list .card', { hasText: '時間 (1).svg' }), beforeReplace = await p.evaluate(() => Object.keys(__rl.report().images).length);
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), cards.locator('button', { hasText: T('Thay', 'Replace') }).click()]); await afterBuild(() => fc.setFiles({ name: 'ten khac (2).svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svgOf.replace('VREG', 'VNEW')) }));
  equal('thay hình giữ tên cũ', await p.evaluate(() => [Object.keys(__rl.report().images).length, __rl.report().images['時間 (1).svg'].data.includes('VNEW')].join()), beforeReplace + ',true'); await p.click('#b-close-panel'); }

// references
await setText('本文\n\n論文@liu2010に、社内@TR-9に、共有@手順書に示す。Web は@typstを見る。');
await p.click('[data-t=refs]'); await p.click('#b-ref-bib'); await p.fill('#bib-data', '@article{liu2010, author={Liu, Chun-Cheng and Chang, Soon-Jyh}, title={A 10-bit {SAR} {ADC}}, journal="IEEE JSSC", volume=45, number=4, pages={731--740}, year=2010}\n@online{typst, title={Typst Documentation}, url={https://typst.app/docs/}, urldate={2026-12-25}}'); await p.click('#bib-done');
const internalRef = async v => { await p.click('#b-ref-internal'); for (const k in v) await p.fill(`#f-ref [name=${k}]`, v[k]); await p.click('#ref-done'); };
await internalRef({ title: '測定結果', no: 'TR-9', author: '作成者', date: '2026-11' });
await p.click('#b-ref-internal'); await p.fill('#f-ref [name=url]', 'https://x.sharepoint.com/sites/a/Shared%20Documents/%E6%89%8B%E9%A0%86%E6%9B%B8.docx?d=w1&csf=1'); await p.locator('#f-ref [name=url]').blur(); equal('tên lấy từ link', await p.inputValue('#f-ref [name=title]'), '手順書'); await afterBuild(() => p.click('#ref-done'));
equal('tham khảo không lỗi', await errorText(), ''); { const t = (await pageText()).replace(/\s+/g, ' '); check('đủ 4 mục', /\[1\].*Liu.*vol\. 45.*\[2\].*TR-9.*社内資料.*\[3\].*手順書.*\[4\].*typst\.app/.test(t), t.slice(-500)); }
check('ngoặc kép cong trong tên paper Anh', (await pageText()).includes('“A 10-bit SAR ADC”'), (await pageText()).slice(-400));
await internalRef({ title: 'x', url: '\\\\srv\\share\\a b\\c.xlsx', key: 'unc' }); equal('đường dẫn ổ mạng', await p.evaluate(() => __rl.report().refs.at(-1).url), 'file://srv/share/a%20b/c.xlsx');
{ const full = await exportOne('pdf'), external = await exportOne('external'); check('PDF hợp lệ', full.subarray(0, 5).toString() === '%PDF-' && external.subarray(0, 5).toString() === '%PDF-'); }
check('bản gửi ngoài', (await p.evaluate(() => __rl.generate({ external: true }).main)).includes('external: true')); await exportOne('typ'); equal('xuất không qua đường tải xuống của trình duyệt', downloads, 0); await p.evaluate(() => { __saved = []; __cancel = true; }); await p.click('#b-pdf'); await p.click('[data-x=pdf]'); await p.waitForTimeout(700); equal('huỷ hộp thoại thì không ghi gì', await p.evaluate(() => { __cancel = false; return __saved.length; }), 0);

// equations
await setText('本文'); await p.evaluate(() => __rl.S.goTo(2)); await p.keyboard.press('Control+m'); await p.fill('#eq-latex', '\\frac{V_{out}}{V_{in}}'); await p.waitForFunction(() => document.querySelector('#eq-output svg'), null, { timeout: 5000 }); await afterBuild(() => p.click('#eq-done'));
equal('chèn công thức', await p.evaluate(() => __rl.S.get()), '本文\n\n$ (V_"out")/(V_"in") $ <eq-1>'); equal('công thức không lỗi', await errorText(), '');
await p.evaluate(() => __rl.S.goTo(8)); await p.keyboard.press('Control+m'); equal('mở lại công thức cũ', await p.inputValue('#eq-typst'), '(V_"out")/(V_"in")'); await p.fill('#eq-typst', 'g_m'); await afterBuild(() => p.click('#eq-done')); equal('thay công thức', await p.evaluate(() => __rl.S.get()), '本文\n\n$ g_m $ <eq-1>');

// @ suggestions and pasting an Excel table
await p.evaluate(() => __rl.S.goTo(2)); await p.keyboard.type('@eq'); await p.waitForSelector('.cm-tooltip-autocomplete li'); await p.waitForTimeout(120); await afterBuild(() => p.keyboard.press('Enter')); check('gợi ý @', (await p.evaluate(() => __rl.S.get())).startsWith('本文@eq-1'));
await p.evaluate(() => { __rl.S.goTo(__rl.S.get().length); const d = new DataTransfer(); d.setData('text/plain', '項目\tTT\nI_DD (µA)\t1.2\nA|B\t-3'); document.querySelector('.cm-content').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }); await afterBuild(() => p.click('#tb-done')); check('dán bảng Excel', (await p.evaluate(() => __rl.S.get())).includes('I\\_DD (µA) | 1.2\nA\\|B | -3'), await p.evaluate(() => __rl.S.get())); equal('bảng không lỗi', await errorText(), '');

// report information, 3 languages
await setText('= A\n\nx'); await p.click('[data-t=info]'); for (const [l, c] of [['en', 'Contents'], ['vi', 'Mục lục'], ['ja', '目次']]) { await afterBuild(() => p.selectOption('[name=lang]', l)); equal('ngôn ngữ ' + l, await errorText(), ''); check('nhãn ' + l, (await pageText()).includes(c)); }
for (const k of ['coverPage', 'approvalBox', 'tableOfContents']) { await afterBuild(() => p.click(`[name=${k}]`)); equal('bật tắt ' + k, await errorText(), ''); } await p.fill('[name=title]', 'A "B" \\ #c'); await afterBuild(() => p.fill('[name=confidentiality]', '社外秘')); equal('ký tự lạ trong tiêu đề', await errorText(), ''); { const width = async () => p.evaluate(() => { const e = [...document.querySelectorAll('.sheet .tsel')].find(e => /abcdefghijkl/.test(e.textContent)); return Math.round(e.closest('.typst-text').getBoundingClientRect().width); }), r = {};
  await setText('= A\n\nabcdefghijklmnopqrstuvwxyz0123456789'); for (const f of ['arial', 'arial-narrow', 'times']) { if (f !== 'times' || r.arial) await afterBuild(() => p.selectOption('[name=bodyFont]', f)); equal('font thân bài ' + f, await errorText(), ''); r[f] = await width(); } check('Arial Narrow hẹp hơn Arial 18%', Math.abs(r['arial-narrow'] / r.arial - .82) < .015, JSON.stringify(r));
  for (const f of ['times', 'arial-narrow', 'arial']) { await afterBuild(() => p.selectOption('[name=headingFont]', f)); equal('font mục ' + f, await errorText(), ''); }
  equal('file cũ có font gộp', await p.evaluate(async () => { const f = new File([JSON.stringify({ format: 'report-lite', version: 1, meta: { font: 'gakkai', lang: 'ja', title: 'cũ' }, text: '本文' })], 'cu.report.json'); __rl.addFigures([f]); await new Promise(r => setTimeout(r, 300)); if (document.querySelector('#dlg-ask').open) document.querySelector('#ask-yes').click(); await new Promise(r => setTimeout(r, 1500)); const m = __rl.report().meta; return [m.title, m.bodyFont, m.headingFont, m.font].join(); }), 'cũ,times,times,'); }

// continuous typing builds only after a pause; with automatic update off it waits for the button; editor-only mode still checks errors but does not draw
{ const count = () => p.evaluate(() => __rl.builds), firstPage = () => p.evaluate(() => [...document.querySelectorAll('.sheet')].map(t => t.textContent).join()); await setText('本文'); let n = await count(); await p.evaluate(() => __rl.S.goTo(2)); for (let i = 0; i < 10; i++) { await p.keyboard.type('a'); await p.waitForTimeout(150); } await p.waitForTimeout(1200); check('gõ 10 phím dựng ít lần', await count() - n <= 2, `${await count() - n} lần`);
  await p.click('#c-auto'); n = await count(); await p.keyboard.press('Tab').catch(() => {}); await p.evaluate(() => __rl.S.goTo(2)); await p.keyboard.type('zzz'); await p.waitForTimeout(1300); equal('tắt tự cập nhật thì không dựng', await count(), n); await afterBuild(() => p.keyboard.press('Control+Enter')); equal('Ctrl+Enter thì dựng, không thêm dòng', await p.evaluate(() => __rl.S.get().includes('zzz') && !__rl.S.get().includes('\n')), true); await p.click('#c-auto');
  await p.click('[data-c=editor]'); const before = await firstPage(); await afterBuild(() => p.evaluate(() => { __rl.S.goTo(2); __rl.S.insert('MOI'); })); equal('chỉ ô soạn: chưa vẽ trang', await firstPage(), before); await setText('@khong-co'); check('chỉ ô soạn: vẫn báo lỗi', (await errorText()).includes('khong-co'), await errorText()); await setText('本文 MOI'); await afterBuild(() => p.click('[data-c=both]')); check('mở lại thì trang mới', (await firstPage()).includes('MOI')); }

// view modes, fix button, table preview, cursor in the right cell
await p.click('[data-c=page]'); equal('chỉ trang', [await p.isVisible('#left'), await p.isVisible('#right')].join(), 'false,true'); await p.evaluate(() => __rl.S.goTo(0)); equal('cần gõ thì ô soạn hiện lại', await p.isVisible('#left'), true);
await p.click('[data-c=editor]'); equal('chỉ ô soạn', [await p.isVisible('#left'), await p.isVisible('#right')].join(), 'true,false'); await p.click('[data-c=both]');
await setText('$zeb$'); await afterBuild(() => p.click('#errors button')); equal('nút sửa lỗi', await p.evaluate(() => __rl.S.get()), '$"zeb"$'); equal('hết lỗi sau khi bấm sửa', await errorText(), '');
await p.click('[data-l=table]'); equal('bảng trống chưa chèn được', await p.isDisabled('#tb-done'), true); await p.fill('#tb-data', 'a | b\n1 | 2'); equal('xem trước bảng', await p.locator('#tb-preview td').count(), 4); await p.keyboard.press('Escape');
await p.click('[data-t=refs]'); if (!await p.isVisible('#b-ref-internal')) await p.click('[data-t=refs]'); await p.click('#b-ref-internal'); equal('con trỏ vào ô Link', await p.evaluate(() => document.activeElement.name), 'url'); await p.keyboard.press('Escape'); await p.click('#b-close-panel'); equal('đóng bảng bên trái', await p.isVisible('#panel'), false);
equal('trạng thái lưu', await p.innerText('#save-state'), T('Chưa lưu', 'Not saved')); { const n = await p.locator('.sheet').count(), [i, total] = (await p.innerText('#page-number')).match(/\d+/g).map(Number); check('trang và cỡ', total === n && i >= 1 && i <= n && /^\d+%$/.test(await p.innerText('#z-percent')), `${i}/${total}, thật ${n}`); }

// a floating figure must not jump above the title
await afterBuild(() => p.evaluate(() => { const d = structuredClone(__rl.report()); Object.assign(d.meta, { layout: 'one-column', coverPage: false, tableOfContents: false, title: 'TUADE' }); d.images = { 'a.svg': { type: 'svg', data: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60"><rect width="200" height="60"/></svg>' } }; d.text = 'abc\n\n#fig("a.svg", [CHUTHICH], float: true)'; return __rl.load(d); }));
{ const y = await p.evaluate(() => { const f = s => [...document.querySelectorAll('.sheet .tsel')].filter(e => e.textContent.includes(s)).map(e => e.closest('.typst-text').getBoundingClientRect().top); return [Math.max(...f('TUADE')), Math.max(...f('CHUTHICH'))]; }); check('hình trôi nằm dưới tiêu đề', y[0] < y[1], y.join()); }

// diagonal stamp, watermark, copyright
{ await afterBuild(() => p.evaluate(() => { const d = structuredClone(__rl.report()); Object.assign(d.meta, { watermark: '執筆中', repeatedText: 'WM {no}', backgroundImage: 'a.svg', copyright: '(c) {year} ACME', id: 'N7', date: '2031-01-02', layout: 'one-column', coverPage: true }); d.text = 'Findme first page\n\n#link("https://example.org/x")[リンク先]\n\n#pagebreak()\n\n二'; return __rl.load(d); })); equal('dấu: không lỗi', await errorText(), '');
  const after = await p.evaluate(() => [...document.querySelectorAll('.sheet')].map(t => { const s = t.textContent.replace(/[\s\u00a0]+/g, ' '); return [s.includes('執筆中'), (s.match(/WM N7/g) || []).length > 8, s.includes('© 2031 ACME')].join(); })); check('dấu ở mọi trang, kể cả bìa', after.length >= 3 && after.every(x => x === 'true,true,true'), JSON.stringify(after));
  await p.click('[data-c=both]'); await p.evaluate(() => __rl.S.goTo(__rl.S.get().length)); await p.waitForTimeout(500); const o3 = await p.evaluate(() => { const e = [...document.querySelectorAll('.sheet .tsel')].find(e => e.textContent.includes('Findme')); e.closest('.sheet').scrollIntoView(); const r = e.closest('.typst-text').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await p.mouse.dblclick(...o3); await p.waitForTimeout(200); check('nhấp đúp xuyên qua dấu', await p.evaluate(() => __rl.S.cursor()) < 30, String(await p.evaluate(() => __rl.S.cursor())));
  await p.click('#b-pdf'); check('hộp xuất nhắc đang có dấu', (await p.innerText('#pdf-marks')).includes('執筆中')); await p.keyboard.press('Escape');
  const m = await p.evaluate(() => { const d = __rl.report(); d.meta.layout = 'isscc'; const r = [__rl.generate({ part: 'text' }).main, __rl.generate({ part: 'figures' }).main, __rl.generate().main].map(x => x.includes('執筆中')).join(); d.meta.layout = 'one-column'; return r; }); equal('PDF nộp ISSCC không có dấu', m, 'false,false,true');
  await afterBuild(() => p.evaluate(() => { const d = structuredClone(__rl.report()); d.meta.layout = 'isscc'; return __rl.load(d); })); equal('dấu trên bản nháp ISSCC', await errorText(), ''); await afterBuild(() => p.evaluate(() => { const d = structuredClone(__rl.report()); Object.assign(d.meta, { layout: 'one-column', coverPage: false, watermark: '', repeatedText: '', backgroundImage: '', copyright: '' }); return __rl.load(d); })); check('bỏ dấu thì sạch', !/執筆中|WM N7|ACME/.test(await pageText())); }

// AI tab: copy the prompt, paste the reply, copy the errors
{ await cx.grantPermissions(['clipboard-read', 'clipboard-write']); const read = () => p.evaluate(() => navigator.clipboard.readText()); await afterBuild(() => p.evaluate(() => { const d = structuredClone(__rl.report()); d.meta.lang = 'ja'; d.text = '= 概要\n\nメモ一。\n\n= 結果\n\nメモ二 @mat。'; d.refs = [{ key: 'mat', type: 'internal', title: 'BIMAT', no: 'BIMAT-1', url: 'https://bimat.sharepoint.com', author: '', date: '' }]; return __rl.load(d); }));
  await p.click('[data-t=ai]'); await p.click('#ai-copy'); await p.waitForTimeout(150); let s = await read(); check('AI: lời nhắc đủ phần', /guide for AI/.test(s) && s.includes('メモ一。') && s.includes('メモ二') && s.includes('@internal-1: internal document') && /Report language: Japanese/.test(s), s.slice(-600)); check('AI: không lộ tài liệu nội bộ', !/BIMAT|bimat/.test(s));
  await p.evaluate(() => { const v = __rl.S.v, i = __rl.S.get().indexOf('メモ一。'); v.dispatch({ selection: { anchor: i, head: i + 4 } }); }); await p.click('#ai-guide'); await p.selectOption('#ai-task', 'edit'); await p.click('#ai-copy'); await p.waitForTimeout(150); s = await read(); check('AI: chỉ gửi đoạn bôi đen', s.includes('メモ一。') && !s.includes('メモ二') && !/guide for AI/.test(s), s);
  await p.fill('#ai-reply', 'はい。\n\n~~~~report\n整えた**文**。$zeb$\n~~~~'); await afterBuild(() => p.click('#ai-replace')); equal('AI: thay đúng đoạn', await p.evaluate(() => __rl.S.get()), '= 概要\n\n整えた*文*。$zeb$\n\n= 結果\n\nメモ二 @mat。');
  await p.click('#ai-errors'); await p.waitForTimeout(150); s = await read(); check('AI: chép lỗi', /line 1: unknown variable: zeb/.test(s) && s.includes('整えた'), s); await p.fill('#ai-reply', '整えた文。'); await afterBuild(() => p.click('#ai-replace')); equal('AI: sửa xong hết lỗi', await errorText(), ''); await p.evaluate(() => __rl.S.v.focus()); await afterBuild(() => p.keyboard.press('Control+z')); check('AI: Ctrl+Z quay lại', (await p.evaluate(() => __rl.S.get())).includes('$zeb$')); await p.click('#b-close-panel'); }

// header and footer; verdict box
{ await setText('本文\n\n#status("GO")[a]\n#status("No-go")[b]\n#status("条件付き")[c]\n#status("")[d]'); equal('#status', await errorText(), ''); if (!await p.isVisible('#g-header-footer')) await p.click('[data-t=info]'); const o = p.locator('#g-header-footer input'); await p.fill('[name=dept]', 'BOPHAN'); await o.nth(1).click(); await afterBuild(() => p.click('#hf-items [data-k="{dept}"]')); await afterBuild(() => o.nth(3).fill('Left {page} of {pages} {la}'));
  let t = (await pageText()).replace(/[\s\u00a0]+/g, ' '); check('đầu, chân trang tự đặt', t.includes('BOPHAN') && /Left \d of \d \{la\}/.test(t), t.slice(0, 300)); equal('đầu, chân trang không lỗi', await errorText(), ''); for (let i = 0; i < 6; i++) await o.nth(i).fill(''); await p.waitForTimeout(900); check('để trống thì không in', !/BOPHAN BOPHAN|Left/.test(await pageText()) && await errorText() === ''); await afterBuild(() => p.click('#hf-reset')); equal('về mặc định', await o.nth(0).inputValue() + '|' + await o.nth(5).inputValue(), '{title}|{page} / {pages}'); await p.click('#b-close-panel'); }

// built-in outlines: every outline builds in every language
for (const l of ['ja', 'en', 'vi']) {
  let n = 1; for (let i = 0; i < n; i++) {
    await p.click('#b-new'); await p.waitForSelector('#dlg-new[open]');
    await p.selectOption('#new-lang', l); n = await p.locator('#new-list .choice').count(); const name = await p.locator('#new-list .choice b').nth(i).textContent();
    await afterBuild(async () => { const c = p.locator('#new-list .choice').nth(i); if (!await c.isVisible()) await c.locator('xpath=ancestor::details/summary').click(); await c.click(); await p.waitForTimeout(80); if (await p.locator('#dlg-ask[open]').count()) await p.click('#ask-yes'); });
    equal(`khung ${l} ${name}`, await errorText(), ''); equal('ngôn ngữ khung ' + name, await p.evaluate(() => __rl.report().meta.lang), /ISSCC/.test(name) ? 'en' : l);
  }
  equal('số khung ' + l, n, 19);
}

// two IEEE columns, all 3 languages, figures and tables across the page, IEEE references
for (const l of ['en', 'vi', 'ja']) {
  await afterBuild(() => p.evaluate(l => { const d = structuredClone(__rl.report()); Object.assign(d.meta, { lang: l, layout: 'two-column', title: 'A Test Paper', author: 'Taro Yamada', dept: 'Lab', approvalBox: false, tableOfContents: false, history: [] }); d.images = { 'a.svg': { type: 'svg', data: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="100"><rect width="300" height="100" fill="#ccc"/></svg>' } };
    d.refs = [{ key: 'liu', type: 'bib', entryType: 'article', fields: { author: 'Liu, Chun-Cheng and Chang, Soon-Jyh and Huang, Guan-Ying', title: 'A 10-bit SAR ADC', journal: 'IEEE J. Solid-State Circuits', volume: '45', number: '4', pages: '731--740', month: 'apr', year: '2010' } }, { key: 'raz', type: 'bib', entryType: 'book', fields: { author: 'Razavi, Behzad', title: 'Design of Analog CMOS Integrated Circuits', edition: '2nd', address: 'New York', publisher: 'McGraw-Hill', year: '2017' } }, { key: 'nb', type: 'internal', title: 'Test report', author: '', no: 'TR-1', url: 'https://x.sharepoint.com/a', date: '2026' }];
    d.text = '#abstract[Short abstract.]\n\n#keywords[ADC, SAR]\n\n= Introduction <s1>\n\nSee @liu, @raz, @nb, @t1, @f1, @f2, @e1, @s1, @s2.\n\n== Sub part <s2>\n\n$ x = y $ <e1>\n\n#fig("a.svg", [One column]) <f1>\n\n#fig("a.svg", [Two columns], wide: true) <f2>\n\n#tbl([Main results], wide: true, ```\na | b\n1 | 2\n```) <t1>'; return __rl.load(d); }, l)); equal('2 cột ' + l, await errorText(), '');
  const t = (await pageText()).replace(/[\s\u00a0]+/g, ' ');
  if (l === 'en') { check('IEEE: số mục, bảng, hình', /I\. ?I ?NTRODUCTION/.test(t) && /TABLE I ?M ?AIN R ?ESULTS/.test(t) && t.includes('Fig. 1.') && /Table I, Fig\. 1, Fig\. 2, ?\(1\), Section I, Section I-A/.test(t), t); check('IEEE: tham khảo', /C\.-C\. Liu, S\.-J\. Chang, and G\.-Y\. Huang, “A 10-bit SAR ADC,” ?IEEE J\. Solid-State Circuits, vol\. 45, no\. 4, pp\. 731–740, Apr\. 2010\./.test(t) && /B\. Razavi, ?Design of Analog CMOS Integrated Circuits, 2nd ed\. New York: McGraw-Hill, 2017\./.test(t), t.slice(-500)); }
}
// ISSCC manuscript: citation numbers, figures gathered at the end, tables count as figures, supplementary figures, character count, checklist, 2 PDFs that do not reveal names
{ const d0 = 'Plain text for counting. '; await afterBuild(() => p.evaluate(d0 => { const d = structuredClone(__rl.report()); Object.assign(d.meta, { layout: 'isscc', lang: 'en', title: 'A Novel Test', author: 'SECRETNAME', dept: 'SECRETDEPT', id: 'SECRET1' });
    d.text = '#abstract[Short one.]\n\n= Hidden heading\n\n// comment\n' + d0.repeat(20) + 'See @liu, @f1, @t1 and @e1.\n\n#fig("a.svg", [First]) <f1>\n\n#pagebreak()\n\n#tbl([Table as figure], ```\n | A\nx | 1\n```) <t1>\n\n#fig("a.svg", [Wide one], wide: true) <f3>\n\n#fig("a.svg", [Setup], sup: true)\n\n$ x = y $ <e1>'; return __rl.load(d); }, d0)); equal('ISSCC không lỗi', await errorText(), '');
  const t = (await pageText()).replace(/[\s\u00a0]+/g, ' '); check('ISSCC: trích dẫn, số hình', t.includes('See [1], Fig. 1, Fig. 2 and (1).'), t.slice(0, 900)); check('ISSCC: hình ở trang riêng', /Fig\. 1: First.*Fig\. 2: Table as figure.*Fig\. 3: Wide one.*Fig\. S1: Setup/.test(t), t.slice(-1500)); check('ISSCC: không in tên, tiêu đề mục', !/SECRET|Hidden heading|comment/.test(t));
  check('ISSCC: tự kiểm', /novel ?none ?Check/i.test(t) && /Fig\. 3 ?none ?Check/.test(t) && /Short one\./.test(t), t.slice(-1500)); const counts = +(await p.innerText('#status')).match(/([\d,]+) \/ 11/)[1].replace(',', ''), that = (d0.repeat(20) + 'See [1], Fig. 1, Fig. 2 and (1). x=y').length; check('ISSCC: đếm ký tự', Math.abs(counts - that) <= 5, `${counts}, cần ${that}`);
  const exportBoth = await savedAfter(2, async () => { await p.click('#b-pdf'); await p.click('[data-x=isscc]'); }); equal('ISSCC: 2 file', exportBoth.map(d => d[0]).join(), 'manuscript.pdf,figures.pdf'); for (const [t2, d] of exportBoth) { const s = d.toString('latin1'); check('ISSCC: không lộ tên trong ' + t2, !/SECRET/.test(s) && s.startsWith('%PDF-')); } }
await afterBuild(() => p.evaluate(() => { const d = structuredClone(__rl.report()); Object.assign(d.meta, { layout: 'one-column', lang: 'ja', history: [['1.0', 'x', 'y', 'z']] }); return __rl.load(d); })); equal('về lại 1 cột', await errorText(), '');

// long report: the engine slows down with the number of builds, so it must be replaced early, and the new one builds right away
{ const insert = await p.evaluate(async () => { const N = __rl.RENEW; if (!N) return 'không có __rl.NGHI'; const before = { ...N }, w = f => new Promise(async r => { for (let i = 0; i < 200 && !f(); i++) await new Promise(r => setTimeout(r, 50)); r(f()); });
    try { const t = __rl.renewals || 0; Object.assign(N, { after: 3, ms: 0, gap: 0 }); for (let i = 0; i < 4; i++) { const l = __rl.builds; __rl.S.insert('。'); dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true })); await w(() => __rl.builds > l); }
      if (!await w(() => (__rl.renewals || 0) > t)) return 'chưa thay engine'; Object.assign(N, before); const l = __rl.builds; __rl.S.insert('。'); return await w(() => __rl.builds > l) ? 'thay rồi dựng tiếp' : 'thay rồi đứng'; } finally { Object.assign(N, before); } }); equal('dựng chậm dần thì thay engine', insert, 'thay rồi dựng tiếp'); }
// heavy figures: converting base64 of 8 images of 2.5 MB used to take 0.9 s
{ const ms = await p.evaluate(async () => { const d = structuredClone(__rl.report()), image = btoa('\x89'.repeat(2.5e6)); for (let i = 0; i < 8; i++) d.images[`nang-${i}.png`] = { type: 'png', data: image }; const t = performance.now(); await __rl.load(d); return performance.now() - t; }); check('nạp 20 MB ảnh nhanh', ms < 450, Math.round(ms) + ' ms');
  await afterBuild(() => p.evaluate(() => { const d = structuredClone(__rl.report()); for (const n in d.images) if (n.startsWith('nang-')) delete d.images[n]; return __rl.load(d); })); }

// the draft survives reopening
await p.waitForTimeout(1200); const previous = await p.evaluate(() => JSON.stringify(__rl.report())); await p.close({ runBeforeUnload: false }); let p2 = await openPage(); equal('mở lại bản nháp', await p2.evaluate(() => JSON.stringify(__rl.report())), previous);
// drafts: a report over 66 million characters (about 50 MB of images) used to be refused by IndexedDB without a word
const readDraft = q => q.evaluate(() => new Promise(r => { const k = indexedDB.open('report-lite', 1); k.onsuccess = () => { const t = k.result.transaction('nhap'), s = t.objectStore('nhap'), a = s.get('cuoi'), b = s.getAllKeys(); t.oncomplete = () => { k.result.close(); r({ text: JSON.parse(a.result.d).text, count: b.result.length }); }; }; }));
{ const heavy = (q, name, n) => q.evaluate(([name, n]) => { const d = structuredClone(__rl.report()); d.text = '本文 ' + name; d.images = {}; for (let i = 0; i < n; i++) d.images[`${name}-${i}.png`] = { type: 'png', data: 'A'.repeat(2e6) }; return __rl.load(d, { fix: true }); }, [name, n]);
  await heavy(p2, 'lon', 40); for (let i = 0; i < 40 && (await readDraft(p2)).text !== '本文 lon'; i++) await p2.waitForTimeout(100); equal('bản nháp 80 MB vẫn được giữ', (await readDraft(p2)).text, '本文 lon');
  const store = await cx.newPage(); await p2.close(); const p3 = await openPage(); equal('mở lại bản nháp 80 MB đủ hình', await p3.evaluate(() => [__rl.report().text, Object.keys(__rl.report().images).length, Object.values(__rl.report().images).every(h => h.type === 'png' && h.data.length === 2e6)].join()), '本文 lon,40,true');
  // 2 windows, 2 drafts in one store: when one window cleans up unused images it must not delete those of the other
  p2 = await openPage(); await store.close();
  await heavy(p3, 'ba', 1); await p3.waitForTimeout(800); await heavy(p2, 'hai', 2); await p2.waitForTimeout(800); await p3.evaluate(() => { __rl.S.goTo(__rl.S.get().length); __rl.S.insert('!'); }); await p3.waitForTimeout(2000); await p3.close();
  const p4 = await openPage(); equal('2 cửa sổ: bản nháp ghi sau đủ hình', await p4.evaluate(() => [__rl.report().text, Object.keys(__rl.report().images)].join()), '本文 ba!,ba-0.png'); check('hình cũ không nằm lại trong bản nháp', (await readDraft(p4)).count <= 5, String((await readDraft(p4)).count));
  // when saving fails, it must say so
  await p4.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('đầy', 'QuotaExceededError'); }; __rl.S.insert('?'); }); await p4.waitForTimeout(1500); check('không giữ được bản nháp thì báo', /Không giữ được bản nháp|draft could not be kept/i.test(await p4.evaluate(() => document.querySelector('#save-state').title)), await p4.evaluate(() => document.querySelector('#save-state').title)); await p4.close(); await p4.close();
  // a draft written by an earlier version: images inside one string
  await p2.evaluate(() => new Promise(r => { const d = structuredClone(__rl.report()); d.text = '本文 cu'; d.images = { 'cu.png': { type: 'png', data: 'AAAA' } }; const k = indexedDB.open('report-lite', 1); k.onsuccess = () => { const t = k.result.transaction('nhap', 'readwrite'); t.objectStore('nhap').put({ d: JSON.stringify(d), sua: true }, 'cuoi'); t.oncomplete = () => { k.result.close(); r(); }; }; }));
  const p5 = await openPage(); equal('bản nháp kiểu cũ vẫn mở', await p5.evaluate(() => [__rl.report().text, __rl.report().images['cu.png']?.data].join()), '本文 cu,AAAA');
  // leaving the page right after typing, before the automatic save
  await p5.evaluate(() => { __rl.S.goTo(__rl.S.get().length); }); await p5.keyboard.type('ngay'); p5.once('dialog', d => d.accept().catch(() => {})); await p5.close({ runBeforeUnload: true }); await p2.waitForTimeout(1000); equal('rời trang ngay vẫn giữ chữ vừa gõ', (await readDraft(p2)).text, '本文 cungay'); }
equal('CSP chặn mạng', await p2.evaluate(() => fetch('https://example.com/').then(() => 'lọt', () => 'chặn')), 'chặn'); jsErrors.splice(0, jsErrors.length, ...jsErrors.filter(x => !/example\.com/.test(x)));
equal('không gọi mạng', requests.filter(x => x !== 'https://example.com/').join(), ''); equal('không lỗi JS', jsErrors.join('\n').slice(0, 1200), '');
await b.close(); console.log(`${T('bản Việt', 'bản Anh')}: ${passed} qua, ${failed} hỏng`); process.exit(failed ? 1 : 0);
