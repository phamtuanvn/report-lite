// The equation dialog: visual field (MathLive) ↔ LaTeX → Typst, previewed by the same engine that lays out the pages
import { latexToTypst } from './latex.js'; import { SAMPLE_EQUATIONS } from './symbols.js'; import { prepare } from './scan.js';
export function createEquationDialog(dialog, { renderTrial, insert: onInsert, newKey, hasKey }) {
  const $ = s => dialog.querySelector(s); let field = null, editing = null, turn = 0, notice = '';
  const latexBox = $('#eq-latex'), typstBox = $('#eq-typst'), output = $('#eq-output'), messageBox = $('#eq-message');
  function createField() {
    if (field || !window.MathfieldElement) return; MathfieldElement.fontsDirectory = null; MathfieldElement.soundsDirectory = null;
    field = new MathfieldElement(); field.mathVirtualKeyboardPolicy = 'manual'; field.addEventListener('input', () => { latexBox.value = field.getValue('latex'); fromLatex(false); }); $('#eq-field').append(field);
    // The virtual keyboard must be inside the dialog: the dialog is modal, so nothing outside it can be pressed
    const vk = window.mathVirtualKeyboard, host = document.createElement('div'); host.id = 'eq-keyboard'; dialog.append(host); vk.container = host;
    vk.addEventListener('geometrychange', () => { const height = vk.visible ? vk.boundingRect.height : 0; dialog.style.setProperty('--keyboard-height', height + 'px'); dialog.classList.toggle('keyboard-open', height > 0); });
    dialog.addEventListener('close', () => vk.hide());
    field.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); finish(); } });
  }
  async function preview() {
    const s = typstBox.value.trim(), n = ++turn; if (!s) { output.innerHTML = ''; messageBox.textContent = notice; return; }
    const result = await renderTrial('$ ' + prepare('$' + s + '$').text.slice(1, -1) + ' $'); if (n !== turn) return;
    if (result.svg) { output.innerHTML = result.svg; messageBox.textContent = notice; } else { messageBox.textContent = result.message; }
  }
  let timer; const schedulePreview = () => { clearTimeout(timer); timer = setTimeout(preview, 120); };
  function fromLatex(toField = true) { const k = latexToTypst(latexBox.value); typstBox.value = k.typst; notice = k.unknown.length ? 'Chưa hiểu: ' + k.unknown.join(', ') : ''; if (toField && field) field.setValue(latexBox.value, { silenceNotifications: true }); schedulePreview(); }
  latexBox.addEventListener('input', () => fromLatex()); typstBox.addEventListener('input', () => { notice = ''; schedulePreview(); });
  for (const [t, l] of SAMPLE_EQUATIONS) { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.title = l; b.onclick = () => { if (field) { field.insert(l); field.focus(); latexBox.value = field.getValue('latex'); fromLatex(false); } else { latexBox.value += l; fromLatex(); } }; $('#eq-samples').append(b); }
  function finish() {
    const s = typstBox.value.trim(); if (!s) return dialog.close(); const display = $('#eq-display').checked; const label = $('#eq-label').value.trim().replace(/[^\p{L}\d_\-.:]/gu, '-');
    if (display && label && !editing && hasKey(label)) { messageBox.textContent = `Tên gọi “${label}” đã dùng`; return $('#eq-label').focus(); }
    onInsert({ s, display, label: display ? label : '', target: editing }); dialog.close();
  }
  $('#eq-done').onclick = finish; $('#eq-cancel').onclick = () => dialog.close(); $('#eq-display').onchange = $('#eq-inline').onchange = () => { $('#eq-label').disabled = !$('#eq-display').checked; };
  return { open(target) { // target: { from, to, s, display }
    createField(); editing = target; latexBox.value = ''; notice = ''; if (field) field.setValue('', { silenceNotifications: true }); typstBox.value = target?.s || ''; const r = target ? target.display : true; $('#eq-display').checked = r; $('#eq-inline').checked = !r; $('#eq-label').value = ''; $('#eq-label').placeholder = target ? 'giữ nhãn cũ' : newKey('eq'); $('#eq-label').disabled = !r || !!target; $('#eq-done').textContent = target ? 'Thay công thức' : 'Chèn'; output.innerHTML = ''; messageBox.textContent = '';
    dialog.showModal(); preview(); if (target || !field) typstBox.focus(); else setTimeout(() => field.focus(), 30);
  } };
}
