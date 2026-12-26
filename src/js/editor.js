// Ô soạn: CodeMirror 6 + tô màu + gợi ý + gạch lỗi
import { EditorState, Prec } from '@codemirror/state';
import { EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, dropCursor, placeholder } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { StreamLanguage, syntaxHighlighting, HighlightStyle, bracketMatching } from '@codemirror/language';
import { autocompletion, completionKeymap, snippet, startCompletion, closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { setDiagnostics, lintGutter } from '@codemirror/lint';
import { search, searchKeymap } from '@codemirror/search';
import { tags as t } from '@lezer/highlight';
import { KY, MAU } from './symbols.js';
import { quet } from './scan.js';

const ngon = StreamLanguage.define({
  startState: () => ({ toan: false, raw: 0, chu: false }),
  token(s, st) {
    if (st.chu) { if (s.match(/^.*?\*\//)) st.chu = false; else s.skipToEnd(); return 'comment'; }
    if (st.raw) { const r = '`'.repeat(st.raw); if (s.skipTo(r)) { s.match(r); st.raw = 0; } else s.skipToEnd(); return 'monospace'; }
    if (st.toan) { if (s.eat('$')) { st.toan = false; return 'keyword'; } if (s.match(/^"[^"]*"/)) return 'string'; if (s.match(/^[a-zA-Z][\w.]+/)) return 'variableName'; if (s.match(/^[\d.]+/)) return 'number'; s.next(); return 'atom'; }
    if (s.sol() && s.match(/^\s*=+ ?.*/)) { const m = s.current().match(/<[^<>]*>\s*$/); if (m) s.backUp(m[0].length); return 'heading'; }
    if (s.match('/*')) { st.chu = true; return 'comment'; }
    if (s.match(/^\/\/.*/) ) return 'comment';
    if (s.match(/^https?:\/\/[^\s)\]"]+/)) return 'link';
    const m = s.match(/^`+/); if (m) { if (m[0].length !== 2) st.raw = m[0].length; return 'monospace'; }
    if (s.eat('$')) { st.toan = true; return 'keyword'; }
    if (s.match(/^[@＠](?:(?!\p{Script=Hiragana})[\p{L}\d_\-.:])+(\[\])?/u)) return 'labelName';
    if (s.match(/^<[\p{L}_][\p{L}\d_\-.:]*>/u)) return 'labelName';
    if (s.match(/^[#＃][\p{L}_][\p{L}\d_.-]*/u)) return 'macroName';
    if (s.match(/^"[^"]*"/)) return 'string';
    if (s.match(/^\*[^*\n]+\*/)) return 'strong';
    if (s.sol() && s.match(/^\s*[-+] /)) return 'keyword';
    s.next(); return null;
  },
});
const mau = HighlightStyle.define([
  { tag: t.heading, color: '#0f172a', fontWeight: '700' }, { tag: t.comment, color: '#94a3b8' }, { tag: t.monospace, color: '#475569' }, { tag: t.keyword, color: '#b45309' }, { tag: t.atom, color: '#92400e' }, { tag: t.variableName, color: '#7c3aed' }, { tag: t.number, color: '#0f766e' },
  { tag: t.labelName, color: '#1d4ed8' }, { tag: t.macroName, color: '#9333ea' }, { tag: t.string, color: '#0f766e' }, { tag: t.strong, fontWeight: '700' }, { tag: t.link, color: '#1d4ed8', textDecoration: 'underline' },
]);

export function trongToan(s, vi) { // vị trí có nằm trong $…$ không; trả [tu, den] nếu có
  let dau = s.lastIndexOf('\n\n', vi - 1) + 1, mo = -1; const het = s.indexOf('\n\n', vi);
  // dấu $ trong chú thích, mã và chuỗi không phải công thức: xoá trắng. Riêng bảng số liệu nằm trong ``` thì có công thức thật
  for (const { kieu, tu, den } of quet(s)) {
    if (den <= dau || kieu === 'chu' || kieu === 'toan') continue; if (het >= 0 && tu > het) break;
    if (vi > tu && vi < den) { if (kieu !== 'raw' || !/#(?:tbl|hyo)\([^`]*$/.test(s.slice(Math.max(0, tu - 600), tu))) return null; dau = Math.max(dau, tu); s = s.slice(0, den); break; }
    s = s.slice(0, tu) + ' '.repeat(den - tu) + s.slice(den);
  }
  for (let i = dau; i < s.length; i++) {
    if (i >= vi && mo < 0) return null;
    if (s[i] === '\\') { i++; continue; }
    if (s[i] === '$') { if (mo < 0) mo = i; else { if (vi > mo && vi <= i) return [mo, i + 1]; mo = -1; } }
    else if (mo >= 0 && s[i] === '\n' && s[i + 1] === '\n') return null;
  }
  return mo >= 0 && vi > mo ? [mo, s.length] : null;
}

export function taoSoan(cha, { doi, tha, dan, muc, lenh, conTro }) {
  const goiYKhoa = c => {
    const m = c.matchBefore(/[@＠][\p{L}\d_\-.:]*/u); if (!m || (m.from > 0 && /\w/.test(c.state.sliceDoc(m.from - 1, m.from)))) return null;
    return { from: m.from, filter: true, options: muc().map(x => ({ label: '@' + x.khoa, displayLabel: x.khoa, detail: `${x.loai}  ${x.ten || ''}`.slice(0, 60), type: x.loai === 'tài liệu' ? 'text' : 'variable', apply: (v, _, tu, den) => { v.dispatch({ changes: { from: tu, to: den, insert: `@${x.khoa}` }, selection: { anchor: tu + x.khoa.length + 1 }, userEvent: 'input.complete' }); } })), validFor: /^[@＠][\p{L}\d_\-.:]*$/u };
  };
  const goiYLenh = c => {
    const m = c.matchBefore(/[#＃]\w*/); if (!m) return null;
    return { from: m.from, options: lenh.map(([n, mt, sn]) => ({ label: '#' + n, detail: mt, type: 'function', apply: snippet(sn) })), validFor: /^[#＃]\w*$/ };
  };
  const goiYToan = c => {
    const s = c.state.doc.toString(); if (!trongToan(s, c.pos)) return null;
    const m = c.matchBefore(/\\?[A-Za-z][\w.]*|\\/); if (!m || (!c.explicit && m.text.length < 2)) return null;
    const lt = m.text.startsWith('\\'), p = lt ? '\\' : '';
    const op = []; for (const [n, h, k] of KY) for (const x of [n, ...(k || '').split(' ')]) if (/^\w/.test(x) && (x === n || lt || x.length > 2)) op.push({ label: p + x, displayLabel: n, detail: h, type: 'constant', apply: n + ' ' });
    for (const [n, h, sn, k] of MAU) for (const x of [n, ...(k || '').split(' ')]) if (x) op.push({ label: p + x, displayLabel: n, detail: h, type: 'function', boost: 1, apply: snippet(sn) });
    return { from: m.from, options: op, validFor: /^\\?[\w.]*$/ };
  };
  const dinh = c => /[\p{L}\p{N}]/u.test(c) && !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(c); // Typst không coi * _ đứng giữa một chữ là dấu đậm, nghiêng
  const boc = (a, b) => v => {
    const { from, to } = v.state.selection.main, ky = i => v.state.sliceDoc(Math.max(0, i), i + 1), giua = (i, j) => dinh(ky(i)) && dinh(ky(j)), ham = { '*': '#strong[', _: '#emph[' }[a];
    if (ham && from < to && (giua(from - 1, from) || giua(to - 1, to))) { a = ham; b = ']'; }
    v.dispatch({ changes: [{ from, insert: a }, { from: to, insert: b }], selection: { anchor: from + a.length, head: to + a.length }, userEvent: 'input' }); return true; };
  // tạo lại từ đầu mỗi khi nạp bài khác: lịch sử hoàn tác bắt đầu lại, nên Ctrl+Z không kéo chữ của bài trước vào
  const tao = doc => EditorState.create({ doc, extensions: [
      lineNumbers(), highlightActiveLineGutter(), highlightActiveLine(), history(), drawSelection(), dropCursor(), bracketMatching(), closeBrackets(), lintGutter(), search({ top: true }),
      EditorView.lineWrapping, ngon, syntaxHighlighting(mau), placeholder('Gõ nội dung ở đây. = Tên mục, dòng trống để sang đoạn mới, @ để nhắc tới hình hoặc tài liệu.'),
      ngon.data.of({ closeBrackets: { brackets: ['(', '[', '{', '"', '`'] } }),
      autocompletion({ override: [goiYKhoa, goiYLenh, goiYToan], icons: false, activateOnTyping: true }),
      Prec.high(keymap.of([{ key: 'Mod-b', run: boc('*', '*') }, { key: 'Mod-i', run: boc('_', '_') }])),
      keymap.of([...closeBracketsKeymap, ...completionKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, indentWithTab]),
      EditorState.phrases.of({ Find: 'Tìm', Replace: 'Thay bằng', next: 'tiếp', previous: 'trước', all: 'tất cả', replace: 'thay', 'replace all': 'thay hết', 'match case': 'phân biệt hoa thường', 'by word': 'cả từ', regexp: 'regex', close: 'đóng' }),
      EditorView.updateListener.of(u => { if (u.docChanged) doi(u.transactions.some(x => x.isUserEvent('nap')), u.changes); if (u.selectionSet && !u.docChanged) conTro(u.state.selection.main.head); }),
      EditorView.domEventHandlers({
        drop(e, view) { if (e.dataTransfer?.files?.length) { e.preventDefault(); e.stopPropagation(); tha([...e.dataTransfer.files], view.posAtCoords({ x: e.clientX, y: e.clientY })); return true; } },
        paste(e) { return dan(e); },
      }),
    ] });
  const v = new EditorView({ parent: cha, state: tao('') });
  return {
    v, lay: () => v.state.doc.toString(), vi: () => v.state.selection.main.head,
    nap(s) { v.setState(tao(s)); v.scrollDOM.scrollTop = 0; },
    dat(s) { v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: s }, userEvent: 'nap', selection: { anchor: 0 } }); },
    chen(s, vi = null, chon = null) { // chon: [đầu, cuối] trong chuỗi chèn để bôi đen
      const r = v.state.selection.main; const from = vi ?? r.from, to = vi ?? r.to; v.dispatch({ changes: { from, to, insert: s }, selection: chon ? { anchor: from + chon[0], head: from + chon[1] } : { anchor: from + s.length }, scrollIntoView: true, userEvent: 'input' }); v.focus();
    },
    chenKhoi(s, vi = null, chon = null) { // đứng riêng một dòng
      const p = vi ?? v.state.selection.main.head, l = v.state.doc.lineAt(p); const trong = !l.text.trim(); const at = trong ? l.from : l.to;
      const truoc = trong ? (l.number > 1 && v.state.doc.line(l.number - 1).text.trim() ? '\n' : '') : '\n\n'; const sau = l.number < v.state.doc.lines && v.state.doc.line(l.number + 1).text.trim() ? '\n' : '';
      this.chen(truoc + s + sau, at, chon ? chon.map(x => x + truoc.length) : [truoc.length + s.length, truoc.length + s.length]);
    },
    thay(a, b, s) { v.dispatch({ changes: { from: a, to: b, insert: s }, selection: { anchor: a + s.length }, userEvent: 'input' }); v.focus(); },
    toi(a, b = a) { const n = v.state.doc.length; a = Math.min(a, n); b = Math.min(b, n); v.dispatch({ selection: { anchor: a, head: b }, effects: EditorView.scrollIntoView(a, { y: 'center' }) }); v.focus(); },
    loi(ds) { const n = v.state.doc.length; v.dispatch(setDiagnostics(v.state, ds.filter(x => x.tu != null).map(x => { let a = Math.min(x.tu, n), b = Math.min(Math.max(x.den, a), n); if (a === b) { if (b < n) b++; else if (a) a--; } return { from: a, to: b, severity: x.muc === 'warning' ? 'warning' : 'error', message: x.loi, actions: x.sua ? [{ name: x.sua.ten, apply: (vw, f, t2) => vw.dispatch({ changes: { from: f, to: t2, insert: x.sua.thay }, userEvent: 'input' }) }] : [] }; }))); },
    cao(p) { /* chỗ của ký tự p, tính từ đầu khung cuộn */ const b = v.lineBlockAt(Math.min(p, v.state.doc.length)); return v.documentPadding.top + b.top + b.height * (p - b.from) / (b.length + 1); },
    goi: () => startCompletion(v), boc: (a, b) => { boc(a, b)(v); v.focus(); }, dangGo: () => v.composing,
  };
}
