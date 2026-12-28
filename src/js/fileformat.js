// Tên trường trong file report là tiếng Anh, để ai mở file ra cũng đọc hiểu. Trong code vẫn dùng tên cũ, đổi qua lại ở đây.
// Bản 1 của định dạng (tool v0.1.0) ghi thẳng tên trong code; docTen đọc được cả hai. Đã phát hành thì không đổi tên nào ở cột phải nữa
const TEN = {
  mat: 'confidentiality', kieu: 'layout', fThan: 'bodyFont', fMuc: 'headingFont', co: 'fontSize', mucLuc: 'tableOfContents', bia: 'coverPage', khung: 'approvalBox', duyet: 'approver', kiem: 'checker', lichSu: 'history',
  noiBo: 'internalDomains', dauTrang: 'header', chanTrang: 'footer', dauCheo: 'watermark', dauMau: 'watermarkColor', dauDam: 'watermarkStrength', chimChu: 'repeatedText', chimHinh: 'backgroundImage', banQuyen: 'copyright',
  truong: 'school', mssv: 'studentId', gvhd: 'advisor', logo: 'logo', le: 'margins', coChu: 'fontPoints', gian: 'lineSpacing', dsHinh: 'listsOfFigures', trich: 'citationStyle',
};
const FONT = { hep: 'arial-narrow', plexs: 'ibm-plex-serif', plex: 'ibm-plex-sans', bvn: 'be-vietnam-pro' };
const GIA_TRI = { kieu: { mot: 'one-column', hai: 'two-column', luan: 'thesis' }, fThan: FONT, fMuc: FONT, co: { thuong: 'normal', to: 'large' }, dauMau: { do: 'red', xam: 'gray', xanh: 'blue' }, trich: { mu: 'superscript' }, dauDam: { nhat: 'light', vua: 'medium', dam: 'strong' } };
const O = { lichSu: ['version', 'date', 'change', 'author'], dauTrang: ['left', 'center', 'right'], le: ['left', 'right', 'top', 'bottom'] }; O.chanTrang = O.dauTrang; // trong code là mảng, trong file là đối tượng
const THEM = new Set(['truong', 'mssv', 'gvhd', 'logo', 'le', 'coChu', 'gian', 'dsHinh', 'trich']); // trường thêm sau v0.1.8, ít bài dùng: để trống thì không ghi vào file
const REF = { loai: 'entryType', f: 'fields' };

const dao = o => Object.fromEntries(Object.entries(o).map(([a, b]) => [b, a])), lay = (o, k) => o && typeof k === 'string' && Object.hasOwn(o, k) ? o[k] : k, laDT = x => !!x && typeof x === 'object' && !Array.isArray(x);
const TEN_V = dao(TEN), REF_V = dao(REF), GIA_TRI_V = Object.fromEntries(Object.entries(GIA_TRI).map(([k, o]) => [k, dao(o)]));
const raO = (k, x) => Array.isArray(x) ? Object.fromEntries(O[k].map((n, i) => [n, x[i] ?? ''])) : x, vaoO = (k, x) => laDT(x) ? O[k].map(n => x[n] ?? '') : x;
const moi = (k, x, f) => k === 'lichSu' ? Array.isArray(x) ? x.map(y => f(k, y)) : x : O[k] ? f(k, x) : x;

export const tenFileCua = k => TEN[k] || k;
export function ghiTen(d) { // bài trong code → nội dung file
  const meta = Object.fromEntries(Object.entries(d.meta).filter(([k, x]) => x || !THEM.has(k)).map(([k, x]) => [lay(TEN, k), moi(k, lay(GIA_TRI[k], x), raO)]));
  return { ...d, ...d.review ? { review: { ...d.review, base: ghiTen(d.review.base) } } : {}, meta, refs: d.refs.map(r => Object.fromEntries(Object.entries(r).map(([k, x]) => [lay(REF, k), k === 'type' && x === 'noibo' ? 'internal' : x]))) };
}
export function docTen(d) { // nội dung file, bản nào cũng được → tên trong code. Chỗ sai kiểu để nguyên cho docFile báo
  const ra = { ...d };
  if (laDT(d.meta)) ra.meta = Object.fromEntries(Object.entries(d.meta).map(([k, x]) => { const c = lay(TEN_V, k); return [c, moi(c, lay(GIA_TRI_V[c], x), vaoO)]; }));
  if (Array.isArray(d.refs)) ra.refs = d.refs.map(r => laDT(r) ? Object.fromEntries(Object.entries(r).map(([k, x]) => [lay(REF_V, k), k === 'type' && x === 'internal' ? 'noibo' : x])) : r);
  return ra;
}
