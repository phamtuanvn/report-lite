// Split the SVG of the whole report into pages, inside the worker so typing never stutters.
// A page whose hash equals the one on screen returns only its hash, not its content.
const hash = s => { // 53-bit hash (cyrb53)
  let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return `${s.length}-${4294967296 * (2097151 & b) + (a >>> 0)}`;
};
// remove anything that can run; internal links onclick="handleTypstLocation(…)" become data-goto
const clean = s => s.replace(/ onclick="([^"]*)"/g, (_, c) => { const m = /handleTypstLocation\(this,\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)/.exec(c); return m ? ` data-goto="${m[1]},${m[3]}"` : ''; }).replace(/ on[a-z]+="[^"]*"/g, '');
// Shared glyph outlines are in <defs class="glyph">. sent remembers the outlines this worker has already sent, so one new Kanji sends only that character.
const sent = new Map();
function splitGlyphs(head) {
  const m = /<defs class="glyph">([\s\S]*?)<\/defs>/.exec(head); if (!m) return { rest: head, glyphs: [] };
  const glyphs = [...m[1].matchAll(/<path id="([^"]+)"[^>]*?(?:\/>|>\s*<\/path>)/g)].map(x => [x[1], x[0]]);
  if (m[1].replace(/<path id="[^"]+"[^>]*?(?:\/>|>\s*<\/path>)/g, '').trim()) return { rest: head, glyphs: [] }; // unknown content: load the whole block
  return { rest: head.replace(m[0], () => ''), glyphs: glyphs.filter(([id, h]) => sent.get(id) !== h && sent.set(id, h)) };
}
export function splitPages(s, have = { head: '', pages: [] }) {
  const marker = '<g class="typst-page"', i = s.indexOf(marker); if (i < 0) return { head: { hash: '' }, pages: [] };
  let end = s.lastIndexOf('<script'); if (end < 0) end = s.lastIndexOf('</svg>');
  const { rest: head, glyphs } = splitGlyphs(s.slice(s.indexOf('>') + 1, i)), headHash = hash(head), pages = [];
  for (let p = i; p >= 0 && p < end;) {
    let n = s.indexOf(marker, p + 10); if (n < 0) n = end; const g = s.slice(p, n), pageHash = hash(g.replace(/ data-tid="[^"]*"/g, '')); // data-tid changes on every build
    const t = { hash: pageHash, w: +/data-page-width="([\d.]+)"/.exec(g)[1], h: +/data-page-height="([\d.]+)"/.exec(g)[1] };
    if (have.pages[pages.length] !== pageHash) t.svg = clean(g).replace(/transform="translate\([^)]*\)"/, ''); pages.push(t); p = n >= end ? -1 : n;
  }
  return { glyphs, head: headHash === have.head ? { hash: headHash } : { hash: headHash, svg: clean(head).replace(/<script[\s\S]*?<\/script>/g, '') }, pages };
}
