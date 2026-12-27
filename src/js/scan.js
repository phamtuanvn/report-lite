// Quét nguồn: chia text thành đoạn { kieu, tu, den }. kieu: chu | toan | raw | ghichu | chuoi
export function quet(s) {
  const ra = []; let i = 0, d = 0; const n = s.length;
  const day = (k, a, b) => { if (b > a) ra.push({ kieu: k, tu: a, den: b }); };
  const toi = (k, j) => { day('chu', d, i); day(k, i, j); i = d = j; };
  let ngoac = 0; // độ sâu ngoặc trong lệnh #ham( ... )
  const lop = [];
  while (i < n) {
    const c = s[i];
    if (c === '\\') { i += 2; continue; }
    if (c === '`') {
      let k = 1; while (s[i + k] === '`') k++;
      if (k === 2) { i += 2; continue; }
      const j = s.indexOf('`'.repeat(k), i + k); toi('raw', j < 0 ? n : j + k); continue;
    }
    if (c === '/' && s[i + 1] === '/' && s[i - 1] !== ':') { let j = s.indexOf('\n', i); toi('ghichu', j < 0 ? n : j); continue; }
    if (c === '/' && s[i + 1] === '*') { let j = i + 2, sau = 1; while (j < n && sau) { if (s.startsWith('/*', j)) { sau++; j += 2; } else if (s.startsWith('*/', j)) { sau--; j += 2; } else j++; } toi('ghichu', j); continue; } // Typst cho lồng nhau
    if (c === '$') {
      let j = i + 1; while (j < n && s[j] !== '$') { if (s[j] === '\\') j++; else if (s[j] === '"') { const q = s.indexOf('"', j + 1); if (q > 0) j = q; } j++; }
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
  i = n; day('chu', d, n); return ra;
}

// het(i): i là chỗ mở ngoặc ( hoặc [, trả chỗ ngay sau ngoặc đóng của nó. laChu(i): đoạn của quet chứa vị trí i
export function taoHetNgoac(s, doan) {
  const laChu = i => { let a = 0, b = doan.length - 1; while (a <= b) { const m = a + b >> 1, d = doan[m]; if (i < d.tu) b = m - 1; else if (i >= d.den) a = m + 1; else return d; } };
  const het = i => { const mo = s[i++]; while (i < s.length) { const d = laChu(i); if (d?.kieu !== 'chu') { i = d ? d.den : i + 1; continue; } const c = s[i]; if (c === '\\') i += 2; else if (c === '[' || c === '(' && mo === '(') i = het(i); else if (c === (mo === '(' ? ')' : ']')) return i + 1; else i++; } return i; };
  return { laChu, het };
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
function laChuThuong(s, i, khoa) {
  const truoc = s.slice(Math.max(0, i - 200), i), sau = s.slice(i + 1, i + 100); if (/https?:\/\/[^\s"\])]*$/.test(truoc)) return false;
  const ten = /^[\p{L}\d_\-.:]*/u.exec(sau)[0];
  if (s[i] === '<') return !!ten && !/^[-.:]/.test(ten) && sau[ten.length] !== '>' && !/^br\s*\/?>/i.test(sau);
  if (s[i] === '@') { if (khoa.some(k => sau.startsWith(k) && !noiTiep.test(sau.slice(k.length).replace(/^[.:]+(?![\p{L}\d_-])/u, '')))) return false; return LA_SO.test(sau) || /[\w.+-]$/.test(truoc) && /^[\w-]+(?:\.[\w-]+)+/.test(sau); }
  if (!/\S$/.test(truoc) || !/^\S/.test(sau)) return true; if (/\[$/.test(truoc) && sau[0] === ']') return false;
  return !(TU_SO.test(truoc.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) || sau[0] === '@' || sau[0] === '$' && /\p{L}$/u.test(truoc) || /[\d$]$/.test(truoc) && LA_DON_VI.test(sau));
}
const MOC = '[①-⑳❶-❿※]|[（(][\\d０-９]{1,2}[)）](?=[ \\t　]*[\\p{Script=Han}\\p{Script=Katakana}])', DAU_DONG = new RegExp(`^(?:・|${MOC})`, 'u'), DAU_DOAN = new RegExp(`(?<=^|\\n)([ \\t]*)(?:(・)[ \\t　]*|(　)(?=[^\\s　])|(?=${MOC}))`, 'gu'); // (1)に示す, (1) is…: chữ xuống dòng giữa câu, không phải mục
// Sửa ngầm những chỗ hay vấp trước khi đưa cho Typst. Trả { text, ve(offset) -> offset nguồn }.
export function chuanBi(s, khoa = []) {
  // Ký hiệu full-width do IME: đổi 1:1 nên không lệch vị trí
  const goc = s;
  s = s.replace(/＠(?=[\p{L}\d_])/gu, (m, o) => khoa.some(k => goc.startsWith(k, o + 1)) ? '@' : m)
    .replace(/＃(?=(?:figs?|tbl|note|status|abstract|keywords|zu|hyo|youten|link|pagebreak|footnote|landscape)\b)/g, '#').replace(/^＝+(?=[ 　])/gm, m => '='.repeat(m.length)).replace(/^(=+)　/gm, '$1 ')
    .replace(/(?<![\p{L}\p{N}＊])＊(?=\p{L})([^＊\n|｜$]*[\p{L}\p{N}])＊(?!＊)/gu, '*$1*'); // ＊đậm＊. 電圧＊電流＊時間 là phép nhân, ＊1 và 氏名＊ là dấu ghi chú
  const sua = []; // [vị trí, số ký tự bỏ, chuỗi thêm]
  const laCJK = new RegExp(`[${CJK}]`, 'u');
  const suaToan = (t, tu) => {
    const re = /"(?:\\.|[^"\\])*"|_([A-Za-z][A-Za-z0-9]+)(?![\w(.])|_([A-Za-z])(?=\()/g;
    for (let m; (m = re.exec(t));) {
      if (m[1] && !BIET.has(m[1])) sua.push([tu + m.index + 1, m[1].length, `"${m[1]}"`]);
      else if (m[2]) sua.push([tu + m.index + 2, 0, ' ']);
    }
  };
  // Chữ mà Typst nuốt mất hoặc hiểu là lệnh: ~ @ < (xem laChuThuong), C:\a\b và \\may\thu-muc (đường dẫn), file://… (thành chú thích)
  const suaChu = (t, tu) => {
    const het = []; for (const m of t.matchAll(/(?<![\p{L}\d])[A-Za-z]:\\(?!u\{)[\p{L}\d][^\s"|)\]]*|(?<![^\s(（「])\\\\[\p{L}\d][^\s"|)\]\\]*\\[^\s"|)\]]*/gu)) { if (/[^\\]\\\\/.test(m[0])) continue; sua.push([tu + m.index, m[0].length, thoatChu(m[0])]); het.push([m.index, m.index + m[0].length]); }
    const them = (i, x) => { if (!het.some(([a, b]) => i >= a && i < b)) sua.push([tu + i, 0, x]); };
    for (const m of t.matchAll(/(?<!\\)[~@<]/g)) if (laChuThuong(s, tu + m.index, khoa)) them(m.index, '\\'); for (const m of t.matchAll(/(?<!https?):\/\//g)) them(m.index + 2, '\\'); for (const m of t.matchAll(/(?<!\\|https?:\/\/\S*)#(?=\d)/g)) them(m.index, '\\'); // #172: Typst đọc là mã, in ra 172
    return i => het.some(([a, b]) => i >= a && i < b);
  };
  const suaKhoa = (t, tu) => { // @khoaに → @khoa[]に
    const trongDuongDan = suaChu(t, tu);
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
  // Chữ Nhật đứng sát công thức trong dòng: thêm khoảng hở như giữa chữ Nhật và chữ Latin, thứ Typst chỉ tự thêm cho chữ
  const NHAT = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u, HO = '#h(.25em, weak: true)', cachToan = (a, b) => { if (NHAT.test(s[a - 1] || '')) sua.push([a, 0, HO]); if (NHAT.test(s[b] || '')) sua.push([b, 0, HO]); };
  const doan = quet(s);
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
      dauDong(t, tu);
    } else if (kieu === 'raw' && laBang(s, tu)) {
      let p = tu; for (const [i, x] of t.split(/(\$[^$\n]*\$)/).entries()) { if (i % 2) { suaToan(x, p); if (!/^\$\s/.test(x)) cachToan(p, p + x.length); } else suaKhoa(x, p); p += x.length; }
    } else if (kieu === 'toan') {
      suaToan(t, tu); if (!/^\$\s/.test(t)) cachToan(tu, den);
    }
  }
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
  const ra = [];
  for (const { kieu, tu, den } of quet(s)) {
    if (kieu !== 'chu') continue;
    const re = /<([\p{L}\d_][\p{L}\d_\-.:]*)>/gu, t = s.slice(tu, den);
    for (let m; (m = re.exec(t));) {
      const at = tu + m.index; const dau = s.lastIndexOf('\n', at - 1) + 1; const dong = s.slice(dau, at);
      let loai = 'nhãn', ten = dong.trim();
      const h = /^\s*(=+)\s+(.*)/.exec(dong);
      if (h) { loai = 'mục'; ten = h[2].trim(); }
      else {
        const truoc = s.slice(Math.max(0, at - 4000), at); const cuoi = (...ds) => Math.max(...ds.map(x => truoc.lastIndexOf(x))), kn = cuoi('#figs('), kz = Math.max(kn, cuoi('#fig(', '#zu(')), kh = cuoi('#tbl(', '#hyo('), kt = /\$\s*$/.test(truoc);
        if (kt) { loai = 'công thức'; const x = truoc.replace(/\$\s*$/, ''); ten = x.slice(x.lastIndexOf('$') + 1).trim().slice(0, 60); }
        else if (Math.max(kz, kh) >= 0) { loai = kz > kh ? 'hình' : 'bảng'; const cat = truoc.slice(Math.max(kz, kh)), m2 = [...cat.matchAll(/\[((?:[^\[\]]|\[[^\]]*\])*)\]/g)].at(kn > kh && kn === kz ? -1 : 0); ten = m2 ? m2[1] : ''; }
      }
      ra.push({ khoa: m[1], loai, ten, vi: at });
    }
  }
  return ra;
}
export function trichDan(s) { const r = new Set(); for (const [tu, den] of coKhoaDuoc(s)) for (const m of s.slice(tu, den).matchAll(/@([\p{L}\d_][\p{L}\d_\-.:]*)/gu)) r.add(m[1]); return [...r]; }
