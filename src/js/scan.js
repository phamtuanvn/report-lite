// // starts a comment at the beginning of a line or after a space: A//B and 5 // 6 are text. Same for /*, which also needs a closing mark: src/*.c is text
const isComment = (s, i) => s[i + 1] === '/' ? (!i || /\s/.test(s[i - 1])) && !(/\d[ \t]+$/.test(s.slice(Math.max(0, i - 8), i)) && /^\/\/[ \t]*\d/.test(s.slice(i, i + 8)))
  : s[i + 1] === '*' && (!i || /\s/.test(s[i - 1])) && (/(?:^|\n)[ \t]*$/.test(s.slice(Math.max(0, i - 200), i)) || /[\s*]/.test(s[i + 2] || '')) && s.indexOf('*/', i + 2) > 0;
// $5 or $10: money, not an equation. j: where the closing $ is
const isMoney = (s, i, j) => /\d/.test(s[i + 1] || '') && (j >= s.length || /\s/.test(s[j - 1]) || /\n[ \t]*\n/.test(s.slice(i, j)));
// Scan the source: split the text into segments { kind, from, to }. kind: text | math | raw | comment | string. Also .code: the ranges [from, to] inside the parentheses of a command, which are not printed text
export function scanSource(s) {
  const out = []; let i = 0, d = 0, codeFrom = -1; const n = s.length; out.code = [];
  const add = (k, a, b) => { if (b > a) out.push({ kind: k, from: a, to: b }); };
  const emit = (k, j) => { add('text', d, i); add(k, i, j); i = d = j; };
  let parens = 0; // bracket depth inside a command #name( ... )
  const stack = [];
  while (i < n) {
    const c = s[i], inCode = stack[stack.length - 1] === '('; if (inCode) { if (codeFrom < 0) codeFrom = i; } else if (codeFrom >= 0) { out.code.push([codeFrom, i]); codeFrom = -1; }
    if (c === '\\') { i += 2; continue; }
    if (c === '`') {
      let k = 1; while (s[i + k] === '`') k++;
      if (k === 2) { i += 2; continue; }
      const j = s.indexOf('`'.repeat(k), i + k); emit('raw', j < 0 ? n : j + k); continue;
    }
    if (c === '/' && s[i + 1] === '/' && (isComment(s, i) || inCode && s[i - 1] !== ':')) { let j = s.indexOf('\n', i); emit('comment', j < 0 ? n : j); continue; }
    if (c === '/' && s[i + 1] === '*' && (isComment(s, i) || inCode)) { let j = i + 2, depth = 1; while (j < n && depth) { if (s.startsWith('/*', j)) { depth++; j += 2; } else if (s.startsWith('*/', j)) { depth--; j += 2; } else j++; } emit('comment', j); continue; } // Typst lets them nest
    if (c === '$') {
      let j = i + 1; while (j < n && s[j] !== '$') { if (s[j] === '\\') j++; else if (s[j] === '"') { const q = s.indexOf('"', j + 1); if (q > 0) j = q; } j++; }
      if (!inCode && isMoney(s, i, j)) { i++; continue; }
      emit('math', Math.min(n, j + 1)); continue;
    }
    if (c === '#') { const m = /^#[\p{L}_][\p{L}\d_.-]*\(/u.exec(s.slice(i, i + 60)); if (m) { stack.push(parens); parens = 1; i += m[0].length; stack.push('('); continue; } }
    if (stack.length && stack[stack.length - 1] === '(') {
      if (c === '"') { let j = i + 1; while (j < n && s[j] !== '"') j += s[j] === '\\' ? 2 : 1; emit('string', Math.min(n, j + 1)); continue; }
      if (c === '(') parens++;
      if (c === ')' && --parens === 0) { stack.pop(); parens = stack.pop(); }
      if (c === '[') { stack.push(parens); stack.push('['); parens = 0; }
    } else if (stack.length && c === ']') { stack.pop(); parens = stack.pop(); }
    i++;
  }
  i = n; add('text', d, n); if (codeFrom >= 0) out.code.push([codeFrom, n]); return out;
}
const inRanges = (ranges, i) => { let a = 0, b = ranges.length - 1; while (a <= b) { const m = a + b >> 1; if (i < ranges[m][0]) b = m - 1; else if (i >= ranges[m][1]) a = m + 1; else return true; } return false; };

// bracketEnd(i): i is an opening ( or [, returns the position right after its closing bracket. segmentAt(i): the segment that contains position i
export function makeBracketEnd(s, segments) {
  const segmentAt = i => { let a = 0, b = segments.length - 1; while (a <= b) { const m = a + b >> 1, d = segments[m]; if (i < d.from) b = m - 1; else if (i >= d.to) a = m + 1; else return d; } };
  const bracketEnd = i => { const open = s[i++]; while (i < s.length) { const d = segmentAt(i); if (d?.kind !== 'text') { i = d ? d.to : i + 1; continue; } const c = s[i]; if (c === '\\') i += 2; else if (c === '[' || c === '(' && open === '(') i = bracketEnd(i); else if (c === (open === '(' ? ')' : ']')) return i + 1; else i++; } return i; };
  return { segmentAt, bracketEnd };
}

// <name> is a label when it follows something that can carry one (a command, an equation, a code block, the end of a heading line), or when it is mentioned elsewhere. Otherwise it is text: DATA<7:0>, vector<int>
export function makeIsLabel(s, segments) {
  let ends; const commandEnds = () => { if (ends) return ends; ends = new Set(); const { segmentAt, bracketEnd } = makeBracketEnd(s, segments);
    for (const m of s.matchAll(/(?<!\\)#(?:[\p{L}_][\p{L}\d_-]*(?:\.[\p{L}_][\p{L}\d_-]*)*(?=[(\[])|(?=[[({]))/gu)) { if (segmentAt(m.index)?.kind !== 'text') continue; let j = m.index + m[0].length; if (s[j] === '{') { j = s.indexOf('}', j) + 1; } else while (s[j] === '(' || s[j] === '[') j = bracketEnd(j); ends.add(j); } return ends; };
  return (i, name) => {
    let j = i; while (j && /\s/.test(s[j - 1])) j--;
    if (j && !/\n[ \t]*\n/.test(s.slice(j, i)) && s[j - 2] !== '\\' && (/[$`]/.test(s[j - 1]) || /[)\]}]/.test(s[j - 1]) && commandEnds().has(j))) return true;
    const lineStart = s.lastIndexOf('\n', i - 1) + 1; if (/^(?:\/\*.*\*\/)?[ \t]*[=＝]+[ \t　]?.*\s$/.test(s.slice(lineStart, i)) && /^[ \t]*(?:\/\/.*)?(?:\n|$)/.test(s.slice(i + name.length + 2, i + name.length + 400))) return true;
    return s.includes('@' + name) || s.includes('＠' + name) || s.includes(`(<${name}>`);
  };
}

export const CJK = '\\p{Script=Han}\\p{Script=Hiragana}\\p{Script=Katakana}ー々〆、。，．・：；？！（）「」『』【】［］〔〕〜';
const GREEK = 'alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu nu xi omicron pi rho sigma tau upsilon phi chi psi omega'.split(' ');
const KNOWN = new Set([...GREEK, ...GREEK.map(x => x[0].toUpperCase() + x.slice(1)), 'infinity', 'oo', 'ell', 'hat', 'bar', 'dot', 'tilde', 'arrow', 'overline', 'upright', 'bold', 'italic', 'frac', 'abs', 'sqrt', 'plus', 'minus', 'times', 'star', 'parallel', 'perp', 'tack', 'compose', 'dagger', 'prime', 'emptyset', 'thin', 'med', 'thick', 'quad', 'diff', 'partial', 'nabla', 'cal', 'bb', 'sans', 'mono', 'script', 'display', 'inline', 'text', 'op', 'limits', 'scripts', 'attach', 'vec', 'mat', 'binom', 'floor', 'ceil', 'round', 'norm', 'lr', 'NN', 'ZZ', 'RR', 'CC', 'QQ']);

// Positions of each @key in a string: [position of @, key]. The longest key wins; an @ right after Latin letters (an email) is skipped
function* findKeys(t, keys) {
  const ks = [...keys].sort((a, b) => b.length - a.length);
  for (let i = t.indexOf('@'); i >= 0; i = t.indexOf('@', i + 1)) {
    if (i && /[\w\\]/.test(t[i - 1])) continue;
    const k = ks.find(k => t.startsWith(k, i + 1)); if (k) yield [i, k];
  }
}
const continuesKey = new RegExp(`^(?![${CJK}])[\\p{L}\\d_-]`, 'u'); // a letter right after the key that belongs to a longer, different key
// The ranges where @key has a meaning: plain text, and table cells (a table is written inside ``` but its cells are read as text). Equations in cells are left out
export const isTable = (s, from) => /#(?:tbl|hyo)\([^`]*$/.test(s.slice(Math.max(0, from - 600), from));
export function* keyRanges(s) {
  for (const { kind, from, to } of scanSource(s)) if (kind === 'text') yield [from, to]; else if (kind === 'raw' && isTable(s, from)) { let p = from; for (const [i, x] of s.slice(from, to).split(/(\$[^$\n]*\$)/).entries()) { if (!(i % 2)) yield [p, p + x.length]; p += x.length; } }
}
// Rename a key in the report, only where that key is really mentioned
export function renameKey(s, oldKey, newKey, keys) {
  let out = '', p = 0; for (const [from, to] of keyRanges(s)) for (const [i, k] of findKeys(s.slice(from, to), keys)) { const a = from + i + 1, b = a + k.length; if (k !== oldKey || continuesKey.test(s.slice(b, b + 2))) continue; out += s.slice(p, a) + newKey; p = b; }
  return out + s.slice(p);
}
// As above, but everywhere, including tables and comments; convert returns the replacement for a key
export function replaceKeys(s, keys, convert) { let out = '', p = 0; for (const [i, k] of findKeys(s, keys)) { out += s.slice(p, i + 1) + convert(k); p = i + 1 + k.length; } return out + s.slice(p); }
// Plain text → Typst source that prints exactly that text
export const escapeText = s => s.replace(/[\\*_$#@<>`[\]~]/g, '\\$&').replace(/(?<!https?:)\/(?=\/)/g, '/\\').replace(/^([-+=])(?=[-+=]*(?:\s|$))/, '\\$1').replace(/^(\d+)\.(?=\s|$)/, '$1\\.');
// Equations on their own line, in report order: item i prints as number (i + 1)
export const displayEquations = s => scanSource(s).filter(d => d.kind === 'math' && d.to - d.from > 3 && /^\$\s[\s\S]*\s\$$/.test(s.slice(d.from, d.to)));
export const hasFigures = s => scanSource(s).some(d => d.kind === 'text' && /[#＃](?:figs?|tbl|zu|hyo)\(/.test(s.slice(d.from, d.to)));

// Is the ~ @ < at position i a character the author wants printed (1.6 ~ 3.6 V, S01~S30, @125°C, a@b.com, <5 mV), or Typst syntax (Figure~1, @fig-a, <label>)?
const UNIT = '(?:[pnµμumkKMGT]?(?:Vrms|Vpp|Hz|bit|Pa|V|A|W|F|H|Ω|s|m|K|C|B|J|N|g)|°[CFK]?|℃|%|dB\\w*|ppm)(?![\\p{L}\\d_])', IS_NUMBER = new RegExp(`^[-+]?\\d+(?:[.,]\\d+)*(?:${UNIT}|(?![\\p{L}\\d_-]|[.,:]\\d))`, 'u');
export const IS_UNIT = new RegExp('^' + UNIT, 'u');
const NUMBER_WORD = /(?:\p{L}\.|(?:^|[^\p{L}])(?:figs?|eqs?|tables?|tab|sections?|sec|refs?|chapter|hinh|bang|muc|cong thuc|chuong|phan|phu luc|trang))$/iu; // a word that often comes before a number, joined with ~ as in LaTeX. Compared with the text after its accents are removed
function isPlainText(s, i, keys, isLabel) {
  const before = s.slice(Math.max(0, i - 200), i), after = s.slice(i + 1, i + 100); if (/https?:\/\/[^\s"\])]*$/.test(before)) return false;
  const name = /^[\p{L}\d_\-.:]*/u.exec(after)[0];
  if (s[i] === '<') return !!name && !/^br\s*\/?>/i.test(after) && (after[name.length] === '>' ? !isLabel(i, name) : !/^[-.:]/.test(name));
  if (s[i] === '@') { if (keys.some(k => after.startsWith(k) && !continuesKey.test(after.slice(k.length).replace(/^[.:]+(?![\p{L}\d_-])/u, '')))) return false; return IS_NUMBER.test(after) || /[\w.+-]$/.test(before) && /^[\w-]+(?:\.[\w-]+)+/.test(after); }
  if (!/\S$/.test(before) || !/^\S/.test(after)) return true; if (/\[$/.test(before) && after[0] === ']') return false;
  return !(NUMBER_WORD.test(before.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) || after[0] === '@' || after[0] === '$' && /\p{L}$/u.test(before) || /[\d$]$/.test(before) && IS_UNIT.test(after));
}
const MARK = '[①-⑳❶-❿※]|[（(][\\d０-９]{1,2}[)）](?=[ \\t　]*[\\p{Script=Han}\\p{Script=Katakana}])', LINE_MARK = new RegExp(`^(?:・|${MARK})`, 'u'), PARAGRAPH_MARK = new RegExp(`(?<=^|\\n)([ \\t]*)(?:(・)[ \\t　]*|(　)(?=[^\\s　])|(?=${MARK}))`, 'gu'); // (1)に示す, (1) is…: text that wraps in the middle of a sentence, not a list item
// #let, #set, #show, #{ … }: Typst code until the end of the statement; nothing inside is changed
function statements(s, segments) {
  const out = [], { segmentAt } = makeBracketEnd(s, segments);
  for (const m of s.matchAll(/(?<!\\)#(?:(?:let|set|show|import|include|if|for|while|return|context)\b|(?=[({]))/g)) {
    if (out.length && m.index < out.at(-1)[1] || segmentAt(m.index)?.kind !== 'text') continue; const isBlock = m[0] === '#'; let i = m.index + m[0].length, depth = 0;
    for (; i < s.length; i++) { const d = segmentAt(i), c = s[i]; if (d && d.kind !== 'text') { i = d.to - 1; continue; } if (c === '\\') { i++; continue; } if (c === '"') { const j = s.indexOf('"', i + 1); if (j > 0) i = j; continue; } if ('([{'.includes(c)) depth++; else if (')]}'.includes(c)) { depth--; if (isBlock && !depth || depth < 0) { i++; break; } } else if (!depth && (c === '\n' || c === ';')) break; }
    out.push([m.index, i]);
  }
  return out;
}
// The marks * and _ : an opening mark needs a letter right after it, a closing mark a letter right before it, and both must be in the same paragraph. Otherwise they are text: a * b, _CS, *RST. Markdown **bold** becomes *bold*
const isWordChar = c => /[\p{L}\p{N}]/u.test(c) && !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(c), ITEM_START = /^([ \t]*)(?:=+|[-+]|\d+\.|\/)[ \t]|^([ \t]*)・/;
function pairMarks(s, pieces, { lo, hi, wholeReport, skip, escaped, escape, replace }) {
  const charAt = i => i < lo || i >= hi ? ' ' : s[i]; let levels = [[]], indent = -1; // levels: the open marks at each level of square brackets
  const escapeMark = t => { for (let k = 0; k < t.n; k++) escape(t.i + k); }, flush = () => { for (const x of levels) x.splice(0).forEach(escapeMark); };
  const newline = i => { // i: position of the \n
    const line = s.slice(s.lastIndexOf('\n', i - 1) + 1, i), z = s.indexOf('\n', i + 1), next = s.slice(i + 1, z < 0 ? s.length : z), m = ITEM_START.exec(line); if (m) indent = (m[1] ?? m[2]).length;
    if (!next.trim() || /^[ \t]*=+[ \t]/.test(line) || ITEM_START.test(next) || indent >= 0 && /^[ \t]*/.exec(next)[0].length <= indent) { flush(); indent = -1; } };
  for (const [a, b] of pieces) {
    for (let i = a; i < b; i++) {
      const c = s[i]; if (c === '\\') { i++; continue; } if (c === '\n') { if (wholeReport) newline(i); continue; }
      if (c === '[' && !skip(i)) { levels.push([]); continue; } if (c === ']' && !skip(i)) { if (levels.length > 1) levels.pop().forEach(escapeMark); continue; }
      if (c !== '*' && c !== '_') continue; let n = 1; while (i + n < b && s[i + n] === c) n++;
      const o = i; i += n - 1; if (skip(o)) continue; if (escaped.has(o)) { for (let k = 1; k < n; k++) escape(o + k); continue; }
      const p = charAt(o - 1), q = charAt(o + n), x = levels.at(-1); if (n === 1 && isWordChar(p) && isWordChar(q)) continue;
      if (wholeReport && c === '*' && n === 1 && /[ \t]/.test(q)) { // * item, * item: a Markdown list
        const d = s.lastIndexOf('\n', o - 1) + 1, z = s.indexOf('\n', o), IS_ITEM = /^[ \t]*\*[ \t]+\S/; if (!s.slice(d, o).trim() && (z > 0 && IS_ITEM.test(s.slice(z + 1, z + 80)) || d && IS_ITEM.test(s.slice(s.lastIndexOf('\n', d - 2) + 1, d - 1)))) { replace(o, 1, '-'); continue; } }
      if (n > (c === '*' ? 3 : 1)) { escapeMark({ i: o, n }); continue; }
      const open = x.findLastIndex(t => t.c === c && t.n === n);
      if (open >= 0 && !/[\s([{（「]/.test(p)) {
        const t = x[open]; x.splice(open).slice(1).forEach(escapeMark); if (n === 1) continue; const joined = isWordChar(charAt(t.i - 1)) || isWordChar(q);
        if (joined) { replace(t.i, n, n === 2 ? '#strong[' : '#strong[#emph['); replace(o, n, n === 2 ? ']' : ']]'); } else { replace(t.i, n, n === 2 ? '*' : '*_'); replace(o, n, n === 2 ? '*' : '_*'); } continue;
      }
      if (!/[\s.,;:!?)\]}/|、。，．）」』】]/.test(q) && !isWordChar(p)) { if (open >= 0) escapeMark(x.splice(open, 1)[0]); x.push({ i: o, n, c }); } else escapeMark({ i: o, n });
    }
  }
  flush();
}
// Quietly fix common slips before the text goes to Typst. Returns { text, toSource(offset) -> offset in the source }.
// Names of the parts that are not chapters, written without accents because the translation step looks for Vietnamese letters in the code
export const stripMarks = x => x.normalize('NFD').replace(/\p{M}/gu, '').replace(/\u0111/g, 'd').replace(/\u0110/g, 'D');
const UNNUMBERED = /^(?:loi (?:cam doan|cam on|noi dau)|tom tat(?: (?:do an|luan van|khoa luan|de tai))?|danh muc .+|tai lieu tham khao|declaration|acknowledge?ments?|abstract|summary|preface|list of .+|nomenclature|references|bibliography|謝辞|概要|要旨|論文要旨|はしかき|略語一覧|記号一覧|参考文献)$/i;
export function prepare(s, keys = [], { thesis = false, hasRefList = false } = {}) { // thesis: insert the contents before the first chapter and the reference list before the appendix, unless the author placed them
  // Full-width symbols typed with an IME: replaced one for one, so positions do not move
  const original = s;
  s = s.replace(/＠(?=[\p{L}\d_])/gu, (m, o) => keys.some(k => original.startsWith(k, o + 1)) ? '@' : m)
    .replace(/＃(?=(?:figs?|tbl|note|status|abstract|keywords|zu|hyo|youten|link|pagebreak|footnote|landscape|code|warning|appendix|references|img|unnumbered|nonum)\b)/g, '#').replace(/(#(?:figs?|status|link)\(\(?[ \t]*)[“”]([^“”"\n]*)[“”]/g, '$1"$2"').replace(/^＝+(?=[ 　])/gm, m => '='.repeat(m.length)).replace(/^(=+)　/gm, '$1 ')
    .replace(/(?<![\p{L}\p{N}＊])＊(?=\p{L})([^＊\n|｜$]*[\p{L}\p{N}])＊(?!＊)/gu, '*$1*'); // ＊bold＊. In 電圧＊電流＊時間 it means multiplication; ＊1 and 氏名＊ are note marks
  const edits = []; // [position, characters removed, text added]
  const isCJK = new RegExp(`[${CJK}]`, 'u');
  const fixMath = (t, from) => {
    const re = /"(?:\\.|[^"\\])*"|_([A-Za-z][A-Za-z0-9]+)(?![\w(.])|_([A-Za-z])(?=\()|(?<=[$\s([,=])(\+-)(?!>)/g;
    for (let m; (m = re.exec(t));) {
      if (m[1] && !KNOWN.has(m[1])) edits.push([from + m.index + 1, m[1].length, `"${m[1]}"`]);
      else if (m[2]) edits.push([from + m.index + 2, 0, ' ']);
      else if (m[3]) edits.push([from + m.index, 2, 'plus.minus' + (/\s/.test(t[m.index + 2] || '') ? '' : ' ')]); // ±
    }
  };
  // Characters that Typst drops or reads as a command: ~ @ < (see isPlainText), C:\a\b and \\server\folder (paths), file://… (becomes a comment)
  const segments = scanSource(s), isLabel = makeIsLabel(s, segments), code = statements(s, segments), URL = [...s.matchAll(/https?:\/\/[^\s"<>|]+/g)].map(m => [m.index, m.index + m[0].length]);
  const escaped = new Set(), replaced = [], escape = p => { if (!escaped.has(p)) { escaped.add(p); edits.push([p, 0, '\\']); } }, skipInCell = p => inRanges(URL, p) || replaced.some(([a, b]) => p >= a && p < b), skip = p => inRanges(segments.code, p) || inRanges(code, p) || skipInCell(p);
  const fixText = (t, from, inCell = false, code = []) => { // inCell: a table cell; code: the part inside a command's parentheses, when the cell has a command
    const paths = []; for (const m of t.matchAll(/(?<![\p{L}\d])[A-Za-z]:\\(?!u\{)[\p{L}\d][^\s"|)\]]*|(?<![^\s(（「])\\\\[\p{L}\d][^\s"|)\]\\]*\\[^\s"|)\]]*/gu)) { if (/[^\\]\\\\/.test(m[0])) continue; edits.push([from + m.index, m[0].length, escapeText(m[0])]); paths.push([m.index, m.index + m[0].length]); replaced.push([from + m.index, from + m.index + m[0].length]); }
    const skipAt = i => inCell ? skipInCell(from + i) || inRanges(code, from + i) : skip(from + i), mark = i => { if (!skipAt(i)) escape(from + i); };
    if (!inCell) for (const m of t.matchAll(/[ \t]*(?<!\\)<br\s*\/?>[ \t]*/gi)) if (!skipAt(m.index)) { edits.push([from + m.index, m[0].length, ' \\ ']); replaced.push([from + m.index, from + m.index + m[0].length]); } // line break, as in tables
    for (const m of t.matchAll(/(?<!\\)[~@<]/g)) if (isPlainText(s, from + m.index, keys, isLabel)) mark(m.index);
    for (const m of t.matchAll(/(?<!\\)\*\//g)) mark(m.index + 1); for (const m of t.matchAll(/\/[/*]/g)) if (!escaped.has(from + m.index)) mark(m.index + 1); // scanSource has already removed the comments, so here these are text
    for (const m of t.matchAll(/(?<!\\)\$/g)) mark(m.index); // $5
    for (const m of t.matchAll(/(?<![\\#])#+(?![\p{L}_"$([{#])/gu)) if (!/["$]/.test(s[from + m.index + m[0].length] || '') && (inCell || !/^#{1,6}[ \t]+\S/.test(t.slice(m.index)) || !/(?:^|\n)[ \t]*$/.test(s.slice(Math.max(0, from + m.index - 80), from + m.index)))) for (let k = 0; k < m[0].length; k++) mark(m.index + k); // CS#, #172. "# Title" at the start of a line is left for translateError, which explains how to write a heading
    return i => paths.some(([a, b]) => i >= a && i < b);
  };
  const fixKeys = (t, from, inCell, code) => { // @keyに → @key[]に
    const inPath = fixText(t, from, inCell, code);
    for (const [i, k] of findKeys(t, keys)) { const next = t[i + 1 + k.length]; if (!inPath(i) && next && isCJK.test(next)) edits.push([from + i + 1 + k.length, 0, '[]']); }
  };
  // What Japanese authors write at the start of a line, where Typst would join the lines: ・ is a bullet, ① ※ (1) get their own line, an indent of one full-width space starts a paragraph
  const fixLineStarts = (t, from) => {
    for (const m of t.matchAll(PARAGRAPH_MARK)) {
      const at = from + m.index; if (at && s[at - 1] !== '\n') continue; const before = at ? s.slice(s.lastIndexOf('\n', at - 2) + 1, at - 1) : ''; // the line right above
      if (m[2]) edits.push([at + m[1].length, m[0].length - m[1].length, '- ']);
      else if (m[3]) edits.push([at + m[1].length, 1, !before.trim() || /^\s*(?:=|[-+・]\s?)/.test(before) ? '' : '\n']);
      else if (before.trim() && !/^\s*=|\\\s*$|[[(]$/.test(before)) edits.push([at - 1, 0, '\n']);
    }
  };
  // Habits from Word and Markdown at the start of a line: • is a bullet; 1) 2) is a numbered list; a) b) and "Label: value" get one line each; =Title lacks a space; "/ 5" is not a definition
  const NUMBER_ITEM = /^[ \t]*\d{1,2}\)[ \t]+\S/, LETTER_ITEM = /^[ \t]*[a-z]\)[ \t]+\S/, LABEL_LINE = /^\p{L}[^:：.!?\n]{0,30}[:：][ \t　]*\S.{0,90}$/u;
  // Thesis: a declaration, an abstract or a list of abbreviations written as a normal heading is still not counted as a chapter
  const chapters = [...thesis ? s.matchAll(/^=[ \t]*(?=[^\s=])([^\n<]*?)[ \t]*(?=$|<[^\n]*$)/gm) : []].filter(m => segments.some(d => d.kind === 'text' && m.index >= d.from && m.index < d.to) && !skip(m.index)), frontMatter = chapters.filter(m => UNNUMBERED.test(stripMarks(m[1].trim()))), firstChapter = chapters.find(m => !frontMatter.includes(m))?.index;
  for (const m of frontMatter) edits.push([m.index, m[0].indexOf(m[1], 1), '#unnumbered['], [m.index + m[0].indexOf(m[1], 1) + m[1].length, 0, ']']);
  const fixHabits = (t, from) => {
    if (firstChapter >= from && firstChapter < from + t.length) edits.push([firstChapter, 0, '#start-body\n\n']);
    for (const m of t.matchAll(/(?<=^[ \t]*)#appendix(?=[ \t]*$)/gm)) edits.push([from + m.index, 9, (thesis && !hasRefList ? '#references ' : '') + '#start-appendix; #set heading(numbering: appendix-number)']);
    const lines = t.split('\n'); let at = from; const atLineStart = !from || s[from - 1] === '\n', neighbour = (i, re) => re.test(lines[i - 1] || '') && (i > 1 || atLineStart) || re.test(lines[i + 1] || '');
    lines.forEach((d, i) => {
      const a = at; at += d.length + 1; if (!i && !atLineStart || skip(a)) return; let m;
      if ((m = /^([ \t]*)[•‣◦▪●](?=[ \t　]*\S)[ \t　]*/.exec(d)) && (m[0][m[0].length - 1] !== '●' && neighbour(i, /^[ \t]*[•‣◦▪●]/) || /^[ \t]*[•‣◦▪]/.test(d))) edits.push([a + m[1].length, m[0].length - m[1].length, '- ']);
      else if (NUMBER_ITEM.test(d) && neighbour(i, NUMBER_ITEM)) edits.push([a + d.indexOf(')'), 1, '.']);
      else if (LETTER_ITEM.test(d) && i && LETTER_ITEM.test(lines[i - 1])) edits.push([a - 1, 0, ' \\']);
      else if ((m = /^=+(?=\p{Lu}\p{Ll})/u.exec(d))) edits.push([a + m[0].length, 0, ' ']);
      else if (/^[ \t]*\/[ \t]+[^:\n]*$/.test(d) && i + 1 < lines.length) escape(a + d.indexOf('/'));
    });
    // a paragraph made only of "Label: value" lines (To:, From:, Subject:) keeps its line breaks
    let start = atLineStart ? 0 : 1; at = from + (atLineStart ? 0 : lines[0].length + 1); for (let i = start; i <= lines.length; i++) if (i === lines.length || !lines[i].trim()) { const group = lines.slice(start, i), unfinished = i === lines.length && from + t.length < s.length; if (group.length > 1 && !unfinished && group.every(x => LABEL_LINE.test(x) && !/^\s*[-+=/•]|https?:|\\\s*$/.test(x))) { let p = at; for (const x of group.slice(0, -1)) { p += x.length; edits.push([p, 0, ' \\']); p++; } } at += group.reduce((n, x) => n + x.length + 1, 0) + (lines[i]?.length ?? 0) + 1; start = i + 1; }
  };
  // Japanese text right next to an inline equation: add the gap used between Japanese and Latin text, which Typst adds only between letters
  const JAPANESE = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u, GAP = '#h(.25em, weak: true)', spaceMath = (a, b) => { if (JAPANESE.test(s[a - 1] || '')) edits.push([a, 0, GAP]); if (JAPANESE.test(s[b] || '')) edits.push([b, 0, GAP]); };
  // A table cell is laid out on its own, so a mark opened in a cell must close in it: a lone $ ` [ ] is text
  // Colour symbols are in none of the app's fonts, so they would print as empty boxes
  const COLOR = { '🟢': '1a7f37', '🟡': 'd99a00', '🟠': 'd9730d', '🔴': 'c01c28', '🔵': '1d4ed8' }, fixEmoji = (t, from, skipAt = skip) => { for (const m of t.matchAll(/(✅|❌|❎|🟢|🟡|🟠|🔴|🔵)\ufe0f?|(?<=[⚠✔✖☑])\ufe0f/gu)) if (!skipAt(from + m.index)) edits.push([from + m.index, m[0].length, !m[1] ? '' : COLOR[m[1]] ? `#text(fill: rgb("#${COLOR[m[1]]}"))[●]` : m[1] === '✅' ? '☑' : '✗']); };
  const fixCell = (a, b) => {
    const pieces = []; let p = a;
    for (let again = true; again;) { again = false; const q = scanSource(s.slice(p, b)), g = p, code = q.code.map(([x, y]) => [x + g, y + g]);
      for (const d of q) { const x = s.slice(g + d.from, g + d.to), from = g + d.from, unclosed = d.kind === 'math' && (x.length < 2 || !x.endsWith('$')) || d.kind === 'raw' && (x.length < 2 || !x.endsWith('`'));
        if (unclosed) { escape(from); p = from + 1; again = p < b; break; }
        if (d.kind === 'math') { fixMath(x, from); if (!/^\$\s/.test(x)) spaceMath(from, from + x.length); } else if (d.kind === 'text') { fixKeys(x, from, true, code); pieces.push([from, from + x.length, code]); } } }
    const open = []; for (const [x, y, code] of pieces) for (let i = x; i < y; i++) { if (s[i] === '\\') { i++; continue; } if (inRanges(code, i)) continue; if (s[i] === '[') open.push(i); if (s[i] === ']' && open.pop() == null) escape(i); } open.forEach(escape);
    pairMarks(s, pieces.map(([x, y]) => [x, y]), { lo: a, hi: b, skip: i => skipInCell(i) || pieces.some(([,, code]) => inRanges(code, i)), escaped, escape, replace: (i, removed, x) => edits.push([i, removed, x]) });
  };
  for (const { kind, from, to } of segments) {
    const t = s.slice(from, to);
    if (kind === 'text') {
      fixKeys(t, from);
      // '=概要' lacks a space
      for (const m of t.matchAll(new RegExp(`^(=+)(?=[${CJK}])`, 'gmu'))) if (from + m.index === 0 || s[from + m.index - 1] === '\n') edits.push([from + m.index + m[1].length, 0, ' ']);
      // a line break between two Japanese characters: drop the space
      const re = new RegExp(`(?<=[${CJK}])[ \\t]*\\n[ \\t]*(?=[${CJK}])`, 'gu');
      for (let m; (m = re.exec(t));) {
        const prevLine = s.slice(s.lastIndexOf('\n', from + m.index - 1) + 1, from + m.index); if (LINE_MARK.test(t.slice(m.index + m[0].length))) continue;
        if (/^[ \t]+\S|^(?:[-+]|\d+\.)[ \t]/.test(prevLine) && /\n$/.test(m[0])) continue; // end of a bullet; a next line without an indent is a new paragraph
        if (/^\s*=+/.test(prevLine) || /^\s*\/ /.test(prevLine)) continue; // a heading must keep its line break
        edits.push([from + m.index, m[0].length, '/*\n*/']);
      }
      fixLineStarts(t, from); fixHabits(t, from); fixEmoji(t, from);
    } else if (kind === 'raw' && isTable(s, from)) {
      const fence = /^`+[^\n`]*\n?/.exec(t)[0].length, body = t.slice(fence).replace(/`+$/, ''); let p = from + fence; for (const x of body.split(/((?<!\\)[|\t]|\n)/)) { if (x && !/^[|\t\n]$/.test(x)) { fixCell(p, p + x.length); fixEmoji(x, p, skipInCell); } p += x.length; }
    } else if (kind === 'math') {
      fixMath(t, from); if (!/^\$\s/.test(t)) spaceMath(from, to);
    }
  }
  pairMarks(s, segments.filter(d => d.kind === 'text').map(d => [d.from, d.to]), { lo: 0, hi: s.length, wholeReport: true, skip, escaped, escape, replace: (i, removed, x) => edits.push([i, removed, x]) });
  // #link("…")[x]; y: Typst reads a ; right after a command as its end, so it would not print
  const { segmentAt, bracketEnd: bracketEnd } = makeBracketEnd(s, segments);
  if (/[)\]];/.test(s)) for (const m of s.matchAll(/(?<!\\)#[\p{L}_][\p{L}\d_-]*(?:\.[\p{L}_][\p{L}\d_-]*)*(?=[(\[])/gu)) { if (segmentAt(m.index)?.kind !== 'text') continue; let j = m.index + m[0].length; while (s[j] === '(' || s[j] === '[') j = bracketEnd(j); if (s[j] === ';') edits.push([j, 0, '\\']); }
  edits.sort((a, b) => a[0] - b[0]);
  let out = '', p = 0; const anchors = [];
  for (const [at, removed, added] of edits) { out += s.slice(p, at); anchors.push([out.length, at, added.length, removed]); out += added; p = at + removed; }
  out += s.slice(p);
  const toSource = o => { let r = o; for (const [a, at, len, removed] of anchors) { if (o < a) break; r = o < a + len ? at + Math.min(removed, o - a) : at + removed + (o - a - len); } return Math.max(0, Math.min(s.length, r)); };
  return { text: out, toSource };
}

// Remove commands and their arguments: #name(…)[…]. Returns [the rest, the […] parts that were removed]
function dropCommands(s, names) {
  const re = new RegExp(`#(?:${names})(?=[(\\[])`, 'g'), dropped = []; let out = '', p = 0;
  for (let m; (m = re.exec(s));) {
    let i = re.lastIndex; const start = i;
    while (s[i] === '(' || s[i] === '[') { let depth = 0; do { const c = s[i]; if (c === '\\') i++; else if (c === '"' && s[start] === '(') { i++; while (i < s.length && s[i] !== '"') i += s[i] === '\\' ? 2 : 1; } else if (s.startsWith('```', i)) { const j = s.indexOf('```', i + 3); i = j < 0 ? s.length : j + 2; } else if (c === '(' || c === '[') depth++; else if (c === ')' || c === ']') depth--; i++; } while (depth > 0 && i < s.length); }
    dropped.push(s.slice(start + 1, i - 1)); out += s.slice(p, m.index); p = re.lastIndex = i;
  }
  return [out + s.slice(p), dropped];
}
// Count the characters that will print (roughly), the way ISSCC counts: spaces included; title, figures and references left out
export function countChars(s, isRef = () => false) {
  s = scanSource(s).filter(d => d.kind !== 'comment').map(d => s.slice(d.from, d.to)).join('');
  const [body, abstracts] = dropCommands(dropCommands(s, 'figs?|tbl|zu|hyo|keywords|pagebreak')[0], 'abstract');
  const clean = x => x.replace(/^[=]+ .*$/gm, '').replace(/<[\p{L}\d_][\p{L}\d_\-.:]*>/gu, '').replace(/@([\p{L}\d_](?:[\p{L}\d_\-.:]*[\p{L}\d_\-])?)(\[\])?/gu, (_, k) => isRef(k) ? '[1]' : 'Fig. 1').replace(/\$([^$]*)\$/g, (_, m) => m.replace(/["\s]/g, '')).replace(/#\w+\(("[^"]*")?\)/g, '').replace(/#\w+(?=\[)|[*_\\]/g, '').replace(/\s+/g, ' ').trim();
  return { text: clean(body), abstract: clean(abstracts.join(' ')) };
}

// Labels defined in the report: [{ key, kind, name, pos }]
export function findLabels(s) {
  const out = [], segments = scanSource(s), isLabel = makeIsLabel(s, segments);
  for (const { kind, from, to } of segments) {
    if (kind !== 'text') continue;
    const re = /(?<!\\)<([\p{L}\d_][\p{L}\d_\-.:]*)>/gu, t = s.slice(from, to);
    for (let m; (m = re.exec(t));) {
      const at = from + m.index; if (inRanges(segments.code, at) || !isLabel(at, m[1])) continue; const lineStart = s.lastIndexOf('\n', at - 1) + 1; const line = s.slice(lineStart, at);
      let kind = 'nhãn', name = line.trim();
      const h = /^\s*(=+)\s+(.*)/.exec(line);
      if (h) { kind = 'mục'; name = h[2].trim(); }
      else {
        const before = s.slice(Math.max(0, at - 4000), at); const last = (...list) => Math.max(...list.map(x => before.lastIndexOf(x))), kn = last('#figs('), kz = Math.max(kn, last('#fig(', '#zu(')), kh = last('#tbl(', '#hyo('), km = last('#code('), kt = /\$\s*$/.test(before);
        if (kt) { kind = 'công thức'; const x = before.replace(/\$\s*$/, ''); name = x.slice(x.lastIndexOf('$') + 1).trim().slice(0, 60); }
        else if (km > Math.max(kz, kh)) { kind = 'mã nguồn'; name = /\[([^\]]*)\]/.exec(before.slice(km))?.[1] ?? ''; }
        else if (Math.max(kz, kh) >= 0) { kind = kz > kh ? 'hình' : 'bảng'; const cut = before.slice(Math.max(kz, kh)), m2 = [...cut.matchAll(/\[((?:[^\[\]]|\[[^\]]*\])*)\]/g)].at(kn > kh && kn === kz ? -1 : 0); name = m2 ? m2[1] : ''; }
      }
      out.push({ key: m[1], kind, name, pos: at });
    }
  }
  return out;
}
export function citations(s) { const r = new Set(); for (const [from, to] of keyRanges(s)) for (const m of s.slice(from, to).matchAll(/@([\p{L}\d_][\p{L}\d_\-.:]*)/gu)) r.add(m[1]); return [...r]; }
