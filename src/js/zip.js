// ZIP không nén, đủ để xuất thư mục Typst.
const B = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });
const crc = d => { let c = ~0; for (const b of d) c = B[(c ^ b) & 255] ^ (c >>> 8); return ~c >>> 0; };
export function zip(tep) {
  const enc = new TextEncoder(), phan = [], muc = []; let off = 0;
  for (const [ten, v] of Object.entries(tep)) {
    const n = enc.encode(ten), d = typeof v === 'string' ? enc.encode(v) : v, h = new DataView(new ArrayBuffer(30)), k = crc(d);
    const chung = (w, o) => { w.setUint16(o, 20, true); w.setUint16(o + 2, 0x800, true); w.setUint16(o + 8, 0x5a21, true); w.setUint32(o + 10, k, true); w.setUint32(o + 14, d.length, true); w.setUint32(o + 18, d.length, true); w.setUint16(o + 22, n.length, true); };
    h.setUint32(0, 0x04034b50, true); chung(h, 4); phan.push(h.buffer, n, d);
    const g = new DataView(new ArrayBuffer(46)); g.setUint32(0, 0x02014b50, true); g.setUint16(4, 20, true); chung(g, 6); g.setUint32(42, off, true); muc.push(g.buffer, n); off += 30 + n.length + d.length;
  }
  const dai = muc.reduce((a, x) => a + x.byteLength, 0), e = new DataView(new ArrayBuffer(22)), sl = muc.length / 2;
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, sl, true); e.setUint16(10, sl, true); e.setUint32(12, dai, true); e.setUint32(16, off, true);
  return new Blob([...phan, ...muc, e.buffer], { type: 'application/zip' });
}
