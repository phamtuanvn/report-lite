// Text copied from Word, Google Docs or LibreOffice: HTML on the clipboard → the syntax of the report. Keeps headings, paragraphs, bold, italic, sub- and superscripts, lists, links and tables
import { escapeText, IS_UNIT } from './scan.js';
import { hasTwoHeaderRows, headerOption } from './table.js';

const FROM_WORD_PROCESSOR = /schemas-microsoft-com:office:word|class="?Mso|docs-internal-guid|name="?generator"? content="LibreOffice/i, BLOCK = /^(P|H[1-6]|LI|UL|OL|DIV|TABLE|BODY|SECTION|BLOCKQUOTE|PRE|DL|DD|DT)$/;
const squeeze = s => s.replace(/[\s\u00a0]+/g, ' ');

// The runs of text in one block, each in a single style: { t, b, i, v: '' | 'sub' | 'super', link }
function runs(node, counts) {
  const out = [], walk = (n, k) => {
    if (n.nodeType === 3) { out.push({ ...k, t: squeeze(n.data) }); return; } if (n.nodeType !== 1) return;
    if (n.tagName === 'BR') { out.push({ ...k, t: '\n' }); return; } if (n.tagName === 'IMG') { counts.figures++; return; } if (/^(TABLE|STYLE|SCRIPT)$/.test(n.tagName)) return;
    const st = n.getAttribute('style') || '', x = { ...k }; if (/mso-list:\s*Ignore/i.test(st)) return; // the number or bullet at the start of the line, written by Word itself
    const w = /font-weight:\s*(\w+)/i.exec(st)?.[1], f = /font-style:\s*(\w+)/i.exec(st)?.[1], va = /vertical-align:\s*(\w+)/i.exec(st)?.[1];
    if (/^(B|STRONG)$/.test(n.tagName)) x.b = true; if (/^(I|EM)$/.test(n.tagName)) x.i = true; if (w) x.b = w === 'bold' || +w >= 600; if (f) x.i = f === 'italic';
    if (n.tagName === 'SUB' || va === 'sub') x.v = 'sub'; if (n.tagName === 'SUP' || va === 'super') x.v = 'super'; if (n.tagName === 'A' && /^(https?|mailto):/i.test(n.getAttribute('href') || '')) x.link = n.getAttribute('href');
    for (const c of n.childNodes) walk(c, x);
  };
  for (const c of node.childNodes) if (!BLOCK.test(c.tagName || '')) walk(c, { b: false, i: false, v: '', link: '' });
  return out;
}
const ENDS_WORD = /[\p{L}\p{N}]$/u, STARTS_WORD = /^[\p{L}\p{N}]/u;
function runsToSource(runs, { isHeading = false, inCell = false } = {}) { // isHeading: a heading, drop bold and italic; inCell: a table cell
  const merged = []; for (const m of runs) { const c = merged.at(-1), x = isHeading ? { ...m, b: false, i: false } : m; if (c && c.b === x.b && c.i === x.i && c.v === x.v && c.link === x.link) c.t += x.t; else merged.push({ ...x }); }
  let out = ''; const whole = merged.map(x => x.t).join('');
  if (!whole.trim()) return '';
  merged.forEach((x, n) => {
    const [, a, middle, z] = /^(\s*)([\s\S]*?)(\s*)$/.exec(x.t.replace(/ *\n */g, '\n')), breaks = s => s.replace(/\n/g, inCell ? '<br>' : ' \\\n'); if (!middle) { out += breaks(a); return; }
    const escaped = out ? escapeText('x' + middle).slice(1) : escapeText(middle); let t = breaks(inCell ? escaped.replace(/\|/g, '\\|') : escaped); // - = 1. only mean something at the start of a line
    if (x.v) t = `#${x.v}[${t}]`;
    const joined = !a && ENDS_WORD.test(out) || !z && STARTS_WORD.test(merged[n + 1]?.t || ''); if (x.i) t = joined ? `#emph[${t}]` : `_${t}_`; if (x.b) t = joined ? `#strong[${t}]` : `*${t}*`; if (x.link) t = `#link("${x.link.replace(/"/g, '%22')}")[${t}]`;
    out += breaks(a) + t + breaks(z);
  });
  return out.replace(/ {2,}/g, ' ').trim().replace(/^(?:<br>)+|(?:<br>)+$|(?: ?\\\n?)+$/g, m => /\\/.test(m) && /\\\S/.test(m) ? m : '');
}
// Merged cells become empty cells, as Excel copies them
function rowsOf(table, textOf) {
  const grid = []; [...table.rows].forEach((r, y) => { let x = 0; grid[y] ??= []; for (const c of r.cells) { while (grid[y][x] != null) x++; for (let j = 0; j < Math.min(c.rowSpan || 1, table.rows.length - y); j++) for (let i = 0; i < c.colSpan; i++) (grid[y + j] ??= [])[x + i] = j || i ? '' : textOf(c); x += c.colSpan; } });
  const n = Math.max(0, ...grid.map(r => r.length)); return grid.map(r => Array.from({ length: n }, (_, i) => r[i] ?? ''));
}
const plainText = c => { const p = [...c.querySelectorAll('p, li')]; return (p.length ? p : [c]).map(x => squeeze(x.textContent).trim()).filter(Boolean).join('<br>'); };
const TABLE_NAME = /^(?:B\p{L}ng|Table|表)\s*[\d.\-]*\d\s*[:.．：]?\s*/iu; // B\p{L}ng: the Vietnamese word for table, written this way so the translation step does not take it for interface text

// Returns null when it does not come from a word processor; { table } when there is only one table (columns separated by Tabs); otherwise { text, skippedFigures }
export function fromWord(html, { tableName, newKey }) {
  if (!html || !FROM_WORD_PROCESSOR.test(html) || /office:excel|content="?Excel/i.test(html)) return null;
  const body = new DOMParser().parseFromString(html, 'text/html').body, counts = { figures: 0 }, blocks = []; let tableCount = 0; // blocks: [{ kind, text }]
  const tables = [...body.querySelectorAll('table')].filter(b => !b.parentElement.closest('table')), outside = body.cloneNode(true); outside.querySelectorAll('table, style').forEach(x => x.remove());
  if (tables.length === 1 && !outside.textContent.trim()) return { table: rowsOf(tables[0], plainText).map(r => r.join('\t')).join('\n') };
  const add = (kind, text) => { if (text) blocks.push({ kind, text }); };
  const cellSource = c => { const p = [...c.querySelectorAll('p, li')].filter(x => x.closest('td, th') === c); return (p.length ? p : [c]).map(x => runsToSource(runs(x, counts), { inCell: true })).filter(Boolean).join('<br>'); };
  const walk = (n, level = 0) => {
    for (const c of n.children) {
      const t = c.tagName, st = c.getAttribute('style') || '', className = c.className || '';
      if (t === 'TABLE') {
        const h = rowsOf(c, cellSource), previous = blocks.at(-1), headerRows = hasTwoHeaderRows(h) ? 2 : 1; let caption = tableName; if (previous && (previous.isCaption || TABLE_NAME.test(previous.text))) { caption = previous.text.replace(TABLE_NAME, '') || tableName; blocks.pop(); }
        add('table', `#tbl([${caption}], ${headerRows === 1 ? '' : headerOption(headerRows) + ', '}\`\`\`\n${h.map(r => r.join(' | ')).join('\n')}\n\`\`\`) <${newKey(++tableCount)}>`);
      } else if (/^H[1-6]$/.test(t)) { let s = runsToSource(runs(c, counts), { isHeading: true }).replace(/ \\\n/g, ' ').replace(/^(?:Ch\p{L}{2}ng|Chapter)\s+\d+\s*\\?[.:]?\s+|^\d+\\?\.\s+/iu, ''); const m = /^\d+(?:\.\d+)+\\?\.?\s+/.exec(s); if (m && !IS_UNIT.test(s.slice(m[0].length))) s = s.slice(m[0].length); add('heading', s && '='.repeat(Math.min(3, +t[1])) + ' ' + s); }
      else if (t === 'UL' || t === 'OL') walk(c, level + 1);
      else if (t === 'LI') { const s = [runs(c, counts), ...[...c.children].filter(x => x.tagName === 'P').map(x => runs(x, counts))].map(x => runsToSource(x)).filter(Boolean).join(' \\\n'), k = Math.max(0, level - 1); add('list', s && '  '.repeat(k) + (c.parentElement.tagName === 'OL' ? '+ ' : '- ') + s.replace(/\n/g, '\n' + '  '.repeat(k + 1))); for (const x of c.children) if (/^(UL|OL)$/.test(x.tagName)) walk(x, level + 1); }
      else if (t === 'P') {
        const s = runsToSource(runs(c, counts)), l = /mso-list:\s*l\d+\s+level(\d)/i.exec(st);
        if (l) { const marker = [...c.querySelectorAll('span')].find(x => /mso-list:\s*Ignore/i.test(x.getAttribute('style') || ''))?.textContent.trim() || '', k = +l[1] - 1; add('list', s && '  '.repeat(k) + (/^\(?\w+[.)]/.test(marker) ? '+ ' : '- ') + s.replace(/\n/g, '\n' + '  '.repeat(k + 1))); }
        else if (s) blocks.push({ kind: 'para', text: s, isCaption: /MsoCaption/.test(className) && TABLE_NAME.test(s) });
        for (const x of c.children) if (x.tagName === 'TABLE') walk({ children: [x] }, level);
      } else if ([...c.children].some(x => BLOCK.test(x.tagName) || x.querySelector?.('p, table, li, h1, h2, h3'))) walk(c, level);
      else add('para', runsToSource(runs(c, counts)));
    }
  };
  if ([...body.querySelectorAll('p, li, table, h1, h2, h3, h4, h5, h6, div')].length) walk(body); else add('para', runsToSource(runs(body, counts)));
  if (!blocks.length) return null;
  return { text: blocks.map((x, i) => (i ? x.kind === 'list' && blocks[i - 1].kind === 'list' ? '\n' : '\n\n' : '') + x.text).join(''), skippedFigures: counts.figures };
}
