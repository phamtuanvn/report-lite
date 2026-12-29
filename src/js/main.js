import { $, $$, el, toast, offer, ask } from './dom.js';
import { D, usesFigure, setReport, processed, hasKey, newKey, CAPTION } from './doc.js';
import { createEditor, mathAt } from './editor.js';
import { createPreview } from './preview.js';
import { matchAnchors, interpolate } from './sync.js';
import { readFonts, loadFonts, addFonts, removeFonts } from './fonts.js';
import { pickAt, stashFile, takeFile } from './lastdir.js';
import { createEquationDialog } from './equation.js';
import { zip } from './zip.js';
import { attachCombo } from './combo.js';
import { findLabels, escapeText, hasFigures, scanSource } from './scan.js';
import { parseCSV, tableAt, editTable, headerOption, hasTwoHeaderRows, mergeHeader, isPastedTable, afterBlock } from './table.js';
import { fromWord } from './wordpaste.js';
import * as TL from './model.js';
import { createEngine, unpackText } from './engine.js';
import { createDrafts } from './drafts.js';
import { figureURL, imageSize, processFigure, toPNG, shrinkPhoto, MAX_PHOTO_SIDE } from './figures.js';
import { openNewDialog, sampleReport, importTemplate } from './newreport.js';
import { attachRefDialogs, openRefDialog, openBibDialog, nameFromLink } from './references.js';
import { createPanels } from './panels.js';
import { createAiTab } from './aitab.js';
import { createCompare } from './compare.js';
import { createReview } from './reviewtab.js';
import { keepFigure } from './review.js';
import { mergeReports, mergeRoughly } from './diff.js';
import { clarifyErrors, missingInText, tableCells, cellTrial, brokenCell, checkReport, countWords, pasteKind } from './explain.js'; import { parseReply } from './ai.js';
import { readableCopy, writeCopy, findFolder, pickFolder, folderName } from './sidecar.js';

let savedFile = null, dirty = false;

// ---------- laying out the pages ----------
const setStatus = s => { $('#status').textContent = s; };
const E = createEngine({ setStatus, figures: processed, isTyping: () => S.composing(), buildOnce, loadFonts });
let firstBuild = true, needsDraw = false, broken = false, awaitingChoice = false; // needsDraw: the pages are older than the report; awaitingChoice: the report has an error but a suggestion is still being picked, so it is not reported yet
const autoBuild = () => { if (prefs.manual) { needsDraw = true; $('#b-build').classList.add('waiting'); } else E.schedule(); }; // prefs.manual: build only when the button is pressed
let typed = []; // text typed since the build started, so that error positions point to the right place
async function buildOnce(send) {
  const hidden = prefs.mode === 'editor' && !firstBuild, report = D, text = D.text, g = TL.generate(D, { preview: !hidden }), choosing = S.suggesting(); typed = [];
  const k = await send({ task: 'build', have: hidden ? null : X.have() }, g); if (k.failed) return k; X.receiveGlyphs(k.view?.glyphs); if (report !== D) return null; // another report was opened during the build
  awaitingChoice = (!k.ok || k.view?.pages.some(t => t.svg?.includes('rl-missing:'))) && (S.suggesting() || choosing && typed.length > 0 && !prefs.manual); if (awaitingChoice) { broken = true; if (!errorList.length) setStatus(''); window.__rl.builds++; return k; } // keep the last correct pages; closing the list or typing on starts a new build
  let errors = k.diagnostics.filter(x => x.severity === 'error').map(x => TL.translateError(x, g)); const stray = !k.ok && TL.strayDollar(text); if (stray) errors = [...errors.filter(x => x.from != null && x.from < stray.from), stray]; // errors after a stray $ are only its consequences
  if (!k.ok && errors.some(x => x.from == null && !/refs|enja|citegeist/.test(x.where))) { const o = await findBrokenCells(g).catch(() => []); if (report !== D) return null; if (o.length) errors = [...errors.filter(x => x.from != null), ...o]; } errors = clarifyErrors(errors, text);
  for (const x of errors) if (x.from != null) { x.text = text.slice(x.from, x.to); typed.forEach(c => shiftRange(x, c)); } showErrors(errors);
  broken = !k.ok; $('#preview').classList.toggle('stale', broken); $('#b-build').classList.remove('waiting'); needsDraw = !k.view;
  if (k.ok && !k.view) setStatus('');
  else if (k.ok) {
    const v = X.draw(k.view), targets = $$('#preview a').map(a => a.getAttribute('href') || a.getAttribute('xlink:href')), missing = missingInText(targets, text, g.keys), warnings = [...missing, ...TL.wideEquations(targets.find(h => h?.startsWith('rl-wide:')), text, report.meta.layout === 'thesis'), ...TL.wideTables(targets, text, report.meta.layout === 'thesis'), ...TL.missingFonts(report.meta).map(f => ({ from: null, to: null, message: `Máy này chưa có font “${f}” nên trang đang dùng font mặc định. Thêm font trong tab Thông tin`, original: `font not found: ${f}`, severity: 'warning', fix: null, where: '' }))]; broken = !!missing.length; if (warnings.length) { for (const x of warnings) if (x.from != null) { x.text = text.slice(x.from, x.to); typed.forEach(c => shiftRange(x, c)); } showErrors([...errors, ...warnings]); } if (v.first != null && !firstBuild) X.goToPage(v.first); firstBuild = false;
    setStatus(g.charCount != null ? `Khoảng ${g.charCount.toLocaleString('en')} / ${g.maxChars.toLocaleString('en')} ký tự` : missing.length ? `${missing.length} lỗi` : ''); $('#word-count').textContent = g.charCount != null ? '' : `${countWords(text).toLocaleString('en')} từ`; $('#page-number').title = `dựng ${Math.round(k.ms)} ms`;
  } else setStatus(`${errors.length} lỗi`);
  window.__rl.builds = (window.__rl.builds || 0) + 1; return k;
}
// Errors in table cells: Typst does not say which cell, so the cells are built on their own to find it. Runs only when the report is already broken
async function findBrokenCells(g) {
  const body = g.main.slice(g.headLength, g.headLength + g.bodyLength), cells = tableCells(body).filter(o => /[#$[\]\\`*_]/.test(o.text)), found = [];
  for (let round = 0; cells.length && round < 5; round++) { const k = await E.call({ task: 'trial', path: '/trial.typ', main: cellTrial(cells) }), l = k.diagnostics?.find(x => x.severity === 'error'), o = l && brokenCell(l, cells); if (!o) break; cells.splice(cells.indexOf(o), 1); const x = TL.translateError({ ...l, path: '' }, g); found.push({ ...x, from: g.toSource(o.from), to: g.toSource(o.to), message: `Bảng ${o.table}, hàng ${o.row}, cột ${o.column}: ${x.message}`, fix: null, where: '' }); }
  return found;
}
const shiftRange = (x, c) => { x.from = c.mapPos(x.from, 1); x.to = Math.max(x.from, c.mapPos(x.to, -1)); };
let errorList = [];
function showErrors(list) {
  S.showErrors(list); errorList = list; $('#ai-errors').hidden = !list.some(x => x.from != null); const o = $('#errors'), source = S.get(); o.hidden = !list.length;
  const where = x => x.from != null ? `Dòng ${source.slice(0, x.from).split('\n').length}: ` : /refs|enja|citegeist/.test(x.where) ? 'Danh sách tham khảo: ' : 'Cả bài: ';
  o.replaceChildren(...list.slice(0, 20).map(x => el('div', {}, el('a', { title: x.original, textContent: where(x) + x.message, onclick: () => x.from != null && S.goTo(x.from, x.to) }), x.fix && x.from != null ? el('button', { textContent: x.fix.label, onclick: () => S.get().slice(x.from, x.to) === x.text ? S.replace(x.from, x.to, x.fix.insert) : toast('Chỗ này đã đổi. Chờ dựng lại rồi sửa') }) : null)));
}
async function renderTrial(s) {
  try { await E.ready(); } catch (e) { return { message: e.message }; }
  const k = await E.call({ task: 'trial', path: '/trial.typ', main: `#import "/links.typ": boxed\n#set page(width: auto, height: auto, margin: 6pt)\n#set text(16pt, font: ("Tinos", "BIZ UDMincho"))\n#show math.equation: set text(font: ("TeX Gyre Termes Math", "BIZ UDMincho"))\n${s}` });
  if (k.svg) return { svg: k.svg.replace(/<script[\s\S]*?<\/script>/g, '').replace(/ on[a-z]+="[^"]*"/g, '') };
  return { message: k.diagnostics?.length ? TL.translateError(k.diagnostics[0], TL.generate({ ...D, text: '' })).message : 'Công thức chưa đúng' };
}

// ---------- open, save, export ----------
let draftFailed = false;
const N = createDrafts({ getState: () => ({ D, dirty: dirty }), version: $('#d-version').textContent, onSaved(e) { if (e && !draftFailed) toast('Không giữ được bản nháp trong trình duyệt này. Ctrl+S để lưu ra file'); draftFailed = !!e; showSaveState(); } });
const markDirty = () => { dirty = true; document.body.classList.add('dirty'); showSaveState(); };
const markSaved = () => { dirty = false; document.body.classList.remove('dirty'); showSaveState(); };
const showSaveState = () => { const t = $('#save-state'); t.textContent = dirty ? 'Chưa lưu' : savedFile ? 'Đã lưu' : ''; t.title = !dirty ? '' : draftFailed ? 'Không giữ được bản nháp trong trình duyệt này. Ctrl+S để lưu ra file' : 'Bản nháp vẫn tự giữ trong trình duyệt này. Ctrl+S để lưu ra file'; };
const onChanged = () => { markDirty(); autoBuild(); N.schedule(); }, onMinorChange = () => { markDirty(); N.schedule(); }; // onMinorChange: something changed that is not printed
const updateTitle = () => { $('#file-name').textContent = $('#file-name').title = savedFile?.name || D.meta.title || 'Report mới'; document.title = (D.meta.title || 'Report') + ' · Report Lite'; };
let loadCount = 0;
async function load(d, { file = null, dirty = false } = {}) { // prepare every figure first, then switch reports in one step: the text of one report never meets the figures of another
  const turn = ++loadCount, ready = []; for (const n in d.images) ready.push([n, await processFigure(n, d.images[n])]); if (turn !== loadCount) return;
  const o = document.activeElement; if (o?.closest('#panel')) o.blur(); // tables are not redrawn while the cursor is in a cell
  SO.stop(); setReport(d); savedFile = file; AI.forget(); processed.clear(); for (const [n, x] of ready) processed.set(n, x);
  S.load(D.text); D.text = S.get(); showErrors([]); firstBuild = true; RV.load(); if (D.review && B.tab() !== 'review') B.openTab('review'); B.render(); updateTitle(); dirty ? markDirty() : markSaved(); N.save(); E.schedule(0);
}
const confirmLeave = async () => !dirty || (async () => { const k = await ask('Report đang mở có thay đổi chưa lưu.', 'Lưu', { safe: true, other: 'Không lưu' }); return k === 'other' || k && !!await save(); })();
const REPORT_TYPE = [{ description: 'Report Lite', accept: { 'application/json': ['.json'] } }];
const download = (b, name) => { const a = el('a', { href: URL.createObjectURL(b), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 30000); };
let copyQueue = Promise.resolve(), copyDeclined = null; // copyDeclined: the report file for which the user said no, so it is not asked again at every save
async function saveCopy(D, file) { // the report file is already saved; a failure here does not affect it
  if (copyDeclined === file) return; const folder = folderName(file.name);
  try {
    const files = readableCopy(D, file.name); let dir = await findFolder(file), question = `Chọn thư mục đang chứa ${file.name} để tool ghi thêm ${folder} vào cạnh nó.`;
    while (!dir) { // asked with a button, because the browser opens the folder picker only right after a click
      if (!await ask(question, 'Chọn thư mục', { safe: true })) { copyDeclined = file; return toast('Đã lưu report, không kèm chữ và hình'); }
      try { dir = await pickFolder(file); question = `Thư mục vừa chọn không chứa ${file.name}. Chọn lại?`; } catch (e) { if (e.name !== 'AbortError') throw e; }
    }
    await writeCopy(dir, file.name, files); toast(`Đã lưu, kèm ${folder}`);
  } catch (e) { console.warn(e); toast('Đã lưu report, nhưng chưa ghi được chữ và hình: ' + e.message); }
}
async function save(asNew = false) {
  const s = TL.serialize(D);
  try {
    if (window.showSaveFilePicker) {
      if (!savedFile || asNew) savedFile = await pickAt('showSaveFilePicker', 'report', { suggestedName: TL.fileName(D) + '.report.json', types: REPORT_TYPE });
      const w = await savedFile.createWritable(); await w.write(s); await w.close();
    } else download(new Blob([s], { type: 'application/json' }), TL.fileName(D) + '.report.json');
    if (TL.serialize(D) === s) markSaved(); updateTitle(); N.save(); toast(D.review ? 'Đã lưu. File còn bản gốc và góp ý của đợt review' : 'Đã lưu'); SO.render();
    if (prefs.copy && window.showDirectoryPicker) { const d = TL.parseFile(s), t = savedFile; await (copyQueue = copyQueue.then(() => saveCopy(d, t))); } // d: exactly the version just saved
    return true;
  } catch (e) { if (e.name !== 'AbortError') toast('Chưa lưu được: ' + e.message); }
}
async function openReport(f, h = null) {
  try {
    const d = TL.parseFile(await f.text()); if (d.template) return await importTemplate(d);
    const wasDirty = dirty; if (!await confirmLeave()) return; if (!wasDirty || dirty) return await load(d, { file: h });
    let s; try { s = await (h ? await h.getFile() : f).text(); } catch { return; } // just saved, possibly into this very file: read it again. If that fails, the file has just been written, so it is the open report
    await load(TL.parseFile(s), { file: h });
  } catch (e) { toast(e.message); }
}
async function chooseFile() { // a report file to read, not to open in the editor
  try { if (window.showOpenFilePicker) { const [h] = await pickAt('showOpenFilePicker', 'report', { types: REPORT_TYPE }); return await h.getFile(); } return await new Promise(r => { const o = el('input', { type: 'file', accept: '.json', onchange: () => r(o.files[0] || null), oncancel: () => r(null) }); o.click(); }); }
  catch (e) { if (e.name !== 'AbortError') toast(e.message); return null; }
}
async function pickReport() {
  try { if (window.showOpenFilePicker) { const [h] = await pickAt('showOpenFilePicker', 'report', { types: REPORT_TYPE }); await openReport(await h.getFile(), h); } else $('#file-open').click(); }
  catch (e) { if (e.name !== 'AbortError') toast(e.message); }
}
const PDF = { description: 'PDF', accept: { 'application/pdf': ['.pdf'] } }, write = async (h, b) => { const w = await h.createWritable(); await w.write(b); await w.close(); };
async function exportFile(name, type, make) { // asks where to save first (the browser requires it right at the click), then builds. make returns a Blob, or null when the report has errors
  if (!window.showSaveFilePicker) { const b = await make(); if (b) download(b, name); return !!b; }
  let h; try { h = await pickAt('showSaveFilePicker', 'xuat', { suggestedName: name, types: [type] }, savedFile); } catch (e) { if (e.name !== 'AbortError') toast('Chưa lưu được: ' + e.message); return false; }
  try { const b = await make(); if (b) { await write(h, b); toast(`Đã lưu ${h.name}`); return true; } if (!(await h.getFile()).size) await h.remove?.(); } catch (e) { toast('Chưa lưu được: ' + e.message); } return false;
}
async function buildPDF(o) {
  const k = await E.pdf(() => TL.generate(D, o)); if (k.pdf) return new Blob([k.pdf], { type: 'application/pdf' });
  console.warn(k.diagnostics); toast('Còn lỗi trong bài nên chưa xuất được PDF'); E.schedule(0); return null;
}
async function exportChanges(old) { // a PDF that marks what was added and removed since old. When marking word by word cannot be laid out, only a bar beside the changed passages is drawn
  if (broken) return toast('Còn lỗi trong bài nên chưa xuất được PDF');
  return exportFile(TL.fileName(D) + '_danh-dau' + '.pdf', PDF, async () => {
    for (const merge of [mergeReports, mergeRoughly]) { const text = merge(old, D), k = await E.pdf(() => TL.generate({ ...D, text }, {})); if (k.pdf) { if (merge === mergeRoughly) setTimeout(() => toast('Bài này không đánh dấu được từng chữ, nên PDF chỉ kẻ vạch cạnh đoạn đã đổi'), 1500); return new Blob([k.pdf], { type: 'application/pdf' }); } console.warn(k.diagnostics); }
    toast('Không dựng được PDF đánh dấu'); return null;
  });
}
async function exportISSCC() { // file names carry no title or document number, because the review is anonymous
  const files = [['text', 'manuscript.pdf'], ...(hasFigures(D.text) ? [['figures', 'figures.pdf']] : [])]; let dir = null;
  if (window.showDirectoryPicker) try {
    dir = await pickAt('showDirectoryPicker', 'xuat', { mode: 'readwrite' }, savedFile); const existing = []; for (const [, t] of files) if (await dir.getFileHandle(t).catch(() => null)) existing.push(t);
    if (existing.length && !await ask(`Thư mục này đã có ${existing.join(', ')}. Ghi đè?`, 'Ghi đè')) return;
  } catch (e) { if (e.name !== 'AbortError') toast('Chưa lưu được: ' + e.message); return; }
  try { for (const [part, t] of files) { const b = await buildPDF({ part }); if (!b) return; if (dir) await write(await dir.getFileHandle(t, { create: true }), b); else download(b, t); } toast(`Đã lưu ${files.map(x => x[1]).join(', ')}`); } catch (e) { toast('Chưa lưu được: ' + e.message); }
}
async function exportAs(x) {
  $('#dlg-export').close(); if (x === 'changes') return SO.exportPDF(); if (broken && x !== 'typ') return toast('Còn lỗi trong bài nên chưa xuất được PDF'); if (x === 'isscc') return exportISSCC(); const name = TL.fileName(D);
  if (x === 'typ') return exportFile(name + '.zip', { description: 'ZIP', accept: { 'application/zip': ['.zip'] } }, async () => {
    const g = TL.generate(D), t = { 'main.typ': g.main, 'refs.bib': g.files['/refs.bib'], 'README.txt': 'Dung lai: typst compile --root . main.typ\nCan font: BIZ UDMincho, BIZ UDGothic, Tinos, Arimo, TeX Gyre Heros Cn, TeX Gyre Termes Math, DejaVu Sans Mono, Cousine, IBM Plex Serif, IBM Plex Sans, Be Vietnam Pro' + [D.meta.bodyFont, D.meta.headingFont].map(TL.fontFamily).filter((x, i, a) => x && a.indexOf(x) === i).map(x => ', ' + x).join('') + '.\n' };
    t['THIRD-PARTY-LICENSES.txt'] = await unpackText('d-licenses'); await E.ready(); const templates = E.templateFiles(); for (const k in templates) t[k.slice(1)] = templates[k];
    for (const [n, h] of processed) t['images/' + n] = h.data;
    return zip(t);
  });
  return exportFile(name + (x === 'external' ? '_gui-ngoai' : '') + '.pdf', PDF, () => buildPDF({ external: x === 'external' }));
}

// ---------- figures ----------
async function addFigures(files, at = null) {
  const savedReport = files.find(f => /\.json$/i.test(f.name)); if (savedReport) return openReport(savedReport);
  let position = at == null ? null : afterBlock(S.get(), at), changed = false; const report = D, heavy = [];
  for (let f of files) {
    if (/\.(webp|gif|bmp|avif)$/i.test(f.name)) { try { f = await toPNG(f); } catch { toast(`${f.name}: File hình không đọc được`); continue; } if (report !== D) return; }
    if (/\.bib$/i.test(f.name)) { openBibDialog(null, await f.text()); continue; } if (/\.(csv|tsv)$/i.test(f.name)) { openTableDialog(parseCSV(await f.text())); continue; }
    const m = /\.(svg|png|jpe?g)$/i.exec(f.name); if (!m) { toast(/\.xlsx?$/i.test(f.name) ? `${f.name}: mở bằng Excel, chọn các ô, chép rồi dán vào đây` : /\.docx?$/i.test(f.name) ? `${f.name}: mở bằng Word, chọn chữ, chép rồi dán vào đây` : /\.pdf$/i.test(f.name) ? `${f.name}: chưa nhận PDF. Xuất hình ra SVG hoặc PNG rồi kéo vào` : `${f.name}: chỉ nhận hình, bảng CSV, file BibTeX và file report`, 7000); continue; }
    const type = m[1].toLowerCase().replace(/^jpg$/, 'jpeg'), n = f.name.replace(/["\\/#<>\n]/g, '_'), existing = D.images[n];
    const data = type === 'svg' ? await f.text() : await new Promise(r => { const d = new FileReader(); d.onload = () => r(d.result.slice(d.result.indexOf(',') + 1)); d.readAsDataURL(f); });
    try { const [w, h] = await imageSize(figureURL({ type, data })); if (type === 'jpeg' && data.length > 2e6 && Math.max(w, h) > MAX_PHOTO_SIDE) heavy.push(n); } catch (e) { toast(`${n}: ${e.message}`); continue; }
    const x = await processFigure(n, { type, data }); if (report !== D) return; keepFigure(D, n); D.images[n] = { type, data }; processed.set(n, x); changed = true; const c = x.warnings;
    if (c.length) toast(`${n}: ${c[0]}`); else if (existing) toast(`Đã cập nhật hình ${n}`);
    if (!existing && !usesFigure(n)) { const L = S.get().length; insertFigure(n, position); if (position != null) position += S.get().length - L; }
  }
  if (changed) { B.render(); onChanged(); }
  if (heavy.length) offer(`Ảnh vừa thêm nặng ${(heavy.reduce((s, n) => s + D.images[n].data.length * .75, 0) / 1e6).toFixed(1)} MB, làm file report và PDF nặng theo.`, 'Thu nhỏ ảnh', async () => {
    let reduced = 0; for (const n of heavy) { const h = D.images[n], m = report === D && h && await shrinkPhoto(h).catch(() => null); if (!m) continue; const x = await processFigure(n, m); if (report !== D || D.images[n] !== h) return; keepFigure(D, n); D.images[n] = m; processed.set(n, x); reduced += (h.data.length - m.data.length) * .75; }
    if (reduced) { B.render(); onChanged(); toast(`Đã giảm ${(reduced / 1e6).toFixed(1)} MB. File ảnh gốc trên máy vẫn còn nguyên`); }
  });
}
// n: one figure name, or a list of names to place side by side
const insertFigure = (n, at = null) => { const c = CAPTION[D.meta.lang], names = [].concat(n), a = names.length > 1 ? `#figs(${names.map(x => `("${x}", [${x.replace(/\.[^.]*$/, '').replace(/[\\*_$#@<>`[\]~]/g, '\\$&')}])`).join(', ')}, [` : `#fig("${names[0]}", [`; S.insertBlock(`${a}${c}]${prefs.float ? ', float: true' : ''}) <${newKey('fig', names[0])}>`, at, [a.length, a.length + c.length]); };
function replaceFigure(n) { // pick another file to replace figure n; the new file may have any name
  const extension = x => /\.([^.]*)$/.exec(x)?.[1].toLowerCase().replace('jpeg', 'jpg');
  el('input', { type: 'file', accept: '.' + extension(n), onchange: e => { const f = e.target.files[0]; if (!f) return; if (extension(f.name) !== extension(n)) return toast(`Hình thay phải cùng loại .${extension(n)}`); addFigures([new File([f], n, { type: f.type })]); } }).click();
}
// ---------- data tables ----------
const BR = /[ \t]*<br\s*\/?>[ \t]*/i; // a line break inside a cell
// Excel cells with Alt+Enter are copied as "line one⏎line two" in quotes
const multilineCells = s => s.includes('\t') ? s.replace(/(?<=^|[\t\n])"((?:[^"]|"")*)"(?=[\t\n]|$)/g, (m, x) => x.includes('\n') ? x.replace(/""/g, '"').trim().replace(/\s*\n\s*/g, '<br>') : m) : s;
const tableLines = () => multilineCells($('#tb-data').value).split('\n').map(x => x.replace(/\s+$/, '')).filter(x => x.trim());
let editedTable = null, headerChosen = false; // editedTable: the table being edited; headerChosen: the user picked the number of header rows
// The rows split into cells. A row with a Tab was just pasted from Excel, the rest is split at | like tbl in template.typ
function splitCells() {
  const h = tableLines(), tab = h.some(x => x.includes('\t')), md = !tab && h.length && /^\|.*\|$/.test(h[0]) && h.every(x => x.startsWith('|'));
  return h.map(x => x.includes('\t') || tab && !editedTable ? x.split('\t') : (md ? x.replace(/^\||\|$/g, '') : x).split(/(?<!\\)\|/));
}
const headerRows = () => !$('#tb-header').checked ? 0 : $('#tb-two-rows').checked ? 2 : 1;
function previewTable() {
  const h = splitCells(); $('#tb-two-rows').disabled = !$('#tb-header').checked; if (!headerChosen) $('#tb-two-rows').checked = hasTwoHeaderRows(h) || editedTable?.headerRows === 2;
  const headerCount = headerRows(), textOf = c => c.trim().split(BR).join('\n').replace(/\\(?=[\\*_$#@<>`[\]~|])/g, editedTable ? '' : '$&'), o = (x, isHead) => el('tr', { className: isHead ? 'head' : '' }, ...x);
  const merged = headerCount === 2 && h.length > 1 ? mergeHeader(h[0], h[1]) : [], rows = h.slice(0, 30).map((x, i) => o(merged[i] ? merged[i].map(c => el('td', { textContent: textOf(c.text), colSpan: c.colSpan, rowSpan: c.rowSpan, className: c.colSpan > 1 ? 'merged' : '' })) : x.map(c => el('td', { textContent: textOf(c) })), i < headerCount));
  $('#tb-preview').replaceChildren(h.length ? el('table', {}, ...rows) : el('p', { textContent: 'Bảng sẽ hiện ở đây' })); $('#tb-done').disabled = !h.length;
}
$('#tb-data').oninput = $('#tb-header').onchange = previewTable; $('#tb-two-rows').onchange = () => { headerChosen = true; previewTable(); };
function openTableDialog(data = '', old = null) { // old: an existing table, from tableAt
  editedTable = old; headerChosen = false; $('#tb-caption').value = old?.name ?? ''; $('#tb-data').value = old?.data ?? data; $('#tb-header').checked = old?.headerRows !== 0; $('#tb-landscape').checked = !!old?.landscape; $('#tb-color').checked = !!old?.marked; $('#o-landscape').hidden = D.meta.layout === 'isscc';
  $('#tb-done').textContent = old ? 'Thay bảng' : 'Chèn'; previewTable(); $('#dlg-table').showModal(); (data ? $('#tb-caption') : $('#tb-data')).focus();
}
$('#tb-done').onclick = () => {
  const h = tableLines(), k = editedTable, headerCount = headerRows(), landscape = $('#tb-landscape').checked, marked = $('#tb-color').checked, caption = $('#tb-caption').value.trim() || CAPTION[D.meta.lang]; $('#dlg-table').close(); if (!h.length) return;
  const escaped = c => c.trim().split(BR).map(x => escapeText(x).replace(/\|/g, '\\|')).join(' \\ '), tab = h.some(x => x.includes('\t')), data = h.map(x => x.includes('\t') || tab && !k ? x.split('\t').map(escaped).join(' | ') : x).join('\n');
  if (k) {
    const s = S.get(), updated = editTable(s, k, { name: caption === k.name.trim() || $('#tb-caption').value === k.name.replace(/\n/g, '') ? k.name : caption, data: $('#tb-data').value === k.data ? k.data : data, headerRows: headerCount, landscape, marked }), [a, z] = k.outer; if (updated !== s) S.replace(a, z, updated.slice(a, updated.length - (s.length - z))); return;
  }
  const b = `#tbl([${caption}], ${headerCount === 1 ? '' : headerOption(headerCount) + ', '}${marked ? 'mark: true, ' : ''}\`\`\`\n${data}\n\`\`\`) <${newKey('tbl', caption === CAPTION[D.meta.lang] ? '' : caption.slice(0, 32).replace(/\.$/, ''))}>`; S.insertBlock(landscape ? `#landscape[\n${b}\n]` : b);
};

// ---------- editor, preview, equations ----------
const COMMANDS = [
  ['fig', 'hình', '#fig("${tên file}", [${chú thích}])${}'], ['figs', 'nhiều hình cạnh nhau', '#figs(("${tên file}", [${chú thích}]), ("${tên file}", [${chú thích}]), [${chú thích}])${}'], ['tbl', 'bảng', '#tbl([${chú thích}], ```\n${Thông số | TT | SS}\n${Giá trị | 1 | 2}\n```)${}'], ['landscape', 'trang ngang', '#landscape[\n${}\n]'], ['note', 'khung nhấn ý', '#note[${}]'], ['warning', 'khung cảnh báo', '#warning[${}]'], ['code', 'mã nguồn có tên và số', '#code([${chú thích}], ```\n${}\n```)'], ['status', 'kết luận nổi bật, tự đổi màu', '#status("${GO}")[${}]'], ['abstract', 'tóm tắt đầu bài', '#abstract[${}]'], ['keywords', 'từ khoá', '#keywords[${}]'],
  ['link', 'liên kết', '#link("${https://}")[${tên}]'], ['pagebreak', 'sang trang', '#pagebreak()'], ['footnote', 'chú thích chân trang', '#footnote[${}]'], ['img', 'hình nhỏ trong dòng hoặc trong ô bảng', '#img("${file}")'], ['references', 'in danh sách tham khảo ở đây', '#references'], ['appendix', 'từ đây là phụ lục A, B…', '#appendix\n\n= ${}'], ['unnumbered', 'mục không đánh số', '#unnumbered[${}]'], ['nonum', 'công thức không đánh số', '#nonum[$ ${} $]'],
];
const X = createPreview($('#preview'), {
  fill: () => prefs.mode === 'page',
  ignore: s => [D.meta.watermark, D.meta.repeatedText].some(x => x && (x.includes(s) || /\{/.test(x) && s.length > 3 && !D.text.includes(s.slice(0, 12)))), openLink: u => window.open(u, '_blank', 'noopener'), onZoom: p => { $('#z-percent').textContent = p + '%'; }, onPage: (i, n) => { $('#page-number').textContent = n ? `Trang ${i} / ${n}` : ''; },
  onJump(s, ratio) { // a double click on a page → find the most likely place in the text
    const t = S.get(), distance = i => Math.abs(i / Math.max(1, t.length) - ratio);
    for (const n of [14, 9, 6, 4, 3, 2]) if (n <= s.length || n === 2) for (const c of new Set([s.slice(0, n), s.slice(-n)])) {
      const found = []; for (let i = t.indexOf(c); i >= 0; i = t.indexOf(c, i + 1)) found.push(i);
      if (found.length) { const i = found.sort((a, b) => distance(a) - distance(b))[0]; return S.goTo(i, i + c.length); }
    }
  },
});
let cursorTimer;
const S = createEditor($('#editor'), {
  onChange(fromLoad, c, undoing) { D.text = S.get(); typed.push(c); RV.textChanged(c, undoing); for (const x of errorList) if (x.from != null) shiftRange(x, c); if (!fromLoad) onChanged(); B.afterTyping(); },
  onDrop: addFigures, commands: COMMANDS, onDiffChange: () => SO.render(), onSuggestClose() { if (awaitingChoice) E.schedule(); }, onCommentClick: p => RV.clicked(p), getFigures: () => Object.keys(D.images),
  getKeys: () => [...findLabels(D.text), ...D.refs.map(r => ({ key: r.key, kind: 'tài liệu', name: TL.refTitle(r) }))],
  onPaste(e) {
    const s = e.clipboardData.getData('text/plain'), f = [...e.clipboardData.files].filter(x => x.type.startsWith('image/')), before = S.get().slice(0, S.cursor());
    const o = scanSource(S.get()).find(d => S.cursor() > d.from && S.cursor() < d.to); // inside an equation, code or table data: paste as plain text
    if (!o || o.kind === 'text') {
      const w = fromWord(e.clipboardData.getData('text/html'), { tableName: CAPTION[D.meta.lang], newKey: i => newKey('tbl', String(i)) });
      if (w?.table) { e.preventDefault(); openTableDialog(w.table); return true; }
      if (w) { e.preventDefault(); S.insert(w.text); if (w.skippedFigures) toast(`Có ${w.skippedFigures} hình hoặc công thức không dán theo được. Hình thì kéo file vào, công thức thì gõ lại`, 12000); return true; }
      if (isPastedTable(multilineCells(s.replace(/\r/g, '')))) { e.preventDefault(); openTableDialog(s.replace(/\n+$/, '')); return true; }
    }
    if (/^https?:\/\/\S+$/.test(s.trim()) && !/["(]$/.test(before)) {
      e.preventDefault(); const u = s.trim(), name = nameFromLink(u) || (D.meta.lang === 'ja' ? 'リンク' : 'link');
      S.insert(`#link("${u.replace(/"/g, '%22')}")[${escapeText(name)}]`); return true;
    }
    if (!s && f.length) { e.preventDefault(); let i = 1; while (D.images[`dan-${i}.png`]) i++; addFigures([new File([f[0]], `dan-${i}.png`, { type: 'image/png' })]); return true; }
    const kind = !o || o.kind === 'text' ? pasteKind(s.replace(/\r\n?/g, '\n')) : ''; if (kind) {
      e.preventDefault(); const x = s.replace(/\r\n?/g, '\n'), a = S.v.state.selection.main.from; S.insert(x); const convert = make => () => { const t = S.get(), i = t.slice(a, a + x.length) === x ? a : t.indexOf(x); if (i < 0) return toast('Chỗ này đã đổi. Ctrl+Z rồi dán lại'); S.replace(i, i + x.length, make()); };
      if (kind === 'code') offer('Đoạn vừa dán giống mã nguồn.', 'Đặt vào khối mã', convert(() => '```\n' + x.replace(/^\n+|\s+$/g, '') + '\n```')); else offer('Đoạn vừa dán giống Markdown hoặc LaTeX.', 'Đổi sang cú pháp của tool', convert(() => parseReply(x, CAPTION[D.meta.lang]))); return true;
    }
    return false;
  },
  onCursor(p) {
    clearTimeout(cursorTimer); cursorTimer = setTimeout(() => {
      B.cursorMoved();
      const t = S.get(), a = t.lastIndexOf('\n', p - 1) + 1; let z = t.indexOf('\n', p); if (z < 0) z = t.length;
      const m = t.slice(a, z).match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]{4,}|[\p{L}]{5,}/gu); if (m) X.reveal(m.sort((x, y) => y.length - x.length)[0].slice(0, 10), p / Math.max(1, t.length));
    }, 260);
  },
});
// What is shown: editor | both | page. This choice, the open panel and the split are remembered for next time
const VIEW_KEY = 'report-lite-view', OLD_PREFS = { che: 'mode', bang: 'panelWidth', chia: 'split', tay: 'manual', kem: 'copy', troi: 'float' }, OLD_VALUES = { soan: 'editor', hai: 'both', xem: 'page', tin: 'info', hinh: 'figures', tk: 'refs', muc: 'outline', so: 'review', giup: 'help' }; // up to v0.1.9 these settings were stored under Vietnamese names
const oldPrefs = () => Object.fromEntries(Object.entries(JSON.parse(localStorage['report-lite-xem'] || '{}')).map(([k, x]) => [OLD_PREFS[k] ?? k, OLD_VALUES[x] ?? x]));
let prefs = {}; try { prefs = localStorage[VIEW_KEY] ? JSON.parse(localStorage[VIEW_KEY]) : oldPrefs(); } catch { /* blocked: carry on without it */ }
function remember(x) { Object.assign(prefs, x); try { localStorage[VIEW_KEY] = JSON.stringify(prefs); } catch { /* blocked: carry on without it */ } }
const setMode = c => { remember({ mode: c }); if (c !== 'editor' && needsDraw && !prefs.manual) E.schedule(0); for (const k of ['editor', 'both', 'page']) $('main').classList.toggle(k, k === c); $$('#view-mode button').forEach(b => { b.classList.toggle('active', b.dataset.c === c); b.setAttribute('aria-pressed', b.dataset.c === c); }); };
const setSplit = t => { $('#left').style.flex = `${t} 1 0`; $('#right').style.flex = `${1 - t} 1 0`; remember({ split: t }); };
for (const k of ['insert', 'insertBlock', 'replace', 'goTo', 'suggest', 'wrap']) { const g = S[k]; S[k] = (...a) => { if (prefs.mode === 'page') setMode('both'); return g.apply(S, a); }; } // typing needs the editor to be visible
const setPanelWidth = r => { r != null ? $('main').style.setProperty('--panel', r + 'px') : $('main').style.removeProperty('--panel'); remember({ panelWidth: r }); };
setMode(prefs.mode || 'both'); if (prefs.panelWidth) setPanelWidth(prefs.panelWidth); if (prefs.split) setSplit(prefs.split);
// Scrolling one side moves the other. Only the side the user is touching moves the other one, so they never push each other
const PANES = [S.v.scrollDOM, X.frame]; let leader = null, scrollFrame = 0, anchorCache = {};
const anchors = () => { const c = X.allText(); if (anchorCache.text !== D.text || anchorCache.drawn !== X.drawCount()) anchorCache = { text: D.text, drawn: X.drawCount(), list: matchAnchors(D.text, c) }; return anchorCache.list; };
function followScroll() {
  const [a, b] = leader === PANES[0] ? PANES : [PANES[1], PANES[0]], spare = a.scrollHeight - a.clientHeight; if (prefs.mode !== 'both' || spare <= 0 || !X.pageCount()) return;
  const points = [[0, 0], ...anchors().map(m => [S.heightAt(m.p), X.offsetOf(m.i, m.y)]), PANES.map(k => k.scrollHeight)]; if (a !== PANES[0]) for (const m of points) m.reverse();
  // the compared point moves from the top edge to the bottom edge with the scroll position, so both sides reach the start and the end together
  b.scrollTop = interpolate(points, a.scrollTop * a.scrollHeight / spare) * (b.scrollHeight - b.clientHeight) / b.scrollHeight;
}
for (const o of ['#outline', '#errors']) $(o).addEventListener('click', () => { leader = PANES[0]; }, true); // pressing an outline entry or an error line: the editor jumps, the preview follows
for (const k of PANES) {
  for (const s of ['wheel', 'pointerdown', 'touchstart', 'keydown']) k.addEventListener(s, () => { leader = k; }, { passive: true, capture: true });
  k.addEventListener('scroll', () => { if (leader !== k) return; cancelAnimationFrame(scrollFrame); scrollFrame = requestAnimationFrame(followScroll); });
}
const AI = createAiTab({ S, getErrors: () => errorList });
const SO = createCompare({ S, load, save, chooseFile, savedCopy: async () => { try { return await savedFile?.getFile(); } catch { return null; } }, isDirty: () => dirty, getFile: () => savedFile, onChanged, showEditor: () => { if (prefs.mode === 'page') setMode('both'); }, exportPDF: exportChanges, onMinorChange, startDeciding: () => RV.startDeciding(), redraw: () => { B.render(); updateTitle(); } });
const RV = createReview({ S, SO, onMinorChange, showTab: () => { if (B.tab() !== 'review') B.openTab('review'); } });
const B = createPanels({ S, renderAI: AI.render, renderReview: () => { SO.render(); RV.render(); }, remember, onChanged, updateTitle, exportFile, insertFigure, replaceFigure, deleteFonts });
async function changeFonts(f) { // restart the engine after fonts are added or deleted: Typst only takes fonts at startup
  const b = $('#b-font'); if (b.disabled) return; b.disabled = true; try { await E.ready(); if (await f()) { setStatus('Đang nạp font…'); await E.start(); } } catch (e) { console.warn(e); toast(e.message || String(e)); } finally { b.disabled = false; B.renderInfo(); E.schedule(0); }
}
const addFontFiles = files => changeFonts(async () => {
  const { added, errors } = await addFonts(files, async data => { const k = await E.call({ task: 'font', data }); if (k.failed) throw new Error(k.failed); return k; });
  toast([added.length ? `Đã thêm font ${added.join(', ')}. Chọn ở ô font bên trên` : '', ...errors].filter(Boolean).join('\n')); return added.length;
});
function deleteFonts(ids) { return changeFonts(async () => { await removeFonts(ids); return true; }); }
attachRefDialogs({ onRefsChanged() { B.render(); onChanged(); }, setText: s => S.set(s) });
const C = createEquationDialog($('#dlg-equation'), { renderTrial, newKey, hasKey, insert({ s, display, label, target }) {
  if (target) S.replace(target.from, target.to, display ? `$ ${s} $` : `$${s}$`); else if (display) S.insertBlock(`$ ${s} $ <${label || newKey('eq')}>`); else S.insert(`$${s}$`);
} });
function openEquation() {
  const t = S.get(), k = mathAt(t, S.cursor()); if (!k) return C.open(null);
  const n = t.slice(k[0], k[1]); C.open({ from: k[0], to: k[1], s: n.replace(/^\$|\$$/g, '').trim(), display: /^\$\s[\s\S]*\s\$$/.test(n) });
}

// ---------- buttons, keys, drag and drop ----------
const ACTIONS = {
  heading: () => S.insertBlock('= '), figure: () => { if (!Object.keys(D.images).length) $('#file-figure').click(); else if (B.tab() !== 'figures') B.openTab('figures'); }, table: () => openTableDialog('', tableAt(S.get(), S.cursor())), equation: openEquation, cite: () => { S.insert('@'); S.suggest(); },
  link: () => { const a = '#link("'; S.insert(`${a}https://")[${D.meta.lang === 'ja' ? 'リンク' : 'link'}]`, null, [a.length, a.length + 8]); }, bold: () => S.wrap('*', '*'), italic: () => S.wrap('_', '_'), comment: () => RV.addComment(), note: () => S.insertBlock('#note[]', null, [6, 6]),
};
$('#toolbar').onmousedown = e => e.preventDefault(); $('#toolbar').onclick = e => { const b = e.target.closest('button'); if (b) ACTIONS[b.dataset.l](); };
$('#tabs').onclick = e => { const b = e.target.closest('button'); if (b) B.openTab(b.dataset.t); };
$('#view-mode').onclick = e => { const b = e.target.closest('button'); if (b) setMode(b.dataset.c); }; $('#b-close-panel').onclick = () => B.openTab(B.tab());
const showManual = () => { $('#c-auto').checked = !prefs.manual; $('#b-build').hidden = !prefs.manual; }; showManual();
$('#o-copy').hidden = !window.showDirectoryPicker; $('#c-copy').checked = !!prefs.copy; $('#c-copy').onchange = e => { remember({ copy: e.target.checked }); copyDeclined = null; };
$('#c-auto').onchange = e => { remember({ manual: !e.target.checked }); showManual(); if (!prefs.manual && needsDraw) E.schedule(0); }; $('#b-build').onclick = () => E.schedule(0);
for (const h of [$('#dlg-new'), $('#dlg-export')]) h.addEventListener('click', e => { const r = h.getBoundingClientRect(); if (e.target === h && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) h.close(); }); // a click outside closes the dialog
$$('input[list]').forEach(o => attachCombo(o, 'Chọn mục có sẵn'));
$('#f-info').onsubmit = $('#f-ref').onsubmit = e => e.preventDefault();
$('#b-licenses').onclick = async () => { $('#licenses-text').textContent = await unpackText('d-licenses'); $('#dlg-licenses').showModal(); $('#licenses-text').scrollTop = 0; };
$('#c-float').checked = !!prefs.float; $('#c-float').onchange = e => remember({ float: e.target.checked }); $('#b-add-figure').onclick = () => $('#file-figure').click();
$('#file-figure').onchange = e => { addFigures([...e.target.files]); e.target.value = ''; }; $('#b-font').onclick = () => $('#file-font').click(); $('#file-font').onchange = e => { addFontFiles([...e.target.files]); e.target.value = ''; }; $('#file-open').onchange = e => { openReport(e.target.files[0]); e.target.value = ''; };
$('#b-ref-internal').onclick = () => openRefDialog('internal'); $('#b-ref-web').onclick = () => openRefDialog('web'); $('#b-ref-bib').onclick = () => openBibDialog();
$('#b-new').onclick = () => openNewDialog({ confirmLeave, exportFile, openReport, openGroup: prefs.newGroup, setGroup: g => remember({ newGroup: g }), async load(d) { await load(d); if (B.tab() !== 'info') B.openTab('info'); $('#f-info').elements.title.select(); } }); $('#b-open').onclick = pickReport; $('#b-save').onclick = () => save(); $('#b-save-as').onclick = () => save(true);
$('#b-pdf').onclick = () => { $('#x-isscc').hidden = D.meta.layout !== 'isscc'; const m = D.meta, marks = [m.watermark, m.repeatedText, m.backgroundImage].filter(Boolean); $('#pdf-marks').hidden = !marks.length; $('#pdf-marks').textContent = `PDF sẽ có dấu: ${marks.join(', ')}. Bản chính thức thì xoá ở tab Thông tin trước khi xuất.`; const pending = SO.pendingCount(); $('#x-changes').hidden = !SO.hasChanges(); $('#pdf-pending').hidden = !pending; $('#pdf-pending').textContent = `Còn ${pending} chỗ sửa chưa duyệt. PDF đầy đủ in theo chữ đang có trong bài.`; const checks = checkReport(D, findLabels(D.text), Object.values(CAPTION)); $('#pdf-checks').hidden = !checks.length; $('#pdf-checks summary').textContent = `Nên xem lại ${checks.length} chỗ trước khi gửi`; $('#pdf-checks div').replaceChildren(...checks.slice(0, 40).map(x => el('button', { type: 'button', textContent: x.text, onclick: () => { $('#dlg-export').close(); if (x.from == null) { if (B.tab() !== 'info') B.openTab('info'); } else S.goTo(x.from); } }))); $('#dlg-export').showModal(); }; $('#dlg-export').onclick = e => { const b = e.target.closest('[data-x]'); if (b) exportAs(b.dataset.x); };
$$('[data-close]').forEach(b => { b.onclick = () => b.closest('dialog').close(); });
$('#z-out').onclick = () => X.setZoom(X.zoom() / 1.15); $('#z-in').onclick = () => X.setZoom(X.zoom() * 1.15); $('#z-fit').onclick = () => X.setZoom(1);
addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || $('dialog[open]')) return; if (e.altKey) { if (e.code === 'KeyM' && D.review) { e.preventDefault(); RV.addComment(); } return; } const f = { s: () => save(e.shiftKey), o: pickReport, m: openEquation, enter: () => E.schedule(0) }[e.key.toLowerCase()]; if (f) { e.preventDefault(); f(); }
}, true);
const hasFiles = e => e.dataTransfer?.types.includes('Files'); let dragDepth = 0; const endDrag = () => { dragDepth = 0; $('#drop-zone').hidden = true; };
addEventListener('dragenter', e => { if (hasFiles(e)) { dragDepth++; $('#drop-zone').hidden = false; } }); addEventListener('dragleave', e => { if (hasFiles(e) && --dragDepth <= 0) endDrag(); });
addEventListener('dragover', e => { if (hasFiles(e)) e.preventDefault(); }); document.addEventListener('drop', endDrag, true);
addEventListener('drop', e => { if (e.defaultPrevented || !e.dataTransfer?.files.length) return; e.preventDefault(); addFigures([...e.dataTransfer.files]); });
// Changing the interface language: each language is a separate copy of the code in the same file (see build.mjs), so store the report in the draft and reload the page
const SWITCH_KEY = 'report-lite-switch', UI_LANG = document.documentElement.lang; let switching = false; $('#ui-lang').value = UI_LANG;
$('#ui-lang').onchange = async e => {
  const o = e.target; o.disabled = true;
  try {
    await copyQueue; await N.save(); if (draftFailed) throw new Error('Không giữ được bản nháp trong trình duyệt này. Ctrl+S để lưu ra file');
    sessionStorage[SWITCH_KEY] = JSON.stringify({ from: UI_LANG, file: savedFile && await stashFile(savedFile) }); localStorage['report-lite-lang'] = o.value; switching = true; location.reload();
  } catch (e) { o.value = UI_LANG; o.disabled = false; toast(e.message); }
};
addEventListener('beforeunload', e => { if (dirty && !switching) { N.saveNow(); e.preventDefault(); } });
function attachDivider(bar, start, reset) { // start(): called when dragging begins, returns a function that takes the horizontal mouse position; reset(): double click
  bar.onpointerdown = e => { const move = start(); bar.setPointerCapture(e.pointerId); bar.onpointermove = m => move(m.clientX); bar.onpointerup = bar.onpointercancel = () => { bar.onpointermove = null; }; }; bar.ondblclick = reset;
}
attachDivider($('#divider'), () => { const t = $('#left'), x0 = t.getBoundingClientRect().left, total = t.offsetWidth + $('#right').offsetWidth; return x => setSplit(Math.min(total - 240, Math.max(260, x - x0)) / total); }, () => setSplit(.5));
attachDivider($('#panel-divider'), () => { const x0 = $('#panel').getBoundingClientRect().left; return x => { setPanelWidth(x - x0); setPanelWidth($('#panel').offsetWidth); }; }, () => setPanelWidth(null)); // remember the real width after style.css has clamped it

// Help: the first section stays open, the following ones are folded
for (const h of $$('#help > h3').slice(1)) { const d = el('details', { className: 'group' }, el('summary', {}, ...h.childNodes)); h.before(d); for (let x = h.nextSibling; x && x.nodeName !== 'H3' && x.id !== 'version'; x = h.nextSibling) d.append(x); h.remove(); }

window.__rl = { merged: (old, rough) => (rough ? mergeRoughly : mergeReports)(old, D), report: () => D, load, S, X, addFigures, generate: o => TL.generate(D, o), processed, RENEW: E.RENEW, call: E.call, get renewals() { return E.renewals; }, builds: 0 }; // hooks for the tests
(async () => {
  try {
    let d, dirty = false, others = 0, error; try { await readFonts(); } catch (e) { console.warn(e); }
    try { ({ d, dirty, others, error } = await N.read()); } catch (e) { console.warn(e); }
    const hadDraft = !!d; let switched = null; try { switched = JSON.parse(sessionStorage[SWITCH_KEY] || 'null'); delete sessionStorage[SWITCH_KEY]; } catch { /* blocked: carry on without it */ }
    if (!d || switched && !dirty && !switched.file && d.text === (await sampleReport(switched.from)).text) d = await sampleReport(TL.DEFAULT_LANG); // an untouched sample report changes to the sample of the new language
    $('#version').textContent = $('#d-version').textContent; await load(d, { dirty, file: switched?.file ? await takeFile(switched.file) : null }); if (prefs.tab && prefs.tab !== B.tab()) B.openTab(prefs.tab); await E.start(); await E.build(); if (error) toast('Có bản nháp không đọc được, vẫn giữ trong trình duyệt: ' + error.message);
    else if (others) toast(`Còn ${others} bản nháp chưa lưu khác. Mở thêm một cửa sổ Report Lite để xem`); else if (hadDraft && dirty && !switched) toast('Đã mở lại bản nháp chưa lưu'); window.__rl.ready = true;
  } catch (e) { console.error(e); setStatus('Không khởi động được: ' + (e.message || e)); window.__rl.failed = String(e.stack || e); }
})();
