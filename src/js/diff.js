// Compare two versions of a report. mergeReports mixes them into one report with additions and removals marked, for the PDF; otherChanges lists what differs outside the text.
// Blocks are compared first (headings, paragraphs, bullets, figures, tables, equations), then changed blocks word by word. An equation, a command or code is one word that is never split, because the pieces would be errors in Typst.
// Removed text becomes plain text: labels and references of the old version may no longer exist in the new one. The rl-… commands are in template.typ
import { scanSource, makeBracketEnd, escapeText } from './scan.js';
import { tableAt, editTable } from './table.js';

// Longest common subsequence of two string arrays: [[i, j]…]
export function commonPairs(a, b) {
  let d = 0, endA = a.length, endB = b.length; while (d < endA && d < endB && a[d] === b[d]) d++; while (endA > d && endB > d && a[endA - 1] === b[endB - 1]) { endA--; endB--; }
  const n = endA - d, m = endB - d, W = m + 1, L = new Uint16Array((n + 1) * W); for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i * W + j] = a[d + i] === b[d + j] ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
  const out = []; for (let i = 0; i < d; i++) out.push([i, i]); for (let i = 0, j = 0; i < n && j < m;) if (a[d + i] === b[d + j]) out.push([d + i++, d + j++]); else if (L[(i + 1) * W + j] >= L[i * W + j + 1]) i++; else j++;
  for (let i = 0; endA + i < a.length; i++) out.push([endA + i, endB + i]); return out;
}
// Walk through two arrays along their common pairs: same(i, j) for each equal pair, different([i…], [j…], first i, first j) for the parts in between
function walk(a, b, pairs, same, different) { let x = 0, y = 0; const range = (n, k) => Array.from({ length: n - k }, (_, i) => k + i); for (const [i, j] of [...pairs, [a.length, b.length]]) { if (i > x || j > y) different(range(i, x), range(j, y), x, y); if (i < a.length || j < b.length) same(i, j); x = i + 1; y = j + 1; } }

const LABEL = /^[ \t]*<[\p{L}\d_][\p{L}\d_\-.:]*>/u, CODE = /^#(?:let|set|show|import|include)\b/;
// The parts that must not be split: equations, code, comments, commands with their arguments. A label right after one goes with it
function atomicRanges(s) {
  const segments = scanSource(s), { segmentAt, bracketEnd } = makeBracketEnd(s, segments), out = [];
  for (const m of s.matchAll(/(?<!\\)#[\p{L}_][\p{L}\d_-]*(?:\.[\p{L}_][\p{L}\d_-]*)*/gu)) {
    if (m.index < (out.at(-1)?.to ?? 0) || segmentAt(m.index)?.kind !== 'text') continue; let j = m.index + m[0].length; const isCode = CODE.test(m[0]);
    if (isCode) { let d = 0; while (j < s.length && (d > 0 || s[j] !== '\n')) { const c = s[j]; if (c === '(' || c === '[') { j = bracketEnd(j); continue; } if (c === '{') d++; if (c === '}') d--; j++; } } else while (s[j] === '(' || s[j] === '[') j = bracketEnd(j);
    j = Math.min(j, s.length); if (!isCode) j += LABEL.exec(s.slice(j, j + 200))?.[0].length ?? 0; out.push({ kind: isCode ? 'code' : 'command', from: m.index, to: j });
  }
  const commands = [...out]; for (const d of segments) if (d.kind !== 'text' && !commands.some(x => d.from < x.to && d.to > x.from)) { const n = d.kind === 'math' ? LABEL.exec(s.slice(d.to, d.to + 200))?.[0].length ?? 0 : 0; out.push({ kind: d.kind, from: d.from, to: d.to + n }); }
  return out.sort((a, b) => a.from - b.from);
}

// ---------- blocks ----------
const LIST_ITEM = /^([ \t]*(?:[-+]|\d+\.)[ \t]+)([\s\S]*)$/, HEADING = /^([ \t]*=+[ \t]+)([\s\S]*?)([ \t]*<[^<>\s]+>)?[ \t]*$/;
export function splitBlocks(s) { // [{ kind, text, before: the space in front of it }]
  const atoms = atomicRanges(s), out = []; let i = 0, start = -1, lastEnd = 0, k = 0;
  const flush = z => { if (start < 0) return; const text = s.slice(start, z).trimEnd(), t = text.trimStart(), inside = atoms.filter(d => d.from >= start && d.to <= z), only = inside.length === 1 && s.slice(start, inside[0].from).trim() === '' && !s.slice(inside[0].to, z).trim() ? inside[0].kind : ''; const kind = HEADING.test(text) && !text.includes('\n') ? 'heading' : LIST_ITEM.test(text) ? 'list' : { command: 'command', code: 'code', comment: 'comment', raw: t.startsWith('```') ? 'raw' : 'para', math: /^\$\s/.test(t) ? 'math' : 'para' }[only] || 'para'; out.push({ kind, text, before: s.slice(lastEnd, start) }); lastEnd = start + text.length; start = -1; };
  while (i < s.length) {
    const h = s.indexOf('\n', i), d = s.slice(i, h < 0 ? s.length : h); let z = i + d.length;
    if (!d.trim()) { flush(i); i = z + 1; continue; } if (/^[ \t]*(?:=+|[-+]|\d+\.)[ \t]/.test(d) || /^#(?:let|set|show|import)\b/.test(d) || /^\s*\/\//.test(d)) flush(i); if (start < 0) start = i;
    for (; k < atoms.length && atoms[k].from < z; k++) if (atoms[k].from >= i && atoms[k].to > z) { const x = s.indexOf('\n', atoms[k].to); z = x < 0 ? s.length : x; } // a command or an equation that spans several lines
    if (/^[ \t]*=+[ \t]/.test(d) || /^#(?:let|set|show|import)\b/.test(d) || /^\s*\/\//.test(d)) flush(z); i = z + 1;
  }
  flush(s.length); return out;
}

// ---------- words ----------
const CJK1 = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u, WORD = /https?:\/\/[^\s)\]"]+|\\.|@[\p{L}\d_](?:[\p{L}\d_\-.:]*[\p{L}\d_])?(?:\[\])?|<[\p{L}\d_][\p{L}\d_\-.:]*>|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|(?:(?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])[\p{L}\p{M}\p{N}])+(?:[.,'’\-_](?:(?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])[\p{L}\p{M}\p{N}])+)*|\s+|[\s\S]/gu;
function splitWords(s) { // [{ t, kind, after: the space that follows }]
  const out = []; let p = 0; const addText = z => { for (const [t] of s.slice(p, z).matchAll(WORD)) { if (/^\s/.test(t)) { if (out.length) out.at(-1).after += t; continue; } out.push({ t, after: '', kind: t === '*' || t === '_' ? 'mark' : t[0] === '<' && t.length > 1 ? 'label' : 'text' }); } };
  for (const d of atomicRanges(s)) { addText(d.from); if (d.kind !== 'comment') out.push({ t: s.slice(d.from, d.to), after: '', kind: d.kind }); p = d.to; } addText(s.length); return out;
}
const INLINE = /^#(?:link|footnote|strong|emph|sub|super|text|underline|strike|smallcaps|h|sym\.[\w.]+)(?![\w-])/;
const squeeze = s => s.replace(/\s+/g, ' ').trim(), dropLabel = s => s.replace(/[ \t]*<[^<>\s]+>\s*$/, '');
const contentRanges = s => { // the outermost […] parts of a command: [[start, end]…], brackets not included
  const segments = scanSource(s), { segmentAt, bracketEnd } = makeBracketEnd(s, segments), out = [], m = /^#[\p{L}_][\p{L}\d_.-]*/u.exec(s); if (!m) return out; let i = m[0].length, depth = 0;
  while (i < s.length) { const d = segmentAt(i); if (d?.kind !== 'text') { i = d ? d.to : i + 1; continue; } const c = s[i]; if (c === '\\') { i += 2; continue; } if (c === '[') { const j = bracketEnd(i); out.push([i + 1, j - 1]); i = j; continue; } if (c === '(') depth++; else if (c === ')') depth--; else if (!depth) break; i++; }
  return out;
};
// The removed part, rewritten as plain text
function removedText(words) {
  return words.map(x => (x.kind === 'text' ? /^\\/.test(x.t) ? x.t : escapeText(x.t) : x.kind === 'math' ? dropLabel(x.t) : x.kind === 'raw' ? x.t : x.kind === 'command' ? contentRanges(x.t).map(([a, b]) => removedText(splitWords(x.t.slice(a, b)))).join(' ') : '') + x.after.replace(/\s+/g, ' ')).join('').trim();
}
const markRemoved = words => { const x = removedText(words); return x && `#rl-removed[${x}]`; };
// The added part. null: wrapping it would break the syntax (one half of *bold*, a lone label)
function markAdded(words) {
  if (['*', '_'].some(k => words.filter(x => x.t === k).length % 2) || words.some(x => x.kind === 'label') || ['[', ']'].some(k => words.some(x => x.t === k))) return null;
  let out = '', g = ''; const flush = () => { const x = g.trimEnd(); if (x) out += `#rl-added[${x}]${g.slice(x.length)}`; g = ''; };
  for (const x of words) if (x.kind === 'code' || x.kind === 'command' && !INLINE.test(x.t)) { flush(); out += addedCommand(x.t) + x.after; } else g += x.t + x.after; flush(); return out;
}
const joinParts = parts => { let out = ''; for (const x of parts) if (x) out += (/\]$/.test(out) && /^[([.]/.test(x) ? '/**/' : '') + x; return out; }; // #rl-added[a](b): Typst would take (b) as an argument
function mergeWords(before, after) { // null: too different, or cannot be marked word by word
  const a = splitWords(before), b = splitWords(after), pairs = commonPairs(a.map(x => squeeze(x.t)), b.map(x => squeeze(x.t))), isWord = x => x.kind !== 'mark' && /[\p{L}\p{N}$#]/u.test(x.t), kept = pairs.filter(([i]) => isWord(a[i])).length;
  if (kept * 2 < .4 * (a.filter(isWord).length + b.filter(isWord).length)) return null;
  const out = []; let failed = false; walk(a, b, pairs, (i, j) => { if (b[j]) out.push(b[j].t + b[j].after); }, (x, y) => {
    const d = markRemoved(x.map(i => a[i])), t = y.length ? markAdded(y.map(j => b[j])) : ''; if (t == null) failed = true;
    if (d) out.push(d + (t || x.length && /\s$/.test(a[x.at(-1)].after) ? ' ' : '')); if (t) out.push(t); });
  return failed ? null : joinParts(out);
}
const mergeLine = (before, after) => mergeWords(before, after) ?? [markRemoved(splitWords(before)), markAdded(splitWords(after)) ?? after].filter(Boolean).join(' ');

// ---------- commands, tables ----------
const commandName = s => /^#([\w.-]+)/.exec(s)?.[1] || '', FIGURE = /^(?:figs?|zu)$/, TABLE = /^(?:tbl|hyo)$/, figureNames = s => [...s.matchAll(/"([^"\n]+\.(?:svg|png|jpe?g))"/gi)].map(m => m[1]);
const replaceParts = (s, ranges, f) => { let out = '', p = 0; ranges.forEach(([a, b], i) => { out += s.slice(p, a) + f(s.slice(a, b), i); p = b; }); return out + s.slice(p); };
const addedCommand = s => { const t = commandName(s); if (TABLE.test(t) || FIGURE.test(t)) return replaceParts(s, contentRanges(s), x => markAdded(splitWords(x)) ?? x); return replaceParts(s, contentRanges(s), x => mergeText('', x, new Set())); };
const removedCommand = s => { const t = commandName(s), content = contentRanges(s), kind = FIGURE.test(t) ? 'figure' : TABLE.test(t) ? 'table' : '', x = removedText(splitWords(kind ? content.map(([a, b]) => s.slice(a, b)).at(TABLE.test(t) ? 0 : -1) || '' : content.map(([a, b]) => s.slice(a, b)).join('\n'))); return x && `#rl-removed-block(kind: "${kind}")[${x}]`; };
// Added and removed cells are wrapped in private characters that tbl in template.typ turns into colours (text in a cell cannot call the template's commands)
const addedCell = x => x && `\uE020${x}\uE021`, removedCell = x => { const t = removedText(splitWords(x)).replace(/(?<!\\)\|/g, '\\|'); return t && `\uE022${t}\uE023`; };
function tableRows(s) { let h = s.split('\n').filter(x => x.trim()); if (/^[\s|:-]*--[\s|:-]*$/.test(h[1] || '')) h.splice(1, 1); if (h.length && /^\|.*\|\s*$/.test(h[0]) && h.every(x => x.startsWith('|'))) h = h.map(x => x.trim().replace(/^\||\|$/g, '')); h = h.map(x => x.split(/(?<!\\)[|\t]/).map(c => c.trim())); const n = Math.max(1, ...h.map(r => r.findLastIndex(c => c) + 1)); return h.map(r => Array.from({ length: n }, (_, i) => r[i] ?? '')); }
function mergeTables(before, after) {
  const k0 = tableAt(before, 1), k = tableAt(after, 1); if (!k0 || !k) return null; const a = tableRows(k0.data), b = tableRows(k.data), name = mergeLine(k0.name, k.name);
  if (a[0]?.length !== b[0]?.length || k0.headerRows !== k.headerRows) return editTable(after, k, { ...k, name: name + ' #rl-changed("table")' });
  const rows = [], mergeCell = (x, y) => squeeze(x) === squeeze(y) ? y : removedCell(x) + (x && y ? ' ' : '') + addedCell(y);
  walk(a, b, commonPairs(a.map(r => r.join('|')), b.map(r => r.join('|'))), (i, j) => { if (b[j]) rows.push(b[j]); }, (x, y) => {
    const left = new Set(x), halfSame = (r, q) => r.filter((c, n) => c && c === q[n]).length * 2 >= r.filter(Boolean).length; // the same row: equal first cells, or at least half of the cells equal
    for (const j of y) { const i = j < k.headerRows ? x.find(i => i === j) : x.find(i => left.has(i) && i >= k.headerRows && a[i][0] && a[i][0] === b[j][0]) ?? x.find(i => left.has(i) && i >= k.headerRows && halfSame(a[i], b[j])); if (i == null) { rows.push(b[j].map(addedCell)); continue; } for (const z of x) if (z < i && left.delete(z) && z >= k.headerRows) rows.push(a[z].map(removedCell)); left.delete(i); rows.push(j < k.headerRows ? b[j].map((c, n) => c && a[i][n] ? mergeCell(a[i][n], c) : c) : b[j].map((c, n) => mergeCell(a[i][n], c))); }
    for (const z of left) if (z >= k.headerRows) rows.push(a[z].map(removedCell)); });
  return editTable(after, k, { ...k, name, data: rows.map(r => r.join(' | ')).join('\n') });
}
function mergeCommand(before, after, changedFigures) {
  const t = commandName(after); if (t !== commandName(before)) return null; if (TABLE.test(t)) return mergeTables(before, after);
  const x = contentRanges(before), y = contentRanges(after), isFigure = FIGURE.test(t); if (x.length !== y.length) return isFigure ? addedCommand(after) : null; const replaced = isFigure && (figureNames(after).some(n => changedFigures.has(n)) || figureNames(before).join() !== figureNames(after).join());
  return replaceParts(after, y, (s, i) => { const c = before.slice(...x[i]); return (squeeze(c) === squeeze(s) ? s : isFigure || INLINE.test(after) ? mergeLine(c, s) : mergeText(c, s, changedFigures)) + (replaced && i === y.length - 1 ? ' #rl-changed("figure")' : ''); });
}

// ---------- whole report ----------
const addedBlock = k => { if (k.kind === 'code' || k.kind === 'comment') return k.text; if (k.kind === 'command') return addedCommand(k.text); if (k.kind === 'math' || k.kind === 'raw') return `#rl-added-block[${k.text}]`; const [d, t, n] = blockParts(k); return d + (markAdded(splitWords(t)) ?? t) + n; };
const removedBlock = k => { if (k.kind === 'code' || k.kind === 'comment') return ''; if (k.kind === 'command') return removedCommand(k.text); if (k.kind === 'math' || k.kind === 'raw') return `#rl-removed-block[${dropLabel(k.text)}]`; const [d, t] = blockParts(k), x = markRemoved(splitWords(t)); return x && (k.kind === 'list' ? d : '') + x; };
const blockParts = k => { const m = k.kind === 'heading' ? HEADING.exec(k.text) : k.kind === 'list' ? LIST_ITEM.exec(k.text) : null; return m ? [m[1], m[2], m[3] || ''] : ['', k.text, '']; }; // [mark at the start of the line, text, label]
function changedBlock(a, b, changedFigures) {
  if (b.kind === 'code' || b.kind === 'comment') return b.text; if (b.kind === 'command') return mergeCommand(a.text, b.text, changedFigures) ?? [removedCommand(a.text), addedCommand(b.text)].filter(Boolean).join('\n\n');
  if (b.kind === 'math' || b.kind === 'raw') return squeeze(dropLabel(a.text)) === squeeze(dropLabel(b.text)) ? b.text : `#rl-removed-block[${dropLabel(a.text)}]\n\n#rl-added-block[${b.text}]`;
  const [, x] = blockParts(a), [d, y, n] = blockParts(b); return d + (b.kind === 'para' ? mergeWords(x, y) ?? [markRemoved(splitWords(x)), markAdded(splitWords(y)) ?? y].filter(Boolean).join('\n\n') : mergeLine(x, y)) + n;
}
const wordCache = new WeakMap(), wordSet = k => { if (!wordCache.has(k)) wordCache.set(k, makeWordSet(k)); return wordCache.get(k); }, makeWordSet = k => new Set(k.text.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|(?:(?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])[\p{L}\p{N}])+/gu) || []);
function similarity(a, b) { if (a.kind !== b.kind) return 0; if (a.kind === 'blank') return .1; if (a.text === b.text) return 1; if (a.kind === 'command') { if (commandName(a.text) !== commandName(b.text)) return 0; if (FIGURE.test(commandName(a.text)) && figureNames(a.text).some(n => figureNames(b.text).includes(n))) return 1; const n = s => /<([^<>\s]+)>\s*$/.exec(s.text)?.[1]; if (n(a) && n(a) === n(b)) return 1; } const x = wordSet(a), y = wordSet(b); let c = 0; for (const t of x) if (y.has(t)) c++; const d = 2 * c / Math.max(1, x.size + y.size); return d >= .35 || a.kind === 'code' ? d : 0; }
function pairBlocks(a, b, x, y) { // inside one differing part: which old block became which new block
  if (x.length * y.length > 1e4) return x.slice(0, y.length).map((i, n) => [i, y[n]]).filter(([i, j]) => similarity(a[i], b[j])); const n = x.length, m = y.length, g = x.map(i => y.map(j => similarity(a[i], b[j]))), L = Array.from({ length: n + 1 }, () => new Float32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = Math.max(L[i + 1][j], L[i][j + 1], g[i][j] ? L[i + 1][j + 1] + g[i][j] : 0);
  const out = []; for (let i = 0, j = 0; i < n && j < m;) if (L[i][j] === L[i + 1][j]) i++; else if (L[i][j] === L[i][j + 1]) j++; else out.push([x[i++], y[j++]]); return out;
}
function mergeText(before, after, changedFigures) {
  const a = splitBlocks(before), b = splitBlocks(after), keyOf = (k, version) => squeeze(k.text) + (k.kind === 'command' && figureNames(k.text).some(n => changedFigures.has(n)) ? version : ''); let out = '', afterRemoved = false, lastKind = '';
  const add = (text, kind, before) => { if (!text) return; const gap = before == null || afterRemoved; out += !out ? before ?? '' : gap ? kind === 'list' && lastKind === 'list' ? '\n' : '\n\n' : before; out += text; afterRemoved = before == null; lastKind = kind; };
  walk(a, b, commonPairs(a.map(k => keyOf(k, 'old')), b.map(k => keyOf(k, 'new'))), (i, j) => { if (b[j]) add(b[j].text, b[j].kind, b[j].before); }, (x, y) => {
    const pairs = new Map(pairBlocks(a, b, x, y).map(([i, j]) => [j, i])); let p = 0;
    for (const j of y) { const i = pairs.get(j), until = i ?? [...pairs].find(([k]) => k > j)?.[1] ?? Infinity; for (; x[p] < until; p++) add(removedBlock(a[x[p]]), a[x[p]].kind); if (i != null) { p++; add(changedBlock(a[i], b[j], changedFigures), b[j].kind, b[j].before); } else add(addedBlock(b[j]), b[j].kind, b[j].before); }
    for (; p < x.length; p++) add(removedBlock(a[x[p]]), a[x[p]].kind); });
  return out + (/\s*$/.exec(after)[0]);
}
const differentFigures = (before, after) => new Set(Object.keys(after.images).filter(n => before.images[n] && before.images[n].data !== after.images[n].data));
export const mergeReports = (before, after) => mergeText(before.text, after.text, differentFigures(before, after));
// Fallback when the version above cannot be laid out: only a line beside new or changed paragraphs, removed text is not shown
export function mergeRoughly(before, after) { const a = splitBlocks(before.text), b = splitBlocks(after.text), same = new Set(commonPairs(a.map(k => squeeze(k.text)), b.map(k => squeeze(k.text))).map(([, j]) => j)); return b.map((k, j) => k.before + (k.kind === 'para' && !same.has(j) ? `#rl-added-block[${k.text}]` : k.text)).join('') + '\n'; }

// For the editor: [from, to in the old version, from, to in the new version]…. Lines are paired first and only then compared word by word, so paragraphs do not mix
export function changedRanges(before, after) {
  const split = s => { let p = 0; return s.split('\n').map(text => { const k = { kind: text.trim() ? 'para' : 'blank', text, from: p }; p += text.length + 1; return k; }); }, a = split(before), b = split(after), out = [], A = before.length, B = after.length;
  const record = (x, x2, y, y2) => { if (x > A || y > B) { x--; x2--; y--; y2--; } x = Math.max(0, x); y = Math.max(0, y); x2 = Math.min(A, x2); y2 = Math.min(B, y2); if (x === x2 && y === y2) return; const c = out.at(-1); if (c && c[1] >= x && c[3] >= y) { c[1] = x2; c[3] = y2; } else out.push([x, x2, y, y2]); };
  const startOf = (k, i, n) => k[i]?.from ?? n + 1, wordsOf = s => s.match(/\s+|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|(?:(?![\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}])[\p{L}\p{M}\p{N}])+|[^]/gu) || [];
  const diffLine = (k, m) => { if (k.text === m.text) return; const x = wordsOf(k.text), y = wordsOf(m.text), offsets = (words, g) => { const r = [g]; for (const t of words) r.push(r.at(-1) + t.length); return r; }, px = offsets(x, k.from), py = offsets(y, m.from); walk(x, y, commonPairs(x, y), () => {}, (i, j, i0, j0) => { record(px[i0], px[i0 + i.length], py[j0], py[j0 + j.length]); }); };
  const paragraphs = k => k.map((x, i) => i).filter(i => k[i].kind === 'para'), paraA = paragraphs(a), paraB = paragraphs(b), anchors = commonPairs(paraA.map(i => a[i].text), paraB.map(i => b[i].text)).map(([i, j]) => [paraA[i], paraB[j]]); let i = 0, j = 0;
  const range = (n, k) => Array.from({ length: n - k }, (_, t) => k + t), different = (n, m) => { if (n > i || m > j) record(startOf(a, i, A), startOf(a, n, A), startOf(b, j, B), startOf(b, m, B)); };
  for (const [m, n] of [...anchors, [a.length, b.length]]) { for (const [x, y] of pairBlocks(a, b, range(m, i), range(n, j))) { different(x, y); diffLine(a[x], b[y]); i = x + 1; j = y + 1; } different(m, n); i = m + 1; j = n + 1; }
  return out;
}

// What differs outside the text: [{ group: 'meta' | 'figures' | 'refs', key, kind: 'added' | 'removed' | 'changed' }]
export function otherChanges(before, after) {
  const out = [], b = JSON.stringify, compare = (group, x, y) => { for (const k of new Set([...Object.keys(x), ...Object.keys(y)])) if (b(x[k]) !== b(y[k])) out.push({ group, key: k, kind: !(k in x) ? 'added' : !(k in y) ? 'removed' : 'changed' }); }, refsOf = d => Object.fromEntries(d.refs.map(r => [r.key, r]));
  compare('meta', before.meta, after.meta); compare('figures', before.images, after.images); compare('refs', refsOf(before), refsOf(after)); return out;
}
