// A review is stored in the report file itself, in the field review:
//   base: the report when the review started { text, meta, refs, images, imageNames }. images holds only the figures that were replaced or removed; unchanged ones are taken from the report
//   accepted: the text of base plus the changes accepted so far, only when it differs from base.text; started: date and time; reviewers: names of the reviewers
//   comments: [{ id, author, date, start, end, quote, text, resolved, replies: [{ author, date, text }] }]. start and end refer to the current text of the report; quote is the text there
// These names are in released files, so none of them may be renamed
export const startReview = (d, name, started) => ({ started: started, reviewers: [name], base: { text: d.text, meta: structuredClone(d.meta), refs: structuredClone(d.refs), images: {}, imageNames: Object.keys(d.images) }, comments: [] });
// The report when the review started, with all its figures
export const baseReport = d => { const b = d.review.base, images = {}; for (const n of b.imageNames) { const h = Object.hasOwn(b.images, n) ? b.images[n] : d.images[n]; if (h) images[n] = h; } return { ...d, text: b.text, meta: b.meta, refs: b.refs, images }; };
// Call this before replacing or removing figure n of the report
export function keepFigure(d, n) { const b = d.review?.base; if (b && d.images[n] && b.imageNames.includes(n) && !Object.hasOwn(b.images, n)) b.images[n] = d.images[n]; }

// The text has changed: move the comment along with it. cs is a CodeMirror ChangeSet, s the text after the change, undoing: this was an undo or put old text back
export function followText(c, cs, s, undoing = false) {
  const map = (p, side) => cs.mapPos(p, side); let a = map(c.start, 1), b = map(c.end, -1); if (b <= a) { a = map(c.start, -1); b = map(c.end, 1); } // the whole phrase was replaced: follow the new text
  if (c.start === c.end) { // the phrase was deleted: take back only the very same text, and it must lie in what was just added here
    const L = c.quote.length, p = c.start, anchor = map(p, -1); let nearest = -1;
    if (L) cs.iterChanges((x, x2, y, y2) => {
      if (y === y2 || p < x - 1 || p > x2 + 1) return; // the returning text may be off by one space
      for (let i = s.indexOf(c.quote, Math.max(0, y - L + 1)); i >= 0 && i < y2; i = s.indexOf(c.quote, i + 1)) if ((undoing || i >= y && i + L <= y2) && (nearest < 0 || Math.abs(i - anchor) < Math.abs(nearest - anchor))) nearest = i;
    });
    a = nearest < 0 ? anchor : nearest; b = nearest < 0 ? anchor : nearest + L;
  }
  c.start = a; c.end = b; if (b > a) c.quote = s.slice(a, b);
}
// Opening a file: if the text at the stored position does not match (the file was edited elsewhere), look for the nearest identical phrase
export function reanchor(c, s) {
  if (c.end > c.start && s.slice(c.start, c.end) === c.quote) return; let nearest = -1; if (c.quote && c.end > c.start) for (let i = s.indexOf(c.quote); i >= 0; i = s.indexOf(c.quote, i + 1)) if (nearest < 0 || Math.abs(i - c.start) < Math.abs(nearest - c.start)) nearest = i;
  if (nearest >= 0) { c.start = nearest; c.end = nearest + c.quote.length; } else c.start = c.end = Math.min(c.start, s.length);
}

const isObject = x => !!x && typeof x === 'object' && !Array.isArray(x), isString = x => typeof x === 'string', isIndex = x => Number.isInteger(x) && x >= 0;
// Check the review field read from a file. parseBody reads and checks the report part. Returns null when it is broken
export function parseReview(r, parseBody) {
  const isNote = x => isObject(x) && isString(x.author) && isString(x.text); if (!isObject(r) || !isObject(r.base) || !Array.isArray(r.comments ?? []) || !(r.comments ?? []).every(c => isNote(c) && isIndex(c.start) && isIndex(c.end) && c.end >= c.start && (c.replies ?? []).every?.(isNote))) return null;
  const { text, meta, refs, images } = parseBody(r.base), strings = x => Array.isArray(x) ? x.filter(isString) : [];
  return { ...r, started: isString(r.started) ? r.started : '', reviewers: strings(r.reviewers), base: { text, meta, refs, images, imageNames: strings(r.base.imageNames) }, ...isString(r.accepted) ? {} : { accepted: undefined }, comments: (r.comments ?? []).map((c, i) => ({ ...c, id: isString(c.id) ? c.id : 'c' + i, date: isString(c.date) ? c.date : '', quote: isString(c.quote) ? c.quote : '', resolved: !!c.resolved, replies: (c.replies ?? []).map(x => ({ ...x, date: isString(x.date) ? x.date : '' })) })) };
}
