// Point out mistakes in the author's own text: LaTeX equations, Markdown headings, missing figures and names, broken table cells. Touches neither the interface nor the engine
import { scanSource, isTable, stripMarks } from './scan.js';
import { latexToTypst } from './latex.js';

const LATEX = /\\(?!u\{)[A-Za-z]{2,}|[_^]\{/;
// Equations written the LaTeX way: Typst reads \beta as "b" then "eta" and prints it wrong without a word
export function latexMath(s) {
  const out = [], add = (from, to) => { const t = s.slice(from, to); if (!t.endsWith('$') || t.length < 3 || !LATEX.test(t.replace(/"[^"]*"/g, ''))) return; const display = /^\$\s[\s\S]*\s\$$/.test(t), k = latexToTypst(t.slice(1, -1).trim()).typst.replace(/\s*\n\s*/g, ' ');
    out.push({ from, to, message: 'Công thức này viết kiểu LaTeX nên in ra sai', original: 'LaTeX inside $...$: use Typst math syntax', severity: 'warning', fix: { label: 'Đổi sang cú pháp của tool', insert: display ? `$ ${k} $` : `$${k}$` }, where: '' }); };
  for (const { kind, from, to } of scanSource(s)) if (kind === 'math') add(from, to); else if (kind === 'raw' && isTable(s, from)) for (const m of s.slice(from, to).matchAll(/(?<!\\)\$[^$\n|]*\$/g)) add(from + m.index, from + m.index + m[0].length);
  return out;
}

// Translated errors (translateError in model.js) → a sentence about what the author just typed, when the text tells more than Typst does
export function clarifyErrors(errors, s) {
  const tex = latexMath(s), inTex = x => x.from != null && tex.find(t => x.from >= t.from && x.from <= t.to); for (const x of errors) { const t = inTex(x); if (t) t.severity = 'error'; }
  const out = errors.filter(x => !inTex(x)).map(x => {
    if (x.from == null) return x; const lineStart = s.lastIndexOf('\n', x.from - 1) + 1, line = s.slice(lineStart, (s.indexOf('\n', x.from) + 1 || s.length + 1) - 1), c = s[x.from]; let m;
    if ((m = /^\s*(#{1,6})[ \t]+\S/.exec(line))) { const from = lineStart + line.indexOf('#'); return { ...x, from, to: from + m[1].length, message: 'Tiêu đề mục viết bằng dấu =, không phải dấu #', fix: { label: 'Đổi thành =', insert: '='.repeat(m[1].length) } }; }
    if (/^\s*#(?:include|define|if|ifdef|ifndef|endif|pragma)\b/.test(line) && !/\[|\{/.test(line)) return { ...x, message: 'Dòng này giống mã nguồn. Đặt cả đoạn mã giữa hai dòng ```', fix: null };
    if (/unclosed delimiter/.test(x.original) && /[[({*_]/.test(c || '')) return { ...x, to: x.from + 1, message: `Dấu ${c} này chưa có dấu đóng`, fix: /[[*_]/.test(c) ? { label: `Đổi thành \\${c}`, insert: '\\' + c } : null };
    if (/unclosed raw text/.test(x.original) && c === '`' && !s.startsWith('```', x.from)) return { ...x, to: x.from + 1, fix: { label: 'Đổi thành \\`', insert: '\\`' } };
    if (/unexpected closing/.test(x.original) && c === ']') return { ...x, to: x.from + 1, fix: { label: 'Đổi thành \\]', insert: '\\]' } };
    if ((m = /unknown variable: ([\p{L}_][\p{L}\d_-]*)/u.exec(x.original)) && s[x.from - 1] === '#' && s.startsWith(m[1], x.from)) return { ...x, from: x.from - 1, to: x.from + m[1].length, fix: { label: `Đổi thành \\#${m[1]}`, insert: `\\#${m[1]}` } };
    return x;
  });
  const seen = new Set(); return [...out, ...tex].filter(x => { const k = x.from == null ? x.message : x.from + x.message; return !seen.has(k) && seen.add(k); });
}

const decode = x => { try { return decodeURIComponent(x); } catch { return x; } }, flatten = x => x.toLowerCase().replace(/[^\p{L}\d]/gu, '');
// The preview draws a red box in place of missing figures and names (rl-figure:, rl-missing: in template.typ) so the rest still shows. keys: the names that exist
export function missingInText(targets, s, keys) {
  const out = []; for (const target of new Set(targets)) {
    const m = /^rl-(figure|missing):([\s\S]+)$/.exec(target || ''); if (!m) continue; const name = decode(m[2]), isFigure = m[1] === 'figure', needles = isFigure ? [`"${name}"`, `“${name}”`] : ['@' + name, '＠' + name], comments = scanSource(s).filter(d => d.kind === 'comment');
    const message = isFigure ? `Chưa có hình “${name}”. Kéo file vào trang` : keys.includes(name) ? `Tên “${name}” đang dùng cho nhiều chỗ, đổi một chỗ` : `Không có hình, bảng, công thức hay tài liệu nào tên “${name}”`, duplicate = !isFigure && keys.includes(name), near = !isFigure && !duplicate && keys.find(k => flatten(k) === flatten(name)), original = isFigure ? `figure file not found: ${name}` : `label <${name}> does not exist`; let found = false;
    for (const t of needles) for (let i = s.indexOf(t); i >= 0; i = s.indexOf(t, i + 1)) { if (comments.some(d => i >= d.from && i < d.to) || !isFigure && /^[\p{L}\d_-]/u.test(s.slice(i + t.length))) continue; found = true; out.push({ from: i, to: i + t.length, message, original, severity: 'error', fix: isFigure || duplicate ? null : near ? { name: `Đổi thành @${near}`, insert: '@' + near } : { name: `Đổi thành \\@${name}`, insert: '\\@' + name }, where: '' }); }
    if (!found) out.push({ from: null, to: null, message, original, severity: 'error', fix: null, where: '' });
  }
  return out.sort((a, b) => (a.from ?? 1e9) - (b.from ?? 1e9));
}

// The cells of every table: { from, to, text, table, row, column }, counted from 1
export function tableCells(s) {
  const out = []; let table = 0;
  for (const { kind, from, to } of scanSource(s)) {
    if (kind !== 'raw' || !isTable(s, from)) continue; table++; const t = s.slice(from, to), fence = /^`+[^\n`]*\n?/.exec(t)[0].length; let p = from + fence, row = 0;
    for (const d of t.slice(fence).replace(/`+$/, '').split('\n')) { if (d.trim()) { row++; let q = p, column = 0; const md = /^\|.*\|\s*$/.test(d); for (const x of d.split(/((?<!\\)[|\t])/)) { if (/^[|\t]$/.test(x)) { q += 1; continue; } if (!(md && !x.trim() && !column)) column++; const c = x.trim(); if (c) { const a = q + x.indexOf(c); out.push({ from: a, to: a + c.length, text: c, table, row, column }); } q += x.length; } } p += d.length + 1; }
  }
  return out;
}
// One cell per line in a small trial report: a line that fails means that cell fails. Line 0 is the preamble
export const cellTrial = cells => `#import "/links.typ": boxed; #show ref: it => []; #set text(font: "Tinos"); #show math.equation: set text(font: "TeX Gyre Termes Math"); #let o = eval.with(mode: "markup", scope: (boxed: boxed, img: (..x) => []))\n` + cells.map(o => `#o(${JSON.stringify(o.text.replace(/[ \t]*<br\s*\/?>[ \t]*/gi, ' \\ '))})`).join('\n');
export const brokenCell = (error, cells) => { const m = /^(\d+):/.exec(error?.range || ''); return m ? cells[+m[1] - 1] ?? null : null; };

// Before sending: things that are easy to forget. Only reminders, nothing is blocked. Returns [{ text, from }]
export function checkReport(D, labels, defaults = []) { // defaults: captions the app filled in by itself
  const s = D.text, segments = scanSource(s), textSegments = segments.filter(d => d.kind === 'text' || d.kind === 'raw' && isTable(s, d.from)), out = [];
  if (!D.meta.title.trim()) out.push({ text: 'Chưa có tiêu đề', from: null }); if (!D.meta.author.trim() && D.meta.layout !== 'isscc') out.push({ text: 'Chưa có tên người viết', from: null });
  for (const label of labels) if (['hình', 'bảng'].includes(label.kind) && !s.includes('@' + label.key) && !s.includes('＠' + label.key)) out.push({ text: `Chưa chỗ nào trong bài nhắc tới “${label.name || label.key}”`, from: label.pos });
  for (const d of textSegments) for (const m of s.slice(d.from, d.to).matchAll(/(?<![\p{L}\d])(?:TBD|TODO|FIXME|XXX)(?![\p{L}\d])/gu)) out.push({ text: `Còn chỗ để ${m[0]}`, from: d.from + m.index });
  for (const m of s.matchAll(/#(?:fig|zu)\("[^"\n]*",\s*\[([^\]\n]*)\]/g)) if ((!m[1].trim() || defaults.includes(m[1].trim())) && segments.find(d => m.index >= d.from && m.index < d.to)?.kind === 'text') out.push({ text: 'Hình chưa có chú thích', from: m.index });
  for (const d of segments) if (d.kind === 'text') for (const m of s.slice(d.from, d.to).matchAll(/^=+[ \t　]*(\S.*)/gm)) { const name = m[1].slice(0, 40), from = d.from + m.index;
    if ((!from || s[from - 1] === '\n') && /^(?:(?:chuong|chapter|phu luc|appendix)\s+(?:\d+|[A-Z])(?![\p{L}\d])|第 ?\d+ ?章|\d+(?:\.\d+)+\.?\s|\d+\.\s)/iu.test(stripMarks(name))) out.push({ text: `Tiêu đề “${name}” có gõ sẵn số, nên số in ra hai lần`, from }); }
  { const tables = Map.groupBy(tableCells(s), o => o.table); for (const [, cells] of tables) { const width = h => Math.max(0, ...cells.filter(o => o.row === h).map(o => o.column)), n = width(1); for (const h of new Set(cells.map(o => o.row))) if (h > 1 && width(h) > n) { out.push({ text: `Bảng ${cells[0].table}, hàng ${h} có nhiều ô hơn hàng đầu. Dấu | là chữ trong ô thì gõ \\|`, from: cells.find(o => o.row === h).from }); break; } } }
  return out.sort((a, b) => (a.from ?? -1) - (b.from ?? -1));
}
// Number of words (Han and Japanese characters count one each) in the text, without equations, code and comments
export function countWords(s) {
  const t = scanSource(s).filter(d => d.kind === 'text').map(d => s.slice(d.from, d.to)).join(' ').replace(/#[\p{L}_][\p{L}\d_-]*|<[\p{L}\d_][^<>\s]*>|@[\p{L}\d_\-.:]+/gu, ' '), japanese = t.match(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/gu)?.length || 0;
  return japanese + (t.replace(/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]/gu, ' ').match(/[\p{L}\d][\p{L}\p{M}\d.,'’%-]*/gu)?.length || 0);
}

// What was just pasted: 'code' (source code), 'md' (Markdown or LaTeX), '' (plain text, or already in the app's syntax)
export function pasteKind(s) {
  const lines = s.split('\n').filter(x => x.trim()); if (/^=+ \S|#(?:figs?|tbl|note|status|zu|hyo)[([]/m.test(s)) return '';
  const codeLines = lines.filter(x => /^\s*(?:import\s+[\w{*"'.]|from\s+[\w.]+\s+import|def\s+\w+\(|class\s+\w+|#include\b|#define\b|(?:static |const |unsigned )*(?:void|int|char|float|double|bool|uint\d+_t)\s+[\w*]+|return\b|module\s+\w+|always\b|assign\s|end(?:module)?$|\}|\{)|[;{]\s*$/.test(x)).length;
  if (codeLines >= 2 && codeLines * 4 >= lines.length && !/^```/m.test(s) && !/\\(?:section|begin)\b/.test(s)) return 'code';
  return /^#{1,6} +\S/m.test(s) || /(?<![\\*\w])\*\*[^\s*][^*\n]*\*\*/.test(s) || /^\|.+\|[ \t]*\n\|[ \t:|-]+\|/m.test(s) || /^```/m.test(s) || /(?<!\\)\\[([](?=[^\n]*\\|\s*\n)/.test(s) || /\$\$/.test(s) || /\\(?:(?:sub)*section|begin|textbf|textit|emph|cite[pt]?|frac|eqref)\*?\{/.test(s) || /(?<![#"\]])\[[^\]\n]+\]\(https?:/.test(s) || /\$[^$\n]*(?:\\[A-Za-z]{2,}|[_^]\{)[^$\n]*\$/.test(s) ? 'md' : '';
}
