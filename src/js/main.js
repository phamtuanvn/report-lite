import { $, $$, el, bao, moiLam, hoi } from './dom.js';
import { D, dungHinh, doiBai, hinhXL, coKhoa, khoaMoi, CT } from './doc.js';
import { taoSoan, trongToan } from './editor.js';
import { taoXem } from './preview.js';
import { khopMoc, noiSuy } from './sync.js';
import { docFont, layFont, themFont, xoaFont } from './fonts.js';
import { chonCho, guiTep, nhanTep } from './lastdir.js';
import { taoCongThuc } from './equation.js';
import { zip } from './zip.js';
import { gacChon } from './combo.js';
import { nhan, thoatChu, coHinh, quet } from './scan.js';
import { docCSV, bangTai, suaBang, chonDau, haiDong, gopDau, laBangDan, raKhoi } from './table.js';
import { tuWord } from './wordpaste.js';
import * as TL from './model.js';
import { taoEngine, giaiChu } from './engine.js';
import { taoNhap } from './drafts.js';
import { urlHinh, kichThuoc, xuLyHinh, sangPNG, thuNho, CANH_ANH } from './figures.js';
import { moMoi, baiMau, nhapMau } from './newreport.js';
import { gacTK, moTK, moBib, tenTuLink } from './references.js';
import { taoBang } from './panels.js';
import { taoTabAI } from './aitab.js';
import { taoSo } from './compare.js';
import { taoReview } from './reviewtab.js';
import { giuHinh } from './review.js';
import { hopBai, hopTho } from './diff.js';
import { lamRo, thieuTrongBai, oCuaBang, baiThuO, oHong, soatBai, demTu, loaiDan } from './explain.js'; import { docTraLoi } from './ai.js';
import { banSao, ghiBanSao, timThuMuc, chonThuMuc, tenThuMuc } from './sidecar.js';

let tepLuu = null, daSua = false;

// ---------- dựng trang ----------
const tt = s => { $('#tt').textContent = s; };
const E = taoEngine({ tt, hinh: hinhXL, dangGo: () => S.dangGo(), dungMot, layFont });
let lanDau = true, canVe = false, hongBai = false, choChon = false; // canVe: trang đang cũ hơn bài; choChon: bài có lỗi nhưng đang chọn dở trong danh sách gợi ý, nên chưa báo
const tuDung = () => { if (cx.tay) { canVe = true; $('#b-dung').classList.add('cho'); } else E.hen(); }; // cx.tay: chỉ dựng khi bấm
let thayDoi = []; // các chỗ gõ thêm từ lúc bắt đầu dựng, để vị trí lỗi trỏ đúng chỗ
async function dungMot(gui) {
  const an = cx.che === 'soan' && !lanDau, bai = D, chu = D.text, g = TL.sinh(D, { soat: !an }), chon = S.dangChon(); thayDoi = [];
  const k = await gui({ viec: 'dung', co: an ? null : X.co() }, g); if (k.hong) return k; X.nhanNet(k.ve?.net); if (bai !== D) return null; // đã mở bài khác trong lúc dựng
  choChon = (!k.duoc || k.ve?.trang.some(t => t.svg?.includes('rl-nhac:'))) && (S.dangChon() || chon && thayDoi.length > 0 && !cx.tay); if (choChon) { hongBai = true; if (!dsLoi.length) tt(''); window.__rl.lan++; return k; } // giữ trang đúng gần nhất; danh sách đóng hay gõ tiếp thì dựng lại
  let loi = k.loi.filter(x => x.muc === 'error').map(x => TL.dichLoi(x, g)); const lac = !k.duoc && TL.dollarLac(chu); if (lac) loi = [...loi.filter(x => x.tu != null && x.tu < lac.tu), lac]; // lỗi ở sau dấu $ lạc chỉ là hậu quả của nó
  if (!k.duoc && loi.some(x => x.tu == null && !/refs|enja|citegeist/.test(x.noi))) { const o = await timO(g).catch(() => []); if (bai !== D) return null; if (o.length) loi = [...loi.filter(x => x.tu != null), ...o]; } loi = lamRo(loi, chu);
  for (const x of loi) if (x.tu != null) { x.chu = chu.slice(x.tu, x.den); thayDoi.forEach(c => doiCho(x, c)); } hienLoi(loi);
  hongBai = !k.duoc; $('#xem').classList.toggle('cu', hongBai); $('#b-dung').classList.remove('cho'); canVe = !k.ve;
  if (k.duoc && !k.ve) tt('');
  else if (k.duoc) {
    const v = X.ve(k.ve), dich = $$('#xem a').map(a => a.getAttribute('href') || a.getAttribute('xlink:href')), thieu = thieuTrongBai(dich, chu, g.khoa), tran = [...thieu, ...TL.congThucTran(dich.find(h => h?.startsWith('rl-tran:')), chu, bai.meta.kieu === 'luan'), ...TL.bangTran(dich, chu, bai.meta.kieu === 'luan'), ...TL.fontThieu(bai.meta).map(f => ({ tu: null, den: null, loi: `Máy này chưa có font “${f}” nên trang đang dùng font mặc định. Thêm font trong tab Thông tin`, goc: `font not found: ${f}`, muc: 'warning', sua: null, noi: '' }))]; hongBai = !!thieu.length; if (tran.length) { for (const x of tran) if (x.tu != null) { x.chu = chu.slice(x.tu, x.den); thayDoi.forEach(c => doiCho(x, c)); } hienLoi([...loi, ...tran]); } if (v.dauTien != null && !lanDau) X.toiTrang(v.dauTien); lanDau = false;
    tt(g.soChu != null ? `Khoảng ${g.soChu.toLocaleString('en')} / ${g.soChuMax.toLocaleString('en')} ký tự` : thieu.length ? `${thieu.length} lỗi` : ''); $('#so-tu').textContent = g.soChu != null ? '' : `${demTu(chu).toLocaleString('en')} từ`; $('#so-trang').title = `dựng ${Math.round(k.ms)} ms`;
  } else tt(`${loi.length} lỗi`);
  window.__rl.lan = (window.__rl.lan || 0) + 1; return k;
}
// Lỗi trong ô bảng: Typst không nói ô nào, nên dựng riêng các ô để tìm. Chỉ chạy khi bài đã hỏng
async function timO(g) {
  const than = g.main.slice(g.dau, g.dau + g.than), ds = oCuaBang(than).filter(o => /[#$[\]\\`*_]/.test(o.chu)), ra = [];
  for (let lan = 0; ds.length && lan < 5; lan++) { const k = await E.goi({ viec: 'thu', duong: '/trial.typ', main: baiThuO(ds) }), l = k.loi?.find(x => x.muc === 'error'), o = l && oHong(l, ds); if (!o) break; ds.splice(ds.indexOf(o), 1); const x = TL.dichLoi({ ...l, duong: '' }, g); ra.push({ ...x, tu: g.ve(o.tu), den: g.ve(o.den), loi: `Bảng ${o.bang}, hàng ${o.hang}, cột ${o.cot}: ${x.loi}`, sua: null, noi: '' }); }
  return ra;
}
const doiCho = (x, c) => { x.tu = c.mapPos(x.tu, 1); x.den = Math.max(x.tu, c.mapPos(x.den, -1)); };
let dsLoi = [];
function hienLoi(ds) {
  S.loi(ds); dsLoi = ds; $('#ai-loi').hidden = !ds.some(x => x.tu != null); const o = $('#loi'), tr = S.lay(); o.hidden = !ds.length;
  const cho = x => x.tu != null ? `Dòng ${tr.slice(0, x.tu).split('\n').length}: ` : /refs|enja|citegeist/.test(x.noi) ? 'Danh sách tham khảo: ' : 'Cả bài: ';
  o.replaceChildren(...ds.slice(0, 20).map(x => el('div', {}, el('a', { title: x.goc, textContent: cho(x) + x.loi, onclick: () => x.tu != null && S.toi(x.tu, x.den) }), x.sua && x.tu != null ? el('button', { textContent: x.sua.ten, onclick: () => S.lay().slice(x.tu, x.den) === x.chu ? S.thay(x.tu, x.den, x.sua.thay) : bao('Chỗ này đã đổi. Chờ dựng lại rồi sửa') }) : null)));
}
async function veThu(s) {
  try { await E.cho(); } catch (e) { return { loi: e.message }; }
  const k = await E.goi({ viec: 'thu', duong: '/trial.typ', main: `#import "/links.typ": boxed\n#set page(width: auto, height: auto, margin: 6pt)\n#set text(16pt, font: ("Tinos", "BIZ UDMincho"))\n#show math.equation: set text(font: ("TeX Gyre Termes Math", "BIZ UDMincho"))\n${s}` });
  if (k.svg) return { svg: k.svg.replace(/<script[\s\S]*?<\/script>/g, '').replace(/ on[a-z]+="[^"]*"/g, '') };
  return { loi: k.loi?.length ? TL.dichLoi(k.loi[0], TL.sinh({ ...D, text: '' })).loi : 'Công thức chưa đúng' };
}

// ---------- mở, lưu, xuất ----------
let nhapHong = false;
const N = taoNhap({ lay: () => ({ D, sua: daSua }), ban: $('#d-ban').textContent, xong(e) { if (e && !nhapHong) bao('Không giữ được bản nháp trong trình duyệt này. Ctrl+S để lưu ra file'); nhapHong = !!e; hienLuu(); } });
const danhDauSua = () => { daSua = true; document.body.classList.add('sua'); hienLuu(); };
const danhDauLuu = () => { daSua = false; document.body.classList.remove('sua'); hienLuu(); };
const hienLuu = () => { const t = $('#tinh-trang'); t.textContent = daSua ? 'Chưa lưu' : tepLuu ? 'Đã lưu' : ''; t.title = !daSua ? '' : nhapHong ? 'Không giữ được bản nháp trong trình duyệt này. Ctrl+S để lưu ra file' : 'Bản nháp vẫn tự giữ trong trình duyệt này. Ctrl+S để lưu ra file'; };
const doiRoi = () => { danhDauSua(); tuDung(); N.hen(); }, doiNhe = () => { danhDauSua(); N.hen(); }; // doiNhe: đổi thứ không in ra trang
const capTen = () => { $('#ten-file').textContent = $('#ten-file').title = tepLuu?.name || D.meta.title || 'Report mới'; document.title = (D.meta.title || 'Report') + ' · Report Lite'; };
let lanNap = 0;
async function nap(d, { luu = null, sua = false } = {}) { // chuẩn bị xong hết hình rồi mới đổi bài, trong một nhịp: không lúc nào chữ của bài này đi với hình của bài kia
  const lan = ++lanNap, xl = []; for (const n in d.images) xl.push([n, await xuLyHinh(n, d.images[n])]); if (lan !== lanNap) return;
  const o = document.activeElement; if (o?.closest('#bang')) o.blur(); // ô đang có con trỏ thì các bảng không vẽ lại
  SO.tat(); doiBai(d); tepLuu = luu; AI.quen(); hinhXL.clear(); for (const [n, x] of xl) hinhXL.set(n, x);
  S.nap(D.text); D.text = S.lay(); hienLoi([]); lanDau = true; RV.nap(); if (D.review && B.tab() !== 'so') B.moTab('so'); B.veBang(); capTen(); sua ? danhDauSua() : danhDauLuu(); N.ghi(); E.hen(0);
}
const boDuoc = async () => !daSua || (async () => { const k = await hoi('Report đang mở có thay đổi chưa lưu.', 'Lưu', { an: true, khac: 'Không lưu' }); return k === 'khac' || k && !!await luu(); })();
const LOAIF = [{ description: 'Report Lite', accept: { 'application/json': ['.json'] } }];
const taiVe = (b, ten) => { const a = el('a', { href: URL.createObjectURL(b), download: ten }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); };
let hangKem = Promise.resolve(), thoiKem = null; // thoiKem: file report mà người dùng đã bấm thôi, khỏi hỏi lại mỗi lần lưu
async function ghiKem(D, tep) { // file report đã lưu xong; phần này hỏng cũng không ảnh hưởng tới nó
  if (thoiKem === tep) return; const ten = tenThuMuc(tep.name);
  try {
    const ds = banSao(D, tep.name); let tm = await timThuMuc(tep), chu = `Chọn thư mục đang chứa ${tep.name} để tool ghi thêm ${ten} vào cạnh nó.`;
    while (!tm) { // hỏi bằng nút bấm, vì trình duyệt chỉ mở hộp chọn thư mục ngay sau một lần bấm
      if (!await hoi(chu, 'Chọn thư mục', { an: true })) { thoiKem = tep; return bao('Đã lưu report, không kèm chữ và hình'); }
      try { tm = await chonThuMuc(tep); chu = `Thư mục vừa chọn không chứa ${tep.name}. Chọn lại?`; } catch (e) { if (e.name !== 'AbortError') throw e; }
    }
    await ghiBanSao(tm, tep.name, ds); bao(`Đã lưu, kèm ${ten}`);
  } catch (e) { console.warn(e); bao('Đã lưu report, nhưng chưa ghi được chữ và hình: ' + e.message); }
}
async function luu(khac = false) {
  const s = TL.ghiFile(D);
  try {
    if (window.showSaveFilePicker) {
      if (!tepLuu || khac) tepLuu = await chonCho('showSaveFilePicker', 'report', { suggestedName: TL.tenFile(D) + '.report.json', types: LOAIF });
      const w = await tepLuu.createWritable(); await w.write(s); await w.close();
    } else taiVe(new Blob([s], { type: 'application/json' }), TL.tenFile(D) + '.report.json');
    if (TL.ghiFile(D) === s) danhDauLuu(); capTen(); N.ghi(); bao(D.review ? 'Đã lưu. File còn bản gốc và góp ý của đợt review' : 'Đã lưu'); SO.veSo();
    if (cx.kem && window.showDirectoryPicker) { const d = TL.docFile(s), t = tepLuu; await (hangKem = hangKem.then(() => ghiKem(d, t))); } // d: đúng bản vừa lưu
    return true;
  } catch (e) { if (e.name !== 'AbortError') bao('Chưa lưu được: ' + e.message); }
}
async function moTep(f, h = null) {
  try {
    const d = TL.docFile(await f.text()); if (d.template) return await nhapMau(d);
    const cu = daSua; if (!await boDuoc()) return; if (!cu || daSua) return await nap(d, { luu: h });
    let s; try { s = await (h ? await h.getFile() : f).text(); } catch { return; } // vừa lưu xong, có khi vào chính file này: đọc lại. Không đọc lại được nghĩa là file vừa bị ghi, tức là bài đang mở
    await nap(TL.docFile(s), { luu: h });
  } catch (e) { bao(e.message); }
}
async function chonFile() { // một file report để đọc, không mở vào ô soạn
  try { if (window.showOpenFilePicker) { const [h] = await chonCho('showOpenFilePicker', 'report', { types: LOAIF }); return await h.getFile(); } return await new Promise(r => { const o = el('input', { type: 'file', accept: '.json', onchange: () => r(o.files[0] || null), oncancel: () => r(null) }); o.click(); }); }
  catch (e) { if (e.name !== 'AbortError') bao(e.message); return null; }
}
async function mo() {
  try { if (window.showOpenFilePicker) { const [h] = await chonCho('showOpenFilePicker', 'report', { types: LOAIF }); await moTep(await h.getFile(), h); } else $('#tep-mo').click(); }
  catch (e) { if (e.name !== 'AbortError') bao(e.message); }
}
const PDF = { description: 'PDF', accept: { 'application/pdf': ['.pdf'] } }, viet = async (h, b) => { const w = await h.createWritable(); await w.write(b); await w.close(); };
async function luuRa(ten, loai, lam) { // hỏi chỗ lưu trước (trình duyệt đòi hỏi ngay lúc bấm), rồi mới dựng. lam trả Blob, hoặc null nếu bài còn lỗi
  if (!window.showSaveFilePicker) { const b = await lam(); if (b) taiVe(b, ten); return !!b; }
  let h; try { h = await chonCho('showSaveFilePicker', 'xuat', { suggestedName: ten, types: [loai] }, tepLuu); } catch (e) { if (e.name !== 'AbortError') bao('Chưa lưu được: ' + e.message); return false; }
  try { const b = await lam(); if (b) { await viet(h, b); bao(`Đã lưu ${h.name}`); return true; } if (!(await h.getFile()).size) await h.remove?.(); } catch (e) { bao('Chưa lưu được: ' + e.message); } return false;
}
async function dungPDF(o) {
  const k = await E.pdf(() => TL.sinh(D, o)); if (k.pdf) return new Blob([k.pdf], { type: 'application/pdf' });
  console.warn(k.loi); bao('Còn lỗi trong bài nên chưa xuất được PDF'); E.hen(0); return null;
}
async function xuatSo(cu) { // PDF đánh dấu chỗ thêm, chỗ bỏ so với bản cu. Đánh dấu từng từ mà không dựng được thì chỉ kẻ vạch cạnh đoạn đã đổi
  if (hongBai) return bao('Còn lỗi trong bài nên chưa xuất được PDF');
  return luuRa(TL.tenFile(D) + '_danh-dau' + '.pdf', PDF, async () => {
    for (const hop of [hopBai, hopTho]) { const text = hop(cu, D), k = await E.pdf(() => TL.sinh({ ...D, text }, {})); if (k.pdf) { if (hop === hopTho) setTimeout(() => bao('Bài này không đánh dấu được từng chữ, nên PDF chỉ kẻ vạch cạnh đoạn đã đổi'), 1500); return new Blob([k.pdf], { type: 'application/pdf' }); } console.warn(k.loi); }
    bao('Không dựng được PDF đánh dấu'); return null;
  });
}
async function xuatISSCC() { // tên file không chứa tiêu đề hay số tài liệu, vì phản biện ẩn danh
  const ds = [['chu', 'manuscript.pdf'], ...(coHinh(D.text) ? [['hinh', 'figures.pdf']] : [])]; let tm = null;
  if (window.showDirectoryPicker) try {
    tm = await chonCho('showDirectoryPicker', 'xuat', { mode: 'readwrite' }, tepLuu); const cu = []; for (const [, t] of ds) if (await tm.getFileHandle(t).catch(() => null)) cu.push(t);
    if (cu.length && !await hoi(`Thư mục này đã có ${cu.join(', ')}. Ghi đè?`, 'Ghi đè')) return;
  } catch (e) { if (e.name !== 'AbortError') bao('Chưa lưu được: ' + e.message); return; }
  try { for (const [phan, t] of ds) { const b = await dungPDF({ phan }); if (!b) return; if (tm) await viet(await tm.getFileHandle(t, { create: true }), b); else taiVe(b, t); } bao(`Đã lưu ${ds.map(x => x[1]).join(', ')}`); } catch (e) { bao('Chưa lưu được: ' + e.message); }
}
async function xuat(x) {
  $('#h-pdf').close(); if (x === 'so') return SO.xuatPDF(); if (hongBai && x !== 'typ') return bao('Còn lỗi trong bài nên chưa xuất được PDF'); if (x === 'isscc') return xuatISSCC(); const ten = TL.tenFile(D);
  if (x === 'typ') return luuRa(ten + '.zip', { description: 'ZIP', accept: { 'application/zip': ['.zip'] } }, async () => {
    const g = TL.sinh(D), t = { 'main.typ': g.main, 'refs.bib': g.tep['/refs.bib'], 'README.txt': 'Dung lai: typst compile --root . main.typ\nCan font: BIZ UDMincho, BIZ UDGothic, Tinos, Arimo, TeX Gyre Heros Cn, TeX Gyre Termes Math, DejaVu Sans Mono, Cousine, IBM Plex Serif, IBM Plex Sans, Be Vietnam Pro' + [D.meta.fThan, D.meta.fMuc].map(TL.hoFont).filter((x, i, a) => x && a.indexOf(x) === i).map(x => ', ' + x).join('') + '.\n' };
    t['THIRD-PARTY-LICENSES.txt'] = await giaiChu('d-giay-phep'); await E.cho(); const mau = E.tepMau(); for (const k in mau) t[k.slice(1)] = mau[k];
    for (const [n, h] of hinhXL) t['images/' + n] = h.dat;
    return zip(t);
  });
  return luuRa(ten + (x === 'ngoai' ? '_gui-ngoai' : '') + '.pdf', PDF, () => dungPDF({ ngoai: x === 'ngoai' }));
}

// ---------- hình ----------
async function themHinh(files, vi = null) {
  const rp = files.find(f => /\.json$/i.test(f.name)); if (rp) return moTep(rp);
  let vt = vi == null ? null : raKhoi(S.lay(), vi), doi = false; const bai = D, nang = [];
  for (let f of files) {
    if (/\.(webp|gif|bmp|avif)$/i.test(f.name)) { try { f = await sangPNG(f); } catch { bao(`${f.name}: File hình không đọc được`); continue; } if (bai !== D) return; }
    if (/\.bib$/i.test(f.name)) { moBib(null, await f.text()); continue; } if (/\.(csv|tsv)$/i.test(f.name)) { moBang(docCSV(await f.text())); continue; }
    const m = /\.(svg|png|jpe?g)$/i.exec(f.name); if (!m) { bao(/\.xlsx?$/i.test(f.name) ? `${f.name}: mở bằng Excel, chọn các ô, chép rồi dán vào đây` : /\.docx?$/i.test(f.name) ? `${f.name}: mở bằng Word, chọn chữ, chép rồi dán vào đây` : /\.pdf$/i.test(f.name) ? `${f.name}: chưa nhận PDF. Xuất hình ra SVG hoặc PNG rồi kéo vào` : `${f.name}: chỉ nhận hình, bảng CSV, file BibTeX và file report`, 7000); continue; }
    const type = m[1].toLowerCase().replace(/^jpg$/, 'jpeg'), n = f.name.replace(/["\\/#<>\n]/g, '_'), cu = D.images[n];
    const data = type === 'svg' ? await f.text() : await new Promise(r => { const d = new FileReader(); d.onload = () => r(d.result.slice(d.result.indexOf(',') + 1)); d.readAsDataURL(f); });
    try { const [w, h] = await kichThuoc(urlHinh({ type, data })); if (type === 'jpeg' && data.length > 2e6 && Math.max(w, h) > CANH_ANH) nang.push(n); } catch (e) { bao(`${n}: ${e.message}`); continue; }
    const x = await xuLyHinh(n, { type, data }); if (bai !== D) return; giuHinh(D, n); D.images[n] = { type, data }; hinhXL.set(n, x); doi = true; const c = x.canh;
    if (c.length) bao(`${n}: ${c[0]}`); else if (cu) bao(`Đã cập nhật hình ${n}`);
    if (!cu && !dungHinh(n)) { const L = S.lay().length; chenHinh(n, vt); if (vt != null) vt += S.lay().length - L; }
  }
  if (doi) { B.veBang(); doiRoi(); }
  if (nang.length) moiLam(`Ảnh vừa thêm nặng ${(nang.reduce((s, n) => s + D.images[n].data.length * .75, 0) / 1e6).toFixed(1)} MB, làm file report và PDF nặng theo.`, 'Thu nhỏ ảnh', async () => {
    let bot = 0; for (const n of nang) { const h = D.images[n], m = bai === D && h && await thuNho(h).catch(() => null); if (!m) continue; const x = await xuLyHinh(n, m); if (bai !== D || D.images[n] !== h) return; giuHinh(D, n); D.images[n] = m; hinhXL.set(n, x); bot += (h.data.length - m.data.length) * .75; }
    if (bot) { B.veBang(); doiRoi(); bao(`Đã giảm ${(bot / 1e6).toFixed(1)} MB. File ảnh gốc trên máy vẫn còn nguyên`); }
  });
}
// n: tên một hình, hoặc danh sách tên để đặt cạnh nhau
const chenHinh = (n, vi = null) => { const c = CT[D.meta.lang], ds = [].concat(n), a = ds.length > 1 ? `#figs(${ds.map(x => `("${x}", [${x.replace(/\.[^.]*$/, '').replace(/[\\*_$#@<>`[\]~]/g, '\\$&')}])`).join(', ')}, [` : `#fig("${ds[0]}", [`; S.chenKhoi(`${a}${c}]${cx.troi ? ', float: true' : ''}) <${khoaMoi('fig', ds[0])}>`, vi, [a.length, a.length + c.length]); };
function thayHinh(n) { // chọn file khác thế vào hình n, tên file mới là gì cũng được
  const duoi = x => /\.([^.]*)$/.exec(x)?.[1].toLowerCase().replace('jpeg', 'jpg');
  el('input', { type: 'file', accept: '.' + duoi(n), onchange: e => { const f = e.target.files[0]; if (!f) return; if (duoi(f.name) !== duoi(n)) return bao(`Hình thay phải cùng loại .${duoi(n)}`); themHinh([new File([f], n, { type: f.type })]); } }).click();
}
// ---------- bảng số liệu ----------
const BR = /[ \t]*<br\s*\/?>[ \t]*/i; // xuống dòng trong ô
// Ô Excel có Alt+Enter: chép ra thành "dòng một⏎dòng hai" trong ngoặc kép
const oNhieuDong = s => s.includes('\t') ? s.replace(/(?<=^|[\t\n])"((?:[^"]|"")*)"(?=[\t\n]|$)/g, (m, x) => x.includes('\n') ? x.replace(/""/g, '"').trim().replace(/\s*\n\s*/g, '<br>') : m) : s;
const hangBang = () => oNhieuDong($('#bg-dl').value).split('\n').map(x => x.replace(/\s+$/, '')).filter(x => x.trim());
let bangCu = null, tuChon = false; // bangCu: bảng đang sửa; tuChon: người dùng đã tự chọn số dòng tiêu đề
// Các hàng đã tách ô. Hàng có Tab là vừa dán từ Excel, còn lại theo dấu | như tbl ở template.typ
function oBang() {
  const h = hangBang(), tab = h.some(x => x.includes('\t')), md = !tab && h.length && /^\|.*\|$/.test(h[0]) && h.every(x => x.startsWith('|'));
  return h.map(x => x.includes('\t') || tab && !bangCu ? x.split('\t') : (md ? x.replace(/^\||\|$/g, '') : x).split(/(?<!\\)\|/));
}
const dauBang = () => !$('#bg-td').checked ? 0 : $('#bg-2').checked ? 2 : 1;
function xemBang() {
  const h = oBang(); $('#bg-2').disabled = !$('#bg-td').checked; if (!tuChon) $('#bg-2').checked = haiDong(h) || bangCu?.dau === 2;
  const dau = dauBang(), chu = c => c.trim().split(BR).join('\n').replace(/\\(?=[\\*_$#@<>`[\]~|])/g, bangCu ? '' : '$&'), o = (x, td) => el('tr', { className: td ? 'td' : '' }, ...x);
  const gop = dau === 2 && h.length > 1 ? gopDau(h[0], h[1]) : [], hang = h.slice(0, 30).map((x, i) => o(gop[i] ? gop[i].map(c => el('td', { textContent: chu(c.chu), colSpan: c.rong, rowSpan: c.cao, className: c.rong > 1 ? 'gop' : '' })) : x.map(c => el('td', { textContent: chu(c) })), i < dau));
  $('#bg-xem').replaceChildren(h.length ? el('table', {}, ...hang) : el('p', { textContent: 'Bảng sẽ hiện ở đây' })); $('#bg-xong').disabled = !h.length;
}
$('#bg-dl').oninput = $('#bg-td').onchange = xemBang; $('#bg-2').onchange = () => { tuChon = true; xemBang(); };
function moBang(dl = '', cu = null) { // cu: bảng có sẵn, lấy từ bangTai
  bangCu = cu; tuChon = false; $('#bg-ct').value = cu?.ten ?? ''; $('#bg-dl').value = cu?.duLieu ?? dl; $('#bg-td').checked = cu?.dau !== 0; $('#bg-ngang').checked = !!cu?.ngang; $('#bg-mau').checked = !!cu?.mau; $('#o-ngang').hidden = D.meta.kieu === 'isscc';
  $('#bg-xong').textContent = cu ? 'Thay bảng' : 'Chèn'; xemBang(); $('#h-bang').showModal(); (dl ? $('#bg-ct') : $('#bg-dl')).focus();
}
$('#bg-xong').onclick = () => {
  const h = hangBang(), k = bangCu, dau = dauBang(), ngang = $('#bg-ngang').checked, mau = $('#bg-mau').checked, ten = $('#bg-ct').value.trim() || CT[D.meta.lang]; $('#h-bang').close(); if (!h.length) return;
  const thoat = c => c.trim().split(BR).map(x => thoatChu(x).replace(/\|/g, '\\|')).join(' \\ '), tab = h.some(x => x.includes('\t')), dl = h.map(x => x.includes('\t') || tab && !k ? x.split('\t').map(thoat).join(' | ') : x).join('\n');
  if (k) {
    const s = S.lay(), moi = suaBang(s, k, { ten: ten === k.ten.trim() || $('#bg-ct').value === k.ten.replace(/\n/g, '') ? k.ten : ten, duLieu: $('#bg-dl').value === k.duLieu ? k.duLieu : dl, dau, ngang, mau }), [a, z] = k.ngoai; if (moi !== s) S.thay(a, z, moi.slice(a, moi.length - (s.length - z))); return;
  }
  const b = `#tbl([${ten}], ${dau === 1 ? '' : chonDau(dau) + ', '}${mau ? 'mark: true, ' : ''}\`\`\`\n${dl}\n\`\`\`) <${khoaMoi('tbl', ten === CT[D.meta.lang] ? '' : ten.slice(0, 32).replace(/\.$/, ''))}>`; S.chenKhoi(ngang ? `#landscape[\n${b}\n]` : b);
};

// ---------- ô soạn, trang xem, công thức ----------
const LENH = [
  ['fig', 'hình', '#fig("${tên file}", [${chú thích}])${}'], ['figs', 'nhiều hình cạnh nhau', '#figs(("${tên file}", [${chú thích}]), ("${tên file}", [${chú thích}]), [${chú thích}])${}'], ['tbl', 'bảng', '#tbl([${chú thích}], ```\n${Thông số | TT | SS}\n${Giá trị | 1 | 2}\n```)${}'], ['landscape', 'trang ngang', '#landscape[\n${}\n]'], ['note', 'khung nhấn ý', '#note[${}]'], ['warning', 'khung cảnh báo', '#warning[${}]'], ['code', 'mã nguồn có tên và số', '#code([${chú thích}], ```\n${}\n```)'], ['status', 'kết luận nổi bật, tự đổi màu', '#status("${GO}")[${}]'], ['abstract', 'tóm tắt đầu bài', '#abstract[${}]'], ['keywords', 'từ khoá', '#keywords[${}]'],
  ['link', 'liên kết', '#link("${https://}")[${tên}]'], ['pagebreak', 'sang trang', '#pagebreak()'], ['footnote', 'chú thích chân trang', '#footnote[${}]'], ['img', 'hình nhỏ trong dòng hoặc trong ô bảng', '#img("${file}")'], ['references', 'in danh sách tham khảo ở đây', '#references'], ['appendix', 'từ đây là phụ lục A, B…', '#appendix\n\n= ${}'], ['unnumbered', 'mục không đánh số', '#unnumbered[${}]'], ['nonum', 'công thức không đánh số', '#nonum[$ ${} $]'],
];
const X = taoXem($('#xem'), {
  day: () => cx.che === 'xem',
  boQua: s => [D.meta.dauCheo, D.meta.chimChu].some(x => x && (x.includes(s) || /\{/.test(x) && s.length > 3 && !D.text.includes(s.slice(0, 12)))), mo: u => window.open(u, '_blank', 'noopener'), doiCo: p => { $('#z-so').textContent = p + '%'; }, doiTrang: (i, n) => { $('#so-trang').textContent = n ? `Trang ${i} / ${n}` : ''; },
  nhay(s, tiLe) { // nhấp đúp trên trang → tìm chỗ gõ gần đúng nhất
    const t = S.lay(), gan = i => Math.abs(i / Math.max(1, t.length) - tiLe);
    for (const n of [14, 9, 6, 4, 3, 2]) if (n <= s.length || n === 2) for (const c of new Set([s.slice(0, n), s.slice(-n)])) {
      const ds = []; for (let i = t.indexOf(c); i >= 0; i = t.indexOf(c, i + 1)) ds.push(i);
      if (ds.length) { const i = ds.sort((a, b) => gan(a) - gan(b))[0]; return S.toi(i, i + c.length); }
    }
  },
});
let henTro;
const S = taoSoan($('#soan'), {
  doi(tuNap, c, tra) { D.text = S.lay(); thayDoi.push(c); RV.doiChu(c, tra); for (const x of dsLoi) if (x.tu != null) doiCho(x, c); if (!tuNap) doiRoi(); B.sauGo(); },
  tha: themHinh, lenh: LENH, doiSo: () => SO.veSo(), dongGoiY() { if (choChon) E.hen(); }, bamGopY: p => RV.bam(p), hinh: () => Object.keys(D.images),
  muc: () => [...nhan(D.text), ...D.refs.map(r => ({ khoa: r.key, loai: 'tài liệu', ten: TL.tenRef(r) }))],
  dan(e) {
    const s = e.clipboardData.getData('text/plain'), f = [...e.clipboardData.files].filter(x => x.type.startsWith('image/')), truoc = S.lay().slice(0, S.vi());
    const o = quet(S.lay()).find(d => S.vi() > d.tu && S.vi() < d.den); // trong công thức, mã, dữ liệu của bảng: dán nguyên chữ
    if (!o || o.kieu === 'chu') {
      const w = tuWord(e.clipboardData.getData('text/html'), { tenBang: CT[D.meta.lang], khoa: i => khoaMoi('tbl', String(i)) });
      if (w?.bang) { e.preventDefault(); moBang(w.bang); return true; }
      if (w) { e.preventDefault(); S.chen(w.text); if (w.boHinh) bao(`Có ${w.boHinh} hình hoặc công thức không dán theo được. Hình thì kéo file vào, công thức thì gõ lại`, 12000); return true; }
      if (laBangDan(oNhieuDong(s.replace(/\r/g, '')))) { e.preventDefault(); moBang(s.replace(/\n+$/, '')); return true; }
    }
    if (/^https?:\/\/\S+$/.test(s.trim()) && !/["(]$/.test(truoc)) {
      e.preventDefault(); const u = s.trim(), ten = tenTuLink(u) || (D.meta.lang === 'ja' ? 'リンク' : 'link');
      S.chen(`#link("${u.replace(/"/g, '%22')}")[${thoatChu(ten)}]`); return true;
    }
    if (!s && f.length) { e.preventDefault(); let i = 1; while (D.images[`dan-${i}.png`]) i++; themHinh([new File([f[0]], `dan-${i}.png`, { type: 'image/png' })]); return true; }
    const loai = !o || o.kieu === 'chu' ? loaiDan(s.replace(/\r\n?/g, '\n')) : ''; if (loai) {
      e.preventDefault(); const x = s.replace(/\r\n?/g, '\n'), a = S.v.state.selection.main.from; S.chen(x); const doi = moi => () => { const t = S.lay(), i = t.slice(a, a + x.length) === x ? a : t.indexOf(x); if (i < 0) return bao('Chỗ này đã đổi. Ctrl+Z rồi dán lại'); S.thay(i, i + x.length, moi()); };
      if (loai === 'ma') moiLam('Đoạn vừa dán giống mã nguồn.', 'Đặt vào khối mã', doi(() => '```\n' + x.replace(/^\n+|\s+$/g, '') + '\n```')); else moiLam('Đoạn vừa dán giống Markdown hoặc LaTeX.', 'Đổi sang cú pháp của tool', doi(() => docTraLoi(x, CT[D.meta.lang]))); return true;
    }
    return false;
  },
  conTro(p) {
    clearTimeout(henTro); henTro = setTimeout(() => {
      B.doiTro();
      const t = S.lay(), a = t.lastIndexOf('\n', p - 1) + 1; let z = t.indexOf('\n', p); if (z < 0) z = t.length;
      const m = t.slice(a, z).match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]{4,}|[\p{L}]{5,}/gu); if (m) X.hien(m.sort((x, y) => y.length - x.length)[0].slice(0, 10), p / Math.max(1, t.length));
    }, 260);
  },
});
// Cách xem: soan | hai | xem. Cách xem, bảng đang mở, tỉ lệ chia được nhớ cho lần sau
const NHO = 'report-lite-xem'; let cx = {}; try { cx = JSON.parse(localStorage[NHO] || '{}'); } catch { /* bị chặn thì thôi */ }
function nho(x) { Object.assign(cx, x); try { localStorage[NHO] = JSON.stringify(cx); } catch { /* bị chặn thì thôi */ } }
const doiChe = c => { nho({ che: c }); if (c !== 'soan' && canVe && !cx.tay) E.hen(0); for (const k of ['soan', 'hai', 'xem']) $('main').classList.toggle(k, k === c); $$('#che button').forEach(b => { b.classList.toggle('chon', b.dataset.c === c); b.setAttribute('aria-pressed', b.dataset.c === c); }); };
const chia = t => { $('#trai').style.flex = `${t} 1 0`; $('#phai').style.flex = `${1 - t} 1 0`; nho({ chia: t }); };
for (const k of ['chen', 'chenKhoi', 'thay', 'toi', 'goi', 'boc']) { const g = S[k]; S[k] = (...a) => { if (cx.che === 'xem') doiChe('hai'); return g.apply(S, a); }; } // cần gõ thì ô soạn phải hiện
const rongBang = r => { r != null ? $('main').style.setProperty('--bang', r + 'px') : $('main').style.removeProperty('--bang'); nho({ bang: r }); };
doiChe(cx.che || 'hai'); if (cx.bang) rongBang(cx.bang); if (cx.chia) chia(cx.chia);
// Cuộn bên nào thì bên kia theo. Chỉ bên người dùng đang động vào mới kéo bên kia, nên hai bên không đẩy nhau
const KEO = [S.v.scrollDOM, X.khung]; let benKeo = null, khungKeo = 0, mocCu = {};
const cacMoc = () => { const c = X.cacChu(); if (mocCu.text !== D.text || mocCu.dau !== X.lan()) mocCu = { text: D.text, dau: X.lan(), ds: khopMoc(D.text, c) }; return mocCu.ds; };
function keoTheo() {
  const [a, b] = benKeo === KEO[0] ? KEO : [KEO[1], KEO[0]], du = a.scrollHeight - a.clientHeight; if (cx.che !== 'hai' || du <= 0 || !X.soTrang()) return;
  const moc = [[0, 0], ...cacMoc().map(m => [S.cao(m.p), X.cho(m.i, m.y)]), KEO.map(k => k.scrollHeight)]; if (a !== KEO[0]) for (const m of moc) m.reverse();
  // chỗ được so đi từ mép trên tới mép dưới khung theo mức cuộn, nên hai bên cùng tới đầu và cùng tới cuối
  b.scrollTop = noiSuy(moc, a.scrollTop * a.scrollHeight / du) * (b.scrollHeight - b.clientHeight) / b.scrollHeight;
}
for (const o of ['#ds-muc', '#loi']) $(o).addEventListener('click', () => { benKeo = KEO[0]; }, true); // bấm mục lục hay dòng lỗi: ô soạn nhảy, trang xem theo
for (const k of KEO) {
  for (const s of ['wheel', 'pointerdown', 'touchstart', 'keydown']) k.addEventListener(s, () => { benKeo = k; }, { passive: true, capture: true });
  k.addEventListener('scroll', () => { if (benKeo !== k) return; cancelAnimationFrame(khungKeo); khungKeo = requestAnimationFrame(keoTheo); });
}
const AI = taoTabAI({ S, dsLoi: () => dsLoi });
const SO = taoSo({ S, nap, luu, chonFile, dia: async () => { try { return await tepLuu?.getFile(); } catch { return null; } }, conSua: () => daSua, giuTep: () => tepLuu, doiRoi, hienSoan: () => { if (cx.che === 'xem') doiChe('hai'); }, xuatPDF: xuatSo, doiNhe, batDuyet: () => RV.batDuyet(), veLai: () => { B.veBang(); capTen(); } });
const RV = taoReview({ S, SO, doiNhe, moTab: () => { if (B.tab() !== 'so') B.moTab('so'); } });
const B = taoBang({ S, veAI: AI.veAI, veSo: () => { SO.veSo(); RV.ve(); }, nho, doiRoi, capTen, luuRa, chenHinh, thayHinh, boFont });
async function doiFont(f) { // thêm hay xoá font xong thì mở lại engine: Typst chỉ nhận font lúc khởi động
  const b = $('#b-font'); if (b.disabled) return; b.disabled = true; try { await E.cho(); if (await f()) { tt('Đang nạp font…'); await E.khoiDong(); } } catch (e) { console.warn(e); bao(e.message || String(e)); } finally { b.disabled = false; B.veTin(); E.hen(0); }
}
const nhanFont = files => doiFont(async () => {
  const { them, loi } = await themFont(files, async data => { const k = await E.goi({ viec: 'font', data }); if (k.hong) throw new Error(k.hong); return k; });
  bao([them.length ? `Đã thêm font ${them.join(', ')}. Chọn ở ô font bên trên` : '', ...loi].filter(Boolean).join('\n')); return them.length;
});
function boFont(ids) { return doiFont(async () => { await xoaFont(ids); return true; }); }
gacTK({ xongTK() { B.veBang(); doiRoi(); }, datBai: s => S.dat(s) });
const C = taoCongThuc($('#h-ct'), { veThu, khoaMoi, coKhoa, chen({ s, rieng, nh, sua }) {
  if (sua) S.thay(sua.tu, sua.den, rieng ? `$ ${s} $` : `$${s}$`); else if (rieng) S.chenKhoi(`$ ${s} $ <${nh || khoaMoi('eq')}>`); else S.chen(`$${s}$`);
} });
function moCT() {
  const t = S.lay(), k = trongToan(t, S.vi()); if (!k) return C.mo(null);
  const n = t.slice(k[0], k[1]); C.mo({ tu: k[0], den: k[1], s: n.replace(/^\$|\$$/g, '').trim(), rieng: /^\$\s[\s\S]*\s\$$/.test(n) });
}

// ---------- nút, phím, kéo thả ----------
const LAM = {
  muc: () => S.chenKhoi('= '), hinh: () => { if (!Object.keys(D.images).length) $('#tep-hinh').click(); else if (B.tab() !== 'hinh') B.moTab('hinh'); }, bang: () => moBang('', bangTai(S.lay(), S.vi())), ct: moCT, tc: () => { S.chen('@'); S.goi(); },
  link: () => { const a = '#link("'; S.chen(`${a}https://")[${D.meta.lang === 'ja' ? 'リンク' : 'link'}]`, null, [a.length, a.length + 8]); }, dam: () => S.boc('*', '*'), nghieng: () => S.boc('_', '_'), gopy: () => RV.gopY(), yt: () => S.chenKhoi('#note[]', null, [6, 6]),
};
$('#cu').onmousedown = e => e.preventDefault(); $('#cu').onclick = e => { const b = e.target.closest('button'); if (b) LAM[b.dataset.l](); };
$('#tab').onclick = e => { const b = e.target.closest('button'); if (b) B.moTab(b.dataset.t); };
$('#che').onclick = e => { const b = e.target.closest('button'); if (b) doiChe(b.dataset.c); }; $('#b-dong').onclick = () => B.moTab(B.tab());
const hienTay = () => { $('#c-tu').checked = !cx.tay; $('#b-dung').hidden = !cx.tay; }; hienTay();
$('#o-kem').hidden = !window.showDirectoryPicker; $('#c-kem').checked = !!cx.kem; $('#c-kem').onchange = e => { nho({ kem: e.target.checked }); thoiKem = null; };
$('#c-tu').onchange = e => { nho({ tay: !e.target.checked }); hienTay(); if (!cx.tay && canVe) E.hen(0); }; $('#b-dung').onclick = () => E.hen(0);
for (const h of [$('#h-moi'), $('#h-pdf')]) h.addEventListener('click', e => { const r = h.getBoundingClientRect(); if (e.target === h && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) h.close(); }); // bấm ra ngoài thì đóng
$$('input[list]').forEach(o => gacChon(o, 'Chọn mục có sẵn'));
$('#f-tin').onsubmit = $('#f-tk').onsubmit = e => e.preventDefault();
$('#b-gp').onclick = async () => { $('#gp-chu').textContent = await giaiChu('d-giay-phep'); $('#h-gp').showModal(); $('#gp-chu').scrollTop = 0; };
$('#c-troi').checked = !!cx.troi; $('#c-troi').onchange = e => nho({ troi: e.target.checked }); $('#b-hinh').onclick = () => $('#tep-hinh').click();
$('#tep-hinh').onchange = e => { themHinh([...e.target.files]); e.target.value = ''; }; $('#b-font').onclick = () => $('#tep-font').click(); $('#tep-font').onchange = e => { nhanFont([...e.target.files]); e.target.value = ''; }; $('#tep-mo').onchange = e => { moTep(e.target.files[0]); e.target.value = ''; };
$('#b-tk-nb').onclick = () => moTK('noibo'); $('#b-tk-web').onclick = () => moTK('web'); $('#b-tk-bib').onclick = () => moBib();
$('#b-moi').onclick = () => moMoi({ boDuoc, luuRa, moTep, async nap(d) { await nap(d); if (B.tab() !== 'tin') B.moTab('tin'); $('#f-tin').elements.title.select(); } }); $('#b-mo').onclick = mo; $('#b-luu').onclick = () => luu(); $('#b-luu-khac').onclick = () => luu(true);
$('#b-pdf').onclick = () => { $('#x-isscc').hidden = D.meta.kieu !== 'isscc'; const m = D.meta, co = [m.dauCheo, m.chimChu, m.chimHinh].filter(Boolean); $('#pdf-dau').hidden = !co.length; $('#pdf-dau').textContent = `PDF sẽ có dấu: ${co.join(', ')}. Bản chính thức thì xoá ở tab Thông tin trước khi xuất.`; const con = SO.con(); $('#x-so').hidden = !SO.coDoi(); $('#pdf-so').hidden = !con; $('#pdf-so').textContent = `Còn ${con} chỗ sửa chưa duyệt. PDF đầy đủ in theo chữ đang có trong bài.`; const xl = soatBai(D, nhan(D.text), Object.values(CT)); $('#pdf-soat').hidden = !xl.length; $('#pdf-soat summary').textContent = `Nên xem lại ${xl.length} chỗ trước khi gửi`; $('#pdf-soat div').replaceChildren(...xl.slice(0, 40).map(x => el('button', { type: 'button', textContent: x.chu, onclick: () => { $('#h-pdf').close(); if (x.tu == null) { if (B.tab() !== 'tin') B.moTab('tin'); } else S.toi(x.tu); } }))); $('#h-pdf').showModal(); }; $('#h-pdf').onclick = e => { const b = e.target.closest('[data-x]'); if (b) xuat(b.dataset.x); };
$$('[data-dong]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
$('#z-tru').onclick = () => X.phong(X.zoom() / 1.15); $('#z-cong').onclick = () => X.phong(X.zoom() * 1.15); $('#z-vua').onclick = () => X.phong(1);
addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || $('dialog[open]')) return; if (e.altKey) { if (e.code === 'KeyM' && D.review) { e.preventDefault(); RV.gopY(); } return; } const f = { s: () => luu(e.shiftKey), o: mo, m: moCT, enter: () => E.hen(0) }[e.key.toLowerCase()]; if (f) { e.preventDefault(); f(); }
}, true);
const coTep = e => e.dataTransfer?.types.includes('Files'); let sauKeo = 0; const hetKeo = () => { sauKeo = 0; $('#tha').hidden = true; };
addEventListener('dragenter', e => { if (coTep(e)) { sauKeo++; $('#tha').hidden = false; } }); addEventListener('dragleave', e => { if (coTep(e) && --sauKeo <= 0) hetKeo(); });
addEventListener('dragover', e => { if (coTep(e)) e.preventDefault(); }); document.addEventListener('drop', hetKeo, true);
addEventListener('drop', e => { if (e.defaultPrevented || !e.dataTransfer?.files.length) return; e.preventDefault(); themHinh([...e.dataTransfer.files]); });
// Đổi ngôn ngữ giao diện: mỗi ngôn ngữ là một bản mã riêng trong cùng file (xem build.mjs), nên cất bài vào bản nháp rồi tải lại trang
const DOI = 'report-lite-doi-nn', NN = document.documentElement.lang; let dangDoi = false; $('#c-nn').value = NN;
$('#c-nn').onchange = async e => {
  const o = e.target; o.disabled = true;
  try {
    await hangKem; await N.ghi(); if (nhapHong) throw new Error('Không giữ được bản nháp trong trình duyệt này. Ctrl+S để lưu ra file');
    sessionStorage[DOI] = JSON.stringify({ cu: NN, tep: tepLuu && await guiTep(tepLuu) }); localStorage['report-lite-lang'] = o.value; dangDoi = true; location.reload();
  } catch (e) { o.value = NN; o.disabled = false; bao(e.message); }
};
addEventListener('beforeunload', e => { if (daSua && !dangDoi) { N.ghiGap(); e.preventDefault(); } });
function gacVach(vach, bat, veCu) { // bat(): gọi lúc bắt đầu kéo, trả hàm nhận vị trí ngang của chuột; veCu(): nhấp đúp
  vach.onpointerdown = e => { const keo = bat(); vach.setPointerCapture(e.pointerId); vach.onpointermove = m => keo(m.clientX); vach.onpointerup = vach.onpointercancel = () => { vach.onpointermove = null; }; }; vach.ondblclick = veCu;
}
gacVach($('#vach'), () => { const t = $('#trai'), x0 = t.getBoundingClientRect().left, tong = t.offsetWidth + $('#phai').offsetWidth; return x => chia(Math.min(tong - 240, Math.max(260, x - x0)) / tong); }, () => chia(.5));
gacVach($('#vach-bang'), () => { const x0 = $('#bang').getBoundingClientRect().left; return x => { rongBang(x - x0); rongBang($('#bang').offsetWidth); }; }, () => rongBang(null)); // nhớ bề rộng thật sau khi style.css đã kẹp

// Trợ giúp: mục đầu để mở, các mục sau gấp lại
for (const h of $$('#giup > h3').slice(1)) { const d = el('details', { className: 'nhom' }, el('summary', {}, ...h.childNodes)); h.before(d); for (let x = h.nextSibling; x && x.nodeName !== 'H3' && x.id !== 'phien-ban'; x = h.nextSibling) d.append(x); h.remove(); }

window.__rl = { hop: (cu, tho) => (tho ? hopTho : hopBai)(cu, D), lay: () => D, nap, S, X, themHinh, sinh: o => TL.sinh(D, o), hinhXL, NGHI: E.NGHI, goi: E.goi, get thay() { return E.thay; }, lan: 0 }; // móc cho test
(async () => {
  try {
    let d, sua = false, con = 0, loi; try { await docFont(); } catch (e) { console.warn(e); }
    try { ({ d, sua, con, loi } = await N.doc()); } catch (e) { console.warn(e); }
    const coNhap = !!d; let doi = null; try { doi = JSON.parse(sessionStorage[DOI] || 'null'); delete sessionStorage[DOI]; } catch { /* bị chặn thì thôi */ }
    if (!d || doi && !sua && !doi.tep && d.text === (await baiMau(doi.cu)).text) d = await baiMau(TL.MAC); // còn nguyên bài mẫu thì đổi sang bài mẫu của ngôn ngữ mới
    $('#phien-ban').textContent = $('#d-ban').textContent; await nap(d, { sua, luu: doi?.tep ? await nhanTep(doi.tep) : null }); if (cx.tab && cx.tab !== B.tab()) B.moTab(cx.tab); await E.khoiDong(); await E.dung(); if (loi) bao('Có bản nháp không đọc được, vẫn giữ trong trình duyệt: ' + loi.message);
    else if (con) bao(`Còn ${con} bản nháp chưa lưu khác. Mở thêm một cửa sổ Report Lite để xem`); else if (coNhap && sua && !doi) bao('Đã mở lại bản nháp chưa lưu'); window.__rl.sanSang = true;
  } catch (e) { console.error(e); tt('Không khởi động được: ' + (e.message || e)); window.__rl.hong = String(e.stack || e); }
})();
