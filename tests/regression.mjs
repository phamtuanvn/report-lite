// Phép thử hồi quy: mỗi nhóm canh một lỗi từng có thật. Nhóm nào cũng mở trang sạch, hỏng một nhóm thì các nhóm sau vẫn chạy.
//   node tests/regression.mjs            chạy hết, trên bản tiếng Việt
//   node tests/regression.mjs en         phần trong trình duyệt, trên bản tiếng Anh; thêm tên nhóm ở sau cũng được
//   node tests/regression.mjs "mở file"  chỉ nhóm có tên chứa chữ này
//   node tests/regression.mjs pure      chỉ phần không cần trình duyệt, không cần dựng dist
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as Q from '../src/js/scan.js';
import * as TL from '../src/js/model.js';
import * as BG from '../src/js/table.js';
import * as SB from '../src/js/diff.js';
import * as RV from '../src/js/review.js';
import * as AI from '../src/js/ai.js';
import { latexSangTypst } from '../src/js/latex.js'; import * as GT from '../src/js/explain.js';
import * as G from '../src/js/suggest.js';
import { khopMoc, noiSuy } from '../src/js/sync.js';

const R = path.dirname(path.dirname(fileURLToPath(import.meta.url))), AN = process.argv[2] === 'en', THUAN = process.argv[2] === 'pure', LOC = THUAN ? '' : process.argv[AN ? 3 : 2] || '';
const doc = f => fs.readFileSync(path.join(R, f), 'utf8');
let qua = 0, hong = 0;
const xet = (ten, dk, them = '') => { if (dk) qua++; else { hong++; console.log('  HỎNG', ten, String(them).slice(0, 600)); } };
const bang = (ten, a, b) => xet(ten, JSON.stringify(a) === JSON.stringify(b), `\n     được: ${JSON.stringify(a)}\n     cần:  ${JSON.stringify(b)}`);
const nem = f => { try { f(); return ''; } catch (e) { return e.message; } };
let trongTrang = false;
const nhom = async (ten, f) => { if (!ten.includes(LOC) || AN && !trongTrang) return; const h = hong; try { await f(); } catch (e) { hong++; console.log('  NÉM', e.message.split('\n').slice(0, 3).join(' | ').slice(0, 500)); } if (hong > h) console.log('^ nhóm:', ten); };
const BT = '```';

// ---------- phần thuần ----------
await nhom('BibTeX', async () => {
  const f = s => TL.docBib(s)[0];
  bang('ngoặc nhọn trong ngoặc kép', f('@article{a, author = "M{\\"u}ller, K.", title = "On {\\"o} things", year = 2020}').f, { author: 'M{\\"u}ller, K.', title: 'On {\\"o} things', year: '2020' });
  bang('nối chuỗi bằng #', f('@article{a, title = {T}, month = jan # "~5", year = 2020, volume = 3}').f, { title: 'T', month: 'jan~5', year: '2020', volume: '3' });
  bang('@string', TL.docBib('@string{jssc = "IEEE JSSC"}\n@article{a, title={T}, journal = jssc # " (x)", year = 2020}')[0].f, { title: 'T', journal: 'IEEE JSSC (x)', year: '2020' });
  bang('ngoặc tròn', f('@article(a, title = {T (x)}, year = 2020)')?.f, { title: 'T (x)', year: '2020' });
  xet('đọc dở thì báo kèm khoá', /abc/.test(nem(() => TL.docBib('@article{abc, title = {T}, ??? = 3, year = 2020}'))));
  bang('mục sạch không đổi', f('@article{x, author={A and B}, title={A {SAR} ADC}, journal="J", volume=45, pages={1--2}, year=2010,\n}').f, { author: 'A and B', title: 'A {SAR} ADC', journal: 'J', volume: '45', pages: '1--2', year: '2010' });
});
await nhom('font tự thêm: phần thuần', async () => {
  const cov = (...doan) => { const ra = []; let p = 0; for (const [a, b] of doan) { ra.push(a - p, b - a + 1); p = b + 1; } return ra; }, i = (family, o = {}) => ({ family, variant: { style: o.style || 'normal', weight: o.weight || 400, stretch: 1000 }, flags: o.flags || '', coverage: o.cov || cov([32, 126]) });
  bang('độ phủ chữ', [TL.phuChu(cov([32, 126], [0x1ea0, 0x1ef9]), 'Aẫ~'), TL.phuChu(cov([32, 126]), 'Aẫ'), TL.phuChu([], 'A'), TL.phuChu(cov([32, 126]), '\x1f')], [true, false, false, false]);
  bang('file không nhận', [TL.soatFont([]), TL.soatFont([i('A', { flags: 'VARIABLE' })]), TL.soatFont([i('tinos')]), TL.soatFont([i('A', { cov: [] })]), TL.soatFont([i('A')])].map(x => !!x), [true, true, true, true, false]);
  const g = TL.gomFont([{ id: '1', info: [i('A', { flags: 'MONOSPACE | SERIF' }), i('A UI')] }, { id: '2', info: [i('A', { weight: 700, style: 'italic' })] }]); bang('gom theo họ font', [[...g.keys()], g.get('A').ids, g.get('A').chan, g.get('A').dam, g.get('A').nghieng, g.get('A UI').dam], [['A', 'A UI'], ['1', '2'], true, true, true, false]);
  const d = TL.moi(); Object.assign(d.meta, { lang: 'vi', fThan: 'custom:My "Font"', fMuc: 'arial' }); const f = JSON.parse(TL.ghiFile(d)); bang('tên trong file report', [f.meta.bodyFont, f.meta.headingFont], ['custom:My "Font"', 'arial']); bang('đọc lại', TL.docFile(TL.ghiFile(d)).meta.fThan, 'custom:My "Font"');
  for (const x of ['custom:', 'custom: a', 'custom:a\nb', 'custom:' + 'x'.repeat(300), 'la']) bang('giá trị lạ về mặc định', TL.docFile(JSON.stringify({ format: 'report-lite', version: 2, text: '', meta: { bodyFont: x } })).meta.fThan, 'times');
  try {
    TL.RIENG.clear(); const thieu = TL.sinh(d).main; xet('thiếu font thì dùng font mặc định', thieu.includes('font-than: "times"') && !thieu.includes('custom:'), thieu); bang('báo thiếu', [TL.fontThieu(d.meta), TL.fontThieu({ ...d.meta, kieu: 'isscc' }), TL.fontThieu({ ...d.meta, kieu: 'hai', fThan: 'times', fMuc: 'custom:B' })], [['My "Font"'], [], []]);
    TL.RIENG.set('My "Font"', { ten: 'My "Font"', chan: true, ja: false, vi: true }); const co = TL.sinh(d).main; xet('có font thì đưa vào mẫu', co.includes('font-than: "custom:My \\"Font\\""') && co.includes('rieng: ("custom:My \\"Font\\"": (ten: "My \\"Font\\"", chan: true, ja: false, vi: true), )'), co); bang('không báo thiếu', TL.fontThieu(d.meta), []);
  } finally { TL.RIENG.clear(); }
});
await nhom('đổi tên khoá tham khảo', async () => {
  const d = (s, cu, moi, ds) => Q.doiKhoa(s, cu, moi, ds);
  bang('khoá Nhật dài hơn', d('@手順 と @手順書に', '手順', 'doc1', ['手順', '手順書']), '@doc1 と @手順書に');
  bang('dính chữ Nhật vẫn đổi', d('結果は@評価に', '評価', 'EV', ['評価', '評価結果']), '結果は@EVに');
  bang('khoá có dấu chấm, hai chấm', d('@liu @liu:2 @liu.b. @liu.', 'liu', 'x', ['liu', 'liu:2', 'liu.b']), '@x @liu:2 @liu.b. @x.');
  bang('email, chú thích, mã', d('me@liu.com // @liu\n`@liu`', 'liu', 'x', ['liu']), 'me@liu.com // @liu\n`@liu`');
});
await nhom('tự sửa trước khi dựng', async () => {
  const lenh = [...doc('src/js/main.js').matchAll(/^\s*\['(\w+)', '[^']+', '#/gm), ...doc('src/js/main.js').matchAll(/\], \['(\w+)', '[^']+', '#/g)].map(m => m[1]); xet('đọc được danh sách lệnh', lenh.length >= 9, lenh);
  for (const n of [...lenh, 'zu', 'hyo', 'youten']) bang('＃' + n, Q.chuanBi(`＃${n}(`).text, `#${n}(`);
  bang('dấu xấp xỉ', Q.chuanBi('khoảng ~10 mV, (~5%), Fig.~1').text, 'khoảng \\~10 mV, (\\~5%), Fig.~1');
  // Cách gõ của người Nhật, lấy từ bốn bài thật viết lại
  for (const [ten, vao, ra] of [
    ['・ là gạch đầu dòng', '次の点。\n・一つ目\n・二つ目', '次の点。\n- 一つ目\n- 二つ目'], ['・ giữa câu', '製造・評価', '製造・評価'],
    ['thụt một ô trống là đoạn mới', '　一文目。\n　二文目。', '一文目。\n\n二文目。'], ['① mỗi mục một dòng', '① 甲\n② 乙', '① 甲\n\n② 乙'], ['(1) mỗi mục một dòng', '方法。\n(1) 測定\n（２）評価', '方法。\n\n(1) 測定\n\n（２）評価'],
    ['(1) do xuống dòng giữa câu', 'theo công thức\n(1) và (2)', 'theo công thức\n(1) và (2)'], ['(1)に do xuống dòng giữa câu', '結果を式\n(1)に示す', '結果を式\n(1)に示す'],
    ['hết danh sách là đoạn mới', '1. 甲\n2. 乙\n一方、丙', '1. 甲\n2. 乙\n一方、丙'], ['dòng sau trong mục', '- 甲の\n  続き', '- 甲の/*\n*/続き'],
    ['＊đậm＊', '課題は＊冷却＊である。＊重要＊', '課題は＊冷却＊である。*重要*'], ['＊ là phép nhân', '電圧＊電流＊時間', '電圧＊電流＊時間'], ['＊ là ghi chú', '氏名＊、住所＊ ＊必須、＊任意 ＊1と＊2', '氏名＊、住所＊ ＊必須、＊任意 ＊1と＊2'],
    ['#172', 'サンプル#172', 'サンプル\\#172'], ['# trong địa chỉ', 'https://a.b/c#12', 'https://a.b/c#12'], ['#fig vẫn là lệnh', '#fig("a")', '#fig("a")'],
    ['hở giữa chữ Nhật và công thức', '値は$x$である、$y$。', '値は#h(.25em, weak: true)$x$#h(.25em, weak: true)である、$y$。'], ['chữ Latin cạnh công thức', 'a $x$ b', 'a $x$ b']]) bang('Nhật: ' + ten, Q.chuanBi(vao).text, ra);
  bang('dấu xấp xỉ trong bảng', Q.chuanBi(`#tbl([x], ${BT}\na | ~5\n~7 | $x~5$\n${BT})`).text, `#tbl([x], ${BT}\na | \\~5\n\\~7 | $x~5$\n${BT})`);
  bang('đường dẫn Windows', Q.chuanBi('Xem C:\\Users\\tuan\\a.csv nhé').text, 'Xem C:\\\\Users\\\\tuan\\\\a.csv nhé');
  bang('ổ mạng', Q.chuanBi('Xem \\\\srv\\share\\a.csv').text, 'Xem \\\\\\\\srv\\\\share\\\\a.csv');
  bang('file:// không thành chú thích', Q.chuanBi('Xem file://srv/a.xlsx de').text, 'Xem file:/\\/srv/a.xlsx de');
  bang('http và chú thích giữ nguyên', Q.chuanBi('https://a.b/c // ~5').text, 'https://a.b/c // ~5');
  bang('vị trí ngược', (() => { const s = 'a ~5 C:\\x\\y file://q zz', c = Q.chuanBi(s); return s.slice(c.ve(c.text.indexOf('zz'))); })(), 'zz');
  bang('chú thích lồng nhau', Q.nhan('/* a /* b */ <x> */ = T <y>').map(x => x.khoa), ['y']);
});
await nhom('dấu ~, @ và < viết như chữ', async () => {
  const f = (s, khoa = ['fig-a', '2020', 'liu']) => Q.chuanBi(s, khoa).text;
  for (const [vao, ra] of [['1.6 ~ 3.6 V', '1.6 \\~ 3.6 V'], ['S01~S30', 'S01\\~S30'], ['1V~5V, A~D', '1V\\~5V, A\\~D'], ['$a$ ~ $b$', '$a$ \\~ $b$'], ['khoảng ~$5$', 'khoảng \\~$5$'], ['\\~5', '\\~5']]) bang('~ in ra: ' + vao, f(vao), ra);
  for (const s of ['Fig.~1', 'Hình~2', 'Table~3', 'al.~cho', '10~mV', '25~°C', '$5$~mV', 'xem~@liu', 'xem~$x$', '[~]', 'https://a.b/~long/x', '#link("https://a.b/~long")[x]']) bang('~ là khoảng trắng dính, hoặc trong địa chỉ: ' + s, f(s), s);
  for (const [vao, ra] of [['đo @125°C', 'đo \\@125°C'], ['@1.2V, @-40 °C và @5mA.', '\\@1.2V, \\@-40 °C và \\@5mA.'], ['a.b@c-d.com', 'a.b\\@c-d.com']]) bang('@ in ra: ' + vao, f(vao), ra);
  for (const s of ['@fig-a và @2020.', '@2020liu', '@125x', 'xem@liu.', '\\@125']) bang('@ là tham chiếu: ' + s, f(s), s);
  for (const [vao, ra] of [['nhiễu <5 mV và <x', 'nhiễu \\<5 mV và \\<x'], ['<1mA; $a<b$', '\\<1mA; $a<b$']]) bang('< in ra: ' + vao, f(vao), ra);
  for (const s of ['= A <a-1>', 'a < b', '\\<5', 'x <- y']) bang('< giữ nguyên: ' + s, f(s), s);
  bang('trong ô của bảng', f('#tbl([x], ' + BT + '\nS1~S3 | @25°C | <5 | a<br>b\n' + BT + ')'), '#tbl([x], ' + BT + '\nS1\\~S3 | \\@25°C | \\<5 | a<br>b\n' + BT + ')');
});
await nhom('chữ thường không bị nuốt', async () => { // khi không chắc là cú pháp hay chữ thì in ra đúng ký tự đã gõ
  const f = (s, khoa = []) => Q.chuanBi(s, [...Q.nhan(s).map(x => x.khoa), ...khoa]).text, giu = (ten, ...ds) => { for (const s of ds) bang(ten + ': ' + s, f(s), s); }, ra = (ten, vao, can) => bang(ten + ': ' + vao, f(vao), can), o = x => `#tbl([x], ${BT}\na | b\n${x} | 1\n${BT}) <tbl-a>`;
  ra('sao và gạch chéo', 'src/*.c và lib/*.h ở đây.\n\nĐoạn sau.', 'src/\\*.c và lib/\\*.h ở đây.\n\nĐoạn sau.'); ra('hai gạch chéo', 'Tỉ số A//B là 3.', 'Tỉ số A/\\/B là 3.'); ra('phép chia', '5 // 6 lần', '5 /\\/ 6 lần'); ra('file', 'file:///C:/x', 'file:/\\//C:/x'); ra('đóng lẻ', 'x */ y', 'x \\*\\/ y'); ra('đậm sát gạch chéo', '*TT*/*SS*', '*TT*\\/*SS*');
  giu('chú thích vẫn là chú thích', 'a // ghi chú', '// ghi chú', '/* ghi chú */ a', 'a /* ghi chú */ b', '/*\nnhiều dòng\n*/', 'https://a.b//c');
  ra('chỉ số bus', 'DATA<7:0> và <3:0>', 'DATA\\<7:0> và \\<3:0>'); ra('kiểu', 'vector<int> x', 'vector\\<int> x'); ra('chỗ điền', 'Thay <name> bằng tên', 'Thay \\<name> bằng tên'); ra('br', 'một<br>hai <br/> ba', 'một \\ hai \\ ba'); bang('không vào gợi ý @', Q.nhan('vector<int> và DATA<7:0>\n\n= Mục <sec-a>').map(x => x.khoa), ['sec-a']);
  giu('nhãn vẫn là nhãn', '= Mục <sec-a>', '#fig("a.svg", [b]) <fig-a>', '#fig("a.svg", [b])\n<fig-a>', '$ x $ <eq-a>', '```\nx\n``` <ma>', '#status("GO")[x] <kl>', '#link(<sec-a>)[x] và chữ <sec-a>', '#landscape[\n#fig("a.svg", [b]) <fig-a>\n]', '*REQ-1* <req-1> xem @req-1');
  ra('phép nhân', 'S = a * b * c', 'S = a \\* b \\* c'); ra('tên chân', 'Kéo _CS xuống, giữ _WR cao.', 'Kéo \\_CS xuống, giữ \\_WR cao.'); ra('lệnh SCPI', '*RST; rồi *IDN?', '\\*RST; rồi \\*IDN?'); ra('gạch để điền', 'Ngày: ___/___/2026', 'Ngày: \\_\\_\\_/\\_\\_\\_/2026'); ra('hai gạch dưới', '__init__', '\\_\\_init\\_\\_'); ra('sao lẻ', 'Giá trị có * là điển hình.', 'Giá trị có \\* là điển hình.'); ra('con trỏ', 'int *p', 'int \\*p'); ra('qua đoạn', '*a\n\nb*', '\\*a\n\nb\\*'); ra('đậm kiểu Markdown', 'Rất **quan trọng** đấy', 'Rất *quan trọng* đấy'); ra('đậm nghiêng', '***x***', '*_x_*'); ra('danh sách bằng sao', '* a\n* b', '- a\n- b');
  giu('đậm, nghiêng thật', '*đậm*', '*đậm có $x$ ở giữa* và _nghiêng_', 'これは*重要*です', '*_cả hai_*', '- *Tên:* chữ\n- *Khác:* chữ', '#note[*Ý chính:* chữ]', 'snake_case và 2*3', '*hai\ndòng*', '\\*RST', '`a*b _c`', 'https://a.b/c_d_e_ x', '#set text(size: 2 * 5pt)', '#let f(x) = x * 2\nchữ', '#text(size: 2 * 5pt)[a]', '#{ 2 * 3 }');
  ra('tiền', 'Giá $5 hoặc $10 một cái.', 'Giá \\$5 hoặc \\$10 một cái.'); ra('tiền lẻ', 'Giá $5 thôi', 'Giá \\$5 thôi'); ra('tiền rồi công thức', 'Giá $5 còn $V_x$ là áp', 'Giá \\$5 còn $V_x$ là áp'); giu('công thức bắt đầu bằng số', '$5 "mV"$', '$5$', '$ 5 x $', '$2 x + 1$ và $3$');
  ra('dấu # lẻ', 'CS# thấp, C#, PG#.', 'CS\\# thấp, C\\#, PG\\#.'); giu('dấu # của lệnh', '#fig("a", [b])', '#"a"', '#(1 + 2)', '#[a]', '#$x$'); ra('cộng trừ', '$(9.78 +- 0.05)$', '$(9.78 plus.minus 0.05)$'); giu('cộng số âm', '$a+-b$');
  for (const [a, b] of [['DATA<7:0>', 'DATA\\<7:0>'], ['src/*.c', 'src/\\*.c'], ['A//B', 'A/\\/B'], ['CS#', 'CS\\#'], ['#', '\\#'], ['_CS', '\\_CS'], ['A*', 'A\\*'], ['$5', '\\$5'], ['US$', 'US\\$'], ['[0, 5)', '\\[0, 5)'], ['5]', '5\\]'], ['**a**', '*a*'], ['*a* và $x*y$', '*a* và $x*y$'], ['[1]', '[1]'], ['a<br>b', 'a<br>b'], ['#link("http://a")[b]', '#link("http://a")[b]'], ['`a*b`', '`a*b`']]) bang('ô bảng: ' + a, f(o(a)), o(b));
  bang('ô này không kéo sang ô kia', f(o('*RST | *IDN?')), o('\\*RST | \\*IDN?')); bang('vị trí ngược', (() => { const s = 'a *b DATA<7:0> **x** zz', c = Q.chuanBi(s); return s.slice(c.ve(c.text.indexOf('zz'))); })(), 'zz');
});
await nhom('chỉ ra chỗ sai trong bài', async () => {
  const X = await import('../src/js/explain.js').catch(() => ({})), l = s => X.toanLatex(s).map(x => [s.slice(x.tu, x.den), x.sua.thay]);
  bang('công thức kiểu LaTeX', l('a $\\beta x$ b $V_{th}$ và $V_"th" / 2$'), [['$\\beta x$', '$beta x$'], ['$V_{th}$', '$V_"th"$']]); bang('riêng dòng giữ cách viết', l('$ \\frac{a}{b} $')[0]?.[1], '$ (a)/(b) $');
  bang('mã, ghi chú, công thức đúng thì không', l(BT + '\n$\\beta$\n' + BT + '\n// $\\beta$\n$beta \\ gamma$ $"a_{b}"$'), []); bang('trong ô bảng', l('#tbl([c], ' + BT + '\n$\\alpha$ | 1\n' + BT + ')').length, 1);
  const lr = (s, goc, tu, den = tu + 1) => X.lamRo([{ tu, den, loi: 'cũ', goc, muc: 'error', sua: null, noi: '' }], s).map(x => [x.loi === 'cũ', x.sua?.thay ?? null, x.tu]);
  bang('# Tên mục', lr('a\n## Kết quả', 'expected expression', 4), [[false, '==', 2]]); bang('#include', lr('#include <a.h>', 'x', 1), [[false, null, 1]]); bang('[ chưa đóng', lr('#fig("a", [b', 'unclosed delimiter', 10), [[false, '\\[', 10]]);
  bang('#tên lạ', lr('màu #ff0 nhé', 'unknown variable: ff0', 5, 8), [[true, '\\#ff0', 4]]); bang('lỗi trong công thức LaTeX chỉ còn một câu', X.lamRo([{ tu: 1, den: 3, loi: 'cũ', goc: 'x', muc: 'error' }], '$\\foo x$').map(x => x.muc), ['error']);
  bang('đặt trùng tên', X.thieuTrongBai(['rl-nhac:x'], '= A <x>\n= B <x>\n@x', ['x', 'x']).map(x => [/nhiều chỗ/.test(x.loi), x.sua]), [[true, null]]); bang('` lẻ', lr('phím ` này', 'unclosed raw text', 5), [[true, '\\`', 5]]);
  { const l = (t, k = {}) => Q.chuanBi(t, [], { luan: true, ...k }).text; bang('mục lục trước chương đầu, không trước Lời cam đoan', l('= Lời cam đoan\n\nx\n\n= Mở đầu <a>\n\ny\n\n= Hai'), '#unnumbered[Lời cam đoan]\n\nx\n\n#vao-bai\n\n= Mở đầu <a>\n\ny\n\n= Hai');
    bang('tên phần có nhãn', l('= TÓM TẮT <tt>\n\n= 謝辞\n\n= Abstract\n\n= A'), '#unnumbered[TÓM TẮT] <tt>\n\n#unnumbered[謝辞]\n\n#unnumbered[Abstract]\n\n#vao-bai\n\n= A'); bang('trong mã không đổi', l(BT + '\n= Abstract\n= A\n' + BT), BT + '\n= Abstract\n= A\n' + BT); bang('bố cục khác không đổi', Q.chuanBi('= Tóm tắt\n\n= A', []).text, '= Tóm tắt\n\n= A');
    xet('tham khảo trước phụ lục', l('= A\n\n#appendix\n\n= B').includes('#references #vao-phu-luc')); xet('người viết tự đặt chỗ thì thôi', !l('= A\n\n#appendix\n\n= B', { coDanhSach: true }).includes('#references')); }
  const pl = Q.chuanBi('= A\n\n#appendix\n\n= B @lac', []); bang('vị trí sau #appendix không lệch', pl.ve(pl.text.indexOf('@lac')), 20); bang('#appendix trong mã', Q.chuanBi(BT + '\n#appendix\n' + BT, []).text, BT + '\n#appendix\n' + BT); bang('ngoặc kép cong trong lệnh', Q.chuanBi('#fig(“a.svg”, [“b”])', []).text, '#fig("a.svg", [“b”])');
  const th = X.thieuTrongBai(['rl-hinh:a%20b.png', 'rl-nhac:Fig-Loop', 'rl-nhac:gmail', 'https://a'], '#fig("a b.png", [c])\nxem @Fig-Loop\nab@gmail và @gmailx', ['fig-loop']);
  bang('hình và tên chưa có', th.map(x => [x.tu, x.sua?.thay ?? null]), [[5, null], [25, '@fig-loop'], [37, '\\@gmail']]);
  const o = X.oCuaBang('x\n#tbl([c], ' + BT + '\na | b\n1 | *2\n' + BT + ')\n#tbl([d], ' + BT + '\n| m | n |\n| 3 | $4 |\n' + BT + ')'); bang('ô của bảng', o.map(x => [x.chu, x.bang, x.hang, x.cot].join(' ')), ['a 1 1 1', 'b 1 1 2', '1 1 2 1', '*2 1 2 2', 'm 2 1 1', 'n 2 1 2', '3 2 2 1', '$4 2 2 2']);
  bang('dòng lỗi về đúng ô', X.oHong({ vung: '4:3-4:5' }, o)?.chu, '*2'); bang('không có dòng', X.oHong({}, o), null);
  const D = TL.moi(); Object.assign(D.meta, { title: '', author: '' }); D.text = '#fig("a.png", [Chú thích]) <fig-a>\nTBD và ' + BT + '\nTODO\n' + BT; bang('xem lại trước khi gửi', X.soatBai(D, Q.nhan(D.text), ['Chú thích']).length, 5);
  bang('đếm từ', [X.demTu('một hai ba $x + y$ @fig-a'), X.demTu('結果です。'), X.demTu('')], [3, 4, 0]);
  bang('đoạn dán là gì', ['chữ thường, giá $5', '# Tên\n**đậm**', '\\section{A}\nx', 'import os\ndef f(x):\n  return x', '= Mục\n#fig("a", [b])', 'a; b;', '$V_"th"$'].map(X.loaiDan), ['', 'md', 'md', 'ma', '', '', '']);
});
await nhom('file CSV', async () => { const { docCSV } = await import('../src/js/table.js'); bang('phẩy, nháy kép', docCSV('\ufeffa,b\r\n"1,5","x ""y"""\r\n\r\n'), 'a\tb\n1,5\tx "y"'); bang('chấm phẩy', docCSV('a;b\n1,5;2'), 'a\tb\n1,5\t2'); bang('xuống dòng trong ô', docCSV('a,b\n"1\n2",3'), 'a\tb\n1<br>2\t3'); });
await nhom('bài LaTeX', async () => {
  bang('mục, danh sách, trích dẫn', AI.docTraLoi('\\documentclass{article}\n\\begin{document}\n\\section{Intro}\\label{sec:a}\nText \\textbf{b} and \\emph{i} \\cite{r1,r2}.\n\\begin{itemize}\n\\item one\n\\item two\n\\end{itemize}\n\\end{document}').replace(/\n+/g, '\n'), '= Intro <sec:a>\nText *b* and _i_ @r1 @r2.\n- one\n- two');
  const c = AI.docTraLoi('\\section{A}\n\\begin{equation}\\label{eq:v}\nV = \\frac{I}{g_m}\n\\end{equation}\nsee \\eqref{eq:v}'); xet('công thức có số', /\$ V = \(I\)\/\(g_m\) \$ <eq:v>/.test(c) && /see @eq:v/.test(c), c);
});
await nhom('danh sách gõ quen tay', async () => {
  const f = s => Q.chuanBi(s, []).text; bang('• là gạch đầu dòng', f('a\n\n• một\n• hai'), 'a\n\n- một\n- hai'); bang('1) 2)', f('1) một\n2) hai'), '1. một\n2. hai'); bang('một dòng 1) thì để nguyên', f('1) một'), '1) một'); bang('a) b) mỗi mục một dòng', f('a) một\nb) hai'), 'a) một \\\nb) hai');
  bang('Nhãn: giá trị', f('To: An\nFrom: Bình\nSubject: Họp\n\nChữ thường: một câu\nnối tiếp'), 'To: An \\\nFrom: Bình \\\nSubject: Họp\n\nChữ thường: một câu\nnối tiếp'); bang('=Tên', f('=Overview\n\na =b'), '= Overview\n\na =b');
  bang('trong mã thì không đụng', f(BT + '\n1) a\n2) b\n' + BT), BT + '\n1) a\n2) b\n' + BT);
});
await nhom('dấu $ lạc', async () => {
  const f = s => { const x = TL.dollarLac(s); return x && [x.tu, x.den]; };
  bang('chỉ đúng chỗ đầu tiên', f('a $x$ b\n\nGiá $a một con\n\nrồi $y$ và $z$\n\n$ a = b $'), [13, 14]); bang('bài lành', [f('a $x$ b\n\n$ a \\\n = b $\n\nc'), f(''), f('giá \\$5')], [null, null, null]); bang('thiếu dấu đóng ở cuối bài', f('ab $x'), [3, 4]);
});
await nhom('url trong BibTeX', async () => {
  const g = o => TL.sinh({ ...TL.moi(), text: '@a', refs: [{ key: 'a', type: 'bib', loai: 'misc', f: { title: 'T', year: '2020', ...o } }] }), h = g({ howpublished: '{\\url{https://a.b/c\\_d}}', note: 'xem \\href{https://e.f}{trang E}' }).tep['/refs.bib'];
  xet('bỏ \\url, \\href', h.includes('https://a.b/c_d') && h.includes('trang E') && !/\\url|\\href|url\{/.test(h), h);
});
await nhom('chỗ chèn khối', async () => {
  const s = 'a\n\n#tbl([c (x], ' + BT + '\nX | Y\n1 | 2)\n' + BT + ') <t>\n\n$ a \\\n b $\n\nb `x` c #note[d e]', o = x => s.indexOf(x), f = x => BG.raKhoi(s, o(x));
  bang('trong bảng thì ra sau bảng', f('1 | 2'), o(') <t>') + 1); bang('trong chú thích của bảng', f('c (x'), o(') <t>') + 1); bang('trong công thức nhiều dòng', f(' b $'), o('b $') + 3); bang('chỗ khác thì thôi', [f('b `x'), f('d e'), BG.raKhoi(s, 0)], [o('b `x'), o('d e'), 0]);
});
await nhom('đọc bảng đã có trong bài', async () => {
  const bg = '#tbl([Tên *b* [x]], header: 2, cols: (1fr, auto), ' + BT + '\nA | B\n1 | 2\n' + BT + ') <t>', s = 'x\n\n' + bg + '\n\ny', k = BG.bangTai(s, s.indexOf('1 | 2'));
  bang('các phần', [k.ten, k.duLieu, k.dau, k.ngang], ['Tên *b* [x]', 'A | B\n1 | 2', 2, false]); bang('chỗ khác', [BG.bangTai(s, 0), BG.bangTai(s, s.length)], [null, null]); xet('đứng ở nhãn vẫn là bảng đó', !!BG.bangTai(s, s.indexOf('<t>') + 1));
  bang('không đổi gì thì y nguyên', BG.suaBang(s, k, k), s); const m = BG.suaBang(s, k, { ten: 'M', duLieu: 'C\n3', dau: 1, ngang: true }); bang('đổi', m, 'x\n\n#landscape[\n#tbl([M], cols: (1fr, auto), ' + BT + '\nC\n3\n' + BT + ') <t>\n]\n\ny');
  const k2 = BG.bangTai(m, m.indexOf('C\n3')); bang('đọc lại trang ngang', [k2.ngang, k2.dau], [true, 1]); bang('bỏ trang ngang, thêm tuỳ chọn', BG.suaBang(m, k2, { ten: 'M', duLieu: 'C\n3', dau: 0, ngang: false }), 'x\n\n#tbl([M], cols: (1fr, auto), ' + BT + '\nC\n3\n' + BT + ', header: false) <t>\n\ny');
  bang('tiêu đề hai dòng, đoán từ ô trống', ['P\tSpec\t\tU\n\tMin\tMax\t\na\t1\t2\tV', 'P\tA\tB\nx\t1\t2', 'P\tA\t\nx\t1\t2', 'P\tA\tB\n\tMin\tMax\na\t1\t2'].map(x => BG.haiDong(x.split('\n').map(y => y.split('\t')))), [true, false, false, false]);
});
await nhom('trộn hai bản có đánh dấu', async () => {
  const f = (a, b, x = {}, y = {}) => SB.hopBai({ text: a, images: x }, { text: b, images: y });
  for (const t of fs.readdirSync(path.join(R, 'examples')).filter(x => x.endsWith('.json'))) { const s = JSON.parse(doc('examples/' + t)).text; bang('giống nhau thì y nguyên: ' + t, f(s, s) === s, true); }
  bang('từng từ', f('Dòng là 5 mA (đo) ở 25 °C, xem @a.', 'Dòng là 6 mA (tính) ở 25 °C, xem @b.'), 'Dòng là #rl-bo[5] #rl-them[6] mA (#rl-bo[đo] #rl-them[tính]) ở 25 °C, xem #rl-bo[\\@a] #rl-them[@b]/**/.');
  bang('tiếng Nhật từng chữ', f('この回路の出力電流は規格を満たす。', 'この回路の出力電圧は規格を満たす。'), 'この回路の出力電#rl-bo[流] #rl-them[圧]は規格を満たす。');
  bang('nửa dấu đậm thì thay cả đoạn', f('a b c d e', 'a *b c* d e'), '#rl-bo[a b c d e]\n\n#rl-them[a *b c* d e]'); bang('chỉ xuống dòng khác thì thôi', f('a b\nc d', 'a b c\nd'), 'a b c\nd');
  bang('danh sách', f('- a b\n- c d', '- a b\n- e f\n- c d g'), '- a b\n- #rl-them[e f]\n- c d #rl-them[g]'); bang('mục', f('= A <x>', '= A B <y>'), '= A #rl-them[B] <y>');
  bang('công thức, nhãn cũ bỏ đi', f('$ a $ <e>', '$ b $ <e>'), '#rl-bo-khoi[$ a $]\n\n#rl-them-khoi[$ b $ <e>]'); bang('hình đã thay', f('#fig("a.svg", [X]) <f>', '#fig("a.svg", [X]) <f>', { 'a.svg': { data: '1' } }, { 'a.svg': { data: '2' } }), '#fig("a.svg", [X #rl-doi("hinh")]) <f>');
  const b = (...h) => `#tbl([T], ${BT}\nA | B\n${h.join('\n')}\n${BT}) <t>`; bang('bảng theo ô, theo hàng', f(b('x | 1', 'y | 2', 'z | 3'), b('x | 1', 'y | 5', 'w | 4')), b('x | 1', 'y | \uE0222\uE023 \uE0205\uE021', '\uE020w\uE021 | \uE0204\uE021', '\uE022z\uE023 | \uE0223\uE023'));
  bang('mã Typst để yên', f('#set text(red)\n\na', '#set text(blue)\n\na'), '#set text(blue)\n\na');
  bang('khác ngoài phần chữ', SB.khacNgoai({ meta: { a: 1, b: 2 }, images: { x: 1 }, refs: [{ key: 'r', t: 1 }] }, { meta: { a: 1, b: 3 }, images: { y: 1 }, refs: [{ key: 'r', t: 2 }] }).map(x => x.nhom + x.khoa + x.kieu), ['metabdoi', 'hinhxbo', 'hinhythem', 'tkrdoi']);
});
await nhom('so theo dòng cho ô soạn', async () => {
  const ap = (a, b) => { const d = SB.doiDong(a, b); let r = '', p = 0, q = 0, ok = true; for (const [x, x2, y, y2] of d) { if (x < p || a.slice(p, x) !== b.slice(q, y)) ok = false; r += a.slice(p, x) + b.slice(y, y2); p = x2; q = y2; } return ok && r + a.slice(p) === b; }, M = ['a b c', '', 'd e f', 'g', '回路の電流', 'a b x', '', '```'];
  let x = 7; const ng = n => (x = (x * 1103515245 + 12345) % 2147483648) % n, bai = () => Array.from({ length: ng(7) }, () => M[ng(M.length)]).join('\n'); let hong = null; for (let i = 0; i < 4000 && !hong; i++) { const a = bai(), b = bai(); if (!ap(a, b)) hong = [a, b, SB.doiDong(a, b)]; } bang('ghép lại ra đúng bản mới', hong, null);
  bang('chỉ báo từ đã đổi, đoạn bỏ đi trọn dòng', SB.doiDong('a b c d\n\nbỏ này\n\nx y z', 'a b k d\n\nx y z'), [[4, 5, 4, 5], [8, 16, 8, 8]]);
});
await nhom('tên file có số bản', async () => { const f = (id, title, ...ls) => { const d = TL.moi(); Object.assign(d.meta, { id, title, lichSu: ls.map(x => [x, '', '', '']) }); return TL.tenFile(d); }; bang('các kiểu', [f('TR-1', 'A b', '1.0', '2.0'), f('', 'A'), f('', '', 'Rev.B'), f('', 'x'.repeat(200), '3.0').endsWith('x_r3.0')], ['TR-1_A_b_r2.0', 'A', 'report_Rev.B', true]); });
await nhom('đợt review trong file', async () => {
  const d = TL.moi(); d.text = 'Một hai ba.'; d.meta.kieu = 'hai'; d.images = { 'a.svg': { type: 'svg', data: '1' }, 'b.svg': { type: 'svg', data: 'B' } }; d.review = RV.batDau(d, 'An', '2026-12-27T00:00:00Z'); d.meta.title = 'mới'; d.text = 'Một hai bốn.';
  RV.giuHinh(d, 'a.svg'); d.images['a.svg'] = { type: 'svg', data: '2' }; RV.giuHinh(d, 'a.svg'); d.images['a.svg'] = { type: 'svg', data: '3' }; d.images['c.svg'] = { type: 'svg', data: 'C' }; RV.giuHinh(d, 'c.svg'); RV.giuHinh(d, 'b.svg'); delete d.images['b.svg'];
  d.review.comments.push({ id: 'x', author: 'An', date: '', start: 4, end: 7, quote: 'hai', text: 'gì?', resolved: false, replies: [{ author: 'B', date: '', text: 'ừ' }] }); const s = TL.ghiFile(d), e = TL.docFile(s), g = RV.banGoc(e);
  bang('ghi rồi đọc lại y nguyên', TL.ghiFile(e), s); bang('bản gốc đủ chữ, hình', [g.text, g.meta.title, g.meta.kieu, Object.entries(g.images).map(([n, h]) => n + h.data)], ['Một hai ba.', '', 'hai', ['a.svg1', 'b.svgB']]); xet('tên trường trong bản gốc là tiếng Anh', JSON.parse(s).review.base.meta.layout === 'two-column');
  for (const [t, f] of [['góp ý thiếu chữ', r => { delete r.comments[0].text; }], ['vị trí sai', r => { r.comments[0].start = -1; }], ['thiếu bản gốc', r => { delete r.base; }], ['bản gốc hỏng', r => { r.base.text = 3; }], ['trả lời sai kiểu', r => { r.comments[0].replies = 'x'; }]]) { const o = JSON.parse(s); f(o.review); xet('từ chối: ' + t, /hỏng/.test(nem(() => TL.docFile(JSON.stringify(o))))); }
  const { ChangeSet } = await import('@codemirror/state'), theo = (s, ds, q) => { const c = { start: s.indexOf(q), end: s.indexOf(q) + q.length, quote: q }; const ra = []; for (const x of ds) { const cs = ChangeSet.of(x, s.length), { Text } = Tx; s = cs.apply(Text.of(s.split('\n'))).toString(); RV.theoChu(c, cs, s); ra.push(s.slice(c.start, c.end)); } return ra; }, Tx = await import('@codemirror/state');
  bang('gõ trước, gõ trong, gõ sát mép', theo('ab cd ef', [{ from: 0, insert: 'xx' }, { from: 6, insert: 'Y' }, { from: 5, insert: 'Z' }], 'cd'), ['cd', 'cYd', 'cYd']);
  bang('xoá hết rồi gõ chữ khác, rồi hoàn tác', theo('ab cd ef', [{ from: 3, to: 5 }, { from: 3, insert: 'q' }, { from: 3, to: 4 }, { from: 3, insert: 'cd' }], 'cd'), ['', '', '', 'cd']); bang('thay cả cụm', theo('ab cd ef', [{ from: 3, to: 5, insert: 'mới' }], 'cd'), ['mới']);
  const neo = (s, c) => { RV.neoLai(c, s); return [c.start, c.end]; }; bang('neo lại', [neo('xx ab ab', { start: 5, end: 7, quote: 'ab' }), neo('không có', { start: 5, end: 7, quote: 'ab' })], [[6, 8], [5, 5]]);
});
await nhom('nhãn bắt đầu bằng số', async () => { bang('nhận ra', Q.nhan('$ x $ <1a>').map(x => x.khoa), ['1a']); bang('đếm khoá có dấu chấm', Q.demChu('@liu.2010 x', k => k === 'liu.2010').chu, '[1] x'); });
await nhom('lỗi tham chiếu chỗ không có số', async () => { for (const s of ['cannot reference text', 'cannot reference heading without numbering']) bang(s, TL.dichLoi({ duong: '', vung: '', loi: s, muc: 'error' }, {}).loi, 'Chỗ này không có số nên không tham chiếu được'); });
await nhom('câu trả lời AI', async () => {
  const f = AI.docTraLoi;
  bang('số trong tiêu đề là nội dung', f('## 3 dB bandwidth\n\na\n\n## 1.8 V supply\n\nb\n\n## 2026 results'), '= 3 dB bandwidth\n\na\n\n= 1.8 V supply\n\nb\n\n= 2026 results');
  bang('số thứ tự thì bỏ', f('## 1. Intro\n\n### 1.1 Sub\n\n## 2. End'), '= Intro\n\n== Sub\n\n= End');
  bang('số thứ tự không có chấm', f('# 1 Intro\n\n# 2 End'), '= Intro\n\n= End');
  bang('hai khối', f('~~~~report\nA\n~~~~\nvà\n~~~~report\nB\n~~~~'), 'A\n\nB');
  bang('năm đầu dòng', f('Measured in\n2026. The gain is 74 dB.'), 'Measured in\n2026. The gain is 74 dB.');
  bang('danh sách vẫn đổi', f('1. x\n2. y\n10) z'), '+ x\n+ y\n+ z');
});
await nhom('dán Markdown và LaTeX', async () => {
  const f = s => AI.docTraLoi(s, 'Bảng'), l = s => latexSangTypst(s).typst, bg = (ten, ...h) => `#tbl([${ten}], ${BT}\n${h.join('\n')}\n${BT})`;
  bang('công thức không có lệnh LaTeX', f('$\\sqrt{x}$, $kT$, $f = GBW$, $2.2\\,GBW$'), '$sqrt(x)$, $k T$, $f = G B W$, $2.2 thin G B W$');
  bang('công thức Typst lẫn trong bài LaTeX', f('$\\sqrt{x}$ và $V_"out"$, $x_(k+1)$, $2 pi$, $sqrt(y)$'), '$sqrt(x)$ và $V_"out"$, $x_(k+1)$, $2 pi$, $sqrt(y)$');
  bang('bài Typst không bị đụng', f('$kT$ và $V_GS$'), '$kT$ và $V_GS$');
  bang('dấu sao, ngoặc trong công thức', f('**to** thì $D^{*}$ ngắn, $a^{*}$ dài'), '*to* thì $D^(*)$ ngắn, $a^(*)$ dài');
  bang('mã giữ nguyên', f('`$A **b** $B` và `[x](https://a.b)`'), '`$A **b** $B` và `[x](https://a.b)`');
  const b2 = '\n\n| a | b |\n|---|---|\n| 1 | 2 |';
  bang('tên bảng', ['Bảng: 7 vòng thiết kế.', 'Bảng 2a: mu.', 'Bảng A1: ss.', '**Table 1: Corners**', '**Table 2.** x', 'Table 1-2: y', '表1　結果', 'Bảng 3: a là *b*'].map(x => /\[(.*?)\], /.exec(f(x + b2))[1]), ['7 vòng thiết kế.', 'mu.', 'ss.', 'Corners', 'x', 'y', '結果', 'a là *b*']);
  bang('ô đầu và ô cuối trống', f('| V | L | x |\n|---|---|---|\n| M1 | 1 | a |\n|  | 2 |  |'), bg('Bảng', 'V | L | x', 'M1 | 1 | a', ' | 2 |'));
  bang('tiêu đề con bắt đầu bằng số', f('## 1. Một\n\n### 3 loại VTH\n\n### 1.1 Con\n\n## 2. Hai\n\n### 19 dB\n\n### 1.8 V\n\n## Tham khảo'), '= Một\n\n== 3 loại VTH\n\n== Con\n\n= Hai\n\n== 19 dB\n\n== 1.8 V\n\n= Tham khảo');
  bang('link trong ngoặc', f('([PDF](https://a.b/d)), [W](https://a.b/c_(d))'), '(#link("https://a.b/d")[PDF]), #link("https://a.b/c_(d)")[W]');
  bang('đậm giữa chữ', f('**P**roportional **T**o, **x**, **結果**は'), '#strong[P]roportional #strong[T]o, *x*, *結果*は');
  bang('nghiêng', f('**đậm** và *nghiêng*, ***cả hai***, **a *b* c**, 2*3*4'), '*đậm* và _nghiêng_, *_cả hai_*, *a _b_ c*, 2*3*4');
  bang('chú thích [^1]', f('測定した[^1]。\n\n[^1]: 値は\n  *仮*。\n'), '測定した#footnote[値は *仮*。]。'); bang('chú thích thiếu phần dưới', f('a[^2] b'), 'a[^2] b');
  bang('10^5 gõ như chữ', f('1.0×10^5 と 2×10^{-3}、x^2'), '1.0×10#super[5] と 2×10#super[-3]、x^2');
  bang('đơn vị có số mũ', f('$3\\ \\mathrm{s^{-1}}$, $\\mathrm{V_{DD}}$, $\\mathrm{mV}$'), '$3 space upright(s^(- 1))$, $upright(V_"DD")$, $"mV"$');
  bang('nghiêng ở mép đậm', f('**a *b*** và ***c* d**'), '*a _b_* và *_c_ d*');
  bang('một sao trong bài Typst vẫn là đậm', f('= A\n\n*đậm*'), '= A\n\n*đậm*');
  bang('trích dẫn', f('a\n\n> **b** c\n> d\n\ne'), 'a\n\n#note[*b* c\nd]\n\ne');
  bang('xuống dòng có khoảng', l('\\begin{aligned} a &= b \\\\[4pt] c &= d \\end{aligned}'), 'a & = b \\\nc & = d'); bang('ngoặc vuông thật', l('a \\\\ [x]'), 'a \\\n[x]');
  bang('ký hiệu', l('a \\gtrsim b \\lesssim c \\leqslant d'), 'a gt.tilde b lt.tilde c lt.eq.slant d');
  bang('đơn vị liền nhau', l('507\\ \\mu\\text{V} = 3\\text{ mV}'), '507 space mu"V"= 3" mV"'); bang('chữ cạnh dấu', l('\\pm\\text{LSB}/2'), 'plus.minus"LSB"\\/ 2');
  bang('trị tuyệt đối', l('|V_{GS}| > 1'), '|V_"GS"| > 1'); bang('chữ dưới ngoặc nhọn', l('\\underbrace{d}_{= e}'), 'underbrace(d, = e)'); bang('f 3dB', l('f_{3dB}'), 'f_"3dB"');
});
await nhom('dấu ; sau lệnh', async () => { const f = s => Q.chuanBi(s, ['a']).text;
  bang('không mất', f('#link("https://a.b/c;d")[x]; y #footnote[z];'), '#link("https://a.b/c;d")[x]\\; y #footnote[z]\\;'); bang('lồng nhau', f('#note[#link("u")[x]; y]'), '#note[#link("u")[x]\\; y]');
  bang('chỗ khác không đụng', f('a; b (c); @a[]; `#f(x);` #let x = 1;\n#set text(red); #sym.mu'), 'a; b (c); @a[]; `#f(x);` #let x = 1;\n#set text(red); #sym.mu'); });
await nhom('LaTeX không mất lệnh', async () => { const f = s => latexSangTypst(s).typst, la = s => latexSangTypst(s).la;
  for (const [a, b] of [['\\boxed{x = 5}', 'boxed(x = 5)'], ['\\SI{10}{\\kilo\\ohm}', '10" kΩ"'], ['\\qty{3.3}{\\volt\\per\\micro\\second}', '3.3" V/µs"'], ['\\SI{5}{mV}', '5" mV"'], ['\\ce{H2SO4}', '"H"_2"SO"_4'], ['\\iiint f', 'integral.triple f'], ['a \\Longrightarrow b', 'a ==> b'], ['a \\not= b', 'a != b'], ['x \\not\\in A', 'x in.not A'], ['A \\xrightarrow{t} B', 'A arrow.r.long^(t) B'], ['\\left[\\begin{array}{cc|c} 1 & 2 & 3 \\\\ 4 & 5 & 6 \\end{array}\\right]', 'lr([mat(delim: #none, augment: #2, 1, 2, 3; 4, 5, 6)])']]) bang(a, f(a).replace(/\s+/g, ' '), b);
  bang('bỏ thì phải báo', [la('x \\tag{2.1}'), la('\\color{red} x'), la('x \\boxed{y}')], [['\\tag'], ['\\color'], []]); });
await nhom('BibTeX không mất trường', async () => {
  const f = s => { const d = TL.moi(); d.refs = TL.docBib(s); d.text = '@k'; const g = TL.sinh(d); return g.tep['/refs.bib'] + (/#danh-sach\([\s\S]*/.exec(g.main)?.[0] || ''); };
  const t = f('@thesis{k, title={T}, author={A, B}, institution={HUST}, type={mastersthesis}, year=2020}'); xet('@thesis thạc sĩ còn trường', /^@mastersthesis/.test(t) && t.includes('school = {HUST}'), t); const p = f('@patent{k, title={T}, number={US 123}, year=2020, url={https://a.b}}'); xet('@patent còn số', p.includes('US 123'), p); const s = f('@dataset{k, title={T}, publisher={Zenodo}, year=2020}'); xet('@dataset còn nơi đăng', s.includes('Zenodo'), s); const r = f('@report{k, title={T}, institution={IMEC}, number={7}, year=2020}'); xet('@report', /^@techreport/.test(r) && r.includes('IMEC'), r);
  for (const x of ["Garc{\\'\\i}a", "Garc\\'{\\i}a", "Garc{\\'{\\i}}a", "Garc{\\'i}a"]) { const g = f(`@article{k, title={T}, author={${x}, B}, year=2020}`); xet('dấu đúng chữ ' + x, !/\\i(?![a-z])/.test(g) && /\\'\{?i\}?/.test(g), g); }
});
await nhom('bảng có hàng thừa cột', async () => { const f = t => { const d = TL.moi(); d.text = '#tbl([c], ' + BT + '\n' + t + '\n' + BT + ')'; d.meta.title = d.meta.author = 'x'; return GT.soatBai(d, []).map(x => x.chu); };
  bang('báo đúng hàng', f('A | B\n1 | 2\n|S21| | 3').length, 1); bang('đủ cột, thiếu cột, kiểu Markdown thì thôi', [f('A | B\n1 | 2\n3'), f('| A | B |\n|---|---|\n| 1 | 2 |'), f('A | B |\n1 | 2 |'), f('A\tB\n1\t2\\|3')], [[], [], [], []]); });
await nhom('LaTeX không ngoặc', async () => { const f = s => latexSangTypst(s).typst; bang('\\frac12', f('\\frac12 x'), '(1)/(2) x'); bang('x^12', f('x^12'), 'x^1 2'); bang('số thường giữ nguyên', f('12.5 x'), '12.5 x'); });
await nhom('lời nhắc AI không lộ tài liệu nội bộ', async () => {
  const D = { meta: { lang: 'ja' }, images: {}, refs: [{ key: '設計書-ProjectX', type: 'noibo', title: '秘密' }, { key: 'khac-MAT', type: 'noibo', title: 'x' }, { key: 'liu', type: 'bib', f: { title: 'T' } }] };
  const b = AI.biDanh(D, D.refs.map(r => r.key)), doan = '見る@設計書-ProjectXに、@liu を'; const s = AI.loiNhac({ huongDan: '', viec: 'sua', them: '', doan, tron: false, D, nhan: [], bi: b });
  xet('không có tên thật', !/ProjectX|khac-MAT|秘密/.test(s), s); xet('có tên thay và khoá thường', /@noibo-1/.test(s) && s.includes('@liu'), s);
  bang('đổi lại được', b.hien(b.an(doan)), doan); xet('lời nhắc lỗi cũng ẩn', !/ProjectX/.test(AI.nhacLoi([{ dong: 1, goc: 'label `<設計書-ProjectX>` does not exist' }], doan, b)));
});
await nhom('file report dùng tên tiếng Anh', async () => {
  const d = TL.moi(); Object.assign(d.meta, { title: 'Tên bài', kieu: 'hai', fThan: 'hep', fMuc: 'bvn', co: 'to', mucLuc: false, khung: true, mat: '秘', lichSu: [['1.0', '2026-12-27', 'Bản đầu', 'An']], dauTrang: ['a', '', 'c'], dauCheo: 'DRAFT', dauMau: 'xam', dauDam: 'nhat' });
  d.text = 'x'; d.refs = [{ key: 'a', type: 'bib', loai: 'book', f: { title: 'T' } }, { key: 'b', type: 'noibo', title: 'B', author: '', no: '1', date: '', url: '' }];
  const s = TL.ghiFile(d), o = JSON.parse(s), m = o.meta;
  bang('đọc lại đúng như cũ', TL.docFile(s), d);
  bang('giá trị', [m.layout, m.bodyFont, m.headingFont, m.fontSize, m.tableOfContents, m.approvalBox, m.confidentiality, m.watermark, m.watermarkColor, m.watermarkStrength], ['two-column', 'arial-narrow', 'be-vietnam-pro', 'large', false, true, '秘', 'DRAFT', 'gray', 'light']);
  bang('lịch sử, đầu trang, tài liệu', [m.history, m.header, m.footer, o.refs[0], o.refs[1].type], [[{ version: '1.0', date: '2026-12-27', change: 'Bản đầu', author: 'An' }], { left: 'a', center: '', right: 'c' }, null, { key: 'a', type: 'bib', entryType: 'book', fields: { title: 'T' } }, 'internal']);
  bang('mọi trường đều có tên tiếng Anh', Object.keys(m).sort(), ['approvalBox', 'approver', 'author', 'backgroundImage', 'bodyFont', 'checker', 'confidentiality', 'copyright', 'coverPage', 'date', 'dept', 'fontSize', 'footer', 'header', 'headingFont', 'history', 'id', 'internalDomains', 'lang', 'layout', 'repeatedText', 'subtitle', 'tableOfContents', 'title', 'watermark', 'watermarkColor', 'watermarkStrength']);
  bang('mọi lựa chọn trong giao diện đi về đúng', [...doc('src/index.html').matchAll(/<select name="(kieu|fThan|fMuc|co|dauMau|dauDam)">([\s\S]*?)<\/select>/g)].flatMap(([, k, x]) => [...x.matchAll(/value="(\w+)"/g)].filter(([, v]) => { const y = TL.moi(); y.meta[k] = v; const t = TL.ghiFile(y); return TL.docFile(t).meta[k] !== v || /"(mot|hai|hep|plexs|plex|bvn|thuong|to|do|xam|xanh|nhat|vua|dam)"/.test(t); }).map(([, v]) => k + '=' + v)), []);
  bang('file bản 1 vẫn mở được', TL.docFile(JSON.stringify({ ...d, version: 1 })), d);
  xet('báo hỏng bằng tên có trong file', /header/.test(nem(() => TL.docFile(JSON.stringify({ format: 'report-lite', version: 2, text: '', meta: { header: 'x' } })))));
  for (const f of [...fs.readdirSync(path.join(R, 'examples')).filter(x => x.endsWith('.json')).map(x => 'examples/' + x), ...['vi', 'en', 'ja'].map(l => `src/samples/sample.${l}.report.json`)]) xet('bài kèm theo repo ở định dạng mới: ' + f, JSON.parse(doc(f)).version === TL.BAN && TL.ghiFile(TL.docFile(doc(f))).trim() === doc(f).replace(/\r/g, '').trim());
});
await nhom('kiểm file report', async () => {
  const f = o => nem(() => TL.docFile(JSON.stringify({ format: 'report-lite', version: 1, text: 'x', ...o })));
  bang('file lành', f({}), ''); for (const [t, o] of [['text', { text: null }], ['refs', { refs: { a: 1 } }], ['mục refs thiếu f', { refs: [{ key: 'a', type: 'bib' }] }], ['lichSu', { meta: { lichSu: [1] } }], ['images', { images: { a: null } }]]) xet('báo lỗi: ' + t, f(o) !== '');
  { const m = TL.docFile(JSON.stringify({ format: 'report-lite', version: 1, text: '', meta: { fThan: 'la', fMuc: 'constructor', co: 9 } })).meta; bang('font, cỡ chữ lạ về mặc định', [m.fThan, m.fMuc, m.co], ['times', 'arial', 'thuong']); }
  { const d = TL.moi(); Object.assign(d.meta, { kieu: 'luan', truong: 'T', le: [30, 20, 25, 30], coChu: 13, gian: 1.3, dsHinh: true }); const f = JSON.parse(TL.ghiFile(d)).meta; bang('luận văn trong file', [f.layout, f.school, f.margins, f.fontPoints, f.lineSpacing, f.listsOfFigures, 'studentId' in f], ['thesis', 'T', { left: 30, right: 20, top: 25, bottom: 30 }, 13, 1.3, true, false]); const v = TL.docFile(JSON.stringify({ ...JSON.parse(TL.ghiFile(d)) })).meta; bang('đọc lại', [v.kieu, v.le, v.coChu, v.gian], ['luan', [30, 20, 25, 30], 13, 1.3]);
    const h = TL.docFile(JSON.stringify({ format: 'report-lite', version: 2, meta: { layout: 'thesis', margins: { left: 'x' }, fontPoints: '13), #panic(', lineSpacing: 99 }, text: '' })).meta; bang('trị lạ thì về mặc định', [h.le, h.coChu, h.gian], [null, null, null]); }
  const d = TL.docFile(JSON.stringify({ format: 'report-lite', version: 0, meta: { lichSu: null, title: null, kieu: 'la' }, text: 'x' })); bang('giá trị trống lấy mặc định', [d.meta.lichSu, d.meta.title, d.meta.kieu, d.version], [[], '', 'mot', TL.BAN]);
  for (const [font, than, muc] of [['mincho', 'times', 'arial'], ['gakkai', 'times', 'times'], ['gothic', 'arial', 'arial']]) { const m = TL.docFile(JSON.stringify({ format: 'report-lite', version: 1, meta: { font }, text: '' })).meta; bang('font đời cũ ' + font, [m.fThan, m.fMuc, m.font], [than, muc, undefined]); }
});
await nhom('tên font trong mẫu có thật', async () => { // Typst không báo gì cho tool khi sai tên font
  const co = ['Tinos', 'Arimo', 'TeX Gyre Heros', 'TeX Gyre Termes Math', 'BIZ UDMincho', 'BIZ UDGothic', 'DejaVu Sans Mono', 'Cousine', 'IBM Plex Serif', 'IBM Plex Sans', 'Be Vietnam Pro'], la = [];
  for (const f of ['src/typ/template.typ', 'src/typ/isscc.typ', 'src/typ/ieee.typ', 'src/js/main.js']) for (const m of doc(f).matchAll(/"((?:IBM|Be |Cousine|TeX|BIZ|DejaVu|Tinos|Arimo|Times|Arial|Heros|Termes)[\w ]*)"|font: \(?"([^"]+)"/g)) { const t = m[1] ?? m[2]; if (!co.includes(t)) la.push(f + ': ' + t); }
  bang('tên lạ', la, []);
});
await nhom('trang trợ giúp ba ngôn ngữ cùng một bảng công thức', async () => { const f = l => [...doc(`src/i18n/help.${l}.html`).split('id="bang-toan"')[1].split('</table>')[0].matchAll(/<code>(\$.*?)<\/code>/g)].map(m => m[1]); bang('ja', f('ja'), f('en')); bang('vi', f('vi'), f('en')); xet('có mẫu', f('en').length > 30); });
await nhom('nhận ra chữ Việt chưa dịch', async () => {
  const { coViet } = await import('../src/i18n/has-vietnamese.mjs'); for (const s of ['Xuất', 'Mở', 'Mới', 'Hết', 'Tổng', 'Nhắc tới', 'Mất kết nối', 'Đã lưu', 'Sửa', 'Xoá', 'Lỗi']) xet(s, coViet(s) && coViet(s.normalize('NFD'))); for (const s of ['Export', '社内資料', 'naïve', 'µ ± ×']) xet('không phải: ' + s, !coViet(s));
});

await nhom('tìm chữ $ ở chỗ không phải công thức', async () => { bang('có hình', [Q.coHinh('#zu("a")'), Q.coHinh('// #fig("a")'), Q.coHinh('＃tbl([')], [true, false, true]); });
await nhom('chữ toán trong tên paper', async () => { bang('ký tự', [TL.tenRef({ type: 'bib', f: { title: 'A $\\Delta\\Sigma$ {ADC} at 5 $\\mu$W, $x^2$' } })], ['A ΔΣ ADC at 5 µW, $x^2$']); });
await nhom('tầng của src/js', async () => { // bảng tầng nằm trong src/ARCHITECTURE.md, mục 3
  const tang = {}, lap = []; for (const [, t, o] of doc('src/ARCHITECTURE.md').matchAll(/^\| (\d)\. [^|]+\| ([^|]+)\|/gm)) for (const [, f] of o.matchAll(/`(\w+)`/g)) { if (tang[f]) lap.push(f); tang[f] = +t; }
  const co = fs.readdirSync(path.join(R, 'src/js')).filter(f => f.endsWith('.js')).map(f => f.slice(0, -3)).sort(), sai = [];
  bang('bảng có đủ mọi file, không thừa', Object.keys(tang).sort(), co); bang('mỗi file một tầng', lap, []);
  for (const f of co) {
    const s = doc(`src/js/${f}.js`); for (const [, g] of s.matchAll(/(?:from|import)\s*\(?\s*'\.\/([\w-]+)\.js'/g)) if (g === 'main' || !(tang[g] <= tang[f])) sai.push(`${f} (tầng ${tang[f]}) import ${g} (tầng ${tang[g]})`);
    if (tang[f] === 1) for (const m of s.matchAll(/(?<!globalThis\.)\b(?:document|window|localStorage|sessionStorage|indexedDB|navigator)\.\w+/g)) sai.push(`${f} ở tầng thuần mà dùng ${m[0]}`);
    if (/\bdoiBai\b/.test(s.replace(/\/\/.*$/gm, '')) && !['doc', 'main'].includes(f)) sai.push(`${f} thay bài đang mở`);
  }
  bang('đúng luật tầng', sai, []);
});

await nhom('khớp trang với bài để cuộn theo nhau', async () => {
  const t = '= Mở đầu chương\n\nĐoạn *thứ nhất* của "bài" này.\n\n= Kết quả đo được\n\nĐoạn thứ hai ở đây. Lặp lại nhé. Lặp lại nhé.', c = s => ({ s });
  bang('mục lục, chữ lặp, chữ ngắn, dấu câu', khopMoc(t, ['Mở đầu chương', 'Kết quả đo được', 'Mở đầu chương', 'Đoạn thứ nhất của “bài” này.', 'Lặp lại nhé.', 'đo', 'Kết quả đo được', 'Đoạn thứ hai ở đây.'].map(c)).map(x => x.p), ['Mở', 'Đoạn *', 'Kết', 'Đoạn thứ hai'].map(x => t.indexOf(x)));
  bang('trang trống', khopMoc(t, []), []); bang('nội suy', [-5, 0, 5, 10, 15, 99].map(x => noiSuy([[0, 0], [10, 100], [20, 110]], x)), [0, 0, 50, 100, 105, 110]);
  bang('hai cột: chạy ngược thì lấy đoạn đầu', noiSuy([[0, 0], [100, 10], [20, 11], [100, 20]], 60), 6);
});
await nhom('trích dẫn trong bảng', async () => {
  const t = `@a và\n#tbl([c], ${BT}\nX | Y\nAn @liu | @設計書に $x@k$\n${BT}) <t>\n${BT}\n@ma\n${BT}\n\`@ma2\``;
  bang('đọc cả trong bảng, không đọc trong khối mã', Q.trichDan(t).filter(k => ['a', 'liu', 'ma', 'ma2'].includes(k)), ['a', 'liu']);
  bang('đổi tên khoá cả trong bảng', Q.doiKhoa(t, 'liu', 'liu2', ['a', 'liu']), t.replace('@liu', '@liu2')); bang('khối mã thì giữ', Q.doiKhoa(t, 'ma', 'zz', ['ma', 'ma2']), t);
  xet('khoá dính chữ Nhật trong bảng', Q.chuanBi(t, ['a', 'liu', '設計書']).text.includes('@設計書[]に'));
});

await nhom('gợi ý khi gõ', async () => {
  const ky = s => { const vi = s.indexOf('|'), t = s.replace('|', ''); return G.kyHieuDaDung(t, t.lastIndexOf('$', vi - 1), vi).map(x => x.chen); };
  bang('ký hiệu ở trước và sau, dùng nhiều đứng trước', ky('$V_TH$ và $V_GS - V_TH$.\n\n$|$\n\nSau: $g_m$'), ['V_TH', 'V_GS', 'g_m']);
  bang('công thức chưa đóng không kéo chữ thường vào', ky('$V_GS$\n\n$ | \n\nfile_ten la chu, $g_m$ thi khong'), ['V_GS', 'g_m']);
  bang('phần đã gõ của chính công thức', ky('$I_D + |$'), ['I_D']);
  bang('cùng ký hiệu, có và không ngoặc kép: lấy kiểu hay dùng', ky('$V_"out"$ $V_out$ $V_"out"$ $V_n$ $V_"n"$ $|$'), ['V_"out"', 'V_n', 'V_"n"']);
  bang('bảng thì đọc, khối mã, ghi chú, chuỗi và tổng thì không', ky(`#tbl([c], ${BT}\n$R_L$\t1\n${BT})\n${BT}\n$x_ma$\n${BT}\n// $y_ghi$\n$"a_b" sum_k log_10 mu_n f_i(x)$\n\n$|$`), ['R_L', 'mu_n', 'f_i']);
  const l = s => { const vi = s.indexOf('|'), k = G.trongLenh(s.replace('|', ''), vi); return k && [k.lenh, k.loai, k.tu, k.du ?? null, k.da ?? null]; };
  bang('tên hình', [l('#fig("a|'), l('＃fig("|", [c])'), l('#figs(("a.svg", [x]), ("|'), l('#status("|")[x]')], [['fig', 'chuoi', 6, null, null], ['fig', 'chuoi', 6, null, null], ['figs', 'chuoi', 24, null, null], ['status', 'chuoi', 9, null, null]]);
  bang('tuỳ chọn', [l('#fig("a", [c], |)'), l('#fig("a", [c], w: 60%, fl|)'), l('#fig("a", |)')], [['fig', 'doi', 15, true, []], ['fig', 'doi', 23, true, ['w']], ['fig', 'doi', 10, false, []]]);
  bang('tuỳ chọn của bảng', [l(`#tbl([a, b], ${BT}\nx | y\n${BT}, |)`.replace('x | y', 'x')), l(`#tbl([c], ${BT}\n, |`)], [['tbl', 'doi', 24, true, []], null]);
  bang('không phải chỗ gợi ý', [l('#fig("a", [c, |'), l('#fig("a", [c]) và, |'), l('#fig("a", [c], w: |'), l('chữ, |'), l('#tbl("|')], [null, null, null, null, null]);
  const d = s => { const vi = s.indexOf('|'); return G.dongChen(s.replace('|', ''), vi); };
  bang('dòng trống', [d('a\n|\nb'), d('a\n  hin|'), d('một câu dài. |'), d(`${BT}\n|\n${BT}`), d('#figs(\n|\n)'), d('a\n|b')], [{ tu: 2, loc: '' }, { tu: 4, loc: 'hin' }, null, null, null, null]);
  bang('tìm không cần dấu', [G.khongDau('Bảng, Đề mục'), G.khongDau('結果')], ['bang, de muc', '結果']);
});

// ---------- trong trình duyệt ----------
if (THUAN) { console.log(`hồi quy, phần thuần: ${qua} qua, ${hong} hỏng`); process.exit(hong ? 1 : 0); }
const b = await chromium.launch({ channel: 'chrome' }), URLT = pathToFileURL(path.join(R, 'dist/report-lite.html')).href; trongTrang = true;
const NN = (vi, en) => AN ? en : vi; // chữ giao diện khác nhau giữa 2 bản
// Đĩa giả: hộp thoại lưu ghi vào __dia, hộp thoại mở đọc __mo
const gia = () => {
  const the = n => ({ name: n, getFile: async () => new File([window.__dia[n] ?? ''], n), remove: async () => { delete window.__dia[n]; }, createWritable: async () => { let x; return { write: async v => { x = v; }, close: async () => { window.__dia[n] = x; } }; } });
  window.__dia = {}; window.showSaveFilePicker = async o => the(window.__ten || o.suggestedName); window.showOpenFilePicker = async () => [the(window.__mo)];
  window.showDirectoryPicker = async () => ({ getFileHandle: async (n, o) => { if (!o?.create && !(n in window.__dia)) throw new DOMException('không có', 'NotFoundError'); return the(n); } });
  const G = Worker; window.Worker = class extends G { postMessage(m, t) { if (window.__chamD && m.viec === 'dung') { const c = window.__chamD; window.__chamD = 0; return void setTimeout(() => super.postMessage(m, t), c); } if (window.__hongW && m.viec === 'dung') return void setTimeout(() => this.onmessage({ data: { so: m.so, hong: 'giả' } }), 5); if (window.__cham && m.viec === 'pdf') { const c = window.__cham; window.__cham = 0; return void setTimeout(() => super.postMessage(m, t), c); } super.postMessage(m, t); } };
};
const moTrang = async cx => { const p = await cx.newPage(); await p.goto(URLT); await p.waitForFunction(() => window.__rl?.sanSang || window.__rl?.hong, null, { timeout: 60000 }); await p.evaluate(() => document.querySelectorAll('details.nhom').forEach(d => { d.open = true; })); return p; };
const trang = (ten, f) => nhom(ten, async () => { const cx = await b.newContext({ viewport: { width: 1500, height: 900 }, locale: NN('vi-VN', 'en-US') }); await cx.addInitScript(gia); try { await f(await moTrang(cx), cx); } finally { await cx.close(); } });
const ngu = ms => new Promise(r => setTimeout(r, ms));
const cho = async (p, f) => { const n = await p.evaluate(() => __rl.lan); await f(); await p.waitForFunction(n => __rl.lan > n, n, { timeout: 20000 }); await ngu(20); };
const nap = (p, d) => cho(p, () => p.evaluate(d => { const x = structuredClone(__rl.lay()); Object.assign(x.meta, { lang: 'vi', kieu: 'mot', title: '', mucLuc: false, khung: false, bia: false, lichSu: [], id: '' }, d.meta); return __rl.nap({ ...x, text: 'x', refs: [], images: {}, review: undefined, ...d, meta: x.meta }); }, d));
const loi = p => p.evaluate(() => document.querySelector('#loi').hidden ? '' : document.querySelector('#loi').innerText);
const chu = async p => (await p.evaluate(() => [...document.querySelectorAll('.trang .typst-text')].map(e => (e.querySelector('.tsel') || e).textContent).join(' '))).replace(/[\s\u00a0]+/g, ' ');
const toast = p => p.innerText('#toast');
const thaFile = (p, ten, nd) => p.evaluate(([t, s]) => __rl.themHinh([new File([s], t)]), [ten, nd]);
const filereport = o => JSON.stringify({ format: 'report-lite', version: 1, text: 'BAI B', ...o, meta: { title: 'TUADE B', lang: 'vi', ...o.meta } });
const xuat = async (p, x, ten) => { await p.evaluate(() => { __dia = {}; }); await p.click('#b-pdf'); await p.click(`[data-x=${x}]`); await p.waitForFunction(n => Object.keys(__dia).length >= n, ten ?? 1, { timeout: 30000 }); return Object.fromEntries((await p.evaluate(async () => { const ra = []; for (const n in __dia) { const u = new Uint8Array(await new Blob([__dia[n]]).arrayBuffer()); let s = ''; for (const c of u) s += String.fromCharCode(c); ra.push([n, btoa(s)]); } return ra; })).map(([n, s]) => [n, Buffer.from(s, 'base64')])); };
// Bung mọi luồng nén của PDF: link, dấu trang, metadata nằm trong đó. Chữ in ra là mã nét, nên muốn đọc chữ phải qua ToUnicode (chuPDF)
const bung = d => { const s = d.toString('latin1'); let ra = s; const re = /stream\r?\n/g; for (let m; (m = re.exec(s));) { if (s.slice(m.index - 3, m.index) === 'end') continue; const e = s.indexOf('endstream', m.index); try { ra += '\n' + zlib.inflateSync(d.subarray(m.index + m[0].length, e), { finishFlush: zlib.constants.Z_SYNC_FLUSH }).toString('latin1'); } catch { /* không phải flate */ } } return ra; };
// Mọi chuỗi văn bản của PDF: (…) và <FEFF…>
const chuoiPDF = s => [...s.matchAll(/<([0-9A-Fa-f\s]{8,})>/g)].map(m => Buffer.from(m[1].replace(/\s/g, ''), 'hex')).map(x => x[0] === 0xfe && x[1] === 0xff ? x.subarray(2).swap16().toString('utf16le') : '').join('\n') + s.replace(/\\([()\\])/g, '$1') + [...s.matchAll(/\(\xfe\xff((?:[^()\\]|\\[\s\S])*)\)/g)].map(m => Buffer.from(m[1].replace(/\\([\s\S])/g, '$1'), 'latin1')).map(x => x.length % 2 ? x.subarray(0, -1) : x).map(x => Buffer.from(x).swap16().toString('utf16le')).join('\n');

await trang('mở file hỏng: bài đang mở phải còn nguyên', async (p, cx) => {
  await nap(p, { text: 'BAI A', meta: { title: 'TUADE A' } });
  for (const [t, o] of [['text null', { text: null }], ['refs là object', { refs: { a: 1 } }], ['ref thiếu f', { refs: [{ key: 'a', type: 'bib' }], text: '@a' }]]) {
    await thaFile(p, 'b.report.json', filereport(o)); await ngu(500); bang(t, await p.evaluate(() => [__rl.lay().text, __rl.lay().meta.title, __rl.S.lay()]), ['BAI A', 'TUADE A', 'BAI A']); xet(t + ': có báo', NN(/hỏng/, /damaged/).test(await toast(p)), await toast(p)); }
  await cho(p, () => thaFile(p, 'b.report.json', filereport({ text: '#fig("a.png", [c])', images: { 'a.png': { type: 'png', data: '***' }, 'b.png': { type: 'png' } } }))).catch(() => {});
  bang('ảnh hỏng thì vẫn mở được bài', await p.evaluate(() => [__rl.lay().meta.title, __rl.S.lay()]), ['TUADE B', '#fig("a.png", [c])']); bang('ảnh hỏng không làm hỏng bài', await loi(p), '');
  await p.evaluate(() => __rl.S.chen('z')); await ngu(1500); await p.close(); const q = await moTrang(cx); bang('mở lại tool được', await q.evaluate(() => __rl.hong ?? ''), '');
});
await trang('gõ trong lúc file đang mở', async p => {
  await nap(p, { text: 'VAN BAN CU' }); const fo = i => `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><foreignObject width="300" height="200"><div xmlns="http://www.w3.org/1999/xhtml">so ${i}</div></foreignObject></svg>`;
  const r = await p.evaluate(async hinh => { const d = structuredClone(__rl.lay()); d.text = 'BAI MOI'; d.meta.title = 'MOI'; d.images = Object.fromEntries(hinh.map((h, i) => [`h${i}.svg`, { type: 'svg', data: h }])); const x = __rl.nap(d); await new Promise(r => setTimeout(r, 25)); __rl.S.v.dispatch({ changes: { from: 0, insert: 'x' }, userEvent: 'input' }); await x; return [__rl.lay().text, __rl.S.lay(), __rl.lay().meta.title, __rl.hinhXL.size]; }, Array.from({ length: 8 }, (_, i) => fo(i)));
  bang('chữ và hình cùng một bài', r, ['BAI MOI', 'BAI MOI', 'MOI', 8]);
});
await trang('Ctrl+Z sau khi mở file', async p => {
  await nap(p, { text: 'BAI A' }); await nap(p, { text: 'BAI B' }); await p.evaluate(() => __rl.S.v.focus()); for (let i = 0; i < 3; i++) await p.keyboard.press('Control+z'); bang('vẫn là bài B', await p.evaluate(() => __rl.S.lay()), 'BAI B');
  await p.keyboard.type('q'); await p.keyboard.press('Control+z'); bang('hoàn tác trong bài vẫn chạy', await p.evaluate(() => __rl.S.lay()), 'BAI B'); await p.keyboard.type('@'); bang('ô soạn còn gợi ý và phím sau khi nạp', await p.evaluate(() => !!document.querySelector('.cm-lineNumbers')), true);
});
await trang('ba ngôn ngữ trong một file', async (p0, cx0) => {
  await cx0.close(); const { coViet } = await import('../src/i18n/has-vietnamese.mjs');
  const mo = async locale => { const cx = await b.newContext({ viewport: { width: 1500, height: 900 }, locale }); await cx.addInitScript(gia); return [await moTrang(cx), cx]; };
  const nn = p => p.evaluate(() => [document.documentElement.lang, document.querySelector('#c-nn').value, document.querySelector('#b-moi').innerText.trim(), __rl.lay().meta.lang]);
  for (const [l, k] of [['ja-JP', ['ja', 'ja', '新規', 'ja']], ['en-GB', ['en', 'en', 'New', 'en']], ['vi-VN', ['vi', 'vi', 'Mới', 'vi']], ['de-DE', ['en', 'en', 'New', 'en']]]) { const [p, cx] = await mo(l); bang('mở lần đầu ' + l, await nn(p), k); bang('bài mẫu không lỗi ' + l, await loi(p), ''); await cx.close(); }
  const [p, cx] = await mo('ja-JP'), hoi = []; p.on('dialog', d => { hoi.push(d.type()); d.accept(); });
  const doi = async l => { await p.selectOption('#c-nn', l); await p.waitForFunction(l => document.documentElement.lang === l && window.__rl?.sanSang, l, { timeout: 60000 }); };
  for (let i = 0; i < await p.locator('#tab button').count(); i++) await p.locator('#tab button').nth(i).click();
  const sot = await p.evaluate(coViet => { coViet = eval(coViet); const ra = []; for (const e of document.querySelectorAll('header *, main *, footer *, dialog *')) { if (e.closest('#soan, #xem, option, script, style')) continue; for (const n of e.childNodes) if (n.nodeType === 3 && coViet(n.data)) ra.push(n.data); for (const a of ['title', 'placeholder']) if (coViet(e.getAttribute(a) || '')) ra.push(e.getAttribute(a)); } return ra; }, String(coViet)); bang('bản Nhật không sót chữ Việt', sot, []);
  const ngay = async nut => { await p.click('#tab [data-t=tk]:not(.chon)').catch(() => {}); await p.click(nut); const s = await p.innerText('#h-tk label:has([name=date])'); await p.click('#h-tk .dau-hop [data-dong]'); return s.trim(); }; p.setDefaultTimeout(5000);
  bang('nhãn ngày: trang web là ngày xem, còn lại là ngày', [await ngay('#b-tk-web'), await ngay('#b-tk-nb'), (await p.locator('[data-t=tin] label:has([name=date])').textContent()).trim()], ['参照日', '日付', '日付']); p.setDefaultTimeout(30000);
  await doi('en'); bang('chưa sửa gì thì bài mẫu theo ngôn ngữ mới', await nn(p), ['en', 'en', 'New', 'en']);
  await nap(p, { text: 'CHUA LUU', meta: { title: 'BAI', lang: 'ja' }, images: { 'a.svg': { type: 'svg', data: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>' } } }); await p.evaluate(() => __rl.S.chen('z')); await doi('vi');
  bang('giữ bài chưa lưu, chữ, hình, ngôn ngữ của bài', await p.evaluate(() => [__rl.lay().text.includes('CHUA LUU'), __rl.lay().text.includes('z'), Object.keys(__rl.lay().images), __rl.lay().meta.lang, document.querySelector('#tinh-trang').textContent]), [true, true, ['a.svg'], 'ja', 'Chưa lưu']); bang('không hỏi gì', hoi, []);
  const q = await moTrang(cx); bang('cửa sổ sau nhớ ngôn ngữ đã chọn', (await nn(q))[0], 'vi'); await q.close();
  await p.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('đầy', 'QuotaExceededError'); }; }); await p.selectOption('#c-nn', 'en'); await ngu(800); bang('không giữ được nháp thì không đổi', [await nn(p), await toast(p)], [['vi', 'vi', 'Mới', 'ja'], 'Không giữ được bản nháp trong trình duyệt này. Ctrl+S để lưu ra file']);
  await cx.close();
});
await nhom('đổi ngôn ngữ vẫn nhớ file đang mở', async () => { // handle thật của trình duyệt (OPFS), chỉ có trên http
  const cx = await b.newContext({ viewport: { width: 1500, height: 900 }, locale: NN('vi-VN', 'en-US') }), html = fs.readFileSync(fileURLToPath(URLT)); await cx.route('http://localhost/**', r => r.fulfill({ contentType: 'text/html', body: html }));
  await cx.addInitScript(() => { window.showSaveFilePicker = async () => { window.__hoi = (window.__hoi || 0) + 1; return (await navigator.storage.getDirectory()).getFileHandle('bai.report.json', { create: true }); }; });
  try {
    const p = await cx.newPage(), xong = () => p.waitForFunction(() => window.__rl?.sanSang, null, { timeout: 60000 }), tep = () => p.evaluate(async () => (await (await (await navigator.storage.getDirectory()).getFileHandle('bai.report.json')).getFile()).text()); await p.goto('http://localhost/x'); await xong();
    await nap(p, { text: 'MOT' }); await p.keyboard.press('Control+s'); await p.waitForFunction(() => window.__hoi === 1); await ngu(400);
    await p.selectOption('#c-nn', 'ja'); await p.waitForFunction(() => document.documentElement.lang === 'ja' && window.__rl?.sanSang, null, { timeout: 60000 }); bang('tên file còn', [await p.innerText('#ten-file'), await p.innerText('#tinh-trang')], ['bai.report.json', '保存しました']);
    await p.evaluate(() => __rl.S.chen('HAI')); await p.keyboard.press('Control+s'); await ngu(600); xet('lưu thẳng vào file cũ, không hỏi lại', !await p.evaluate(() => window.__hoi) && (await tep()).includes('HAI'), await p.evaluate(() => window.__hoi));
  } finally { await cx.close(); }
});
await trang('gợi ý khi gõ trong ô soạn', async p => {
  const HINH = { 'so-do.svg': { type: 'svg', data: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>' }, 'do-song.svg': { type: 'svg', data: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>' } };
  const mo = async text => { await nap(p, { text, images: HINH }); await p.evaluate(() => { const v = __rl.S.v; v.focus(); v.dispatch({ selection: { anchor: v.state.doc.length } }); }); };
  const ds = async () => { await ngu(350); return p.locator('.cm-tooltip-autocomplete li .cm-completionLabel').allInnerTexts(); }, lay = () => p.evaluate(() => __rl.S.lay());
  await mo('$V_GS - V_TH$ và $V_"out"$\n\n'); await p.keyboard.type('$V_'); let g = await ds(); bang('ký hiệu đã dùng', g.slice(0, 3).sort(), ['V_GS', 'V_TH', 'V_out']);
  await p.keyboard.type('T'); bang('lọc tiếp', (await ds())[0], 'V_TH'); await p.keyboard.press('Enter'); xet('chèn đúng', (await lay()).endsWith('\n$V_TH'), await lay());
  await p.keyboard.type(' + V_"'); bang('có ngoặc kép', (await ds()).slice(0, 3).includes('V_out'), true); await p.keyboard.type('o'); await ds(); await p.keyboard.press('Enter'); xet('không thừa ngoặc kép', (await lay()).endsWith('V_TH + V_"out"'), await lay());
  await mo('$V_GS$ $V_GSX$\n\n'); await p.keyboard.type('$V_GS'); g = await ds(); xet('gõ đủ rồi thì không gợi ý lại chính nó', !g.includes('V_GS'), g);
  await mo('$V_GS$\n\n'); await p.keyboard.type('$V_GS'); bang('không còn gì thì đóng, Enter xuống dòng', await ds(), []);
  await mo('$alpha_x p_i$\n\n'); await p.keyboard.type('$pi'); bang('gõ pi vẫn ra pi trước', (await ds())[0], 'pi');
  await mo(''); await p.keyboard.type('#fig("'); bang('tên hình', (await ds()).sort(), ['do-song.svg', 'so-do.svg']); await p.keyboard.type('so'); await ds(); await p.keyboard.press('Enter'); bang('điền tên hình', await lay(), '#fig("so-do.svg")');
  await p.keyboard.press('End'); await p.keyboard.press('ArrowLeft'); await p.keyboard.type(', [Chu], '); bang('tuỳ chọn của hình', (await ds()).sort(), ['float', 'h', 'sup', 'w', 'wide'].filter(x => x !== 'sup')); await p.keyboard.type('fl'); await ds(); await p.keyboard.press('Enter'); bang('điền tuỳ chọn', await lay(), '#fig("so-do.svg", [Chu], float: true)');
  await mo(''); await p.keyboard.type('#fig'); await ds(); await p.keyboard.press('Enter'); bang('chọn #fig xong hiện luôn tên hình', (await ds()).sort(), ['do-song.svg', 'so-do.svg']); await p.keyboard.press('Enter'); xet('thay chữ giữ chỗ', /^#fig\("(so-do|do-song)\.svg", \[[^\]]+\]\)$/.test(await lay()), await lay()); await p.keyboard.press('Tab'); await p.keyboard.type('Ten'); xet('Tab sang chú thích', (await lay()).endsWith('.svg", [Ten])'), await lay());
  await mo(''); await p.keyboard.type('#status("NO'); bang('kết luận', (await ds())[0], 'NO-GO');
  await mo('Mot doan.\n\n'); bang('dòng trống không tự hiện', await ds(), []); await p.keyboard.press('Control+Space'); g = await ds(); xet('Ctrl+Space hiện danh sách chèn', g.length >= 12 && g.some(x => NN(/công thức/i, /equation/i).test(x)) && g.some(x => NN(/^bảng/i, /^table/i).test(x)), g);
  await p.keyboard.press('Escape'); await p.keyboard.type(NN('bang', 'tab')); await p.keyboard.press('Control+Space'); g = await ds(); xet('tìm không dấu', NN(/^bảng/i, /^table/i).test(g[0]), g); await p.keyboard.press('Enter'); xet('chèn bảng', (await lay()).startsWith('Mot doan.\n\n#tbl(['), await lay());
  await mo('$V_GS$\n\n$ '); await p.keyboard.press('Control+Space'); bang('Ctrl+Space trong công thức trống', (await ds())[0], 'V_GS');
  if (!await p.isVisible('#giup')) await p.click('[data-t=giup]'); bang('bảng tra công thức', (await p.locator('#bang-toan tr').count()) >= 15, true); const ma = await p.locator('#bang-toan tr td:first-child code').allTextContents(); await nap(p, { text: ma.join('\n\n') }); bang('mọi mẫu trong bảng tra đều dựng được', await loi(p), '');
});
await trang('ô đang có con trỏ không giữ chữ của bài trước', async p => {
  await nap(p, { meta: { title: 'BAI A' } }); if (!await p.isVisible('#f-tin')) await p.click('[data-t=tin]'); const o = p.locator('#o-dc input'); await o.nth(4).fill('SECRET A'); await nap(p, { meta: { title: 'BAI B', dauTrang: null, chanTrang: null } });
  bang('ô đã về bài B', [await o.nth(4).inputValue(), await p.inputValue('[name=title]')], ['', 'BAI B']); await cho(p, () => o.nth(0).fill('dau')); xet('không lọt chữ', !JSON.stringify(await p.evaluate(() => __rl.lay().meta)).includes('SECRET'));
});
await trang('sửa chân trang không đổi đầu trang', async p => {
  await nap(p, { meta: { kieu: 'hai', lang: 'en', title: 'Hello world', id: 'n7' } }); if (!await p.isVisible('#f-tin')) await p.click('[data-t=tin]'); xet('mẫu viết hoa', (await chu(p)).includes('HELLO WORLD'), await chu(p)); await cho(p, () => p.locator('#o-dc input').nth(4).fill('foot')); xet('đầu trang vẫn theo mẫu', (await chu(p)).includes('HELLO WORLD') && (await chu(p)).includes('foot'), await chu(p)); bang('chỉ lưu hàng vừa sửa', await p.evaluate(() => [__rl.lay().meta.dauTrang ?? null, __rl.lay().meta.chanTrang]), [null, ['', 'foot', '']]);
});
await trang('lưu và mở lại', async p => {
  await nap(p, { text: 'NOI DUNG', meta: { title: 'T' }, refs: [{ key: 'w', type: 'web', title: 'W', url: 'https://a.b', author: '', date: '' }] }); await p.evaluate(() => { __ten = 'luu.report.json'; __rl.S.chen('z'); }); await p.keyboard.press('Control+s'); await p.waitForFunction(() => __dia['luu.report.json'], null, { timeout: 5000 }).catch(() => {});
  bang('file bằng đúng bài', TL.docFile(await p.evaluate(() => __dia['luu.report.json'] || 'null')), await p.evaluate(() => __rl.lay())); bang('hiện Đã lưu', await p.innerText('#tinh-trang'), NN('Đã lưu', 'Saved')); const s = await p.evaluate(() => __rl.S.lay()); await nap(p, { text: 'khác' }); await cho(p, () => p.evaluate(() => { __mo = 'luu.report.json'; document.querySelector('#b-mo').click(); })); bang('mở lại đúng', await p.evaluate(() => __rl.S.lay()), s);
});
await trang('bản nháp đọc không được thì cất đi, không ghi đè', async (p, cx) => {
  await p.evaluate(() => new Promise(r => { const q = indexedDB.open('report-lite', 1); q.onsuccess = () => { const t = q.result.transaction('nhap', 'readwrite'), s = t.objectStore('nhap'); s.clear(); s.put({ d: JSON.stringify({ format: 'report-lite', version: 99, text: 'NHAP CU QUY' }), sua: true }, 'cuoi'); t.oncomplete = () => { q.result.close(); r(); }; }; }));
  await cx.newPage(); await p.close(); const q = await moTrang(cx); await ngu(1200); xet('có báo', NN(/nháp/, /draft/).test(await toast(q)), await toast(q)); const con = await q.evaluate(() => new Promise(r => { const k = indexedDB.open('report-lite', 1); k.onsuccess = () => { const g = k.result.transaction('nhap').objectStore('nhap').getAll(); g.onsuccess = () => r(JSON.stringify(g.result)); }; })); xet('bản thô còn', con.includes('NHAP CU QUY'), con.slice(0, 300));
});
await trang('hai tab, hai bản nháp', async (p, cx) => {
  const go = (q, s) => q.evaluate(s => { const v = __rl.S.v; v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: s }, userEvent: 'input' }); }, s);
  await go(p, 'BAI TAB 1'); await ngu(1300); const q = await moTrang(cx); await go(q, 'BAI TAB 2'); await ngu(1300); await p.close(); await q.close(); const r = await moTrang(cx), a = await r.evaluate(() => __rl.S.lay()), r2 = await moTrang(cx), a2 = await r2.evaluate(() => __rl.S.lay()); bang('còn đủ hai bài', [a, a2].sort(), ['BAI TAB 1', 'BAI TAB 2']);
});
await trang('không giữ được bản nháp thì phải báo', async p => {
  await p.evaluate(() => { IDBObjectStore.prototype.put = () => { throw new DOMException('đầy', 'QuotaExceededError'); }; __rl.S.chen('z'); }); await ngu(1400); xet('có báo', NN(/bản nháp/, /draft could not/).test(await toast(p)), await toast(p)); xet('chú thích nói đúng', !NN(/vẫn tự giữ/, /is kept/).test(await p.getAttribute('#tinh-trang', 'title')), await p.getAttribute('#tinh-trang', 'title'));
});
await trang('lỗi giữa chừng không làm tool ngừng dựng', async p => {
  await nap(p, { text: 'a' }); await p.evaluate(() => { __rl.lay().meta.lichSu = null; __rl.S.chen('b'); }); await ngu(1200); await cho(p, () => p.evaluate(() => { __rl.lay().meta.lichSu = []; __rl.S.chen('TIEP'); })); xet('dựng tiếp được', (await chu(p)).includes('TIEP'));
});
await trang('engine hỏng liên tiếp rồi vẫn cứu được', async p => {
  await nap(p, { text: 'a' }); await p.evaluate(() => { __hongW = true; __rl.S.chen('b'); }); await p.waitForFunction(() => /không dựng được|could not build/.test(document.querySelector('#tt').textContent), null, { timeout: 40000 }); await p.evaluate(() => { __hongW = false; }); const d = await xuat(p, 'pdf').catch(() => null); xet('xuất PDF không treo', d && Object.values(d)[0]?.length > 1000); await cho(p, () => p.evaluate(() => __rl.S.chen('SONGLAI'))); xet('dựng lại được', (await chu(p)).includes('SONGLAI'));
});
await trang('thay engine không cắt ngang việc xuất PDF', async p => {
  await nap(p, { text: 'a' }); xet('test chỉnh được ngưỡng', await p.evaluate(() => { if (!__rl.NGHI?.lan) return false; __rl.NGHI.lan = 1; return true; })); await cho(p, () => p.evaluate(() => __rl.S.chen('b'))); await p.evaluate(() => { __cham = 1500; }); const d = await xuat(p, 'pdf').catch(() => null); xet('ra PDF', d && Object.values(d)[0]?.subarray(0, 5).toString() === '%PDF-', await toast(p)); await p.waitForFunction(() => __rl.thay >= 1, null, { timeout: 15000 }); xet('xuất xong vẫn thay engine', true);
});
await trang('gõ liên tục không nghỉ vẫn được thay engine', async p => {
  await nap(p, { text: '= DAU\n\n#fig("a.svg", [HINHA]) <h>\n\n@h\n\n', images: { 'a.svg': { type: 'svg', data: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="9" height="9"/></svg>' } } }); await p.evaluate(() => { Object.assign(__rl.NGHI, { it: 3, ms: 0, gap: 0 }); __rl.S.toi(__rl.S.lay().length); });
  let n = 0; for (const het = Date.now() + 25000; Date.now() < het && !await p.evaluate(() => __rl.thay >= 1); n++) await cho(p, () => p.keyboard.type('g')); xet('đã thay trong lúc gõ', await p.evaluate(() => __rl.thay >= 1), n + ' phím'); await p.evaluate(() => { Object.assign(__rl.NGHI, { it: 9999 }); });
  await cho(p, () => p.keyboard.type('XONG')); const c = await chu(p); xet('engine mới dựng đủ chữ và hình', c.includes('g'.repeat(n) + 'XONG') && c.includes('HINHA') && await loi(p) === '', c.slice(0, 300) + await loi(p)); bang('không báo gì trên thanh trạng thái', await p.innerText('#tt'), '');
});
await trang('bấm link trong bài khổ Letter cuộn tới đúng dòng', async p => { // cách mép trên khung 60 px, như khổ A4
  for (const kieu of ['mot', 'isscc']) {
    await nap(p, { meta: { lang: 'en', kieu }, text: 'See @e.\n\n' + 'Filler line here.\n\n'.repeat(kieu === 'mot' ? 62 : 34) + '$ x = 1 $ <e>\n\n' + 'After.\n\n'.repeat(90) }); await p.evaluate(() => { document.querySelector('#xem').scrollTop = 0; });
    const o = await p.evaluate(() => { const a = [...document.querySelectorAll('#xem a')].find(a => a.dataset.toi || a.querySelector('[data-toi]')), [t, y] = (a.dataset.toi || a.querySelector('[data-toi]').dataset.toi).split(',').map(Number), e = document.querySelectorAll('.trang')[t - 1]; a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); return { t, y, cao: +e.querySelector('svg').getAttribute('viewBox').split(' ')[3] }; }); await ngu(1500);
    const d = await p.evaluate(({ t, y, cao }) => { const r = document.querySelectorAll('.trang')[t - 1].getBoundingClientRect(); return r.top + y / cao * r.height - document.querySelector('#xem').getBoundingClientRect().top; }, o); xet(`${kieu}: ở nửa dưới trang`, o.y / o.cao > .5, JSON.stringify(o)); xet(`${kieu}: lệch dưới 3 px`, Math.abs(d - 60) < 3, d + JSON.stringify(o));
  }
});
await trang('chữ đang chọn trong ô soạn phải thấy tô màu', async p => { // nền của dòng đang đứng từng che mất
  await nap(p, { text: 'dong mot de chon chu\n\ndong hai' }); const o = await p.locator('.cm-line').first().boundingBox(), y = o.y + o.height / 2;
  const mau = async x => { const s = (await p.screenshot({ clip: { x, y: o.y + 1, width: 40, height: o.height - 2 } })).toString('base64'); return p.evaluate(async s => { const b = await createImageBitmap(new Blob([Uint8Array.from(atob(s), c => c.charCodeAt(0))])), g = new OffscreenCanvas(b.width, b.height).getContext('2d'); g.drawImage(b, 0, 0); const d = g.getImageData(0, 0, b.width, b.height).data, m = new Map(); for (let i = 0; i < d.length; i += 4) { const k = d[i] + ',' + d[i + 1] + ',' + d[i + 2]; m.set(k, (m.get(k) || 0) + 1); } return [...m].sort((a, b) => b[1] - a[1])[0][0].split(',').map(Number); }, s); }; // màu chiếm nhiều nhất
  const khac = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  await p.mouse.move(o.x + 10, y); await p.mouse.down(); await p.mouse.move(o.x + 120, y, { steps: 5 }); await p.mouse.up(); await ngu(200); xet('kéo chuột chọn được chữ', await p.evaluate(() => !__rl.S.v.state.selection.main.empty));
  const a = await mau(o.x + 40), c = await mau(o.x + 300); xet('kéo chuột: thấy màu', khac(a, c) > 25, [a, c].join(' / ')); await p.evaluate(() => document.activeElement.blur()); await ngu(200); xet('bấm ra ngoài vẫn thấy đoạn đã chọn', khac(await mau(o.x + 40), await mau(o.x + 300)) > 15);
  await p.mouse.click(o.x + 300, y); await ngu(500); await p.keyboard.press('Shift+Home'); await ngu(200); xet('Shift và phím: thấy màu', khac(await mau(o.x + 40), await mau(o.x + 300)) > 25);
});
await trang('id không trùng, nút Chọn hình mở được hộp chọn file', async p => { // biểu tượng và ô chọn file từng trùng id nên bấm nút không ra gì
  bang('id trùng', await p.evaluate(() => { const c = {}; for (const e of document.querySelectorAll('[id]')) if (!e.closest('#xem')) c[e.id] = (c[e.id] || 0) + 1; return Object.keys(c).filter(k => c[k] > 1); }), []);
  await p.click('[data-t=hinh]'); const [f] = await Promise.all([p.waitForEvent('filechooser', { timeout: 3000 }), p.click('#b-hinh')]);
  await f.setFiles({ name: 'thu.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="red"/></svg>') }); await ngu(400); xet('hình vào bài', await p.evaluate(() => 'thu.svg' in __rl.lay().images));
});
await trang('trang xem: hình vẽ đúng điểm ảnh, chữ vẫn bôi đen được', async p => {
  await nap(p, { text: Array.from({ length: 160 }, (_, i) => `Đoạn văn số ${i} để bài đủ dài.`).join('\n\n') }); await ngu(700);
  const o = () => p.evaluate(() => { const t = document.querySelector('.trang'), c = t.querySelector('canvas'), r = c?.getBoundingClientRect(); return { d: devicePixelRatio, w: c?.width, h: c?.height, rw: r?.width, rh: r?.height, tw: t.getBoundingClientRect().width, net: t.classList.contains('net'), an: getComputedStyle(t.querySelector('use')).visibility, chu: getComputedStyle(t.querySelector('.tsel')).visibility, so: document.querySelectorAll('.trang canvas').length, n: document.querySelectorAll('.trang').length }; });
  const khop = (ten, x) => xet(ten, x.net && x.an === 'hidden' && x.chu === 'visible' && Math.abs(x.rw * x.d - x.w) < .1 && Math.abs(x.rh * x.d - x.h) < .1 && Math.abs(x.rw - x.tw) < .1, JSON.stringify(x));
  const a = await o(); khop('lúc đầu', a); xet('trang ở xa không giữ hình', a.so < a.n, JSON.stringify(a));
  xet('hình có chữ', await p.evaluate(() => { const c = document.querySelector('.trang canvas'); let n = 0; const g = c.getContext('2d').getImageData; try { const d = g.call(c.getContext('2d'), 0, 0, c.width, c.height).data; for (let i = 0; i < d.length; i += 4) if (d[i] < 100) n++; } catch { return false; } return n > 500; }));
  await p.click('#z-cong'); await ngu(600); const b = await o(); khop('phóng to', b); xet('vẽ lại theo cỡ mới', b.w > a.w, `${a.w} ${b.w}`);
});
await trang('cuộn bên này thì bên kia theo', async p => {
  await nap(p, { text: '= Mục đầu tiên\n\n' + Array.from({ length: 150 }, (_, i) => i === 60 ? '#figure(rect(height: 9cm, width: 5cm))' : `Đoạn văn số ${i}x để bài đủ dài. ${'Thêm chữ vào cho dài ra. '.repeat(i % 5)}`).join('\n\n'), meta: { lang: 'vi', mucLuc: true } });
  const so = () => p.evaluate(() => { // số của đoạn nằm giữa mỗi bên
    const gan = (k, ds) => { const r = k.getBoundingClientRect(), f = k.scrollTop / (k.scrollHeight - k.clientHeight), y = r.top + r.height * f; let m = null, d = 1e9; for (const e of ds) { const s = /số (\d+)x/.exec(e.textContent); if (!s) continue; const h = Math.abs(e.getBoundingClientRect().top - y); if (h < d) { d = h; m = +s[1]; } } return m; };
    const a = document.querySelector('.cm-scroller'), b = document.querySelector('#xem'); return { soan: gan(a, a.querySelectorAll('.cm-line')), xem: gan(b, b.querySelectorAll('.tsel')), a: a.scrollTop, b: b.scrollTop, ha: a.scrollHeight - a.clientHeight, hb: b.scrollHeight - b.clientHeight };
  });
  const lan = async (o, y) => { const r = await p.locator(o).boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.wheel(0, y); await ngu(500); return so(); };
  const gan = (ten, x) => xet(ten, x.soan != null && Math.abs(x.soan - x.xem) <= 3, JSON.stringify(x));
  for (const y of [1500, 1500, 900]) gan('kéo trang, bài theo', await lan('#xem', y)); for (const y of [1200, -2000]) gan('kéo bài, trang theo', await lan('.cm-scroller', y));
  let x = await lan('#xem', 1e6); xet('trang tới cuối thì bài tới cuối', x.ha - x.a < 3 && x.hb - x.b < 3, JSON.stringify(x)); x = await lan('.cm-scroller', -1e6); xet('bài về đầu thì trang về đầu', x.a < 3 && x.b < 3, JSON.stringify(x));
  const y = await lan('#xem', 700); await ngu(400); const z = await so(); xet('hai bên không tự trôi', y.a === z.a && y.b === z.b, JSON.stringify([y, z]));
});
await trang('sửa được tài liệu BibTeX', async p => {
  await nap(p, { text: 'A @liu2010 B @khac C', refs: [...TL.docBib('@inproceedings{liu2010, author = {Liu, C. and M{\\"u}ller, K.}, title = {A {SAR} {ADC} at $\\mu$W}, booktitle = "VLSI", year = 2010, doi = {10.1/x}}'), { key: 'khac', type: 'web', title: 'W', url: 'https://a.b/', author: '', date: '' }] }); if (!await p.isVisible('#ds-tk')) await p.click('[data-t=tk]');
  const goc = await p.evaluate(() => __rl.lay().refs[0]), nut = p.locator('#ds-tk .the').first().locator(`button[title="${NN('Sửa', 'Edit')}"]`), refs = () => p.evaluate(() => __rl.lay().refs), bao = () => p.innerText('#h-bib .bao'); await nut.click({ timeout: 3000 });
  await p.click('#bib-xong'); bang('mở rồi đóng không đổi gì', (await refs())[0], goc); await nut.click(); const s = await p.inputValue('#bib-dl'); xet('điền sẵn đủ trường', ['@inproceedings{liu2010', 'VLSI', '10.1/x', 'M{\\"u}ller'].every(x => s.includes(x)), s);
  await p.fill('#bib-dl', s.replace('liu2010', 'khac')); await p.click('#bib-xong'); xet('trùng tên gọi thì báo', (await bao()).includes('khac') && (await refs())[0].key === 'liu2010', await bao()); await p.fill('#bib-dl', s + '\n@book{b, title={T}}'); await p.click('#bib-xong'); xet('hai mục thì báo', (await bao()).length > 5 && (await refs()).length === 2); await p.fill('#bib-dl', '@book{b, title={T}'); await p.click('#bib-xong'); xet('BibTeX sai thì báo và giữ bản cũ', (await bao()).length > 5 && (await refs())[0].f.title === goc.f.title);
  await p.fill('#bib-dl', s.replace('liu2010', 'liu2011').replace('2010,', '2011,').replace('year = {2010}', 'year = {2011}')); await cho(p, () => p.click('#bib-xong')); const r = await refs(); bang('đã sửa tại chỗ', [r.length, r[0].key, r[0].f.year, r[1].key], [2, 'liu2011', '2011', 'khac']); bang('chỗ nhắc trong bài đổi theo', await p.evaluate(() => [__rl.lay().text, __rl.S.lay()]), Array(2).fill('A @liu2011 B @khac C')); bang('không lỗi', await loi(p), '');
  await p.click('#b-tk-bib'); bang('sau đó thêm mới vẫn trống', await p.inputValue('#bib-dl'), ''); await p.fill('#bib-dl', '@book{moi, title={M}}'); await p.click('#bib-xong'); bang('thêm mới không đè mục cũ', (await refs()).map(x => x.key), ['liu2011', 'khac', 'moi']);
});
await trang('mẫu riêng: lưu, tạo report, xuất, xoá, nhập lại', async (p, cx) => {
  const SVG = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="9" height="9"/></svg>', the = q => q.locator('#moi-ds .cua-toi'), bai = q => q.evaluate(() => __rl.lay()), mo = async q => { if (!await q.isVisible('#h-moi')) await q.click('#b-moi'); await q.waitForSelector('#h-moi[open]'); };
  const luuMau = async (ten, chu) => { await mo(p); await p.click('#mau-luu'); await p.fill('#mau-ten', ten); await p.fill('#mau-chu', chu); await p.click('#mau-xong'); await ngu(250); };
  await nap(p, { text: '= MUCMAU\n\n#fig("a.svg", [HINHMAU])', images: { 'a.svg': { type: 'svg', data: SVG } }, meta: { title: 'BAIGOC', id: 'TR-9', date: '1999-01-01', author: 'AN', lang: 'en', fThan: 'arial', mucLuc: true, lichSu: [['1.0', '1998', 'a', 'x'], ['2.0', '1999', 'b', 'y']] } }); const goc = await bai(p);
  await mo(p); await p.click('#mau-luu'); bang('tên điền sẵn', await p.inputValue('#mau-ten'), 'BAIGOC'); await p.fill('#mau-ten', ' '); await p.click('#mau-xong'); xet('thiếu tên thì báo', (await p.innerText('#h-mau .bao')).length > 3); await p.click('#h-mau .hang [data-dong]');
  await luuMau('Mau <b>1</b>', 'GHICHU'); bang('có trong hộp Mới', [await the(p).count(), await the(p).locator('b').innerText(), await the(p).locator('.lon span').innerText()], [1, 'Mau <b>1</b>', 'GHICHU']); bang('report đang mở không đổi', await bai(p), goc);
  await p.click('#h-moi .dau-hop [data-dong]'); const q = await moTrang(cx); await mo(q); bang('cửa sổ khác cũng thấy', await the(q).count(), 1); await cho(q, async () => { await the(q).locator('.lon').click(); await ngu(150); if (await q.isVisible('#h-hoi')) await q.click('#hoi-co'); });
  const d = await bai(q); bang('giữ chữ, hình, thiết lập', [d.text, Object.keys(d.images), d.meta.title, d.meta.fThan, d.meta.author], [goc.text, ['a.svg'], 'BAIGOC', 'arial', 'AN']); bang('làm lại ngày, số, lịch sử', [d.meta.id, d.meta.lichSu.length, d.meta.lichSu[0][0], d.meta.lichSu[0][3], d.meta.date === d.meta.lichSu[0][1], /^20[2-9]\d-/.test(d.meta.date)], ['', 1, '1.0', 'AN', true, true]); xet('không còn dấu mẫu trong report', !('template' in d)); xet('dựng được', (await chu(q)).includes('MUCMAU') && await loi(q) === ''); await q.close();
  await nap(p, { text: 'BAN HAI' }); await luuMau('Mau <b>1</b>', ''); xet('trùng tên thì hỏi', await p.isVisible('#h-hoi')); await p.click('#hoi-ko'); await ngu(150); xet('không thay thì hộp lưu còn mở', await p.isVisible('#h-mau')); await p.click('#mau-xong'); await ngu(150); await p.click('#hoi-co'); await ngu(250); bang('thay xong vẫn một mẫu', await the(p).count(), 1);
  await the(p).locator('.tron:not(.xoa)').click(); await p.waitForFunction(() => Object.keys(__dia).length); const [ten, nd] = await p.evaluate(async () => { const n = Object.keys(__dia)[0]; return [n, await new Blob([__dia[n]]).text()]; }); xet('file mẫu', /^[^<>\s]+\.template\.json$/.test(ten) && JSON.parse(nd).text === 'BAN HAI', ten);
  await the(p).locator('.xoa').click(); await p.click('#hoi-co'); await ngu(250); bang('đã xoá', await the(p).count(), 0); await p.click('#h-moi .dau-hop [data-dong]'); await nap(p, { text: 'DANG VIET' }); await thaFile(p, ten, nd); await ngu(300); bang('nhập mẫu không đụng tới bài đang mở', await p.evaluate(() => __rl.S.lay()), 'DANG VIET'); xet('có báo', (await toast(p)).includes('Mau'), await toast(p)); await mo(p); bang('mẫu đã về', [await the(p).count(), await the(p).locator('b').innerText()], [1, 'Mau <b>1</b>']);
  await p.evaluate(() => new Promise(r => { const k = indexedDB.open('report-lite-templates', 1); k.onsuccess = () => { const t = k.result.transaction('templates', 'readwrite'); t.objectStore('templates').put({ name: 'Hong', note: '', report: '{' }); t.oncomplete = () => { k.result.close(); r(); }; }; })); await p.click('#h-moi .dau-hop [data-dong]'); await mo(p); bang('mẫu hỏng không làm mất các mẫu khác', await the(p).count(), 2); await the(p).first().locator('.lon').click(); xet('bấm mẫu hỏng thì báo', await p.isVisible('#h-moi') && await p.evaluate(() => __rl.S.lay()) === 'DANG VIET');
});
const LINK = { refs: [{ key: 'w', type: 'web', title: 'TrangW', url: 'https://acme.sharepoint.com/BIMAT1', author: '', date: '' }, { key: 'n', type: 'noibo', title: 'NB', no: 'R1', url: 'file://srv1/BIMAT2', author: '', date: '' }, { key: 'wf', type: 'web', title: 'TrangF', url: 'file://srv1/BIMAT6', author: '', date: '' }, { key: 'o', type: 'web', title: 'TrangO', url: 'https://vidu.com/THUONG1', author: '', date: '' }],
  text: 'a @w @n @wf @o\n\n#link("https://acme.sharepoint.com/BIMAT3")[c3]\n\n#link("https://acme.SharePoint.com/BIMAT4")[c4]\n\n#link("file://srv1/share/BIMAT5")[c5]\n\n#link("https://vidu.com/THUONG")[c6]\n\n#link("https://acme.sharepoint.com/BIMAT7")\n\nhttps://acme.sharepoint.com/BIMAT8 het' };
for (const [kieu, lang] of [['mot', 'vi'], ['mot', 'ja'], ['hai', 'en'], ['isscc', 'en']]) await trang(`PDF gửi ngoài ${kieu} ${lang}`, async p => {
  await nap(p, { ...LINK, meta: { kieu, lang, title: 'T' } }); bang('không lỗi', await loi(p), ''); const s = chuoiPDF(bung(Object.values(await xuat(p, 'pdf'))[0])), n = chuoiPDF(bung(Object.values(await xuat(p, 'ngoai'))[0]));
  xet('bản đầy đủ có link (phép thử còn tác dụng)', s.includes('BIMAT5') && s.includes('THUONG'), ''); bang('link nội bộ còn trong bản ngoài', [...new Set(n.match(/BIMAT\d|srv1/g) || [])], []); xet('link thường vẫn còn', n.includes('vidu.com/THUONG'));
  const t = await p.evaluate(async () => { const k = await __rl.goi({ viec: 'thu', duong: '/thu-ngoai.typ', main: __rl.sinh({ ngoai: true }).main }), d = new DOMParser().parseFromString(k.svg, 'text/html'); return [...d.querySelectorAll('.tsel')].map(e => e.textContent).join('').replace(/\s/g, ''); });
  xet('URL nội bộ không in thành chữ', !/BIMAT|srv1/.test(t), t.slice(-500)); xet('tên tài liệu vẫn in', t.includes('TrangW'), t.slice(-400));
});
await trang('2 PDF ISSCC ẩn danh', async p => {
  const jpg = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 40; c.height = 20; const g = c.getContext('2d'); g.fillStyle = 'red'; g.fillRect(0, 0, 20, 20); return c.toDataURL('image/jpeg').split(',')[1]; }), goc = Buffer.from(jpg, 'base64');
  const tiff = Buffer.concat([Buffer.from('MM\0*\0\0\0\x08\0\x02', 'latin1'), Buffer.from([1, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0]), Buffer.from([1, 0x3b, 0, 2, 0, 0, 0, 12, 0, 0, 0, 38]), Buffer.alloc(4), Buffer.from('TACGIAEXIF\0\0')]), than = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff]), app = Buffer.concat([Buffer.from([0xff, 0xe1, than.length + 2 >> 8, than.length + 2 & 255]), than]), xmp = Buffer.from('http://ns.adobe.com/xap/1.0/\0<x>CONGTYXMP</x>', 'latin1');
  const anh = Buffer.concat([goc.subarray(0, 2), app, Buffer.from([0xff, 0xe1, 0, xmp.length + 2]), xmp, goc.subarray(2)]).toString('base64');
  await nap(p, { meta: { kieu: 'isscc', lang: 'en', title: 'T', author: 'TENTACGIA' }, images: { 'a.jpg': { type: 'jpeg', data: anh } }, refs: LINK.refs, text: '= MUCRIENG AuthorCo\n\n== MUCRIENG nhan <khongdung>\n\n== Method <dung>\n\nIn @dung. See @n and @f. #link("https://nhom.example/LINKNHOM")[our page]\n\n#fig("a.jpg", [Cap]) <f>' }); bang('không lỗi', await loi(p), '');
  const d = await xuat(p, 'isscc', 2); bang('2 file', Object.keys(d).sort(), ['figures.pdf', 'manuscript.pdf']); for (const n in d) bang('lộ trong ' + n, [...new Set(chuoiPDF(bung(d[n])).match(/TACGIAEXIF|CONGTYXMP|MUCRIENG|TENTACGIA|BIMAT\d|LINKNHOM/g) || [])], []);
  bang('ảnh xoay giữ đúng chiều', await p.evaluate(async () => { const i = new Image(); i.src = URL.createObjectURL(new Blob([__rl.hinhXL.get('a.jpg').dat], { type: 'image/jpeg' })); await i.decode(); return [i.naturalWidth, i.naturalHeight]; }), [20, 40]);
  await nap(p, { meta: { kieu: 'isscc', lang: 'en' }, images: { 'a.svg': { type: 'svg', data: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="9" height="9"/></svg>' } }, text: 'See @f.\n\n#zu("a.svg", [Cap]) <f>' }); bang('tên lệnh cũ vẫn ra trang hình', Object.keys(await xuat(p, 'isscc', 2).catch(() => ({ thieu: 1 }))).sort(), ['figures.pdf', 'manuscript.pdf']);
});
await trang('xuống dòng trong ô của bảng', async p => { // <br> từng bị nuốt, hai dòng dính vào nhau
  const o = (...ds) => p.evaluate(ds => ds.map(s => { const e = [...document.querySelectorAll('.trang .typst-text')].find(e => (e.querySelector('.tsel') || e).textContent.trim() === s); if (!e) return null; const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; }), ds);
  const duoi = (ten, [a, b]) => xet(ten, a && b && Math.abs(a[0] - b[0]) < 3 && b[1] > a[1] + 5, JSON.stringify([a, b]));
  await nap(p, { text: `#tbl([T], ${BT}\nCOTA | DAUMOT<br>DAUHAI | MA\nx | OMOT <BR /> OHAI | \`a<br>b\`\ny | GACHMOT \\ GACHHAI | z\n${BT})` }); bang('không lỗi', await loi(p), '');
  duoi('tiêu đề', await o('DAUMOT', 'DAUHAI')); duoi('ô thường', await o('OMOT', 'OHAI')); duoi('gạch chéo', await o('GACHMOT', 'GACHHAI')); xet('trong `mã` thì giữ', (await chu(p)).replace(/\s/g, '').includes('a<br>b'), await chu(p));
  const ai = AI.docTraLoi('| A | B |\n|---|---|\n| AIMOT<br>AIHAI | c<br> |\n\nCAUMOT<br/>CAUHAI'); xet('AI: hết <br>', !/<br/i.test(ai), ai); await nap(p, { text: ai }); bang('AI: không lỗi', await loi(p), ''); duoi('AI: trong bảng', await o('AIMOT', 'AIHAI')); xet('AI: ngoài bảng', (await o('CAUMOT', 'CAUHAI')).every(Boolean));
  await nap(p, { text: '' }); await p.click('[data-l=bang]'); await p.fill('#bg-dl', 'k\tv\nh\t"EXMOT\nEX ""HAI"""\nBA\tBON'); bang('hộp bảng: số hàng', await p.locator('#bg-xem tr').count(), 3); await cho(p, () => p.click('#bg-xong')); bang('Excel: không lỗi', await loi(p), ''); xet('Excel: mã đúng', (await p.evaluate(() => __rl.S.lay())).includes('h | EXMOT \\ EX "HAI"\nBA | BON'), await p.evaluate(() => __rl.S.lay()));
});
await nhom('hộp mở, lưu, xuất nhớ thư mục', async () => { // file thật của trình duyệt (OPFS), như nhóm lưu kèm
  const cx = await b.newContext({ viewport: { width: 1500, height: 900 }, locale: NN('vi-VN', 'en-US') }), html = fs.readFileSync(fileURLToPath(URLT)); await cx.route('http://localhost/**', r => r.fulfill({ contentType: 'text/html', body: html }));
  await cx.addInitScript(() => { window.__hop = []; const tep = async (o, ten) => { __hop.push([o.id, o.startIn?.name ?? null]); if (window.__hong && o.startIn) { throw new TypeError('chỗ cũ mất'); } if (window.__huy) throw new DOMException('huỷ', 'AbortError'); return (await navigator.storage.getDirectory()).getFileHandle(ten || window.__ten, { create: true }); };
    window.showSaveFilePicker = o => tep(o); window.showOpenFilePicker = async o => [await tep(o)]; });
  const mo = async () => { const p = await cx.newPage(); p.on('dialog', d => d.accept()); await p.goto('http://localhost/x'); await p.waitForFunction(() => window.__rl?.sanSang, null, { timeout: 60000 }); return p; };
  const lam = async (p, ten, f) => { await p.evaluate(t => { __ten = t; __hop.length = 0; }, ten); await f(); await ngu(700); return p.evaluate(() => __hop); };
  const luuKhac = p => () => p.click('#b-luu-khac'), moF = p => () => p.click('#b-mo'), pdf = p => async () => { await p.click('#b-pdf'); await p.click('[data-x=pdf]'); };
  try {
    let p = await mo(); await nap(p, { text: 'x' }); bang('lần đầu chưa có gì', await lam(p, 'a.json', luuKhac(p)), [['report', null]]); bang('mở thì bắt đầu ở chỗ vừa lưu', await lam(p, 'a.json', moF(p)), [['report', 'a.json']]);
    bang('xuất lần đầu ở cạnh report', await lam(p, 'x.pdf', pdf(p)), [['xuat', 'a.json']]); await p.waitForTimeout(1500); bang('xuất lần sau ở chỗ xuất trước', await lam(p, 'x.pdf', pdf(p)), [['xuat', 'x.pdf']]); bang('không lẫn với chỗ của report', await lam(p, 'b.json', luuKhac(p)), [['report', 'a.json']]);
    await p.evaluate(() => { __huy = 1; }); await lam(p, 'c.json', luuKhac(p)); await p.close(); p = await mo(); bang('đóng rồi mở lại vẫn nhớ, bấm huỷ thì không đổi', await lam(p, 'd.json', luuKhac(p)), [['report', 'b.json']]);
    await p.evaluate(() => { __hong = 1; }); bang('chỗ cũ mất thì mở hộp như thường', await lam(p, 'e.json', luuKhac(p)), [['report', 'd.json'], ['report', null]]);
  } finally { await cx.close(); }
});
await trang('đậm, nghiêng bằng phím và nút', async p => {
  const lam = async (s, a, b, phim) => { await nap(p, { text: s }); await p.evaluate(([a, b]) => __rl.S.toi(a, b), [a, b]); await phim(); return p.evaluate(() => __rl.S.lay()); }, I = () => p.keyboard.press('Control+i'), B = () => p.keyboard.press('Control+b');
  bang('Ctrl+I', await lam('một hai ba', 4, 7, I), 'một _hai_ ba'); bang('nút', await lam('một hai ba', 4, 7, () => p.click('[data-l=nghieng]')), 'một _hai_ ba'); bang('Ctrl+B', await lam('một hai ba', 4, 7, B), 'một *hai* ba');
  bang('giữa một từ', await lam('fractional', 0, 4, I), '#emph[frac]tional'); bang('đậm giữa một từ', await lam('fractional', 0, 4, B), '#strong[frac]tional'); bang('giữa chữ Nhật', await lam('結果は良好', 0, 2, B), '*結果*は良好');
});
await trang('dán bảng Excel giữ đúng chữ', async p => {
  await nap(p, { text: '' }); const o = ['~5', 'N//A', '+ 5', '= 3', '- a', '(0, 1]', '-3', '1. x', 'a/*b', 'c[d', '--', 'x~y', 'https://a.b/c']; await p.click('[data-l=bang]'); await p.fill('#bg-dl', 'k\tv\n' + o.map((x, i) => `h${i}\t${x}`).join('\n') + '\n--\t--'); await cho(p, () => p.click('#bg-xong')); bang('không lỗi', await loi(p), '');
  const t = await chu(p); let vi = 0; for (const [i, x] of o.entries()) { const dau = t.indexOf(`h${i} `, vi); const than = t.slice(dau + `h${i} `.length, t.indexOf(i + 1 < o.length ? `h${i + 1} ` : '\0', dau) < 0 ? undefined : t.indexOf(`h${i + 1} `, dau)).trim(); vi = dau; const g = s => s.replace(/\s/g, '').replace(/−/g, '-').replace(/[–—]/g, '--'); xet('ô ' + x, dau >= 0 && g(than).startsWith(g(x)) && (i === o.length - 1 || g(than) === g(x)), than); }
});
await trang('nút sửa lỗi sửa đúng chỗ', async p => {
  for (const [s, c] of [['𠮷𠮷𠮷 $zeb$ x', '𠮷𠮷𠮷 $"zeb"$ x'], ['😀 abc $zeb$ x', '😀 abc $"zeb"$ x']]) { await nap(p, { text: s }); await cho(p, () => p.click('#loi button')); bang(s, await p.evaluate(() => __rl.S.lay()), c); }
  await nap(p, { text: 'Mot hai ba\n$zeb$ cuoi' }); await p.click('#c-tu'); await p.evaluate(() => { const v = __rl.S.v; v.dispatch({ changes: { from: 0, insert: 'THEM ' }, userEvent: 'input' }); }); await p.click('#loi button'); bang('gõ thêm rồi mới bấm', await p.evaluate(() => __rl.S.lay()), 'THEM Mot hai ba\n$"zeb"$ cuoi');
});
await trang('Ctrl+M không nhận nhầm $ trong chú thích', async p => {
  const s = '// giá $5 mỗi cái\nĐoạn văn thường ở đây $x$ hết. `$HOME` nữa'; await nap(p, { text: s }); for (const t of ['thường', 'HOME']) { await p.evaluate(i => __rl.S.toi(i), s.indexOf(t) + 1); await p.keyboard.press('Control+m'); bang('mở công thức mới ở ' + t, await p.inputValue('#ct-typst'), ''); await p.click('#ct-huy'); }
  await p.evaluate(i => __rl.S.toi(i), s.indexOf('$x$') + 1); await p.keyboard.press('Control+m'); bang('trong công thức thì mở nó', await p.inputValue('#ct-typst'), 'x'); await p.click('#ct-huy');
  const c = `#tbl([a], ${BT}\nk | $V_x$\n${BT})`; await nap(p, { text: c }); await p.evaluate(i => __rl.S.toi(i), c.indexOf('V_x')); await p.keyboard.press('Control+m'); bang('trong bảng', await p.inputValue('#ct-typst'), 'V_x'); await p.click('#ct-huy');
});
await trang('trùng khoá', async p => {
  await nap(p, { text: '@a1', refs: [{ key: 'a1', type: 'noibo', title: 'NOIBO', no: '', url: '', author: '', date: '' }] }); await p.click('[data-t=tk]'); if (!await p.isVisible('#b-tk-bib')) await p.click('[data-t=tk]'); await p.click('#b-tk-bib'); await p.fill('#bib-dl', '@article{a1, title={PAPER}, year=2020}'); await p.click('#bib-xong'); bang('tài liệu nội bộ còn', await p.evaluate(() => __rl.lay().refs.filter(r => r.type === 'noibo').map(r => r.title)), ['NOIBO']); xet('có báo trong hộp', (await p.innerText('#h-bib .bao')).includes('a1')); await p.keyboard.press('Escape');
  await nap(p, { text: '$ x $ <e>\n\n' }); await p.evaluate(() => __rl.S.toi(__rl.S.lay().length)); await p.keyboard.press('Control+m'); await p.fill('#ct-typst', 'y'); await p.fill('#ct-nhan', 'e'); await p.click('#ct-xong'); xet('nhãn công thức trùng thì không chèn', (await p.evaluate(() => __rl.S.lay())).split('<e>').length === 2 && await p.isVisible('#h-ct'));
});
await trang('ảnh sai đuôi, thẻ hình cập nhật', async p => {
  await nap(p, { text: 'x' }); for (const [k, t] of [['image/png', 'a.jpg'], ['image/webp', 'b.jpg'], ['image/jpeg', 'c.png']]) await cho(p, () => p.evaluate(async ([k, t]) => { const c = document.createElement('canvas'); c.width = c.height = 20; const bl = await new Promise(r => c.toBlob(r, k)); await __rl.themHinh([new File([bl], t)]); }, [k, t])); bang('không lỗi', await loi(p), '');
  await nap(p, { text: 'x', images: { 'a.svg': { type: 'svg', data: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="9" height="9"/></svg>' } } }); await p.click('[data-t=hinh]'); if (!await p.isVisible('#ds-hinh')) await p.click('[data-t=hinh]'); xet('chưa dùng', (await p.innerText('#ds-hinh')).includes(NN('Chưa dùng', 'Not used'))); await cho(p, () => p.locator('#ds-hinh button', { hasText: NN('Chèn', 'Insert') }).click()); await ngu(500); xet('chèn xong thì hết ghi chưa dùng', !(await p.innerText('#ds-hinh')).includes(NN('Chưa dùng', 'Not used')));
});
await trang('thư mục Typst', async p => {
  await nap(p, { text: '#fig("a.svg", [c])', images: { 'a.svg': { type: 'svg', data: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><rect width="9" height="9"/></svg>' } } }); const z = Object.values(await xuat(p, 'typ'))[0], ten = []; let i = z.readUInt32LE(z.length - 6); const n = z.readUInt16LE(z.length - 12); for (let k = 0; k < n; k++) { const l = z.readUInt16LE(i + 28); ten.push(z.toString('utf8', i + 46, i + 46 + l)); i += 46 + l; } for (const t of ['main.typ', 'refs.bib', 'template.typ', 'images/a.svg', 'enja/lib.typ']) xet('có ' + t, ten.includes(t), ten);
});

await trang('giấy phép đi kèm file', async p => {
  await nap(p, { text: 'x' }); if (!await p.isVisible('#b-gp')) await p.click('[data-t=giup]'); await p.click('#b-gp'); await p.waitForFunction(() => document.querySelector('#gp-chu').textContent.length > 1000, null, { timeout: 5000 }); const s = await p.innerText('#gp-chu');
  for (const t of ['Typst 0.14.2', 'Apache License', 'colors.css', 'mathlive', '@codemirror/view', '@lezer/common', 'enja', 'citegeist', 'Arimo', 'Tinos', 'BIZ UDGothic', 'BIZ UDMincho', 'TeX Gyre Heros Cn', 'TeX Gyre Termes Math', 'DejaVu', 'Bitstream', 'KaTeX_Main', 'Rust crates compiled into typst.ts', '- wasm-bindgen 0', '- rustybuzz 0', '- unicode-ident 1', 'UNICODE LICENSE V3', 'SIL OPEN FONT LICENSE', 'GUST']) xet('có ' + t, s.includes(t), s.slice(0, 1500)); const rust = doc('src/licenses/rust.txt').replace(/\r\n/g, '\n').trim(), het = await p.evaluate(() => document.querySelector('#gp-chu').textContent); xet('có đủ phần Rust', het.includes(rust)); const ofl = het.replace(rust, () => '').split('SIL OPEN FONT LICENSE Version').length - 1; xet('OFL của các font chỉ in một lần', ofl === 1, ofl); await p.keyboard.press('Escape');
  const z = Object.values(await xuat(p, 'typ'))[0]; xet('thư mục Typst có giấy phép', z.includes('THIRD-PARTY-LICENSES.txt'));
});
await trang('rời trang ngay: ghi không chờ mở lại kho', async (p, cx) => {
  await nap(p, { text: 'x' }); await ngu(300); await p.evaluate(() => { indexedDB.open = () => ({}); }); await cx.newPage(); await p.evaluate(async () => { await __rl.themHinh([new File(['<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><rect width="9" height="9"/></svg>'], 'moi.svg')]); __rl.S.chen('VUAGO'); });
  p.once('dialog', d => d.accept().catch(() => {})); await p.close({ runBeforeUnload: true }); await ngu(700); const q = await moTrang(cx); xet('còn chữ và hình vừa thêm', await q.evaluate(() => __rl.S.lay().includes('VUAGO') && !!__rl.lay().images['moi.svg']), await q.evaluate(() => __rl.S.lay()));
});

await trang('ô chọn có sẵn: chọn rồi vẫn chọn lại được mục khác', async p => {
  await nap(p, { text: 'x' }); if (!await p.isVisible('#f-tin')) await p.click('[data-t=tin]'); await p.locator('#f-tin details').evaluateAll(ds => ds.forEach(d => { d.open = true; }));
  bang('nút tab đang chọn vẫn xếp dọc như nút khác', ...await p.evaluate(() => ['tin', 'hinh'].map(t => { const c = getComputedStyle(document.querySelector(`#tab [data-t=${t}]`)); return [c.display, c.flexDirection, c.position]; })));
  for (const [ten, a, c] of [['dauCheo', '執筆中', 'COPY'], ['mat', '秘', 'Confidential']]) { const o = p.locator(`[name=${ten}]`), nut = p.locator(`.o-chon:has([name=${ten}]) button`); await nut.click({ timeout: 3000 }); const n = await p.locator('.ds-chon:popover-open button').count();
    await p.locator('.ds-chon:popover-open button', { hasText: new RegExp(`^${a}$`) }).click(); bang(ten + ': chọn lần 1', await p.evaluate(t => __rl.lay().meta[t], ten), a);
    await nut.click(); bang(ten + ': lần 2 vẫn đủ mục', await p.locator('.ds-chon:popover-open button').count(), n); xet(ten + ': có hơn 1 mục', n > 1, n); await p.locator('.ds-chon:popover-open button', { hasText: new RegExp(`^${c}$`) }).click(); bang(ten + ': chọn lần 2', [await o.inputValue(), await p.evaluate(t => __rl.lay().meta[t], ten)], [c, c]);
    await o.fill('tự gõ'); bang(ten + ': vẫn tự gõ được', await p.evaluate(t => __rl.lay().meta[t], ten), 'tự gõ'); await o.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter'); xet(ten + ': chọn bằng phím', await o.inputValue() !== 'tự gõ', await o.inputValue()); await nut.click(); await p.keyboard.press('Escape'); bang(ten + ': Esc đóng', await p.locator('.ds-chon:popover-open').count(), 0); }
});
await trang('bàn phím ảo trong hộp công thức bấm được', async p => {
  await nap(p, { text: 'x' }); await p.keyboard.press('Control+m'); await p.waitForTimeout(300); const mo = async () => { const [x, y] = await p.evaluate(() => { const r = document.querySelector('math-field').shadowRoot.querySelector('[part=virtual-keyboard-toggle]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await p.mouse.click(x, y); await ngu(600); };
  const phim = l => p.locator('.MLK__layer.is-visible ' + l).first(), bam = async l => { await phim(l).click({ timeout: 2000 }).catch(() => {}); await ngu(80); };
  await mo(); await bam('.MLK__keycap:text-is("7")'); await bam('.MLK__keycap:text-is("8")'); bang('phím số vào công thức', await p.inputValue('#ct-latex'), '78'); await bam('[data-command*=deleteBackward]'); bang('phím xoá', await p.inputValue('#ct-latex'), '7');
  xet('phím xoá có biểu tượng', await phim('[data-command*=deleteBackward] svg').evaluate(e => { const r = e.getBoundingClientRect(), g = e.getBBox(); return r.width > 5 && g.width > 5 && getComputedStyle(e).fill !== 'none'; }).catch(() => false)); await p.locator('.MLK__layer.is-visible .MLK__toolbar [data-tooltip="Greek Letters"]').click({ timeout: 2000 }).catch(() => {}); await ngu(150); await bam('[data-tooltip="alpha"], .MLK__layer.is-visible .MLK__keycap:has-text("alpha")'); bang('phím chữ Hy Lạp', (await p.inputValue('#ct-typst')).replace(/\s/g, ''), '7alpha');
  xet('bàn phím không che hộp', await p.evaluate(() => { const h = document.querySelector('#h-ct').getBoundingClientRect(), k = document.querySelector('.MLK__plate')?.getBoundingClientRect(); return !!k && h.bottom <= k.top + 1 && h.top >= 0 && k.bottom <= innerHeight + 1; })); await p.click('#ct-xong'); xet('chèn xong thì bàn phím đóng', await p.waitForFunction(() => !document.querySelector('.MLK__plate'), null, { timeout: 3000 }).then(() => true, () => false)); xet('đã chèn', (await p.evaluate(() => __rl.S.lay())).includes('alpha')); await p.keyboard.press('Control+m'); await ngu(300); await mo(); xet('mở lại lần 2 vẫn bấm được', await p.locator('.MLK__plate').count() === 1);
});
await trang('chỉ soạn, chỉ xem thì dùng hết bề rộng', async p => {
  const ho = (s, k) => p.evaluate(([s, k]) => { const r = document.querySelector(s).getBoundingClientRect(), o = document.querySelector(k).getBoundingClientRect(); return [Math.round(r.left - o.left), Math.round(o.right - r.right)]; }, [s, k]);
  await p.setViewportSize({ width: 1920, height: 900 }); await nap(p, { text: Array.from({ length: 120 }, (_, i) => `Đoạn văn số ${i} để bài đủ dài.`).join('\n\n') }); const che = async c => { await p.click(`#che [data-c=${c}]`); await ngu(300); };
  { const r = await p.locator('#vach').boundingBox(); await p.mouse.move(r.x + 4, 400); await p.mouse.down(); await p.mouse.move(r.x - 150, 400, { steps: 4 }); await p.mouse.up(); } // đã kéo vạch chia: tỉ lệ được nhớ, từng làm ô còn lại không giãn hết
  const het = async (ten, k) => xet(ten, await p.evaluate(k => Math.abs(document.querySelector(k).getBoundingClientRect().right - innerWidth) < 2, k)); await che('soan'); await het('ô soạn tới mép cửa sổ', '#trai'); await che('xem'); await het('trang xem tới mép cửa sổ', '#phai'); await che('hai');
  const vt = () => p.evaluate(() => { const k = document.querySelector('#xem'); return k.scrollTop / k.scrollHeight; }); await p.evaluate(() => { const k = document.querySelector('#xem'); k.scrollTop = k.scrollHeight * .5; }); await ngu(100); const a = await vt();
  const vua = async ten => { const [t, f] = await ho('.trang', '#xem'); xet(ten, t >= 18 && t <= 22 && f >= 18 && f <= 40, JSON.stringify([t, f])); };
  await che('xem'); await vua('trang giãn hết'); xet('vẫn ở đoạn đang xem', Math.abs(await vt() - a) < .02, `${a} ${await vt()}`); await p.click('[data-t=giup]'); await ngu(300); await vua('mở bảng thì trang co theo');
  for (let i = 0; i < 4; i++) await p.click('#z-tru'); await ngu(300); const [t, f] = await ho('.trang', '#xem'); xet('thu nhỏ thì ở giữa', t > 100 && Math.abs(t - f) < 20, JSON.stringify([t, f])); await p.click('#z-vua');
  await ngu(200); const z = await p.innerText('#z-so'); await che('soan'); bang('trang ẩn thì số phóng to không đổi', await p.innerText('#z-so'), z);
  for (const mo of ['mở', 'đóng']) { const [l, r] = await ho('.cm-content', '#trai'); xet(`ô soạn hết bề rộng, bảng ${mo}`, l < 90 && r < 25, JSON.stringify([l, r])); if (mo === 'mở') { await p.click('[data-t=giup]'); await ngu(150); } }
  await che('hai'); xet('hai ô: trang không quá cỡ thật', await p.evaluate(() => document.querySelector('.trang').getBoundingClientRect().width) <= 795);
});
await trang('bảng bên trái kéo rộng hẹp được', async p => {
  const rong = () => p.evaluate(() => Math.round(document.querySelector('#bang').getBoundingClientRect().width)), keo = async d => { const r = await p.evaluate(() => { const r = document.querySelector('#bang').getBoundingClientRect(); return [r.right, r.top + 300]; }); await p.mouse.move(r[0], r[1]); await p.mouse.down(); await p.mouse.move(r[0] + d / 2, r[1]); await p.mouse.move(r[0] + d, r[1]); await p.mouse.up(); await ngu(100); };
  bang('bảng đóng thì không có vạch', await p.locator('#vach-bang').isVisible(), false); await p.click('[data-t=giup]'); const goc = await rong(); await keo(200); xet('kéo rộng ra', Math.abs(await rong() - goc - 200) <= 2, [goc, await rong()]); const r1 = await rong();
  for (const t of ['tin', 'hinh', 'tk', 'muc', 'ai']) { await p.click(`#tab [data-t=${t}]`); bang('bảng khác cùng bề rộng: ' + t, await rong(), r1); xet('không tràn ngang: ' + t, await p.evaluate(() => { const b = document.querySelector('#bang'); return b.scrollWidth <= b.clientWidth; })); }
  await p.click('#tab [data-t=hinh]'); xet('bảng rộng thì hình xem trước lớn theo', await p.evaluate(() => { const e = document.createElement('div'); e.className = 'the'; e.innerHTML = '<div class="anh"></div>'; document.querySelector('#ds-hinh').append(e); return e.firstChild.offsetHeight; }) > 150); await p.click('#tab [data-t=ai]');
  await keo(-900); const hep = await rong(); xet('không hẹp quá', hep >= 220 && hep < goc, hep); xet('hẹp nhất vẫn không tràn ngang', await p.evaluate(() => { const b = document.querySelector('#bang'); return b.scrollWidth <= b.clientWidth; })); await keo(1200); const [bg, tr, ph] = await p.evaluate(() => ['#bang', '#trai', '#phai'].map(s => document.querySelector(s).getBoundingClientRect()).map(r => [r.width, r.right])); xet('kéo hết cỡ vẫn còn ô soạn và trang', bg[0] > 600 && tr[0] >= 260 && ph[0] >= 240 && ph[1] <= 1501, [bg, tr, ph]);
  await keo(-300); const r2 = await rong(); await p.evaluate(() => { onbeforeunload = null; }); p.on('dialog', d => d.accept()); await p.reload(); await p.waitForFunction(() => window.__rl?.sanSang); bang('mở lại vẫn nhớ', await rong(), r2);
  await p.setViewportSize({ width: 900, height: 800 }); await ngu(100); xet('cửa sổ nhỏ thì bảng không che hết', await p.evaluate(() => document.querySelector('#bang').getBoundingClientRect().right <= innerWidth - 40)); const r3 = await rong(); await keo(-120); xet('cửa sổ nhỏ vẫn kéo được', Math.abs(r3 - 120 - await rong()) <= 2, [r3, await rong()]); await p.setViewportSize({ width: 1500, height: 900 });
  await p.dblclick('#vach-bang'); bang('nhấp đúp thì về như cũ', await rong(), goc);
});
await trang('font và cỡ chữ cho tiếng Việt', async p => {
  // số nét vẽ của đoạn chữ: dấu tách rời thành nét riêng thì số nét nhiều hơn số chữ
  const net = t => p.evaluate(t => { const e = [...document.querySelectorAll('.trang .typst-text')].find(e => e.querySelector('.tsel')?.textContent.trim() === t); return e ? e.querySelectorAll('use').length : -1; }, t), loi = () => p.innerText('#loi');
  for (const lang of ['vi', 'en']) for (const f of ['times', 'arial', 'hep', 'plexs', 'plex', 'bvn']) { await nap(p, { text: 'sửalỗiặộữ', meta: { lang, fThan: f, fMuc: f, mucLuc: false } }); bang(`thân bài đủ dấu: ${lang} ${f}`, [await net('sửalỗiặộữ'), await loi()], [9, '']); }
  await nap(p, { text: '`sửalỗiặộữ`', meta: { lang: 'vi', mucLuc: false } }); bang('dấu trong phần mã không nhảy chỗ', await net('sửalỗiặộữ'), 9);
  const rong = async (f, lang) => { await nap(p, { text: 'ΩΩΩΩΩΩΩΩΩΩ', meta: { lang, fThan: f, mucLuc: false } }); return p.evaluate(() => { const e = [...document.querySelectorAll('.trang .typst-text')].find(e => /ΩΩΩ/.test(e.textContent)); return e.getBoundingClientRect().width / document.querySelector('.trang').getBoundingClientRect().width; }); };
  const omega = await rong('times', 'vi'); for (const f of ['plexs', 'plex', 'bvn']) { const r = await rong(f, 'vi'); xet('Ω không lấy từ font Nhật: ' + f, r < omega * 1.15, [r, omega]); }
  for (const f of ['plexs', 'plex', 'bvn']) { await nap(p, { text: '= 概要\n測定 abc @w[] “x”', refs: [{ key: 'w', type: 'web', title: 'A “B” test', url: 'https://a.b', author: '', date: '' }], meta: { lang: 'ja', fThan: f, fMuc: f } }); bang('tiếng Nhật không lỗi: ' + f, await loi(), ''); }
  const hang = () => p.evaluate(() => { const y = [...document.querySelectorAll('.trang .typst-text')].filter(e => /^(mot|hai|ba)$/.test(e.querySelector('.tsel')?.textContent.trim())).map(e => e.getBoundingClientRect().top), k = document.querySelector('.trang').getBoundingClientRect().width / 595.28; return [(y[1] - y[0]) / k, (y[2] - y[1]) / k].map(x => Math.round(x * 10) / 10); }), b3 = { text: 'mot \\\nhai \\\nba' };
  await nap(p, { ...b3, meta: { lang: 'vi' } }); const c = await hang(); await nap(p, { ...b3, meta: { lang: 'vi', co: 'to' } }); const t = await hang(); xet('cỡ 13 giãn 1.5 như Word', t.every(x => Math.abs(x - 22.4) < .4), [c, t]); xet('cỡ thường không đổi', c.every(x => Math.abs(x - 15.3) < .15), c);
  { const r = {}; for (const [t, m] of [['times', 'times'], ['arial', 'times'], ['times', 'arial']]) { await nap(p, { text: '*mmmmmiiiii*', meta: { lang: 'vi', co: 'to', fThan: t, fMuc: m, mucLuc: false } }); r[t + m] = await p.evaluate(() => [...document.querySelectorAll('.trang .typst-text')].find(e => /mmmmmiiiii/.test(e.textContent)).innerHTML.match(/href="[^"]+"/)[0]); } xet('cỡ 13: chữ đậm theo font tiêu đề mục, kể cả Times', r.timestimes === r.arialtimes && r.timestimes !== r.timesarial, r); }
  await nap(p, { ...b3, meta: { lang: 'vi', co: 'to', kieu: 'hai' } }); xet('2 cột không theo cỡ 13', (await hang())[0] < 14, await hang()); await p.click('#tab [data-t=tin]'); bang('2 cột ẩn ô cỡ chữ', await p.isVisible('[name=co]'), false); await cho(p, () => p.selectOption('[name=kieu]', 'mot')); bang('1 cột hiện ô cỡ chữ, giữ lựa chọn', [await p.isVisible('[name=co]'), await p.inputValue('[name=co]')], [true, 'to']);
  bang('đủ 6 font, có tên', await p.evaluate(() => ['fThan', 'fMuc'].map(n => [...document.querySelector(`[name=${n}]`).options].filter(o => o.textContent.trim()).length)), [6, 6]);
});

await trang('font tự thêm', async p => {
  // font thử: font có sẵn đổi chữ đầu của tên, để không phụ thuộc font của máy
  const doiTen = (f, cu, moi) => { const b = Buffer.from(fs.readFileSync(path.join(R, 'src/fonts', f))); for (const [x, y] of [[cu, moi], [cu.replaceAll(' ', ''), moi.replaceAll(' ', '')]]) for (const m of [s => Buffer.from(s, 'latin1'), s => Buffer.from(s, 'utf16le').swap16()]) for (let i = 0; (i = b.indexOf(m(x), i)) >= 0; i++) m(y).copy(b, i); return { name: f, mimeType: 'font/ttf', buffer: b }; };
  const VN = ['Regular', 'Bold'].map(x => doiTen(`BeVietnamPro-${x}.ttf`, 'Be Vietnam Pro', 'Qe Vietnam Pro')), NHAT = doiTen('BIZUDGothic-Regular.ttf', 'BIZ UDGothic', 'QIZ UDGothic');
  const fontPDF = async () => { const b = Buffer.from(await p.evaluate(async () => { const g = __rl.sinh(), k = await __rl.goi({ viec: 'pdf', duong: '/pdf.typ', main: g.main }); return k.pdf ? [...k.pdf] : [...new TextEncoder().encode(JSON.stringify(k))]; })); let s = b.toString('latin1'), t = s; for (const m of s.matchAll(/stream\r?\n/g)) try { t += zlib.inflateSync(b.subarray(m.index + m[0].length), { finishFlush: zlib.constants.Z_SYNC_FLUSH }).toString('latin1'); } catch { /* không nén */ } return [...new Set([...t.matchAll(/\/[A-Z]{6}\+([\w-]+)/g)].map(m => m[1].replace(/-Identity-H$/, '')))].sort(); };
  const them = f => cho(p, async () => { await p.setInputFiles('#tep-font', f); }), toast = () => p.innerText('#toast'), loi = () => p.innerText('#loi'), o = n => p.evaluate(n => [...document.querySelector(`[name=${n}]`).options].filter(x => x.value.startsWith('custom:')).map(x => [x.value, x.textContent]), n);
  await nap(p, { text: 'Chữ thân ởữộ', meta: { lang: 'vi', fThan: 'custom:Qe Vietnam Pro' } });
  xet('máy chưa có font thì báo, vẫn ra trang', /Qe Vietnam Pro/.test(await loi()) && !(await fontPDF()).some(x => /^Qe/.test(x)), await loi()); await p.click('#tab [data-t=tin]'); await p.evaluate(() => { document.querySelector('#n-font').open = true; });
  bang('ô chọn vẫn giữ tên font thiếu', await p.evaluate(() => { const s = document.querySelector('[name=fThan]'); return [s.value, s.selectedOptions[0]?.textContent.startsWith('Qe Vietnam Pro (')]; }), ['custom:Qe Vietnam Pro', true]);
  await them(VN); xet('thêm xong thì hết báo thiếu', !await loi(), await loi()); xet('PDF dùng font vừa thêm', (await fontPDF()).some(x => /^QeVietnamPro/.test(x)), await fontPDF()); bang('hiện ở cả hai ô', [await o('fThan'), await o('fMuc')], Array(2).fill([['custom:Qe Vietnam Pro', 'Qe Vietnam Pro']]));
  bang('chưa có chữ nghiêng thì nói rõ', await p.innerText('.dong-font small'), NN('Không có: chữ nghiêng', 'Missing: italic')); await p.click('.trang', { timeout: 1000 }).catch(() => {});
  await cho(p, () => p.selectOption('[name=fMuc]', 'custom:Qe Vietnam Pro')); bang('chọn cho tiêu đề mục', [await p.evaluate(() => __rl.lay().meta.fMuc), await loi()], ['custom:Qe Vietnam Pro', '']);
  await them(VN); bang('thêm lại cùng file thì không nhân đôi', await p.evaluate(() => document.querySelectorAll('.dong-font').length), 1);
  for (const [ten, f] of [['không phải font', { name: 'a.ttf', mimeType: 'font/ttf', buffer: Buffer.from('không phải font') }], ['đã có sẵn', { name: 'Tinos.ttf', mimeType: 'font/ttf', buffer: fs.readFileSync(path.join(R, 'src/fonts/Tinos-Regular.ttf')) }]]) { await p.evaluate(() => { document.querySelector('#toast').textContent = ''; }); await p.setInputFiles('#tep-font', f); await p.waitForFunction(() => document.querySelector('#toast').textContent && !document.querySelector('#b-font').disabled); xet('báo khi không nhận: ' + ten, (await toast()).startsWith(f.name + ': '), await toast()); bang('danh sách không đổi: ' + ten, (await o('fThan')).length, 1); }
  // font có chữ Nhật thì chữ Nhật cũng lấy từ nó, cả trong report tiếng Nhật
  await them(NHAT); for (const lang of ['ja', 'vi']) { await nap(p, { text: '測定“結果”abc', meta: { lang, fThan: 'custom:QIZ UDGothic', fMuc: 'custom:QIZ UDGothic' } }); const f = await fontPDF(); xet('chữ Nhật lấy từ font đã thêm: ' + lang, f.some(x => /^QIZ/.test(x)) && !f.some(x => /^BIZ/.test(x)), f); }
  // font thiếu chữ có dấu tiếng Việt (BIZ UDGothic thiếu ế, ữ…): lấy cả chữ từ font có sẵn, không để dấu rời ra khỏi chữ
  const net = t => p.evaluate(t => { const e = [...document.querySelectorAll('.trang .typst-text')], c = e.map(e => e.querySelector('.tsel')?.textContent || ''), i = c.findIndex((_, i) => c.slice(i).join('').startsWith(t)); if (i < 0) return -1; let n = 0, j = i; for (let s = ''; s.length < t.length; j++) { s += c[j]; n += e[j].querySelectorAll('use').length; } return n; }, t);
  for (const lang of ['vi', 'en', 'ja']) { await nap(p, { text: 'sửalỗiếặữộ', meta: { lang, fThan: 'custom:QIZ UDGothic' } }); bang('dấu không rời khỏi chữ: ' + lang, await net('sửalỗiếặữộ'), 10); }
  await nap(p, { text: '測定 abc', meta: { lang: 'ja', fThan: 'custom:Qe Vietnam Pro' } }); { const f = await fontPDF(); xet('font Latin trong report tiếng Nhật đi kèm font Nhật có sẵn', f.some(x => /^Qe/.test(x)) && f.some(x => /^BIZ/.test(x)), f); }
  for (const kieu of ['hai', 'isscc']) { await nap(p, { text: '= A\n\nabc', meta: { lang: 'en', kieu, fThan: 'custom:Qe Vietnam Pro', fMuc: 'custom:Qe Vietnam Pro' } }); xet('không lỗi ở bố cục ' + kieu, !/error|Qe /.test(await loi()), await loi()); }
  // mở lại trang: font còn; engine dự bị cũng có font
  await nap(p, { text: 'Lưu lại ởữ', meta: { lang: 'vi', fThan: 'custom:Qe Vietnam Pro' } }); await ngu(1500); p.on('dialog', d => d.accept()); await p.reload(); await p.waitForFunction(() => window.__rl?.sanSang, null, { timeout: 60000 }); xet('mở lại vẫn còn font', (await fontPDF()).some(x => /^Qe/.test(x)) && !await loi(), await fontPDF());
  { const n = await p.evaluate(() => { __rl.NGHI.lan = 1; return __rl.thay; }); await nap(p, { text: 'Sau khi thay ởữ', meta: { lang: 'vi', fThan: 'custom:Qe Vietnam Pro' } }); await p.waitForFunction(n => __rl.thay > n, n, { timeout: 60000 }); await p.evaluate(() => { __rl.NGHI.lan = 200; }); xet('engine thay vào vẫn có font', (await fontPDF()).some(x => /^Qe/.test(x)), await fontPDF()); }
  // xoá: đang dùng thì hỏi, bài giữ tên font
  if (!await p.isVisible('#n-font')) await p.click('#tab [data-t=tin]'); await p.evaluate(() => { document.querySelector('#n-font').open = true; }); const xoa = p.locator('.dong-font', { hasText: 'Qe Vietnam Pro' }).locator('button');
  await xoa.click(); xet('font đang dùng thì hỏi trước', await p.isVisible('#h-hoi')); await cho(p, () => p.click('#hoi-co')); bang('xoá xong bài vẫn giữ tên', [await p.evaluate(() => __rl.lay().meta.fThan), /Qe Vietnam Pro/.test(await loi())], ['custom:Qe Vietnam Pro', true]);
  xet('xoá xong PDF về font mặc định', !(await fontPDF()).some(x => /^Qe/.test(x)), await fontPDF());
});

await nhom('lưu kèm chữ và hình', async () => { // thư mục thật của trình duyệt (OPFS) chỉ có trên http, nên mở trang qua một địa chỉ localhost giả
  const cx = await b.newContext({ viewport: { width: 1500, height: 900 }, locale: NN('vi-VN', 'en-US') }), html = fs.readFileSync(fileURLToPath(URLT)); await cx.route('http://localhost/**', r => r.fulfill({ contentType: 'text/html', body: html }));
  await cx.addInitScript(() => { window.__chon = []; window.__hop = 0; const g = () => navigator.storage.getDirectory(), d = async ten => { let h = await g(); for (const x of ten.split('/')) h = await h.getDirectoryHandle(x, { create: true }); return h; };
    window.showSaveFilePicker = async () => (await d('a/b')).getFileHandle(window.__ten, { create: true }); window.showDirectoryPicker = async () => { __hop++; const x = __chon.shift(); if (!x) throw new DOMException('huỷ', 'AbortError'); return d(x); };
    window.__cay = async () => { const ra = {}; const di = async (h, p) => { for await (const [n, x] of h.entries()) x.kind === 'file' ? ra[p + n] = await (await x.getFile()).text() : await di(x, p + n + '/'); }; await di(await d('a'), ''); return ra; };
    window.__viet = async (p, s) => { const i = p.lastIndexOf('/'), w = await (await (await d('a/' + p.slice(0, i))).getFileHandle(p.slice(i + 1), { create: true })).createWritable(); await w.write(s); await w.close(); }; });
  const mo = async () => { const p = await cx.newPage(); await p.goto('http://localhost/x'); await p.waitForFunction(() => window.__rl?.sanSang || window.__rl?.hong, null, { timeout: 60000 }); return p; };
  const svg = x => ({ type: 'svg', data: `<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><title>${x}</title></svg>` }), png = { type: 'png', data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' };
  const cay = p => p.evaluate(() => __cay()), luu = async p => { await p.keyboard.press('Control+s'); await ngu(500); }, hoi = p => p.isVisible('#h-hoi');
  try {
    let p = await mo(); await nap(p, { text: '= 概要\n@w', meta: { title: 'Tên bài', id: 'TR-9' }, refs: [{ key: 'w', type: 'web', title: 'Trang W', url: 'https://a.b', author: '', date: '' }], images: { 'a.svg': svg('mot'), 'A.svg': svg('hai'), 'x:y.svg': svg('ba'), 'p.png': png } }); await p.evaluate(() => { __ten = 'r1.report.json'; });
    await luu(p); bang('mặc định tắt, chỉ có file report', [Object.keys(await cay(p)), await hoi(p)], [['b/r1.report.json'], false]);
    await p.check('#c-kem'); await p.evaluate(() => { __chon = ['khac', 'a']; }); await luu(p); xet('lần đầu hỏi thư mục', await hoi(p)); await p.click('#hoi-co'); await ngu(300); xet('chọn sai thì hỏi lại', await hoi(p) && /r1\.report\.json/.test(await p.innerText('#hoi-chu'))); await p.click('#hoi-co'); await ngu(600);
    let c = await cay(p); bang('đủ file', Object.keys(c).sort(), ['b/r1.files/README.txt', 'b/r1.files/figs/A-2.svg', 'b/r1.files/figs/a.svg', 'b/r1.files/figs/p.png', 'b/r1.files/figs/x_y.svg', 'b/r1.files/text.txt', 'b/r1.report.json']);
    xet('chữ đủ phần', ['Tên bài', 'TR-9', '= 概要\n@w', 'Trang W', 'https://a.b'].every(x => c['b/r1.files/text.txt'].includes(x)), c['b/r1.files/text.txt']); bang('hình đúng nội dung', [c['b/r1.files/figs/a.svg'].includes('mot'), c['b/r1.files/figs/A-2.svg'].includes('hai')], [true, true]);
    bang('PNG đúng từng byte', await p.evaluate(async () => { let h = await navigator.storage.getDirectory(); for (const x of ['a', 'b', 'r1.files', 'figs']) h = await h.getDirectoryHandle(x); const a = new Uint8Array(await (await (await h.getFileHandle('p.png')).getFile()).arrayBuffer()); return btoa(String.fromCharCode(...a)); }), png.data);
    await p.evaluate(async () => { await __viet('b/r1.files/figs/cua-toi.txt', 'giữ'); await __viet('b/r1.files/text.txt', 'sửa bậy'); delete __rl.lay().images['x:y.svg']; __rl.S.chen('MOI '); }); await luu(p); c = await cay(p);
    bang('không hỏi lại', [await hoi(p), await p.evaluate(() => __hop)], [false, 2]); xet('chữ sinh lại', c['b/r1.files/text.txt'].includes('MOI') && !c['b/r1.files/text.txt'].includes('sửa bậy')); bang('hình bỏ khỏi bài thì xoá, file của người dùng thì giữ', ['b/r1.files/figs/x_y.svg' in c, c['b/r1.files/figs/cua-toi.txt']], [false, 'giữ']);
    xet('file report vẫn là bản đủ', JSON.parse(c['b/r1.report.json']).images['p.png'].data === png.data);
    p.on('dialog', d => d.accept()); await p.close(); p = await mo(); xet('mở lại vẫn bật', await p.isChecked('#c-kem')); await nap(p, { text: 'LAN HAI' }); await p.evaluate(() => { __ten = 'r1.report.json'; }); await luu(p); bang('mở lại không phải chọn thư mục', [await p.evaluate(() => __hop), await hoi(p), (await cay(p))['b/r1.files/text.txt'].includes('LAN HAI')], [0, false, true]);
    await p.evaluate(async () => { indexedDB.deleteDatabase('report-lite-folders'); __ten = 'r2.report.json'; }); await p.reload(); await p.waitForFunction(() => window.__rl?.sanSang); await nap(p, { text: 'BA' }); await p.evaluate(() => { __ten = 'r2.report.json'; }); await luu(p); await p.click('#hoi-ko'); await ngu(200); c = await cay(p); bang('bấm thôi thì report vẫn lưu', ['b/r2.report.json' in c, 'b/r2.files/text.txt' in c], [true, false]); await luu(p); bang('và không hỏi lại mỗi lần lưu', await hoi(p), false);
  } finally { await cx.close(); }
});

await trang('tham khảo: trích trong bảng, ký tự đặc biệt, and others', async p => {
  const ref = (key, title, them) => ({ key, type: 'bib', loai: 'article', f: { author: 'Ann Lee and Bob Ray and others', title, journal: 'J', year: '2020', ...them } });
  await nap(p, { text: `#tbl([c], ${BT}\nX | Y\nAn | @a\n${BT})`, refs: [ref('a', 'CHITRONGBANG')] }); bang('chỉ trích trong bảng: không lỗi', await loi(p), ''); xet('có trong danh mục', (await chu(p)).includes('CHITRONGBANG'));
  const T = [['A <-60dBc spur', 'A <−60dBc spur'], ['A <b> tag', 'A <b> tag'], ['$<$1.5 ps', '<1.5 ps'], ['\\textless{}60 dBc', '<60 dBc'], ['$\\leq$ 3 ps', '≤ 3 ps'], ['C# and F\\#', 'C# and F#'], ['cost \\$5', 'cost $5'], ['a // b', 'a // b'], ['5\\% \\& $x^2$', '5% &']];
  for (const kieu of ['mot', 'hai']) { await nap(p, { meta: { kieu }, text: T.map((_, i) => '@k' + i).join(' '), refs: T.map((x, i) => ref('k' + i, x[0], i ? {} : { note: 'doi:10.1/(99)5<1::A>2, https://a.b/c' })) }); bang(kieu + ': không lỗi', await loi(p), '');
    const c = await chu(p); for (const [v, r] of T) xet(`${kieu}: ${v}`, c.replace(/ /g, '').includes(r.replace(/ /g, '')), c.slice(-1500)); xet(kieu + ': note', ['5<1::A>2', 'https://a.b/c'].every(x => c.replace(/[ \u2060\u200b]/g, '').includes(x)), c.slice(-1500)); xet(kieu + ': et al.', c.includes('et al.') && !c.includes('others'), c.slice(-600)); }
  await nap(p, { text: '@a', refs: [ref('a', '回路の設計', { author: '山田 太郎 and others' })] }); const c = await chu(p); xet('tiếng Nhật: 他', c.includes('他') && !c.includes('others'), c.slice(-200));
});
await trang('SVG: nét dùng lại qua use giữ màu của chỗ dùng', async p => {
  const S = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="80" height="20" viewBox="0 0 80 20"><style>*{stroke-linejoin:round} .x{fill:#0000ff} .nhom{fill:#ff00ff}</style>
<g style="fill:#00ff00"><defs><path id="a" d="M0 0H10V10H0z"/><path id="b" class="x" d="M0 0H10V10H0z"/></defs><use xlink:href="#a"/></g>
<use xlink:href="#a" x="10" style="fill:#ff0000"/><use href="#b" x="20" style="fill:#ff0000"/><symbol id="s"><g><path d="M0 0H10V10H0z"/></g></symbol><use href="#s" x="30" style="fill:#ff0000"/>
<g class="nhom"><path id="c" d="M40 0H50V10H40z"/></g><use href="#c" x="10" style="fill:#ff0000"/><use href="#a" x="60"/></svg>`;
  await nap(p, { text: '#fig("a.svg", [c])', images: { 'a.svg': { type: 'svg', data: S } } }); bang('không lỗi', await loi(p), '');
  const mau = x => p.evaluate(async x => { const im = new Image(); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(x); await im.decode(); const g = Object.assign(document.createElement('canvas'), { width: 80, height: 20 }).getContext('2d'); g.drawImage(im, 0, 0); return [5, 15, 25, 35, 45, 55, 65].map(i => [...g.getImageData(i, 5, 1, 1).data].join()); }, x);
  const can = ['0,255,0,255', '255,0,0,255', '0,0,255,255', '255,0,0,255', '255,0,255,255', '255,0,0,255', '0,0,0,255']; bang('hình gốc trong trình duyệt', await mau(S), can);
  bang('sau khi nhập', await mau(await p.evaluate(() => { const x = [...__rl.hinhXL.values()].at(-1); return typeof x.dat === 'string' ? x.dat : new TextDecoder().decode(x.dat); })), can);
  await nap(p, { text: '#fig("b.svg", [c])', images: { 'b.svg': { type: 'svg', data: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60"><style>.to{font-size:40px;fill:#ff0000}</style><defs><text id="t">A</text></defs><g class="to"><use href="#t" y="50"/></g></svg>' } } });
  bang('chữ dùng lại giữ cỡ và màu của chỗ dùng', await p.evaluate(() => { const x = [...__rl.hinhXL.values()].at(-1), d = new DOMParser().parseFromString(typeof x.dat === 'string' ? x.dat : new TextDecoder().decode(x.dat), 'image/svg+xml'), u = d.querySelector('use'), t = d.querySelector('text'); return [u.getAttribute('font-size'), u.getAttribute('fill'), t.getAttribute('font-size'), t.getAttribute('fill')]; }), ['40', 'rgb(255, 0, 0)', null, null]);
});

await trang('nhiều hình cạnh nhau, hình trôi, DOI', async p => {
  const svg = (m, w = 300, h = 200) => ({ type: 'svg', data: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="${w}" height="${h}" fill="${m}"/></svg>` }), images = { 'a.svg': svg('#ff0000'), 'b_1.svg': svg('#00ff00'), 'c.svg': svg('#0000ff', 100, 900), 'd.svg': svg('#ffff00') };
  const o = () => p.evaluate(() => [...document.querySelectorAll('.trang image')].map(e => { const r = e.getBoundingClientRect(), t = e.closest('.trang').getBoundingClientRect(); return { x: r.x - t.x, y: r.y - t.y, p: r.right - t.x, d: r.bottom - t.y, rt: t.width, ct: t.height }; }));
  const hai = '#figs(("a.svg", [CHUA]), ("b_1.svg", [CHUB]), [CHUNG]) <f>\n\n@f (a)';
  for (const [kieu, lang] of [['mot', 'vi'], ['hai', 'en'], ['hai', 'ja'], ['mot', 'ja']]) { await nap(p, { text: hai, images, meta: { kieu, lang } }); bang(`${kieu} ${lang}: không lỗi`, await loi(p), ''); const c = (await chu(p)).replace(/ /g, ''), h = await o(); xet(`${kieu} ${lang}: chữ (a) (b), chú thích chung`, ['(a)CHUA', '(b)CHUB', 'CHUNG'].every(x => c.includes(x)), c); xet(`${kieu} ${lang}: cạnh nhau, không đè, không tràn`, h.length === 2 && h[1].x >= h[0].p && Math.abs(h[0].y - h[1].y) < 2 && h[1].p < h[1].rt, JSON.stringify(h)); }
  await nap(p, { text: '#figs("a.svg", "b_1.svg", "c.svg", ("d.svg", [D]), [CHUNG], float: true) <f>', images }); let h = await o(); bang('4 hình, có hình rất cao: không lỗi', await loi(p), ''); xet('xếp 2 × 2, vừa trang', h.length === 4 && h[2].y > h[0].d - 1 && h[3].x > h[2].p && h.every(x => x.d < x.ct), JSON.stringify(h));
  await nap(p, { text: hai, images, meta: { kieu: 'isscc', lang: 'en' } }); bang('ISSCC: không lỗi', await loi(p), ''); h = await o(); xet('ISSCC: đủ 2 hình', h.length === 2 && h[1].x >= h[0].p, JSON.stringify(h));
  await nap(p, { text: '#figs(("khong.svg", [A]), "a.svg", [C])', images }); xet('thiếu hình thì báo', NN(/Chưa có hình/, /figure/i).test(await loi(p)), await loi(p));
  bang('tên trong danh sách nhãn', Q.nhan('#figs(("a.svg", [A]), ("b.svg", [B]), [CHUNG], float: true) <f>')[0], { khoa: 'f', loai: 'hình', ten: 'CHUNG', vi: 60 }); bang('một hình vẫn như cũ', Q.nhan('#fig("a.svg", [MOT]) <f>')[0].ten, 'MOT');
  await nap(p, { text: 'x', images }); await p.click('#tab [data-t=hinh]'); if (!await p.isVisible('#ds-hinh')) await p.click('#tab [data-t=hinh]'); const tich = i => p.locator('#ds-hinh .canh-nhau').nth(i).click();
  xet('chưa chọn thì không có nút', !await p.isVisible('#b-canh')); await tich(1); await tich(0); await p.check('#c-troi'); await cho(p, () => p.click('#b-canh')); xet('chèn theo thứ tự chọn, có trôi', (await p.evaluate(() => __rl.S.lay())).includes(`#figs(("b_1.svg", [b\\_1]), ("a.svg", [a]), [Chú thích], float: true) <fig-b_1>`), await p.evaluate(() => __rl.S.lay())); bang('chèn xong không lỗi', await loi(p), ''); xet('chèn xong thì bỏ chọn', !await p.isVisible('#b-canh'));
  await p.uncheck('#c-troi'); await cho(p, () => p.locator('#ds-hinh .the button').first().click()); xet('bỏ trôi thì lệnh thường', /#fig\("a\.svg", \[[^\]]*\]\) </.test(await p.evaluate(() => __rl.S.lay())));
  const ref = (key, f) => ({ key, type: 'bib', loai: 'article', f: { author: 'Ann Lee', title: 'T' + key, journal: 'J', year: '2020', ...f } }), refs = [ref('a', { doi: '10.1109/JSSC.2020.1' }), ref('b', { doi: 'https://doi.org/10.1002/(SICI)1097<1::AID-X\\_2>3.0;2-#', note: 'GHICHU' }), ref('c', { doi: '10.1109/AB', note: 'doi:10.1109/ab' })];
  for (const [kieu, lang] of [['mot', 'vi'], ['hai', 'en'], ['mot', 'ja']]) { await nap(p, { text: '@a @b @c', refs, meta: { kieu, lang } }); bang(`DOI ${kieu} ${lang}: không lỗi`, await loi(p), ''); const c = (await chu(p)).replace(/[ \u2060\u200b]/g, ''); xet(`DOI ${kieu} ${lang}: in đủ, không lặp`, ['doi:10.1109/JSSC.2020.1', 'GHICHU,doi:10.1002/(SICI)1097<1::AID-X_2>3.0;2-#'].every(x => c.includes(x)) && c.split(/10\.1109\/ab/i).length === 2, c.slice(-500)); }
  const z = bung(Object.values(await xuat(p, 'pdf'))[0]); xet('DOI là link trong PDF', z.includes('https://doi.org/10.1109/JSSC.2020.1') && z.includes('1097%3C1::AID-X_2%3E3.0;2-%23'));
  await nap(p, { text: '@a', refs, meta: { kieu: 'isscc', lang: 'en' } }); xet('ISSCC không in DOI', !(await chu(p)).includes('doi:'));
});

await trang('tên bảng không nằm lại cuối trang trước', async p => {
  const bg = `#tbl([TENBANG], ${BT}\nX | Y\n${Array.from({ length: 12 }, (_, i) => `HANG${i} | 1`).join('\n')}\n${BT})`;
  for (const [kieu, lang] of [['mot', 'vi'], ['hai', 'en']]) { const sai = []; const buoc = [560, 570, 580, 590, 600, 610, 620, 630];
    for (const c of buoc) { await nap(p, { text: `#block(height: ${c}pt, above: 0pt, below: 0pt)[]\n${bg}`, meta: { kieu, lang, mucLuc: false, khung: false, lichSu: [] } }); const l = await loi(p); if (l) sai.push(l);
      const v = await p.evaluate(() => { const o = s => { const e = [...document.querySelectorAll('.trang .typst-text')].find(e => (e.querySelector('.tsel') || e).textContent.replace(/\s/g, '').toUpperCase().includes(s)); if (!e) return null; const r = e.getBoundingClientRect(), t = e.closest('.trang'); return [[...document.querySelectorAll('.trang')].indexOf(t), Math.floor((r.x - t.getBoundingClientRect().x) / t.getBoundingClientRect().width * 2)]; }; return [o('TENBANG'), o('HANG0')]; });
      if (!v[0] || !v[1] || v[0][0] !== v[1][0]) sai.push([c, v]); }
    bang(`${kieu}: tên và hàng đầu cùng trang`, sai, []); }
});

await trang('bảng: cột trống, dấu +, số in đậm, không cắt đôi', async p => {
  const chu = () => p.evaluate(() => [...document.querySelectorAll('.trang .typst-text')].map(e => { const r = e.getBoundingClientRect(); return { s: (e.querySelector('.tsel') || e).textContent.trim(), x: Math.round(r.left), r: Math.round(r.right), t: [...document.querySelectorAll('.trang')].indexOf(e.closest('.trang')) }; }));
  const tim = (ds, s) => ds.find(x => x.s === s);
  for (const kieu of ['mot', 'hai']) {
    await nap(p, { text: `#tbl([B], ${BT}\nVAI | LLL | GAIN | GHI\nM1 | 111 | 222 | dai\n | 333 | 444 |\n| 555 | 666 |\n${BT})\n\n#tbl([B], ${BT}\n| CAU | COT |\n| + duoi | 777 |\n| 1. tru | *88* |\n${BT})`, meta: { kieu } }); bang(`${kieu}: không lỗi`, await loi(p), '');
    const d = await chu(), g = x => tim(d, x); xet(`${kieu}: hàng trống hai đầu không lệch cột`, ['333', '555'].every(x => Math.abs(g('111').x - g(x).x) <= 2), JSON.stringify(['111', '333', '555'].map(g)));
    xet(`${kieu}: + và 1. là chữ`, d.some(x => x.s.startsWith('+')) && d.map(x => x.s).join(' ').includes('duoi') && !d.some(x => x.s === '2.'), JSON.stringify(d.map(x => x.s))); xet(`${kieu}: ô in đậm vẫn căn phải`, Math.abs(g('777').r - g('88').r) <= 1, JSON.stringify([g('777'), g('88')]));
  }
  await nap(p, { text: `#tbl([B], ${BT}\nCAU | COT\n*19.2*, PoliMi | 1\n*40.4*, HKUST Quang Chau | 2\n${BT})` }); { const d = await chu(), x = k => d.find(c => c.s.startsWith(k)).x; bang('chữ có số in đậm ở đầu vẫn căn trái', [x('19.2'), x('40.4')], [x('CAU'), x('CAU')]); }
  const bg = `#tbl([TENBANG], ${BT}\nX | Y\n${Array.from({ length: 7 }, (_, i) => `HANG${i} | 1`).join('\n')}\n${BT}) <t>\n\n@t`, sai = [];
  for (const kieu of ['mot', 'hai']) for (const c of [520, 560, 590, 620]) { await nap(p, { text: `#block(height: ${c}pt, above: 0pt, below: 0pt)[]\n${bg}`, meta: { kieu } }); const l = await loi(p), d = await chu(), a = tim(d, 'HANG0'), z = tim(d, 'HANG6'), n = d.find(x => /TENBANG/i.test(x.s)); if (l || !a || !z || !n || a.t !== z.t || n.t !== a.t || kieu === 'hai' && Math.abs(n.x - a.x) > 150 || kieu === 'hai' && Math.abs(a.x - z.x) > 2) sai.push([kieu, c, l, a, z]); }
  bang('bảng ngắn nằm trọn một chỗ', sai, []);
  await nap(p, { text: `#tbl([B], ${BT}\nX | Y\n${Array.from({ length: 90 }, (_, i) => `HANG${i} | 1`).join('\n')}\n${BT})` }); const d = await chu(); xet('bảng dài vẫn qua trang', tim(d, 'HANG0').t === 0 && tim(d, 'HANG89').t > 0);
});
await trang('report mới và bài mẫu theo ngôn ngữ giao diện', async p => {
  const l = AN ? 'en' : 'vi', tt = () => p.evaluate(() => { const d = __rl.lay(); return [d.meta.lang, d.meta.date, d.text]; }); let [lang, ngay, text] = await tt();
  bang('mở lần đầu', [lang, AN ? /^\d{4}-\d\d-\d\d$/.test(ngay) : /^\d\d\/\d\d\/\d{4}$/.test(ngay), text.startsWith(AN ? '= Overview' : '= Tóm tắt')], [l, true, true]); bang('bài mẫu không lỗi', await loi(p), '');
  await p.click('#b-moi'); await p.waitForSelector('#h-moi[open]'); bang('hộp Mới chọn sẵn', await p.inputValue('#moi-nn'), l); for (const x of ['vi', 'en', 'ja']) { await p.selectOption('#moi-nn', x); xet('có bài mẫu ' + x, await p.locator('#moi-ds button', { hasText: AN ? 'Sample' : 'Bài mẫu' }).count() === 1); }
});
await trang('tiếng Nhật: dấu ： giữa ô, bảng gõ ｜, cột chữ có số ở đầu, số trang', async p => {
  const o = () => p.evaluate(() => [...document.querySelectorAll('.trang .typst-text')].map(e => { const r = e.getBoundingClientRect(); return { s: (e.querySelector('.tsel') || e).textContent.replace(/[\s\u2060]/g, ''), x: r.left, r: r.right }; }));
  for (const [ten, text] of [['dòng thường', '根本原因：点検表。'], ['dòng bị ép', '根本原因：点検表がESD規格の改訂（2024年度版）に追従していなかった。根本原因：点検表が、規格の改訂（年度版）に追従、確認。'.repeat(3)]]) {
    await nap(p, { meta: { lang: 'ja' }, text }); const v = await o(), i = v.findIndex(x => x.s === '：' || x.s.endsWith('：')); bang(ten + ': không lỗi', await loi(p), '');
    const sau = v[i + 1], truoc = v[i].s === '：' ? v[i - 1] : null; xet(ten + ': ： rộng đủ một ô', i >= 0 && truoc && Math.abs(sau.x - truoc.r - (truoc.r - truoc.x) / 4) < .5, JSON.stringify(v.slice(Math.max(0, i - 1), i + 2)));
  }
  await nap(p, { meta: { lang: 'ja' }, text: '甲：乙\n\n#align(center)[甲：乙]\n\n#align(right)[甲：乙]' }); const g = await o(), h = g.flatMap((x, i) => x.s === '：' ? [x.x - g[i - 1].r] : []); xet('canh giữa, canh phải: ： không lệch', h.length === 3 && h.every(x => Math.abs(x - h[0]) < .5), JSON.stringify(h));
  await nap(p, { meta: { lang: 'ja' }, text: `#tbl([表], ${BT}\n番号 ｜ 名称 ｜ 条件\n1 ｜ 甲 ｜ 5kV 1回、5kV 2回\n2 ｜ 乙 ｜ 10kV 5回\n${BT})` }); const v = await o(), t = v.map(x => x.s).join(' ');
  xet('｜ tách cột', !t.includes('｜'), t); const dau = v.find(x => x.s.includes('条件')), o1 = v.find(x => x.s.startsWith('10kV')); xet('cột chữ canh trái', dau && o1 && Math.abs(dau.x - o1.x) < 2, JSON.stringify([dau, o1]));
});
await trang('đơn vị trong tên bảng hai cột', async p => {
  await nap(p, { text: `#tbl([Process 2.5 µm, oxide 50 nm (mV·µm), 65-nm at 3 GHz, 2 rules], ${BT}\na | b\n${BT})`, meta: { kieu: 'hai', lang: 'en' } }); bang('không lỗi', await loi(p), '');
  const s = await p.evaluate(() => [...document.querySelectorAll('.trang .tsel')].map(x => x.textContent).join('')); for (const x of ['2.5 µm', '50 nm', 'mV·µm', '65-nm', '3 GHz']) xet('giữ ' + x, s.replace(/\s/g, '').includes(x.replace(/\s/g, '')), s); xet('phần còn lại vẫn chữ hoa nhỏ', /PROCESS/.test(s) && /RULES/.test(s), s);
});
await trang('công thức dài hơn cột', async p => {
  const dai = '$ x = ' + Array.from({ length: 16 }, (_, i) => `a_${i} b_${i}`).join(' + ') + ' $', c = () => p.evaluate(() => [__rl.S.lay(), document.querySelectorAll('.trang').length]);
  await nap(p, { text: `$ y = 1 $\n\nchữ $a$ và\n\n${dai}\n\n$ z = 2 $`, meta: { kieu: 'hai' } }); const l = await loi(p); xet('hai cột: báo đúng dòng', AN ? /Line 5/.test(l) && !/Line [17]:/.test(l) : /Dòng 5: .*dài hơn/.test(l) && !/Dòng [17]:/.test(l), l); bang('vẫn dựng bình thường', (await c())[1], 1); xet('trang không bị coi là cũ', !await p.evaluate(() => document.querySelector('#xem').classList.contains('cu')));
  await nap(p, { text: `$ y = 1 $\n\n$ a_1 + b_2 $`, meta: { kieu: 'hai' } }); bang('ngắn thì thôi', await loi(p), ''); const g = await p.evaluate(() => __rl.sinh({}).main); xet('PDF không có phần soát', !/soat: true/.test(g));
  await nap(p, { text: 'x\n\n$ a = ' + Array.from({ length: 16 }, (_, i) => `a_${i} b_${i}`).join(' + ') + ' \\\n  + c $', meta: { kieu: 'mot' } }); xet('một cột cũng soát', !!await loi(p));
});

await trang('chữ dễ bị hiểu là lệnh in ra đủ', async p => {
  await nap(p, { text: 'VIN 1.6 ~ 3.6 V, S01~S30, đo @125°C, hỏi a.b@c.com, nhiễu <5 mV.', meta: { mucLuc: false } }); bang('không lỗi', await loi(p), ''); const c = await chu(p); for (const x of ['1.6 ~ 3.6 V', 'S01~S30', '@125°C', 'a.b@c.com', '<5 mV']) xet('in ' + x, c.includes(x), c);
  await nap(p, { text: 'x\n\nGiá $a một con\n\nrồi $y$ và\n\n$ a = b $\n\nhết $z$.' }); const l = await loi(p); xet('dấu $ lạc: chỉ một lỗi, đúng dòng', AN ? /^Line 3: This \$/.test(l) && !l.includes('Line 5') : /^Dòng 3: Dấu \$/.test(l) && !l.includes('Dòng 5'), l); await cho(p, () => p.click('#loi button')); bang('bấm sửa là hết', await loi(p), '');
  await nap(p, { text: '@a', refs: [{ key: 'a', type: 'bib', loai: 'misc', f: { title: 'T', year: '2020', howpublished: '{\\url{https://a.b/c\\_d}}' } }] }); const t = (await chu(p)).replace(/\s/g, ''); xet('\\url trong BibTeX', t.includes('https://a.b/c_d') && !t.includes('url{'), t);
});
await trang('tham chiếu theo cách đánh số người viết đặt', async p => {
  const chuong = '#set math.equation(numbering: n => numbering("(1.1)", counter(heading).get().first(), n))\n#show heading.where(level: 1): it => { counter(math.equation).update(0); it }\n', than = '= A\n\n$ a $ <e1>\n\n= B <s2>\n\n$ b $\n\n$ c $ <e3>\n\n== C <s3>\n\n= D\n\nXEM @e1; @e3; @s2; @s3 HET', xem = async () => { const c = await chu(p); return c.slice(c.indexOf('XEM'), c.indexOf('HET')).replace(/ ;/g, ';').trim(); };
  await nap(p, { text: than }); bang('mặc định', await xem(), 'XEM Công thức (1); Công thức (3); Mục 2; Mục 2.1');
  await nap(p, { text: chuong + than }); bang('công thức theo chương', [await loi(p), await xem()], ['', 'XEM Công thức (1.1); Công thức (2.2); Mục 2; Mục 2.1']);
  await nap(p, { text: '#set heading(numbering: (..n) => if n.pos().len() == 1 { "Chương " + numbering("1.", ..n) } else { numbering("1.1", ..n) })\n#set math.equation(numbering: "[1]")\n' + than }); bang('mục và mẫu số khác', [await loi(p), await xem()], ['', 'XEM Công thức [1]; Công thức [3]; Chương 2; Mục 2.1']);
});
await trang('bấm mục lục thì trang xem theo', async p => {
  await nap(p, { text: Array.from({ length: 12 }, (_, i) => `= Phần số ${i}\n\n${`Đoạn thứ ${i} của bài này. `.repeat(60)}`).join('\n\n') }); if (!await p.isVisible('#ds-muc')) await p.click('#tab [data-t=muc]');
  await p.mouse.move(1200, 500); await p.mouse.wheel(0, 300); await ngu(300); const y = () => p.evaluate(() => document.querySelector('#xem').scrollTop), a = await y(); await p.locator('#ds-muc a').nth(9).click(); await ngu(1200); xet('trang xem đã cuộn xa', await y() > a + 1500, [a, await y()]);
});
await trang('dán từ Word', async p => {
  const dan = (html, text) => p.evaluate(([h, t]) => { const d = new DataTransfer(); d.setData('text/plain', t); if (h) d.setData('text/html', h); document.querySelector('.cm-content').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, [html, text]), lay = () => p.evaluate(() => __rl.S.lay()), dung = () => p.evaluate(() => __rl.nap({ ...structuredClone(__rl.lay()), text: '' }));
  const w = x => `<html xmlns:w="urn:schemas-microsoft-com:office:word"><body><!--StartFragment-->${x}<!--EndFragment--></body></html>`, ds = (so, s, l = 1) => `<p class=MsoListParagraph style='mso-list:l0 level${l} lfo1'><![if !supportLists]><span style='mso-list:Ignore'>${so}<span>&nbsp;&nbsp; </span></span><![endif]>${s}</p>`;
  await nap(p, { text: '' }); await cho(p, () => dan(w(`<h1>Chương 1. Tổng quan</h1><p class=MsoNormal>Đoạn <b>đậm</b> và <i>nghiêng</i>, V<sub>GS</sub> = 0,5 V, 10<sup>-3</sup>,\n a_b.<o:p></o:p></p><h2>1.1 Bối cảnh</h2>${ds('·', 'ý một')}${ds('o', 'ý con', 2)}${ds('1.', 'số một')}<p class=MsoCaption>Bảng 1: Kết quả</p><table><tr><td><p>Thông số</p></td><td colspan=2><p>Giá trị</p></td></tr><tr><td></td><td>Min</td><td>Max</td></tr><tr><td><p>GBW</p><p>(MHz)</p></td><td>1</td><td>a|b</td></tr></table><p><b>P</b>SRR <a href="https://a.b/c">nguồn</a></p>`), 'Chương 1\n•\tý một\nThông số\tGiá trị'));
  bang('đủ mục, đoạn, kiểu chữ, danh sách, bảng', await lay(), `= Tổng quan\n\nĐoạn *đậm* và _nghiêng_, V#sub[GS] = 0,5 V, 10#super[-3], a\\_b.\n\n== Bối cảnh\n\n- ý một\n  - ý con\n+ số một\n\n#tbl([Kết quả], header: 2, ${BT}\nThông số | Giá trị | \n | Min | Max\nGBW<br>(MHz) | 1 | a\\|b\n${BT}) <tbl-1>\n\n#strong[P]SRR #link("https://a.b/c")[nguồn]`); bang('không lỗi', await loi(p), ''); xet('không mở hộp bảng', !await p.isVisible('#h-bang'));
  await dung(); await dan('', 'Mở đầu\n•\tý một\nThông số\tGiá trị'); bang('chữ thường có vài Tab: dán như chữ', [await p.isVisible('#h-bang'), (await lay()).startsWith('Mở đầu\n•')], [false, true]);
  await dung(); await dan(w('<table><tr><td>A</td><td colspan=2>B</td></tr><tr><td></td><td>x</td><td>y</td></tr><tr><td>1</td><td>2</td><td>3</td></tr></table>'), 'A\tB\n\tx\ty\n1\t2\t3'); bang('chỉ một bảng: mở hộp, giữ ô gộp', [await p.isVisible('#h-bang'), await p.inputValue('#bg-dl'), await p.isChecked('#bg-2')], [true, 'A\tB\t\n\tx\ty\n1\t2\t3', true]); await p.keyboard.press('Escape');
  await dung(); await dan('<b id="docs-internal-guid-1" style="font-weight:normal"><p><span style="font-weight:700">Đậm</span><span> thường</span></p><ul><li><p>mục</p></li></ul></b>', 'Đậm thường'); bang('Google Docs', await lay(), '*Đậm* thường\n\n- mục');
  await dung(); await dan(w('<p>x <img src="file:///a.png"> y</p>'), 'x y'); xet('báo hình không theo được', (await toast(p)).includes('1'), await toast(p));
  await nap(p, { text: '$ $' }); await p.evaluate(() => __rl.S.toi(1)); await dan(w('<p>a_b</p>'), 'a_b'); bang('trong công thức thì dán nguyên chữ', await lay(), '$a_b $');
});
await trang('bảng: tiêu đề hai dòng, không chờm chữ, trang ngang, sửa lại', async p => {
  const o = () => p.evaluate(() => [...document.querySelectorAll('.trang .typst-text')].map(e => { const r = e.getBoundingClientRect(); return { s: (e.querySelector('.tsel') || e).textContent.trim(), x: r.left, r: r.right, y: r.top, d: r.bottom, t: e.closest('.trang').dataset.so }; }).filter(x => x.s));
  const de = d => d.filter(x => !/^(?:\p{Lu}|OUT)$/u.test(x.s.normalize('NFKC'))).flatMap((a, i, d) => d.slice(i + 1).filter(b => a.t === b.t && Math.min(a.r, b.r) - Math.max(a.x, b.x) > .7 && Math.min(a.d, b.d) - Math.max(a.y, b.y) > 3).map(b => a.s + '/' + b.s)), g = (d, s) => d.find(x => x.s === s);
  const rong = `Thông số | Ký hiệu | Điều kiện | Spec | | | Đo | | | Đơn vị | Đánh giá\n | | | Min | Typ | Max | MinD | TypD | MaxD | |\nĐiện áp ra | $V_"OUT"$ | Iout = 1 mA, 25 °C | 1.182 | 1.200 | 1.218 | 1.191 | 1.2006 | 1.209 | V | Đạt\nLoad regulation | ΔV\\_LOAD | 1 mA → 200 mA | | | 10 | 4.1 | 5.2 | 7.7 | mV | Đạt\nUndershoot | V\\_US | 0 → 200 mA, 1 µs | | | 60 | 38 | 44 | *51* | mV | Không đạt`;
  for (const kieu of ['mot', 'hai']) { await nap(p, { text: `#tbl([Kết quả], header: 2, ${BT}\n${rong}\n${BT}) <t>`, meta: { kieu } }); bang(kieu + ': không lỗi', await loi(p), ''); const d = await o();
    if (kieu === 'mot') { bang('không chữ nào đè nhau', de(d), []); bang('từ không bị cắt', ['Undershoot', 'regulation', '1.2006'].filter(x => !d.some(y => y.s.includes(x))), []); const s = g(d, 'Spec'), a = g(d, 'Min'), z = g(d, 'Max'); xet('Spec nằm giữa ba cột', a && z && Math.abs((s.x + s.r) / 2 - (a.x + z.r) / 2) < 14 && s.d <= a.y + 2, JSON.stringify([s, a, z])); xet('ô cao hai dòng nằm giữa', g(d, 'Đơn vị') ? g(d, 'Đơn vị').y > s.y + 1 : true, JSON.stringify(g(d, 'Đơn vị'))); } }
  await nap(p, { text: `#tbl([B], ${BT}\nThông số dài dòng | Giá trị\nA / B và *đậm hai chữ* #sub[x y] | giá \\$5 đến $x + y$ rồi \`mã $ lẻ\` ${'chữ dài thêm '.repeat(9)}\n_a b_ = 3 - 2 | [x] "y z" #link("https://a.b/c")[một link] ${'nữa '.repeat(30)}\n${BT})` }); bang('ô có đủ loại ký hiệu mà bảng phải co', await loi(p), '');
  const nhieu = n => Array.from({ length: 3 }, () => Array.from({ length: n }, (_, i) => 'Undershoot' + i).join(' | ')).join('\n');
  await nap(p, { text: `#tbl([B], ${BT}\n${nhieu(9)}\n${BT})` }); bang('9 cột chữ dài: thu nhỏ vừa trang', [await loi(p), de(await o())], ['', []]);
  await nap(p, { text: `x\n\n#tbl([B], ${BT}\n${nhieu(20)}\n${BT}) <t>` }); xet('20 cột: báo đúng dòng', (await loi(p)).startsWith(NN('Dòng 3: Bảng 1', 'Line 3: Table 1')), await loi(p)); xet('PDF không có dấu soát', !(await p.evaluate(() => __rl.sinh({}).main)).includes('soat: true'));
  // sửa bảng đang có
  await nap(p, { text: `đầu\n\n#tbl([Tên], cols: (2fr, 1fr), ${BT}\nA | B\nx | 1\n${BT}) <t>\n\n@t cuối` }); const lay = () => p.evaluate(() => __rl.S.lay()), toi = s => p.evaluate(s => __rl.S.toi(__rl.S.lay().indexOf(s)), s); await toi('x | 1'); await p.click('[data-l=bang]');
  bang('hộp có sẵn nội dung', [await p.inputValue('#bg-ct'), await p.inputValue('#bg-dl'), await p.isChecked('#bg-ngang')], ['Tên', 'A | B\nx | 1', false]); await p.fill('#bg-dl', 'A\tB\ny_1\t2'); await p.check('#bg-ngang'); await cho(p, () => p.click('#bg-xong'));
  bang('dán đè, giữ nhãn và cols, lên trang ngang', await lay(), `đầu\n\n#landscape[\n#tbl([Tên], cols: (2fr, 1fr), ${BT}\nA | B\ny\\_1 | 2\n${BT}) <t>\n]\n\n@t cuối`); bang('không lỗi', await loi(p), ''); const tl = await p.evaluate(() => [...document.querySelectorAll('.trang')].map(t => t.offsetWidth > t.offsetHeight)); bang('ba trang, trang giữa nằm ngang', tl, [false, true, false]);
  await toi('y\\_1'); await p.click('[data-l=bang]'); await p.uncheck('#bg-ngang'); await cho(p, () => p.click('#bg-xong')); xet('bỏ trang ngang', !(await lay()).includes('landscape')); await p.keyboard.press('Control+z'); xet('hoàn tác được', (await lay()).includes('landscape'));
  await toi('cuối'); await p.click('[data-l=bang]'); bang('ngoài bảng thì hộp trống', await p.inputValue('#bg-dl'), ''); await p.fill('#bg-dl', 'P\tSpec\t\tU\n\tMin\tMax\t\na\t1\t2\tV'); bang('Excel có ô gộp: tự nhận hai dòng tiêu đề', [await p.isChecked('#bg-2'), await p.locator('#bg-xem td[colspan="2"]').count(), await p.locator('#bg-xem td[rowspan="2"]').count()], [true, 1, 2]); await cho(p, () => p.click('#bg-xong')); xet('chèn header: 2', (await lay()).includes(`header: 2, ${BT}\nP | Spec |  | U`), await lay()); bang('không lỗi', await loi(p), '');
  // thả hình vào giữa bảng
  await nap(p, { text: `#tbl([Tên], ${BT}\nA | B\nx | 1\n${BT}) <t>\n\ncuối` }); await cho(p, () => p.evaluate(() => __rl.themHinh(['a', 'b'].map(n => new File(['<svg xmlns="http://www.w3.org/2000/svg" width="20" height="10"><rect width="20" height="10"/></svg>'], n + '.svg')), __rl.S.lay().indexOf('x | 1')))); const t = await lay(); xet('bảng còn nguyên, hình ở sau bảng', t.includes('A | B\nx | 1\n' + BT + ') <t>\n\n#fig("a.svg"') && t.indexOf('"b.svg"') < t.indexOf('cuối') && t.indexOf('"b.svg"') > t.indexOf('"a.svg"'), t); await ngu(300); bang('không lỗi', await loi(p), '');
});

await trang('so bản: duyệt từng chỗ, lấy lại, PDF đánh dấu', async p => {
  const lay = () => p.evaluate(() => __rl.S.lay()), so = async o => { await p.evaluate(([n, s]) => { __mo = n; __dia[n] = s; }, ['cu.report.json', filereport(o)]); await p.click('#so-cu'); await p.click('#hoi-khac'); await p.waitForSelector('#so-dang:not([hidden])'); };
  const hinh = m => ({ type: 'svg', data: `<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="${m}"/></svg>` });
  const bg = (...h) => `#tbl([Kết quả], ${BT}\nA | B\n${h.join('\n')}\n${BT}) <tbl-a>`, cu = ['= Mở đầu <s1>', 'Dòng đo được là 5 mA ở 25 °C, xem @cu-ref-da-xoa.', 'Đoạn này sẽ bị bỏ, có *đậm* và $x_1$ và @s1.', '- một\n- hai', bg('x | 1', 'y | 2', 'z | 3'), '$ a = b $ <eq-1>', '#fig("a.svg", [Sơ đồ]) <f1>', 'Kết luận cũ.'].join('\n\n').replace('@cu-ref-da-xoa', '\\@cu');
  const moi = ['= Mở đầu mới <s1>', 'Dòng đo được là 6 mA ở 25 °C, xem \\@cu.', '- một\n- hai rưỡi\n- ba', bg('x | 1', 'y | 5', 'w | 4', 'z | 3'), '$ a = c $ <eq-1>', '#fig("a.svg", [Sơ đồ đo]) <f1>', '#note[Đoạn thêm, xem @eq-1 và @tbl-a.]', 'Kết luận cũ.'].join('\n\n');
  await nap(p, { text: moi, images: { 'a.svg': hinh('red') }, meta: { title: 'Mới' } }); await p.click('#tab [data-t=so]'); await so({ text: cu, images: { 'a.svg': hinh('blue') }, meta: { title: 'Cũ', kieu: 'mot' } });
  const n = await p.locator('#so-ds a').count(); xet('có danh sách chỗ đổi', n >= 6, n); xet('ô soạn hiện chữ bỏ và nút', await p.locator('.cm-deletedChunk').count() > 0 && await p.locator('.cm-chunkButtons button').first().innerText() === NN('Nhận', 'Accept')); xet('khác tiêu đề, hình', /Mới/.test(await p.innerText('#so-ngoai')) && /a\.svg/.test(await p.innerText('#so-ngoai')), await p.innerText('#so-ngoai'));
  // PDF đánh dấu: dựng được, có cả chữ cũ và chữ mới, không cần tới cách dự phòng
  for (const [kieu, lang] of [['mot', 'vi'], ['hai', 'en'], ['mot', 'ja'], ['isscc', 'en']]) {
    const g = await p.evaluate(async ([c, kieu, lang]) => { const d = __rl.lay(), k = [d.meta.kieu, d.meta.lang], t = d.text; d.meta.kieu = kieu; d.meta.lang = lang; d.text = __rl.hop(c); const s = __rl.sinh({}); d.text = t; [d.meta.kieu, d.meta.lang] = k; return s.main; }, [{ text: cu, images: { 'a.svg': hinh('blue') } }, kieu, lang]);
    const than = g.slice(g.indexOf('\n#show: ') + 1); await p.evaluate(g => { window.__g = g; }, than); const k = await p.evaluate(async ([c, kieu, lang]) => { const d = structuredClone(__rl.lay()); Object.assign(d.meta, { kieu, lang }); d.text = __rl.hop(c); const s = window.__cu ??= []; s.push(d); return d; }, [{ text: cu, images: { 'a.svg': hinh('blue') } }, kieu, lang]);
    const q = await p.context().newPage(); await q.goto(URLT); await q.waitForFunction(() => window.__rl?.sanSang, null, { timeout: 60000 }); await nap(q, { text: k.text, images: k.images, meta: { kieu, lang } }); bang(`đánh dấu ${kieu} ${lang}: không lỗi`, await loi(q), ''); const c = await chu(q);
    if (kieu !== 'isscc') xet(`đánh dấu ${kieu} ${lang}: đủ chữ cũ và mới`, ['Đoạn này sẽ bị bỏ', 'rưỡi', 'Đoạn thêm'].every(x => c.replace(/- /g, '').includes(x) || c.replace(/[\s-]/g, '').includes(x.replace(/\s/g, ''))), c); await q.close();
  }
  const f = await xuat(p, 'pdf').then(() => null, () => null); await p.evaluate(() => { __dia = {}; }); await p.click('#b-pdf'); await p.click('#x-so'); await p.waitForFunction(() => Object.keys(__dia).length, null, { timeout: 30000 }); xet('xuất ra file riêng', (await p.evaluate(() => Object.keys(__dia)))[0].includes(NN('_danh-dau', '_marked')), await p.evaluate(() => Object.keys(__dia))); bang('bài đang mở không đổi', await lay(), moi);
  // bỏ một chỗ, nhận một chỗ, bỏ hết, hoàn tác
  await p.locator('.cm-chunkButtons [name=reject]').first().click(); xet('bỏ: tiêu đề mục về bản cũ', (await lay()).startsWith('= Mở đầu <s1>'), await lay()); const s1 = await lay(); await p.locator('.cm-chunkButtons [name=accept]').first().click(); bang('nhận: chữ giữ nguyên, bớt một chỗ', [await lay() === s1, await p.locator('#so-ds a').count()], [true, n - 2]);
  await p.click('#so-bo'); xet('bỏ hết trả các chỗ chưa nhận về bản cũ', (await lay()).includes('$ a = b $') && !(await lay()).includes('Đoạn thêm')); bang('hết danh sách', await p.locator('#so-ds a').count(), 0); await p.click('.cm-content'); await p.keyboard.press('Control+z'); xet('hoàn tác được', (await lay()).includes('Đoạn thêm')); await p.click('#so-het'); bang('nhận hết', [await p.locator('#so-ds a').count(), (await lay()).includes('Đoạn thêm')], [0, true]);
  await p.locator('#so-ngoai button').first().click(); xet('lấy lại tiêu đề cũ', await p.evaluate(() => __rl.lay().meta.title) === 'Cũ' || (await p.innerText('#so-ngoai')).length > 0); await p.click('#so-thoi'); bang('thôi so', [await p.locator('.cm-deletedChunk').count(), await p.isVisible('#so-cu')], [0, true]);
});
await trang('mở bản người khác sửa thì vẫn lưu vào file của mình', async p => {
  await nap(p, { text: 'Câu một.\n\nCâu hai.', meta: { title: 'T' } }); await p.evaluate(() => { __ten = 'cua-minh.report.json'; }); await p.click('#b-luu'); await p.waitForFunction(() => __dia['cua-minh.report.json']); await p.click('#tab [data-t=so]'); xet('chưa sửa thì không có nút so với lần lưu', !await p.isVisible('#so-dia'));
  await p.evaluate(s => { __mo = 'ban-ho.report.json'; __dia[__mo] = s; }, filereport({ text: 'Câu một đã sửa.\n\nCâu hai.' })); await p.click('#so-cu'); await p.click('#hoi-co'); await p.waitForSelector('#so-dang:not([hidden])'); bang('đang mở bản của họ, một chỗ khác', [await p.evaluate(() => __rl.S.lay()), await p.locator('#so-ds a').count(), await p.innerText('#ten-file')], ['Câu một đã sửa.\n\nCâu hai.', 1, 'cua-minh.report.json']);
  await p.click('#b-luu'); await p.waitForFunction(() => __dia['cua-minh.report.json'].includes('đã sửa')); await p.click('#so-thoi'); await p.click('.cm-content'); await p.keyboard.type('Z'); await p.waitForSelector('#so-dia:visible', { timeout: 3000 }).catch(() => {}); xet('sửa rồi thì so được với lần lưu', await p.isVisible('#so-dia')); await p.click('#so-dia'); await p.waitForSelector('#so-dang:not([hidden])'); bang('thấy chỗ vừa gõ', await p.locator('#so-ds a').count(), 1);
  await nap(p, { text: 'bài khác' }); xet('mở bài khác thì thôi so', await p.isHidden('#so-dang'));
});

await trang('review: sửa, góp ý, lưu, mở lại, duyệt, kết thúc', async p => {
  const lay = () => p.evaluate(() => __rl.S.lay()), D = () => p.evaluate(() => __rl.lay().review), dem = () => p.locator('#so-ds a').count(), chon = (a, b) => p.evaluate(([a, b]) => __rl.S.toi(a, b), [a, b]), luu = async ten => { await p.evaluate(t => { __ten = t; delete __dia[t]; }, ten); await p.click('#b-luu'); await p.waitForFunction(t => __dia[t], ten); return p.evaluate(t => __dia[t], ten); };
  await nap(p, { text: 'Dòng đo là 5 mA.\n\nCâu hai giữ nguyên.\n\nCâu ba.', meta: { title: 'T' } }); await p.click('#tab [data-t=so]'); xet('chưa review thì không có nút góp ý', await p.isHidden('#cu [data-l=gopy]'));
  await p.fill('#rv-ten', ''); await p.click('#rv-bat'); xet('chưa có tên thì chưa bắt đầu', !await D()); await p.fill('#rv-ten', 'An'); await p.click('#rv-bat'); xet('đã bắt đầu', (await D())?.reviewers[0] === 'An' && await p.isVisible('#cu [data-l=gopy]') && await p.isHidden('#so-chon'));
  await p.evaluate(() => __rl.S.thay(11, 12, '6')); await p.waitForFunction(() => document.querySelectorAll('#so-ds a').length === 1); bang('đang gõ thì không hiện chữ cũ', await p.locator('.cm-deletedChunk').count(), 0);
  await chon(18, 25); await p.keyboard.press('Control+Alt+m'); await p.fill('#rv-viet textarea', 'Nói rõ hơn?'); await p.keyboard.press('Control+Enter'); bang('có thẻ và nền vàng', [await p.locator('#rv-ds .gy').count(), await p.locator('.cm-gopy').innerText()], [1, 'Câu hai']);
  await p.evaluate(() => __rl.S.thay(0, 0, 'A ')); const s = await luu('gui.report.json'); xet('file giữ bản gốc, góp ý', JSON.parse(s).review.base.text.includes('5 mA') && JSON.parse(s).review.comments[0].start === 20, s.slice(-600));
  await nap(p, { text: 'khác' }); xet('bài khác không dính review', await p.isHidden('#rv-dang') && !await p.locator('.cm-gopy').count()); const mo = async () => { const n = await p.evaluate(() => __rl.lan); await p.evaluate(s => { __rl.themHinh([new File([s], 'gui.report.json')]); }, s); await ngu(200); if (await p.isVisible('#hoi-khac')) await p.click('#hoi-khac'); await p.waitForFunction(n => __rl.lan > n, n); };
  await mo(); bang('người góp ý mở lại: thấy chỗ mình sửa, có nút trả lại', [await dem(), await p.locator('.cm-chunkButtons button:visible').innerText(), await p.isHidden('#rv-ket')], [1, NN('Trả lại', 'Undo change'), true]);
  await p.locator('.cm-chunkButtons [name=reject]').click(); xet('trả lại chữ cũ', (await lay()).startsWith('Dòng đo là 5 mA.')); await p.click('.cm-content'); await p.keyboard.press('Control+z'); xet('hoàn tác', (await lay()).startsWith('A Dòng đo là 6'));
  await p.click('#rv-doi'); await p.fill('#rv-ten', 'Bình'); await mo(); bang('người khác mở cũng chỉ góp ý, bấm duyệt mới có nút nhận và kết thúc', [await p.isHidden('#rv-ket'), await p.locator('.cm-chunkButtons [name=accept]').isVisible()], [true, false]); await p.click('#rv-duyet'); xet('đang duyệt', await p.isVisible('#rv-ket') && await p.isVisible('#so-nut')); await p.locator('#rv-ds button').first().click(); await p.fill('#rv-ds textarea', 'Đã sửa'); await p.click('#rv-ds .viet .chinh'); bang('trả lời', (await D()).comments[0].replies.map(x => x.author + x.text), ['BìnhĐã sửa']); bang('không sửa, xoá được góp ý của người khác', await p.locator('#rv-ds .tron').count(), 0);
  await p.locator('.cm-chunkButtons [name=accept]').click(); bang('nhận xong hết chỗ', [await dem(), (await D()).accepted], [0, await lay()]); await p.evaluate(() => __rl.S.thay(0, 2, '')); const s2 = await luu('gui.report.json'); xet('chỗ đã nhận vẫn nhớ sau khi mở lại', JSON.parse(s2).review.accepted.startsWith('A ')); await p.uncheck('#rv-hien'); bang('tắt chữ cũ, danh sách vẫn đúng', [await p.locator('.cm-deletedChunk').count(), await dem()], [0, 1]);
  await p.locator('.cm-gopy').click(); xet('bấm chữ vàng thì tới thẻ', await p.locator('#rv-ds .nhay').count() === 1); await p.locator('#rv-ds .gy > .hang button').nth(1).click(); bang('xong thì hết nền vàng', await p.locator('.cm-gopy').count(), 0);
  const chu = await lay(); await p.click('#rv-ket'); await p.click('#hoi-co'); await p.waitForSelector('#rv-dang', { state: 'hidden' }); bang('kết thúc: chữ giữ nguyên, file sạch', [await lay(), await D() ?? null], [chu, null]); xet('file lưu không còn review', !('review' in JSON.parse(await luu('gui.report.json')))); 
});
await trang('mở bản có review vào file của mình', async p => {
  await nap(p, { text: 'Một.\n\nHai.', meta: { title: 'T' } }); await p.evaluate(() => { __ten = 'toi.report.json'; }); await p.click('#b-luu'); await p.waitForFunction(() => __dia['toi.report.json']); await p.click('#tab [data-t=so]');
  const ho = { ...JSON.parse(filereport({ text: 'Một sửa.\n\nHai.' })), review: { started: '2026-12-27T00:00:00Z', reviewers: ['An'], base: { text: 'Một.', meta: {}, refs: [], images: {}, imageNames: [] }, comments: [{ id: 'a', author: 'An', date: '', start: 0, end: 7, quote: 'Một sửa', text: 'Hỏi', resolved: false, replies: [] }] } };
  await p.evaluate(s => { __mo = 'ho.report.json'; __dia[__mo] = s; }, JSON.stringify(ho)); await p.click('#so-cu'); await p.click('#hoi-co'); await p.waitForSelector('#rv-ds .gy'); xet('mở để duyệt thì có nút nhận', await p.locator('.cm-chunkButtons [name=accept]').isVisible()); bang('so với bản của mình, vẫn là file của mình', [await p.locator('#so-ds a').count(), await p.innerText('#ten-file'), await p.evaluate(() => __rl.lay().review.base.text)], [1, 'toi.report.json', 'Một.\n\nHai.']);
});

await trang('hộp hỏi: lỡ nhấn Enter không mất bài', async p => {
  await nap(p, { text: 'x' }); await p.click('.cm-content'); await p.keyboard.type('QUY '); await p.evaluate(() => { __ten = 'a.report.json'; }); const moi = async () => { await p.click('#b-moi'); await p.locator('#moi-ds button').first().click(); await p.waitForSelector('#h-hoi[open]'); };
  await moi(); await p.keyboard.press('Escape'); await ngu(200); xet('Esc: ở lại', (await p.evaluate(() => __rl.S.lay())).includes('QUY')); await moi(); await p.keyboard.press('Enter'); await p.waitForFunction(() => __dia['a.report.json']?.includes('QUY')); await p.waitForFunction(() => __rl.S.lay() === ''); xet('Enter: lưu rồi mới mở bài khác', true);
  bang('report mới: con trỏ ở ô Tiêu đề', await p.evaluate(() => document.activeElement.name), 'title'); await nap(p, { text: 'x', images: { 'a.svg': { type: 'svg', data: '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>' } } }); await p.evaluate(() => { __rl.S.thay(0, 1, '#fig("a.svg", [T])'); }); await p.click('#tab [data-t=hinh]'); await p.locator('#ds-hinh .xoa').click(); await p.keyboard.press('Enter'); await ngu(200); xet('xoá: Enter không xoá', await p.evaluate(() => !!__rl.lay().images['a.svg']));
});
await trang('trả lại một chỗ thì góp ý cùng đoạn không lan ra', async p => {
  await nap(p, { text: 'Một hai ba bốn năm sáu bảy.\n\nĐoạn sau.' }); await p.click('#tab [data-t=so]'); await p.fill('#rv-ten', 'An'); await p.click('#rv-bat'); await p.evaluate(() => __rl.S.toi(4, 7)); await p.click('#cu [data-l=gopy]'); await p.fill('#rv-viet textarea', 'gì'); await p.click('#rv-viet .chinh'); await p.evaluate(() => __rl.S.thay(18, 21, 'SAU')); await p.check('#rv-hien');
  const q = () => p.evaluate(() => [__rl.lay().review.comments[0].quote, document.querySelector('.cm-gopy')?.innerText]); await p.locator('.cm-chunkButtons [name=reject]').click(); await ngu(100); bang('trả lại', await q(), ['hai', 'hai']); await p.click('.cm-content'); await p.keyboard.press('Control+z'); await ngu(100); bang('hoàn tác', await q(), ['hai', 'hai']);
  await p.evaluate(() => __rl.S.thay(3, 7, '')); await p.keyboard.press('Control+z'); await ngu(100); bang('xoá cả cụm rồi hoàn tác', await q(), ['hai', 'hai']);
  xet('nút có chữ khi bảng đang mở', await p.isVisible('#cu [data-l=gopy] span')); for (const w of [1024, 1150, 1366, 1700, 1920, 1921, 1367, 1025]) { if (w === 1921) await p.click('#b-dong'); await p.setViewportSize({ width: w, height: 768 }); await ngu(80); const t = await p.evaluate(() => { const a = document.querySelector('#cu'), o = [...a.children].filter(x => x.offsetWidth).at(-1); return Math.round(o.getBoundingClientRect().right - a.getBoundingClientRect().right); }); xet(`thanh công cụ vừa ở ${w}`, t <= 0, t); }
});

await trang('đang chọn trong danh sách gợi ý thì chưa báo lỗi', async p => {
  await nap(p, { text: '= Mục một <sec-a>\n\nMột.' }); const cu = () => p.evaluate(() => [document.querySelector('#xem').classList.contains('cu'), !document.querySelector('#loi').hidden]), mo = () => p.isVisible('.cm-tooltip-autocomplete'); await p.click('.cm-content'); await p.keyboard.press('Control+End');
  await p.keyboard.type(' Xem @se', { delay: 30 }); await p.waitForSelector('.cm-tooltip-autocomplete'); await ngu(1500); bang('dừng ở danh sách', [await mo(), ...await cu()], [true, false, false]);
  await cho(p, () => p.keyboard.press('Enter')); await ngu(600); bang('chọn xong', [await p.evaluate(() => __rl.S.lay().endsWith('Xem @sec-a')), ...await cu()], [true, false, false]);
  await p.keyboard.type(', @se', { delay: 30 }); await p.waitForSelector('.cm-tooltip-autocomplete'); await ngu(1200); bang('lại dừng', await cu(), [false, false]); await p.keyboard.press('Escape'); await ngu(1200); bang('đóng danh sách mà chưa chọn thì báo lỗi, trang vẫn vẽ', [await mo(), ...await cu()], [false, false, true]);
  await p.keyboard.type('c-a'); await ngu(1200); bang('gõ nốt bằng tay thì hết lỗi', await cu(), [false, false]); await p.keyboard.type(' @zz', { delay: 30 }); await ngu(1200); bang('không có gì để chọn thì báo ngay, trang vẫn vẽ', await cu(), [false, true]);
});
await trang('mở lại chính file đang sửa, chọn Lưu', async p => {
  await nap(p, { text: 'cu' }); await p.evaluate(() => { __ten = __mo = 'a.report.json'; }); await p.click('#b-luu'); await p.waitForFunction(() => __dia['a.report.json']); await p.evaluate(() => __rl.S.thay(0, 2, 'MOI'));
  await cho(p, async () => { await p.click('#b-mo'); await p.waitForSelector('#h-hoi[open]'); await p.keyboard.press('Enter'); }); bang('chữ trên màn hình là bản vừa lưu', [await p.evaluate(() => __rl.S.lay()), await p.evaluate(() => JSON.parse(__dia['a.report.json']).text)], ['MOI', 'MOI']);
  await p.evaluate(() => __rl.S.thay(0, 3, 'BO')); await cho(p, async () => { await p.click('#b-mo'); await p.click('#hoi-khac'); }); bang('Không lưu: về bản trên đĩa', await p.evaluate(() => __rl.S.lay()), 'MOI');
});
await trang('luận văn: số trang, số theo chương, thứ tự các phần', async p => {
  const SVG = { 'a.svg': { type: 'svg', data: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="80"/>' } }, refs = [{ key: 'r1', type: 'web', url: 'https://a.b', title: 'TrangW', author: '', date: '' }], tr = async () => (await p.evaluate(() => [...document.querySelectorAll('.trang')].map(t => [...t.querySelectorAll('.typst-text')].map(e => (e.querySelector('.tsel') || e).textContent).join(' ')))).map(x => x.replace(/[\s\u00a0]+/g, ' ').trim());
  const text = '= Loi cam doan\n\nx\n\n= Mo dau <c1>\n\n== Con <s1>\n\nXem @c1, @s1, @f1, @f2, @t2, @e2, @pl, @f3, @r1.\n\n#fig("a.svg", [Hinh mot]) <f1>\n\n= Hai\n\n#fig("a.svg", [Hinh hai]) <f2>\n\n#tbl([Bang], ' + BT + '\nA | B\n1 | 2\n' + BT + ') <t2>\n\n$ V = I R $ <e2>\n\n#appendix\n\n= Them <pl>\n\n#fig("a.svg", [Hinh ba]) <f3>\n';
  const LV = { kieu: 'luan', bia: true, mucLuc: true, dsHinh: true, title: 'DETAI', truong: 'TRUONGX', mssv: '20201', gvhd: 'THAYB' };
  for (const [lang, so] of [['vi', ['Chương 1', 'Mục 1.1', 'Hình 1.1', 'Hình 2.1', 'Bảng 2.1', 'Công thức (2.1)', 'Phụ lục A', 'Hình A.1', '[1]']], ['en', ['Chapter 1', 'Section 1.1', 'Fig. 1.1', 'Fig. 2.1', 'Table 2.1', '(2.1)', 'Appendix A', 'Fig. A.1', '[1]']], ['ja', ['第1章', '1.1', '図1.1', '図2.1', '表2.1', '(2.1)', '付録A', '図A.1', '[1]']]]) {
    await nap(p, { text, refs, images: SVG, meta: { ...LV, lang } }); bang('không lỗi ' + lang, await loi(p), ''); const T = await tr(), cau = T.find(x => x.includes('Xem ')) || '', i = T.findIndex(x => x.includes('TrangW') && !x.includes('Xem '));
    bang('bìa đủ thông tin ' + lang, ['DETAI', 'TRUONGX', '20201', 'THAYB'].filter(x => !T[0].includes(x)), []); bang('số trong câu ' + lang, so.filter(x => !cau.replace(/ /g, '').includes(x.replace(/ /g, ''))), []);
    bang('số trang ' + lang, T.map(x => x.split(' ').at(-1)).slice(1, -4).concat(T.slice(-4).map(x => x.split(' ').at(-1))).filter(x => !/^([ivx]+|\d+)$/.test(x)), []); xet('trang ii rồi 1 ' + lang, / ii$/.test(T[1]) && / 1$/.test(cau), [T[1], cau]); xet('tham khảo trước phụ lục ' + lang, i > 0 && i === T.length - 2, T);
  }
  xet('Loi cam doan không thành chương', !/Chương 1\.? Loi/.test((await tr()).join(' ')));
  await nap(p, { text: '= A\n\nx @r1\n\n#references\n\n= B', refs, meta: { ...LV } }); let T = await tr(); xet('tự đặt chỗ danh sách', T.findIndex(x => x.includes('TrangW')) < T.length - 1 && T.filter(x => x.includes('TrangW')).length === 1, T);
  for (const [kieu, lang] of [['mot', 'vi'], ['hai', 'en']]) { await nap(p, { text: '= A\n\nx @r1\n\n#references\n\n= CUOI', refs, meta: { kieu, lang } }); const c = await chu(p); bang('không lỗi ' + kieu, await loi(p), ''); xet('#references ở bố cục ' + kieu, c.indexOf('TrangW') > 0 && c.indexOf('TrangW') < c.search(/CUOI|C UOI/) && c.split('TrangW').length === 2, c); }
});
await trang('kiểu trích dẫn: APA, IEEE, số nhỏ phía trên', async p => {
  const B = (key, loai, f) => ({ key, type: 'bib', loai, f }), refs = [B('ng', 'article', { author: 'Nguyễn Văn An and Trần Thị Bình', title: 'Do 50% & hon', journal: 'TCKH', volume: '12', number: '3', pages: '45--52', year: '2021', doi: '10.1000/abc_1' }), B('rz', 'book', { author: 'Razavi, Behzad', title: 'CMOS', publisher: 'McG', year: '2017', edition: '2' }), B('mi', 'misc', { author: 'Bai, S.', title: 'TCN', year: '2018' }), B('xau', 'patent', { title: 'Bang # $x$ C_1', year: 'n.d.', month: '13' }), { key: 'w', type: 'web', title: 'TrangW', author: 'TI', url: 'https://ti.com/a_b?x=1&y=2', date: '5/1/2026' }, { key: 'nb', type: 'noibo', title: 'BienBan', author: 'NhomA', no: 'R-1', url: 'file://srv1/BIMAT2', date: '2025-02-03' }];
  const mo = (trich, lang, kieu = 'mot') => nap(p, { text: 'Mot @rz, hai @ng[tr. 5], @mi @xau @w @nb het.', refs, meta: { trich, lang, kieu } }), gon = async () => (await chu(p)).replace(/ /g, '');
  for (const [lang, kieu, a, c] of [['vi', 'mot', '(Nguyễn&Trần,2021,tr.5)', 'ấnbản2'], ['en', 'hai', '(Nguyễn&Trần,2021,tr.5)', '2nded.'], ['ja', 'mot', '(Nguyễn&Trần,2021,tr.5)', '2nded.']]) {
    await mo('apa', lang, kieu); const x = await gon(); bang('APA không lỗi ' + lang, await loi(p), ''); xet('trong câu ' + lang, x.includes(a) && x.includes('(Razavi,2017)'), x); xet('danh sách theo tên, năm trong ngoặc ' + lang, x.indexOf('Bai,S.(2018).') > 0 && x.indexOf('Bai,S.(2018).') < x.indexOf('Nguyễn,V.A.,&Trần,T.B.(2021).') && x.indexOf('Nguyễn,V.A.') < x.indexOf('Razavi,B.(2017)') && x.includes(c), x); xet('đủ mục ' + lang, ['TrangW', 'BienBan', 'R-1', '10.1000/abc_1'].every(k => x.includes(k)), x);
  }
  const n = chuoiPDF(bung(Object.values(await xuat(p, 'ngoai'))[0])); bang('PDF gửi ngoài không lộ link nội bộ', n.match(/BIMAT\d|srv1/g), null);
  await mo('mu', 'ja'); let x = await gon(); bang('số trên không lỗi', await loi(p), ''); xet('1) 2)', x.includes('Mot1),hai2)') && /1\)B\.Razavi/.test(x) && !x.includes('[1]'), x); await mo('ieee', 'vi'); x = await gon(); xet('IEEE ở bố cục 1 cột', x.includes('[1]B.Razavi,CMOS,2ed.McG,2017.'), x);
  await nap(p, { text: 'a @khongco', refs, meta: { trich: 'apa' } }); xet('tên không có vẫn báo', /khongco/.test(await loi(p)), await loi(p)); await p.click('#tab [data-t=tk]'); await cho(p, () => p.selectOption('#tk-kieu', 'mu')); bang('chọn trong tab Tham khảo', await p.evaluate(() => __rl.lay().meta.trich), 'mu');
});
await trang('công thức LaTeX đổi xong dựng được', async p => {
  for (const s of ['\\boxed{x = 5}', '\\qty{3.3}{\\volt\\per\\micro\\second}', '\\ce{2H2 + O2 -> 2H2O}', '\\ce{SO4^{2-}}', '\\iiint f \\Longrightarrow b', 'x \\not\\in A', 'A \\xrightarrow{t} B', '\\left[\\begin{array}{cc|c} 1 & 2 & 3 \\\\ 4 & 5 & 6 \\end{array}\\right]', '\\begin{array}{c|c|c} 1 & 2 & 3 \\end{array}']) { await nap(p, { text: '$ ' + latexSangTypst(s).typst + ' $' }); bang(s, await loi(p), ''); }
  await p.click('.cm-content'); await p.keyboard.press('Control+m'); await p.waitForSelector('#h-ct[open]'); await ngu(300); await p.fill('#ct-latex', '\\boxed{x \\tag{2.1}}'); await ngu(900); bang('xem trước trong hộp công thức', [await p.locator('#h-ct svg.typst-doc').count(), NN(/Chưa hiểu: .*tag/, /tag/).test(await p.innerText('#h-ct'))], [1, true]); await p.keyboard.press('Escape');
  await nap(p, { text: '#tbl([c], ' + BT + '\na | b\n$ boxed(x) $ | #khong\n' + BT + ')' }); xet('ô có boxed không bị báo nhầm', NN(/cột 2/, /column 2/).test(await loi(p)) && !NN(/cột 1/, /column 1/).test(await loi(p)), await loi(p)); await nap(p, { text: '#tbl([c], ' + BT + '\na | b\n$ x_1 $ | #khong\n' + BT + ')' }); xet('công thức thường trong ô cũng không bị báo nhầm', !NN(/cột 1/, /column 1/).test(await loi(p)), await loi(p));
  const SVG = { type: 'svg', data: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="#9cf"/></svg>' }; await nap(p, { text: 'x #img("a.svg", h: 5mm) y\n\n#tbl([c], ' + BT + '\na | b\n#img("a.svg") | $ boxed(x) $\n' + BT + ')', images: { 'a.svg': SVG } }); bang('hình trong ô', [await loi(p), await p.locator('.trang image').count()], ['', 2]);
  await nap(p, { text: '#tbl([c], ' + BT + '\na | b\n#img("thieu.svg") | 1\n' + BT + ')', images: {} }); xet('hình trong ô mà thiếu thì báo tên', /thieu\.svg/.test(await loi(p)), await loi(p));
});
await trang('luận văn: ô nhập và lề', async p => {
  await nap(p, { text: '= A\n\n' + 'chu '.repeat(400), meta: { kieu: 'mot' } }); await p.click('#tab [data-t=tin]'); xet('bố cục khác không có nhóm này', await p.isHidden('#n-luan')); await cho(p, () => p.selectOption('[name=kieu]', 'luan')); xet('có nhóm Luận văn, bìa tự bật', await p.isChecked('[name=bia]') && await p.isVisible('#n-luan') && await p.isVisible('#o-bia') && await p.isHidden('#o-khung'));
  bang('lề mặc định', await p.evaluate(() => [...document.querySelectorAll('#o-le input')].map(e => e.value)), ['3.5', '2', '3.5', '3']); await cho(p, () => p.locator('#o-le input').first().fill('4.2')); await cho(p, () => p.selectOption('[name=coChu]', '14'));
  const m = await p.evaluate(() => __rl.lay().meta); bang('lưu theo mm và pt', [m.le, m.coChu, m.gian], [[42, 20, 35, 30], 14, null]); const x = await p.evaluate(() => { const t = [...document.querySelectorAll('.trang')].at(-1), r = t.getBoundingClientRect(); return Math.min(...[...t.querySelectorAll('.typst-text')].map(e => e.getBoundingClientRect().left - r.left)) / r.width * 210; }); xet('lề trái trên trang là 42 mm', Math.abs(x - 42) < 1.5, x);
  await p.locator('#o-le input').first().fill(''); bang('ô trống thì giữ lề cũ', await p.evaluate(() => __rl.lay().meta.le[0]), 42); await cho(p, () => p.selectOption('[name=kieu]', 'mot')); bang('đổi lại 1 cột', await loi(p), '');
});
await trang('khối mới: mã có số, phụ lục, mục và công thức không số', async p => {
  await nap(p, { text: '= Mot\n\n#unnumbered[Loi cam on]\n\n#nonum[$ a = b $]\n\n$ c = d $ <eq-c>\n\n#code([Vong lap], ' + BT + 'c\nint x;\n' + BT + ') <ma-x>\n\nXem @ma-x, @eq-c, @sec-p, @sec-q.\n\n#warning[nong]\n\n#appendix\n\n= Phan them <sec-p>\n\n== Con <sec-q>', meta: { mucLuc: true } }); const c = await chu(p); bang('không lỗi', await loi(p), '');
  xet('mã có số', /Mã 1\. Vong lap/.test(c) && /Xem Mã 1/.test(c), c); xet('chỉ công thức sau có số (1)', (c.match(/\(1\)/g) || []).length === 2, c); xet('phụ lục', /Phụ lục A ?Phan them/.test(c) && /Phụ lục A , Mục A\.1|Phụ lục A, Mục A\.1/.test(c), c); xet('mục không số', !/2\. ?Loi cam on/.test(c)); xet('cảnh báo', /Cảnh báo ?nong/.test(c), c);
  for (const lang of ['en', 'ja']) { await nap(p, { text: '#appendix\n\n= A <s>\n\n@s\n\n#code([c], ' + BT + '\nx\n' + BT + ') <k>\n\n@k #warning[w]', meta: { lang } }); bang('không lỗi ' + lang, await loi(p), ''); xet(lang, (lang === 'en' ? /Appendix A[\s\S]*Listing 1/ : /付録 ?A[\s\S]*リスト ?1/).test(await chu(p)), await chu(p)); }
  for (const kieu of ['hai', 'isscc']) { await nap(p, { text: 'a\n\n#code([c], ' + BT + '\nx\n' + BT + ') <k>\n\n@k\n\n#appendix\n\n= B', meta: { kieu, lang: 'en' } }); bang('không lỗi ' + kieu, await loi(p), ''); }
});
await trang('bảng: tô màu kết quả, căn cột', async p => {
  const t = (o = '') => '#tbl([c], ' + BT + '\nMuc | Ket qua\nPass filter | PASS\nB | *Không đạt*\nC | TBD\n' + BT + o + ')', mau = () => p.evaluate(() => [...new Set([...document.querySelectorAll('.trang [fill]')].map(e => e.getAttribute('fill')))].filter(x => /^#(1a7f37|b42318|b45309)$/.test(x)).sort());
  await nap(p, { text: t() }); bang('mặc định không tô', await mau(), []); await nap(p, { text: t(', mark: true') }); bang('ba màu', await mau(), ['#1a7f37', '#b42318', '#b45309']); bang('không lỗi', await loi(p), ''); await nap(p, { text: t(', align: "rc"') }); bang('căn cột', await loi(p), ''); await nap(p, { text: t(', align: (left, center)') }); bang('căn kiểu Typst', await loi(p), '');
  await nap(p, { text: t() }); await p.evaluate(() => { __rl.S.v.focus(); __rl.S.v.dispatch({ selection: { anchor: 20 } }); }); await p.click('[data-l=bang]'); await p.check('#bg-mau'); await cho(p, () => p.click('#bg-xong')); bang('ô chọn trong hộp Bảng', await p.evaluate(() => __rl.S.lay()), t(', mark: true')); await p.evaluate(() => __rl.S.v.dispatch({ selection: { anchor: 20 } })); await p.click('[data-l=bang]'); bang('mở lại vẫn chọn', await p.isChecked('#bg-mau'), true); await p.uncheck('#bg-mau'); await cho(p, () => p.click('#bg-xong')); xet('bỏ chọn', /mark: false/.test(await p.evaluate(() => __rl.S.lay())));
});
await trang('mở bài khác trong lúc đang dựng: không mất nét chữ', async p => {
  await nap(p, { text: 'x' }); await p.evaluate(() => { __chamD = 600; __rl.S.chen('ΩЖ'); }); await ngu(700); await nap(p, { text: 'ΩЖ' }); await ngu(300);
  const thieu = await p.evaluate(() => [...document.querySelectorAll('.trang use')].filter(u => /Ω/.test(u.closest('.typst-text')?.textContent)).map(u => (u.getAttribute('href') || u.getAttribute('xlink:href')).slice(1)).filter(id => !document.getElementById(id))); bang('nét nào cũng có (dấu cách không có nét)', thieu, []);
});
await trang('thiếu hình, tên lạ: phần còn lại vẫn hiện', async p => {
  await nap(p, { text: 'DAU BAI\n\n#fig("khong co.png", [c]) <fig-a>\n\nxem @fig-b\n\nCUOI BAI' }); const c = await chu(p), l = await loi(p); xet('vẫn thấy đầu và cuối bài', /DAU BAI/.test(c) && /CUOI BAI/.test(c), c); xet('báo cả hai chỗ', /khong co\.png/.test(l) && /fig-b/.test(l), l);
  await p.click('#b-pdf'); await p.click('[data-x=pdf]'); await ngu(500); xet('chưa cho xuất', NN(/Còn lỗi/, /error/i).test(await toast(p)), await toast(p));
  await cho(p, () => p.evaluate(() => __rl.themHinh([new File(['<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>'], 'khong co.svg')]))); xet('hình khác tên thì chèn thêm', (await p.evaluate(() => __rl.S.lay())).match(/#fig\(/g).length === 2);
  await nap(p, { text: '#fig("b.svg", [c]) <fig-a>' }); await cho(p, () => thaFile(p, 'b.svg', '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>')); bang('kéo đúng hình đang thiếu: không chèn thêm', [(await p.evaluate(() => __rl.S.lay())).match(/#fig\(/g).length, await loi(p)], [1, '']);
  await nap(p, { text: 'A #fig("x.png", [c])', meta: { kieu: 'isscc' } }); xet('ISSCC cũng báo', /x\.png/.test(await loi(p)), await loi(p));
});
await trang('lỗi trong ô bảng chỉ đúng ô', async p => { await nap(p, { text: 'a\n\n#tbl([c], ' + BT + '\nTen | So\nA | #khonco(1)\n' + BT + ')' }); xet('hàng 2, cột 2', NN(/Bảng 1, hàng 2, cột 2/, /Table 1, row 2, column 2/).test(await loi(p)), await loi(p)); });
await trang('công thức LaTeX: một nút là đúng', async p => {
  await nap(p, { text: 'Hệ số $\\beta$ và $V_{th}$.' }); xet('có báo', /LaTeX/.test(await loi(p)), await loi(p)); for (let i = 0; i < 2; i++) await cho(p, () => p.click('#loi button')); bang('đã đổi', [await p.evaluate(() => __rl.S.lay()), await loi(p)], ['Hệ số $beta$ và $V_"th"$.', '']);
});
await trang('dán Markdown, thả CSV và BibTeX', async p => {
  const dan = s => p.evaluate(s => { const d = new DataTransfer(); d.setData('text/plain', s); __rl.S.v.contentDOM.dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); }, s), lay = () => p.evaluate(() => __rl.S.lay());
  await nap(p, { text: '' }); await p.evaluate(() => __rl.S.v.focus()); await dan('# Ten\n\nmot **hai**'); bang('dán đúng như chép', await lay(), '# Ten\n\nmot **hai**'); bang('có mời đổi', await p.locator('#moi-lam').isVisible(), true); await p.click('#ml-lam'); bang('đổi', await lay(), '= Ten\n\nmot *hai*'); await p.evaluate(() => __rl.S.v.focus()); await p.keyboard.press('Control+z'); bang('một lần Ctrl+Z là về', await lay(), '# Ten\n\nmot **hai**');
  await dan('chu thuong'); bang('chữ thường thì không mời', await p.locator('#moi-lam').isVisible(), false);
  await thaFile(p, 'do.csv', 'a,b\n1,2'); await ngu(300); bang('CSV mở hộp bảng', [await p.locator('#h-bang').isVisible(), await p.inputValue('#bg-dl')], [true, 'a\tb\n1\t2']); await p.click('#h-bang .dau-hop [data-dong]');
  await thaFile(p, 'r.bib', '@article{k, title={T}}'); await ngu(300); bang('bib mở hộp BibTeX', [await p.locator('#h-bib').isVisible(), await p.inputValue('#bib-dl')], [true, '@article{k, title={T}}']);
});
await trang('ảnh chụp to: mời thu nhỏ; biểu tượng màu vẫn in ra', async p => {
  await nap(p, { text: '' }); await cho(p, () => p.evaluate(async () => { const c = new OffscreenCanvas(3600, 2700), g = c.getContext('2d'), d = g.createImageData(3600, 2700); for (let i = 0; i < d.data.length; i++) d.data[i] = i % 4 === 3 ? 255 : Math.random() * 256; g.putImageData(d, 0, 0); await __rl.themHinh([new File([await c.convertToBlob({ type: 'image/jpeg', quality: .9 })], 'anh.jpg')]); }));
  const n0 = await p.evaluate(() => __rl.lay().images['anh.jpg'].data.length); bang('có mời', await p.locator('#moi-lam').isVisible(), true); await cho(p, () => p.click('#ml-lam')); const n1 = await p.evaluate(() => __rl.lay().images['anh.jpg'].data.length); xet('nhẹ hơn', n1 < n0 * .7, [n0, n1]); bang('không lỗi', await loi(p), '');
  await nap(p, { text: '✅ xong ❌ hỏng 🟢 🔴 ⚠️ nóng\n\n#tbl([c], ' + BT + '\na | b\n✅ | 🟡\n' + BT + ')' }); const c = await chu(p); bang('không lỗi', await loi(p), ''); xet('ký tự có trong font', /☑ ?xong ?✗ ?hỏng ?● ?● ?⚠ ?nóng/.test(c.replace(/ +/g, ' ')) && !/[✅❌🟢🔴🟡\ufe0f]/u.test(c), c);
});
await trang('phím trong danh sách, đậm bấm hai lần', async p => {
  const lay = () => p.evaluate(() => __rl.S.lay()), dat = async (t, a, c = a) => { await nap(p, { text: t }); await p.evaluate(([a, c]) => { __rl.S.v.focus(); __rl.S.v.dispatch({ selection: { anchor: a, head: c } }); }, [a, c]); };
  await dat('- mot', 5); await p.keyboard.press('Enter'); await p.keyboard.type('hai'); await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await p.keyboard.type('x'); bang('gạch đầu dòng', await lay(), '- mot\n- hai\nx'); await dat('1. mot', 6); await p.keyboard.press('Enter'); bang('số tăng', await lay(), '1. mot\n2. ');
  await dat('mot', 3); await p.keyboard.press('Shift+Enter'); await p.keyboard.type('hai'); bang('Shift+Enter', await lay(), 'mot \\\nhai'); await dat('mot hai', 4, 7); await p.keyboard.press('Control+b'); bang('đậm', await lay(), 'mot *hai*'); await p.keyboard.press('Control+b'); bang('bỏ đậm', await lay(), 'mot hai');
  await dat('', 0); await p.keyboard.type('Ngon ngu C#'); await ngu(400); bang('C# không mở danh sách lệnh', await p.locator('.cm-tooltip-autocomplete').count(), 0);
});
await trang('mã dài hơn một trang, trích dẫn kèm số trang', async p => {
  await nap(p, { text: '#figure([\n' + BT + '\n' + Array.from({ length: 90 }, (_, i) => 'dong' + i).join('\n') + '\n' + BT + '\n], caption: [ma])' }); const c = await chu(p); xet('còn dòng cuối', c.includes('dong89'), c.slice(-200)); xet('sang trang hai', await p.locator('.trang').count() >= 2);
  await nap(p, { text: 'xem @k[tr. 5].', refs: [{ key: 'k', type: 'web', url: 'https://a.b', title: 'T' }] }); xet('còn số [1]', /\[ ?1 ?, tr\. ?5\]/.test(await chu(p)), await chu(p));
});
await trang('nhãn trạng thái đúng màu', async p => { const mau = async t => { await nap(p, { text: '#status("' + t + '")[x]' }); return p.evaluate(() => [...document.querySelectorAll('.trang [fill]')].map(e => e.getAttribute('fill')).filter(x => !/^(none|#000|#fff)$/.test(x))[0]); }, ok = await mau('Pass'); bang('đúng hạn và trễ', [await mau('On track') === ok, await mau('Đúng hạn') === ok, await mau('Late') === await mau('FAIL'), await mau('At risk') === await mau('TBD')], [true, true, true, true]); for (const t of ['Not approved', 'NOK', 'Not tested', 'On hold']) xet(t + ' không cùng màu với Pass', await mau(t) !== ok, ok); });
await nhom('kéo thả chính file đang sửa, chọn Lưu', async () => { // file thật (OPFS): file đổi rồi thì File cũ không đọc được nữa
  const cx = await b.newContext({ viewport: { width: 1500, height: 900 }, locale: NN('vi-VN', 'en-US') }), html = fs.readFileSync(fileURLToPath(URLT)); await cx.route('http://localhost/**', r => r.fulfill({ contentType: 'text/html', body: html }));
  await cx.addInitScript(() => { window.__tep = async () => (await navigator.storage.getDirectory()).getFileHandle('k.report.json', { create: true }); window.showSaveFilePicker = () => __tep(); });
  try {
    const p = await cx.newPage(); await p.goto('http://localhost/x'); await p.waitForFunction(() => window.__rl?.sanSang, null, { timeout: 60000 }); await nap(p, { text: 'cu' }); const dia = () => p.evaluate(async () => (await (await __tep()).getFile()).text()); await p.click('#b-luu'); await ngu(500); xet('đã lưu bản đầu', (await dia()).includes('"cu"'));
    await p.evaluate(() => __rl.S.thay(0, 2, 'MOI')); await p.evaluate(async () => { const f = await (await __tep()).getFile(); __rl.themHinh([f]); }); await p.waitForSelector('#h-hoi[open]'); await p.keyboard.press('Enter'); await ngu(1000);
    bang('vẫn là bản mới, không báo lỗi', [await p.evaluate(() => __rl.S.lay()), (await dia()).includes('"MOI"'), await p.innerText('#tinh-trang')], ['MOI', true, NN('Đã lưu', 'Saved')]);
  } finally { await cx.close(); }
});
await trang('góp ý đứng đúng chỗ khi hoàn tác', async p => {
  const gy = async (text, a, b) => { await nap(p, { text }); if (!await p.isVisible('#rv-bat')) await p.click('#tab [data-t=so]'); if (await p.isVisible('#rv-ten')) await p.fill('#rv-ten', 'An'); await p.click('#rv-bat'); await p.evaluate(([a, b]) => __rl.S.toi(a, b), [a, b]); await p.click('#cu [data-l=gopy]'); await p.fill('#rv-viet textarea', 'gì'); await p.click('#rv-viet .chinh'); };
  const thay = async (...x) => { await p.evaluate(x => __rl.S.thay(...x), x); await ngu(600); }, z = async () => { await p.click('.cm-content'); await p.keyboard.press('Control+z'); await ngu(100); }, q = () => p.evaluate(() => { const c = __rl.lay().review.comments[0]; return [c.start, c.end, document.querySelector('.cm-gopy')?.innerText ?? null]; });
  await gy('mot hai ba', 4, 7); await thay(4, 4, 'hai '); await z(); bang('chèn chữ giống hệt phía trước', await q(), [4, 7, 'hai']);
  await gy('Đoạn một.\n\nCuối.', 0, 9); await thay(0, 0, 'Đoạn một.\n\n'); await z(); bang('dán cả đoạn giống hệt phía trước', await q(), [0, 9, 'Đoạn một.']);
  await gy('rat rat tot.\n\nDoan khac.', 4, 7); await thay(4, 8, ''); await thay(10, 10, 'x'); await z(); bang('hoàn tác ở đoạn khác: không nhảy', await q(), [4, 4, null]); await z(); bang('hoàn tác tiếp thì về đúng chữ của nó', await q(), [4, 7, 'rat']);
  await thay(3, 7, ''); await thay(0, 0, 'y'); await z(); bang('hoàn tác ngay cạnh: không nhảy', await q(), [3, 3, null]); await z(); bang('xoá kèm dấu cách rồi hoàn tác', await q(), [4, 7, 'rat']);
});
await trang('gõ tên xong bấm Gửi một lần là được', async p => {
  await nap(p, { text: 'Một hai.' }); await p.click('#tab [data-t=so]'); await p.fill('#rv-ten', 'An'); await p.click('#rv-bat'); await p.evaluate(() => __rl.S.toi(0, 3)); await p.click('#cu [data-l=gopy]'); await p.click('#rv-doi'); await p.fill('#rv-ten', ''); await p.fill('#rv-viet textarea', 'gì'); await p.click('#rv-viet .chinh'); const ds = () => p.evaluate(() => __rl.lay().review.comments.map(c => c.author));
  bang('chưa có tên', await ds(), []); await p.keyboard.type('Bình'); const h = await p.locator('#rv-viet .chinh').boundingBox(); await p.mouse.move(h.x + h.width / 2, h.y + h.height / 2); await p.mouse.down(); await ngu(150); await p.mouse.up(); await ngu(100); bang('một lần bấm', await ds(), ['Bình']); xet('ô tên gọn lại', await p.isHidden('#rv-o'));
  await p.click('#rv-doi'); await p.fill('#rv-ten', 'Chi'); await p.click('#rv-ds .gy > .hang button'); xet('nút trên thẻ cũng vậy', await p.isVisible('#rv-ds textarea')); await p.keyboard.press('Escape'); await p.click('#rv-doi'); await p.fill('#rv-ten', 'Bình'); await p.click('.cm-content'); await ngu(100); bang('đổi tên xong thì thẻ của mình có nút sửa', await p.locator('#rv-ds .tron').count(), 2);
});

await trang('bảng Thông tin và Trợ giúp gấp gọn', async (_, cx) => {
  const p = await cx.newPage(); await p.goto(URLT); await p.waitForFunction(() => window.__rl?.sanSang, null, { timeout: 60000 }); await p.click('#tab [data-t=tin]'); xet('nhóm ít dùng gấp lại', await p.isHidden('[name=dauCheo]') && await p.isVisible('[name=kieu]')); const cao = await p.evaluate(() => [document.querySelector('#bang').scrollHeight, document.querySelector('#bang').clientHeight]); xet('không dài quá một màn hình rưỡi', cao[0] <= cao[1] * 1.25, cao);
  await p.click('#n-dau summary'); await p.fill('[name=dauCheo]', 'DRAFT'); await p.click('#n-dau summary'); xet('gấp lại vẫn thấy đang dùng gì', (await p.innerText('#n-dau summary')).includes('DRAFT')); await p.click('#tab [data-t=giup]'); xet('Giấy phép vẫn hiện', await p.isVisible('#b-gp'));
});
await b.close(); console.log(`hồi quy${AN ? ' bản Anh' : ''}: ${qua} qua, ${hong} hỏng`); process.exit(hong ? 1 : 0);
