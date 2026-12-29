// The report model and the generation of main.typ
import { prepare, displayEquations, countChars, findLabels, scanSource, citations, stripMarks } from './scan.js'; import { fromFile, toFile } from './fileformat.js'; import { parseReview } from './review.js';
export const DEFAULT_LANG = globalThis.document?.documentElement.lang || 'vi'; // a new report follows the interface language
export const today = (lang = DEFAULT_LANG) => { const d = new Date(); return lang === 'ja' ? `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日` : lang === 'vi' ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}` : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const META = () => ({ title: '', subtitle: '', author: '', dept: '', date: today(), id: '', confidentiality: '', lang: DEFAULT_LANG, layout: 'one-column', bodyFont: 'times', headingFont: 'arial', fontSize: 'normal', tableOfContents: true, coverPage: false, approvalBox: false, approver: '', checker: '', history: [], internalDomains: 'sharepoint.com', header: null, footer: null, watermark: '', watermarkColor: 'red', watermarkStrength: 'medium', repeatedText: '', backgroundImage: '', copyright: '', school: '', studentId: '', advisor: '', logo: '', margins: null, fontPoints: null, lineSpacing: null, listsOfFigures: false, citationStyle: '' });
// Thesis values used until the author sets their own: margins left, right, top, bottom (mm), font size (pt), line spacing. Every university differs; these are only common values
export const THESIS_DEFAULTS = { vi: { margins: [35, 20, 35, 30], fontPoints: 13, lineSpacing: 1.5 }, en: { margins: [38, 25, 25, 25], fontPoints: 12, lineSpacing: 1.5 }, ja: { margins: [25, 25, 25, 25], fontPoints: 11, lineSpacing: 1.5 } };
export const FONT = { times: 'Times', arial: 'Arial', 'arial-narrow': 'Arial Narrow', 'ibm-plex-serif': 'IBM Plex Serif', 'ibm-plex-sans': 'IBM Plex Sans', 'be-vietnam-pro': 'Be Vietnam Pro' }; // name in code and in the report file → name shown; the real font is in families in template.typ
// Fonts added by the user (fonts.js): the value is 'custom:<font family>', the same in code and in the report file. CUSTOM_FONTS: font family → { name, ids, serif, ja, vi, bold, italic }, only for fonts stored in this browser
export const CUSTOM_FONTS = new Map(), IS_CUSTOM = /^custom:(\S.{0,199})$/;
export const fontFamily = x => IS_CUSTOM.exec(x)?.[1], fontName = x => FONT[x] ?? fontFamily(x) ?? x;
const BUILT_IN = ['Tinos', 'Arimo', 'Cousine', 'BIZ UDMincho', 'BIZ UDGothic', 'Be Vietnam Pro', 'IBM Plex Sans', 'IBM Plex Serif', 'DejaVu Sans Mono', 'TeX Gyre Heros', 'TeX Gyre Heros Cn', 'TeX Gyre Termes Math'].map(x => x.toLowerCase());
const VIETNAMESE = String.fromCodePoint(0x103, 0x111, 0x1a1, 0x1b0, 0x1ea3, 0x1eb7, 0x1ed7, 0x1ef1, 0x1ef9, 0x110, 0x1ec4); // accented letters, written as code points because the translation step looks for Vietnamese letters in the code
const usableFont = (x, fallback) => fontFamily(x) && !CUSTOM_FONTS.has(fontFamily(x)) ? fallback : x;
export const missingFonts = m => m.layout === 'isscc' ? [] : [...new Set([m.bodyFont, m.layout === 'two-column' && m.lang !== 'ja' ? '' : m.headingFont].map(fontFamily).filter(x => x && !CUSTOM_FONTS.has(x)))];
export const coversChars = (cov, chars) => [...chars].every(c => { let p = 0; const n = c.codePointAt(0); for (let i = 0; i < cov.length; i++) { p += cov[i]; if (n < p) return i % 2 === 1; } return false; }); // Typst's coverage: counts of code points skipped and covered, alternating
export function checkFont(info) { // why a font file is refused, or ''
  if (!info.length) return 'không đọc được. Font cần là file TTF, OTF hoặc TTC'; if (info.some(i => /VARIABLE/.test(i.flags))) return 'là font biến thiên (variable), Typst chưa dùng được. Tải bản static của font này rồi thêm lại';
  const builtIn = info.find(i => BUILT_IN.includes(i.family.toLowerCase())); if (builtIn) return `font ${builtIn.family} đã có sẵn`; if (!info.some(i => coversChars(i.coverage, 'AZaz09'))) return 'không có chữ cái Latin'; return '';
}
export function groupFonts(files) { // files: [{ id, info }] → a Map like CUSTOM_FONTS
  const out = new Map(); for (const { id, info } of files) for (const i of info) {
    const f = out.get(i.family) || { name: i.family, ids: [], serif: false, ja: false, vi: false, bold: false, italic: false }; out.set(i.family, f); if (!f.ids.includes(id)) f.ids.push(id);
    f.serif ||= /\bSERIF/.test(i.flags); f.ja ||= coversChars(i.coverage, 'あア日本語'); f.vi ||= coversChars(i.coverage, VIETNAMESE); f.bold ||= i.variant.weight >= 600; f.italic ||= i.variant.style !== 'normal';
  } return out;
}
export const FORMAT_VERSION = 2; // version number of the file format, declared only here
export const newReport = () => ({ format: 'report-lite', version: FORMAT_VERSION, meta: META(), text: '', refs: [], images: {} });

export function parseFile(s) {
  let d; try { d = JSON.parse(s); } catch { throw new Error('File không phải report của Report Lite'); }
  if (d?.format !== 'report-lite') throw new Error('File không phải report của Report Lite');
  if (d.version > FORMAT_VERSION) throw new Error('File này do bản Report Lite mới hơn lưu');
  d = fromFile(d);
  const legacy = { mincho: ['times', 'arial'], gakkai: ['times', 'times'], gothic: ['arial', 'arial'] }[d.meta?.font]; // file written before the font setting was split in two
  if (legacy && !d.meta.bodyFont) [d.meta.bodyFont, d.meta.headingFont] = legacy; if (d.meta) delete d.meta.font;
  const defaults = META(), meta = { ...defaults, ...d.meta }, isObject = x => !!x && typeof x === 'object' && !Array.isArray(x), broken = p => { throw new Error('File report bị hỏng ở phần ' + p); };
  for (const k in defaults) if (meta[k] == null) meta[k] = defaults[k]; if (!['one-column', 'two-column', 'isscc', 'thesis'].includes(meta.layout)) meta.layout = 'one-column';
  for (const k of ['bodyFont', 'headingFont']) if (!Object.hasOwn(FONT, meta[k]) && !(typeof meta[k] === 'string' && IS_CUSTOM.test(meta[k]))) meta[k] = defaults[k]; if (meta.fontSize !== 'large') meta.fontSize = defaults.fontSize;
  const inRange = (x, a, b) => typeof x === 'number' && x >= a && x <= b; if (!Array.isArray(meta.margins) || meta.margins.length !== 4 || !meta.margins.every(x => inRange(x, 0, 80))) meta.margins = null; if (!inRange(meta.fontPoints, 6, 24)) meta.fontPoints = null; if (!inRange(meta.lineSpacing, .8, 3)) meta.lineSpacing = null;
  if (!['ieee', 'apa', 'superscript'].includes(meta.citationStyle)) meta.citationStyle = '';
  const refs = d.refs ?? [], images = d.images ?? {}; if (typeof d.text !== 'string') broken('text'); if (d.meta != null && !isObject(d.meta)) broken('meta');
  if (!Array.isArray(meta.history) || !meta.history.every(Array.isArray)) broken('history'); for (const k of ['header', 'footer']) if (meta[k] != null && !(Array.isArray(meta[k]) && meta[k].length === 3)) broken(k);
  if (!Array.isArray(refs) || !refs.every(r => isObject(r) && typeof r.key === 'string' && (r.type === 'bib' ? isObject(r.fields) && typeof r.fields.title === 'string' : ['web', 'internal'].includes(r.type)))) broken('refs');
  if (!isObject(images) || !Object.values(images).every(isObject)) broken('images');
  const out = { ...newReport(), ...d, version: FORMAT_VERSION, meta, refs, images }; if (d.review != null && !(out.review = parseReview(d.review, x => parseFile(JSON.stringify({ format: 'report-lite', version: FORMAT_VERSION, text: x.text, meta: x.meta, refs: x.refs, images: x.images }))))) broken('review');
  return out;
}
export const serialize = d => JSON.stringify({ ...toFile(d), version: FORMAT_VERSION }, null, 1);
const cleanName = s => s.replace(/[\\/:*?"<>|\s]+/g, '_');
// Document number, title, then the last version in the revision history (1.0 → r1.0), so a later version never gets the name of an earlier one
export const fileName = d => { const b = cleanName((d.meta.history.at(-1)?.[0] || '').trim()).slice(0, 20); return cleanName([d.meta.id, d.meta.title].filter(Boolean).join('_') || 'report').slice(0, 80) + (b ? '_' + (/^\d/.test(b) ? 'r' : '') + b : ''); };

const q = s => '"' + String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ') + '"';
const tuple = a => '(' + a.map(x => x + ',').join('') + ')';

// ---- BibTeX ----
const ENTRY_TYPES = new Set(['article', 'book', 'booklet', 'inbook', 'incollection', 'inproceedings', 'conference', 'manual', 'mastersthesis', 'misc', 'phdthesis', 'proceedings', 'techreport', 'unpublished']);
export function parseBib(s) {
  const out = [], variables = {}, re = /@(\w+)\s*([{(])/g;
  for (let m; (m = re.exec(s));) {
    const entryType = m[1].toLowerCase(), start = re.lastIndex; let i = start, depth = 0, quoted = false;
    for (; i < s.length; i++) { const c = s[i]; if (c === '{') depth++; else if (c === '}') { if (!depth && m[2] === '{') break; depth--; } else if (c === '"' && !depth) quoted = !quoted; else if (c === ')' && m[2] === '(' && !depth && !quoted) break; }
    if (['comment', 'preamble'].includes(entryType)) { re.lastIndex = i + 1; continue; }
    if (i >= s.length) throw new Error('BibTeX thiếu dấu } ở mục @' + m[1]);
    const body = s.slice(start, i); re.lastIndex = i + 1;
    const comma = entryType === 'string' ? -1 : body.indexOf(','), key = entryType === 'string' ? '' : (comma < 0 ? body : body.slice(0, comma)).trim().replace(/[^\p{L}\d_\-.:]/gu, '-');
    const fields = {}; let p = entryType !== 'string' && comma < 0 ? body.length : comma + 1;
    const fail = () => { throw new Error(`Mục ${key || '@' + m[1]}: không đọc được từ chỗ “${body.slice(p).trim().slice(0, 40)}”`); };
    const piece = () => { // one piece of a value: {…}, "…", a number, or a name defined with @string
      while (/\s/.test(body[p])) p++; const a = p;
      if (body[p] === '{') { let d = 0; do { if (body[p] === '{') d++; if (body[p] === '}') d--; p++; } while (d && p < body.length); return body.slice(a + 1, p - 1); }
      if (body[p] === '"') { let d = 0; p++; while (p < body.length && (d || body[p] !== '"')) { if (body[p] === '{') d++; if (body[p] === '}') d--; p++; } if (p >= body.length) { p = a; fail(); } return body.slice(a + 1, p++); }
      while (p < body.length && !/[,\s#{}"]/.test(body[p])) p++; if (p === a) fail(); const x = body.slice(a, p); return variables[x.toLowerCase()] ?? x;
    };
    while (/[^\s,]/.test(body.slice(p))) {
      const k = /[\s,]*([\w-]+)\s*=/y; k.lastIndex = p; const mk = k.exec(body); if (!mk) fail(); p = k.lastIndex;
      let v = piece(); for (let n; (n = /\s*#/y, n.lastIndex = p, n.test(body));) { p = n.lastIndex; v += piece(); }
      if (!/^\s*(,|$)/.test(body.slice(p))) fail(); fields[mk[1].toLowerCase()] = v.replace(/\s+/g, ' ').trim();
    }
    if (entryType === 'string') { Object.assign(variables, fields); continue; }
    if (!key) throw new Error('Có mục BibTeX không có khoá'); if (!fields.title) throw new Error(`Mục ${key} thiếu title`);
    out.push({ key, type: 'bib', entryType, fields });
  }
  return out;
}
// An imported entry → BibTeX to edit by hand: every field is kept, and parseBib reads it back unchanged
export const writeBib = r => `@${r.entryType || 'misc'}{${r.key},\n${Object.entries(r.fields).map(([k, v]) => `  ${k} = {${v}},\n`).join('')}}`;
// $\Delta\Sigma$, $\mu$W… in a paper title: replaced by characters. More complex equations stay as they are
const BIB_SYMBOLS = { mu: 'µ', Omega: 'Ω', omega: 'ω', Delta: 'Δ', delta: 'δ', Sigma: 'Σ', sigma: 'σ', alpha: 'α', beta: 'β', gamma: 'γ', lambda: 'λ', pi: 'π', phi: 'φ', eta: 'η', times: '×', pm: '±', circ: '°', sim: '~', cdot: '·', leq: '≤', margins: '≤', geq: '≥', ge: '≥', lt: '<', gt: '>', approx: '≈', rightarrow: '→', to: '→' };
const bibSymbols = s => s.replace(/\\(['`^"~=.uvHcdbrk])\s*(?:\{\s*\\([ij])\s*\}|\\([ij])(?![A-Za-z]))/g, (_, d, a, b) => `\\${d}{${a || b}}`).replace(/\\url\s*\{([^{}]*)\}|\\href\s*\{[^{}]*\}\s*\{([^{}]*)\}/g, (_, u, t) => t ?? u.replace(/\\([_%&#~])/g, '$1')).replace(/\\text(less|greater)(?:\{\}|\s+|(?![A-Za-z]))/g, (_, x) => x === 'less' ? '<' : '>').replace(/\$([^$]*)\$/g, (m, x) => { const y = x.replace(/\^\{?\\circ\}?/g, '°').replace(/\\(?:math(?:rm|bf|it)|text)\s*/g, '').replace(/\\([A-Za-z]+)\s*/g, (m, n) => BIB_SYMBOLS[n] ?? m); return /[\\^_]/.test(y) ? m : y; });
const plain = s => bibSymbols(s || '').replace(/[{}]/g, '').replace(/\\([&%_#$])/g, '$1');
export const refTitle = r => r.type === 'bib' ? plain(r.fields.title) : r.title;
// The reference builder reads each field as Typst source: these characters travel as private codes U+E011… and bib-tex.typ turns them back
const shieldBib = s => s.replace(/\\?</g, '\uE011').replace(/\\?#/g, '\uE012').replace(/\\\$/g, '\uE013').replace(/(?<!:)\/(?=\/)/g, '\uE014');
const encodeDOI = x => '\uE015' + [...new TextEncoder().encode(x)].map(b => b.toString(16).padStart(2, '0')).join('') + '\uE016';
// The DOI printed at the end of an entry, as a link. It sits in note because every style prints note; U+E015…E016 enclose the DOI, see open-symbols in bib-tex.typ
const findDOI = f => { const x = /10\.\d{4,9}\/[^\s"{}]+/.exec((f.doi || '').replace(/\\([_%&#])/g, '$1').replace(/\\/g, ''))?.[0].replace(/[.,;]+$/, ''); return x && !Object.entries(f).some(([k, v]) => k !== 'doi' && k !== 'url' && v.toLowerCase().includes(x.toLowerCase())) ? x : ''; };
// biblatex entry types: changed to a type the reference builder knows, keeping the fields of the original type
const normalizeType = r => { const type = r.entryType, f = { ...r.fields }, addHow = x => { if (x && !f.howpublished) f.howpublished = x; };
  if (type === 'thesis') return { ...r, entryType: /master|bachelor|^m\.?s/i.test(f.type || '') ? 'mastersthesis' : 'phdthesis', fields: { ...f, school: f.school || f.institution, type: /^(?:master|phd|bachelor)s?thesis$/i.test(f.type || '') ? '' : f.type || '' } };
  if (type === 'report') return { ...r, entryType: 'techreport', fields: f }; if (type === 'patent') { addHow([f.type || 'Patent', f.number].filter(Boolean).join(' ')); return { ...r, entryType: 'misc', fields: { ...f, url: '', number: '' } }; }
  if (/^(?:dataset|software)$/.test(type) && !f.url) { addHow(f.publisher || f.organization); return { ...r, entryType: 'misc', fields: f }; } return r; };
const bibEntry = (r, printDOI) => { const f = { ...r.fields }, doi = printDOI && findDOI(f); if (f.journaltitle && !f.journal) f.journal = f.journaltitle; if (f.date && !f.year) f.year = f.date.slice(0, 4);
  const keep = ['author', 'title', 'journal', 'volume', 'number', 'pages', 'year', 'month', 'publisher', 'address', 'edition', 'series', 'editor', 'booktitle', 'chapter', 'school', 'institution', 'organization', 'howpublished', 'note', 'type', 'yomi'];
  return `@${ENTRY_TYPES.has(r.entryType) ? r.entryType : 'misc'}{${r.key},\n` + keep.filter(k => f[k]).map(k => `  ${k} = {${shieldBib(bibSymbols(f[k])).replace(/@/g, ' at ')}${k === 'note' && doi ? ', ' + encodeDOI(doi) : ''}}`).concat(doi && !f.note ? `  note = {${encodeDOI(doi)}}` : []).join(',\n') + '\n}\n'; };

// APA is laid out by Typst itself (built-in CSL), so every entry, web pages and internal documents included, goes into one .bib file. One field Typst cannot read breaks the whole report, so years and months are filtered first
const VIETNAMESE_SURNAME = /^(?:nguyen|tran|le|pham|hoang|huynh|phan|vu|vo|dang|bui|do|ho|ngo|duong|ly|dinh|truong|trinh|dao|doan|mai|lam|luong|cao|ta|chu|thai|quach|to)$/i, HAN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
export const apaNames = s => s.split(/\s+and\s+/i).map(x => { x = x.trim(); const [surname, ...given] = x.split(/\s+/); if (!x || /[{}]/.test(x)) return x; return HAN.test(x) ? `{${x.replace(/,?\s+/g, ' ')}}` : !x.includes(',') && given.length && stripMarks(x) !== x && VIETNAMESE_SURNAME.test(stripMarks(surname)) ? `${surname}, ${given.join(' ')}` : x; }).filter(Boolean).join(' and '); // Nguyễn Văn An: the surname comes first
const isoDate = x => { const m = /(\d{4})[-/.年]\s*(\d{1,2})[-/.月]\s*(\d{1,2})/.exec(x || '')?.slice(1) || /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(x || '')?.slice(1).reverse(); return m && +m[1] >= 1 && +m[1] <= 12 && +m[2] >= 1 && +m[2] <= 31 ? m.map((v, i) => i ? v.padStart(2, '0') : v).join('-') : ''; };
function apaEntry(r, hidden) { // hidden: a copy for outside readers leaves out internal addresses
  const web = r.type !== 'bib', f = web ? { title: r.title, author: r.author && `{${r.author.replace(/[{}]/g, '')}}`, date: r.date, number: r.no, url: r.url, urldate: r.type === 'web' ? isoDate(r.date) : '' } : { ...r.fields, author: apaNames(bibText(r.fields.author)), editor: apaNames(bibText(r.fields.editor)) };
  const year = r.type === 'web' ? '' : /\d{4}/.exec(f.date || f.year || '')?.[0], doi = findDOI({ doi: f.doi || '' }), clean = x => (web ? x.replace(/[\\{}]/g, '') : bibSymbols(x)).replace(/(?<!\\)([%#&_$])/g, '\\$1');
  const kept = { ...f, journal: f.journal || f.journaltitle, year: year, doi, urldate: web ? f.urldate : isoDate(f.urldate), url: doi || !f.url || hidden(f.url) ? '' : f.url.replace(/\\([_%&#~])/g, '$1') };
  const lines = ['author', 'title', 'journal', 'volume', 'number', 'pages', 'year', 'publisher', 'address', 'edition', 'series', 'editor', 'booktitle', 'chapter', 'school', 'institution', 'organization', 'howpublished', 'note'].filter(k => kept[k]).map(k => `  ${k} = {${/^(?:author|editor)$/.test(k) ? kept[k].replace(/(?<!\\)([%#&_$])/g, '\\$1') : clean(kept[k])}}`);
  return `@${r.type === 'web' ? 'online' : web ? 'techreport' : ENTRY_TYPES.has(r.entryType) ? r.entryType : f.url ? 'online' : 'misc'}{${r.key},\n${lines.concat(['doi', 'url', 'urldate'].filter(k => kept[k]).map(k => `  ${k} = {${kept[k].replace(/[{}]/g, '')}}`)).join(',\n')}\n}\n`;
}
const bibText = s => bibSymbols(s || '');

// Generate the Typst files. Returns { main, headLength (characters before the body), toSource, files }
const ISSCC_MAX_CHARS = 11000; // maximum characters of an ISSCC paper; the other limits are in check-page in isscc.typ
const HYPE_WORDS = /\b(new|advanced|novel|high-performance|high-speed)\b/gi; // words ISSCC does not accept in the title and abstract
export function generate(d, { external = false, part = 'all', preview = false } = {}) { // part: only for ISSCC manuscripts, see isscc.typ. preview: the preview looks for equations wider than the column, see check-width in template.typ
  const m = d.meta; const keys = [...findLabels(d.text).map(x => x.key), ...d.refs.map(r => r.key)];
  const thesis = m.layout === 'thesis', citationStyle = m.layout === 'isscc' ? '' : m.citationStyle, hasRefList = scanSource(d.text).some(x => x.kind === 'text' && /(?<!\\)#references\b/.test(d.text.slice(x.from, x.to))); // the author placed the reference list
  const { text, toSource } = prepare(d.text, keys, { thesis, hasRefList }); const used = new Set(); const cited = citations(text); for (const k of cited) { const x = d.refs.find(r => r.key === k || r.key === k.replace(/[.:]+$/, '')); if (x) used.add(x.key); }
  const bodyFont = usableFont(m.bodyFont, 'times'), headingFont = usableFont(m.headingFont, 'arial'), custom = [...new Set([bodyFont, headingFont])].filter(fontFamily);
  const domains = (m.internalDomains || '').split(/[\s,;]+/).filter(Boolean);
  const backgroundImage = d.images[m.backgroundImage] ? m.backgroundImage : '', marked = part === 'all' && (m.watermark || m.repeatedText || backgroundImage); // the 2 PDFs submitted to ISSCC never carry marks
  const markArgs = marked ? `, marks: (diagonal: ${q(m.watermark)}, color: ${q(m.watermarkColor)}, strength: ${q(m.watermarkStrength)}, repeated: ${q(m.repeatedText)}, image: ${q(backgroundImage)})` : '';
  const thesisArgs = thesis ? `, school: ${q(m.school)}, student-id: ${q(m.studentId)}, advisor: ${q(m.advisor)}, logo: ${q(d.images[m.logo] ? m.logo : '')}, lists-of-figures: ${!!m.listsOfFigures}, margins: ${tuple(m.margins || THESIS_DEFAULTS[m.lang].margins)}, font-points: ${m.fontPoints || THESIS_DEFAULTS[m.lang].fontPoints}, line-spacing: ${m.lineSpacing || THESIS_DEFAULTS[m.lang].lineSpacing}` : '';
  let head = `#import "/template.typ": *\n#show: report.with(title: ${q(m.title)}, subtitle: ${q(m.subtitle)}, author: ${q(m.author)}, dept: ${q(m.dept)}, date: ${q(m.date)}, id: ${q(m.id)}, confidentiality: ${q(m.confidentiality)}, lang: ${q(m.lang)}, body-font: ${q(bodyFont)}, heading-font: ${q(headingFont)}${custom.length ? `, custom-fonts: (${custom.map(x => { const f = CUSTOM_FONTS.get(fontFamily(x)); return `${q(x)}: (name: ${q(f.name)}, serif: ${f.serif}, ja: ${f.ja}, vi: ${f.vi}), `; }).join('')})` : ''}, font-size: ${q(m.fontSize)}, layout: ${q(m.layout)}, table-of-contents: ${!!m.tableOfContents}, cover-page: ${!!m.coverPage}, approval-box: ${!!m.approvalBox}, approver: ${q(m.approver)}, checker: ${q(m.checker)}, history: ${tuple(m.history.filter(h => h.some(x => x)).map(h => tuple(h.map(q))))}, external: ${external}, submission: ${part !== 'all'}, ${preview ? 'preview: true, ' : ''}internal-domains: ${tuple(domains.map(q))}${m.header ? `, header: ${tuple(m.header.map(q))}` : ''}${m.footer ? `, footer: ${tuple(m.footer.map(q))}` : ''}${markArgs}${thesisArgs}${citationStyle ? `, citation-style: ${q(citationStyle)}` : ''}${citationStyle === 'apa' ? `, apa-keys: ${tuple([...used].map(q))}` : ''}, copyright: ${q((m.copyright || '').replace(/\(c\)/gi, '©'))}, year: ${q(/\d{4}/.exec(m.date)?.[0] || new Date().getFullYear())})\n`;
  const refs = d.refs.filter(r => used.has(r.key)), isInternal = u => /^\s*(?:file:|\\\\)/i.test(u) || domains.some(x => u.toLowerCase().includes(x.toLowerCase())); const bibEntries = []; const entries = []; // isInternal: same as is-internal in links.typ
  for (const r0 of refs) { const r = r0.type === 'bib' ? normalizeType(r0) : r0;
    if (citationStyle === 'apa') { bibEntries.push(apaEntry(r, u => external && isInternal(u))); continue; }
    if (r.type === 'bib' && !ENTRY_TYPES.has(r.entryType) && r.fields.url || r.type === 'bib' && r.entryType === 'misc' && r.fields.url) entries.push(`ref-web(<${r.key}>, ${q(plain(r.fields.title))}, author: ${q(plain(r.fields.author || r.fields.organization || '').replace(/ and /g, ', '))}, url: ${q(r.fields.url.replace(/\\_/g, '_'))}, date: ${q(r.fields.urldate || r.fields.year)})`);
    else if (r.type === 'bib') bibEntries.push(bibEntry(r, m.layout !== 'isscc'));
    else entries.push(`ref-${r.type}(<${r.key}>, ${q(r.title)}, author: ${q(r.author)}, ${r.type === 'internal' ? `no: ${q(r.no)}, ` : ''}url: ${q(r.url)}, date: ${q(r.date)})`);
  }
  if (bibEntries.length && citationStyle !== 'apa') entries.unshift(`..${m.layout === 'isscc' || citationStyle === 'ieee' || m.layout === 'two-column' && m.lang !== 'ja' ? 'ieee-' : ''}bib-file(read("/refs.bib"))`);
  const files = { '/refs.bib': bibEntries.join('\n'), '/figures.typ': `#let known-figures = ${preview ? tuple(Object.keys(d.images).map(q)) : 'none'}\n` };
  let tail = refs.length && citationStyle === 'apa' ? '\n\n#reference-list-apa(read("/refs.bib", encoding: none))\n' : refs.length ? `\n\n#reference-list(\n  ${entries.join(',\n  ')},\n)\n` : '\n';
  if (m.layout !== 'isscc' && (hasRefList || thesis && scanSource(text).some(x => x.kind === 'text' && text.slice(x.from, x.to).includes('#references ')))) { head += `#let references = [${tail.trim()}]\n`; tail = '\n'; }
  if (m.layout === 'isscc') {
    const { text: body, abstract } = countChars(d.text, k => d.refs.some(r => r.key === k)), hype = [...new Set((m.title + ' ' + abstract).match(HYPE_WORDS)?.map(x => x.toLowerCase()) || [])];
    const unusual = [...new Set((m.title + d.text.replace(/\/\/.*$/gm, '')).match(/[^\x00-\x7f\p{Script=Greek}\p{P}\p{S}\u00a0-\u00bf]/gu) || [])].slice(0, 12).join('');
    const c = content => `#isscc-end(title: ${q(m.title)}, part: ${q(part)}, chars: ${body.length}, max-chars: (${ISSCC_MAX_CHARS}, ${q(ISSCC_MAX_CHARS.toLocaleString('en'))}), abstract-chars: ${abstract.length}, unusual: ${q(unusual)}, hype: ${tuple(hype.map(q))}, ${content}${entries.join(', ')})\n`;
    return { main: part === 'figures' ? '#import "/template.typ": *\n#show: isscc.with(submission: true, title: ' + q(m.title) + ')\n' + c(`content: [\n${text}\n], `) : head + text + '\n\n' + c(''), headLength: head.length, bodyLength: text.length, toSource, files, keys, used, charCount: body.length, maxChars: ISSCC_MAX_CHARS };
  }
  return { main: head + text + tail, headLength: head.length, bodyLength: text.length, toSource, files, keys, used };
}

// The address check-width puts in the preview, rl-wide:<number of equations>:<index>,… → a warning on the right line
export function wideEquations(target, text, thesis = false) { // thesis: numbers print by chapter, so the message leaves the number out
  const m = /^rl-wide:(\d+):([\d,]+)$/.exec(target || ''); if (!m) return [];
  const equations = displayEquations(text), matched = equations.length === +m[1]; // when the counts differ (an equation made by another command), only the printed number is given
  const unnumbered = d => /#nonum\[\s*$/.test(text.slice(0, d.from)), number = i => matched ? equations.slice(0, i).filter(d => !unnumbered(d)).length : i;
  return m[2].split(',').map(i => ({ from: matched ? equations[i - 1].from : null, to: matched ? equations[i - 1].to : null, message: thesis || matched && unnumbered(equations[i - 1]) ? 'Công thức này dài hơn bề ngang cột nên tràn ra ngoài. Thêm dấu \\ ở chỗ muốn xuống dòng' : `Công thức (${number(i)}) dài hơn bề ngang cột nên tràn ra ngoài. Thêm dấu \\ ở chỗ muốn xuống dòng`, original: `equation (${number(i)}) is wider than the column: break it into lines with \\`, severity: 'warning', fix: null, where: '' }));
}
// A $ that was never closed: Typst pairs it with the $ of the next equation and reports an error far away. An equation never contains an empty line, so the first one that does is the mistake
export function strayDollar(text) {
  const d = scanSource(text).find(d => { if (d.kind !== 'math') return false; const t = text.slice(d.from, d.to); return /\n[ \t]*\n/.test(t) || t.length < 2 || !t.endsWith('$'); }); return d ? { from: d.from, to: d.from + 1, message: 'Dấu $ này chưa có dấu $ đóng. Muốn in ra dấu $ thì gõ \\$', original: 'unclosed $: close the equation, or write \\$ for a dollar sign', severity: 'error', fix: { label: 'Đổi thành \\$', insert: '\\$' }, where: '' } : null;
}
// The address rl-table:<table index> is placed by tbl in template.typ, when a column is still narrower than its text after shrinking as far as allowed
export function wideTables(target, text, thesis = false) {
  const ids = target.map(x => /^rl-table:(\d+)$/.exec(x || '')?.[1]).filter(Boolean), tables = scanSource(text).filter(d => d.kind === 'text').flatMap(d => [...text.slice(d.from, d.to).matchAll(/#(?:tbl|hyo)\(/g)].map(m => d.from + m.index));
  return [...new Set(ids)].map(i => { const from = tables[i - 1] ?? null; return { from, to: from == null ? null : from + 4, message: thesis ? 'Bảng này có quá nhiều cột nên chữ chờm sang nhau. Đặt con trỏ vào bảng, bấm nút Bảng rồi chọn trang ngang, hoặc bớt cột' : `Bảng ${i} có quá nhiều cột nên chữ chờm sang nhau. Đặt con trỏ vào bảng, bấm nút Bảng rồi chọn trang ngang, hoặc bớt cột`, original: `table ${i} is too wide for the page: put it in #landscape[...] or remove columns`, severity: 'warning', fix: null, where: '' }; });
}
// A Typst error → a position in the report + an explanation
export function translateError(x, g) {
  let from = null, to = null;
  if (x.path === '/main.typ' && !x.package) {
    const m = /(\d+):(\d+)-(\d+):(\d+)/.exec(x.range) || (/(\d+):(\d+)-(\d+)/.exec(x.range) || []).toSpliced?.(3, 0, null);
    if (m) {
      const lines = g.main.split('\n'); const off = (l, c) => { let o = 0; for (let i = 0; i < l && i < lines.length; i++) o += lines[i].length + 1; let i = 0; for (const ch of lines[l] || '') { if (c-- <= 0) break; i += ch.length; } return o + i; }; // Typst counts columns by character, JS counts emoji and rare Han characters as 2
      const a = off(+m[1], +m[2]) - g.headLength, b = off(m[3] == null ? +m[1] : +m[3], +m[4]) - g.headLength;
      if (a >= 0 && a <= g.bodyLength) { from = g.toSource(a); to = Math.max(from, g.toSource(Math.min(b, g.bodyLength))); }
    }
  }
  const [original, ...h] = x.message.split(', hints: '); let message = original, fix = null; let m;
  if ((m = /label `<(.+?)>` does not exist/.exec(original))) message = `Không có hình, bảng, công thức hay tài liệu nào tên “${m[1]}”`;
  else if ((m = /label `<(.+?)>` occurs multiple times/.exec(original))) message = `Tên “${m[1]}” đang dùng cho nhiều chỗ, đổi một chỗ`;
  else if ((m = /unknown variable: (\S+)/.exec(original))) { if (h.length) { message = `“${m[1]}” không phải ký hiệu. Nếu là chữ thường, đặt trong ngoặc kép: "${m[1]}"`; fix = { label: `Đổi thành "${m[1]}"`, insert: `"${m[1]}"` }; } else message = `Không có lệnh “#${m[1]}”`; }
  else if (/unclosed delimiter/.test(original)) message = 'Mở ngoặc hoặc dấu $ mà chưa đóng';
  else if (/unclosed string/.test(original)) message = 'Thiếu dấu ngoặc kép đóng "';
  else if (/unexpected closing/.test(original)) message = 'Thừa dấu đóng ngoặc';
  else if (/unclosed raw text/.test(original)) message = 'Mở dấu ` mà chưa đóng';
  else if ((m = /file not found \(searched at (.+?)\)/.exec(original)) || /failed to load file/.test(original)) message = m ? `Chưa có hình “${m[1].replace(/^.*[\\/]/, '')}”. Kéo file vào trang` : 'Chưa có hình này. Kéo file vào trang';
  else if (/cannot reference/.test(original)) message = 'Chỗ này không có số nên không tham chiếu được';
  else if ((m = /missing argument: (\S+)/.exec(original))) message = `Lệnh thiếu phần “${m[1]}”`;
  else if (/expected expression/.test(original)) message = 'Thiếu nội dung sau dấu # hoặc trong công thức';
  else if ((m = /the character `?(.+?)`? is not valid/.exec(original))) message = `Ký tự ${m[1]} không dùng được ở đây`;
  else if (/expected comma/.test(original)) message = 'Thiếu dấu phẩy giữa hai phần trong ngoặc của lệnh';
  else if (/expected colon/.test(original)) message = 'Dòng bắt đầu bằng / là mục giải nghĩa, viết: / từ: nghĩa';
  else if (/expected (?:block|path|identifier|pattern|keyword)/.test(original)) message = 'Lệnh sau dấu # viết chưa đủ';
  else if ((m = /unexpected argument: (\S+)/.exec(original))) message = `Lệnh không có tuỳ chọn “${m[1]}”`;
  else if (/unexpected argument|unexpected (?:comma|colon|equals|identifier|string|number)/.test(original)) message = 'Phần trong ngoặc của lệnh viết chưa đúng';
  return { from, to, message, original: x.message, severity: x.severity, fix, where: from == null ? (x.path || '') : '' };
}
