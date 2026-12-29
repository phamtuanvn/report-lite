// The dialogs that add and edit references: web page, internal document, BibTeX
import { $, toast } from './dom.js';
import { D, hasKey, cleanKey } from './doc.js';
import { findLabels, renameKey } from './scan.js';
import * as TL from './model.js';

export const nameFromLink = u => { try { const p = decodeURIComponent(new URL(u).pathname).split('/').filter(Boolean).pop() || ''; return /\.[a-z0-9]{2,5}$/i.test(p) ? p.replace(/\.[a-z0-9]{2,5}$/i, '') : ''; } catch { return ''; } };
function normalizeLink(u) { // a Windows network path → file:
  u = u.trim().replace(/^"|"$/g, ''); const encode = s => encodeURI(s.replace(/\\/g, '/')).replace(/#/g, '%23');
  if (/^\\\\/.test(u)) return 'file:' + encode(u); if (/^[A-Za-z]:\\/.test(u)) return 'file:///' + encode(u); return u;
}
let onRefsChanged, setText;
export const attachRefDialogs = o => { ({ onRefsChanged, setText } = o); }; // onRefsChanged(): called after the reference list changes; setText(s): replaces the whole text in the editor
function replaceRef(r, m) { // replace entry r with m; when the key changes, the citations in the report follow
  D.refs[D.refs.indexOf(r)] = m;
  if (r.key !== m.key) setText(renameKey(D.text, r.key, m.key, [r.key, ...D.refs.map(x => x.key), ...findLabels(D.text).map(x => x.key)]));
}
export function openRefDialog(type, r = null) {
  const h = $('#dlg-ref'), O = $('#f-ref').elements, showError = s => { h.querySelector('.message').textContent = s; };
  $('#ref-heading').textContent = type === 'web' ? 'Trang web' : 'Tài liệu nội bộ'; $('#ref-date-label').textContent = type === 'web' ? 'Ngày xem' : 'Ngày'; showError(''); for (const e of O) e.value = r?.[e.name] ?? '';
  if (!r && type === 'web') O.date.value = new Date().toLocaleDateString('sv'); h.querySelector('[data-k=no]').hidden = type === 'web';
  let keyTyped = !!r; O.key.oninput = () => { keyTyped = true; };
  const fill = () => { if (O.url.value && !O.title.value) O.title.value = nameFromLink(normalizeLink(O.url.value)); if (!keyTyped) O.key.value = cleanKey(O.no.value || O.title.value); };
  O.url.onchange = O.title.oninput = O.no.oninput = fill;
  $('#ref-done').onclick = () => {
    fill(); const v = Object.fromEntries([...O].map(e => [e.name, e.value.trim()])); v.url = normalizeLink(v.url); let k = cleanKey(v.key) || 'doc';
    if (!v.title) return showError('Điền tên tài liệu');
    if (r?.key !== k && hasKey(k)) { if (keyTyped) return showError(`Tên gọi “${k}” đã dùng`); let i = 2; while (hasKey(`${k}-${i}`)) i++; k = `${k}-${i}`; }
    const m = { ...v, key: k, type };
    if (r) {
      replaceRef(r, m);
    } else D.refs.push(m);
    h.close(); onRefsChanged();
  };
  h.showModal();
}
let editing = null; // the BibTeX entry being edited, null when adding
export function openBibDialog(r = null, text = '') {
  editing = r; $('#bib-heading').textContent = r ? 'Sửa BibTeX' : 'Dán BibTeX'; $('#bib-done').textContent = r ? 'Lưu' : 'Thêm'; $('#bib-note').hidden = !!r;
  $('#bib-data').value = r ? TL.writeBib(r) : text; $('#dlg-bib .message').textContent = ''; $('#dlg-bib').showModal();
}
$('#bib-done').onclick = () => {
  try {
    const entries = TL.parseBib($('#bib-data').value); if (!entries.length) throw new Error('Không thấy mục BibTeX nào (dạng @article{…})');
    if (editing) {
      if (entries.length > 1) throw new Error('Đang sửa một tài liệu nên chỉ để lại một mục'); const [m] = entries, k = m.key;
      if (k !== editing.key && hasKey(k)) throw new Error(`Tên gọi “${k}” đã dùng`);
      replaceRef(editing, m); $('#dlg-bib').close(); return onRefsChanged();
    }
    const labels = new Set(findLabels(D.text).map(x => x.key)); for (const { key: k } of entries) if (labels.has(k) || D.refs.some(x => x.key === k && x.type !== 'bib')) throw new Error(`Tên gọi “${k}” đã dùng`);
    for (const r of entries) { const i = D.refs.findIndex(x => x.key === r.key); if (i >= 0) D.refs[i] = r; else D.refs.push(r); }
    $('#dlg-bib').close(); onRefsChanged(); toast(`Đã thêm ${entries.length} tài liệu. Gõ @ để nhắc tới`);
  } catch (e) { $('#dlg-bib .message').textContent = e.message; }
};
