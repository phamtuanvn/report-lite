// So hai bản của một bài. hopBai trộn hai bản thành một bài có đánh dấu chỗ thêm, chỗ bỏ để xuất PDF; khacNgoai liệt kê chỗ khác ở ngoài phần chữ.
// So theo khối (mục, đoạn, gạch đầu dòng, hình, bảng, công thức), khối nào sửa thì so tiếp từng từ. Công thức, lệnh, mã là một từ không cắt nhỏ, vì cắt ra thì Typst báo lỗi.
// Chữ bị bỏ được đổi thành chữ thường: nhãn, tham chiếu của bản cũ có thể không còn trong bản mới. Lệnh rl-… nằm trong template.typ
import { quet, taoHetNgoac, thoatChu } from './scan.js';
import { bangTai, suaBang } from './table.js';

// Dãy con chung dài nhất của hai mảng chuỗi: [[i, j]…]
export function chung(a, b) {
  let d = 0, ca = a.length, cb = b.length; while (d < ca && d < cb && a[d] === b[d]) d++; while (ca > d && cb > d && a[ca - 1] === b[cb - 1]) { ca--; cb--; }
  const n = ca - d, m = cb - d, W = m + 1, L = new Uint16Array((n + 1) * W); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i * W + j] = a[d + i] === b[d + j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
  const ra = []; for (let i = 0; i < d; i++) ra.push([i, i]); for (let i = 0, j = 0; i < n && j < m;) if (a[d + i] === b[d + j]) ra.push([d + i++, d + j++]); else if (L[(i + 1) * W + j] >= L[i * W + j + 1]) i++; else j++;
  for (let i = 0; ca + i < a.length; i++) ra.push([ca + i, cb + i]); return ra;
}
// Đi qua hai mảng theo các cặp chung: gọi giong(i, j) cho cặp giống, khac([i…], [j…], i đầu, j đầu) cho đoạn khác nhau ở giữa
function duyet(a, b, cap, giong, khac) { let x = 0, y = 0; const day = (n, k) => Array.from({ length: n - k }, (_, i) => k + i); for (const [i, j] of [...cap, [a.length, b.length]]) { if (i > x || j > y) khac(day(i, x), day(j, y), x, y); if (i < a.length || j < b.length) giong(i, j); x = i + 1; y = j + 1; } }

const NHAN = /^[ \t]*<[\p{L}\d_][\p{L}\d_\-.:]*>/u, MA = /^#(?:let|set|show|import|include)\b/;
// Các đoạn không được cắt nhỏ: công thức, mã, chú thích, lệnh kèm đối số. Nhãn đứng ngay sau thì đi cùng
function nguyenKhoi(s) {
  const doan = quet(s), { laChu, het } = taoHetNgoac(s, doan), ra = [];
  for (const m of s.matchAll(/(?<!\\)#[\p{L}_][\p{L}\d_-]*(?:\.[\p{L}_][\p{L}\d_-]*)*/gu)) {
    if (m.index < (ra.at(-1)?.den ?? 0) || laChu(m.index)?.kieu !== 'chu') continue; let j = m.index + m[0].length; const ma = MA.test(m[0]);
    if (ma) { let d = 0; while (j < s.length && (d > 0 || s[j] !== '\n')) { const c = s[j]; if (c === '(' || c === '[') { j = het(j); continue; } if (c === '{') d++; if (c === '}') d--; j++; } } else while (s[j] === '(' || s[j] === '[') j = het(j);
    j = Math.min(j, s.length); if (!ma) j += NHAN.exec(s.slice(j, j + 200))?.[0].length ?? 0; ra.push({ kieu: ma ? 'ma' : 'lenh', tu: m.index, den: j });
  }
  const lenh = [...ra]; for (const d of doan) if (d.kieu !== 'chu' && !lenh.some(x => d.tu < x.den && d.den > x.tu)) { const n = d.kieu === 'toan' ? NHAN.exec(s.slice(d.den, d.den + 200))?.[0].length ?? 0 : 0; ra.push({ kieu: d.kieu, tu: d.tu, den: d.den + n }); }
  return ra.sort((a, b) => a.tu - b.tu);
}

// ---------- khối ----------
const DS = /^([ \t]*(?:[-+]|\d+\.)[ \t]+)([\s\S]*)$/, MUC = /^([ \t]*=+[ \t]+)([\s\S]*?)([ \t]*<[^<>\s]+>)?[ \t]*$/;
export function tachKhoi(s) { // [{ loai, chu, truoc: khoảng trống đứng trước }]
  const nk = nguyenKhoi(s), ra = []; let i = 0, dau = -1, cuoi = 0, k = 0;
  const day = z => { if (dau < 0) return; const chu = s.slice(dau, z).trimEnd(), t = chu.trimStart(), tr = nk.filter(d => d.tu >= dau && d.den <= z), mot = tr.length === 1 && s.slice(dau, tr[0].tu).trim() === '' && !s.slice(tr[0].den, z).trim() ? tr[0].kieu : ''; const loai = MUC.test(chu) && !chu.includes('\n') ? 'muc' : DS.test(chu) ? 'ds' : { lenh: 'lenh', ma: 'ma', ghichu: 'ghichu', raw: t.startsWith('```') ? 'raw' : 'doan', toan: /^\$\s/.test(t) ? 'toan' : 'doan' }[mot] || 'doan'; ra.push({ loai, chu, truoc: s.slice(cuoi, dau) }); cuoi = dau + chu.length; dau = -1; };
  while (i < s.length) {
    const h = s.indexOf('\n', i), d = s.slice(i, h < 0 ? s.length : h); let z = i + d.length;
    if (!d.trim()) { day(i); i = z + 1; continue; } if (/^[ \t]*(?:=+|[-+]|\d+\.)[ \t]/.test(d) || /^#(?:let|set|show|import)\b/.test(d) || /^\s*\/\//.test(d)) day(i); if (dau < 0) dau = i;
    for (; k < nk.length && nk[k].tu < z; k++) if (nk[k].tu >= i && nk[k].den > z) { const x = s.indexOf('\n', nk[k].den); z = x < 0 ? s.length : x; } // lệnh hay công thức dài nhiều dòng
    if (/^[ \t]*=+[ \t]/.test(d) || /^#(?:let|set|show|import)\b/.test(d) || /^\s*\/\//.test(d)) day(z); i = z + 1;
  }
  day(s.length); return ra;
}

// ---------- từ ----------
const CJK1 = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u, TU = /https?:\/\/[^\s)\]"]+|\\.|@[\p{L}\d_](?:[\p{L}\d_\-.:]*[\p{L}\d_])?(?:\[\])?|<[\p{L}\d_][\p{L}\d_\-.:]*>|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|(?:(?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])[\p{L}\p{M}\p{N}])+(?:[.,'’\-_](?:(?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])[\p{L}\p{M}\p{N}])+)*|\s+|[\s\S]/gu;
function tachTu(s) { // [{ t, loai, sau: khoảng trắng đứng sau }]
  const ra = []; let p = 0; const chu = z => { for (const [t] of s.slice(p, z).matchAll(TU)) { if (/^\s/.test(t)) { if (ra.length) ra.at(-1).sau += t; continue; } ra.push({ t, sau: '', loai: t === '*' || t === '_' ? 'dau' : t[0] === '<' && t.length > 1 ? 'nhan' : 'chu' }); } };
  for (const d of nguyenKhoi(s)) { chu(d.tu); if (d.kieu !== 'ghichu') ra.push({ t: s.slice(d.tu, d.den), sau: '', loai: d.kieu }); p = d.den; } chu(s.length); return ra;
}
const TRONG_DONG = /^#(?:link|footnote|strong|emph|sub|super|text|underline|strike|smallcaps|h|sym\.[\w.]+)(?![\w-])/;
const gonKT = s => s.replace(/\s+/g, ' ').trim(), boNhan = s => s.replace(/[ \t]*<[^<>\s]+>\s*$/, '');
const noiDung = s => { // các phần […] ngoài cùng của một lệnh: [[đầu, cuối]…], không kể ngoặc
  const doan = quet(s), { laChu, het } = taoHetNgoac(s, doan), ra = [], m = /^#[\p{L}_][\p{L}\d_.-]*/u.exec(s); if (!m) return ra; let i = m[0].length, sau = 0;
  while (i < s.length) { const d = laChu(i); if (d?.kieu !== 'chu') { i = d ? d.den : i + 1; continue; } const c = s[i]; if (c === '\\') { i += 2; continue; } if (c === '[') { const j = het(i); ra.push([i + 1, j - 1]); i = j; continue; } if (c === '(') sau++; else if (c === ')') sau--; else if (!sau) break; i++; }
  return ra;
};
// Phần bị bỏ, viết lại thành chữ thường
function chuBo(ds) {
  return ds.map(x => (x.loai === 'chu' ? /^\\/.test(x.t) ? x.t : thoatChu(x.t) : x.loai === 'toan' ? boNhan(x.t) : x.loai === 'raw' ? x.t : x.loai === 'lenh' ? noiDung(x.t).map(([a, b]) => chuBo(tachTu(x.t.slice(a, b)))).join(' ') : '') + x.sau.replace(/\s+/g, ' ')).join('').trim();
}
const bo = ds => { const x = chuBo(ds); return x && `#rl-bo[${x}]`; };
// Phần được thêm. null: bọc lại thì hỏng cú pháp (một nửa của *đậm*, nhãn đứng lẻ)
function them(ds) {
  if (['*', '_'].some(k => ds.filter(x => x.t === k).length % 2) || ds.some(x => x.loai === 'nhan') || ['[', ']'].some(k => ds.some(x => x.t === k))) return null;
  let ra = '', g = ''; const xa = () => { const x = g.trimEnd(); if (x) ra += `#rl-them[${x}]${g.slice(x.length)}`; g = ''; };
  for (const x of ds) if (x.loai === 'ma' || x.loai === 'lenh' && !TRONG_DONG.test(x.t)) { xa(); ra += themLenh(x.t) + x.sau; } else g += x.t + x.sau; xa(); return ra;
}
const noi = ds => { let ra = ''; for (const x of ds) if (x) ra += (/\]$/.test(ra) && /^[([.]/.test(x) ? '/**/' : '') + x; return ra; }; // #rl-them[a](b): Typst tưởng (b) là đối số
function hopChu(cu, moi) { // null: khác nhau quá nhiều hoặc không đánh dấu từng từ được
  const a = tachTu(cu), b = tachTu(moi), cap = chung(a.map(x => gonKT(x.t)), b.map(x => gonKT(x.t))), chu = x => x.loai !== 'dau' && /[\p{L}\p{N}$#]/u.test(x.t), giu = cap.filter(([i]) => chu(a[i])).length;
  if (giu * 2 < .4 * (a.filter(chu).length + b.filter(chu).length)) return null;
  const ra = []; let hong = false; duyet(a, b, cap, (i, j) => { if (b[j]) ra.push(b[j].t + b[j].sau); }, (x, y) => {
    const d = bo(x.map(i => a[i])), t = y.length ? them(y.map(j => b[j])) : ''; if (t == null) hong = true;
    if (d) ra.push(d + (t || x.length && /\s$/.test(a[x.at(-1)].sau) ? ' ' : '')); if (t) ra.push(t); });
  return hong ? null : noi(ra);
}
const hopDong = (cu, moi) => hopChu(cu, moi) ?? [bo(tachTu(cu)), them(tachTu(moi)) ?? moi].filter(Boolean).join(' ');

// ---------- lệnh, bảng ----------
const tenLenh = s => /^#([\w.-]+)/.exec(s)?.[1] || '', HINH = /^(?:figs?|zu)$/, BANG = /^(?:tbl|hyo)$/, tenHinh = s => [...s.matchAll(/"([^"\n]+\.(?:svg|png|jpe?g))"/gi)].map(m => m[1]);
const thayPhan = (s, ds, f) => { let ra = '', p = 0; ds.forEach(([a, b], i) => { ra += s.slice(p, a) + f(s.slice(a, b), i); p = b; }); return ra + s.slice(p); };
const themLenh = s => { const t = tenLenh(s); if (BANG.test(t) || HINH.test(t)) return thayPhan(s, noiDung(s), x => them(tachTu(x)) ?? x); return thayPhan(s, noiDung(s), x => hopVan('', x, new Set())); };
const boLenh = s => { const t = tenLenh(s), nd = noiDung(s), loai = HINH.test(t) ? 'hinh' : BANG.test(t) ? 'bang' : '', x = chuBo(tachTu(loai ? nd.map(([a, b]) => s.slice(a, b)).at(BANG.test(t) ? 0 : -1) || '' : nd.map(([a, b]) => s.slice(a, b)).join('\n'))); return x && `#rl-bo-khoi(loai: "${loai}")[${x}]`; };
// Ô thêm, ô bỏ trong bảng bọc bằng ký tự riêng, tbl trong template.typ đổi ra màu (chữ trong ô không gọi được lệnh của mẫu)
const oThem = x => x && `\uE020${x}\uE021`, oBo = x => { const t = chuBo(tachTu(x)).replace(/(?<!\\)\|/g, '\\|'); return t && `\uE022${t}\uE023`; };
function hangBang(s) { let h = s.split('\n').filter(x => x.trim()); if (/^[\s|:-]*--[\s|:-]*$/.test(h[1] || '')) h.splice(1, 1); if (h.length && /^\|.*\|\s*$/.test(h[0]) && h.every(x => x.startsWith('|'))) h = h.map(x => x.trim().replace(/^\||\|$/g, '')); h = h.map(x => x.split(/(?<!\\)[|\t]/).map(c => c.trim())); const n = Math.max(1, ...h.map(r => r.findLastIndex(c => c) + 1)); return h.map(r => Array.from({ length: n }, (_, i) => r[i] ?? '')); }
function hopBang(cu, moi) {
  const k0 = bangTai(cu, 1), k = bangTai(moi, 1); if (!k0 || !k) return null; const a = hangBang(k0.duLieu), b = hangBang(k.duLieu), ten = hopDong(k0.ten, k.ten);
  if (a[0]?.length !== b[0]?.length || k0.dau !== k.dau) return suaBang(moi, k, { ...k, ten: ten + ' #rl-doi("bang")' });
  const ra = [], o = (x, y) => gonKT(x) === gonKT(y) ? y : oBo(x) + (x && y ? ' ' : '') + oThem(y);
  duyet(a, b, chung(a.map(r => r.join('|')), b.map(r => r.join('|'))), (i, j) => { if (b[j]) ra.push(b[j]); }, (x, y) => {
    const con = new Set(x), nua = (r, q) => r.filter((c, n) => c && c === q[n]).length * 2 >= r.filter(Boolean).length; // cùng một hàng: ô đầu giống nhau, hoặc từ nửa số ô trở lên giống nhau
    for (const j of y) { const i = j < k.dau ? x.find(i => i === j) : x.find(i => con.has(i) && i >= k.dau && a[i][0] && a[i][0] === b[j][0]) ?? x.find(i => con.has(i) && i >= k.dau && nua(a[i], b[j])); if (i == null) { ra.push(b[j].map(oThem)); continue; } for (const z of x) if (z < i && con.delete(z) && z >= k.dau) ra.push(a[z].map(oBo)); con.delete(i); ra.push(j < k.dau ? b[j].map((c, n) => c && a[i][n] ? o(a[i][n], c) : c) : b[j].map((c, n) => o(a[i][n], c))); }
    for (const z of con) if (z >= k.dau) ra.push(a[z].map(oBo)); });
  return suaBang(moi, k, { ...k, ten, duLieu: ra.map(r => r.join(' | ')).join('\n') });
}
function hopLenh(cu, moi, hinhDoi) {
  const t = tenLenh(moi); if (t !== tenLenh(cu)) return null; if (BANG.test(t)) return hopBang(cu, moi);
  const x = noiDung(cu), y = noiDung(moi), hinh = HINH.test(t); if (x.length !== y.length) return hinh ? themLenh(moi) : null; const thay = hinh && (tenHinh(moi).some(n => hinhDoi.has(n)) || tenHinh(cu).join() !== tenHinh(moi).join());
  return thayPhan(moi, y, (s, i) => { const c = cu.slice(...x[i]); return (gonKT(c) === gonKT(s) ? s : hinh || TRONG_DONG.test(moi) ? hopDong(c, s) : hopVan(c, s, hinhDoi)) + (thay && i === y.length - 1 ? ' #rl-doi("hinh")' : ''); });
}

// ---------- cả bài ----------
const themKhoi = k => { if (k.loai === 'ma' || k.loai === 'ghichu') return k.chu; if (k.loai === 'lenh') return themLenh(k.chu); if (k.loai === 'toan' || k.loai === 'raw') return `#rl-them-khoi[${k.chu}]`; const [d, t, n] = phan(k); return d + (them(tachTu(t)) ?? t) + n; };
const boKhoi = k => { if (k.loai === 'ma' || k.loai === 'ghichu') return ''; if (k.loai === 'lenh') return boLenh(k.chu); if (k.loai === 'toan' || k.loai === 'raw') return `#rl-bo-khoi[${boNhan(k.chu)}]`; const [d, t] = phan(k), x = bo(tachTu(t)); return x && (k.loai === 'ds' ? d : '') + x; };
const phan = k => { const m = k.loai === 'muc' ? MUC.exec(k.chu) : k.loai === 'ds' ? DS.exec(k.chu) : null; return m ? [m[1], m[2], m[3] || ''] : ['', k.chu, '']; }; // [dấu đầu dòng, chữ, nhãn]
function doiKhoi(a, b, hinhDoi) {
  if (b.loai === 'ma' || b.loai === 'ghichu') return b.chu; if (b.loai === 'lenh') return hopLenh(a.chu, b.chu, hinhDoi) ?? [boLenh(a.chu), themLenh(b.chu)].filter(Boolean).join('\n\n');
  if (b.loai === 'toan' || b.loai === 'raw') return gonKT(boNhan(a.chu)) === gonKT(boNhan(b.chu)) ? b.chu : `#rl-bo-khoi[${boNhan(a.chu)}]\n\n#rl-them-khoi[${b.chu}]`;
  const [, x] = phan(a), [d, y, n] = phan(b); return d + (b.loai === 'doan' ? hopChu(x, y) ?? [bo(tachTu(x)), them(tachTu(y)) ?? y].filter(Boolean).join('\n\n') : hopDong(x, y)) + n;
}
const nhoTu = new WeakMap(), tapTu = k => { if (!nhoTu.has(k)) nhoTu.set(k, tachTap(k)); return nhoTu.get(k); }, tachTap = k => new Set(k.chu.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|(?:(?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])[\p{L}\p{N}])+/gu) || []);
function giong(a, b) { if (a.loai !== b.loai) return 0; if (a.loai === 'trong') return .1; if (a.chu === b.chu) return 1; if (a.loai === 'lenh') { if (tenLenh(a.chu) !== tenLenh(b.chu)) return 0; if (HINH.test(tenLenh(a.chu)) && tenHinh(a.chu).some(n => tenHinh(b.chu).includes(n))) return 1; const n = s => /<([^<>\s]+)>\s*$/.exec(s.chu)?.[1]; if (n(a) && n(a) === n(b)) return 1; } const x = tapTu(a), y = tapTu(b); let c = 0; for (const t of x) if (y.has(t)) c++; const d = 2 * c / Math.max(1, x.size + y.size); return d >= .35 || a.loai === 'ma' ? d : 0; }
function ghepCap(a, b, x, y) { // trong một đoạn khác nhau: khối cũ nào sửa thành khối mới nào
  if (x.length * y.length > 1e4) return x.slice(0, y.length).map((i, n) => [i, y[n]]).filter(([i, j]) => giong(a[i], b[j])); const n = x.length, m = y.length, g = x.map(i => y.map(j => giong(a[i], b[j]))), L = Array.from({ length: n + 1 }, () => new Float32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = Math.max(L[i + 1][j], L[i][j + 1], g[i][j] ? L[i + 1][j + 1] + g[i][j] : 0);
  const ra = []; for (let i = 0, j = 0; i < n && j < m;) if (L[i][j] === L[i + 1][j]) i++; else if (L[i][j] === L[i][j + 1]) j++; else ra.push([x[i++], y[j++]]); return ra;
}
function hopVan(cu, moi, hinhDoi) {
  const a = tachKhoi(cu), b = tachKhoi(moi), khoa = (k, ban) => gonKT(k.chu) + (k.loai === 'lenh' && tenHinh(k.chu).some(n => hinhDoi.has(n)) ? ban : ''); let ra = '', sauBo = false, cuoi = '';
  const day = (chu, loai, truoc) => { if (!chu) return; const day2 = truoc == null || sauBo; ra += !ra ? truoc ?? '' : day2 ? loai === 'ds' && cuoi === 'ds' ? '\n' : '\n\n' : truoc; ra += chu; sauBo = truoc == null; cuoi = loai; };
  duyet(a, b, chung(a.map(k => khoa(k, 'cu')), b.map(k => khoa(k, 'moi'))), (i, j) => { if (b[j]) day(b[j].chu, b[j].loai, b[j].truoc); }, (x, y) => {
    const cap = new Map(ghepCap(a, b, x, y).map(([i, j]) => [j, i])); let p = 0;
    for (const j of y) { const i = cap.get(j), toi = i ?? [...cap].find(([k]) => k > j)?.[1] ?? Infinity; for (; x[p] < toi; p++) day(boKhoi(a[x[p]]), a[x[p]].loai); if (i != null) { p++; day(doiKhoi(a[i], b[j], hinhDoi), b[j].loai, b[j].truoc); } else day(themKhoi(b[j]), b[j].loai, b[j].truoc); }
    for (; p < x.length; p++) day(boKhoi(a[x[p]]), a[x[p]].loai); });
  return ra + (/\s*$/.exec(moi)[0]);
}
const hinhKhac = (cu, moi) => new Set(Object.keys(moi.images).filter(n => cu.images[n] && cu.images[n].data !== moi.images[n].data));
export const hopBai = (cu, moi) => hopVan(cu.text, moi.text, hinhKhac(cu, moi));
// Cách dự phòng khi bản trên không dựng được: chỉ kẻ vạch cạnh đoạn mới hoặc đã sửa, không ghi chữ bị bỏ
export function hopTho(cu, moi) { const a = tachKhoi(cu.text), b = tachKhoi(moi.text), co = new Set(chung(a.map(k => gonKT(k.chu)), b.map(k => gonKT(k.chu))).map(([, j]) => j)); return b.map((k, j) => k.truoc + (k.loai === 'doan' && !co.has(j) ? `#rl-them-khoi[${k.chu}]` : k.chu)).join('') + '\n'; }

// Cho ô soạn: [[từ, đến] ở bản cũ, [từ, đến] ở bản mới, viết liền bốn số]…. Ghép dòng với dòng trước rồi mới so từng từ, để đoạn này không lẫn sang đoạn kia
export function doiDong(cu, moi) {
  const tach = s => { let p = 0; return s.split('\n').map(chu => { const k = { loai: chu.trim() ? 'doan' : 'trong', chu, tu: p }; p += chu.length + 1; return k; }); }, a = tach(cu), b = tach(moi), ra = [], A = cu.length, B = moi.length;
  const ghi = (x, x2, y, y2) => { if (x > A || y > B) { x--; x2--; y--; y2--; } x = Math.max(0, x); y = Math.max(0, y); x2 = Math.min(A, x2); y2 = Math.min(B, y2); if (x === x2 && y === y2) return; const c = ra.at(-1); if (c && c[1] >= x && c[3] >= y) { c[1] = x2; c[3] = y2; } else ra.push([x, x2, y, y2]); };
  const dau = (k, i, n) => k[i]?.tu ?? n + 1, tu = s => s.match(/\s+|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|(?:(?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])[\p{L}\p{M}\p{N}])+|[^]/gu) || [];
  const dong = (k, m) => { if (k.chu === m.chu) return; const x = tu(k.chu), y = tu(m.chu), vt = (ds, g) => { const r = [g]; for (const t of ds) r.push(r.at(-1) + t.length); return r; }, px = vt(x, k.tu), py = vt(y, m.tu); duyet(x, y, chung(x, y), () => {}, (i, j, i0, j0) => { ghi(px[i0], px[i0 + i.length], py[j0], py[j0 + j.length]); }); };
  const co = k => k.map((x, i) => i).filter(i => k[i].loai === 'doan'), ca = co(a), cb = co(b), moc = chung(ca.map(i => a[i].chu), cb.map(i => b[i].chu)).map(([i, j]) => [ca[i], cb[j]]); let i = 0, j = 0;
  const day = (n, k) => Array.from({ length: n - k }, (_, t) => k + t), khac = (n, m) => { if (n > i || m > j) ghi(dau(a, i, A), dau(a, n, A), dau(b, j, B), dau(b, m, B)); };
  for (const [m, n] of [...moc, [a.length, b.length]]) { for (const [x, y] of ghepCap(a, b, day(m, i), day(n, j))) { khac(x, y); dong(a[x], b[y]); i = x + 1; j = y + 1; } khac(m, n); i = m + 1; j = n + 1; }
  return ra;
}

// Chỗ khác nhau ở ngoài phần chữ: [{ nhom: 'meta' | 'hinh' | 'tk', khoa, kieu: 'them' | 'bo' | 'doi' }]
export function khacNgoai(cu, moi) {
  const ra = [], b = JSON.stringify, so = (nhom, x, y) => { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (b(x[k]) !== b(y[k])) ra.push({ nhom, khoa: k, kieu: !(k in x) ? 'them' : !(k in y) ? 'bo' : 'doi' }); }, tk = d => Object.fromEntries(d.refs.map(r => [r.key, r]));
  so('meta', cu.meta, moi.meta); so('hinh', cu.images, moi.images); so('tk', tk(cu), tk(moi)); return ra;
}
