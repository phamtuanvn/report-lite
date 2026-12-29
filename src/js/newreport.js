// The New dialog: blank page and sample report, the user's own templates, then outlines with ready sections in groups that open one at a time
import { $, el, svgIcon, iconButton, toast, ask } from './dom.js';
import { unpackText } from './engine.js';
import { D, FIRST_ENTRY } from './doc.js';
import * as TL from './model.js';
import { listTemplates, hasTemplate, saveTemplate, deleteTemplate, fromTemplate } from './templates.js';

const readData = async id => JSON.parse(await unpackText(id));
export const sampleReport = async l => { const d = TL.parseFile(JSON.stringify(await readData('d-sample-' + l))); d.meta.date = TL.today(l); return d; };
function sketch(text, { layout, approvalBox, tableOfContents, coverPage } = {}) { // a sketch of the first page from what the outline turns on and the order of its sections, tables and figures
  const twoColumn = layout === 'two-column', width = twoColumn ? 16 : 34, line = (d, m, w = 1) => { r += `<path d="${d}" stroke="${m}" stroke-width="${w}" fill="none"/>`; }; let x = 6, y = 6, r = '';
  if (approvalBox) { line('M25 4h15v7h-15zM30 4v7M35 4v7M25 6h15', '#8d9aab', .7); y = 16; }
  if (coverPage) { line('M10 27h26M14 31h18', '#17202e', 2); line('M17 37h12M19 40h8', '#b9c3cf'); line('M6 50h34v7h-34zM6 53h34M13 50v7M34 50v7', '#8d9aab', .7); return svgIcon('sketch', r, '0 0 46 64'); }
  line(`M13 ${y}h20`, '#17202e', 2.2); line(`M17 ${y + 3.5}h12`, '#b9c3cf'); y += 9;
  if (tableOfContents) { for (let k = 0; k < 4; k++, y += 2.6) { line(`M${k % 3 ? 8 : 6} ${y}h${k % 2 ? 9 : 12}`, '#8d9aab', .9); r += `<path d="M21 ${y}h19" stroke="#b9c3cf" stroke-width=".8" stroke-dasharray=".8 1.4"/>`; } y += 3; }
  const top = y;
  for (const d of text.split('\n')) {
    if (y > 58) { if (!twoColumn || x > 6) break; x = 24; y = top; }
    if (/^=+ /.test(d)) { line(`M${twoColumn ? x + 4 : x} ${y}h${twoColumn ? 8 : 13}`, '#5a6778', 2); y += 4; }
    else if (/^#status/.test(d)) { r += `<path d="M${x} ${y - 1}h${width}v7h-${width}z" fill="#d9f0e0"/><path d="M${x} ${y - 1}h9v7h-9z" fill="#1a7f37"/>`; y += 10; }
    else if (/^#tbl/.test(d)) { const w = width - (twoColumn ? 0 : 6), a = x + (twoColumn ? 0 : 3); line(`M${a} ${y}h${w}v7h-${w}zM${a} ${y + 3.5}h${w}M${a + w / 3} ${y}v7M${a + w * 2 / 3} ${y}v7`, '#8d9aab', .8); y += 11; }
    else if (/^#fig/.test(d)) { r += `<path d="M${x + width * .17} ${y}h${width * .66}v8h-${width * .66}z" fill="#dbe6fd"/>`; y += 12; }
    else if (/^#note/.test(d)) { r += `<path d="M${x} ${y - 1}h${width}v5h-${width}z" fill="#dbe6fd"/><path d="M${x + .5} ${y - 1}v5" stroke="#1d4ed8"/>`; y += 8; }
    else if (/^(\/\/|[-+] |\$|#abstract|#keywords|[^#`\]\s])/.test(d) && !d.includes('|')) { for (let k = twoColumn || layout === 'isscc' ? 3 : 1; k-- && y < 60;) { line(`M${x} ${y}h${width - 1}`, '#d3dae3'); y += twoColumn ? 2.5 : 4; } if (twoColumn) y += 1.5; }
  }
  return svgIcon('sketch', r, '0 0 46 64');
}
let redraw = null; // draws the list again while the New dialog is open
async function keepTemplate(d, name, note) { // asks before replacing a template with the same name. Returns true when it was stored
  try {
    if (await hasTemplate(name) && !await ask(`Đã có mẫu tên “${name}”. Thay bằng bản mới?`, 'Thay mẫu')) return false;
    await saveTemplate(d, name, note); await redraw?.(); return true;
  } catch (e) { toast('Không cất được mẫu trong trình duyệt này: ' + e.message); return false; }
}
export async function importTemplate(d) { const name = String(d.template.name || d.meta.title || 'report').trim(); if (await keepTemplate(d, name, String(d.template.note || ''))) toast(`Đã thêm mẫu “${name}” vào nút Mới`); }
function openSaveTemplate() { // the open report → a template
  const h = $('#dlg-template'), showError = s => { h.querySelector('.message').textContent = s; }; showError(''); $('#tpl-name').value = D.meta.title; $('#tpl-note').value = '';
  $('#f-template').onsubmit = async e => { e.preventDefault(); const name = $('#tpl-name').value.trim(); if (!name) return showError('Điền tên mẫu'); if (await keepTemplate(D, name, $('#tpl-note').value.trim())) { h.close(); toast(`Đã thêm mẫu “${name}” vào nút Mới`); } };
  h.showModal(); $('#tpl-name').select();
}
// confirmLeave(): asks before leaving the open report; load(d): opens a report; exportFile: the save dialog; openReport(f): opens a report file or a template file; openGroup, setGroup(g): the group left open last time
export async function openNewDialog({ confirmLeave, load, exportFile, openReport, openGroup, setGroup }) {
  const h = $('#dlg-new'), lang = $('#new-lang'), frames = await readData('d-outlines'), samples = { vi: await readData('d-sample-vi'), en: await readData('d-sample-en'), ja: await readData('d-sample-ja') }, ui = document.documentElement.lang;
  const choice = (name, note, text, make, k = {}) => el('button', { className: 'choice', onclick: async () => { h.close(); if (await confirmLeave()) await load(await make()); } }, sketch(text, k), el('div', {}, el('b', { textContent: name }), el('span', { textContent: note })));
  const blank = (l, k) => { const d = TL.newReport(); Object.assign(d.meta, { lang: l, date: TL.today(l) }); if (k) { d.text = k.text; d.meta.title = k.name; Object.assign(d.meta, { layout: k.layout || 'one-column', approvalBox: k.approvalBox, tableOfContents: k.tableOfContents, coverPage: k.coverPage, listsOfFigures: k.layout === 'thesis', history: k.history ? [['1.0', d.meta.date, FIRST_ENTRY[l], '']] : [] }); } return d; };
  const mine = m => el('div', { className: 'mine' }, m.message ? el('button', { className: 'choice', onclick: () => toast(m.message) }, sketch(''), el('div', {}, el('b', { textContent: m.name }), el('span', { textContent: m.message }))) : choice(m.name, m.note || 'Mẫu của tôi', m.d.text, () => fromTemplate(m.report, FIRST_ENTRY), m.d.meta),
    iconButton('download', 'Xuất mẫu ra file', () => exportFile(m.name.replace(/[\\/:*?"<>|\s]+/g, '_').slice(0, 80) + '.template.json', { description: 'Report Lite', accept: { 'application/json': ['.json'] } }, async () => new Blob([m.report], { type: 'application/json' }))),
    iconButton('delete', 'Xoá mẫu', async () => { if (!await ask(`Xoá mẫu “${m.name}”? Report đã tạo từ mẫu không bị ảnh hưởng.`, 'Xoá')) return; try { await deleteTemplate(m.name); } catch (e) { toast(e.message); } await redraw(); }, 'delete'));
  let own = []; redraw = async () => { try { own = await listTemplates(); } catch (e) { console.warn(e); own = []; } render(); };
  const section = (group, title) => { // one closed section per group; opening one closes the others
    const list = Object.values(frames).filter(k => (k.en.group || '') === group).map(k => { const code = k[lang.value] ? lang.value : 'en', o = k[code], own = k[ui] || k.ui?.[ui] || k.en; return { code, o, name: ui === code ? o.name : `${o.name} · ${own.name}`, short: own.name, note: own.note }; }); // an outline that only exists in English uses English for every choice
    const d = el('details', { className: 'group', name: 'new-group', open: openGroup === (group || 'work') }, el('summary', {}, title, el('small', { textContent: list.map(x => x.short).join(', ') })), el('div', { className: 'choices' }, ...list.map(x => choice(x.name, x.note, x.o.text, () => blank(x.code, x.o), x.o))));
    d.ontoggle = () => { const g = group || 'work'; if (d.open && openGroup !== g) { setGroup(openGroup = g); d.scrollIntoView({ block: 'nearest' }); } else if (!d.open && openGroup === g) setGroup(openGroup = ''); }; return d;
  };
  const render = () => { const l = lang.value; $('#new-start').replaceChildren(choice('Trang trắng', 'Chỉ có phần đầu trang', '', () => blank(l)), choice('Bài mẫu', 'Có sẵn hình, bảng, công thức, tài liệu tham khảo để xem cách viết', samples[l].text, () => sampleReport(l), { approvalBox: true, tableOfContents: true }));
    $('#new-own').replaceChildren(...own.map(mine)); $('#new-groups').replaceChildren(...[['', 'Kỹ thuật'], ['office', 'Họp, văn phòng'], ['school', 'Trường học'], ['paper', 'Bài báo']].map(x => section(...x))); };
  $('#tpl-save').onclick = openSaveTemplate; $('#tpl-import').onclick = () => el('input', { type: 'file', accept: '.json', onchange: e => { if (e.target.files[0]) openReport(e.target.files[0]); } }).click();
  lang.value = D.meta.lang; lang.onchange = render; await redraw(); h.showModal();
}
