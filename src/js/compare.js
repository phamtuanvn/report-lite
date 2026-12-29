// The Review tab, changes part: compares the open report (new) with an old version, accepts or rejects each change, exports a PDF with the changes marked.
// The old version is a file the user picks, or the original kept in the file during a review (comments are in reviewtab.js)
import { $, $$, el, toast, ask } from './dom.js';
import { D, processed } from './doc.js';
import { processFigure } from './figures.js';
import { otherChanges } from './diff.js';
import { baseReport, keepFigure } from './review.js';
import * as TL from './model.js';

// S: the editor; load: replaces the whole report; save(): saves, returns true when done; chooseFile(): file picker, returns a File or null; savedCopy(): the version on disk (File) or null
// isDirty(): are there unsaved changes; getFile(): the open file; onChanged(): the report changed; showEditor(): make the editor visible; exportPDF(old): export the marked PDF
export function createCompare({ S, load, save, chooseFile, savedCopy, isDirty, getFile, onChanged, showEditor, exportPDF, redraw, onMinorChange, startDeciding }) {
  let old = null, oldName = '', role = null, shown = true; // role: null when comparing with a file, comment | decide during a review. shown: does the editor show the old text
  const baseText = () => role ? D.review.accepted ?? old.text : old.text; // the text used to find changes not decided yet
  const applyDiff = () => S.compare(old && shown ? baseText() : null, role === 'comment');
  const dateOf = s => { const d = new Date(s); return isNaN(d) ? '' : d.toLocaleDateString(document.documentElement.lang); };
  function review(v) { role = v; old = baseReport(D); oldName = `bản gốc ngày ${dateOf(D.review.started)}`; applyDiff(); redraw(); }
  function start(d, name) { old = d; oldName = name; role = null; shown = true; showEditor(); applyDiff(); redraw(); const c = S.pending(baseText())[0]; if (c) S.goTo(c.from); }
  function stop() { if (!old) return; old = null; role = null; S.compare(null); render(); }
  async function read(f) { try { const d = TL.parseFile(await f.text()); if (d.template) throw new Error('Đây là file mẫu, không phải report'); return d; } catch (e) { toast(e.message); return null; } }
  const fieldLabel = k => ({ history: 'Lịch sử sửa đổi', header: 'Đầu trang', footer: 'Chân trang' })[k] || $(`#f-info [name=${k}]`)?.closest('label')?.innerText.split('\n')[0].trim() || k;
  const KINDS = { added: 'mới', removed: 'đã bỏ', changed: 'đã đổi' }, short = x => typeof x === 'string' && x ? `“${x.length > 40 ? x.slice(0, 40) + '…' : x}”` : '';
  async function restore({ group, key }) {
    const report = D; if (group === 'meta') D.meta[key] = structuredClone(old.meta[key]); else if (group === 'refs') { const r = structuredClone(old.refs.find(r => r.key === key)), i = D.refs.findIndex(r => r.key === key); if (i < 0) D.refs.push(r); else D.refs[i] = r; }
    else { const h = old.images[key], x = await processFigure(key, h); if (report !== D) return; keepFigure(D, key); D.images[key] = h; processed.set(key, x); }
    redraw(); onChanged();
  }
  const hasChanges = () => !!old && (old.text !== D.text || otherChanges(old, D).some(x => x.group === 'figures')); // is there anything to mark in the PDF
  function render() {
    if (role) { old = baseReport(D); const g = shown ? S.original() : null; if (g != null && g !== baseText()) { D.review.accepted = g === old.text ? undefined : g; onMinorChange(); } }
    $('#cmp-active').hidden = !old; $('#cmp-choose').hidden = !!old; $('#cmp-stop').hidden = !!role; $('#cmp-saved').hidden = !getFile() || !isDirty(); if (!old) return;
    const list = S.pending(baseText()), others = otherChanges(old, D), firstLine = s => s.split('\n').map(x => x.trim()).find(Boolean) || '';
    $('#cmp-name').textContent = `So với ${oldName}`; $('#cmp-count').textContent = list.length ? role === 'comment' ? `Đã sửa ${list.length} chỗ` : `Còn ${list.length} chỗ chưa duyệt` : old.text === D.text ? 'Phần chữ giống hệt nhau' : 'Đã duyệt hết phần chữ';
    $('#cmp-buttons').hidden = !list.length || role === 'comment'; $('#cmp-pdf-note').hidden = !hasChanges();
    $('#cmp-list').replaceChildren(...list.map(c => el('a', { onclick: () => S.goTo(c.from) }, el('small', { textContent: `${c.line}` }), firstLine(c.current) ? el('span', { textContent: firstLine(c.current).slice(0, 90) }) : el('del', { textContent: firstLine(c.old).slice(0, 90) }))));
    $('#cmp-others').replaceChildren(...(others.length ? [el('h3', { textContent: 'Khác ở ngoài phần chữ' })] : []), ...others.map(x => el('div', { className: 'row' }, el('span', { textContent: `${x.group === 'meta' ? fieldLabel(x.key) : x.group === 'figures' ? 'Hình ' + x.key : 'Tài liệu @' + x.key}: ${x.group === 'meta' && typeof D.meta[x.key] === 'string' ? `${short(old.meta[x.key]) || 'trống'} → ${short(D.meta[x.key]) || 'trống'}` : KINDS[x.kind]}` }), el('span', { className: 'spacer' }), x.kind === 'added' ? null : el('button', { textContent: 'Lấy lại bản cũ', onclick: () => restore(x) }))));
  }
  $('#cmp-file').onclick = async () => {
    const f = await chooseFile(); if (!f) return; const d = await read(f); if (!d) return;
    const k = await ask(`So với bài đang mở, “${f.name}” là bản nào? Bản mới hơn thì được mở ra để bạn duyệt từng chỗ, lưu thì vẫn ghi vào file của bạn.`, 'Bản mới hơn', { safe: true, other: 'Bản cũ hơn' }); if (k) k === 'other' ? start(d, f.name) : openNewer(d);
  };
  $('#cmp-saved').onclick = async () => { const f = await savedCopy(); if (!f) return toast('Không đọc được file trên đĩa'); const d = await read(f); if (d) start(d, 'bản đã lưu'); };
  async function openNewer(d) { // the version edited by someone else becomes the open report, your own becomes the old version, and saving still writes to your own file
    if (isDirty() && !(await ask('Report đang mở có thay đổi chưa lưu. Lưu lại rồi mở bản đã sửa?', 'Lưu', { safe: true }) && await save())) return;
    const { review: r, ...mine } = structuredClone(D);
    if (!d.review) { await load(d, { file: getFile(), dirty: true }); return start(mine, 'bản của bạn'); }
    const drifted = d.review.base.text !== mine.text; // the file already has the original and the comments; compare with the version you hold, so that edits made after sending it are not lost silently
    Object.assign(d.review, { accepted: undefined, base: { text: mine.text, meta: mine.meta, refs: mine.refs, imageNames: Object.keys(mine.images), images: Object.fromEntries(Object.entries(mine.images).filter(([n, h]) => d.images[n]?.data !== h.data)) } });
    await load(d, { file: getFile(), dirty: true }); if (drifted) toast('Bài của bạn đã đổi sau khi gửi đi, nên các chỗ đó cũng nằm trong danh sách'); startDeciding();
  }
  for (const [n, accept] of [['#cmp-accept-all', true], ['#cmp-reject-all', false]]) $(n).onclick = () => { if (!shown) { shown = true; applyDiff(); redraw(); } S.resolveAll(accept); };
  $('#cmp-stop').onclick = stop;
  return { hasChanges, exportPDF: () => exportPDF(old), render, stop, review, comparing: () => !!old, showing: () => shown, show(h) { shown = h; if (old) { applyDiff(); redraw(); } }, pendingCount: () => old ? S.pending(baseText()).length : 0 };
}
