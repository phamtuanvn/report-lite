// Hộp Mới: trang trắng, mẫu riêng của người dùng, khung có sẵn mục, bài mẫu
import { $, el, ve1, nutBt, bao, hoi } from './dom.js';
import { giaiChu } from './engine.js';
import { D, BAN_DAU } from './doc.js';
import * as TL from './model.js';
import { dsMau, coMau, luuMau, xoaMau, tuMau } from './templates.js';

const docKho = async id => JSON.parse(await giaiChu(id));
export const baiMau = async l => { const d = TL.docFile(JSON.stringify(await docKho('d-mau-' + l))); d.meta.date = TL.homNay(l); return d; };
function phac(text, { kieu, khung, mucLuc, bia } = {}) { // phác trang đầu theo đúng những gì khung bật và thứ tự mục, bảng, hình
  const hai = kieu === 'hai', rong = hai ? 16 : 34, net = (d, m, w = 1) => { r += `<path d="${d}" stroke="${m}" stroke-width="${w}" fill="none"/>`; }; let x = 6, y = 6, r = '';
  if (khung) { net('M25 4h15v7h-15zM30 4v7M35 4v7M25 6h15', '#8d9aab', .7); y = 16; }
  if (bia) { net('M10 27h26M14 31h18', '#17202e', 2); net('M17 37h12M19 40h8', '#b9c3cf'); net('M6 50h34v7h-34zM6 53h34M13 50v7M34 50v7', '#8d9aab', .7); return ve1('phac', r, '0 0 46 64'); }
  net(`M13 ${y}h20`, '#17202e', 2.2); net(`M17 ${y + 3.5}h12`, '#b9c3cf'); y += 9;
  if (mucLuc) { for (let k = 0; k < 4; k++, y += 2.6) { net(`M${k % 3 ? 8 : 6} ${y}h${k % 2 ? 9 : 12}`, '#8d9aab', .9); r += `<path d="M21 ${y}h19" stroke="#b9c3cf" stroke-width=".8" stroke-dasharray=".8 1.4"/>`; } y += 3; }
  const dau = y;
  for (const d of text.split('\n')) {
    if (y > 58) { if (!hai || x > 6) break; x = 24; y = dau; }
    if (/^=+ /.test(d)) { net(`M${hai ? x + 4 : x} ${y}h${hai ? 8 : 13}`, '#5a6778', 2); y += 4; }
    else if (/^#status/.test(d)) { r += `<path d="M${x} ${y - 1}h${rong}v7h-${rong}z" fill="#d9f0e0"/><path d="M${x} ${y - 1}h9v7h-9z" fill="#1a7f37"/>`; y += 10; }
    else if (/^#tbl/.test(d)) { const w = rong - (hai ? 0 : 6), a = x + (hai ? 0 : 3); net(`M${a} ${y}h${w}v7h-${w}zM${a} ${y + 3.5}h${w}M${a + w / 3} ${y}v7M${a + w * 2 / 3} ${y}v7`, '#8d9aab', .8); y += 11; }
    else if (/^#fig/.test(d)) { r += `<path d="M${x + rong * .17} ${y}h${rong * .66}v8h-${rong * .66}z" fill="#dbe6fd"/>`; y += 12; }
    else if (/^#note/.test(d)) { r += `<path d="M${x} ${y - 1}h${rong}v5h-${rong}z" fill="#dbe6fd"/><path d="M${x + .5} ${y - 1}v5" stroke="#1d4ed8"/>`; y += 8; }
    else if (/^(\/\/|[-+] |\$|#abstract|#keywords|[^#`\]\s])/.test(d) && !d.includes('|')) { for (let k = hai || kieu === 'isscc' ? 3 : 1; k-- && y < 60;) { net(`M${x} ${y}h${rong - 1}`, '#d3dae3'); y += hai ? 2.5 : 4; } if (hai) y += 1.5; }
  }
  return ve1('phac', r, '0 0 46 64');
}
let veLai = null; // vẽ lại danh sách khi hộp Mới đang mở
async function catMau(d, ten, ghiChu) { // hỏi trước khi thay mẫu cùng tên. Trả true nếu đã cất
  try {
    if (await coMau(ten) && !await hoi(`Đã có mẫu tên “${ten}”. Thay bằng bản mới?`, 'Thay mẫu')) return false;
    await luuMau(d, ten, ghiChu); await veLai?.(); return true;
  } catch (e) { bao('Không cất được mẫu trong trình duyệt này: ' + e.message); return false; }
}
export async function nhapMau(d) { const ten = String(d.template.name || d.meta.title || 'report').trim(); if (await catMau(d, ten, String(d.template.note || ''))) bao(`Đã thêm mẫu “${ten}” vào nút Mới`); }
function moLuuMau() { // report đang mở → mẫu
  const h = $('#h-mau'), loi = s => { h.querySelector('.bao').textContent = s; }; loi(''); $('#mau-ten').value = D.meta.title; $('#mau-chu').value = '';
  $('#f-mau').onsubmit = async e => { e.preventDefault(); const ten = $('#mau-ten').value.trim(); if (!ten) return loi('Điền tên mẫu'); if (await catMau(D, ten, $('#mau-chu').value.trim())) { h.close(); bao(`Đã thêm mẫu “${ten}” vào nút Mới`); } };
  h.showModal(); $('#mau-ten').select();
}
// boDuoc(): hỏi trước khi bỏ bài đang mở; nap(d): mở bài; luuRa: hộp lưu file; moTep(f): mở file report hay file mẫu
export async function moMoi({ boDuoc, nap, luuRa, moTep }) {
  const h = $('#h-moi'), nn = $('#moi-nn'), khung = await docKho('d-khung'), mau = { vi: await docKho('d-mau-vi'), en: await docKho('d-mau-en'), ja: await docKho('d-mau-ja') }, ui = document.documentElement.lang;
  const nut = (ten, mota, text, tao, k = {}) => el('button', { className: 'lon', onclick: async () => { h.close(); if (await boDuoc()) await nap(await tao()); } }, phac(text, k), el('div', {}, el('b', { textContent: ten }), el('span', { textContent: mota })));
  const trang = (l, k) => { const d = TL.moi(); Object.assign(d.meta, { lang: l, date: TL.homNay(l) }); if (k) { d.text = k.text; d.meta.title = k.ten; Object.assign(d.meta, { kieu: k.kieu || 'mot', khung: k.khung, mucLuc: k.mucLuc, bia: k.bia, dsHinh: k.kieu === 'luan', lichSu: k.lichSu ? [['1.0', d.meta.date, BAN_DAU[l], '']] : [] }); } return d; };
  const cuaToi = m => el('div', { className: 'cua-toi' }, m.loi ? el('button', { className: 'lon', onclick: () => bao(m.loi) }, phac(''), el('div', {}, el('b', { textContent: m.name }), el('span', { textContent: m.loi }))) : nut(m.name, m.note || 'Mẫu của tôi', m.d.text, () => tuMau(m.report, BAN_DAU), m.d.meta),
    nutBt('tai', 'Xuất mẫu ra file', () => luuRa(m.name.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 80) + '.template.json', { description: 'Report Lite', accept: { 'application/json': ['.json'] } }, async () => new Blob([m.report], { type: 'application/json' }))),
    nutBt('xoa', 'Xoá mẫu', async () => { if (!await hoi(`Xoá mẫu “${m.name}”? Report đã tạo từ mẫu không bị ảnh hưởng.`, 'Xoá')) return; try { await xoaMau(m.name); } catch (e) { bao(e.message); } await veLai(); }, 'xoa'));
  let mauRieng = []; veLai = async () => { try { mauRieng = await dsMau(); } catch (e) { console.warn(e); mauRieng = []; } ve(); };
  const ve = () => { const l = nn.value; $('#moi-ds').replaceChildren(nut('Trang trắng', 'Chỉ có phần đầu trang', '', () => trang(l)), ...mauRieng.map(cuaToi),
    ...[['', 'Công việc'], ['school', 'Trường học'], ['paper', 'Bài báo']].flatMap(([nhom, ten]) => [el('h3', { textContent: ten }), ...Object.values(khung).filter(k => (k.en.nhom || '') === nhom).map(k => { // khung chỉ có tiếng Anh thì dùng tiếng Anh cho mọi lựa chọn
      const lk = k[l] ? l : 'en', kl = k[lk], ku = k[ui] || k.ui?.[ui] || k.en; return nut(ui === lk ? kl.ten : `${kl.ten} · ${ku.ten}`, ku.mota, kl.text, () => trang(lk, kl), kl); })]), el('h3', { textContent: 'Xem thử' }),
    nut('Bài mẫu', 'Có sẵn hình, bảng, công thức, tài liệu tham khảo để xem cách viết', mau[l].text, () => baiMau(l), { khung: true, mucLuc: true })); };
  $('#mau-luu').onclick = moLuuMau; $('#mau-nhap').onclick = () => el('input', { type: 'file', accept: '.json', onchange: e => { if (e.target.files[0]) moTep(e.target.files[0]); } }).click();
  nn.value = D.meta.lang; nn.onchange = ve; await veLai(); h.showModal();
}
