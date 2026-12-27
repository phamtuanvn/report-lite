// Phần góp ý của tab Review: bắt đầu, kết thúc đợt review, thẻ góp ý. Danh sách chỗ sửa ở compare.js
import { $, $$, el, nutBt, bao, hoi } from './dom.js';
import { D } from './doc.js';
import { batDau, theoChu, neoLai } from './review.js';

const NHO = 'report-lite-ten'; // tên người đang ngồi máy này
// S: ô soạn; SO: danh sách chỗ sửa; doiNhe(): báo bài đã đổi mà trang in không đổi; moTab(): cho tab Review hiện ra.
// Trả về: nap() gọi khi vừa mở bài khác, doiChu(c, tra) khi chữ đổi (c là thay đổi của CodeMirror, tra: do hoàn tác hay trả lại chữ cũ), bam(p) khi bấm vào chữ có góp ý
export function taoReview({ S, SO, doiNhe, moTab }) {
  let vai = 'gop', doiTen = false, dangViet = null; // vai: gop (ai mở file cũng vậy) | duyet (sau khi bấm nút duyệt). dangViet: { loai: moi | tra | sua, c, o: ô gõ }
  const R = () => D.review, o = $('#rv-ten'), nut = $('#cu [data-l=gopy]');
  try { o.value = localStorage[NHO] || ''; } catch { /* bị chặn thì thôi */ } o.oninput = () => { try { localStorage[NHO] = o.value.trim(); } catch { /* bị chặn thì thôi */ } };
  // Bấm chuột ra ngoài ô tên: đợi nhả chuột rồi mới vẽ lại, kẻo nút đang bấm bị thay mất giữa chừng
  let dangBam = false; addEventListener('mousedown', () => { dangBam = true; }, true); addEventListener('mouseup', () => { dangBam = false; }, true);
  o.onchange = () => { doiTen = false; if (dangBam) addEventListener('mouseup', () => setTimeout(ve), { once: true, capture: true }); else ve(); }; $('#rv-doi').onclick = () => { doiTen = true; ve(); o.select(); };
  const ten = () => { const t = o.value.trim(); if (!t) { bao('Nhập tên của bạn trước, để người khác biết ai góp ý'); o.focus(); } return t; };
  const luc = s => { const d = new Date(s); return isNaN(d) ? '' : d.toLocaleString(document.documentElement.lang, { dateStyle: 'short', timeStyle: 'short' }); }, tomTat = s => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > 90 ? t.slice(0, 90) + '…' : t; };
  const toSang = () => S.gopY(R() ? [...R().comments.filter(c => !c.resolved), ...dangViet?.loai === 'moi' ? [dangViet.c] : []].filter(c => c.end > c.start) : []);
  function doi() { doiNhe(); toSang(); ve(); }

  function moViet(loai, c) {
    const t = el('textarea', { rows: 3, value: loai === 'sua' ? c.text : '', placeholder: loai === 'tra' ? 'Trả lời' : 'Góp ý' }); t.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); xong(); } if (e.key === 'Escape') { e.stopPropagation(); dangViet = null; toSang(); ve(); } };
    dangViet = { loai, c, o: t }; toSang(); ve(); t.focus(); t.scrollIntoView({ block: 'nearest' });
  }
  function xong() {
    const { loai, c, o: t } = dangViet, text = t.value.trim(); if (!text) return t.focus(); const author = ten(); if (!author) return; const date = new Date().toISOString();
    if (loai === 'moi') R().comments.push({ id: crypto.randomUUID(), author, date, start: c.start, end: c.end, quote: c.quote, text, resolved: false, replies: [] }); else if (loai === 'tra') c.replies.push({ author, date, text }); else { c.text = text; c.date = date; }
    if (vai === 'gop' && !R().reviewers.includes(author)) R().reviewers.push(author); dangViet = null; doi();
  }
  const khungViet = () => el('div', { className: 'viet' }, dangViet.o, el('div', { className: 'hang' }, el('span', { className: 'gian' }), el('button', { textContent: 'Huỷ', onclick: () => { dangViet = null; toSang(); ve(); } }), el('button', { className: 'chinh', textContent: 'Gửi', title: 'Ctrl+Enter', onclick: xong })));
  function gopY() { // góp ý cho chỗ đang bôi đen; không bôi thì lấy cả dòng
    if (!R()) return; moTab(); const [a, b] = S.vungChon(); if (a === b) return bao('Bôi đen chỗ muốn góp ý, hoặc đặt con trỏ vào một dòng có chữ'); moViet('moi', { start: a, end: b, quote: S.lay().slice(a, b) });
  }
  function the(c) {
    const cua = c.author === o.value.trim(), viet = dangViet?.c === c ? dangViet : null;
    return el('div', { className: 'the gy' + (c.resolved ? ' roi' : ''), id: 'gy-' + c.id },
      el('small', {}, el('b', { textContent: c.author }), ' ' + luc(c.date)), el('a', { className: 'trich', title: 'Tới chỗ này trong bài', textContent: c.end > c.start ? tomTat(c.quote) : `${tomTat(c.quote)} (chỗ này đã bị xoá)`, onclick: () => S.toi(c.start, c.end) }),
      viet?.loai === 'sua' ? khungViet() : el('p', { textContent: c.text }), ...c.replies.map(r => el('div', { className: 'tra' }, el('small', {}, el('b', { textContent: r.author }), ' ' + luc(r.date)), el('p', { textContent: r.text }))),
      viet?.loai === 'tra' ? khungViet() : viet ? null : el('div', { className: 'hang' }, el('button', { textContent: 'Trả lời', onclick: () => moViet('tra', c) }), el('button', { textContent: c.resolved ? 'Mở lại' : 'Đã xong', onclick: () => { c.resolved = !c.resolved; doi(); } }), el('span', { className: 'gian' }),
        cua ? nutBt('but', 'Sửa', () => moViet('sua', c)) : null, cua ? nutBt('xoa', 'Xoá', async () => { if (c.replies.length && !await hoi('Góp ý này đã có người trả lời. Vẫn xoá?', 'Xoá')) return; const ds = R()?.comments, i = ds?.indexOf(c) ?? -1; if (i >= 0) { ds.splice(i, 1); doi(); } }, 'xoa') : null));
  }
  function ve() {
    const r = R(), so = SO.dangSo(); nut.hidden = !r; $('#rv-dang').hidden = !r; $('#rv-dau').hidden = !r && so; $('#rv-moi').hidden = !!r || so; const go = !r || doiTen || !o.value.trim() || document.activeElement === o; $('#rv-o').hidden = !go; $('#rv-toi').hidden = go; $('#rv-toi b').textContent = o.value.trim(); if (!r) return;
    const coCT = dangViet && document.activeElement === dangViet.o; $('#rv-duyet').textContent = vai === 'duyet' ? 'Thôi duyệt' : 'Duyệt các chỗ sửa';
    $('#rv-hien').checked = SO.dangHien(); $('#rv-ket').hidden = vai !== 'duyet'; const ds = [...r.comments].sort((a, b) => a.resolved - b.resolved || a.start - b.start), con = ds.filter(c => !c.resolved).length;
    $('#rv-dem').textContent = !ds.length ? 'Chưa có góp ý nào. Bôi đen một đoạn trong bài rồi bấm nút Góp ý ở thanh công cụ.' : con ? `Còn ${con} góp ý chưa xong` : 'Đã xong hết góp ý';
    $('#rv-viet').replaceChildren(...dangViet?.loai === 'moi' ? [el('div', { className: 'the gy' }, el('a', { className: 'trich', textContent: tomTat(dangViet.c.quote) }), khungViet())] : []); $('#rv-ds').replaceChildren(...ds.filter(c => !c.resolved).map(the)); const roi = ds.filter(c => c.resolved); $('#rv-roi').hidden = !roi.length; $('#rv-roi summary').textContent = `Đã xong (${roi.length})`; $('#rv-roi div').replaceChildren(...roi.map(the)); if (coCT) dangViet.o.focus({ preventScroll: true });
  }
  const datVai = v => { vai = v; if (v === 'duyet') SO.hien(true); SO.review(v); ve(); };
  $('#rv-duyet').onclick = () => datVai(vai === 'duyet' ? 'gop' : 'duyet'); $('#rv-hien').onchange = e => { SO.hien(e.target.checked); };
  $('#rv-bat').onclick = () => { const t = ten(); if (!t) return; D.review = batDau(D, t, new Date().toISOString()); SO.hien(false); datVai('gop'); doi(); bao('Đã giữ bản gốc trong file. Giờ sửa và góp ý thẳng vào bài'); };
  $('#rv-ket').onclick = async () => {
    const bai = D, sua = SO.con(), gy = R().comments.filter(c => !c.resolved).length;
    if (!await hoi((sua || gy ? `Còn ${sua} chỗ sửa chưa duyệt và ${gy} góp ý chưa xong. ` : '') + 'Kết thúc review sẽ xoá bản gốc và mọi góp ý khỏi file. Chữ đang có trong bài được giữ nguyên.', 'Kết thúc') || bai !== D) return;
    delete D.review; dangViet = null; SO.tat(); doi(); bao('Đã kết thúc review. Bấm Lưu để ghi vào file');
  };
  return {
    ve, gopY, batDuyet: () => datVai('duyet'),
    nap() { dangViet = null; if (R()) { for (const c of R().comments) neoLai(c, D.text); vai = 'gop'; SO.hien(true); SO.review(vai); } toSang(); },
    doiChu(c, tra) { let sang = tra; if (R()) for (const x of [...R().comments, ...dangViet?.loai === 'moi' ? [dangViet.c] : []]) { const mat = x.start === x.end; theoChu(x, c, D.text, tra); sang ||= mat && x.end > x.start; } if (sang) queueMicrotask(toSang); },
    bam(p) { const c = R()?.comments.filter(c => !c.resolved && c.start <= p && c.end >= p).sort((a, b) => a.end - a.start - b.end + b.start)[0]; if (!c) return; moTab(); $$('#rv-ds .nhay').forEach(x => x.classList.remove('nhay')); const t = document.getElementById('gy-' + c.id); t.classList.add('nhay'); t.scrollIntoView({ block: 'nearest' }); },
  };
}
