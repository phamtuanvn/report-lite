// Hộp thêm, sửa tài liệu tham khảo: trang web, tài liệu nội bộ, BibTeX
import { $, bao } from './dom.js';
import { D, coKhoa, sachKhoa } from './doc.js';
import { nhan, doiKhoa } from './scan.js';
import * as TL from './model.js';

export const tenTuLink = u => { try { const p = decodeURIComponent(new URL(u).pathname).split('/').filter(Boolean).pop() || ''; return /\.[a-z0-9]{2,5}$/i.test(p) ? p.replace(/\.[a-z0-9]{2,5}$/i, '') : ''; } catch { return ''; } };
function chuanLink(u) { // đường dẫn ổ mạng Windows → file:
  u = u.trim().replace(/^"|"$/g, ''); const ma = s => encodeURI(s.replace(/\\/g, '/')).replace(/#/g, '%23');
  if (/^\\\\/.test(u)) return 'file:' + ma(u); if (/^[A-Za-z]:\\/.test(u)) return 'file:///' + ma(u); return u;
}
let xongTK, datBai;
export const gacTK = o => { ({ xongTK, datBai } = o); }; // xongTK(): gọi sau khi danh sách tài liệu đổi; datBai(s): thay cả chữ trong ô soạn
function theVao(r, m) { // thay mục r bằng m; đổi tên gọi thì các chỗ nhắc trong bài đổi theo
  D.refs[D.refs.indexOf(r)] = m;
  if (r.key !== m.key) datBai(doiKhoa(D.text, r.key, m.key, [r.key, ...D.refs.map(x => x.key), ...nhan(D.text).map(x => x.khoa)]));
}
export function moTK(type, r = null) {
  const h = $('#h-tk'), O = $('#f-tk').elements, loi = s => { h.querySelector('.bao').textContent = s; };
  $('#tk-h').textContent = type === 'web' ? 'Trang web' : 'Tài liệu nội bộ'; $('#tk-nhan-ngay').textContent = type === 'web' ? 'Ngày xem' : 'Ngày'; loi(''); for (const e of O) e.value = r?.[e.name] ?? '';
  if (!r && type === 'web') O.date.value = new Date().toLocaleDateString('sv'); h.querySelector('[data-k=no]').hidden = type === 'web';
  let tuGo = !!r; O.key.oninput = () => { tuGo = true; };
  const dien = () => { if (O.url.value && !O.title.value) O.title.value = tenTuLink(chuanLink(O.url.value)); if (!tuGo) O.key.value = sachKhoa(O.no.value || O.title.value); };
  O.url.onchange = O.title.oninput = O.no.oninput = dien;
  $('#tk-xong').onclick = () => {
    dien(); const v = Object.fromEntries([...O].map(e => [e.name, e.value.trim()])); v.url = chuanLink(v.url); let k = sachKhoa(v.key) || 'doc';
    if (!v.title) return loi('Điền tên tài liệu');
    if (r?.key !== k && coKhoa(k)) { if (tuGo) return loi(`Tên gọi “${k}” đã dùng`); let i = 2; while (coKhoa(`${k}-${i}`)) i++; k = `${k}-${i}`; }
    const m = { ...v, key: k, type };
    if (r) {
      theVao(r, m);
    } else D.refs.push(m);
    h.close(); xongTK();
  };
  h.showModal();
}
let dangSua = null; // mục BibTeX đang sửa, null là đang thêm
export function moBib(r = null, chu = '') {
  dangSua = r; $('#bib-h').textContent = r ? 'Sửa BibTeX' : 'Dán BibTeX'; $('#bib-xong').textContent = r ? 'Lưu' : 'Thêm'; $('#bib-y').hidden = !!r;
  $('#bib-dl').value = r ? TL.vietBib(r) : chu; $('#h-bib .bao').textContent = ''; $('#h-bib').showModal();
}
$('#bib-xong').onclick = () => {
  try {
    const ds = TL.docBib($('#bib-dl').value); if (!ds.length) throw new Error('Không thấy mục BibTeX nào (dạng @article{…})');
    if (dangSua) {
      if (ds.length > 1) throw new Error('Đang sửa một tài liệu nên chỉ để lại một mục'); const [m] = ds, k = m.key;
      if (k !== dangSua.key && coKhoa(k)) throw new Error(`Tên gọi “${k}” đã dùng`);
      theVao(dangSua, m); $('#h-bib').close(); return xongTK();
    }
    const nh = new Set(nhan(D.text).map(x => x.khoa)); for (const { key: k } of ds) if (nh.has(k) || D.refs.some(x => x.key === k && x.type !== 'bib')) throw new Error(`Tên gọi “${k}” đã dùng`);
    for (const r of ds) { const i = D.refs.findIndex(x => x.key === r.key); if (i >= 0) D.refs[i] = r; else D.refs.push(r); }
    $('#h-bib').close(); xongTK(); bao(`Đã thêm ${ds.length} tài liệu. Gõ @ để nhắc tới`);
  } catch (e) { $('#h-bib .bao').textContent = e.message; }
};
