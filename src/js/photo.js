// Ảnh điểm: nhận loại theo nội dung, bỏ thông tin kèm trong JPG (người chụp, công ty, toạ độ…) trước khi vào PDF
export function loaiAnh(b) {
  if (b?.[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e) return 'png'; if (b?.[0] === 0xff && b[1] === 0xd8) return 'jpeg'; return '';
}
// Bỏ EXIF, XMP (APP1), IPTC (APP13) và ghi chú (COM), không nén lại ảnh. Chiều xoay thì giữ, viết lại thành một EXIF chỉ có mục đó
export function bocThongTin(b) {
  const giu = [b.subarray(0, 2)]; let i = 2, xoay = 1, bo = false;
  while (i + 4 <= b.length && b[i] === 0xff && b[i + 1] !== 0xda) {
    if (b[i + 1] === 0xff) { i++; continue; }
    const m = b[i + 1], het = i + 2 + (b[i + 2] << 8 | b[i + 3]); if (het > b.length) return b;
    if (m === 0xe1 || m === 0xed || m === 0xfe) { bo = true; if (m === 0xe1) xoay = docXoay(b.subarray(i + 4, het)) || xoay; } else giu.push(b.subarray(i, het)); i = het;
  }
  if (!bo) return b; giu.push(b.subarray(i));
  if (xoay > 1) giu.splice(1, 0, Uint8Array.of(0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, xoay, 0, 0, 0, 0, 0, 0));
  const ra = new Uint8Array(giu.reduce((a, x) => a + x.length, 0)); let o = 0; for (const x of giu) { ra.set(x, o); o += x.length; } return ra;
}
function docXoay(d) { // d: sau 4 byte đầu của đoạn APP1
  if (String.fromCharCode(...d.subarray(0, 4)) !== 'Exif') return 0; const v = new DataView(d.buffer, d.byteOffset + 6, d.length - 6);
  try { const le = v.getUint16(0) === 0x4949, i = v.getUint32(4, le), n = v.getUint16(i, le); for (let k = 0; k < n; k++) { const o = i + 2 + k * 12; if (v.getUint16(o, le) === 0x112) { const x = v.getUint16(o + 8, le); return x >= 1 && x <= 8 ? x : 0; } } } catch { /* EXIF hỏng thì coi như không xoay */ } return 0;
}
