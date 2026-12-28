// Các bảng bên trái: Thông tin, Hình, Tham khảo, Mục lục. Tab AI ở aitab.js
import { $, $$, el, nutBt, hoi } from './dom.js';
import { D, hinhXL, dungHinh, BAN_DAU } from './doc.js';
import { urlHinh } from './figures.js';
import { moTK, moBib } from './references.js';
import { b64 } from './engine.js';
import { quet } from './scan.js';
import { giuHinh } from './review.js';
import * as TL from './model.js';

// S: ô soạn; veAI(): vẽ tab AI; nho(x): nhớ cách xem; doiRoi(): báo bài đã đổi; capTen(): tên bài đổi; luuRa: hộp lưu file; chenHinh(n), thayHinh(n); boFont(ids): xoá font đã thêm
export function taoBang({ S, veAI, veSo, nho, doiRoi, capTen, luuRa, chenHinh, thayHinh, boFont }) {
  let tab = null;
  function moTab(t) { tab = tab === t ? null : t; nho({ tab }); $('#bang').hidden = !tab; $('#bang').scrollTop = 0; $$('#tab button').forEach(b => b.classList.toggle('chon', b.dataset.t === tab)); $$('#bang section').forEach(s => { s.hidden = s.dataset.t !== tab; }); veBang(); }
  // Font người dùng thêm: một dòng trong hai ô chọn cho mỗi họ font, và danh sách để xoá. Report dùng font mà máy này chưa có thì vẫn giữ tên trong ô chọn
  function veRieng() {
    const m = D.meta, co = [...TL.RIENG.values()].sort((a, b) => a.ten.localeCompare(b.ten));
    for (const o of ['fThan', 'fMuc']) { const s = $(`[name=${o}]`); for (const x of [...s.options]) if (TL.hoFont(x.value)) x.remove();
      s.append(...co.map(f => el('option', { value: 'custom:' + f.ten, textContent: f.ten + (m.lang === 'ja' && !f.ja ? o === 'fThan' && f.chan ? ' + 明朝' : ' + ゴシック' : '') }))); const h = TL.hoFont(m[o]); if (h && !TL.RIENG.has(h)) s.append(el('option', { value: m[o], textContent: `${h} (máy này chưa có)` })); s.value = m[o]; }
    const nhom = new Map(); for (const f of co) { const k = f.ids.join(); nhom.set(k, [...(nhom.get(k) || []), f]); } // một file .ttc có vài họ font, xoá thì mất cả
    $('#ds-font').replaceChildren(...[...nhom.values()].map(n => { const ten = n.map(f => f.ten).join(', '), f = n[0], thieuGi = [f.dam ? '' : 'chữ đậm', f.nghieng ? '' : 'chữ nghiêng', m.lang === 'vi' && !f.vi ? 'dấu tiếng Việt' : ''].filter(Boolean);
      return el('div', { className: 'dong-font' }, el('span', {}, ten, thieuGi.length ? el('small', { textContent: 'Không có: ' + thieuGi.join(', ') }) : null), nutBt('xoa', 'Xoá font', async () => { if (n.some(f => [m.fThan, m.fMuc].includes('custom:' + f.ten)) && !await hoi(`Font ${ten} đang dùng trong bài. Vẫn xoá?`, 'Xoá')) return; boFont([...new Set(n.flatMap(f => f.ids))]); }, 'xoa')); }));
  }
  function veFont() { // tên font theo ngôn ngữ report: tiếng Nhật cần thêm font cho chữ Nhật đi kèm
    const m = D.meta, ja = m.lang === 'ja', isscc = m.kieu === 'isscc'; $('#o-co').hidden = m.kieu !== 'mot'; for (const o of ['o-font', 'o-rieng', 'o-mucluc', 'o-khung']) $('#' + o).hidden = isscc; $('#x-isscc').hidden = !isscc;
    if (isscc) { $('#ky').hidden = true; $('#font-y').textContent = 'Theo khuôn ISSCC 2027: Arial Narrow 12 pt, hình dồn về trang riêng. Phản biện ẩn danh nên không in người viết, bộ phận, số tài liệu, ngày, mức bảo mật.'; return; }
    for (const o of ['fThan', 'fMuc']) for (const x of $(`[name=${o}]`).options) if (TL.FONT[x.value]) x.textContent = TL.FONT[x.value] + (ja ? ' + ' + (o === 'fThan' && ['times', 'plexs'].includes(x.value) ? '明朝' : 'ゴシック') : '');
    const ieee = m.kieu === 'hai' && !ja; $('#o-muc').hidden = ieee;
    const y = m.fThan === 'hep' ? 'ISSCC yêu cầu bản thảo dùng Arial Narrow.' : m.fThan === 'times' && ieee ? 'Như IEEE journal.' : m.fThan === 'times' && m.fMuc === 'arial' ? 'Như tiêu chuẩn IEEE và báo cáo kỹ thuật Nhật thường gặp.' : m.fThan === 'times' && m.fMuc === 'times' && ja ? 'Như bản thảo của 電子情報通信学会.' : '';
    $('#font-y').textContent = [y, ja ? 'Chữ và số Latin dùng font đứng trước, chữ Nhật dùng font đứng sau.' : ''].filter(Boolean).join(' ');
  }
  // Đầu trang, chân trang: null là theo mẫu, sửa rồi mới lưu vào report. Mỗi hàng 3 chỗ: trái, giữa, phải
  const dauChan = () => D.meta.kieu === 'luan' ? [['', '', ''], ['', '{page}', '']] : D.meta.kieu === 'hai' && D.meta.lang !== 'ja' ? [['{no}  {title}', '', '{conf}  {page}'], ['', '', '']] : [['{title}', '', '{conf}  {no}'], ['{date}', '', '{page} / {pages}']];
  let oDC = null; // ô vừa gõ, để chèn mục có sẵn vào đó
  function veDauChan() {
    const [d, c] = dauChan(), gt = [D.meta.dauTrang ?? d, D.meta.chanTrang ?? c]; $('#o-dc').hidden = D.meta.kieu === 'isscc';
    $$('#o-dc input').forEach((e, i) => { if (document.activeElement !== e) e.value = gt[i / 3 | 0][i % 3]; }); $('#dc-goc').hidden = !D.meta.dauTrang && !D.meta.chanTrang;
  }
  $$('#o-dc input').forEach((e, i) => { e.onfocus = () => { oDC = e; }; e.oninput = ev => { ev.stopPropagation(); const h = i / 3 | 0; D.meta[h ? 'chanTrang' : 'dauTrang'] = $$('#o-dc input').slice(h * 3, h * 3 + 3).map(x => x.value); $('#dc-goc').hidden = false; veNhom(); doiRoi(); }; });
  $('#dc-muc').onmousedown = e => e.preventDefault(); $('#dc-muc').onclick = e => { const b = e.target.closest('button'), o = oDC || $('#o-dc input'); if (!b) return; o.focus(); o.setRangeText(b.dataset.k, o.selectionStart, o.selectionEnd, 'end'); o.dispatchEvent(new Event('input', { bubbles: true })); };
  $('#dc-goc').onclick = () => { D.meta.dauTrang = D.meta.chanTrang = null; document.activeElement?.blur(); veDauChan(); veNhom(); doiRoi(); };
  function veNhom() { // giá trị đang dùng, ghi cạnh tên nhóm đang gấp
    const m = D.meta, ghi = { 'n-luan': '', 'n-font': m.kieu === 'isscc' ? 'Arial Narrow 12 pt' : TL.tenFont(m.fThan), 'o-dc': m.dauTrang || m.chanTrang ? 'đã sửa' : '', 'n-dau': [m.dauCheo, m.chimChu, m.chimHinh, m.banQuyen].filter(Boolean).join(', '), 'n-ls': m.lichSu.at(-1)?.[0] || '', 'n-ngoai': m.noiBo }; for (const k in ghi) $(`#${k} summary small`).textContent = ghi[k];
  }
  function veTin() {
    const f = $('#f-tin'); veRieng(); veDauChan(); $('#o-dau').hidden = !D.meta.dauCheo; $('#o-bq').hidden = $('#b-bq').hidden = D.meta.kieu === 'isscc';
    for (const n of ['chimHinh', 'logo']) f.elements[n].replaceChildren(el('option', { value: '', textContent: Object.keys(D.images).length ? 'Không dùng' : 'Chưa có hình nào trong tab Hình' }), ...Object.keys(D.images).map(n => el('option', { value: n, textContent: n })));
    for (const e of f.elements) if (e.name && document.activeElement !== e) { if (e.type === 'checkbox') e.checked = !!D.meta[e.name]; else e.value = D.meta[e.name] ?? ''; }
    veNhom(); $('#ky').hidden = !D.meta.khung; $('#o-bia').hidden = !['mot', 'luan'].includes(D.meta.kieu); veFont(); veLuan();
    $('#lich-su').replaceChildren(...D.meta.lichSu.map((h, i) => {
      const o = (k, p, c = '') => el('input', { placeholder: p, value: h[k], className: c, oninput: e => { h[k] = e.target.value; veNhom(); doiRoi(); } });
      return el('div', { className: 'dong-ls' }, o(0, 'Bản'), o(1, 'Ngày'), o(3, 'Người sửa'), nutBt('xoa', 'Xoá', () => { D.meta.lichSu.splice(i, 1); doiRoi(); veTin(); }, 'xoa'), o(2, 'Nội dung sửa', 'rong'));
    }));
  }
  // Luận văn: lề ghi theo mm, hiện theo cm. Ô trống là theo mặc định của ngôn ngữ
  function veLuan() {
    const m = D.meta, luan = m.kieu === 'luan', mac = TL.LUAN_MAC[m.lang]; $('#n-luan').hidden = !luan; $('#o-khung').hidden ||= luan; if (luan) $('#ky').hidden = true;
    $$('#o-le input').forEach((e, i) => { if (document.activeElement !== e) e.value = (m.le || mac.le)[i] / 10; }); $('[name=coChu] option').textContent = `${mac.coChu} pt, mặc định`; $('[name=gian] option').textContent = `${mac.gian}, mặc định`;
  }
  $$('#o-le input').forEach((e, i) => { e.oninput = ev => { ev.stopPropagation(); if (e.value === '' || !e.validity.valid) return; const le = [...D.meta.le || TL.LUAN_MAC[D.meta.lang].le]; le[i] = Math.round(e.value * 100) / 10; D.meta.le = le; doiRoi(); }; });
  let canhNhau = []; // hình đang đánh dấu để đặt cạnh nhau, theo thứ tự đánh dấu
  const veCanh = () => { const b = $('#b-canh'); b.hidden = canhNhau.length < 2; b.textContent = `Chèn ${canhNhau.length} hình cạnh nhau`; };
  $('#b-canh').onclick = () => { chenHinh(canhNhau); canhNhau = []; veHinh(); };
  const dangDungHinh = () => Object.keys(D.images).filter(dungHinh).join('\n'); let hinhDung = '';
  function veHinh() {
    hinhDung = dangDungHinh(); canhNhau = canhNhau.filter(n => D.images[n]); veCanh();
    const ds = Object.keys(D.images).map(n => el('div', { className: 'the' }, el('div', { className: 'anh' }, el('img', { src: urlHinh(D.images[n]), alt: n })), el('b', { textContent: n }),
      dungHinh(n) ? null : el('small', { textContent: 'Chưa dùng trong bài' }), ...(hinhXL.get(n)?.canh || []).map(c => el('small', { className: 'canh', textContent: c })),
      Object.keys(D.images).length < 2 ? null : el('label', { className: 'tick', title: 'Đánh dấu từ 2 hình để chèn cạnh nhau' }, el('input', { type: 'checkbox', className: 'canh-nhau', checked: canhNhau.includes(n), onchange: e => { canhNhau = canhNhau.filter(x => x !== n); if (e.target.checked) canhNhau.push(n); veCanh(); } }), 'Đặt cạnh hình khác'),
      el('div', { className: 'hang' }, el('button', { textContent: 'Chèn', onclick: () => chenHinh(n) }), el('button', { textContent: 'Thay', title: 'Chọn file đã sửa để thế vào hình này', onclick: () => thayHinh(n) }), el('span', { className: 'gian' }),
        nutBt('tai', 'Tải hình gốc về máy, để sửa bằng tool vẽ', () => { const h = D.images[n], d = '.' + n.split('.').pop(); luuRa(n, { description: d.slice(1).toUpperCase(), accept: { ['image/' + (h.type === 'svg' ? 'svg+xml' : h.type)]: [d] } }, async () => new Blob([h.type === 'svg' ? h.data : b64(h.data)])); }),
        nutBt('xoa', 'Xoá', async () => { if (dungHinh(n) && !await hoi(`Hình ${n} đang dùng trong bài. Vẫn xoá?`, 'Xoá')) return; giuHinh(D, n); delete D.images[n]; hinhXL.delete(n); veHinh(); doiRoi(); }, 'xoa'))));
    $('#ds-hinh').replaceChildren(...ds);
  }
  $('#tk-kieu').onchange = e => { D.meta.trich = e.target.value; doiRoi(); };
  function veTK() {
    $('#o-trich').hidden = D.meta.kieu === 'isscc'; $('#tk-kieu').value = D.meta.trich;
    const g = TL.sinh(D), loai = { bib: 'Paper, sách', noibo: 'Nội bộ', web: 'Web' };
    $('#ds-tk').replaceChildren(...D.refs.map((r, i) => el('div', { className: 'the' }, el('b', { textContent: TL.tenRef(r) }),
      el('small', { textContent: [loai[r.type], r.no, r.type === 'bib' ? r.f.year : r.date, '@' + r.key].filter(Boolean).join(' · ') }), g.dung.has(r.key) ? null : el('small', { textContent: 'Chưa nhắc trong bài nên chưa in' }),
      el('div', { className: 'hang' }, el('button', { textContent: 'Nhắc tới', onclick: () => S.chen('@' + r.key + (D.meta.lang === 'ja' ? '[]' : ' ')) }), el('span', { className: 'gian' }),
        nutBt('but', 'Sửa', () => r.type === 'bib' ? moBib(r) : moTK(r.type, r)),
        nutBt('xoa', 'Xoá', async () => { if (g.dung.has(r.key) && !await hoi('Tài liệu này đang được nhắc trong bài. Vẫn xoá?', 'Xoá')) return; D.refs.splice(i, 1); veTK(); doiRoi(); }, 'xoa')))));
    if (!D.refs.length) $('#ds-tk').replaceChildren(el('p', { className: 'rong-khong', textContent: 'Chưa có tài liệu nào. Paper thì dán BibTeX, còn lại chọn Nội bộ hoặc Web.' }));
  }
  function veMuc() {
    const ds = [];
    for (const { kieu, tu, den } of quet(D.text)) if (kieu === 'chu') for (const m of D.text.slice(tu, den).matchAll(/^([=＝]+)[ 　]*(.+)$/gm)) if (tu + m.index === 0 || D.text[tu + m.index - 1] === '\n') ds.push([m[1].length, m[2].replace(/<[^>]*>\s*$/, ''), tu + m.index]);
    $('#ds-muc').replaceChildren(...(ds.length ? ds.map(([c, t, v], i) => el('a', { textContent: t, className: v <= S.vi() && !(ds[i + 1]?.[2] <= S.vi()) ? 'day' : '', style: `padding-left:${c * 14 - 6}px`, onclick: () => S.toi(v) })) : [el('p', { className: 'rong-khong', textContent: 'Chưa có mục nào. Gõ = rồi dấu cách và tên mục.' })]));
  }
  const veBang = () => ({ tin: veTin, hinh: veHinh, tk: veTK, muc: veMuc, ai: veAI, so: veSo }[tab]?.());

  $('#f-tin').addEventListener('input', e => {
    const x = e.target; if (!x.name) return; const homNayCu = TL.homNay(D.meta.lang); D.meta[x.name] = x.type === 'checkbox' ? x.checked : ['coChu', 'gian'].includes(x.name) ? +x.value || null : x.value; if (x.name === 'kieu' && x.value === 'luan') D.meta.bia = D.meta.dsHinh = true; // luận văn nào cũng có bìa
    if (x.name === 'lang' && D.meta.date === homNayCu) { D.meta.date = TL.homNay(x.value); veTin(); } if (['fThan', 'fMuc', 'kieu', 'lang'].includes(x.name)) veTin(); veNhom(); if (x.name === 'dauCheo') $('#o-dau').hidden = !x.value; if (x.name === 'khung') $('#ky').hidden = !x.checked; capTen(); doiRoi();
  });
  $('#b-ls').onclick = () => { const L = D.meta.lichSu; L.push([`${L.length + 1}.0`, TL.homNay(D.meta.lang), L.length ? '' : BAN_DAU[D.meta.lang], D.meta.author]); veTin(); doiRoi(); };
  $('#b-bq').onclick = () => { D.meta.banQuyen = `© {year} ${D.meta.dept ? '{dept}' : D.meta.author ? '{author}' : ''}`.trim() + '. All rights reserved.'; veTin(); doiRoi(); };
  let henCT; const sauGo = () => { clearTimeout(henCT); if (tab === 'muc' || tab === 'tk' || tab === 'ai' || tab === 'so' || tab === 'hinh' && dangDungHinh() !== hinhDung) henCT = setTimeout(veBang, 400); }; // chữ trong bài vừa đổi
  const doiTro = () => { if (tab === 'muc') veMuc(); if (tab === 'ai') veAI(); }; // con trỏ vừa đổi chỗ
  return { moTab, veBang, veTin, sauGo, doiTro, tab: () => tab };
}
