// Tab So bản: so bài đang mở (bản mới) với một bản cũ, nhận hoặc bỏ từng chỗ đổi, xuất PDF có đánh dấu
import { $, $$, el, bao, hoi } from './dom.js';
import { D, hinhXL } from './doc.js';
import { xuLyHinh } from './figures.js';
import { khacNgoai } from './diff.js';
import * as TL from './model.js';

// S: ô soạn; nap: thay cả bài; luu(): lưu, trả true nếu xong; chonFile(): hộp mở file, trả File hoặc null; dia(): bản đang nằm trên đĩa (File) hoặc null
// conSua(): có thay đổi chưa lưu không; giuTep(): file đang mở; doiRoi(): báo bài đã đổi; hienSoan(): cho ô soạn hiện ra; xuatPDF(cu): xuất PDF đánh dấu
export function taoSo({ S, nap, luu, chonFile, dia, conSua, giuTep, doiRoi, hienSoan, xuatPDF, veLai }) {
  let cu = null, tenCu = '';
  function bat(d, ten) { cu = d; tenCu = ten; hienSoan(); S.so(cu.text); veSo(); const c = S.choDoi()[0]; if (c) S.toi(c.tu); }
  function tat() { if (!cu) return; cu = null; S.so(null); veSo(); }
  async function doc(f) { try { const d = TL.docFile(await f.text()); if (d.template) throw new Error('Đây là file mẫu, không phải report'); return d; } catch (e) { bao(e.message); return null; } }
  const tenO = k => ({ lichSu: 'Lịch sử sửa đổi', dauTrang: 'Đầu trang', chanTrang: 'Chân trang' })[k] || $(`#f-tin [name=${k}]`)?.closest('label')?.innerText.split('\n')[0].trim() || TL.tenFileCua(k);
  const KIEU = { them: 'mới', bo: 'đã bỏ', doi: 'đã đổi' }, ngan = x => typeof x === 'string' && x ? `“${x.length > 40 ? x.slice(0, 40) + '…' : x}”` : '';
  async function layLai({ nhom, khoa }) {
    const bai = D; if (nhom === 'meta') D.meta[khoa] = structuredClone(cu.meta[khoa]); else if (nhom === 'tk') { const r = structuredClone(cu.refs.find(r => r.key === khoa)), i = D.refs.findIndex(r => r.key === khoa); if (i < 0) D.refs.push(r); else D.refs[i] = r; }
    else { const h = cu.images[khoa], x = await xuLyHinh(khoa, h); if (bai !== D) return; D.images[khoa] = h; hinhXL.set(khoa, x); }
    veLai(); doiRoi();
  }
  function veSo() {
    $('#so-dang').hidden = !cu; $('#so-chon').hidden = !!cu; $('#so-dia').hidden = !giuTep() || !conSua(); if (!cu) return;
    const ds = S.choDoi(), ngoai = khacNgoai(cu, D), dong = s => s.split('\n').map(x => x.trim()).find(Boolean) || '';
    $('#so-ten').textContent = `So với ${tenCu}`; $('#so-dem').textContent = ds.length ? `Còn ${ds.length} chỗ chưa duyệt` : cu.text === D.text ? 'Phần chữ giống hệt nhau' : 'Đã duyệt hết phần chữ';
    $('#so-nut').hidden = !ds.length; $('#so-pdf').disabled = cu.text === D.text && !ngoai.some(x => x.nhom === 'hinh');
    $('#so-ds').replaceChildren(...ds.map(c => el('a', { onclick: () => S.toi(c.tu) }, el('small', { textContent: `${c.dong}` }), dong(c.moi) ? el('span', { textContent: dong(c.moi).slice(0, 90) }) : el('del', { textContent: dong(c.cu).slice(0, 90) }))));
    $('#so-ngoai').replaceChildren(...(ngoai.length ? [el('h3', { textContent: 'Khác ở ngoài phần chữ' })] : []), ...ngoai.map(x => el('div', { className: 'hang' }, el('span', { textContent: `${x.nhom === 'meta' ? tenO(x.khoa) : x.nhom === 'hinh' ? 'Hình ' + x.khoa : 'Tài liệu @' + x.khoa}: ${x.nhom === 'meta' && typeof D.meta[x.khoa] === 'string' ? `${ngan(cu.meta[x.khoa]) || 'trống'} → ${ngan(D.meta[x.khoa]) || 'trống'}` : KIEU[x.kieu]}` }), el('span', { className: 'gian' }), x.kieu === 'them' ? null : el('button', { textContent: 'Lấy lại bản cũ', onclick: () => layLai(x) }))));
  }
  $('#so-cu').onclick = async () => { const f = await chonFile(); if (!f) return; const d = await doc(f); if (d) bat(d, f.name); };
  $('#so-dia').onclick = async () => { const f = await dia(); if (!f) return bao('Không đọc được file trên đĩa'); const d = await doc(f); if (d) bat(d, 'bản đã lưu'); };
  $('#so-nhan').onclick = async () => { // bản người khác sửa thành bài đang mở, bản của mình thành bản cũ, lưu thì vẫn vào file của mình
    if (conSua() && !(await hoi('Report đang mở có thay đổi chưa lưu. Lưu lại rồi mở bản đã sửa?', 'Lưu') && await luu())) return;
    const f = await chonFile(); if (!f) return; const d = await doc(f); if (!d) return; const cuaMinh = structuredClone(D); await nap(d, { luu: giuTep(), sua: true }); bat(cuaMinh, 'bản của bạn');
  };
  $('#so-het').onclick = () => { S.duyetHet(true); }; $('#so-bo').onclick = () => { S.duyetHet(false); };
  $('#so-pdf').onclick = () => xuatPDF(cu); $('#so-thoi').onclick = tat;
  return { veSo, tat, dangSo: () => !!cu };
}
