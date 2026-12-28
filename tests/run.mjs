// npm test: chạy tool thật trong Chrome, mở từ file://. `node tests/run.mjs en` là giao diện tiếng Anh
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { latexSangTypst } from '../src/js/latex.js';
import { chuanBi, nhan } from '../src/js/scan.js';
import { docTraLoi } from '../src/js/ai.js';
import { coViet } from '../src/i18n/has-vietnamese.mjs';

const EN = process.argv[2] === 'en', T = (vi, en) => EN ? en : vi;
const R = path.dirname(path.dirname(fileURLToPath(import.meta.url))), URLT = pathToFileURL(path.join(R, 'dist/report-lite.html')).href, RA = path.join(R, 'tests/out', T('vi', 'en'));
fs.mkdirSync(RA, { recursive: true });
let hong = 0, qua = 0;
const xet = (ten, dk, them = '') => { if (dk) qua++; else { hong++; console.log('HỎNG', ten, them); } };
const bang = (ten, a, b) => xet(ten, a === b, `\n   được: ${JSON.stringify(a)}\n   cần:  ${JSON.stringify(b)}`);

// ---- phần thuần ----
bang('chỉ số chữ', chuanBi('$V_GS + V_in + V_"x" + omega_max + x_alpha$').text, '$V_"GS" + V_"in" + V_"x" + omega_"max" + x_alpha$');
bang('chỉ số trước ngoặc', chuanBi('$f_i(x)$').text, '$f_i (x)$');
bang('tham chiếu dính chữ Nhật', chuanBi('図は@fig-aに、@fig-a を', ['fig-a']).text, '図は@fig-a[]に、@fig-a を');
bang('khoá dài hơn thắng', chuanBi('@fig-a-2に', ['fig-a', 'fig-a-2']).text, '@fig-a-2[]に');
bang('full-width', chuanBi('＝ 概要\n＠fig-aに', ['fig-a']).text, '= 概要\n@fig-a[]に');
bang('thiếu dấu cách sau =', chuanBi('=概要').text, '= 概要');
bang('xuống dòng tiếng Nhật', chuanBi('ある。\n次').text, 'ある。/*\n*/次');
bang('đoạn mới giữ nguyên', chuanBi('ある。\n\n次').text, 'ある。\n\n次');
bang('tiêu đề giữ xuống dòng', chuanBi('= 概要\n本文').text, '= 概要\n本文');
bang('không đụng raw, chú thích', chuanBi('`@aに $V_GS$` // @aに', ['a']).text, '`@aに $V_GS$` // @aに');
bang('toán trong bảng', chuanBi('#tbl([x], ```\n$V_rms$ | 1\n```)').text, '#tbl([x], ```\n$V_"rms"$ | 1\n```)');
{ const s = '図は@fig-aに、\n$V_GS + zz$', c = chuanBi(s, ['fig-a']); bang('đổi vị trí ngược', s.slice(c.ve(c.text.indexOf('zz')), c.ve(c.text.indexOf('zz')) + 2), 'zz'); }
bang('nhãn', JSON.stringify(nhan('= A <a>\n#fig("x(1).svg", [回路 [1]]) <b>\n$ x $ <c>').map(x => [x.khoa, x.loai])), '[["a","mục"],["b","hình"],["c","công thức"]]');
for (const [a, b] of [['\\frac{g_m}{C_C}', '(g_m)/(C_C)'], ['V_{GS}-V_{\\mathrm{TH}}', 'V_"GS" - V_"TH"'], ['\\left.\\frac{a}{b}\\right|_{V_{DS}}', 'lr((a)/(b) bar.v)_(V_"DS")'], ['|H(j\\omega)|', '|H (j omega)|'], ['\\sqrt{a,b}', 'sqrt(a \\, b)'], ['\\text{入力}', '"入力"'], ['x^{-3}', 'x^(- 3)']]) bang('latex ' + a, latexSangTypst(a).typst, b);

// câu trả lời của AI: lấy đúng khối, đổi Markdown và LaTeX
const RT = '```';
bang('AI: khối ~~~~', docTraLoi(`Sure!\n\n~~~~report\n= A\n\n#tbl([x], ${RT}\na | b\n${RT})\n~~~~\nDone.`), `= A\n\n#tbl([x], ${RT}\na | b\n${RT})`);
bang('AI: khối ``` có bảng bên trong', docTraLoi(`Here:\n${RT}report\n= A\n\n#tbl([x], ${RT}\na | b\n${RT}) <t>\n\nEnd\n${RT}`), `= A\n\n#tbl([x], ${RT}\na | b\n${RT}) <t>\n\nEnd`);
bang('AI: đúng cú pháp thì giữ nguyên', docTraLoi('= A <a>\n\n*x* và $V_GS$ ở @t[]。 #fig("a.svg", [b]) <f>\n\n$ x_(k+1) = 2 $ <e>\n\n- a\n+ b'), '= A <a>\n\n*x* và $V_GS$ ở @t[]。 #fig("a.svg", [b]) <f>\n\n$ x_(k+1) = 2 $ <e>\n\n- a\n+ b');
bang('AI: Markdown', docTraLoi('## 1. Results\n\nThe **gain** is $\\frac{g_m}{C_C}$, see [doc](https://a.b/c).\n\n### 1.1 Sub\n\n* one\n* two\n\n1. x\n2. y\n\n---\n\n$$V_{out} = 2$$\n\n**Table 1: Corners**\n\n| A | B |\n|---|:-:|\n| 1 | 2 |\n'), `= Results\n\nThe *gain* is $(g_m)/(C_C)$, see #link("https://a.b/c")[doc].\n\n== Sub\n\n- one\n- two\n\n+ x\n+ y\n\n$ V_"out" = 2 $\n\n#tbl([Corners], ${RT}\nA | B\n1 | 2\n${RT})`);

// ---- trong trình duyệt ----
const b = await chromium.launch({ channel: 'chrome' }), cx = await b.newContext({ viewport: { width: 1500, height: 900 }, locale: T('vi-VN', 'en-US'), acceptDownloads: true });
await cx.addInitScript(() => { window.__luu = []; const tay = n => ({ name: n, getFile: async () => ({ size: 1 }), createWritable: async () => { let b; return { write: async x => { b = x; }, close: async () => { const u = new Uint8Array(await new Blob([b]).arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); window.__luu.push([n, btoa(s)]); } }; } });
  window.showSaveFilePicker = async o => window.__huy ? Promise.reject(new DOMException('huỷ', 'AbortError')) : tay(o.suggestedName); window.showDirectoryPicker = async () => ({ getFileHandle: async (n, o) => { if (!o?.create) throw new DOMException('không có', 'NotFoundError'); return tay(n); } }); });
const mang = [], loiJS = [];
async function moTrang() {
  const p = await cx.newPage(); p.on('request', r => { if (!/^(file|data|blob):/.test(r.url())) mang.push(r.url()); });
  p.on('pageerror', e => loiJS.push(e.message)); p.on('console', m => { if (m.type() === 'error') loiJS.push(m.text()); });
  await p.goto(URLT); await p.waitForFunction(() => window.__rl?.sanSang || window.__rl?.hong, null, { timeout: 60000 }); await p.evaluate(() => document.querySelectorAll('details.nhom').forEach(d => { d.open = true; })); return p;
}
const p = await moTrang(); p.on('download', () => { taiVe++; });
const cho = async f => { const n = await p.evaluate(() => __rl.lan); await f(); await p.waitForFunction(n => __rl.lan > n, n, { timeout: 30000 }); await p.waitForTimeout(20); };
const dat = s => cho(() => p.evaluate(s => { const v = __rl.S.v; v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: s } }); }, s));
const loi = () => p.evaluate(() => document.querySelector('#loi').hidden ? '' : document.querySelector('#loi').innerText);
const chu = () => p.evaluate(() => [...document.querySelectorAll('.trang .tsel')].map(e => e.textContent).join(''));
let taiVe = 0; const luuXong = async (n, lam) => { await p.evaluate(() => { __luu = []; }); await lam(); await p.waitForFunction(n => __luu.length >= n, n, { timeout: 30000 }); return (await p.evaluate(() => __luu)).map(([t, d]) => { fs.writeFileSync(path.join(RA, t.replace(/^.*(_gui-ngoai|_external)/, 'ngoai')), Buffer.from(d, 'base64')); return [t, Buffer.from(d, 'base64')]; }); };
const tai = async x => (await luuXong(1, async () => { await p.click('#b-pdf'); await p.click(`[data-x=${x}]`); }))[0][1];

xet('bài mẫu không lỗi', await loi() === '', await loi()); { const n = await p.locator('.trang').count(); xet('số trang bài mẫu', n === 2 || n === 3, String(n)); }
if (!EN) { await p.click('#b-moi'); await p.selectOption('#moi-nn', 'ja'); await cho(async () => { await p.locator('#moi-ds button', { hasText: 'Bài mẫu' }).click(); await p.waitForTimeout(300); if (await p.locator('#h-hoi[open]').count()) await p.click('#hoi-co'); }); } // bộ này kiểm layout tiếng Nhật
xet('số tham chiếu', T(/回路は図\s*1\s*に、結果は表\s*1\s*に/, /shown in Fig\.\s*1 and the results in Table\s*1/).test((await chu()).replace(/\u00a0/g, ' ')), (await chu()).slice(0, 600));

if (EN) { // không còn chữ Việt trong giao diện, kể cả hộp thoại và chú thích nút
  for (const t of ['tin', 'hinh', 'tk', 'muc', 'giup']) await p.click(`[data-t=${t}]`); await p.click('[data-t=giup]'); await p.evaluate(() => __rl.S.toi(0)); await p.keyboard.press('Control+m'); await p.click('#ct-huy');
  const sot = await p.evaluate(coViet => { coViet = eval(coViet); const ra = []; const xet = s => { if (coViet(s)) ra.push(s.trim()); };
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); while (w.nextNode()) if (!w.currentNode.parentElement.closest('script,style,.cm-content,.trang')) xet(w.currentNode.data);
    for (const e of document.querySelectorAll('[title],[placeholder],[aria-label]')) for (const a of ['title', 'placeholder', 'aria-label']) xet(e.getAttribute(a) || ''); return ra; }, String(coViet));
  bang('giao diện hết chữ Việt', sot.filter(x => x !== 'Tiếng Việt').join('|'), ''); bang('report mới là tiếng Anh', await p.evaluate(() => __rl.lay().meta.lang), 'en');
}

// gõ từng phím, chỉ vẽ lại trang đổi
await p.evaluate(() => __rl.S.toi(__rl.S.lay().length)); await cho(() => p.keyboard.type('F')); // chữ đầu đẩy danh sách tham khảo xuống nên link ở trang 1 đổi
await p.evaluate(() => document.querySelectorAll('.trang').forEach(t => { t.querySelector('svg').__cu = 1; }));
await cho(() => p.keyboard.type('inished.')); bang('trang 1 không vẽ lại', await p.evaluate(() => !!document.querySelectorAll('.trang')[0].querySelector('svg').__cu), true); xet('chữ mới hiện', (await chu()).includes('Finished.'));

// IME: gõ dở thì chưa dựng, xong mới dựng
{ const c = await cx.newCDPSession(p); const n = await p.evaluate(() => __rl.lan); await c.send('Input.imeSetComposition', { text: 'にほん', selectionStart: 3, selectionEnd: 3 }); await p.waitForTimeout(600); bang('đang gõ IME thì chưa dựng', await p.evaluate(() => __rl.lan), n);
  await cho(() => c.send('Input.insertText', { text: '日本語' })); xet('chữ IME vào đúng', (await p.evaluate(() => __rl.S.lay())).endsWith('Finished.日本語')); }

await p.evaluate(() => { __rl.lay().meta.lang = 'ja'; }); // phần dưới thử với report tiếng Nhật ở cả 2 bản
// lỗi: đúng dòng, giữ trang cũ, sửa xong thì hết
await dat('= A\n\n本文\n\n図は@fig-khongco を見る。'); xet('lỗi đúng dòng', T(/^Dòng 5: Không có hình/, /^Line 5: No figure/).test(await loi()), await loi()); xet('giữ trang đúng gần nhất', await p.locator('.trang').count() >= 1);
await dat('= A\n\n$ x + zeb $'); xet('lỗi biến + cách sửa', T(/Dòng 3: “zeb” không phải ký hiệu/, /Line 3: “zeb” is not a symbol/).test(await loi()), await loi()); xet('gạch đỏ trong ô soạn', await p.locator('.cm-lintRange-error').count() === 1);
await dat('= A\n\n$ x + "zeb" $'); bang('hết lỗi', await loi(), '');
await dat('#fig("thieu.svg", [a])'); xet('thiếu hình', T(/Chưa có hình/, /Figure “thieu\.svg” is missing/).test(await loi()), await loi());

await dat('#tbl([a], header: false, ```\nx | 1\n```)'); bang('header: false', await loi(), '');
// vị trí ngang của từng ô: góc trên trái trống thì tiêu đề không được lệch cột
{ const cot = async s => { await dat('#tbl([a], ```\n' + s + '\n```)'); return p.evaluate(() => { const x = t => { const e = [...document.querySelectorAll('.trang .tsel')].filter(e => e.textContent.trim() === t).at(-1)?.closest('.typst-text')?.getBoundingClientRect(); return e ? Math.round(e.right) : null; }; return ['QTT', '111', 'QSS', '222'].map(x); }); };
  for (const [ten, s] of [['ô góc trống', ' | QTT | QSS\nhàng dài | 111 | 222'], ['dán Excel', ' | QTT | QSS\nhàng dài | 111 | 222 | '], ['kiểu markdown', '| x | QTT | QSS |\n|---|---|---|\n| hàng dài | 111 | 222 |']]) { const c = await cot(s); xet('bảng thẳng cột: ' + ten, c.every(x => x != null) && Math.abs(c[0] - c[1]) <= 3 && Math.abs(c[2] - c[3]) <= 3 && c[2] - c[0] > 8, c.join()); } }
await dat('#tbl([a], ```\nx | y\n--- | ---\n - | - \nq | 1\n```)'); { const t = (await chu()).replace(/\s/g, ''); xet('hàng toàn dấu - không bị bỏ, dòng kẻ thì bỏ', /xy--q1/.test(t) && !t.includes('---'), t.slice(-60)); }

await dat('#zu("rc-filter.svg", [a], troi: true) <zu-1>\n\n#hyo([b], tieu-de: false, ```\n$V_rms$ | 1\n```) <hyo-1>\n\n#youten[@zu-1 @hyo-1]'); bang('tên lệnh cũ vẫn chạy', await loi(), ''); bang('nhãn của tên cũ', JSON.stringify(nhan('#zu("a", [b]) <x>\n#hyo([c], `d`) <y>').map(x => x.loai)), '["hình","bảng"]');

// hình
await dat('= 図\n\n本文');
const file = (ten, nd, kieu = 'image/svg+xml') => p.evaluate(([t, n, k]) => __rl.themHinh([new File([k === 'image/png' ? Uint8Array.from(atob(n), c => c.charCodeAt(0)) : n], t, { type: k })]), [ten, nd, kieu]);
const svgMau = fs.readFileSync(path.join(R, 'src/samples/timing.svg'), 'utf8');
await cho(() => file('時間 (1).svg', svgMau)); let s = await p.evaluate(() => __rl.S.lay()); xet('thả hình chèn lệnh', s.includes('#fig("時間 (1).svg", [説明]) <fig-時間-1>'), s); bang('hình không lỗi', await loi(), ''); await dat(s.replace('[説明])', '[説明], float: true)')); bang('float: true', await loi(), '');
await cho(() => file('時間 (1).svg', svgMau.replace('VREG', 'VREF'))); bang('thả lại chỉ cập nhật', (await p.evaluate(() => __rl.S.lay())).split('#fig(').length, 2);
{ const x = await p.evaluate(() => __rl.hinhXL.get('時間 (1).svg').dat); xet('biến CSS đã nướng', !/var\(|<style/.test(x) && x.includes('VREF')); xet('bản gốc giữ nguyên', (await p.evaluate(() => __rl.lay().images['時間 (1).svg'].data)).includes('<style')); }
await cho(() => file('doc.svg', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40" onload="window.__hack=1"><script>window.__hack=1</script><style>.a{fill:red}</style><rect class="a" width="80" height="40" onclick="window.__hack=1"/><image href="https://example.com/a.png" width="9" height="9"/></svg>'));
{ const x = await p.evaluate(() => [__rl.hinhXL.get('doc.svg').dat, window.__hack]); xet('SVG lạ bị làm sạch', !/script|onload|onclick|example\.com/.test(x[0]) && !x[1], x[0]); }
await cho(() => file('fo.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60"><foreignObject width="200" height="60"><div xmlns="http://www.w3.org/1999/xhtml">HTML text</div></foreignObject></svg>')); xet('foreignObject → ảnh', await p.evaluate(() => __rl.hinhXL.get('fo.svg').dat.includes('data:image/png') && __rl.hinhXL.get('fo.svg').canh.length === 1)); bang('foreignObject không lỗi', await loi(), '');
await cho(() => file('a.png', 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'image/png')); bang('PNG không lỗi', await loi(), '');

// thay hình bằng file tên khác
{ if (!await p.isVisible('#ds-hinh')) await p.click('[data-t=hinh]'); const the = p.locator('#ds-hinh .the', { hasText: '時間 (1).svg' }), truocThay = await p.evaluate(() => Object.keys(__rl.lay().images).length);
  const [fc] = await Promise.all([p.waitForEvent('filechooser'), the.locator('button', { hasText: T('Thay', 'Replace') }).click()]); await cho(() => fc.setFiles({ name: 'ten khac (2).svg', mimeType: 'image/svg+xml', buffer: Buffer.from(svgMau.replace('VREG', 'VNEW')) }));
  bang('thay hình giữ tên cũ', await p.evaluate(() => [Object.keys(__rl.lay().images).length, __rl.lay().images['時間 (1).svg'].data.includes('VNEW')].join()), truocThay + ',true'); await p.click('#b-dong'); }

// tham khảo
await dat('本文\n\n論文@liu2010に、社内@TR-9に、共有@手順書に示す。Web は@typstを見る。');
await p.click('[data-t=tk]'); await p.click('#b-tk-bib'); await p.fill('#bib-dl', '@article{liu2010, author={Liu, Chun-Cheng and Chang, Soon-Jyh}, title={A 10-bit {SAR} {ADC}}, journal="IEEE JSSC", volume=45, number=4, pages={731--740}, year=2010}\n@online{typst, title={Typst Documentation}, url={https://typst.app/docs/}, urldate={2026-12-25}}'); await p.click('#bib-xong');
const nb = async v => { await p.click('#b-tk-nb'); for (const k in v) await p.fill(`#f-tk [name=${k}]`, v[k]); await p.click('#tk-xong'); };
await nb({ title: '測定結果', no: 'TR-9', author: '作成者', date: '2026-11' });
await p.click('#b-tk-nb'); await p.fill('#f-tk [name=url]', 'https://x.sharepoint.com/sites/a/Shared%20Documents/%E6%89%8B%E9%A0%86%E6%9B%B8.docx?d=w1&csf=1'); await p.locator('#f-tk [name=url]').blur(); bang('tên lấy từ link', await p.inputValue('#f-tk [name=title]'), '手順書'); await cho(() => p.click('#tk-xong'));
bang('tham khảo không lỗi', await loi(), ''); { const t = (await chu()).replace(/\s+/g, ' '); xet('đủ 4 mục', /\[1\].*Liu.*vol\. 45.*\[2\].*TR-9.*社内資料.*\[3\].*手順書.*\[4\].*typst\.app/.test(t), t.slice(-500)); }
xet('ngoặc kép cong trong tên paper Anh', (await chu()).includes('“A 10-bit SAR ADC”'), (await chu()).slice(-400));
await nb({ title: 'x', url: '\\\\srv\\share\\a b\\c.xlsx', key: 'unc' }); bang('đường dẫn ổ mạng', await p.evaluate(() => __rl.lay().refs.at(-1).url), 'file://srv/share/a%20b/c.xlsx');
{ const day = await tai('pdf'), ngoai = await tai('ngoai'); xet('PDF hợp lệ', day.subarray(0, 5).toString() === '%PDF-' && ngoai.subarray(0, 5).toString() === '%PDF-'); }
xet('bản gửi ngoài', (await p.evaluate(() => __rl.sinh({ ngoai: true }).main)).includes('ngoai: true')); await tai('typ'); bang('xuất không qua đường tải xuống của trình duyệt', taiVe, 0); await p.evaluate(() => { __luu = []; __huy = true; }); await p.click('#b-pdf'); await p.click('[data-x=pdf]'); await p.waitForTimeout(700); bang('huỷ hộp thoại thì không ghi gì', await p.evaluate(() => { __huy = false; return __luu.length; }), 0);

// công thức
await dat('本文'); await p.evaluate(() => __rl.S.toi(2)); await p.keyboard.press('Control+m'); await p.fill('#ct-latex', '\\frac{V_{out}}{V_{in}}'); await p.waitForFunction(() => document.querySelector('#ct-ra svg'), null, { timeout: 5000 }); await cho(() => p.click('#ct-xong'));
bang('chèn công thức', await p.evaluate(() => __rl.S.lay()), '本文\n\n$ (V_"out")/(V_"in") $ <eq-1>'); bang('công thức không lỗi', await loi(), '');
await p.evaluate(() => __rl.S.toi(8)); await p.keyboard.press('Control+m'); bang('mở lại công thức cũ', await p.inputValue('#ct-typst'), '(V_"out")/(V_"in")'); await p.fill('#ct-typst', 'g_m'); await cho(() => p.click('#ct-xong')); bang('thay công thức', await p.evaluate(() => __rl.S.lay()), '本文\n\n$ g_m $ <eq-1>');

// gợi ý @ và dán bảng Excel
await p.evaluate(() => __rl.S.toi(2)); await p.keyboard.type('@eq'); await p.waitForSelector('.cm-tooltip-autocomplete li'); await p.waitForTimeout(120); await cho(() => p.keyboard.press('Enter')); xet('gợi ý @', (await p.evaluate(() => __rl.S.lay())).startsWith('本文@eq-1'));
await p.evaluate(() => { __rl.S.toi(__rl.S.lay().length); const d = new DataTransfer(); d.setData('text/plain', '項目\tTT\nI_DD (µA)\t1.2\nA|B\t-3'); document.querySelector('.cm-content').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }); await cho(() => p.click('#bg-xong')); xet('dán bảng Excel', (await p.evaluate(() => __rl.S.lay())).includes('I\\_DD (µA) | 1.2\nA\\|B | -3'), await p.evaluate(() => __rl.S.lay())); bang('bảng không lỗi', await loi(), '');

// thông tin báo cáo, 3 ngôn ngữ
await dat('= A\n\nx'); await p.click('[data-t=tin]'); for (const [l, c] of [['en', 'Contents'], ['vi', 'Mục lục'], ['ja', '目次']]) { await cho(() => p.selectOption('[name=lang]', l)); bang('ngôn ngữ ' + l, await loi(), ''); xet('nhãn ' + l, (await chu()).includes(c)); }
for (const k of ['bia', 'khung', 'mucLuc']) { await cho(() => p.click(`[name=${k}]`)); bang('bật tắt ' + k, await loi(), ''); } await p.fill('[name=title]', 'A "B" \\ #c'); await cho(() => p.fill('[name=mat]', '社外秘')); bang('ký tự lạ trong tiêu đề', await loi(), ''); { const rong = async () => p.evaluate(() => { const e = [...document.querySelectorAll('.trang .tsel')].find(e => /abcdefghijkl/.test(e.textContent)); return Math.round(e.closest('.typst-text').getBoundingClientRect().width); }), r = {};
  await dat('= A\n\nabcdefghijklmnopqrstuvwxyz0123456789'); for (const f of ['arial', 'hep', 'times']) { if (f !== 'times' || r.arial) await cho(() => p.selectOption('[name=fThan]', f)); bang('font thân bài ' + f, await loi(), ''); r[f] = await rong(); } xet('Arial Narrow hẹp hơn Arial 18%', Math.abs(r.hep / r.arial - .82) < .015, JSON.stringify(r));
  for (const f of ['times', 'hep', 'arial']) { await cho(() => p.selectOption('[name=fMuc]', f)); bang('font mục ' + f, await loi(), ''); }
  bang('file cũ có font gộp', await p.evaluate(async () => { const f = new File([JSON.stringify({ format: 'report-lite', version: 1, meta: { font: 'gakkai', lang: 'ja', title: 'cũ' }, text: '本文' })], 'cu.report.json'); __rl.themHinh([f]); await new Promise(r => setTimeout(r, 300)); if (document.querySelector('#h-hoi').open) document.querySelector('#hoi-co').click(); await new Promise(r => setTimeout(r, 1500)); const m = __rl.lay().meta; return [m.title, m.fThan, m.fMuc, m.font].join(); }), 'cũ,times,times,'); }

// gõ liền thì chỉ dựng khi ngừng; tắt tự cập nhật thì chờ bấm; chỉ ô soạn thì vẫn soát lỗi nhưng không vẽ
{ const lan = () => p.evaluate(() => __rl.lan), trang1 = () => p.evaluate(() => [...document.querySelectorAll('.trang')].map(t => t.textContent).join()); await dat('本文'); let n = await lan(); await p.evaluate(() => __rl.S.toi(2)); for (let i = 0; i < 10; i++) { await p.keyboard.type('a'); await p.waitForTimeout(150); } await p.waitForTimeout(1200); xet('gõ 10 phím dựng ít lần', await lan() - n <= 2, `${await lan() - n} lần`);
  await p.click('#c-tu'); n = await lan(); await p.keyboard.press('Tab').catch(() => {}); await p.evaluate(() => __rl.S.toi(2)); await p.keyboard.type('zzz'); await p.waitForTimeout(1300); bang('tắt tự cập nhật thì không dựng', await lan(), n); await cho(() => p.keyboard.press('Control+Enter')); bang('Ctrl+Enter thì dựng, không thêm dòng', await p.evaluate(() => __rl.S.lay().includes('zzz') && !__rl.S.lay().includes('\n')), true); await p.click('#c-tu');
  await p.click('[data-c=soan]'); const cu = await trang1(); await cho(() => p.evaluate(() => { __rl.S.toi(2); __rl.S.chen('MOI'); })); bang('chỉ ô soạn: chưa vẽ trang', await trang1(), cu); await dat('@khong-co'); xet('chỉ ô soạn: vẫn báo lỗi', (await loi()).includes('khong-co'), await loi()); await dat('本文 MOI'); await cho(() => p.click('[data-c=hai]')); xet('mở lại thì trang mới', (await trang1()).includes('MOI')); }

// cách xem, nút sửa lỗi, xem trước bảng, con trỏ vào đúng ô
await p.click('[data-c=xem]'); bang('chỉ trang', [await p.isVisible('#trai'), await p.isVisible('#phai')].join(), 'false,true'); await p.evaluate(() => __rl.S.toi(0)); bang('cần gõ thì ô soạn hiện lại', await p.isVisible('#trai'), true);
await p.click('[data-c=soan]'); bang('chỉ ô soạn', [await p.isVisible('#trai'), await p.isVisible('#phai')].join(), 'true,false'); await p.click('[data-c=hai]');
await dat('$zeb$'); await cho(() => p.click('#loi button')); bang('nút sửa lỗi', await p.evaluate(() => __rl.S.lay()), '$"zeb"$'); bang('hết lỗi sau khi bấm sửa', await loi(), '');
await p.click('[data-l=bang]'); bang('bảng trống chưa chèn được', await p.isDisabled('#bg-xong'), true); await p.fill('#bg-dl', 'a | b\n1 | 2'); bang('xem trước bảng', await p.locator('#bg-xem td').count(), 4); await p.keyboard.press('Escape');
await p.click('[data-t=tk]'); if (!await p.isVisible('#b-tk-nb')) await p.click('[data-t=tk]'); await p.click('#b-tk-nb'); bang('con trỏ vào ô Link', await p.evaluate(() => document.activeElement.name), 'url'); await p.keyboard.press('Escape'); await p.click('#b-dong'); bang('đóng bảng bên trái', await p.isVisible('#bang'), false);
bang('trạng thái lưu', await p.innerText('#tinh-trang'), T('Chưa lưu', 'Not saved')); { const n = await p.locator('.trang').count(), [i, tong] = (await p.innerText('#so-trang')).match(/\d+/g).map(Number); xet('trang và cỡ', tong === n && i >= 1 && i <= n && /^\d+%$/.test(await p.innerText('#z-so')), `${i}/${tong}, thật ${n}`); }

// hình trôi không được nhảy lên trên tiêu đề
await cho(() => p.evaluate(() => { const d = structuredClone(__rl.lay()); Object.assign(d.meta, { kieu: 'mot', bia: false, mucLuc: false, title: 'TUADE' }); d.images = { 'a.svg': { type: 'svg', data: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60"><rect width="200" height="60"/></svg>' } }; d.text = 'abc\n\n#fig("a.svg", [CHUTHICH], float: true)'; return __rl.nap(d); }));
{ const y = await p.evaluate(() => { const f = s => [...document.querySelectorAll('.trang .tsel')].filter(e => e.textContent.includes(s)).map(e => e.closest('.typst-text').getBoundingClientRect().top); return [Math.max(...f('TUADE')), Math.max(...f('CHUTHICH'))]; }); xet('hình trôi nằm dưới tiêu đề', y[0] < y[1], y.join()); }

// dấu chéo, watermark, bản quyền
{ await cho(() => p.evaluate(() => { const d = structuredClone(__rl.lay()); Object.assign(d.meta, { dauCheo: '執筆中', chimChu: 'WM {no}', chimHinh: 'a.svg', banQuyen: '(c) {year} ACME', id: 'N7', date: '2031-01-02', kieu: 'mot', bia: true }); d.text = 'Findme first page\n\n#link("https://example.org/x")[リンク先]\n\n#pagebreak()\n\n二'; return __rl.nap(d); })); bang('dấu: không lỗi', await loi(), '');
  const moi = await p.evaluate(() => [...document.querySelectorAll('.trang')].map(t => { const s = t.textContent.replace(/[\s\u00a0]+/g, ' '); return [s.includes('執筆中'), (s.match(/WM N7/g) || []).length > 8, s.includes('© 2031 ACME')].join(); })); xet('dấu ở mọi trang, kể cả bìa', moi.length >= 3 && moi.every(x => x === 'true,true,true'), JSON.stringify(moi));
  await p.click('[data-c=hai]'); await p.evaluate(() => __rl.S.toi(__rl.S.lay().length)); await p.waitForTimeout(500); const o3 = await p.evaluate(() => { const e = [...document.querySelectorAll('.trang .tsel')].find(e => e.textContent.includes('Findme')); e.closest('.trang').scrollIntoView(); const r = e.closest('.typst-text').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await p.mouse.dblclick(...o3); await p.waitForTimeout(200); xet('nhấp đúp xuyên qua dấu', await p.evaluate(() => __rl.S.vi()) < 30, String(await p.evaluate(() => __rl.S.vi())));
  await p.click('#b-pdf'); xet('hộp xuất nhắc đang có dấu', (await p.innerText('#pdf-dau')).includes('執筆中')); await p.keyboard.press('Escape');
  const m = await p.evaluate(() => { const d = __rl.lay(); d.meta.kieu = 'isscc'; const r = [__rl.sinh({ phan: 'chu' }).main, __rl.sinh({ phan: 'hinh' }).main, __rl.sinh().main].map(x => x.includes('執筆中')).join(); d.meta.kieu = 'mot'; return r; }); bang('PDF nộp ISSCC không có dấu', m, 'false,false,true');
  await cho(() => p.evaluate(() => { const d = structuredClone(__rl.lay()); d.meta.kieu = 'isscc'; return __rl.nap(d); })); bang('dấu trên bản nháp ISSCC', await loi(), ''); await cho(() => p.evaluate(() => { const d = structuredClone(__rl.lay()); Object.assign(d.meta, { kieu: 'mot', bia: false, dauCheo: '', chimChu: '', chimHinh: '', banQuyen: '' }); return __rl.nap(d); })); xet('bỏ dấu thì sạch', !/執筆中|WM N7|ACME/.test(await chu())); }

// tab AI: chép lời nhắc, dán câu trả lời, chép lỗi
{ await cx.grantPermissions(['clipboard-read', 'clipboard-write']); const doc = () => p.evaluate(() => navigator.clipboard.readText()); await cho(() => p.evaluate(() => { const d = structuredClone(__rl.lay()); d.meta.lang = 'ja'; d.text = '= 概要\n\nメモ一。\n\n= 結果\n\nメモ二 @mat。'; d.refs = [{ key: 'mat', type: 'noibo', title: 'BIMAT', no: 'BIMAT-1', url: 'https://bimat.sharepoint.com', author: '', date: '' }]; return __rl.nap(d); }));
  await p.click('[data-t=ai]'); await p.click('#ai-chep'); await p.waitForTimeout(150); let s = await doc(); xet('AI: lời nhắc đủ phần', /guide for AI/.test(s) && s.includes('メモ一。') && s.includes('メモ二') && s.includes('@noibo-1: internal document') && /Report language: Japanese/.test(s), s.slice(-600)); xet('AI: không lộ tài liệu nội bộ', !/BIMAT|bimat/.test(s));
  await p.evaluate(() => { const v = __rl.S.v, i = __rl.S.lay().indexOf('メモ一。'); v.dispatch({ selection: { anchor: i, head: i + 4 } }); }); await p.click('#ai-hd'); await p.selectOption('#ai-viec', 'sua'); await p.click('#ai-chep'); await p.waitForTimeout(150); s = await doc(); xet('AI: chỉ gửi đoạn bôi đen', s.includes('メモ一。') && !s.includes('メモ二') && !/guide for AI/.test(s), s);
  await p.fill('#ai-dan', 'はい。\n\n~~~~report\n整えた**文**。$zeb$\n~~~~'); await cho(() => p.click('#ai-thay')); bang('AI: thay đúng đoạn', await p.evaluate(() => __rl.S.lay()), '= 概要\n\n整えた*文*。$zeb$\n\n= 結果\n\nメモ二 @mat。');
  await p.click('#ai-loi'); await p.waitForTimeout(150); s = await doc(); xet('AI: chép lỗi', /line 1: unknown variable: zeb/.test(s) && s.includes('整えた'), s); await p.fill('#ai-dan', '整えた文。'); await cho(() => p.click('#ai-thay')); bang('AI: sửa xong hết lỗi', await loi(), ''); await p.evaluate(() => __rl.S.v.focus()); await cho(() => p.keyboard.press('Control+z')); xet('AI: Ctrl+Z quay lại', (await p.evaluate(() => __rl.S.lay())).includes('$zeb$')); await p.click('#b-dong'); }

// đầu trang, chân trang; ô kết luận
{ await dat('本文\n\n#status("GO")[a]\n#status("No-go")[b]\n#status("条件付き")[c]\n#status("")[d]'); bang('#status', await loi(), ''); if (!await p.isVisible('#o-dc')) await p.click('[data-t=tin]'); const o = p.locator('#o-dc input'); await p.fill('[name=dept]', 'BOPHAN'); await o.nth(1).click(); await cho(() => p.click('#dc-muc [data-k="{dept}"]')); await cho(() => o.nth(3).fill('Left {page} of {pages} {la}'));
  let t = (await chu()).replace(/[\s\u00a0]+/g, ' '); xet('đầu, chân trang tự đặt', t.includes('BOPHAN') && /Left \d of \d \{la\}/.test(t), t.slice(0, 300)); bang('đầu, chân trang không lỗi', await loi(), ''); for (let i = 0; i < 6; i++) await o.nth(i).fill(''); await p.waitForTimeout(900); xet('để trống thì không in', !/BOPHAN BOPHAN|Left/.test(await chu()) && await loi() === ''); await cho(() => p.click('#dc-goc')); bang('về mặc định', await o.nth(0).inputValue() + '|' + await o.nth(5).inputValue(), '{title}|{page} / {pages}'); await p.click('#b-dong'); }

// khung report có sẵn: mọi khung, mọi ngôn ngữ dựng được
for (const l of ['ja', 'en', 'vi']) {
  let n = 1; for (let i = 0; i < n; i++) {
    await p.click('#b-moi'); await p.waitForSelector('#h-moi[open]');
    await p.selectOption('#moi-nn', l); n = await p.locator('#moi-ds button').count(); const ten = await p.locator('#moi-ds button b').nth(i).innerText();
    await cho(async () => { await p.locator('#moi-ds button').nth(i).click(); await p.waitForTimeout(80); if (await p.locator('#h-hoi[open]').count()) await p.click('#hoi-co'); });
    bang(`khung ${l} ${ten}`, await loi(), ''); bang('ngôn ngữ khung ' + ten, await p.evaluate(() => __rl.lay().meta.lang), /ISSCC/.test(ten) ? 'en' : l);
  }
  bang('số khung ' + l, n, 19);
}

// 2 cột kiểu IEEE, đủ 3 ngôn ngữ, hình và bảng chạy ngang, tham khảo kiểu IEEE
for (const l of ['en', 'vi', 'ja']) {
  await cho(() => p.evaluate(l => { const d = structuredClone(__rl.lay()); Object.assign(d.meta, { lang: l, kieu: 'hai', title: 'A Test Paper', author: 'Taro Yamada', dept: 'Lab', khung: false, mucLuc: false, lichSu: [] }); d.images = { 'a.svg': { type: 'svg', data: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="100"><rect width="300" height="100" fill="#ccc"/></svg>' } };
    d.refs = [{ key: 'liu', type: 'bib', loai: 'article', f: { author: 'Liu, Chun-Cheng and Chang, Soon-Jyh and Huang, Guan-Ying', title: 'A 10-bit SAR ADC', journal: 'IEEE J. Solid-State Circuits', volume: '45', number: '4', pages: '731--740', month: 'apr', year: '2010' } }, { key: 'raz', type: 'bib', loai: 'book', f: { author: 'Razavi, Behzad', title: 'Design of Analog CMOS Integrated Circuits', edition: '2nd', address: 'New York', publisher: 'McGraw-Hill', year: '2017' } }, { key: 'nb', type: 'noibo', title: 'Test report', author: '', no: 'TR-1', url: 'https://x.sharepoint.com/a', date: '2026' }];
    d.text = '#abstract[Short abstract.]\n\n#keywords[ADC, SAR]\n\n= Introduction <s1>\n\nSee @liu, @raz, @nb, @t1, @f1, @f2, @e1, @s1, @s2.\n\n== Sub part <s2>\n\n$ x = y $ <e1>\n\n#fig("a.svg", [One column]) <f1>\n\n#fig("a.svg", [Two columns], wide: true) <f2>\n\n#tbl([Main results], wide: true, ```\na | b\n1 | 2\n```) <t1>'; return __rl.nap(d); }, l)); bang('2 cột ' + l, await loi(), '');
  const t = (await chu()).replace(/[\s\u00a0]+/g, ' ');
  if (l === 'en') { xet('IEEE: số mục, bảng, hình', /I\. ?I ?NTRODUCTION/.test(t) && /TABLE I ?M ?AIN R ?ESULTS/.test(t) && t.includes('Fig. 1.') && /Table I, Fig\. 1, Fig\. 2, ?\(1\), Section I, Section I-A/.test(t), t); xet('IEEE: tham khảo', /C\.-C\. Liu, S\.-J\. Chang, and G\.-Y\. Huang, “A 10-bit SAR ADC,” ?IEEE J\. Solid-State Circuits, vol\. 45, no\. 4, pp\. 731–740, Apr\. 2010\./.test(t) && /B\. Razavi, ?Design of Analog CMOS Integrated Circuits, 2nd ed\. New York: McGraw-Hill, 2017\./.test(t), t.slice(-500)); }
}
// bản thảo ISSCC: số trích dẫn, hình dồn về cuối, bảng tính là hình, hình phụ, đếm ký tự, tự kiểm, 2 PDF không lộ tên
{ const d0 = 'Plain text for counting. '; await cho(() => p.evaluate(d0 => { const d = structuredClone(__rl.lay()); Object.assign(d.meta, { kieu: 'isscc', lang: 'en', title: 'A Novel Test', author: 'SECRETNAME', dept: 'SECRETDEPT', id: 'SECRET1' });
    d.text = '#abstract[Short one.]\n\n= Hidden heading\n\n// comment\n' + d0.repeat(20) + 'See @liu, @f1, @t1 and @e1.\n\n#fig("a.svg", [First]) <f1>\n\n#pagebreak()\n\n#tbl([Table as figure], ```\n | A\nx | 1\n```) <t1>\n\n#fig("a.svg", [Wide one], wide: true) <f3>\n\n#fig("a.svg", [Setup], sup: true)\n\n$ x = y $ <e1>'; return __rl.nap(d); }, d0)); bang('ISSCC không lỗi', await loi(), '');
  const t = (await chu()).replace(/[\s\u00a0]+/g, ' '); xet('ISSCC: trích dẫn, số hình', t.includes('See [1], Fig. 1, Fig. 2 and (1).'), t.slice(0, 900)); xet('ISSCC: hình ở trang riêng', /Fig\. 1: First.*Fig\. 2: Table as figure.*Fig\. 3: Wide one.*Fig\. S1: Setup/.test(t), t.slice(-1500)); xet('ISSCC: không in tên, tiêu đề mục', !/SECRET|Hidden heading|comment/.test(t));
  xet('ISSCC: tự kiểm', /novel ?none ?Check/i.test(t) && /Fig\. 3 ?none ?Check/.test(t) && /Short one\./.test(t), t.slice(-1500)); const dem = +(await p.innerText('#tt')).match(/([\d,]+) \/ 11/)[1].replace(',', ''), that = (d0.repeat(20) + 'See [1], Fig. 1, Fig. 2 and (1). x=y').length; xet('ISSCC: đếm ký tự', Math.abs(dem - that) <= 5, `${dem}, cần ${that}`);
  const tai2 = await luuXong(2, async () => { await p.click('#b-pdf'); await p.click('[data-x=isscc]'); }); bang('ISSCC: 2 file', tai2.map(d => d[0]).join(), 'manuscript.pdf,figures.pdf'); for (const [t2, d] of tai2) { const s = d.toString('latin1'); xet('ISSCC: không lộ tên trong ' + t2, !/SECRET/.test(s) && s.startsWith('%PDF-')); } }
await cho(() => p.evaluate(() => { const d = structuredClone(__rl.lay()); Object.assign(d.meta, { kieu: 'mot', lang: 'ja', lichSu: [['1.0', 'x', 'y', 'z']] }); return __rl.nap(d); })); bang('về lại 1 cột', await loi(), '');

// bài dài: engine chậm dần theo số lần dựng nên phải thay sớm, và thay xong tự dựng sẵn
{ const thay = await p.evaluate(async () => { const N = __rl.NGHI; if (!N) return 'không có __rl.NGHI'; const cu = { ...N }, w = f => new Promise(async r => { for (let i = 0; i < 200 && !f(); i++) await new Promise(r => setTimeout(r, 50)); r(f()); });
    try { const t = __rl.thay || 0; Object.assign(N, { it: 3, ms: 0, gap: 0 }); for (let i = 0; i < 4; i++) { const l = __rl.lan; __rl.S.chen('。'); dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', ctrlKey: true })); await w(() => __rl.lan > l); }
      if (!await w(() => (__rl.thay || 0) > t)) return 'chưa thay engine'; Object.assign(N, cu); const l = __rl.lan; __rl.S.chen('。'); return await w(() => __rl.lan > l) ? 'thay rồi dựng tiếp' : 'thay rồi đứng'; } finally { Object.assign(N, cu); } }); bang('dựng chậm dần thì thay engine', thay, 'thay rồi dựng tiếp'); }
// hình nặng: đổi base64 của 8 ảnh 2.5 MB từng mất 0.9 s
{ const ms = await p.evaluate(async () => { const d = structuredClone(__rl.lay()), anh = btoa('\x89'.repeat(2.5e6)); for (let i = 0; i < 8; i++) d.images[`nang-${i}.png`] = { type: 'png', data: anh }; const t = performance.now(); await __rl.nap(d); return performance.now() - t; }); xet('nạp 20 MB ảnh nhanh', ms < 450, Math.round(ms) + ' ms');
  await cho(() => p.evaluate(() => { const d = structuredClone(__rl.lay()); for (const n in d.images) if (n.startsWith('nang-')) delete d.images[n]; return __rl.nap(d); })); }

// bản nháp còn sau khi mở lại
await p.waitForTimeout(1200); const truoc = await p.evaluate(() => JSON.stringify(__rl.lay())); await p.close({ runBeforeUnload: false }); let p2 = await moTrang(); bang('mở lại bản nháp', await p2.evaluate(() => JSON.stringify(__rl.lay())), truoc);
// bản nháp: report hơn 66 triệu ký tự (khoảng 50 MB hình) từng bị IndexedDB từ chối mà không báo
const docNhap = q => q.evaluate(() => new Promise(r => { const k = indexedDB.open('report-lite', 1); k.onsuccess = () => { const t = k.result.transaction('nhap'), s = t.objectStore('nhap'), a = s.get('cuoi'), b = s.getAllKeys(); t.oncomplete = () => { k.result.close(); r({ text: JSON.parse(a.result.d).text, muc: b.result.length }); }; }; }));
{ const nang = (q, ten, n) => q.evaluate(([ten, n]) => { const d = structuredClone(__rl.lay()); d.text = '本文 ' + ten; d.images = {}; for (let i = 0; i < n; i++) d.images[`${ten}-${i}.png`] = { type: 'png', data: 'A'.repeat(2e6) }; return __rl.nap(d, { sua: true }); }, [ten, n]);
  await nang(p2, 'lon', 40); for (let i = 0; i < 40 && (await docNhap(p2)).text !== '本文 lon'; i++) await p2.waitForTimeout(100); bang('bản nháp 80 MB vẫn được giữ', (await docNhap(p2)).text, '本文 lon');
  const trong = await cx.newPage(); await p2.close(); const p3 = await moTrang(); bang('mở lại bản nháp 80 MB đủ hình', await p3.evaluate(() => [__rl.lay().text, Object.keys(__rl.lay().images).length, Object.values(__rl.lay().images).every(h => h.type === 'png' && h.data.length === 2e6)].join()), '本文 lon,40,true');
  // 2 cửa sổ, 2 bản nháp chung một kho: cửa sổ này dọn hình thừa không được xoá hình của cửa sổ kia
  p2 = await moTrang(); await trong.close();
  await nang(p3, 'ba', 1); await p3.waitForTimeout(800); await nang(p2, 'hai', 2); await p2.waitForTimeout(800); await p3.evaluate(() => { __rl.S.toi(__rl.S.lay().length); __rl.S.chen('!'); }); await p3.waitForTimeout(2000); await p3.close();
  const p4 = await moTrang(); bang('2 cửa sổ: bản nháp ghi sau đủ hình', await p4.evaluate(() => [__rl.lay().text, Object.keys(__rl.lay().images)].join()), '本文 ba!,ba-0.png'); xet('hình cũ không nằm lại trong bản nháp', (await docNhap(p4)).muc <= 5, String((await docNhap(p4)).muc));
  // không ghi được thì phải nói
  await p4.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('đầy', 'QuotaExceededError'); }; __rl.S.chen('?'); }); await p4.waitForTimeout(1500); xet('không giữ được bản nháp thì báo', /Không giữ được bản nháp|draft could not be kept/i.test(await p4.evaluate(() => document.querySelector('#tinh-trang').title)), await p4.evaluate(() => document.querySelector('#tinh-trang').title)); await p4.close(); await p4.close();
  // bản nháp do bản trước ghi: hình nằm chung trong một chuỗi
  await p2.evaluate(() => new Promise(r => { const d = structuredClone(__rl.lay()); d.text = '本文 cu'; d.images = { 'cu.png': { type: 'png', data: 'AAAA' } }; const k = indexedDB.open('report-lite', 1); k.onsuccess = () => { const t = k.result.transaction('nhap', 'readwrite'); t.objectStore('nhap').put({ d: JSON.stringify(d), sua: true }, 'cuoi'); t.oncomplete = () => { k.result.close(); r(); }; }; }));
  const p5 = await moTrang(); bang('bản nháp kiểu cũ vẫn mở', await p5.evaluate(() => [__rl.lay().text, __rl.lay().images['cu.png']?.data].join()), '本文 cu,AAAA');
  // gõ xong rời trang ngay, chưa kịp tới lượt tự lưu
  await p5.evaluate(() => { __rl.S.toi(__rl.S.lay().length); }); await p5.keyboard.type('ngay'); p5.once('dialog', d => d.accept().catch(() => {})); await p5.close({ runBeforeUnload: true }); await p2.waitForTimeout(1000); bang('rời trang ngay vẫn giữ chữ vừa gõ', (await docNhap(p2)).text, '本文 cungay'); }
bang('CSP chặn mạng', await p2.evaluate(() => fetch('https://example.com/').then(() => 'lọt', () => 'chặn')), 'chặn'); loiJS.splice(0, loiJS.length, ...loiJS.filter(x => !/example\.com/.test(x)));
bang('không gọi mạng', mang.filter(x => x !== 'https://example.com/').join(), ''); bang('không lỗi JS', loiJS.join('\n').slice(0, 1200), '');
await b.close(); console.log(`${T('bản Việt', 'bản Anh')}: ${qua} qua, ${hong} hỏng`); process.exit(hong ? 1 : 0);
