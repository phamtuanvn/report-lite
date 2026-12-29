// Read and edit a #tbl command already in the report, and find where a new block can be inserted
import { scanSource, makeBracketEnd } from './scan.js';

// When the cursor is in the middle of a command, an equation or a code block of several lines, the new block goes after it
export function afterBlock(s, pos) {
  const segments = scanSource(s), { segmentAt, bracketEnd } = makeBracketEnd(s, segments);
  for (const m of s.matchAll(/(?<!\\)[#＃][\p{L}_][\p{L}\d_.-]*(?=\()/gu)) { if (m.index >= pos) break; if (segmentAt(m.index)?.kind !== 'text') continue; const j = bracketEnd(m.index + m[0].length); if (pos < j && s[j - 1] === ')') return j; }
  const d = segments.find(d => d.kind !== 'text' && pos > d.from && pos < d.to); return d && s.slice(d.from, d.to).includes('\n') ? d.to : pos;
}

// The table at position pos: { name, data, headerRows, landscape: on a landscape page, from, to, … }. null when it cannot be read
export function tableAt(s, pos) {
  const segments = scanSource(s), { segmentAt, bracketEnd } = makeBracketEnd(s, segments);
  for (const m of s.matchAll(/(?<!\\)#tbl(?=\()/g)) {
    if (m.index > pos) return null; if (segmentAt(m.index)?.kind !== 'text') continue;
    const open = m.index + m[0].length, close = bracketEnd(open), to = close + /^(?:[ \t]*<[\p{L}\d_][\p{L}\d_\-.:]*>)?/u.exec(s.slice(close))[0].length; if (pos >= to) continue; if (s[close - 1] !== ')') return null;
    const args = []; let argStart = open + 1; const add = z => { const x = s.slice(argStart, z), a = argStart + x.length - x.trimStart().length, b = argStart + x.trimEnd().length; if (b > a) args.push({ from: a, to: b, text: s.slice(a, b) }); };
    for (let i = open + 1; i < close;) { const d = segmentAt(i); if (d?.kind !== 'text') { i = d ? d.to : i + 1; continue; } const c = s[i]; if (c === '\\') i += 2; else if (c === '(' || c === '[') i = bracketEnd(i); else { if (c === ',' || i === close - 1) { add(i); argStart = i + 1; } i++; } }
    const caption = args.find(x => /^\[[\s\S]*\]$/.test(x.text)), codeArg = args.find(x => x.text.startsWith('```')), r = codeArg && /^(`{3,})(?:[^\n`]*\n)?([\s\S]*?)\n?[ \t]*\1$/.exec(codeArg.text), h = args.find(x => /^header\s*:/.test(x.text)), mk = args.find(x => /^mark\s*:/.test(x.text)); if (!caption || !r) return null;
    const headerValue = h?.text.replace(/^header\s*:\s*/, ''), before = /#landscape\[\s*$/.exec(s.slice(0, m.index)), after = /^\s*\]/.exec(s.slice(to)), landscape = !!(before && after);
    return { name: caption.text.slice(1, -1), data: r[2], headerRows: headerValue === 'false' ? 0 : +headerValue || 1, landscape, marked: /true/.test(mk?.text), from: m.index, to, outer: landscape ? [before.index, to + after[0].length] : [m.index, to], parts: { caption, codeArg, h, mk, fence: r[1], last: args.at(-1), args } };
  }
  return null;
}
export const headerOption = n => n === 1 ? '' : `header: ${n || 'false'}`;
// Change table k (from tableAt) to match m, keeping its label and other options. Returns the whole report
export function editTable(s, k, m) {
  const { caption, codeArg, h, mk, fence, last, args } = k.parts, edits = [];
  if (m.name !== k.name) edits.push([caption.from, caption.to, `[${m.name}]`]); if (m.data !== k.data) edits.push([codeArg.from, codeArg.to, `${fence}\n${m.data}\n${fence}`]);
  if (m.headerRows !== k.headerRows) { const x = headerOption(m.headerRows), i = args.indexOf(h); if (!h) edits.push([last.to, last.to, ', ' + x]); else if (x) edits.push([h.from, h.to, x]); else edits.push(i ? [args[i - 1].to, h.to, ''] : [h.from, args[1].from, '']); }
  if (!!m.marked !== k.marked) { if (!mk) edits.push([last.to, last.to, ', mark: true']); else edits.push([mk.from, mk.to, `mark: ${!!m.marked}`]); }
  let b = s.slice(k.from, k.to); for (const [from, to, x] of edits.sort((a, b) => b[0] - a[0] || b[1] - a[1])) b = b.slice(0, from - k.from) + x + b.slice(to - k.from);
  const [a, z] = m.landscape === k.landscape ? [k.from, k.to] : k.outer; if (m.landscape && !k.landscape) b = `#landscape[\n${b}\n]`;
  return s.slice(0, a) + b + s.slice(z);
}
// Is the pasted text a table: every line has a Tab in the middle. Text with only a few Tabs (Word bullets, indented code) is not
export const isPastedTable = s => { const h = s.replace(/\n+$/, '').split('\n').filter(x => x.trim()); return h.length > 0 && h.every(x => x.includes('\t')) && h.some(x => /\S[^\n]*\t/.test(x)) && !h.every(x => /^\s*(?:[•·▪‣◦o§\-–*]|\(?\w{1,3}[.)])\t/.test(x)); };
// The two header rows after empty cells are merged: [row one, row two], each cell { text, colSpan, rowSpan }. Same rules as tbl in template.typ
export function mergeHeader(a, b) {
  const n = Math.max(a.length, b.length), filled = (r, c) => !!r[c]?.trim(), top = [], bottom = [];
  for (let c = 0; c < n;) { let k = 1; if (filled(a, c)) while (c + k < n && !filled(a, c + k)) k++; const rowSpan = k === 1 && !filled(b, c) ? 2 : 1; top.push({ text: a[c] || '', colSpan: k, rowSpan }); if (rowSpan === 1) for (let i = c; i < c + k; i++) bottom.push({ text: b[i] || '', colSpan: 1, rowSpan: 1 }); c += k; }
  return [top, bottom];
}
// A two-row header copied from Excel: merged cells become empty cells in row one, while row two has text there (Spec | | then Min | Typ | Max)
export function hasTwoHeaderRows(h) {
  if (h.length < 3) return false; const [a, b] = h, filled = (r, c) => !!r[c]?.trim(), n = Math.max(a.length, b.length); let group = -1; const covered = [];
  for (let c = 0; c < n; c++) { if (filled(a, c)) group = c; else if (group >= 0 && filled(b, c)) covered[c] = covered[group] = true; }
  return covered.some(Boolean) && b.every((x, c) => !x.trim() || covered[c] && !/^[<>≤≥~±+\-−]*\s*[\d.,]+/.test(x.trim()));
}
// CSV or TSV file → columns separated by Tabs, as if copied from Excel. The separator is whichever is most common in the first line, because Excel writes ; in many countries
export function parseCSV(s) {
  s = s.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n'); const firstLine = s.slice(0, s.indexOf('\n') + 1 || undefined), separator = ['\t', ';', ','].map(c => [c, firstLine.split(c).length]).sort((a, b) => b[1] - a[1])[0][0], rows = [[]]; let cell = '', quoted = false;
  for (let i = 0; i < s.length; i++) { const c = s[i]; if (quoted) { if (c === '"') { if (s[i + 1] === '"') { cell += '"'; i++; } else quoted = false; } else cell += c; } else if (c === '"' && !cell) quoted = true; else if (c === separator) { rows.at(-1).push(cell); cell = ''; } else if (c === '\n') { rows.at(-1).push(cell); cell = ''; rows.push([]); } else cell += c; }
  rows.at(-1).push(cell); return rows.filter(h => h.some(x => x.trim())).map(h => h.map(x => x.trim().replace(/\s*\n\s*/g, '<br>').replace(/\t/g, ' ')).join('\t')).join('\n');
}
