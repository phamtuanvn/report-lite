// Chỉ ra chỗ sai ngay trong chữ người viết: công thức LaTeX, tiêu đề kiểu Markdown, hình và tên chưa có, ô bảng hỏng. Không đụng tới giao diện hay engine
import { quet, laBang, boDau } from './scan.js';
import { latexSangTypst } from './latex.js';

const LATEX = /\\(?!u\{)[A-Za-z]{2,}|[_^]\{/;
// Công thức viết kiểu LaTeX: Typst đọc \beta là "b" rồi "eta", in ra sai mà không báo gì
export function toanLatex(s) {
  const ra = [], them = (tu, den) => { const t = s.slice(tu, den); if (!t.endsWith('$') || t.length < 3 || !LATEX.test(t.replace(/"[^"]*"/g, ''))) return; const rieng = /^\$\s[\s\S]*\s\$$/.test(t), k = latexSangTypst(t.slice(1, -1).trim()).typst.replace(/\s*\n\s*/g, ' ');
    ra.push({ tu, den, loi: 'Công thức này viết kiểu LaTeX nên in ra sai', goc: 'LaTeX inside $...$: use Typst math syntax', muc: 'warning', sua: { ten: 'Đổi sang cú pháp của tool', thay: rieng ? `$ ${k} $` : `$${k}$` }, noi: '' }); };
  for (const { kieu, tu, den } of quet(s)) if (kieu === 'toan') them(tu, den); else if (kieu === 'raw' && laBang(s, tu)) for (const m of s.slice(tu, den).matchAll(/(?<!\\)\$[^$\n|]*\$/g)) them(tu + m.index, tu + m.index + m[0].length);
  return ra;
}

// Lỗi đã dịch (dichLoi ở model.js) → câu nói đúng thứ người viết vừa gõ, khi nhìn vào bài thì biết rõ hơn Typst
export function lamRo(ds, s) {
  const tex = toanLatex(s), trongTex = x => x.tu != null && tex.find(t => x.tu >= t.tu && x.tu <= t.den); for (const x of ds) { const t = trongTex(x); if (t) t.muc = 'error'; }
  const ra = ds.filter(x => !trongTex(x)).map(x => {
    if (x.tu == null) return x; const dau = s.lastIndexOf('\n', x.tu - 1) + 1, dong = s.slice(dau, (s.indexOf('\n', x.tu) + 1 || s.length + 1) - 1), c = s[x.tu]; let m;
    if ((m = /^\s*(#{1,6})[ \t]+\S/.exec(dong))) { const tu = dau + dong.indexOf('#'); return { ...x, tu, den: tu + m[1].length, loi: 'Tiêu đề mục viết bằng dấu =, không phải dấu #', sua: { ten: 'Đổi thành =', thay: '='.repeat(m[1].length) } }; }
    if (/^\s*#(?:include|define|if|ifdef|ifndef|endif|pragma)\b/.test(dong) && !/\[|\{/.test(dong)) return { ...x, loi: 'Dòng này giống mã nguồn. Đặt cả đoạn mã giữa hai dòng ```', sua: null };
    if (/unclosed delimiter/.test(x.goc) && /[[({*_]/.test(c || '')) return { ...x, den: x.tu + 1, loi: `Dấu ${c} này chưa có dấu đóng`, sua: /[[*_]/.test(c) ? { ten: `Đổi thành \\${c}`, thay: '\\' + c } : null };
    if (/unclosed raw text/.test(x.goc) && c === '`' && !s.startsWith('```', x.tu)) return { ...x, den: x.tu + 1, sua: { ten: 'Đổi thành \\`', thay: '\\`' } };
    if (/unexpected closing/.test(x.goc) && c === ']') return { ...x, den: x.tu + 1, sua: { ten: 'Đổi thành \\]', thay: '\\]' } };
    if ((m = /unknown variable: ([\p{L}_][\p{L}\d_-]*)/u.exec(x.goc)) && s[x.tu - 1] === '#' && s.startsWith(m[1], x.tu)) return { ...x, tu: x.tu - 1, den: x.tu + m[1].length, sua: { ten: `Đổi thành \\#${m[1]}`, thay: `\\#${m[1]}` } };
    return x;
  });
  const lap = new Set(); return [...ra, ...tex].filter(x => { const k = x.tu == null ? x.loi : x.tu + x.loi; return !lap.has(k) && lap.add(k); });
}

const giai = x => { try { return decodeURIComponent(x); } catch { return x; } }, phang = x => x.toLowerCase().replace(/[^\p{L}\d]/gu, '');
// Trang xem trước vẽ khung đỏ thay cho hình và tên chưa có (rl-hinh:, rl-nhac: ở template.typ) để phần còn lại vẫn hiện. khoa: các tên đang có
export function thieuTrongBai(dich, s, khoa) {
  const ra = []; for (const h of new Set(dich)) {
    const m = /^rl-(hinh|nhac):([\s\S]+)$/.exec(h || ''); if (!m) continue; const ten = giai(m[2]), hinh = m[1] === 'hinh', tim = hinh ? [`"${ten}"`, `“${ten}”`] : ['@' + ten, '＠' + ten], bo = quet(s).filter(d => d.kieu === 'ghichu');
    const loi = hinh ? `Chưa có hình “${ten}”. Kéo file vào trang` : khoa.includes(ten) ? `Tên “${ten}” đang dùng cho nhiều chỗ, đổi một chỗ` : `Không có hình, bảng, công thức hay tài liệu nào tên “${ten}”`, trung = !hinh && khoa.includes(ten), gan = !hinh && !trung && khoa.find(k => phang(k) === phang(ten)), goc = hinh ? `figure file not found: ${ten}` : `label <${ten}> does not exist`; let co = false;
    for (const t of tim) for (let i = s.indexOf(t); i >= 0; i = s.indexOf(t, i + 1)) { if (bo.some(d => i >= d.tu && i < d.den) || !hinh && /^[\p{L}\d_-]/u.test(s.slice(i + t.length))) continue; co = true; ra.push({ tu: i, den: i + t.length, loi, goc, muc: 'error', sua: hinh || trung ? null : gan ? { ten: `Đổi thành @${gan}`, thay: '@' + gan } : { ten: `Đổi thành \\@${ten}`, thay: '\\@' + ten }, noi: '' }); }
    if (!co) ra.push({ tu: null, den: null, loi, goc, muc: 'error', sua: null, noi: '' });
  }
  return ra.sort((a, b) => (a.tu ?? 1e9) - (b.tu ?? 1e9));
}

// Các ô của mọi bảng: { tu, den, chu, bang, hang, cot }, đếm từ 1
export function oCuaBang(s) {
  const ra = []; let bang = 0;
  for (const { kieu, tu, den } of quet(s)) {
    if (kieu !== 'raw' || !laBang(s, tu)) continue; bang++; const t = s.slice(tu, den), rao = /^`+[^\n`]*\n?/.exec(t)[0].length; let p = tu + rao, hang = 0;
    for (const d of t.slice(rao).replace(/`+$/, '').split('\n')) { if (d.trim()) { hang++; let q = p, cot = 0; const md = /^\|.*\|\s*$/.test(d); for (const x of d.split(/((?<!\\)[|\t])/)) { if (/^[|\t]$/.test(x)) { q += 1; continue; } if (!(md && !x.trim() && !cot)) cot++; const c = x.trim(); if (c) { const a = q + x.indexOf(c); ra.push({ tu: a, den: a + c.length, chu: c, bang, hang, cot }); } q += x.length; } } p += d.length + 1; }
  }
  return ra;
}
// Mỗi ô một dòng trong một bài thử nhỏ: dòng nào hỏng thì ô đó hỏng. Dòng 0 là phần mở đầu
export const baiThuO = ds => `#import "/links.typ": boxed; #show ref: it => []; #set text(font: "Tinos"); #show math.equation: set text(font: "TeX Gyre Termes Math"); #let o = eval.with(mode: "markup", scope: (boxed: boxed, img: (..x) => []))\n` + ds.map(o => `#o(${JSON.stringify(o.chu.replace(/[ \t]*<br\s*\/?>[ \t]*/gi, ' \\ '))})`).join('\n');
export const oHong = (loi, ds) => { const m = /^(\d+):/.exec(loi?.vung || ''); return m ? ds[+m[1] - 1] ?? null : null; };

// Trước khi gửi đi: những thứ dễ quên. Chỉ nhắc, không chặn. Trả [{ chu, tu }]
export function soatBai(D, nhan, macDinh = []) { // macDinh: chữ tool tự điền vào chú thích
  const s = D.text, doan = quet(s), chu = doan.filter(d => d.kieu === 'chu' || d.kieu === 'raw' && laBang(s, d.tu)), ra = [];
  if (!D.meta.title.trim()) ra.push({ chu: 'Chưa có tiêu đề', tu: null }); if (!D.meta.author.trim() && D.meta.kieu !== 'isscc') ra.push({ chu: 'Chưa có tên người viết', tu: null });
  for (const x of nhan) if (['hình', 'bảng'].includes(x.loai) && !s.includes('@' + x.khoa) && !s.includes('＠' + x.khoa)) ra.push({ chu: `Chưa chỗ nào trong bài nhắc tới “${x.ten || x.khoa}”`, tu: x.vi });
  for (const d of chu) for (const m of s.slice(d.tu, d.den).matchAll(/(?<![\p{L}\d])(?:TBD|TODO|FIXME|XXX)(?![\p{L}\d])/gu)) ra.push({ chu: `Còn chỗ để ${m[0]}`, tu: d.tu + m.index });
  for (const m of s.matchAll(/#(?:fig|zu)\("[^"\n]*",\s*\[([^\]\n]*)\]/g)) if ((!m[1].trim() || macDinh.includes(m[1].trim())) && doan.find(d => m.index >= d.tu && m.index < d.den)?.kieu === 'chu') ra.push({ chu: 'Hình chưa có chú thích', tu: m.index });
  for (const d of doan) if (d.kieu === 'chu') for (const m of s.slice(d.tu, d.den).matchAll(/^=+[ \t　]*(\S.*)/gm)) { const ten = m[1].slice(0, 40), tu = d.tu + m.index;
    if ((!tu || s[tu - 1] === '\n') && /^(?:(?:chuong|chapter|phu luc|appendix)\s+(?:\d+|[A-Z])(?![\p{L}\d])|第 ?\d+ ?章|\d+(?:\.\d+)+\.?\s|\d+\.\s)/iu.test(boDau(ten))) ra.push({ chu: `Tiêu đề “${ten}” có gõ sẵn số, nên số in ra hai lần`, tu }); }
  { const O = Map.groupBy(oCuaBang(s), o => o.bang); for (const [, ds] of O) { const rong = h => Math.max(0, ...ds.filter(o => o.hang === h).map(o => o.cot)), n = rong(1); for (const h of new Set(ds.map(o => o.hang))) if (h > 1 && rong(h) > n) { ra.push({ chu: `Bảng ${ds[0].bang}, hàng ${h} có nhiều ô hơn hàng đầu. Dấu | là chữ trong ô thì gõ \\|`, tu: ds.find(o => o.hang === h).tu }); break; } } }
  return ra.sort((a, b) => (a.tu ?? -1) - (b.tu ?? -1));
}
// Số từ (chữ Hán, chữ Nhật thì đếm từng chữ) trong phần chữ của bài, không tính công thức, mã, ghi chú
export function demTu(s) {
  const t = quet(s).filter(d => d.kieu === 'chu').map(d => s.slice(d.tu, d.den)).join(' ').replace(/#[\p{L}_][\p{L}\d_-]*|<[\p{L}\d_][^<>\s]*>|@[\p{L}\d_\-.:]+/gu, ' '), nhat = t.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu)?.length || 0;
  return nhat + (t.replace(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]/gu, ' ').match(/[\p{L}\d][\p{L}\p{M}\d.,'’%-]*/gu)?.length || 0);
}

// Đoạn vừa dán là gì: 'ma' (mã nguồn), 'md' (Markdown hoặc LaTeX), '' (chữ thường, hoặc đã đúng cú pháp của tool)
export function loaiDan(s) {
  const dong = s.split('\n').filter(x => x.trim()); if (/^=+ \S|#(?:figs?|tbl|note|status|zu|hyo)[([]/m.test(s)) return '';
  const ma = dong.filter(x => /^\s*(?:import\s+[\w{*"'.]|from\s+[\w.]+\s+import|def\s+\w+\(|class\s+\w+|#include\b|#define\b|(?:static |const |unsigned )*(?:void|int|char|float|double|bool|uint\d+_t)\s+[\w*]+|return\b|module\s+\w+|always\b|assign\s|end(?:module)?$|\}|\{)|[;{]\s*$/.test(x)).length;
  if (ma >= 2 && ma * 4 >= dong.length && !/^```/m.test(s) && !/\\(?:section|begin)\b/.test(s)) return 'ma';
  return /^#{1,6} +\S/m.test(s) || /(?<![\\*\w])\*\*[^\s*][^*\n]*\*\*/.test(s) || /^\|.+\|[ \t]*\n\|[ \t:|-]+\|/m.test(s) || /^```/m.test(s) || /(?<!\\)\\[([](?=[^\n]*\\|\s*\n)/.test(s) || /\$\$/.test(s) || /\\(?:(?:sub)*section|begin|textbf|textit|emph|cite[pt]?|frac|eqref)\*?\{/.test(s) || /(?<![#"\]])\[[^\]\n]+\]\(https?:/.test(s) || /\$[^$\n]*(?:\\[A-Za-z]{2,}|[_^]\{)[^$\n]*\$/.test(s) ? 'md' : '';
}
