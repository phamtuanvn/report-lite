// The editor: CodeMirror 6 + highlighting + suggestions + error underlines
import { ChangeSet, Compartment, EditorState, Prec, StateEffect, StateField, Text } from '@codemirror/state';
import { Decoration, EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, dropCursor, placeholder } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { StreamLanguage, syntaxHighlighting, HighlightStyle, bracketMatching } from '@codemirror/language';
import { autocompletion, completionKeymap, completionStatus, snippet, startCompletion, closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { setDiagnostics, lintGutter } from '@codemirror/lint';
import { search, searchKeymap } from '@codemirror/search';
import { changedRanges } from './diff.js';
import { Change, Chunk, unifiedMergeView, getChunks, getOriginalDoc, originalDocChangeEffect } from '@codemirror/merge';
import { tags as t } from '@lezer/highlight';
import { MATH_SYMBOLS, MATH_TEMPLATES } from './symbols.js';
import { scanSource } from './scan.js';
import { afterBlock } from './table.js';
import { usedSymbols, commandAt, insertLine, foldAccents, OPTIONS, VERDICTS } from './suggest.js';

const language = StreamLanguage.define({
  startState: () => ({ math: false, raw: 0, comment: false }),
  token(s, st) {
    if (st.comment) { if (s.match(/^.*?\*\//)) st.comment = false; else s.skipToEnd(); return 'comment'; }
    if (st.raw) { const r = '`'.repeat(st.raw); if (s.skipTo(r)) { s.match(r); st.raw = 0; } else s.skipToEnd(); return 'monospace'; }
    if (st.math) { if (s.eat('$')) { st.math = false; return 'keyword'; } if (s.match(/^"[^"]*"/)) return 'string'; if (s.match(/^[a-zA-Z][\w.]+/)) return 'variableName'; if (s.match(/^[\d.]+/)) return 'number'; s.next(); return 'atom'; }
    if (s.sol() && s.match(/^\s*=+ ?.*/)) { const m = s.current().match(/<[^<>]*>\s*$/); if (m) s.backUp(m[0].length); return 'heading'; }
    if (s.match('/*')) { st.comment = true; return 'comment'; }
    if (s.match(/^\/\/.*/) ) return 'comment';
    if (s.match(/^https?:\/\/[^\s)\]"]+/)) return 'link';
    const m = s.match(/^`+/); if (m) { if (m[0].length !== 2) st.raw = m[0].length; return 'monospace'; }
    if (s.eat('$')) { st.math = true; return 'keyword'; }
    if (s.match(/^[@＠](?:(?!\p{Script=Hiragana})[\p{L}\d_\-.:])+(\[\])?/u)) return 'labelName';
    if (s.match(/^<[\p{L}_][\p{L}\d_\-.:]*>/u)) return 'labelName';
    if (s.match(/^[#＃][\p{L}_][\p{L}\d_.-]*/u)) return 'macroName';
    if (s.match(/^"[^"]*"/)) return 'string';
    if (s.match(/^\*[^*\n]+\*/)) return 'strong';
    if (s.sol() && s.match(/^\s*[-+] /)) return 'keyword';
    s.next(); return null;
  },
});
const highlight = HighlightStyle.define([
  { tag: t.heading, color: '#0f172a', fontWeight: '700' }, { tag: t.comment, color: '#94a3b8' }, { tag: t.monospace, color: '#475569' }, { tag: t.keyword, color: '#b45309' }, { tag: t.atom, color: '#92400e' }, { tag: t.variableName, color: '#7c3aed' }, { tag: t.number, color: '#0f766e' },
  { tag: t.labelName, color: '#1d4ed8' }, { tag: t.macroName, color: '#9333ea' }, { tag: t.string, color: '#0f766e' }, { tag: t.strong, fontWeight: '700' }, { tag: t.link, color: '#1d4ed8', textDecoration: 'underline' },
]);

// Yellow background under text that has a comment
const setComments = StateEffect.define(), commentMark = Decoration.mark({ class: 'cm-comment-mark' });
const commentField = StateField.define({ create: () => Decoration.none, update(x, t) { x = x.map(t.changes); for (const e of t.effects) if (e.is(setComments)) x = Decoration.set(e.value.map(c => commentMark.range(c.start, c.end)), true); return x; }, provide: f => EditorView.decorations.from(f) });
const diffConfig = { override: (a, b) => changedRanges(a, b).map(x => new Change(...x)) }, changesBetween = (a, b) => changedRanges(a, b).map(([x, x2, y, y2]) => ({ from: x, to: x2, insert: b.slice(y, y2) }));

const INSERTS = [['đề mục', '=', '= ${Tên mục}'], ['đề mục cấp 2', '==', '== ${Tên mục}'], ['công thức riêng dòng', '$ $', '$ ${} $'], ['gạch đầu dòng', '-', '- ${}'], ['danh sách đánh số', '+', '+ ${}']];
export function mathAt(s, pos) { // is the position inside $…$; returns [from, to] if so
  let start = s.lastIndexOf('\n\n', pos - 1) + 1, open = -1; const end = s.indexOf('\n\n', pos);
  // a $ in comments, code and strings is not an equation: blank them out. Data tables inside ``` do contain real equations
  for (const { kind, from, to } of scanSource(s)) {
    if (to <= start || kind === 'text' || kind === 'math') continue; if (end >= 0 && from > end) break;
    if (pos > from && pos < to) { if (kind !== 'raw' || !/#(?:tbl|hyo)\([^`]*$/.test(s.slice(Math.max(0, from - 600), from))) return null; start = Math.max(start, from); s = s.slice(0, to); break; }
    s = s.slice(0, from) + ' '.repeat(to - from) + s.slice(to);
  }
  for (let i = start; i < s.length; i++) {
    if (i >= pos && open < 0) return null;
    if (s[i] === '\\') { i++; continue; }
    if (s[i] === '$') { if (open < 0) open = i; else { if (pos > open && pos <= i) return [open, i + 1]; open = -1; } }
    else if (open >= 0 && s[i] === '\n' && s[i + 1] === '\n') return null;
  }
  return open >= 0 && pos > open ? [open, s.length] : null;
}

// Reverting and undoing sometimes replace a whole passage at once: compute the change again word by word, so that comments do not spread. A pure insertion or removal is already right, and recomputing it could pick an identical word next to it
function byWord(u) {
  const changes = []; u.changes.iterChanges((a, b, x, y, inserted) => { if (a < b && x < y) for (const t of changesBetween(u.startState.sliceDoc(a, b), inserted.toString())) changes.push({ from: a + t.from, to: a + t.to, insert: t.insert }); else changes.push({ from: a, to: b, insert: inserted }); });
  return ChangeSet.of(changes, u.startState.doc.length);
}

export function createEditor(parent, { onChange, onDrop, onPaste, getKeys, commands, getFigures, onCursor, onDiffChange, onCommentClick, onSuggestClose }) {
  const compareSlot = new Compartment(); // slot for the comparison with the old version
  const joins = c => /[\p{L}\p{N}]/u.test(c) && !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(c); // Typst does not treat * or _ in the middle of a word as bold or italic
  const suggestKeys = c => {
    const m = c.matchBefore(/[@＠][\p{L}\d_\-.:]*/u); if (!m || (m.from > 0 && /\w/.test(c.state.sliceDoc(m.from - 1, m.from)))) return null;
    return { from: m.from, filter: true, options: getKeys().map(x => ({ label: '@' + x.key, displayLabel: x.key, detail: `${x.kind}  ${x.name || ''}`.slice(0, 60), type: x.kind === 'tài liệu' ? 'text' : 'variable', apply: (v, _, from, to) => { v.dispatch({ changes: { from: from, to: to, insert: `@${x.key}` }, selection: { anchor: from + x.key.length + 1 }, userEvent: 'input.complete' }); } })), validFor: /^[@＠][\p{L}\d_\-.:]*$/u };
  };
  const replace = (v, from, to, x) => v.dispatch({ changes: { from: from, to: to, insert: x }, selection: { anchor: from + x.length }, userEvent: 'input.complete' });
  const insertCommand = (n, sn) => (v, x, from, to) => { snippet(sn)(v, x, from, to); if (n === 'status' || /^figs?$/.test(n) && getFigures().length) startCompletion(v); }; // the first blank is a figure name or a verdict: offer the choices at once
  const suggestCommands = c => {
    const m = c.matchBefore(/[#＃]\w*/); if (!m || m.from && joins(c.state.sliceDoc(m.from - 1, m.from))) return null; // C#, PG#: text, not a command
    return { from: m.from, options: commands.map(([n, mt, sn]) => ({ label: '#' + n, detail: mt, type: 'function', apply: insertCommand(n, sn) })), validFor: /^[#＃]\w*$/ };
  };
  const suggestMath = c => {
    const s = c.state.doc.toString(), range = mathAt(s, c.pos); if (!range) return null;
    const m = c.matchBefore(/\\?[A-Za-z][\w.]*(?:_"\w*)?|\\/) || { from: c.pos, text: '' }; if (!c.explicit && m.text.length < 2) return null;
    const quoted = /_"/.test(m.text), all = usedSymbols(s, range[0], m.from), others = all.filter(x => x.key !== m.text), closing = s[c.pos] === '"' && quoted ? 1 : 0;
    const usedOptions = m.text.startsWith('\\') ? [] : others.map(x => ({ label: quoted ? `${x.base}_"${x.sub}"` : x.key, displayLabel: x.key, detail: 'đã dùng', type: 'variable', boost: 2 + Math.min(x.count, 50) / 10, apply: (v, _, from, to) => replace(v, from, to + closing, x.insert) }));
    if (quoted || !m.text) return { from: m.from, options: m.text ? usedOptions : [...usedOptions, ...MATH_TEMPLATES.map(([n, h, sn]) => ({ label: n, detail: h, type: 'function', apply: snippet(sn) })), ...MATH_SYMBOLS.map(([n, h]) => ({ label: n, detail: h, type: 'constant', boost: -1, apply: n + ' ' }))] };
    const isLatex = m.text.startsWith('\\'), p = isLatex ? '\\' : '';
    const options = []; for (const [n, h, k] of MATH_SYMBOLS) for (const x of [n, ...(k || '').split(' ')]) if (/^\w/.test(x) && (x === n || isLatex || x.length > 2)) options.push({ label: p + x, displayLabel: n, detail: h, type: 'constant', apply: n + ' ' });
    for (const [n, h, sn, k] of MATH_TEMPLATES) for (const x of [n, ...(k || '').split(' ')]) if (x) options.push({ label: p + x, displayLabel: n, detail: h, type: 'function', boost: 1, apply: snippet(sn) });
    const complete = others.length < all.length; // a complete symbol was typed: drop it from the list so Enter still breaks the line, and ask again at the next key
    return { from: m.from, options: [...usedOptions, ...options], validFor: complete ? undefined : x => /^\\?[\w.]*$/.test(x) && !others.some(y => y.key === x) };
  };
  const suggestArguments = c => { // inside the parentheses of #fig, #tbl, #status: figure names, verdicts, options
    const s = c.state.doc.toString(), k = commandAt(s, c.state.selection.main.from < c.pos ? c.state.selection.main.from : c.pos); if (!k) return null;
    if (k.kind === 'option') {
      if (!c.explicit && k.from === c.pos && (!k.complete || !/\s/.test(s[c.pos - 1]))) return null;
      return { from: k.from, options: OPTIONS[k.command].filter(([n]) => !k.given.includes(n)).map(([n, h, sn]) => ({ label: n, detail: h, type: 'property', apply: snippet(sn) })), validFor: /^[a-z]*$/ };
    }
    const hasSelection = c.state.selection.main.from < c.pos, values = k.command === 'status' ? VERDICTS : getFigures(); if (!values.length) return null;
    const rest = /^[^"\n,()[\]]*(?=")/.exec(s.slice(c.pos))?.[0].length || 0; // when an existing name is edited, replace the whole name
    return { from: k.from, filter: !hasSelection, options: values.map(x => ({ label: x, type: 'text', apply: (v, _, from, to) => replace(v, from, to + rest, x) })), ...hasSelection ? {} : { validFor: /^[^"\n]*$/ } };
  };
  const suggestInserts = c => { // Ctrl+Space on an empty line: everything that can be inserted
    if (!c.explicit) return null; const s = c.state.doc.toString(); if (mathAt(s, c.pos)) return null; const k = insertLine(s, c.pos); if (!k) return null;
    const options = [...INSERTS, ...commands.map(([n, mt, sn]) => [mt, '#' + n, sn, n])].filter(x => foldAccents(x[0] + ' ' + x[1]).includes(foldAccents(k.filter)));
    return options.length ? { from: k.from, filter: false, options: options.map(([name, h, sn, n]) => ({ label: name[0].toUpperCase() + name.slice(1), detail: h, type: 'function', apply: insertCommand(n, sn) })) } : null;
  };
  const wrap = (a, b) => v => {
    const { from, to } = v.state.selection.main, charAt = i => v.state.sliceDoc(Math.max(0, i), i + 1), between = (i, j) => joins(charAt(i)) && joins(charAt(j)), command = { '*': '#strong[', _: '#emph[' }[a];
    const unwrap = (x, y, u, w) => { v.dispatch({ changes: [{ from: x, to: x + u }, { from: y - w, to: y }], selection: { anchor: Math.max(x, from - (x < from ? u : 0)), head: Math.max(x, to - (x < to ? u : 0) - (y - w < to ? w : 0)) }, userEvent: 'input' }); return true; }; // pressing again removes it
    for (const [m, n] of [[a, b], ...command ? [[command, ']']] : []]) { const t = v.state.sliceDoc(from, to), outside = v.state.sliceDoc(from - m.length < 0 ? 0 : from - m.length, from) === m && v.state.sliceDoc(to, to + n.length) === n; if (outside) return unwrap(from - m.length, to + n.length, m.length, n.length); if (t.length > m.length + n.length && t.startsWith(m) && t.endsWith(n)) return unwrap(from, to, m.length, n.length); }
    if (command && from < to && (between(from - 1, from) || between(to - 1, to))) { a = command; b = ']'; }
    v.dispatch({ changes: [{ from, insert: a }, { from: to, insert: b }], selection: { anchor: from + a.length, head: to + a.length }, userEvent: 'input' }); return true; };
  // Enter in a list: go to the next item, or leave the list on an empty item. Shift+Enter: a line break inside the paragraph
  const inText = (s, p) => { const d = scanSource(s).find(d => p > d.from && p < d.to); return !d || d.kind === 'text'; };
  const continueList = v => {
    if (completionStatus(v.state) === 'active') return false; const { from, to } = v.state.selection.main, l = v.state.doc.lineAt(from), m = /^([ \t]*)([-+・]|(\d+)\.)([ \t　]+|(?<=・))(.*)$/u.exec(l.text); if (!m || from !== to || from < l.from + m[0].length - m[5].length || !inText(v.state.doc.toString(), from)) return false;
    if (!m[5].trim()) { v.dispatch({ changes: { from: l.from, to: l.to, insert: '' }, userEvent: 'input' }); return true; }
    const x = '\n' + m[1] + (m[3] ? +m[3] + 1 + '.' : m[2]) + m[4]; v.dispatch({ changes: { from, insert: x }, selection: { anchor: from + x.length }, scrollIntoView: true, userEvent: 'input' }); return true;
  };
  const lineBreak = v => { const { from, to } = v.state.selection.main; if (!inText(v.state.doc.toString(), from)) return false; const x = (/\s$/.test(v.state.sliceDoc(Math.max(0, from - 1), from)) ? '' : ' ') + '\\\n'; v.dispatch({ changes: { from, to, insert: x }, selection: { anchor: from + x.length }, scrollIntoView: true, userEvent: 'input' }); return true; };
  // rebuilt whenever another report is loaded: the undo history starts over, so Ctrl+Z never brings back text of the previous report
  const createState = doc => EditorState.create({ doc, extensions: [
      lineNumbers(), highlightActiveLineGutter(), highlightActiveLine(), history(), drawSelection(), dropCursor(), bracketMatching(), closeBrackets(), lintGutter(), search({ top: true }),
      EditorView.lineWrapping, language, syntaxHighlighting(highlight), placeholder('Gõ nội dung ở đây. = Tên mục, dòng trống để sang đoạn mới, @ để nhắc tới hình hoặc tài liệu, Ctrl+Space để chọn thứ cần chèn.'),
      language.data.of({ closeBrackets: { brackets: ['(', '[', '{', '"', '`'] } }),
      autocompletion({ override: [suggestKeys, suggestCommands, suggestMath, suggestArguments, suggestInserts], icons: false, activateOnTyping: true }),
      Prec.high(keymap.of([{ key: 'Mod-b', run: wrap('*', '*') }, { key: 'Mod-i', run: wrap('_', '_') }, { key: 'Enter', run: continueList, shift: lineBreak }])),
      keymap.of([...closeBracketsKeymap, ...completionKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, indentWithTab]),
      EditorState.phrases.of({ Find: 'Tìm', Replace: 'Thay bằng', next: 'tiếp', previous: 'trước', all: 'tất cả', replace: 'thay', 'replace all': 'thay hết', 'match case': 'phân biệt hoa thường', 'by word': 'cả từ', regexp: 'regex', close: 'đóng' }), compareSlot.of([]), commentField,
      EditorView.updateListener.of(u => { if (u.docChanged) { const undoing = u.transactions.some(x => x.isUserEvent('revert') || x.isUserEvent('undo') || x.isUserEvent('redo')); onChange(u.transactions.some(x => x.isUserEvent('load')), undoing ? byWord(u) : u.changes, undoing); } if (u.selectionSet && !u.docChanged) onCursor(u.state.selection.main.head); if (getChunks(u.state)?.chunks !== getChunks(u.startState)?.chunks) onDiffChange(); if (completionStatus(u.startState) && !completionStatus(u.state)) onSuggestClose(); }),
      EditorView.domEventHandlers({
        drop(e, view) { if (e.dataTransfer?.files?.length) { e.preventDefault(); e.stopPropagation(); onDrop([...e.dataTransfer.files], view.posAtCoords({ x: e.clientX, y: e.clientY })); return true; } },
        paste(e) { return onPaste(e); },
        click(e, view) { if (e.target.closest?.('.cm-comment-mark') && view.state.selection.main.empty) onCommentClick(view.posAtCoords({ x: e.clientX, y: e.clientY })); },
      }),
    ] });
  const v = new EditorView({ parent: parent, state: createState('') });
  return {
    v, get: () => v.state.doc.toString(), cursor: () => v.state.selection.main.head,
    load(s) { v.setState(createState(s)); v.scrollDOM.scrollTop = 0; },
    set(s) { v.dispatch({ changes: changesBetween(this.get(), s), userEvent: 'load', selection: { anchor: 0 } }); },
    insert(s, pos = null, select = null) { // select: [start, end] inside the inserted string, to select it
      const r = v.state.selection.main; const from = pos ?? r.from, to = pos ?? r.to; v.dispatch({ changes: { from, to, insert: s }, selection: select ? { anchor: from + select[0], head: from + select[1] } : { anchor: from + s.length }, scrollIntoView: true, userEvent: 'input' }); v.focus();
    },
    insertBlock(s, pos = null, select = null) { // on a line of its own
      const p = afterBlock(v.state.doc.toString(), pos ?? v.state.selection.main.head), l = v.state.doc.lineAt(p); const empty = !l.text.trim(); const at = empty ? l.from : l.to;
      const before = empty ? (l.number > 1 && v.state.doc.line(l.number - 1).text.trim() ? '\n' : '') : '\n\n'; const after = l.number < v.state.doc.lines && v.state.doc.line(l.number + 1).text.trim() ? '\n' : '';
      this.insert(before + s + after, at, select ? select.map(x => x + before.length) : [before.length + s.length, before.length + s.length]);
    },
    replace(a, b, s) { v.dispatch({ changes: { from: a, to: b, insert: s }, selection: { anchor: a + s.length }, userEvent: 'input' }); v.focus(); },
    goTo(a, b = a) { const n = v.state.doc.length; a = Math.min(a, n); b = Math.min(b, n); v.dispatch({ selection: { anchor: a, head: b }, effects: EditorView.scrollIntoView(a, { y: 'center' }) }); v.focus(); },
    showErrors(errors) { const n = v.state.doc.length; v.dispatch(setDiagnostics(v.state, errors.filter(x => x.from != null).map(x => { let a = Math.min(x.from, n), b = Math.min(Math.max(x.to, a), n); if (a === b) { if (b < n) b++; else if (a) a--; } return { from: a, to: b, severity: x.severity === 'warning' ? 'warning' : 'error', message: x.message, actions: x.fix ? [{ name: x.fix.label, apply: (vw, f, t2) => vw.dispatch({ changes: { from: f, to: t2, insert: x.fix.insert }, userEvent: 'input' }) }] : [] }; }))); },
    heightAt(p) { /* position of character p, from the top of the scroll area */ const b = v.lineBlockAt(Math.min(p, v.state.doc.length)); return v.documentPadding.top + b.top + b.height * (p - b.from) / (b.length + 1); },
    compare(old, revertOnly = false) { /* compare with the old version, null stops comparing. revertOnly: only a button that puts the old text back, no accept button. original: the old text plus the accepted changes. pending: differences not reviewed yet. resolveAll(true): accept everything, false: reject everything */ v.dispatch({ effects: compareSlot.reconfigure(old == null ? [] : unifiedMergeView({ original: old, allowInlineDiffs: false, syntaxHighlightDeletions: false, diffConfig: diffConfig, mergeControls: (k, action) => { const b = document.createElement('button'); b.name = k; b.hidden = revertOnly && k === 'accept'; b.textContent = k === 'accept' ? 'Nhận' : revertOnly ? 'Trả lại' : 'Bỏ'; b.onmousedown = action; return b; } })) }); },
    original: () => getChunks(v.state) ? getOriginalDoc(v.state).toString() : null,
    pending(original) { const c = getChunks(v.state), current = v.state.doc, old = c ? getOriginalDoc(v.state) : Text.of(original.split('\n')); return (c ? c.chunks : Chunk.build(old, current, diffConfig)).map(x => ({ from: Math.min(x.fromB, current.length), line: current.lineAt(Math.min(x.fromB, current.length)).number, old: old.sliceString(x.fromA, Math.min(old.length, x.toA)), current: current.sliceString(x.fromB, Math.min(current.length, x.toB)) })); },
    resolveAll(accept) { const old = getOriginalDoc(v.state), current = v.state.doc; v.dispatch(accept ? { effects: originalDocChangeEffect(v.state, ChangeSet.of({ from: 0, to: old.length, insert: current }, old.length)) } : { changes: changesBetween(current.toString(), old.toString()), userEvent: 'revert' }); },
    showComments(comments) { v.dispatch({ effects: setComments.of(comments) }); },
    selection() { const { from, to } = v.state.selection.main, l = v.state.doc.lineAt(from), s = v.state.sliceDoc(from, to); if (from < to && s.trim()) return [from + s.length - s.trimStart().length, to - s.length + s.trimEnd().length]; return l.text.trim() ? [l.to - l.text.trimStart().length, l.from + l.text.trimEnd().length] : [from, from]; },
    suggest: () => startCompletion(v), wrap: (a, b) => { wrap(a, b)(v); v.focus(); }, composing: () => v.composing, suggesting: () => !!completionStatus(v.state),
  };
}
