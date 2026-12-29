// The comments part of the Review tab: starting and ending a review, comment cards. The list of changes is in compare.js
import { $, $$, el, iconButton, toast, ask } from './dom.js';
import { D } from './doc.js';
import { startReview, followText, reanchor } from './review.js';

const NAME_KEY = 'report-lite-ten'; // name of the person using this computer
// S: the editor; SO: the list of changes; onMinorChange(): the report changed but the printed pages did not; showTab(): bring the Review tab up.
// Returns: load() after another report is opened, textChanged(c, undoing) when the text changes (c is a CodeMirror change, undoing: from undo or putting old text back), clicked(p) when commented text is pressed
export function createReview({ S, SO, onMinorChange, showTab }) {
  let role = 'comment', renaming = false, composing = null; // role: comment (whoever opens the file) | decide (after pressing the review button). composing: { kind: new | reply | edit, c, box: the text field }
  const R = () => D.review, nameBox = $('#rv-name'), toolButton = $('#toolbar [data-l=comment]');
  try { nameBox.value = localStorage[NAME_KEY] || ''; } catch { /* blocked: carry on without it */ } nameBox.oninput = () => { try { localStorage[NAME_KEY] = nameBox.value.trim(); } catch { /* blocked: carry on without it */ } };
  // Pressing outside the name field: wait until the button is released before drawing again, or the button being pressed would be replaced half way
  let mouseDown = false; addEventListener('mousedown', () => { mouseDown = true; }, true); addEventListener('mouseup', () => { mouseDown = false; }, true);
  nameBox.onchange = () => { renaming = false; if (mouseDown) addEventListener('mouseup', () => setTimeout(render), { once: true, capture: true }); else render(); }; $('#rv-rename').onclick = () => { renaming = true; render(); nameBox.select(); };
  const myName = () => { const t = nameBox.value.trim(); if (!t) { toast('Nhập tên của bạn trước, để người khác biết ai góp ý'); nameBox.focus(); } return t; };
  const when = s => { const d = new Date(s); return isNaN(d) ? '' : d.toLocaleString(document.documentElement.lang, { dateStyle: 'short', timeStyle: 'short' }); }, summary = s => { const t = s.replace(/\s+/g, ' ').trim(); return t.length > 90 ? t.slice(0, 90) + '…' : t; };
  const highlight = () => S.showComments(R() ? [...R().comments.filter(c => !c.resolved), ...composing?.kind === 'new' ? [composing.c] : []].filter(c => c.end > c.start) : []);
  function changed() { onMinorChange(); highlight(); render(); }

  function startWriting(kind, c) {
    const t = el('textarea', { rows: 3, value: kind === 'edit' ? c.text : '', placeholder: kind === 'reply' ? 'Trả lời' : 'Góp ý' }); t.onkeydown = e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); e.stopPropagation(); submit(); } if (e.key === 'Escape') { e.stopPropagation(); composing = null; highlight(); render(); } };
    composing = { kind, c, box: t }; highlight(); render(); t.focus(); t.scrollIntoView({ block: 'nearest' });
  }
  function submit() {
    const { kind, c, box: t } = composing, text = t.value.trim(); if (!text) return t.focus(); const author = myName(); if (!author) return; const date = new Date().toISOString();
    if (kind === 'new') R().comments.push({ id: crypto.randomUUID(), author, date, start: c.start, end: c.end, quote: c.quote, text, resolved: false, replies: [] }); else if (kind === 'reply') c.replies.push({ author, date, text }); else { c.text = text; c.date = date; }
    if (role === 'comment' && !R().reviewers.includes(author)) R().reviewers.push(author); composing = null; changed();
  }
  const composeBox = () => el('div', { className: 'compose' }, composing.box, el('div', { className: 'row' }, el('span', { className: 'spacer' }), el('button', { textContent: 'Huỷ', onclick: () => { composing = null; highlight(); render(); } }), el('button', { className: 'primary', textContent: 'Gửi', title: 'Ctrl+Enter', onclick: submit })));
  function addComment() { // comment on the selection; with no selection, on the whole line
    if (!R()) return; showTab(); const [a, b] = S.selection(); if (a === b) return toast('Bôi đen chỗ muốn góp ý, hoặc đặt con trỏ vào một dòng có chữ'); startWriting('new', { start: a, end: b, quote: S.get().slice(a, b) });
  }
  function card(c) {
    const mine = c.author === nameBox.value.trim(), writing = composing?.c === c ? composing : null;
    return el('div', { className: 'card comment' + (c.resolved ? ' done' : ''), id: 'comment-' + c.id },
      el('small', {}, el('b', { textContent: c.author }), ' ' + when(c.date)), el('a', { className: 'quote', title: 'Tới chỗ này trong bài', textContent: c.end > c.start ? summary(c.quote) : `${summary(c.quote)} (chỗ này đã bị xoá)`, onclick: () => S.goTo(c.start, c.end) }),
      writing?.kind === 'edit' ? composeBox() : el('p', { textContent: c.text }), ...c.replies.map(r => el('div', { className: 'reply' }, el('small', {}, el('b', { textContent: r.author }), ' ' + when(r.date)), el('p', { textContent: r.text }))),
      writing?.kind === 'reply' ? composeBox() : writing ? null : el('div', { className: 'row' }, el('button', { textContent: 'Trả lời', onclick: () => startWriting('reply', c) }), el('button', { textContent: c.resolved ? 'Mở lại' : 'Đã xong', onclick: () => { c.resolved = !c.resolved; changed(); } }), el('span', { className: 'spacer' }),
        mine ? iconButton('edit', 'Sửa', () => startWriting('edit', c)) : null, mine ? iconButton('delete', 'Xoá', async () => { if (c.replies.length && !await ask('Góp ý này đã có người trả lời. Vẫn xoá?', 'Xoá')) return; const comments = R()?.comments, i = comments?.indexOf(c) ?? -1; if (i >= 0) { comments.splice(i, 1); changed(); } }, 'delete') : null));
  }
  function render() {
    const r = R(), comparing = SO.comparing(); toolButton.hidden = !r; $('#rv-active').hidden = !r; $('#rv-who').hidden = !r && comparing; $('#rv-new').hidden = !!r || comparing; const typing = !r || renaming || !nameBox.value.trim() || document.activeElement === nameBox; $('#rv-name-label').hidden = !typing; $('#rv-me').hidden = typing; $('#rv-me b').textContent = nameBox.value.trim(); if (!r) return;
    const hadFocus = composing && document.activeElement === composing.box; $('#rv-decide').textContent = role === 'decide' ? 'Thôi duyệt' : 'Duyệt các chỗ sửa';
    $('#rv-show-old').checked = SO.showing(); $('#rv-end').hidden = role !== 'decide'; const list = [...r.comments].sort((a, b) => a.resolved - b.resolved || a.start - b.start), left = list.filter(c => !c.resolved).length;
    $('#rv-count').textContent = !list.length ? 'Chưa có góp ý nào. Bôi đen một đoạn trong bài rồi bấm nút Góp ý ở thanh công cụ.' : left ? `Còn ${left} góp ý chưa xong` : 'Đã xong hết góp ý';
    $('#rv-draft').replaceChildren(...composing?.kind === 'new' ? [el('div', { className: 'card comment' }, el('a', { className: 'quote', textContent: summary(composing.c.quote) }), composeBox())] : []); $('#rv-comments').replaceChildren(...list.filter(c => !c.resolved).map(card)); const done = list.filter(c => c.resolved); $('#rv-done').hidden = !done.length; $('#rv-done summary').textContent = `Đã xong (${done.length})`; $('#rv-done div').replaceChildren(...done.map(card)); if (hadFocus) composing.box.focus({ preventScroll: true });
  }
  const setRole = v => { role = v; if (v === 'decide') SO.show(true); SO.review(v); render(); };
  $('#rv-decide').onclick = () => setRole(role === 'decide' ? 'comment' : 'decide'); $('#rv-show-old').onchange = e => { SO.show(e.target.checked); };
  $('#rv-start').onclick = () => { const t = myName(); if (!t) return; D.review = startReview(D, t, new Date().toISOString()); SO.show(false); setRole('comment'); changed(); toast('Đã giữ bản gốc trong file. Giờ sửa và góp ý thẳng vào bài'); };
  $('#rv-end').onclick = async () => {
    const report = D, edits = SO.pendingCount(), comments = R().comments.filter(c => !c.resolved).length;
    if (!await ask((edits || comments ? `Còn ${edits} chỗ sửa chưa duyệt và ${comments} góp ý chưa xong. ` : '') + 'Kết thúc review sẽ xoá bản gốc và mọi góp ý khỏi file. Chữ đang có trong bài được giữ nguyên.', 'Kết thúc') || report !== D) return;
    delete D.review; composing = null; SO.stop(); changed(); toast('Đã kết thúc review. Bấm Lưu để ghi vào file');
  };
  return {
    render, addComment, startDeciding: () => setRole('decide'),
    load() { composing = null; if (R()) { for (const c of R().comments) reanchor(c, D.text); role = 'comment'; SO.show(true); SO.review(role); } highlight(); },
    textChanged(c, undoing) { let refresh = undoing; if (R()) for (const x of [...R().comments, ...composing?.kind === 'new' ? [composing.c] : []]) { const empty = x.start === x.end; followText(x, c, D.text, undoing); refresh ||= empty && x.end > x.start; } if (refresh) queueMicrotask(highlight); },
    clicked(p) { const c = R()?.comments.filter(c => !c.resolved && c.start <= p && c.end >= p).sort((a, b) => a.end - a.start - b.end + b.start)[0]; if (!c) return; showTab(); $$('#rv-comments .flash').forEach(x => x.classList.remove('flash')); const t = document.getElementById('comment-' + c.id); t.classList.add('flash'); t.scrollIntoView({ block: 'nearest' }); },
  };
}
