// Chỗ con trỏ đang đứng cần gợi ý gì: ký hiệu đã dùng trong bài, đối số của lệnh, thứ chèn được ở dòng trống
import { quet, laBang } from './scan.js';

const KHONG_KY = new Set(['sum', 'product', 'integral', 'lim', 'log', 'max', 'min', 'sup', 'inf']); // sum_k: k là biến chạy, không phải tên ký hiệu
const KY_HIEU = /"[^"]*"|(?<![\w.])([A-Za-z]+(?:\.[a-z]+)*)_(?:"([^"\n]+)"|([A-Za-z0-9]+))(?![\w"])/g;
// Ký hiệu có chỉ số trong các công thức của bài, dùng nhiều đứng trước: [{ khoa: V_out, chen: V_"out", goc, chi, lan }]
// mo: chỗ $ mở công thức đang gõ, vi: chỗ bắt đầu chữ đang gõ. Công thức đang gõ thường chưa có $ đóng nên phần trước và phần sau quét riêng
export function kyHieuDaDung(s, mo, vi) {
  const kho = new Map(), dem = t => { for (const [, goc, kep, tran] of t.matchAll(KY_HIEU)) {
    if (!goc || KHONG_KY.has(goc)) continue;
    const chi = kep ?? tran, khoa = kep != null && !/^[A-Za-z0-9]{2,}$/.test(kep) ? `${goc}_"${kep}"` : `${goc}_${chi}`, x = kho.get(khoa) || { khoa, goc, chi, lan: 0, kep: 0 }; x.lan++; if (kep != null) x.kep++; kho.set(khoa, x); // V_"n" chữ đứng khác V_n chữ nghiêng
  } };
  const doan = t => { for (const { kieu, tu, den } of quet(t)) if (kieu === 'toan') dem(t.slice(tu, den)); else if (kieu === 'raw' && laBang(t, tu)) for (const [m] of t.slice(tu, den).matchAll(/\$[^$\n]*\$/g)) dem(m); };
  const het = s.indexOf('\n\n', vi); doan(s.slice(0, mo)); dem(s.slice(mo + 1, vi)); if (het >= 0) doan(s.slice(het));
  return [...kho.values()].sort((a, b) => b.lan - a.lan).map(({ kep, ...x }) => ({ ...x, chen: kep * 2 > x.lan ? `${x.goc}_"${x.chi}"` : x.khoa }));
}

// Con trỏ ở trong ngoặc của #fig, #figs, #tbl, #status: { lenh, loai: 'chuoi', tu } là trong chuỗi tên hình hoặc kết luận,
// { lenh, loai: 'doi', tu, du, da } là chỗ gõ tuỳ chọn. du: đã đủ các phần bắt buộc, da: tuỳ chọn đã ghi
export function trongLenh(s, vi) {
  const goc = Math.max(0, vi - 4000), ds = [...s.slice(goc, vi).matchAll(/[#＃](figs?|tbl|status|zu|hyo)\(/g)].reverse();
  for (const m of ds) {
    const lenh = { zu: 'fig', hyo: 'tbl' }[m[1]] || m[1], lop = ['(']; let i = goc + m.index + m[0].length, dau = i, du = false; // dau: đầu đối số đang gõ
    const da = [];
    for (; i < vi && lop.length; i++) {
      const c = s[i], trong = lop.at(-1);
      if (c === '\\') { i++; continue; }
      if (s.startsWith('```', i)) { const j = s.indexOf('```', i + 3); if (j < 0 || j + 3 > vi) return null; i = j + 2; if (lenh === 'tbl' && lop.length === 1) du = true; continue; }
      if (c === '"' && trong === '(') {
        let j = i + 1; while (j < vi && s[j] !== '"') j += s[j] === '\\' ? 2 : 1;
        if (j >= vi) return lenh !== 'tbl' && !s.slice(dau, i).trim() && (lenh === 'figs' || lop.length === 1 && dau === goc + m.index + m[0].length) ? { lenh, loai: 'chuoi', tu: i + 1 } : null;
        i = j; continue;
      }
      if (c === '(' || c === '[') { lop.push(c); dau = i + 1; }
      else if (c === (trong === '(' ? ')' : ']')) { lop.pop(); if (c === ']' && lop.length === 1 && lenh !== 'tbl') du = true; }
      else if (c === ',' && trong === '(') { dau = i + 1; }
      else if (c === ':' && lop.length === 1) da.push(s.slice(dau, i).trim());
    }
    if (!lop.length) continue;
    const go = /^\s*([a-z]*)$/.exec(s.slice(dau, vi)); if (lop.length > 1 || lenh === 'status' || !go || dau === goc + m.index + m[0].length) return null;
    return { lenh, loai: 'doi', tu: vi - go[1].length, du, da };
  }
  return null;
}
export const TUY_CHON = {
  fig: [['w', '60%', 'w: ${60%}'], ['h', '95mm', 'h: ${60mm}'], ['float', 'true', 'float: true'], ['wide', 'true', 'wide: true']],
  figs: [['cols', '2', 'cols: ${2}'], ['w', '100%', 'w: ${80%}'], ['h', '95mm', 'h: ${60mm}'], ['float', 'true', 'float: true'], ['wide', 'true', 'wide: true']],
  tbl: [['cols', '(auto, 1fr)', 'cols: (${auto, 1fr})'], ['header', '2, false', 'header: ${2}'], ['mark', 'true', 'mark: true'], ['align', '"lcr"', 'align: "${lcr}"'], ['wide', 'true', 'wide: true']],
};
export const KET_LUAN = ['GO', 'NO-GO', 'Conditional', 'PASS', 'FAIL', 'TBD', '合格', '不合格'];

export const khongDau = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase().replace(/\u0111/g, 'd');
// Dòng chỉ có con trỏ, hoặc mới gõ vài chữ để tìm: { tu, loc }
export function dongChen(s, vi) {
  const m = /(?:^|\n)[ \t]*([\p{L}\p{M} ]{0,24})$/u.exec(s.slice(Math.max(0, vi - 60), vi)); if (!m || !/^[ \t]*(?:\n|$)/.test(s.slice(vi))) return null;
  if (vi > 60 && m.index === 0 && s[vi - 60] !== '\n') return null; // dòng dài hơn đoạn vừa cắt
  if (quet(s).some(d => d.kieu !== 'chu' && vi > d.tu && vi < d.den) || trongNgoac(s, vi)) return null;
  return { tu: vi - m[1].length, loc: m[1].trim() };
}
const trongNgoac = (s, vi) => { const m = [...s.slice(Math.max(0, vi - 4000), vi).matchAll(/[#＃]\w+\(/g)].at(-1); if (!m) return false; let d = 0; for (const c of s.slice(Math.max(0, vi - 4000) + m.index, vi).replace(/```[\s\S]*?```|"[^"\n]*"|\[[^\[\]]*\]/g, '')) { if (c === '(') d++; if (c === ')' && !--d) return false; } return d > 0; };
