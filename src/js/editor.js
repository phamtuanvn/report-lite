// Ô soạn: CodeMirror 6 + tô màu + gợi ý + gạch lỗi
import { ChangeSet, Compartment, EditorState, Prec, StateEffect, StateField, Text } from '@codemirror/state';
import { Decoration, EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, dropCursor, placeholder } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { StreamLanguage, syntaxHighlighting, HighlightStyle, bracketMatching } from '@codemirror/language';
import { autocompletion, completionKeymap, completionStatus, snippet, startCompletion, closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { setDiagnostics, lintGutter } from '@codemirror/lint';
import { search, searchKeymap } from '@codemirror/search';
import { doiDong } from './diff.js';
import { Change, Chunk, unifiedMergeView, getChunks, getOriginalDoc, originalDocChangeEffect } from '@codemirror/merge';
import { tags as t } from '@lezer/highlight';
import { KY, MAU } from './symbols.js';
import { quet } from './scan.js';
import { raKhoi } from './table.js';
import { kyHieuDaDung, trongLenh, dongChen, khongDau, TUY_CHON, KET_LUAN } from './suggest.js';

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

// Nền vàng dưới chữ có góp ý
const datGopY = StateEffect.define(), nenGopY = Decoration.mark({ class: 'cm-gopy' });
const oGopY = StateField.define({ create: () => Decoration.none, update(x, t) { x = x.map(t.changes); for (const e of t.effects) if (e.is(datGopY)) x = Decoration.set(e.value.map(c => nenGopY.range(c.start, c.end)), true); return x; }, provide: f => EditorView.decorations.from(f) });
const cachSo = { override: (a, b) => doiDong(a, b).map(x => new Change(...x)) }, thayDoi = (a, b) => doiDong(a, b).map(([x, x2, y, y2]) => ({ from: x, to: x2, insert: b.slice(y, y2) }));

const CHEN = [['đề mục', '=', '= ${Tên mục}'], ['đề mục cấp 2', '==', '== ${Tên mục}'], ['công thức riêng dòng', '$ $', '$ ${} $'], ['gạch đầu dòng', '-', '- ${}'], ['danh sách đánh số', '+', '+ ${}']];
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

// Trả lại, hoàn tác có khi thay cả đoạn một lúc: tính lại theo từng từ trong đoạn đó, để góp ý không lan ra. Chỗ chỉ thêm hay chỉ bớt thì đã đúng sẵn, tính lại có thể nhầm sang chữ giống hệt bên cạnh
function theoTu(u) {
  const ds = []; u.changes.iterChanges((a, b, x, y, moi) => { if (a < b && x < y) for (const t of thayDoi(u.startState.sliceDoc(a, b), moi.toString())) ds.push({ from: a + t.from, to: a + t.to, insert: t.insert }); else ds.push({ from: a, to: b, insert: moi }); });
  return ChangeSet.of(ds, u.startState.doc.length);
}

export function taoSoan(cha, { doi, tha, dan, muc, lenh, hinh, conTro, doiSo, bamGopY, dongGoiY }) {
  const ngan = new Compartment(); // chỗ gắn phần so với bản cũ
  const dinh = c => /[\p{L}\p{N}]/u.test(c) && !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(c); // Typst không coi * _ đứng giữa một chữ là dấu đậm, nghiêng
  const goiYKhoa = c => {
    const m = c.matchBefore(/[@＠][\p{L}\d_\-.:]*/u); if (!m || (m.from > 0 && /\w/.test(c.state.sliceDoc(m.from - 1, m.from)))) return null;
    return { from: m.from, filter: true, options: muc().map(x => ({ label: '@' + x.khoa, displayLabel: x.khoa, detail: `${x.loai}  ${x.ten || ''}`.slice(0, 60), type: x.loai === 'tài liệu' ? 'text' : 'variable', apply: (v, _, tu, den) => { v.dispatch({ changes: { from: tu, to: den, insert: `@${x.khoa}` }, selection: { anchor: tu + x.khoa.length + 1 }, userEvent: 'input.complete' }); } })), validFor: /^[@＠][\p{L}\d_\-.:]*$/u };
  };
  const thay = (v, tu, den, x) => v.dispatch({ changes: { from: tu, to: den, insert: x }, selection: { anchor: tu + x.length }, userEvent: 'input.complete' });
  const chenLenh = (n, sn) => (v, x, tu, den) => { snippet(sn)(v, x, tu, den); if (n === 'status' || /^figs?$/.test(n) && hinh().length) startCompletion(v); }; // ô đầu là tên hình hoặc kết luận: cho chọn luôn
  const goiYLenh = c => {
    const m = c.matchBefore(/[#＃]\w*/); if (!m || m.from && dinh(c.state.sliceDoc(m.from - 1, m.from))) return null; // C#, PG#: chữ, không phải lệnh
    return { from: m.from, options: lenh.map(([n, mt, sn]) => ({ label: '#' + n, detail: mt, type: 'function', apply: chenLenh(n, sn) })), validFor: /^[#＃]\w*$/ };
  };
  const goiYToan = c => {
    const s = c.state.doc.toString(), cho = trongToan(s, c.pos); if (!cho) return null;
    const m = c.matchBefore(/\\?[A-Za-z][\w.]*(?:_"\w*)?|\\/) || { from: c.pos, text: '' }; if (!c.explicit && m.text.length < 2) return null;
    const kep = /_"/.test(m.text), tat = kyHieuDaDung(s, cho[0], m.from), da = tat.filter(x => x.khoa !== m.text), het = s[c.pos] === '"' && kep ? 1 : 0;
    const dung = m.text.startsWith('\\') ? [] : da.map(x => ({ label: kep ? `${x.goc}_"${x.chi}"` : x.khoa, displayLabel: x.khoa, detail: 'đã dùng', type: 'variable', boost: 2 + Math.min(x.lan, 50) / 10, apply: (v, _, tu, den) => thay(v, tu, den + het, x.chen) }));
    if (kep || !m.text) return { from: m.from, options: m.text ? dung : [...dung, ...MAU.map(([n, h, sn]) => ({ label: n, detail: h, type: 'function', apply: snippet(sn) })), ...KY.map(([n, h]) => ({ label: n, detail: h, type: 'constant', boost: -1, apply: n + ' ' }))] };
    const lt = m.text.startsWith('\\'), p = lt ? '\\' : '';
    const op = []; for (const [n, h, k] of KY) for (const x of [n, ...(k || '').split(' ')]) if (/^\w/.test(x) && (x === n || lt || x.length > 2)) op.push({ label: p + x, displayLabel: n, detail: h, type: 'constant', apply: n + ' ' });
    for (const [n, h, sn, k] of MAU) for (const x of [n, ...(k || '').split(' ')]) if (x) op.push({ label: p + x, displayLabel: n, detail: h, type: 'function', boost: 1, apply: snippet(sn) });
    const roi = da.length < tat.length; // đã gõ đủ một ký hiệu: bỏ nó khỏi danh sách để Enter vẫn xuống dòng, và hỏi lại ở phím sau
    return { from: m.from, options: [...dung, ...op], validFor: roi ? undefined : x => /^\\?[\w.]*$/.test(x) && !da.some(y => y.khoa === x) };
  };
  const goiYDoi = c => { // trong ngoặc của #fig, #tbl, #status: tên hình, kết luận, tuỳ chọn
    const s = c.state.doc.toString(), k = trongLenh(s, c.state.selection.main.from < c.pos ? c.state.selection.main.from : c.pos); if (!k) return null;
    if (k.loai === 'doi') {
      if (!c.explicit && k.tu === c.pos && (!k.du || !/\s/.test(s[c.pos - 1]))) return null;
      return { from: k.tu, options: TUY_CHON[k.lenh].filter(([n]) => !k.da.includes(n)).map(([n, h, sn]) => ({ label: n, detail: h, type: 'property', apply: snippet(sn) })), validFor: /^[a-z]*$/ };
    }
    const chon = c.state.selection.main.from < c.pos, ds = k.lenh === 'status' ? KET_LUAN : hinh(); if (!ds.length) return null;
    const con = /^[^"\n,()[\]]*(?=")/.exec(s.slice(c.pos))?.[0].length || 0; // sửa tên đã có thì thay cả tên
    return { from: k.tu, filter: !chon, options: ds.map(x => ({ label: x, type: 'text', apply: (v, _, tu, den) => thay(v, tu, den + con, x) })), ...chon ? {} : { validFor: /^[^"\n]*$/ } };
  };
  const goiYChen = c => { // Ctrl+Space ở dòng trống: mọi thứ chèn được
    if (!c.explicit) return null; const s = c.state.doc.toString(); if (trongToan(s, c.pos)) return null; const k = dongChen(s, c.pos); if (!k) return null;
    const op = [...CHEN, ...lenh.map(([n, mt, sn]) => [mt, '#' + n, sn, n])].filter(x => khongDau(x[0] + ' ' + x[1]).includes(khongDau(k.loc)));
    return op.length ? { from: k.tu, filter: false, options: op.map(([ten, h, sn, n]) => ({ label: ten[0].toUpperCase() + ten.slice(1), detail: h, type: 'function', apply: chenLenh(n, sn) })) } : null;
  };
  const boc = (a, b) => v => {
    const { from, to } = v.state.selection.main, ky = i => v.state.sliceDoc(Math.max(0, i), i + 1), giua = (i, j) => dinh(ky(i)) && dinh(ky(j)), ham = { '*': '#strong[', _: '#emph[' }[a];
    const bo = (x, y, u, w) => { v.dispatch({ changes: [{ from: x, to: x + u }, { from: y - w, to: y }], selection: { anchor: Math.max(x, from - (x < from ? u : 0)), head: Math.max(x, to - (x < to ? u : 0) - (y - w < to ? w : 0)) }, userEvent: 'input' }); return true; }; // bấm lần nữa là bỏ
    for (const [m, n] of [[a, b], ...ham ? [[ham, ']']] : []]) { const t = v.state.sliceDoc(from, to), ngoai = v.state.sliceDoc(from - m.length < 0 ? 0 : from - m.length, from) === m && v.state.sliceDoc(to, to + n.length) === n; if (ngoai) return bo(from - m.length, to + n.length, m.length, n.length); if (t.length > m.length + n.length && t.startsWith(m) && t.endsWith(n)) return bo(from, to, m.length, n.length); }
    if (ham && from < to && (giua(from - 1, from) || giua(to - 1, to))) { a = ham; b = ']'; }
    v.dispatch({ changes: [{ from, insert: a }, { from: to, insert: b }], selection: { anchor: from + a.length, head: to + a.length }, userEvent: 'input' }); return true; };
  // Enter trong danh sách: sang mục kế, ở mục trống thì thoát danh sách. Shift+Enter: xuống dòng trong cùng một đoạn
  const chuThuong = (s, p) => { const d = quet(s).find(d => p > d.tu && p < d.den); return !d || d.kieu === 'chu'; };
  const enterMuc = v => {
    if (completionStatus(v.state) === 'active') return false; const { from, to } = v.state.selection.main, l = v.state.doc.lineAt(from), m = /^([ \t]*)([-+・]|(\d+)\.)([ \t　]+|(?<=・))(.*)$/u.exec(l.text); if (!m || from !== to || from < l.from + m[0].length - m[5].length || !chuThuong(v.state.doc.toString(), from)) return false;
    if (!m[5].trim()) { v.dispatch({ changes: { from: l.from, to: l.to, insert: '' }, userEvent: 'input' }); return true; }
    const x = '\n' + m[1] + (m[3] ? +m[3] + 1 + '.' : m[2]) + m[4]; v.dispatch({ changes: { from, insert: x }, selection: { anchor: from + x.length }, scrollIntoView: true, userEvent: 'input' }); return true;
  };
  const xuongDong = v => { const { from, to } = v.state.selection.main; if (!chuThuong(v.state.doc.toString(), from)) return false; const x = (/\s$/.test(v.state.sliceDoc(Math.max(0, from - 1), from)) ? '' : ' ') + '\\\n'; v.dispatch({ changes: { from, to, insert: x }, selection: { anchor: from + x.length }, scrollIntoView: true, userEvent: 'input' }); return true; };
  // tạo lại từ đầu mỗi khi nạp bài khác: lịch sử hoàn tác bắt đầu lại, nên Ctrl+Z không kéo chữ của bài trước vào
  const tao = doc => EditorState.create({ doc, extensions: [
      lineNumbers(), highlightActiveLineGutter(), highlightActiveLine(), history(), drawSelection(), dropCursor(), bracketMatching(), closeBrackets(), lintGutter(), search({ top: true }),
      EditorView.lineWrapping, ngon, syntaxHighlighting(mau), placeholder('Gõ nội dung ở đây. = Tên mục, dòng trống để sang đoạn mới, @ để nhắc tới hình hoặc tài liệu, Ctrl+Space để chọn thứ cần chèn.'),
      ngon.data.of({ closeBrackets: { brackets: ['(', '[', '{', '"', '`'] } }),
      autocompletion({ override: [goiYKhoa, goiYLenh, goiYToan, goiYDoi, goiYChen], icons: false, activateOnTyping: true }),
      Prec.high(keymap.of([{ key: 'Mod-b', run: boc('*', '*') }, { key: 'Mod-i', run: boc('_', '_') }, { key: 'Enter', run: enterMuc, shift: xuongDong }])),
      keymap.of([...closeBracketsKeymap, ...completionKeymap, ...defaultKeymap, ...searchKeymap, ...historyKeymap, indentWithTab]),
      EditorState.phrases.of({ Find: 'Tìm', Replace: 'Thay bằng', next: 'tiếp', previous: 'trước', all: 'tất cả', replace: 'thay', 'replace all': 'thay hết', 'match case': 'phân biệt hoa thường', 'by word': 'cả từ', regexp: 'regex', close: 'đóng' }), ngan.of([]), oGopY,
      EditorView.updateListener.of(u => { if (u.docChanged) { const tra = u.transactions.some(x => x.isUserEvent('revert') || x.isUserEvent('undo') || x.isUserEvent('redo')); doi(u.transactions.some(x => x.isUserEvent('nap')), tra ? theoTu(u) : u.changes, tra); } if (u.selectionSet && !u.docChanged) conTro(u.state.selection.main.head); if (getChunks(u.state)?.chunks !== getChunks(u.startState)?.chunks) doiSo(); if (completionStatus(u.startState) && !completionStatus(u.state)) dongGoiY(); }),
      EditorView.domEventHandlers({
        drop(e, view) { if (e.dataTransfer?.files?.length) { e.preventDefault(); e.stopPropagation(); tha([...e.dataTransfer.files], view.posAtCoords({ x: e.clientX, y: e.clientY })); return true; } },
        paste(e) { return dan(e); },
        click(e, view) { if (e.target.closest?.('.cm-gopy') && view.state.selection.main.empty) bamGopY(view.posAtCoords({ x: e.clientX, y: e.clientY })); },
      }),
    ] });
  const v = new EditorView({ parent: cha, state: tao('') });
  return {
    v, lay: () => v.state.doc.toString(), vi: () => v.state.selection.main.head,
    nap(s) { v.setState(tao(s)); v.scrollDOM.scrollTop = 0; },
    dat(s) { v.dispatch({ changes: thayDoi(this.lay(), s), userEvent: 'nap', selection: { anchor: 0 } }); },
    chen(s, vi = null, chon = null) { // chon: [đầu, cuối] trong chuỗi chèn để bôi đen
      const r = v.state.selection.main; const from = vi ?? r.from, to = vi ?? r.to; v.dispatch({ changes: { from, to, insert: s }, selection: chon ? { anchor: from + chon[0], head: from + chon[1] } : { anchor: from + s.length }, scrollIntoView: true, userEvent: 'input' }); v.focus();
    },
    chenKhoi(s, vi = null, chon = null) { // đứng riêng một dòng
      const p = raKhoi(v.state.doc.toString(), vi ?? v.state.selection.main.head), l = v.state.doc.lineAt(p); const trong = !l.text.trim(); const at = trong ? l.from : l.to;
      const truoc = trong ? (l.number > 1 && v.state.doc.line(l.number - 1).text.trim() ? '\n' : '') : '\n\n'; const sau = l.number < v.state.doc.lines && v.state.doc.line(l.number + 1).text.trim() ? '\n' : '';
      this.chen(truoc + s + sau, at, chon ? chon.map(x => x + truoc.length) : [truoc.length + s.length, truoc.length + s.length]);
    },
    thay(a, b, s) { v.dispatch({ changes: { from: a, to: b, insert: s }, selection: { anchor: a + s.length }, userEvent: 'input' }); v.focus(); },
    toi(a, b = a) { const n = v.state.doc.length; a = Math.min(a, n); b = Math.min(b, n); v.dispatch({ selection: { anchor: a, head: b }, effects: EditorView.scrollIntoView(a, { y: 'center' }) }); v.focus(); },
    loi(ds) { const n = v.state.doc.length; v.dispatch(setDiagnostics(v.state, ds.filter(x => x.tu != null).map(x => { let a = Math.min(x.tu, n), b = Math.min(Math.max(x.den, a), n); if (a === b) { if (b < n) b++; else if (a) a--; } return { from: a, to: b, severity: x.muc === 'warning' ? 'warning' : 'error', message: x.loi, actions: x.sua ? [{ name: x.sua.ten, apply: (vw, f, t2) => vw.dispatch({ changes: { from: f, to: t2, insert: x.sua.thay }, userEvent: 'input' }) }] : [] }; }))); },
    cao(p) { /* chỗ của ký tự p, tính từ đầu khung cuộn */ const b = v.lineBlockAt(Math.min(p, v.state.doc.length)); return v.documentPadding.top + b.top + b.height * (p - b.from) / (b.length + 1); },
    so(cu, traLai = false) { /* so với bản cũ, null là thôi. traLai: chỉ có nút trả lại chữ cũ, không có nút nhận. goc: chữ cũ cộng các chỗ đã nhận. choDoi: các chỗ khác nhau chưa duyệt. duyetHet(true): nhận hết, false: bỏ hết */ v.dispatch({ effects: ngan.reconfigure(cu == null ? [] : unifiedMergeView({ original: cu, allowInlineDiffs: false, syntaxHighlightDeletions: false, diffConfig: cachSo, mergeControls: (k, lam) => { const b = document.createElement('button'); b.name = k; b.hidden = traLai && k === 'accept'; b.textContent = k === 'accept' ? 'Nhận' : traLai ? 'Trả lại' : 'Bỏ'; b.onmousedown = lam; return b; } })) }); },
    goc: () => getChunks(v.state) ? getOriginalDoc(v.state).toString() : null,
    choDoi(goc) { const c = getChunks(v.state), moi = v.state.doc, cu = c ? getOriginalDoc(v.state) : Text.of(goc.split('\n')); return (c ? c.chunks : Chunk.build(cu, moi, cachSo)).map(x => ({ tu: Math.min(x.fromB, moi.length), dong: moi.lineAt(Math.min(x.fromB, moi.length)).number, cu: cu.sliceString(x.fromA, Math.min(cu.length, x.toA)), moi: moi.sliceString(x.fromB, Math.min(moi.length, x.toB)) })); },
    duyetHet(nhan) { const cu = getOriginalDoc(v.state), moi = v.state.doc; v.dispatch(nhan ? { effects: originalDocChangeEffect(v.state, ChangeSet.of({ from: 0, to: cu.length, insert: moi }, cu.length)) } : { changes: thayDoi(moi.toString(), cu.toString()), userEvent: 'revert' }); },
    gopY(ds) { v.dispatch({ effects: datGopY.of(ds) }); },
    vungChon() { const { from, to } = v.state.selection.main, l = v.state.doc.lineAt(from), s = v.state.sliceDoc(from, to); if (from < to && s.trim()) return [from + s.length - s.trimStart().length, to - s.length + s.trimEnd().length]; return l.text.trim() ? [l.to - l.text.trimStart().length, l.from + l.text.trimEnd().length] : [from, from]; },
    goi: () => startCompletion(v), boc: (a, b) => { boc(a, b)(v); v.focus(); }, dangGo: () => v.composing, dangChon: () => !!completionStatus(v.state),
  };
}
