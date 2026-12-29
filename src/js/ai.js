// Writing together with an AI chat (Copilot, ChatGPT…): build the prompt to copy, and read the reply that is pasted back. The app itself never uses the network.
import { latexToTypst } from './latex.js';
import { replaceKeys } from './scan.js';

const LANGUAGE_NAMES = { ja: 'Japanese', en: 'English', vi: 'Vietnamese' };
// Tasks for the AI: [instruction in English, does it return a block to paste]
export const TASKS = {
  write: ['Turn the notes in the text below into finished report paragraphs. Keep the section structure, labels, tables and figures. Replace comments (//) with text only where the notes give enough information.', true],
  edit: ['Improve wording, grammar and flow of the text below. Do not change the meaning, the numbers, the structure or the order.', true],
  shorten: ['Shorten the text below by about one third. Keep every number, conclusion, table, figure and label.', true],
  conclude: ['Write a short conclusion for the text below: the verdict first, then the two or three numbers that support it, then what remains open.', true],
  ja: ['Translate the text below into Japanese (である style). Keep commands, labels, references, equations and numbers unchanged. Translate captions and table cells.', true],
  en: ['Translate the text below into English. Keep commands, labels, references, equations and numbers unchanged. Translate captions and table cells.', true],
  vi: ['Translate the text below into Vietnamese. Keep commands, labels, references, equations and numbers unchanged. Translate captions and table cells.', true],
  review: ['Review the text below as a critical senior engineer. List, by section: claims without evidence, numbers that disagree with each other, missing conditions or units, and unclear sentences. Do not rewrite the text and do not return a code block.', false],
  other: ['', true],
};
// Keys of internal documents often contain a name or a document number: they are sent as noibo-1, noibo-2…, and changed back in the pasted reply
export function makeAliases(D, keys) {
  let prefix = 'internal-'; while (keys.some(k => k.startsWith(prefix))) prefix = 'x' + prefix;
  const aliasOf = new Map(D.refs.filter(r => r.type === 'internal').map((r, i) => [r.key, prefix + (i + 1)])), keyOf = new Map([...aliasOf].map(([a, b]) => [b, a]));
  return { name: k => aliasOf.get(k) ?? k, hide: s => { s = replaceKeys(s, keys, k => aliasOf.get(k) ?? k); for (const [a, b] of aliasOf) s = s.replaceAll(`<${a}>`, `<${b}>`); return s; }, show: s => { s = replaceKeys(s, [...keyOf.keys()], k => keyOf.get(k)); for (const [a, b] of keyOf) s = s.replaceAll(`<${a}>`, `<${b}>`); return s; } };
}
const fence = s => { let n = 4; while (s.includes('~'.repeat(n))) n++; return '~'.repeat(n); };

export function buildPrompt({ guide, task, extra, passage, whole, D, labels, alias }) {
  const rawPassage = passage; passage = alias.hide(passage); extra = alias.hide(extra);
  const [instruction, wantsBlock] = TASKS[task], r = fence(passage), figures = Object.keys(D.images), labelKeys = labels.map(x => x.key);
  const references = D.refs.filter(x => x.type !== 'internal' || rawPassage.includes('@' + x.key)).map(x => x.type === 'bib' ? `@${x.key}: ${(x.fields.title || '').replace(/[{}]/g, '')}` : x.type === 'web' ? `@${x.key}: web page` : `@${alias.name(x.key)}: internal document (details withheld)`); // names, keys and links of internal documents are not sent
  return [guide && guide.trim() + '\n\n---', '# Task', [instruction, extra].filter(Boolean).join('\n\n'), `Report language: ${LANGUAGE_NAMES[/^(ja|en|vi)$/.test(task) ? task : D.meta.lang]}.` + (wantsBlock ? ` Answer with one ${r}report code block.` : ''),
    figures.length && 'Figure files: ' + figures.join(', '), references.length && 'Reference keys:\n' + references.map(x => '- ' + x).join('\n'), !whole && labelKeys.length && 'Labels defined in the whole report: ' + labelKeys.join(', '),
    `# ${whole ? 'Whole report' : 'Selected part of the report'}`, `${r}report\n${passage}\n${r}`].filter(Boolean).join('\n\n') + '\n';
}
export const errorPrompt = (errors, passage, alias) => (passage = alias.hide(passage), `The report editor found errors in the text you wrote. Fix them and return the complete corrected text in one ${fence(passage)}report code block.\n\n${errors.map(x => `- line ${x.line}: ${alias.hide(x.original)}`).join('\n')}\n\n${fence(passage)}report\n${passage}\n${fence(passage)}\n`);

// ---------- reading the reply ----------
function codeBlock(s) { // the part inside the code block, when the whole reply was pasted
  const blocks = [...s.matchAll(/(?:^|\n)(~{3,}|`{4,})[^\n]*\n([\s\S]*?)\n\1[ \t]*(?=\n|$)/g)]; if (blocks.length) return blocks.map(m => m[2]).join('\n\n'); // the AI sometimes splits it into several blocks
  const m = /(?:^|\n)```(?:report|typst|typ|markdown|md|text|plaintext)[ \t]*\n([\s\S]*)\n```[ \t]*(?=\n|$)/.exec(s); if (m) return m[1];
  return s;
}
// Is a number at the start of a heading an ordinal (1. Intro, 1.1 Sub) or content (3 dB bandwidth, 2026 results)? It is an ordinal when the numbers follow each other
function areOrdinals(titles) {
  const N = titles.map(t => /^(\d+(?:\.\d+)*)(\.?)\s+\S/.exec(t)), numbered = N.filter(Boolean); if (!numbered.length) return false;
  const numbers = numbered.map(m => m[1].split('.').map(Number)), follows = (a, b) => b.length === a.length + 1 ? b.at(-1) === 1 && a.every((x, i) => x === b[i]) : b.length <= a.length && b.at(-1) === a[b.length - 1] + 1 && b.slice(0, -1).every((x, i) => x === a[i]);
  if (!numbers.every((x, i) => !i || follows(numbers[i - 1], x))) return false;
  return numbered.every(m => m[2] || m[1].includes('.')) && (numbered.length > 1 || !!numbered[0][2]) || numbered.length > 1 && numbered.length === N.length && numbers[0].every(x => x === 1);
}
// Which headings lose their number: a subheading may start with a number that is content (## 1. A, ### 3 dB…, ## 2. B), and the last heading may have no number
function headingsToStrip(titles) {
  if (areOrdinals(titles)) return titles.map(() => true);
  const N = titles.map(t => /^(\d+(?:\.\d+)*)(\.?)\s+\S/.exec(t)), topLevel = N.filter(m => m && m[2] && !m[1].includes('.')).map(m => +m[1]);
  if (topLevel.length < 2 || !topLevel.every((x, i) => !i || x === topLevel[i - 1] + 1)) return titles.map(() => false);
  let parent = 0, child = 0;
  return N.map(m => {
    if (!m) return false; const x = m[1].split('.').map(Number);
    if (x.length === 1) { if (!m[2]) return false; parent = x[0]; child = 0; return true; }
    if (x[0] !== parent || x[1] !== child && x[1] !== child + 1) return false; child = x[1]; return true;
  });
}
const IS_LATEX = /\\[A-Za-z{,;:!]|[_^]\{/;
// An equation already in Typst syntax inside a LaTeX report: it has "text", x_(k+1), or a symbol name without \
const IS_TYPST = /"|[_^]\(|(?<![\\A-Za-z])(?:sqrt|root|overline|integral|approx|times|infinity|plus|dot|frac|alpha|beta|gamma|delta|Delta|epsilon|zeta|theta|kappa|lambda|sigma|Sigma|omega|Omega|phi|psi|rho|tau|pi|mu|eta)(?![A-Za-z])/;
const isBalanced = s => { let d = 0; for (const c of s) { if (c === '[') d++; if (c === ']' && --d < 0) return false; } return !d; };
const DISPLAY = /(?<!\\)\\\[([\s\S]*?)\\\]|\$\$([\s\S]*?)\$\$/g, INLINE = /(?<!\\)\\\(([\s\S]*?)\\\)|(?<![\\$])\$(?!\s)([^$\n]+?)(?<!\s)\$(?!\$)/g; // equations on their own line, equations inside a line
// A report written in LaTeX: headings, lists, citations and numbered equations become the app's syntax (or Markdown, which the next step converts)
function latexText(s) {
  if (!/\\(?:(?:sub)*section|begin|textbf|textit|emph|cite[pt]?|eqref)\*?\{/.test(s)) return s; const group = '\\{((?:[^{}]|\\{(?:[^{}]|\\{[^{}]*\\})*\\})*)\\}', R = (commands, f, tail = '') => { const re = new RegExp('\\\\(?:' + commands + ')\\*?' + group + tail, 'g'); for (let i = 0; i < 4 && re.test(s); i++) { re.lastIndex = 0; s = s.replace(re, f); } };
  s = s.replace(/^[\s\S]*?\\begin\{document\}|\\end\{document\}[\s\S]*$/g, '').replace(/(?<!\\)%.*$/gm, '');
  s = s.replace(/\\begin\{(equation|align|gather|multline)(\*?)\}([\s\S]*?)\\end\{\1\2\}/g, (_, t, star, x) => { const n = /\\label\{([^}]*)\}/.exec(x)?.[1]; x = x.replace(/\\label\{[^}]*\}|\\nonumber/g, '').trim(); return `\n\\[${t === 'align' ? `\\begin{aligned}${x}\\end{aligned}` : x}\\]${n ? ` <${n}>` : ''}\n`; });
  s = s.replace(new RegExp('\\\\((?:sub)*)section\\*?' + group + '(?:\\s*\\\\label\\{([^}]*)\\})?', 'g'), (_, sub, t, n) => `\n${'='.repeat(sub.length / 3 + 1)} ${t}${n ? ` <${n}>` : ''}\n`);
  R('textbf', '**$1**'); R('textit|emph', '_$1_'); R('texttt', '`$1`'); R('underline', '#underline[$1]'); R('footnote', '#footnote[$1]');
  s = s.replace(/\\cite[pt]?(?:\[[^\]]*\])?\{([^}]*)\}/g, (_, k) => k.split(',').map(x => '@' + x.trim()).join(' ')).replace(/([\p{L}\d]?)[ ~]?\\(?:eq|auto|c|C)?ref\{([^}]*)\}/gu, (m, c, k) => c + (c || /^[ ~]/.test(m) ? ' ' : '') + '@' + k);
  const lists = []; s = s.split('\n').map(d => { let m; if ((m = /^\s*\\begin\{(itemize|enumerate)\}/.exec(d))) { lists.push(m[1] === 'itemize' ? '-' : '+'); d = d.slice(m[0].length).replace(/^\[[^\]]*\]/, ''); if (!d.trim()) return null; } if ((m = /^\s*\\end\{(?:itemize|enumerate)\}/.exec(d))) { lists.pop(); d = d.slice(m[0].length); return lists.length && !d.trim() ? null : d; } return d.replace(/^\s*\\item\s*/, () => '  '.repeat(Math.max(0, lists.length - 1)) + (lists.at(-1) || '-') + ' '); }).filter(d => d != null).join('\n');
  return s.replace(/\\([%&#_])/g, (_, c) => c === '%' || c === '&' ? c : '\\' + c).replace(/(?<=[\p{L}\d.)])~(?=\S)/gu, ' ').replace(/``(?!`)([^`\n]*?)''/g, '“$1”');
}
const HELD = /\u0001(\d+)\u0001/g;
// AIs tend to write Markdown and LaTeX: convert it to Report Lite syntax. Parts inside ``` … ``` and ` … ` stay as they are
export function parseReply(s, caption = 'Table', unknown = []) { // unknown: collects the LaTeX commands that were not understood
  s = latexText(codeBlock(s.replace(/\r\n?/g, '\n'))).replace(/^\n+|\s+$/g, '');
  const held = [], hold = x => `\u0001${held.push(x) - 1}\u0001`, restore = s => s.replace(HELD, (_, i) => held[i]);
  const notes = {}; s = s.replace(/```[\s\S]*?```/g, hold).replace(/^\[\^([^\]\s]+)\]:[ \t]*(.*(?:\n[ \t]+\S.*)*)\n?/gm, (m, k, x) => isBalanced(x) ? (notes[k] = x.replace(/\s*\n\s*/g, ' ').trim(), '') : m).replace(/[ \t]*\[\^([^\]\s]+)\](?!:)/g, (m, k) => notes[k] ? `#footnote[${notes[k]}]` : m); // footnotes [^1]
  s = s.replace(/`[^`\n]+`/g, hold);
  s = s.replace(/(?<=\|)([ \t]*<br\s*\/?>)+|(<br\s*\/?>[ \t]*)+(?=\|)/gi, '').replace(/[ \t]*<br\s*\/?>[ \t]*/gi, ' \\ '); // <br> is a label in Typst: it vanishes and the two words stick together
  const powers = s => s.replace(/(×\s?10)\^(?:\{([-−+]?\d+)\}|([-−+]?\d+))/g, '$1#super[$2$3]'); // 1.0×10^5 typed as plain text
  // Converted equations are put away so that the marks * _ [ | inside them are not read as Markdown. When the report uses LaTeX, $kT$ and $GBW$ are LaTeX too
  const allLatex = s.search(DISPLAY) >= 0 || [...s.matchAll(INLINE)].some(m => m[1] != null || IS_LATEX.test(m[2]));
  const toMath = s => { if (!IS_LATEX.test(s) && (!allLatex || IS_TYPST.test(s))) return s.trim(); const k = latexToTypst(s); unknown.push(...k.unknown.filter(x => !unknown.includes(x))); return k.typst; };
  s = s.replace(DISPLAY, (_, a, b) => hold(`$ ${toMath(a ?? b).replace(/\s*\n\s*/g, ' ')} $`)).replace(INLINE, (_, a, b) => hold(`$${toMath(a ?? b)}$`));
  const hasHeadings = /^=+ /m.test(s), isMarkdown = !hasHeadings && /(?<!\\)\*\*\S/.test(s); // in a report written in Markdown *one star* is italic; in a Report Lite report it is bold
  const headings = [...s.matchAll(/^(#{1,6}) +(\S.*)/gm)], stripNumber = headingsToStrip(headings.map(m => m[2])), shift = headings.length && !hasHeadings ? Math.min(...headings.map(m => m[1].length)) - 1 : 0; let index = 0;
  s = s.replace(/^(#{1,6}) +(\S.*?) *#*$/gm, (_, d, t) => '='.repeat(d.length - shift) + ' ' + (stripNumber[index++] ? t.replace(/^\d+(?:\.\d+)*\.?\s+/, '') : t))
    .replace(/^> ?.*(?:\n> ?.*)*/gm, x => { const y = x.replace(/^> ?/gm, '').replace(/^\[!\w+\]\s*/, '').trim(); return y && isBalanced(y.replace(HELD, '')) ? `#note[${y}]` : x; });
  if (isMarkdown) s = s.replace(/(?<!\\)\*\*\*(?=\S)([^*\n]+?)(?<=\S)\*\*\*/g, '**_$1_**').replace(/(?<![*\\\p{L}\d])\*(?![*\s])([^*\n]+?)\*(?=\*\*(?!\*))/gu, '_$1_').replace(/(?<![*\\])\*\*\*(?=\S)([^*\n]+?)\*(?!\*)/g, '**_$1_').replace(/(?<![*\\\p{L}\d])\*(?![*\s])([^*\n]+?)(?<![\s\\])\*(?![*\p{L}\d])/gu, '_$1_');
  const joins = c => /[\p{L}\d]/u.test(c || '') && !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(c); // Typst does not treat a * in the middle of a word as bold
  const bold = (m, a, o, whole) => joins(whole[o - 1]) && joins(a[0]) || joins(whole[o + m.length]) && joins(a.at(-1)) ? `#strong[${a}]` : `*${a}*`;
  s = s.replace(/(?<!\\)\*\*(?=\S)([^\n]+?)(?<=\S)\*\*/g, bold).replace(/(?<![\w\\])__(?=\S)([^\n]+?)(?<=\S)__(?!\w)/g, '*$1*')
    .replace(/(?<!["!#\w\]])\[([^\]\n]+)\]\((https?:\/\/(?:[^\s()]|\([^\s()]*\))+)\)/g, '#link("$2")[$1]').replace(/^(\s*)\* +(?=\S)/gm, '$1- ').replace(/^(\s*)\d{1,2}[.)] +(?=\S)/gm, '$1+ ').replace(/^ *(?:-{3,}|\*{3,}|_{3,}) *$\n?/gm, '')
    .replace(/(?:^[ *_]*(?:Table|表|B\u1ea3ng)[ \u3000]*(?:[A-Z]?\d+(?:[.-]\d+)*[a-z]?(?![\p{L}\d]))?[ \u3000.:：*_\-]*(.*?) *\n+)?((?:^\|.*\|[ \t]*\n)(?:^\|[ \t:|\-]+\|[ \t]*\n)(?:^\|.*\|[ \t]*(?:\n|$))*)/gmu, (_, name, b) => {
      for (const c of '*_') if (name?.endsWith(c) && name.split(c).length % 2 === 0) name = name.slice(0, -1); // **Table 1: Name**
      const cells = x => { const y = x.trim().slice(1, -1).trimEnd().replace(HELD, (_, i) => held[i].replace(/\\?\|/g, '\\|')), z = y.trimStart(); return z.startsWith('|') ? ' ' + z : z; }; // empty first cell: keep the leading space so it does not look like | a | b |
      return `#tbl([${name?.trim() || caption}], \`\`\`\n${b.trim().split('\n').filter((x, i) => i !== 1).map(cells).join('\n')}\n\`\`\`)\n`;
    });
  return restore(powers(s)).replace(/\n{3,}/g, '\n\n').trim();
}
