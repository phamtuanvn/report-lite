// // là chú thích khi đứng đầu dòng hoặc sau khoảng trắng: A//B, 5 // 6 là chữ. /* cũng vậy, và phải có chỗ đóng: src/*.c là chữ
const laGhiChu = (s, i) => s[i + 1] === '/' ? (!i || /\s/.test(s[i - 1])) && !(/\d[ \t]+$/.test(s.slice(Math.max(0, i - 8), i)) && /^\/\/[ \t]*\d/.test(s.slice(i, i + 8)))
  : s[i + 1] === '*' && (!i || /\s/.test(s[i - 1])) && (/(?:^|\n)[ \t]*$/.test(s.slice(Math.max(0, i - 200), i)) || /[\s*]/.test(s[i + 2] || '')) && s.indexOf('*/', i + 2) > 0;
// $5 hoặc $10: tiền, không phải công thức. j: chỗ dấu $ đóng
const laTien = (s, i, j) => /\d/.test(s[i + 1] || '') && (j >= s.length || /\s/.test(s[j - 1]) || /\n[ \t]*\n/.test(s.slice(i, j)));
// Quét nguồn: chia text thành đoạn { kieu, tu, den }. kieu: chu | toan | raw | ghichu | chuoi. Kèm .ma: những khoảng [tu, den] nằm trong ngoặc tròn của lệnh, ở đó không phải chữ in ra
export function quet(s) {
  const ra = []; let i = 0, d = 0, maTu = -1; const n = s.length; ra.ma = [];
  const day = (k, a, b) => { if (b > a) ra.push({ kieu: k, tu: a, den: b }); };
  const toi = (k, j) => { day('chu', d, i); day(k, i, j); i = d = j; };
  let ngoac = 0; // độ sâu ngoặc trong lệnh #ham( ... )
  const lop = [];
  while (i < n) {
    const c = s[i], ma = lop[lop.length - 1] === '('; if (ma) { if (maTu < 0) maTu = i; } else if (maTu >= 0) { ra.ma.push([maTu, i]); maTu = -1; }
    if (c === '\\') { i += 2; continue; }
    if (c === '`') {
      let k = 1; while (s[i + k] === '`') k++;
      if (k === 2) { i += 2; continue; }
      const j = s.indexOf('`'.repeat(k), i + k); toi('raw', j < 0 ? n : j + k); continue;
    }
    if (c === '/' && s[i + 1] === '/' && (laGhiChu(s, i) || ma && s[i - 1] !== ':')) { let j = s.indexOf('\n', i); toi('ghichu', j < 0 ? n : j); continue; }
    if (c === '/' && s[i + 1] === '*' && (laGhiChu(s, i) || ma)) { let j = i + 2, sau = 1; while (j < n && sau) { if (s.startsWith('/*', j)) { sau++; j += 2; } else if (s.startsWith('*/', j)) { sau--; j += 2; } else j++; } toi('ghichu', j); continue; } // Typst cho lồng nhau
    if (c === '$') {
      let j = i + 1; while (j < n && s[j] !== '$') { if (s[j] === '\\') j++; else if (s[j] === '"') { const q = s.indexOf('"', j + 1); if (q > 0) j = q; } j++; }
      if (!ma && laTien(s, i, j)) { i++; continue; }
      toi('toan', Math.min(n, j + 1)); continue;
    }
    if (c === '#') { const m = /^#[\p{L}_][\p{L}\d_.-]*\(/u.exec(s.slice(i, i + 60)); if (m) { lop.push(ngoac); ngoac = 1; i += m[0].length; lop.push('('); continue; } }
    if (lop.length && lop[lop.length - 1] === '(') {
      if (c === '"') { let j = i + 1; while (j < n && s[j] !== '"') j += s[j] === '\\' ? 2 : 1; toi('chuoi', Math.min(n, j + 1)); continue; }
      if (c === '(') ngoac++;
      if (c === ')' && --ngoac === 0) { lop.pop(); ngoac = lop.pop(); }
      if (c === '[') { lop.push(ngoac); lop.push('['); ngoac = 0; }
    } else if (lop.length && c === ']') { lop.pop(); ngoac = lop.pop(); }
    i++;
  }
  i = n; day('chu', d, n); if (maTu >= 0) ra.ma.push([maTu, n]); return ra;
}
const trong = (ds, i) => { let a = 0, b = ds.length - 1; while (a <= b) { const m = a + b >> 1; if (i < ds[m][0]) b = m - 1; else if (i >= ds[m][1]) a = m + 1; else return true; } return false; };

// het(i): i là chỗ mở ngoặc ( hoặc [, trả chỗ ngay sau ngoặc đóng của nó. laChu(i): đoạn của quet chứa vị trí i
export function taoHetNgoac(s, doan) {
  const laChu = i => { let a = 0, b = doan.length - 1; while (a <= b) { const m = a + b >> 1, d = doan[m]; if (i < d.tu) b = m - 1; else if (i >= d.den) a = m + 1; else return d; } };
  const het = i => { const mo = s[i++]; while (i < s.length) { const d = laChu(i); if (d?.kieu !== 'chu') { i = d ? d.den : i + 1; continue; } const c = s[i]; if (c === '\\') i += 2; else if (c === '[' || c === '(' && mo === '(') i = het(i); else if (c === (mo === '(' ? ')' : ']')) return i + 1; else i++; } return i; };
  return { laChu, het };
}

// <tên> là nhãn khi nó đứng sau một thứ gắn nhãn được (lệnh, công thức, khối mã, cuối dòng tiêu đề), hoặc khi có chỗ khác nhắc tới. Còn lại là chữ: DATA<7:0>, vector<int>
export function taoLaNhan(s, doan) {
  let cuoi; const cuoiLenh = () => { if (cuoi) return cuoi; cuoi = new Set(); const { laChu, het } = taoHetNgoac(s, doan);
    for (const m of s.matchAll(/(?<!\\)#(?:[\p{L}_][\p{L}\d_-]*(?:\.[\p{L}_][\p{L}\d_-]*)*(?=[(\[])|(?=[[({]))/gu)) { if (laChu(m.index)?.kieu !== 'chu') continue; let j = m.index + m[0].length; if (s[j] === '{') { j = s.indexOf('}', j) + 1; } else while (s[j] === '(' || s[j] === '[') j = het(j); cuoi.add(j); } return cuoi; };
  return (i, ten) => {
    let j = i; while (j && /\s/.test(s[j - 1])) j--;
    if (j && !/\n[ \t]*\n/.test(s.slice(j, i)) && s[j - 2] !== '\\' && (/[$`]/.test(s[j - 1]) || /[)\]}]/.test(s[j - 1]) && cuoiLenh().has(j))) return true;
    const dau = s.lastIndexOf('\n', i - 1) + 1; if (/^(?:\/\*.*\*\/)?[ \t]*[=＝]+[ \t　]?.*\s$/.test(s.slice(dau, i)) && /^[ \t]*(?:\/\/.*)?(?:\n|$)/.test(s.slice(i + ten.length + 2, i + ten.length + 400))) return true;
    return s.includes('@' + ten) || s.includes('＠' + ten) || s.includes(`(<${ten}>`);
  };
}

export const CJK = '\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}ー々〆、。，．・：；？！（）「」『』【】［］〔〕〜';
const HY_LAP = 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega'.split(' ');
const BIET = new Set([...HY_LAP, ...HY_LAP.map(x => x[0].toUpperCase() + x.slice(1)), 'infinity', 'oo', 'ell', 'hat', 'bar', 'dot', 'tilde', 'arrow', 'overline', 'upright', 'bold', 'italic', 'frac', 'abs', 'sqrt', 'plus', 'minus', 'times', 'star', 'parallel', 'perp', 'tack', 'compose', 'dagger', 'prime', 'emptyset', 'thin', 'med', 'thick', 'quad', 'diff', 'partial', 'nabla', 'cal', 'bb', 'sans', 'mono', 'script', 'display', 'inline', 'text', 'op', 'limits', 'scripts', 'attach', 'vec', 'mat', 'binom', 'floor', 'ceil', 'round', 'norm', 'lr', 'NN', 'ZZ', 'RR', 'CC', 'QQ']);

// Vị trí từng @khoa trong một đoạn: [chỗ có @, khoá]. Khoá dài hơn thắng; @ dính sau chữ Latin (email) thì bỏ qua
function* timKhoa(t, khoa) {
  const ks = [...khoa].sort((a, b) => b.length - a.length);
  for (let i = t.indexOf('@'); i >= 0; i = t.indexOf('@', i + 1)) {
    if (i && /[\w\\]/.test(t[i - 1])) continue;
    const k = ks.find(k => t.startsWith(k, i + 1)); if (k) yield [i, k];
  }
}
const noiTiep = new RegExp(`^(?![${CJK}])[\\p{L}\\d_-]`, 'u'); // chữ đứng ngay sau mà thuộc về một khoá khác dài hơn
// Những đoạn mà @khoá có nghĩa: chữ thường, và ô của bảng (bảng viết trong ``` nhưng ô được đọc như chữ). Bỏ công thức trong ô
export const laBang = (s, tu) => /#(?:tbl|hyo)\([^`]*$/.test(s.slice(Math.max(0, tu - 600), tu));
export function* coKhoaDuoc(s) {
  for (const { kieu, tu, den } of quet(s)) if (kieu === 'chu') yield [tu, den]; else if (kieu === 'raw' && laBang(s, tu)) { let p = tu; for (const [i, x] of s.slice(tu, den).split(/(\$[^$\n]*\$)/).entries()) { if (!(i % 2)) yield [p, p + x.length]; p += x.length; } }
}
// Đổi tên khoá trong bài, chỉ ở chỗ thật sự nhắc tới khoá đó
export function doiKhoa(s, cu, moi, khoa) {
  let ra = '', p = 0; for (const [tu, den] of coKhoaDuoc(s)) for (const [i, k] of timKhoa(s.slice(tu, den), khoa)) { const a = tu + i + 1, b = a + k.length; if (k !== cu || noiTiep.test(s.slice(b, b + 2))) continue; ra += s.slice(p, a) + moi; p = b; }
  return ra + s.slice(p);
}
// Như trên nhưng thay ở mọi nơi, kể cả bảng và chú thích; doi trả chuỗi thay cho khoá
export function thayKhoa(s, khoa, doi) { let ra = '', p = 0; for (const [i, k] of timKhoa(s, khoa)) { ra += s.slice(p, i + 1) + doi(k); p = i + 1 + k.length; } return ra + s.slice(p); }
// Chữ thường → mã Typst in ra đúng chữ đó
export const thoatChu = s => s.replace(/[\\*_$#@<>`[\]~]/g, '\\$&').replace(/(?<!https?:)\/(?=\/)/g, '/\\').replace(/^([-+=])(?=[-+=]*(?:\s|$))/, '\\$1').replace(/^(\d+)\.(?=\s|$)/, '$1\\.');
// Các công thức đứng riêng một dòng, theo thứ tự trong bài: thứ i in ra số (i + 1)
export const congThucRieng = s => quet(s).filter(d => d.kieu === 'toan' && d.den - d.tu > 3 && /^\$\s[\s\S]*\s\$$/.test(s.slice(d.tu, d.den)));
export const coHinh = s => quet(s).some(d => d.kieu === 'chu' && /[#＃](?:figs?|tbl|zu|hyo)\(/.test(s.slice(d.tu, d.den)));

// Ký tự ~ @ < ở chỗ i là chữ người viết muốn in ra (1.6 ~ 3.6 V, S01~S30, @125°C, a@b.com, <5 mV), hay là cú pháp Typst (Hình~1, @fig-a, <nhãn>)
const DON_VI = '(?:[pnµμumkKMGT]?(?:Vrms|Vpp|Hz|bit|Pa|V|A|W|F|H|Ω|s|m|K|C|B|J|N|g)|°[CFK]?|℃|%|dB\\w*|ppm)(?![\\p{L}\\d_])', LA_SO = new RegExp(`^[-+]?\\d+(?:[.,]\\d+)*(?:${DON_VI}|(?![\\p{L}\\d_-]|[.,:]\\d))`, 'u');
export const LA_DON_VI = new RegExp('^' + DON_VI, 'u');
const TU_SO = /(?:\p{L}\.|(?:^|[^\p{L}])(?:figs?|eqs?|tables?|tab|sections?|sec|refs?|chapter|hinh|bang|muc|cong thuc|chuong|phan|phu luc|trang))$/iu; // chữ hay đứng trước một số, nối bằng ~ như LaTeX. So với chữ đã bỏ dấu
function laChuThuong(s, i, khoa, laNhan) {
  const truoc = s.slice(Math.max(0, i - 200), i), sau = s.slice(i + 1, i + 100); if (/https?:\/\/[^\s"\])]*$/.test(truoc)) return false;
  const ten = /^[\p{L}\d_\-.:]*/u.exec(sau)[0];
  if (s[i] === '<') return !!ten && !/^br\s*\/?>/i.test(sau) && (sau[ten.length] === '>' ? !laNhan(i, ten) : !/^[-.:]/.test(ten));
  if (s[i] === '@') { if (khoa.some(k => sau.startsWith(k) && !noiTiep.test(sau.slice(k.length).replace(/^[.:]+(?![\p{L}\d_-])/u, '')))) return false; return LA_SO.test(sau) || /[\w.+-]$/.test(truoc) && /^[\w-]+(?:\.[\w-]+)+/.test(sau); }
  if (!/\S$/.test(truoc) || !/^\S/.test(sau)) return true; if (/\[$/.test(truoc) && sau[0] === ']') return false;
  return !(TU_SO.test(truoc.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) || sau[0] === '@' || sau[0] === '$' && /\p{L}$/u.test(truoc) || /[\d$]$/.test(truoc) && LA_DON_VI.test(sau));
}
const MOC = '[①-⑳❶-❿※]|[（(][\\d０-９]{1,2}[)）](?=[ \\t　]*[\\p{Script=Han}\\p{Script=Katakana}])', DAU_DONG = new RegExp(`^(?:・|${MOC})`, 'u'), DAU_DOAN = new RegExp(`(?<=^|\\n)([ \\t]*)(?:(・)[ \\t　]*|(　)(?=[^\\s　])|(?=${MOC}))`, 'gu'); // (1)に示す, (1) is…: chữ xuống dòng giữa câu, không phải mục
// #let, #set, #show, #{ … }: mã Typst tới hết câu, không sửa dấu ở trong
function cauLenh(s, doan) {
  const ra = [], { laChu } = taoHetNgoac(s, doan);
  for (const m of s.matchAll(/(?<!\\)#(?:(?:let|set|show|import|include|if|for|while|return|context)\b|(?=[({]))/g)) {
    if (ra.length && m.index < ra.at(-1)[1] || laChu(m.index)?.kieu !== 'chu') continue; const khoi = m[0] === '#'; let i = m.index + m[0].length, sau = 0;
    for (; i < s.length; i++) { const d = laChu(i), c = s[i]; if (d && d.kieu !== 'chu') { i = d.den - 1; continue; } if (c === '\\') { i++; continue; } if (c === '"') { const j = s.indexOf('"', i + 1); if (j > 0) i = j; continue; } if ('([{'.includes(c)) sau++; else if (')]}'.includes(c)) { sau--; if (khoi && !sau || sau < 0) { i++; break; } } else if (!sau && (c === '\n' || c === ';')) break; }
    ra.push([m.index, i]);
  }
  return ra;
}
// Dấu * và _ : mở phải có chữ ngay sau, đóng phải có chữ ngay trước, và phải đủ cặp trong một đoạn. Không đủ thì là chữ: a * b, _CS, *RST. **đậm** kiểu Markdown thành *đậm*
const DINH = c => /[\p{L}\p{N}]/u.test(c) && !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(c), DAU_MUC = /^([ \t]*)(?:=+|[-+]|\d+\.|\/)[ \t]|^([ \t]*)・/;
function ghepDau(s, manh, { lo, hi, laBai, boQua, daThoat, thoat, thay }) {
  const ky = i => i < lo || i >= hi ? ' ' : s[i]; let tang = [[]], thut = -1; // tang: các dấu đang mở, theo từng tầng ngoặc vuông
  const bo = t => { for (let k = 0; k < t.n; k++) thoat(t.i + k); }, het = () => { for (const x of tang) x.splice(0).forEach(bo); };
  const sangDong = i => { // i: chỗ của \n
    const dong = s.slice(s.lastIndexOf('\n', i - 1) + 1, i), z = s.indexOf('\n', i + 1), sau = s.slice(i + 1, z < 0 ? s.length : z), m = DAU_MUC.exec(dong); if (m) thut = (m[1] ?? m[2]).length;
    if (!sau.trim() || /^[ \t]*=+[ \t]/.test(dong) || DAU_MUC.test(sau) || thut >= 0 && /^[ \t]*/.exec(sau)[0].length <= thut) { het(); thut = -1; } };
  for (const [a, b] of manh) {
    for (let i = a; i < b; i++) {
      const c = s[i]; if (c === '\\') { i++; continue; } if (c === '\n') { if (laBai) sangDong(i); continue; }
      if (c === '[' && !boQua(i)) { tang.push([]); continue; } if (c === ']' && !boQua(i)) { if (tang.length > 1) tang.pop().forEach(bo); continue; }
      if (c !== '*' && c !== '_') continue; let n = 1; while (i + n < b && s[i + n] === c) n++;
      const o = i; i += n - 1; if (boQua(o)) continue; if (daThoat.has(o)) { for (let k = 1; k < n; k++) thoat(o + k); continue; }
      const p = ky(o - 1), q = ky(o + n), x = tang.at(-1); if (n === 1 && DINH(p) && DINH(q)) continue;
      if (laBai && c === '*' && n === 1 && /[ \t]/.test(q)) { // * mục, * mục: danh sách kiểu Markdown
        const d = s.lastIndexOf('\n', o - 1) + 1, z = s.indexOf('\n', o), LA = /^[ \t]*\*[ \t]+\S/; if (!s.slice(d, o).trim() && (z > 0 && LA.test(s.slice(z + 1, z + 80)) || d && LA.test(s.slice(s.lastIndexOf('\n', d - 2) + 1, d - 1)))) { thay(o, 1, '-'); continue; } }
      if (n > (c === '*' ? 3 : 1)) { bo({ i: o, n }); continue; }
      const mo = x.findLastIndex(t => t.c === c && t.n === n);
      if (mo >= 0 && !/[\s([{（「]/.test(p)) {
        const t = x[mo]; x.splice(mo).slice(1).forEach(bo); if (n === 1) continue; const lien = DINH(ky(t.i - 1)) || DINH(q);
        if (lien) { thay(t.i, n, n === 2 ? '#strong[' : '#strong[#emph['); thay(o, n, n === 2 ? ']' : ']]'); } else { thay(t.i, n, n === 2 ? '*' : '*_'); thay(o, n, n === 2 ? '*' : '_*'); } continue;
      }
      if (!/[\s.,;:!?)\]}/|、。，．）」』】]/.test(q) && !DINH(p)) { if (mo >= 0) bo(x.splice(mo, 1)[0]); x.push({ i: o, n, c }); } else bo({ i: o, n });
    }
  }
  het();
}
// Sửa ngầm những chỗ hay vấp trước khi đưa cho Typst. Trả { text, ve(offset) -> offset nguồn }.
// Tên các phần không phải chương, viết không dấu vì bước dịch tìm chữ Việt trong code
export const boDau = x => x.normalize('NFD').replace(/\p{M}/gu, '').replace(/\u0111/g, 'd').replace(/\u0110/g, 'D');
const MUC_RIENG = /^(?:loi (?:cam doan|cam on|noi dau)|tom tat(?: (?:do an|luan van|khoa luan|de tai))?|danh muc .+|tai lieu tham khao|declaration|acknowledge?ments?|abstract|summary|preface|list of .+|nomenclature|references|bibliography|謝辞|概要|要旨|論文要旨|はしかき|略語一覧|記号一覧|参考文献)$/i;
export function chuanBi(s, khoa = [], { luan = false, coDanhSach = false } = {}) { // luan: chèn mục lục trước chương đầu, và danh sách tham khảo trước phụ lục nếu người viết chưa tự đặt chỗ
  // Ký hiệu full-width do IME: đổi 1:1 nên không lệch vị trí
  const goc = s;
  s = s.replace(/＠(?=[\p{L}\d_])/gu, (m, o) => khoa.some(k => goc.startsWith(k, o + 1)) ? '@' : m)
    .replace(/＃(?=(?:figs?|tbl|note|status|abstract|keywords|zu|hyo|youten|link|pagebreak|footnote|landscape|code|warning|appendix|references|img|unnumbered|nonum)\b)/g, '#').replace(/(#(?:figs?|status|link)\(\(?[ \t]*)[“”]([^“”"\n]*)[“”]/g, '$1"$2"').replace(/^＝+(?=[ 　])/gm, m => '='.repeat(m.length)).replace(/^(=+)　/gm, '$1 ')
    .replace(/(?<![\p{L}\p{N}＊])＊(?=\p{L})([^＊\n|｜$]*[\p{L}\p{N}])＊(?!＊)/gu, '*$1*'); // ＊đậm＊. 電圧＊電流＊時間 là phép nhân, ＊1 và 氏名＊ là dấu ghi chú
  const sua = []; // [vị trí, số ký tự bỏ, chuỗi thêm]
  const laCJK = new RegExp(`[${CJK}]`, 'u');
  const suaToan = (t, tu) => {
    const re = /"(?:\\.|[^"\\])*"|_([A-Za-z][A-Za-z0-9]+)(?![\w(.])|_([A-Za-z])(?=\()|(?<=[$\s([,=])(\+-)(?!>)/g;
    for (let m; (m = re.exec(t));) {
      if (m[1] && !BIET.has(m[1])) sua.push([tu + m.index + 1, m[1].length, `"${m[1]}"`]);
      else if (m[2]) sua.push([tu + m.index + 2, 0, ' ']);
      else if (m[3]) sua.push([tu + m.index, 2, 'plus.minus' + (/\s/.test(t[m.index + 2] || '') ? '' : ' ')]); // ±
    }
  };
  // Chữ mà Typst nuốt mất hoặc hiểu là lệnh: ~ @ < (xem laChuThuong), C:\a\b và \\may\thu-muc (đường dẫn), file://… (thành chú thích)
  const doan = quet(s), laNhan = taoLaNhan(s, doan), cau = cauLenh(s, doan), URL = [...s.matchAll(/https?:\/\/[^\s"<>|]+/g)].map(m => [m.index, m.index + m[0].length]);
  const daThoat = new Set(), daThay = [], thoat = p => { if (!daThoat.has(p)) { daThoat.add(p); sua.push([p, 0, '\\']); } }, boQuaO = p => trong(URL, p) || daThay.some(([a, b]) => p >= a && p < b), boQua = p => trong(doan.ma, p) || trong(cau, p) || boQuaO(p);
  const suaChu = (t, tu, laO = false, ma = []) => { // laO: ô của bảng; ma: phần trong ngoặc của lệnh, khi ô có lệnh
    const het = []; for (const m of t.matchAll(/(?<![\p{L}\d])[A-Za-z]:\\(?!u\{)[\p{L}\d][^\s"|)\]]*|(?<![^\s(（「])\\\\[\p{L}\d][^\s"|)\]\\]*\\[^\s"|)\]]*/gu)) { if (/[^\\]\\\\/.test(m[0])) continue; sua.push([tu + m.index, m[0].length, thoatChu(m[0])]); het.push([m.index, m.index + m[0].length]); daThay.push([tu + m.index, tu + m.index + m[0].length]); }
    const co = i => laO ? boQuaO(tu + i) || trong(ma, tu + i) : boQua(tu + i), them = i => { if (!co(i)) thoat(tu + i); };
    if (!laO) for (const m of t.matchAll(/[ \t]*(?<!\\)<br\s*\/?>[ \t]*/gi)) if (!co(m.index)) { sua.push([tu + m.index, m[0].length, ' \\ ']); daThay.push([tu + m.index, tu + m.index + m[0].length]); } // xuống dòng, như trong bảng
    for (const m of t.matchAll(/(?<!\\)[~@<]/g)) if (laChuThuong(s, tu + m.index, khoa, laNhan)) them(m.index);
    for (const m of t.matchAll(/(?<!\\)\*\//g)) them(m.index + 1); for (const m of t.matchAll(/\/[/*]/g)) if (!daThoat.has(tu + m.index)) them(m.index + 1); // quet đã bỏ chú thích ra ngoài, nên ở đây là chữ
    for (const m of t.matchAll(/(?<!\\)\$/g)) them(m.index); // $5
    for (const m of t.matchAll(/(?<![\\#])#+(?![\p{L}_"$([{#])/gu)) if (!/["$]/.test(s[tu + m.index + m[0].length] || '') && (laO || !/^#{1,6}[ \t]+\S/.test(t.slice(m.index)) || !/(?:^|\n)[ \t]*$/.test(s.slice(Math.max(0, tu + m.index - 80), tu + m.index)))) for (let k = 0; k < m[0].length; k++) them(m.index + k); // CS#, #172. "# Tên" ở đầu dòng thì để dichLoi báo cách viết tiêu đề
    return i => het.some(([a, b]) => i >= a && i < b);
  };
  const suaKhoa = (t, tu, laO, ma) => { // @khoaに → @khoa[]に
    const trongDuongDan = suaChu(t, tu, laO, ma);
    for (const [i, k] of timKhoa(t, khoa)) { const sau = t[i + 1 + k.length]; if (!trongDuongDan(i) && sau && laCJK.test(sau)) sua.push([tu + i + 1 + k.length, 0, '[]']); }
  };
  // Cách viết của người Nhật ở đầu dòng, mà Typst thì nối các dòng lại: ・ là gạch đầu dòng, ① ※ (1) đứng riêng một dòng, thụt một ô trống là đoạn mới
  const dauDong = (t, tu) => {
    for (const m of t.matchAll(DAU_DOAN)) {
      const at = tu + m.index; if (at && s[at - 1] !== '\n') continue; const truoc = at ? s.slice(s.lastIndexOf('\n', at - 2) + 1, at - 1) : ''; // dòng ngay trên
      if (m[2]) sua.push([at + m[1].length, m[0].length - m[1].length, '- ']);
      else if (m[3]) sua.push([at + m[1].length, 1, !truoc.trim() || /^\s*(?:=|[-+・]\s?)/.test(truoc) ? '' : '\n']);
      else if (truoc.trim() && !/^\s*=|\\\s*$|[[(]$/.test(truoc)) sua.push([at - 1, 0, '\n']);
    }
  };
  // Thói quen từ Word và Markdown ở đầu dòng: • là gạch đầu dòng; 1) 2) là danh sách số; a) b) và "Nhãn: giá trị" mỗi mục một dòng; =Tên thiếu dấu cách; "/ 5" không phải mục giải nghĩa
  const HAI = /^[ \t]*\d{1,2}\)[ \t]+\S/, CHU = /^[ \t]*[a-z]\)[ \t]+\S/, NHAN = /^\p{L}[^:：.!?\n]{0,30}[:：][ \t　]*\S.{0,90}$/u;
  // Luận văn: Lời cam đoan, Tóm tắt, Danh mục từ viết tắt… viết như một mục thường thì vẫn không tính là chương
  const chuong = [...luan ? s.matchAll(/^=[ \t]*(?=[^\s=])([^\n<]*?)[ \t]*(?=$|<[^\n]*$)/gm) : []].filter(m => doan.some(d => d.kieu === 'chu' && m.index >= d.tu && m.index < d.den) && !boQua(m.index)), rieng = chuong.filter(m => MUC_RIENG.test(boDau(m[1].trim()))), dauBai = chuong.find(m => !rieng.includes(m))?.index;
  for (const m of rieng) sua.push([m.index, m[0].indexOf(m[1], 1), '#unnumbered['], [m.index + m[0].indexOf(m[1], 1) + m[1].length, 0, ']']);
  const quenTay = (t, tu) => {
    if (dauBai >= tu && dauBai < tu + t.length) sua.push([dauBai, 0, '#vao-bai\n\n']);
    for (const m of t.matchAll(/(?<=^[ \t]*)#appendix(?=[ \t]*$)/gm)) sua.push([tu + m.index, 9, (luan && !coDanhSach ? '#references ' : '') + '#vao-phu-luc; #set heading(numbering: so-phu-luc)']);
    const D = t.split('\n'); let at = tu; const daDong = !tu || s[tu - 1] === '\n', ke = (i, re) => re.test(D[i - 1] || '') && (i > 1 || daDong) || re.test(D[i + 1] || '');
    D.forEach((d, i) => {
      const a = at; at += d.length + 1; if (!i && !daDong || boQua(a)) return; let m;
      if ((m = /^([ \t]*)[•‣◦▪●](?=[ \t　]*\S)[ \t　]*/.exec(d)) && (m[0][m[0].length - 1] !== '●' && ke(i, /^[ \t]*[•‣◦▪●]/) || /^[ \t]*[•‣◦▪]/.test(d))) sua.push([a + m[1].length, m[0].length - m[1].length, '- ']);
      else if (HAI.test(d) && ke(i, HAI)) sua.push([a + d.indexOf(')'), 1, '.']);
      else if (CHU.test(d) && i && CHU.test(D[i - 1])) sua.push([a - 1, 0, ' \\']);
      else if ((m = /^=+(?=\p{Lu}\p{Ll})/u.exec(d))) sua.push([a + m[0].length, 0, ' ']);
      else if (/^[ \t]*\/[ \t]+[^:\n]*$/.test(d) && i + 1 < D.length) thoat(a + d.indexOf('/'));
    });
    // cả đoạn chỉ gồm các dòng "Nhãn: giá trị" (To:, From:, Subject:) thì giữ xuống dòng
    let dau = daDong ? 0 : 1; at = tu + (daDong ? 0 : D[0].length + 1); for (let i = dau; i <= D.length; i++) if (i === D.length || !D[i].trim()) { const nhom = D.slice(dau, i), cuoi = i === D.length && tu + t.length < s.length; if (nhom.length > 1 && !cuoi && nhom.every(x => NHAN.test(x) && !/^\s*[-+=/•]|https?:|\\\s*$/.test(x))) { let p = at; for (const x of nhom.slice(0, -1)) { p += x.length; sua.push([p, 0, ' \\']); p++; } } at += nhom.reduce((n, x) => n + x.length + 1, 0) + (D[i]?.length ?? 0) + 1; dau = i + 1; }
  };
  // Chữ Nhật đứng sát công thức trong dòng: thêm khoảng hở như giữa chữ Nhật và chữ Latin, thứ Typst chỉ tự thêm cho chữ
  const NHAT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u, HO = '#h(.25em, weak: true)', cachToan = (a, b) => { if (NHAT.test(s[a - 1] || '')) sua.push([a, 0, HO]); if (NHAT.test(s[b] || '')) sua.push([b, 0, HO]); };
  // Một ô của bảng được dựng riêng, nên dấu mở trong ô phải đóng trong ô: $ ` [ ] lẻ là chữ
  // Biểu tượng màu không có trong font nào của tool nên in ra ô trống
  const MAU = { '🟢': '1a7f37', '🟡': 'd99a00', '🟠': 'd9730d', '🔴': 'c01c28', '🔵': '1d4ed8' }, bieuTuong = (t, tu, bo = boQua) => { for (const m of t.matchAll(/(✅|❌|❎|🟢|🟡|🟠|🔴|🔵)\ufe0f?|(?<=[⚠✔✖☑])\ufe0f/gu)) if (!bo(tu + m.index)) sua.push([tu + m.index, m[0].length, !m[1] ? '' : MAU[m[1]] ? `#text(fill: rgb("#${MAU[m[1]]}"))[●]` : m[1] === '✅' ? '☑' : '✗']); };
  const suaO = (a, b) => {
    const manh = []; let p = a;
    for (let lap = true; lap;) { lap = false; const q = quet(s.slice(p, b)), g = p, ma = q.ma.map(([x, y]) => [x + g, y + g]);
      for (const d of q) { const x = s.slice(g + d.tu, g + d.den), tu = g + d.tu, le = d.kieu === 'toan' && (x.length < 2 || !x.endsWith('$')) || d.kieu === 'raw' && (x.length < 2 || !x.endsWith('`'));
        if (le) { thoat(tu); p = tu + 1; lap = p < b; break; }
        if (d.kieu === 'toan') { suaToan(x, tu); if (!/^\$\s/.test(x)) cachToan(tu, tu + x.length); } else if (d.kieu === 'chu') { suaKhoa(x, tu, true, ma); manh.push([tu, tu + x.length, ma]); } } }
    const mo = []; for (const [x, y, ma] of manh) for (let i = x; i < y; i++) { if (s[i] === '\\') { i++; continue; } if (trong(ma, i)) continue; if (s[i] === '[') mo.push(i); if (s[i] === ']' && mo.pop() == null) thoat(i); } mo.forEach(thoat);
    ghepDau(s, manh.map(([x, y]) => [x, y]), { lo: a, hi: b, boQua: i => boQuaO(i) || manh.some(([,, ma]) => trong(ma, i)), daThoat, thoat, thay: (i, bo, x) => sua.push([i, bo, x]) });
  };
  for (const { kieu, tu, den } of doan) {
    const t = s.slice(tu, den);
    if (kieu === 'chu') {
      suaKhoa(t, tu);
      // '=概要' thiếu dấu cách
      for (const m of t.matchAll(new RegExp(`^(=+)(?=[${CJK}])`, 'gmu'))) if (tu + m.index === 0 || s[tu + m.index - 1] === '\n') sua.push([tu + m.index + m[1].length, 0, ' ']);
      // xuống dòng giữa 2 chữ Nhật: nuốt khoảng trắng
      const re = new RegExp(`(?<=[${CJK}])[ \\t]*\\n[ \\t]*(?=[${CJK}])`, 'gu');
      for (let m; (m = re.exec(t));) {
        const dongTruoc = s.slice(s.lastIndexOf('\n', tu + m.index - 1) + 1, tu + m.index); if (DAU_DONG.test(t.slice(m.index + m[0].length))) continue;
        if (/^[ \t]+\S|^(?:[-+]|\d+\.)[ \t]/.test(dongTruoc) && /\n$/.test(m[0])) continue; // hết gạch đầu dòng, dòng sau không thụt vào là đoạn mới
        if (/^\s*=+/.test(dongTruoc) || /^\s*\/ /.test(dongTruoc)) continue; // tiêu đề phải giữ xuống dòng
        sua.push([tu + m.index, m[0].length, '/*\n*/']);
      }
      dauDong(t, tu); quenTay(t, tu); bieuTuong(t, tu);
    } else if (kieu === 'raw' && laBang(s, tu)) {
      const rao = /^`+[^\n`]*\n?/.exec(t)[0].length, dong = t.slice(rao).replace(/`+$/, ''); let p = tu + rao; for (const x of dong.split(/((?<!\\)[|\t]|\n)/)) { if (x && !/^[|\t\n]$/.test(x)) { suaO(p, p + x.length); bieuTuong(x, p, boQuaO); } p += x.length; }
    } else if (kieu === 'toan') {
      suaToan(t, tu); if (!/^\$\s/.test(t)) cachToan(tu, den);
    }
  }
  ghepDau(s, doan.filter(d => d.kieu === 'chu').map(d => [d.tu, d.den]), { lo: 0, hi: s.length, laBai: true, boQua, daThoat, thoat, thay: (i, bo, x) => sua.push([i, bo, x]) });
  // #link("…")[x]; y: Typst coi ; ngay sau lệnh là dấu hết lệnh nên không in
  const { laChu, het: hetNhom } = taoHetNgoac(s, doan);
  if (/[)\]];/.test(s)) for (const m of s.matchAll(/(?<!\\)#[\p{L}_][\p{L}\d_-]*(?:\.[\p{L}_][\p{L}\d_-]*)*(?=[(\[])/gu)) { if (laChu(m.index)?.kieu !== 'chu') continue; let j = m.index + m[0].length; while (s[j] === '(' || s[j] === '[') j = hetNhom(j); if (s[j] === ';') sua.push([j, 0, '\\']); }
  sua.sort((a, b) => a[0] - b[0]);
  let out = '', p = 0; const moc = [];
  for (const [at, bo, them] of sua) { out += s.slice(p, at); moc.push([out.length, at, them.length, bo]); out += them; p = at + bo; }
  out += s.slice(p);
  const ve = o => { let r = o; for (const [a, at, len, bo] of moc) { if (o < a) break; r = o < a + len ? at + Math.min(bo, o - a) : at + bo + (o - a - len); } return Math.max(0, Math.min(s.length, r)); };
  return { text: out, ve };
}

// Bỏ lệnh kèm đối số: #ten(…)[…]. Trả [phần còn lại, các đoạn […] đã bỏ]
function boLenh(s, ten) {
  const re = new RegExp(`#(?:${ten})(?=[(\\[])`, 'g'), ra = []; let out = '', p = 0;
  for (let m; (m = re.exec(s));) {
    let i = re.lastIndex; const dau = i;
    while (s[i] === '(' || s[i] === '[') { let sau = 0; do { const c = s[i]; if (c === '\\') i++; else if (c === '"' && s[dau] === '(') { i++; while (i < s.length && s[i] !== '"') i += s[i] === '\\' ? 2 : 1; } else if (s.startsWith('```', i)) { const j = s.indexOf('```', i + 3); i = j < 0 ? s.length : j + 2; } else if (c === '(' || c === '[') sau++; else if (c === ')' || c === ']') sau--; i++; } while (sau > 0 && i < s.length); }
    ra.push(s.slice(dau + 1, i - 1)); out += s.slice(p, m.index); p = re.lastIndex = i;
  }
  return [out + s.slice(p), ra];
}
// Đếm ký tự sẽ in ra (gần đúng), theo cách ISSCC đếm: tính cả khoảng trắng, không tính tiêu đề bài, hình, tham khảo
export function demChu(s, laTaiLieu = () => false) {
  s = quet(s).filter(d => d.kieu !== 'ghichu').map(d => s.slice(d.tu, d.den)).join('');
  const [than, tt] = boLenh(boLenh(s, 'figs?|tbl|zu|hyo|keywords|pagebreak')[0], 'abstract');
  const sach = x => x.replace(/^[=]+ .*$/gm, '').replace(/<[\p{L}\d_][\p{L}\d_\-.:]*>/gu, '').replace(/@([\p{L}\d_](?:[\p{L}\d_\-.:]*[\p{L}\d_\-])?)(\[\])?/gu, (_, k) => laTaiLieu(k) ? '[1]' : 'Fig. 1').replace(/\$([^$]*)\$/g, (_, m) => m.replace(/["\s]/g, '')).replace(/#\w+\(("[^"]*")?\)/g, '').replace(/#\w+(?=\[)|[*_\\]/g, '').replace(/\s+/g, ' ').trim();
  return { chu: sach(than), tomTat: sach(tt.join(' ')) };
}

// Nhãn khai báo trong bài: [{ khoa, loai, ten, vi }]
export function nhan(s) {
  const ra = [], doan = quet(s), laNhan = taoLaNhan(s, doan);
  for (const { kieu, tu, den } of doan) {
    if (kieu !== 'chu') continue;
    const re = /(?<!\\)<([\p{L}\d_][\p{L}\d_\-.:]*)>/gu, t = s.slice(tu, den);
    for (let m; (m = re.exec(t));) {
      const at = tu + m.index; if (trong(doan.ma, at) || !laNhan(at, m[1])) continue; const dau = s.lastIndexOf('\n', at - 1) + 1; const dong = s.slice(dau, at);
      let loai = 'nhãn', ten = dong.trim();
      const h = /^\s*(=+)\s+(.*)/.exec(dong);
      if (h) { loai = 'mục'; ten = h[2].trim(); }
      else {
        const truoc = s.slice(Math.max(0, at - 4000), at); const cuoi = (...ds) => Math.max(...ds.map(x => truoc.lastIndexOf(x))), kn = cuoi('#figs('), kz = Math.max(kn, cuoi('#fig(', '#zu(')), kh = cuoi('#tbl(', '#hyo('), km = cuoi('#code('), kt = /\$\s*$/.test(truoc);
        if (kt) { loai = 'công thức'; const x = truoc.replace(/\$\s*$/, ''); ten = x.slice(x.lastIndexOf('$') + 1).trim().slice(0, 60); }
        else if (km > Math.max(kz, kh)) { loai = 'mã nguồn'; ten = /\[([^\]]*)\]/.exec(truoc.slice(km))?.[1] ?? ''; }
        else if (Math.max(kz, kh) >= 0) { loai = kz > kh ? 'hình' : 'bảng'; const cat = truoc.slice(Math.max(kz, kh)), m2 = [...cat.matchAll(/\[((?:[^\[\]]|\[[^\]]*\])*)\]/g)].at(kn > kh && kn === kz ? -1 : 0); ten = m2 ? m2[1] : ''; }
      }
      ra.push({ khoa: m[1], loai, ten, vi: at });
    }
  }
  return ra;
}
export function trichDan(s) { const r = new Set(); for (const [tu, den] of coKhoaDuoc(s)) for (const m of s.slice(tu, den).matchAll(/@([\p{L}\d_][\p{L}\d_\-.:]*)/gu)) r.add(m[1]); return [...r]; }
