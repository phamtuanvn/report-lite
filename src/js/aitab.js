// The AI tab: copies the prompt out and takes in the pasted answer. The pure text part is in ai.js
import { $, el, toast } from './dom.js';
import { D, CAPTION } from './doc.js';
import { findLabels } from './scan.js';
import { parseReply, buildPrompt, errorPrompt, makeAliases } from './ai.js';

// S: the editor; getErrors(): the errors being shown
export function createAiTab({ S, getErrors }) {
  let copied = null, aliases = null; // the passage that was copied, so the answer knows what to replace; aliases: names used instead of the internal keys in that copy
  const newAliases = () => makeAliases(D, [...findLabels(D.text).map(x => x.key), ...D.refs.map(r => r.key)]);
  const copyOut = async s => { try { await navigator.clipboard.writeText(s); } catch { const t = el('textarea', { value: s }); document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); } };
  const getScope = () => { const { from, to } = S.v.state.selection.main, t = S.get(), whole = from === to || !t.slice(from, to).trim(); return { passage: whole ? t : t.slice(from, to), whole }; };
  const lineCount = s => s.split('\n').length;
  async function makePrompt() { const { passage, whole } = getScope(); return buildPrompt({ guide: $('#ai-guide').checked ? $('#d-ai-guide').textContent : '', task: $('#ai-task').value, extra: $('#ai-extra').value.trim(), passage, whole, D, labels: findLabels(D.text), alias: newAliases() }); }
  async function render() { const { passage, whole } = getScope(); $('#ai-scope').textContent = whole ? `Phạm vi: cả bài (${lineCount(passage)} dòng). Bôi đen một đoạn để chỉ gửi đoạn đó.` : `Phạm vi: đoạn đang bôi đen (${lineCount(passage)} dòng).`; $('#ai-length').textContent = `Lời nhắc dài khoảng ${(await makePrompt()).length.toLocaleString('en')} ký tự. AI chat nào giới hạn độ dài thì gửi từng đoạn.`; }
  $('#ai-copy').onclick = async () => { if ($('#ai-task').value === 'other' && !$('#ai-extra').value.trim()) { toast('Ghi yêu cầu cho AI trước đã'); return $('#ai-extra').focus(); } copied = getScope().passage; aliases = newAliases(); await copyOut(await makePrompt()); toast('Đã chép. Dán vào AI chat rồi mang câu trả lời về đây'); };
  $('#ai-task').onchange = $('#ai-guide').onchange = $('#ai-extra').oninput = render;
  function takeReply(replace) {
    const unknown = [], s = (aliases || newAliases()).show(parseReply($('#ai-reply').value, CAPTION[D.meta.lang], unknown)); if (!s) return toast('Chưa có câu trả lời nào để dán');
    if (!replace) { S.insertBlock(s); copied = s; } else {
      const t = S.get(), i = copied ? t.indexOf(copied) : -1; if (i < 0) return toast(copied ? 'Đoạn đã chép không còn y nguyên trong bài. Hãy bôi đen chỗ cần thay, hoặc dùng Chèn tại con trỏ' : 'Chưa chép đoạn nào. Dùng Chèn tại con trỏ');
      const tail = /\s*$/.exec(copied)[0]; S.replace(i, i + copied.length, s + tail); copied = s;
    }
    $('#ai-reply').value = ''; toast(unknown.length ? `Đã đưa vào bài. Lệnh LaTeX chưa đổi được: ${unknown.join(', ')}` : 'Đã đưa vào bài. Ctrl+Z để quay lại');
  }
  $('#ai-replace').onclick = () => { const { passage, whole } = getScope(); if (!whole) copied = passage; takeReply(true); }; $('#ai-insert').onclick = () => takeReply(false);
  $('#ai-errors').onclick = async () => { const t = S.get(), i = copied ? t.indexOf(copied) : -1, passage = i < 0 ? t : copied, d0 = i < 0 ? 0 : lineCount(t.slice(0, i)) - 1; copied = passage; aliases = newAliases(); await copyOut(errorPrompt(getErrors().filter(x => x.from != null).map(x => ({ line: lineCount(t.slice(0, x.from)) - d0, original: x.original })), passage, aliases)); toast('Đã chép lỗi. Dán vào cùng cuộc chat đó'); };
  return { render, forget() { copied = aliases = null; } }; // forget: once another report is open, the copied passage means nothing
}
