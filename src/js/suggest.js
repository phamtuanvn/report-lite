// What to suggest at the cursor: symbols already used in the report, arguments of a command, things that can be inserted on an empty line
import { scanSource, isTable } from './scan.js';

const NOT_SYMBOLS = new Set(['sum', 'product', 'integral', 'lim', 'log', 'max', 'min', 'sup', 'inf']); // sum_k: k is a running index, not part of a symbol name
const SYMBOL = /"[^"]*"|(?<![\w.])([A-Za-z]+(?:\.[a-z]+)*)_(?:"([^"\n]+)"|([A-Za-z0-9]+))(?![\w"])/g;
// Symbols with a subscript in the equations of the report, the most used first: [{ key: V_out, insert: V_"out", base, sub, count }]
// open: the $ that opens the equation being typed, pos: where the word being typed starts. That equation usually has no closing $ yet, so the parts before and after it are scanned separately
export function usedSymbols(s, open, pos) {
  const found = new Map(), collect = t => { for (const [, base, quoted, bare] of t.matchAll(SYMBOL)) {
    if (!base || NOT_SYMBOLS.has(base)) continue;
    const sub = quoted ?? bare, key = quoted != null && !/^[A-Za-z0-9]{2,}$/.test(quoted) ? `${base}_"${quoted}"` : `${base}_${sub}`, x = found.get(key) || { key, base, sub, count: 0, quoted: 0 }; x.count++; if (quoted != null) x.quoted++; found.set(key, x); // V_"n" (upright) is not the same as V_n (italic)
  } };
  const collectAll = t => { for (const { kind, from, to } of scanSource(t)) if (kind === 'math') collect(t.slice(from, to)); else if (kind === 'raw' && isTable(t, from)) for (const [m] of t.slice(from, to).matchAll(/\$[^$\n]*\$/g)) collect(m); };
  const end = s.indexOf('\n\n', pos); collectAll(s.slice(0, open)); collect(s.slice(open + 1, pos)); if (end >= 0) collectAll(s.slice(end));
  return [...found.values()].sort((a, b) => b.count - a.count).map(({ quoted, ...x }) => ({ ...x, insert: quoted * 2 > x.count ? `${x.base}_"${x.sub}"` : x.key }));
}

// The cursor is inside the parentheses of #fig, #figs, #tbl or #status: { command, kind: 'string', from } inside the string of a figure name or a verdict,
// { command, kind: 'option', from, complete, given } where an option can be typed. complete: all required parts are there, given: options already written
export function commandAt(s, pos) {
  const start = Math.max(0, pos - 4000), matches = [...s.slice(start, pos).matchAll(/[#＃](figs?|tbl|status|zu|hyo)\(/g)].reverse();
  for (const m of matches) {
    const command = { zu: 'fig', hyo: 'tbl' }[m[1]] || m[1], stack = ['(']; let i = start + m.index + m[0].length, argStart = i, complete = false; // argStart: start of the argument being typed
    const given = [];
    for (; i < pos && stack.length; i++) {
      const c = s[i], inside = stack.at(-1);
      if (c === '\\') { i++; continue; }
      if (s.startsWith('```', i)) { const j = s.indexOf('```', i + 3); if (j < 0 || j + 3 > pos) return null; i = j + 2; if (command === 'tbl' && stack.length === 1) complete = true; continue; }
      if (c === '"' && inside === '(') {
        let j = i + 1; while (j < pos && s[j] !== '"') j += s[j] === '\\' ? 2 : 1;
        if (j >= pos) return command !== 'tbl' && !s.slice(argStart, i).trim() && (command === 'figs' || stack.length === 1 && argStart === start + m.index + m[0].length) ? { command, kind: 'string', from: i + 1 } : null;
        i = j; continue;
      }
      if (c === '(' || c === '[') { stack.push(c); argStart = i + 1; }
      else if (c === (inside === '(' ? ')' : ']')) { stack.pop(); if (c === ']' && stack.length === 1 && command !== 'tbl') complete = true; }
      else if (c === ',' && inside === '(') { argStart = i + 1; }
      else if (c === ':' && stack.length === 1) given.push(s.slice(argStart, i).trim());
    }
    if (!stack.length) continue;
    const typed = /^\s*([a-z]*)$/.exec(s.slice(argStart, pos)); if (stack.length > 1 || command === 'status' || !typed || argStart === start + m.index + m[0].length) return null;
    return { command, kind: 'option', from: pos - typed[1].length, complete, given };
  }
  return null;
}
export const OPTIONS = {
  fig: [['w', '60%', 'w: ${60%}'], ['h', '95mm', 'h: ${60mm}'], ['float', 'true', 'float: true'], ['wide', 'true', 'wide: true']],
  figs: [['cols', '2', 'cols: ${2}'], ['w', '100%', 'w: ${80%}'], ['h', '95mm', 'h: ${60mm}'], ['float', 'true', 'float: true'], ['wide', 'true', 'wide: true']],
  tbl: [['cols', '(auto, 1fr)', 'cols: (${auto, 1fr})'], ['header', '2, false', 'header: ${2}'], ['mark', 'true', 'mark: true'], ['align', '"lcr"', 'align: "${lcr}"'], ['wide', 'true', 'wide: true']],
};
export const VERDICTS = ['GO', 'NO-GO', 'Conditional', 'PASS', 'FAIL', 'TBD', '合格', '不合格'];

export const foldAccents = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').normalize('NFC').toLowerCase().replace(/\u0111/g, 'd');
// The line holds only the cursor, or a few letters typed to search: { from, filter }
export function insertLine(s, pos) {
  const m = /(?:^|\n)[ \t]*([\p{L}\p{M} ]{0,24})$/u.exec(s.slice(Math.max(0, pos - 60), pos)); if (!m || !/^[ \t]*(?:\n|$)/.test(s.slice(pos))) return null;
  if (pos > 60 && m.index === 0 && s[pos - 60] !== '\n') return null; // the line is longer than the part that was cut out
  if (scanSource(s).some(d => d.kind !== 'text' && pos > d.from && pos < d.to) || inParens(s, pos)) return null;
  return { from: pos - m[1].length, filter: m[1].trim() };
}
const inParens = (s, pos) => { const m = [...s.slice(Math.max(0, pos - 4000), pos).matchAll(/[#＃]\w+\(/g)].at(-1); if (!m) return false; let d = 0; for (const c of s.slice(Math.max(0, pos - 4000) + m.index, pos).replace(/```[\s\S]*?```|"[^"\n]*"|\[[^\[\]]*\]/g, '')) { if (c === '(') d++; if (c === ')' && !--d) return false; } return d > 0; };
