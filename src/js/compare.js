// Tab Review, phần chỗ sửa: so bài đang mở (bản mới) với một bản cũ, nhận hoặc bỏ từng chỗ đổi, xuất PDF có đánh dấu.
// Bản cũ là file người dùng chọn, hoặc bản gốc nằm trong file khi đang có đợt review (góp ý thì ở reviewtab.js)
import { $, $$, el, bao, hoi } from './dom.js';
import { D, hinhXL } from './doc.js';
import { xuLyHinh } from './figures.js';
import { khacNgoai } from './diff.js';
import { banGoc, giuHinh } from './review.js';
import * as TL from './model.js';

// S: ô soạn; nap: thay cả bài; luu(): lưu, trả true nếu xong; chonFile(): hộp mở file, trả File hoặc null; dia(): bản đang nằm trên đĩa (File) hoặc null
// conSua(): có thay đổi chưa lưu không; giuTep(): file đang mở; doiRoi(): báo bài đã đổi; hienSoan(): cho ô soạn hiện ra; xuatPDF(cu): xuất PDF đánh dấu
export function taoSo({ S, nap, luu, chonFile, dia, conSua, giuTep, doiRoi, hienSoan, xuatPDF, veLai, doiNhe, batDuyet }) {
  let cu = null, tenCu = '', vai = null, hien = true; // vai: null là so với file, gop | duyet là trong đợt review. hien: ô soạn có hiện chữ cũ không
  const goc = () => vai ? D.review.accepted ?? cu.text : cu.text; // chữ dùng để tìm chỗ chưa duyệt
  const datSo = () => S.so(cu && hien ? goc() : null, vai === 'gop');
  const ngay = s => { const d = new Date(s); return isNaN(d) ? '' : d.toLocaleDateString(document.documentElement.lang); };
  function review(v) { vai = v; cu = banGoc(D); tenCu = `bản gốc ngày ${ngay(D.review.started)}`; datSo(); veLai(); }
  function bat(d, ten) { cu = d; tenCu = ten; vai = null; hien = true; hienSoan(); datSo(); veLai(); const c = S.choDoi(goc())[0]; if (c) S.toi(c.tu); }
  function tat() { if (!cu) return; cu = null; vai = null; S.so(null); veSo(); }
  async function doc(f) { try { const d = TL.docFile(await f.text()); if (d.template) throw new Error('Đây là file mẫu, không phải report'); return d; } catch (e) { bao(e.message); return null; } }
  const tenO = k => ({ lichSu: 'Lịch sử sửa đổi', dauTrang: 'Đầu trang', chanTrang: 'Chân trang' })[k] || $(`#f-tin [name=${k}]`)?.closest('label')?.innerText.split('\n')[0].trim() || TL.tenFileCua(k);
  const KIEU = { them: 'mới', bo: 'đã bỏ', doi: 'đã đổi' }, ngan = x => typeof x === 'string' && x ? `“${x.length > 40 ? x.slice(0, 40) + '…' : x}”` : '';
  async function layLai({ nhom, khoa }) {
    const bai = D; if (nhom === 'meta') D.meta[khoa] = structuredClone(cu.meta[khoa]); else if (nhom === 'tk') { const r = structuredClone(cu.refs.find(r => r.key === khoa)), i = D.refs.findIndex(r => r.key === khoa); if (i < 0) D.refs.push(r); else D.refs[i] = r; }
    else { const h = cu.images[khoa], x = await xuLyHinh(khoa, h); if (bai !== D) return; giuHinh(D, khoa); D.images[khoa] = h; hinhXL.set(khoa, x); }
    veLai(); doiRoi();
  }
  const coDoi = () => !!cu && (cu.text !== D.text || khacNgoai(cu, D).some(x => x.nhom === 'hinh')); // có gì để đánh dấu trong PDF không
  function veSo() {
    if (vai) { cu = banGoc(D); const g = hien ? S.goc() : null; if (g != null && g !== goc()) { D.review.accepted = g === cu.text ? undefined : g; doiNhe(); } }
    $('#so-dang').hidden = !cu; $('#so-chon').hidden = !!cu; $('#so-thoi').hidden = !!vai; $('#so-dia').hidden = !giuTep() || !conSua(); if (!cu) return;
    const ds = S.choDoi(goc()), ngoai = khacNgoai(cu, D), dong = s => s.split('\n').map(x => x.trim()).find(Boolean) || '';
    $('#so-ten').textContent = `So với ${tenCu}`; $('#so-dem').textContent = ds.length ? vai === 'gop' ? `Đã sửa ${ds.length} chỗ` : `Còn ${ds.length} chỗ chưa duyệt` : cu.text === D.text ? 'Phần chữ giống hệt nhau' : 'Đã duyệt hết phần chữ';
    $('#so-nut').hidden = !ds.length || vai === 'gop'; $('#so-pdf-y').hidden = !coDoi();
    $('#so-ds').replaceChildren(...ds.map(c => el('a', { onclick: () => S.toi(c.tu) }, el('small', { textContent: `${c.dong}` }), dong(c.moi) ? el('span', { textContent: dong(c.moi).slice(0, 90) }) : el('del', { textContent: dong(c.cu).slice(0, 90) }))));
    $('#so-ngoai').replaceChildren(...(ngoai.length ? [el('h3', { textContent: 'Khác ở ngoài phần chữ' })] : []), ...ngoai.map(x => el('div', { className: 'hang' }, el('span', { textContent: `${x.nhom === 'meta' ? tenO(x.khoa) : x.nhom === 'hinh' ? 'Hình ' + x.khoa : 'Tài liệu @' + x.khoa}: ${x.nhom === 'meta' && typeof D.meta[x.khoa] === 'string' ? `${ngan(cu.meta[x.khoa]) || 'trống'} → ${ngan(D.meta[x.khoa]) || 'trống'}` : KIEU[x.kieu]}` }), el('span', { className: 'gian' }), x.kieu === 'them' ? null : el('button', { textContent: 'Lấy lại bản cũ', onclick: () => layLai(x) }))));
  }
  $('#so-cu').onclick = async () => {
    const f = await chonFile(); if (!f) return; const d = await doc(f); if (!d) return;
    const k = await hoi(`So với bài đang mở, “${f.name}” là bản nào? Bản mới hơn thì được mở ra để bạn duyệt từng chỗ, lưu thì vẫn ghi vào file của bạn.`, 'Bản mới hơn', { an: true, khac: 'Bản cũ hơn' }); if (k) k === 'khac' ? bat(d, f.name) : moMoiHon(d);
  };
  $('#so-dia').onclick = async () => { const f = await dia(); if (!f) return bao('Không đọc được file trên đĩa'); const d = await doc(f); if (d) bat(d, 'bản đã lưu'); };
  async function moMoiHon(d) { // bản người khác sửa thành bài đang mở, bản của mình thành bản cũ, lưu thì vẫn vào file của mình
    if (conSua() && !(await hoi('Report đang mở có thay đổi chưa lưu. Lưu lại rồi mở bản đã sửa?', 'Lưu', { an: true }) && await luu())) return;
    const { review: r, ...cuaMinh } = structuredClone(D);
    if (!d.review) { await nap(d, { luu: giuTep(), sua: true }); return bat(cuaMinh, 'bản của bạn'); }
    const lech = d.review.base.text !== cuaMinh.text; // file có sẵn bản gốc và góp ý; so với bản mình đang giữ, để chỗ mình sửa sau khi gửi đi không mất mà không hay
    Object.assign(d.review, { accepted: undefined, base: { text: cuaMinh.text, meta: cuaMinh.meta, refs: cuaMinh.refs, imageNames: Object.keys(cuaMinh.images), images: Object.fromEntries(Object.entries(cuaMinh.images).filter(([n, h]) => d.images[n]?.data !== h.data)) } });
    await nap(d, { luu: giuTep(), sua: true }); if (lech) bao('Bài của bạn đã đổi sau khi gửi đi, nên các chỗ đó cũng nằm trong danh sách'); batDuyet();
  }
  for (const [n, nhan] of [['#so-het', true], ['#so-bo', false]]) $(n).onclick = () => { if (!hien) { hien = true; datSo(); veLai(); } S.duyetHet(nhan); };
  $('#so-thoi').onclick = tat;
  return { coDoi, xuatPDF: () => xuatPDF(cu), veSo, tat, review, dangSo: () => !!cu, dangHien: () => hien, hien(h) { hien = h; if (cu) { datSo(); veLai(); } }, con: () => cu ? S.choDoi(goc()).length : 0 };
}
