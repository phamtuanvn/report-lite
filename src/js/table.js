// Đọc và sửa lệnh #tbl đã có trong bài, và tìm chỗ chèn được một khối mới
import { quet, taoHetNgoac } from './scan.js';

// Con trỏ ở giữa một lệnh, một công thức hay khối mã nhiều dòng thì khối mới phải đứng sau nó
export function raKhoi(s, vi) {
  const doan = quet(s), { laChu, het } = taoHetNgoac(s, doan);
  for (const m of s.matchAll(/(?<!\\)[#＃][\p{L}_][\p{L}\d_.-]*(?=\()/gu)) { if (m.index >= vi) break; if (laChu(m.index)?.kieu !== 'chu') continue; const j = het(m.index + m[0].length); if (vi < j && s[j - 1] === ')') return j; }
  const d = doan.find(d => d.kieu !== 'chu' && vi > d.tu && vi < d.den); return d && s.slice(d.tu, d.den).includes('\n') ? d.den : vi;
}

// Bảng ở vị trí vi: { ten, duLieu, dau: số dòng tiêu đề, ngang: nằm trên trang ngang, tu, den, … }. Không đọc được thì null
export function bangTai(s, vi) {
  const doan = quet(s), { laChu, het } = taoHetNgoac(s, doan);
  for (const m of s.matchAll(/(?<!\\)#tbl(?=\()/g)) {
    if (m.index > vi) return null; if (laChu(m.index)?.kieu !== 'chu') continue;
    const mo = m.index + m[0].length, dong = het(mo), den = dong + /^(?:[ \t]*<[\p{L}\d_][\p{L}\d_\-.:]*>)?/u.exec(s.slice(dong))[0].length; if (vi >= den) continue; if (s[dong - 1] !== ')') return null;
    const doi = []; let dau = mo + 1; const day = z => { const x = s.slice(dau, z), a = dau + x.length - x.trimStart().length, b = dau + x.trimEnd().length; if (b > a) doi.push({ tu: a, den: b, chu: s.slice(a, b) }); };
    for (let i = mo + 1; i < dong;) { const d = laChu(i); if (d?.kieu !== 'chu') { i = d ? d.den : i + 1; continue; } const c = s[i]; if (c === '\\') i += 2; else if (c === '(' || c === '[') i = het(i); else { if (c === ',' || i === dong - 1) { day(i); dau = i + 1; } i++; } }
    const ten = doi.find(x => /^\[[\s\S]*\]$/.test(x.chu)), ma = doi.find(x => x.chu.startsWith('```')), r = ma && /^(`{3,})(?:[^\n`]*\n)?([\s\S]*?)\n?[ \t]*\1$/.exec(ma.chu), h = doi.find(x => /^header\s*:/.test(x.chu)), mk = doi.find(x => /^mark\s*:/.test(x.chu)); if (!ten || !r) return null;
    const gt = h?.chu.replace(/^header\s*:\s*/, ''), truoc = /#landscape\[\s*$/.exec(s.slice(0, m.index)), sau = /^\s*\]/.exec(s.slice(den)), ngang = !!(truoc && sau);
    return { ten: ten.chu.slice(1, -1), duLieu: r[2], dau: gt === 'false' ? 0 : +gt || 1, ngang, mau: /true/.test(mk?.chu), tu: m.index, den, ngoai: ngang ? [truoc.index, den + sau[0].length] : [m.index, den], o: { ten, ma, h, mk, rao: r[1], cuoi: doi.at(-1), doi } };
  }
  return null;
}
export const chonDau = n => n === 1 ? '' : `header: ${n || 'false'}`;
// Đổi bảng k (lấy từ bangTai) theo m, giữ nguyên nhãn và các tuỳ chọn khác. Trả cả bài
export function suaBang(s, k, m) {
  const { ten, ma, h, mk, rao, cuoi, doi } = k.o, sua = [];
  if (m.ten !== k.ten) sua.push([ten.tu, ten.den, `[${m.ten}]`]); if (m.duLieu !== k.duLieu) sua.push([ma.tu, ma.den, `${rao}\n${m.duLieu}\n${rao}`]);
  if (m.dau !== k.dau) { const x = chonDau(m.dau), i = doi.indexOf(h); if (!h) sua.push([cuoi.den, cuoi.den, ', ' + x]); else if (x) sua.push([h.tu, h.den, x]); else sua.push(i ? [doi[i - 1].den, h.den, ''] : [h.tu, doi[1].tu, '']); }
  if (!!m.mau !== k.mau) { if (!mk) sua.push([cuoi.den, cuoi.den, ', mark: true']); else sua.push([mk.tu, mk.den, `mark: ${!!m.mau}`]); }
  let b = s.slice(k.tu, k.den); for (const [tu, den, x] of sua.sort((a, b) => b[0] - a[0] || b[1] - a[1])) b = b.slice(0, tu - k.tu) + x + b.slice(den - k.tu);
  const [a, z] = m.ngang === k.ngang ? [k.tu, k.den] : k.ngoai; if (m.ngang && !k.ngang) b = `#landscape[\n${b}\n]`;
  return s.slice(0, a) + b + s.slice(z);
}
// Đoạn dán có phải là bảng không: dòng nào cũng có Tab ở giữa. Đoạn văn chỉ có vài Tab (gạch đầu dòng của Word, mã thụt đầu dòng) thì không
export const laBangDan = s => { const h = s.replace(/\n+$/, '').split('\n').filter(x => x.trim()); return h.length > 0 && h.every(x => x.includes('\t')) && h.some(x => /\S[^\n]*\t/.test(x)) && !h.every(x => /^\s*(?:[•·▪‣◦o§\-–*]|\(?\w{1,3}[.)])\t/.test(x)); };
// Hai dòng tiêu đề sau khi gộp ô trống: [dòng một, dòng hai], mỗi ô { chu, rong, cao }. Cùng cách với tbl trong template.typ
export function gopDau(a, b) {
  const n = Math.max(a.length, b.length), co = (r, c) => !!r[c]?.trim(), tren = [], duoi = [];
  for (let c = 0; c < n;) { let k = 1; if (co(a, c)) while (c + k < n && !co(a, c + k)) k++; const cao = k === 1 && !co(b, c) ? 2 : 1; tren.push({ chu: a[c] || '', rong: k, cao }); if (cao === 1) for (let i = c; i < c + k; i++) duoi.push({ chu: b[i] || '', rong: 1, cao: 1 }); c += k; }
  return [tren, duoi];
}
// Tiêu đề hai dòng chép từ Excel: ô gộp ngang thành ô trống ở dòng một, mà dòng hai ở đó lại có chữ (Spec | | rồi Min | Typ | Max)
export function haiDong(h) {
  if (h.length < 3) return false; const [a, b] = h, co = (r, c) => !!r[c]?.trim(), n = Math.max(a.length, b.length); let nhom = -1; const thuoc = [];
  for (let c = 0; c < n; c++) { if (co(a, c)) nhom = c; else if (nhom >= 0 && co(b, c)) thuoc[c] = thuoc[nhom] = true; }
  return thuoc.some(Boolean) && b.every((x, c) => !x.trim() || thuoc[c] && !/^[<>≤≥~±+\-−]*\s*[\d.,]+/.test(x.trim()));
}
// File CSV, TSV → các cột cách nhau bằng Tab như chép từ Excel. Dấu cách cột: thứ hay gặp nhất ở dòng đầu, vì Excel ở nhiều nước ghi bằng ;
export function docCSV(s) {
  s = s.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n'); const dau = s.slice(0, s.indexOf('\n') + 1 || undefined), cach = ['\t', ';', ','].map(c => [c, dau.split(c).length]).sort((a, b) => b[1] - a[1])[0][0], hang = [[]]; let o = '', kep = false;
  for (let i = 0; i < s.length; i++) { const c = s[i]; if (kep) { if (c === '"') { if (s[i + 1] === '"') { o += '"'; i++; } else kep = false; } else o += c; } else if (c === '"' && !o) kep = true; else if (c === cach) { hang.at(-1).push(o); o = ''; } else if (c === '\n') { hang.at(-1).push(o); o = ''; hang.push([]); } else o += c; }
  hang.at(-1).push(o); return hang.filter(h => h.some(x => x.trim())).map(h => h.map(x => x.trim().replace(/\s*\n\s*/g, '<br>').replace(/\t/g, ' ')).join('\t')).join('\n');
}
