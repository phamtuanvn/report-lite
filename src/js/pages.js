// Tách SVG của cả bài thành từng trang, chạy trong worker để không làm khựng ô gõ.
// Trang nào có mã trùng với trang đang hiện thì chỉ trả mã, không gửi lại nội dung.
const bam = s => { // băm 53 bit (cyrb53)
  let a = 0xdeadbeef, b = 0x41c6ce57; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677); }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909); return `${s.length}-${4294967296 * (2097151 & b) + (a >>> 0)}`;
};
// bỏ mã chạy được; link nội bộ onclick="handleTypstLocation(…)" đổi thành data-toi
const sach = s => s.replace(/ onclick="([^"]*)"/g, (_, c) => { const m = /handleTypstLocation\(this,\s*([\d.]+),\s*([\d.]+),\s*([\d.]+)/.exec(c); return m ? ` data-toi="${m[1]},${m[3]}"` : ''; }).replace(/ on[a-z]+="[^"]*"/g, '');
// Nét chữ dùng chung nằm trong <defs class="glyph">. daGui nhớ nét đã gửi trong đời worker này, nên thêm một chữ Kanji chỉ gửi đúng chữ đó.
const daGui = new Map();
function tachNet(dau) {
  const m = /<defs class="glyph">([\s\S]*?)<\/defs>/.exec(dau); if (!m) return { khac: dau, net: [] };
  const net = [...m[1].matchAll(/<path id="([^"]+)"[^>]*?(?:\/>|>\s*<\/path>)/g)].map(x => [x[1], x[0]]);
  if (m[1].replace(/<path id="[^"]+"[^>]*?(?:\/>|>\s*<\/path>)/g, '').trim()) return { khac: dau, net: [] }; // có dạng lạ thì nạp cả khối
  return { khac: dau.replace(m[0], () => ''), net: net.filter(([id, h]) => daGui.get(id) !== h && daGui.set(id, h)) };
}
export function tachTrang(s, co = { dau: '', trang: [] }) {
  const moc = '<g class="typst-page"', i = s.indexOf(moc); if (i < 0) return { dau: { ma: '' }, trang: [] };
  let het = s.lastIndexOf('<script'); if (het < 0) het = s.lastIndexOf('</svg>');
  const { khac: dau, net } = tachNet(s.slice(s.indexOf('>') + 1, i)), md = bam(dau), trang = [];
  for (let p = i; p >= 0 && p < het;) {
    let n = s.indexOf(moc, p + 10); if (n < 0) n = het; const g = s.slice(p, n), ma = bam(g.replace(/ data-tid="[^"]*"/g, '')); // data-tid đổi mỗi lần dựng
    const t = { ma, w: +/data-page-width="([\d.]+)"/.exec(g)[1], h: +/data-page-height="([\d.]+)"/.exec(g)[1] };
    if (co.trang[trang.length] !== ma) t.svg = sach(g).replace(/transform="translate\([^)]*\)"/, ''); trang.push(t); p = n >= het ? -1 : n;
  }
  return { net, dau: md === co.dau ? { ma: md } : { ma: md, svg: sach(dau).replace(/<script[\s\S]*?<\/script>/g, '') }, trang };
}
