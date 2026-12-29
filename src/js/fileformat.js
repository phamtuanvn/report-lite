// The report file and the code use the same field names. Three differences remain, handled here: history, header, footer and margins are arrays in the code and objects in the file;
// fields added after v0.1.8 are left out while empty; and files written by v0.1.0 used Vietnamese names, which are still read. A released field name is never changed again
const OLD_META = {
  mat: 'confidentiality', kieu: 'layout', fThan: 'bodyFont', fMuc: 'headingFont', co: 'fontSize', mucLuc: 'tableOfContents', bia: 'coverPage', khung: 'approvalBox', duyet: 'approver', kiem: 'checker', lichSu: 'history',
  noiBo: 'internalDomains', dauTrang: 'header', chanTrang: 'footer', dauCheo: 'watermark', dauMau: 'watermarkColor', dauDam: 'watermarkStrength', chimChu: 'repeatedText', chimHinh: 'backgroundImage', banQuyen: 'copyright',
};
const OLD_REF = { loai: 'entryType', f: 'fields' }, OLD_FONT = { hep: 'arial-narrow', plexs: 'ibm-plex-serif', plex: 'ibm-plex-sans', bvn: 'be-vietnam-pro' };
const OLD_VALUES = { layout: { mot: 'one-column', hai: 'two-column' }, bodyFont: OLD_FONT, headingFont: OLD_FONT, fontSize: { thuong: 'normal', to: 'large' }, watermarkColor: { do: 'red', xam: 'gray', xanh: 'blue' }, watermarkStrength: { nhat: 'light', vua: 'medium', dam: 'strong' } };
const PARTS = { history: ['version', 'date', 'change', 'author'], header: ['left', 'center', 'right'], footer: ['left', 'center', 'right'], margins: ['left', 'right', 'top', 'bottom'] };
const LATER = new Set(['school', 'studentId', 'advisor', 'logo', 'margins', 'fontPoints', 'lineSpacing', 'listsOfFigures', 'citationStyle']); // fields added after v0.1.8 that few reports use: not written while empty

const lookup = (o, k) => o && typeof k === 'string' && Object.hasOwn(o, k) ? o[k] : k, isObject = x => !!x && typeof x === 'object' && !Array.isArray(x);
const toObject = (k, x) => Array.isArray(x) ? Object.fromEntries(PARTS[k].map((n, i) => [n, x[i] ?? ''])) : x, toArray = (k, x) => isObject(x) ? PARTS[k].map(n => x[n] ?? '') : x;
const convert = (k, x, f) => k === 'history' ? Array.isArray(x) ? x.map(y => f(k, y)) : x : PARTS[k] ? f(k, x) : x;

export function toFile(d) { // the report in the code → the content of the file
  const meta = Object.fromEntries(Object.entries(d.meta).filter(([k, x]) => x || !LATER.has(k)).map(([k, x]) => [k, convert(k, x, toObject)]));
  return { ...d, ...d.review ? { review: { ...d.review, base: toFile(d.review.base) } } : {}, meta };
}
export function fromFile(d) { // the content of a file of any version → the report in the code. Wrong types are left as they are for parseFile to report
  const out = { ...d };
  if (isObject(d.meta)) out.meta = Object.fromEntries(Object.entries(d.meta).map(([k, x]) => { const n = lookup(OLD_META, k); return [n, convert(n, lookup(OLD_VALUES[n], x), toArray)]; }));
  if (Array.isArray(d.refs)) out.refs = d.refs.map(r => isObject(r) ? Object.fromEntries(Object.entries(r).map(([k, x]) => [lookup(OLD_REF, k), k === 'type' && x === 'noibo' ? 'internal' : x])) : r);
  return out;
}
