// Bitmap images: detect the type from the content, and remove what a JPG carries along (photographer, company, location…) before it goes into the PDF
export function imageType(b) {
  if (b?.[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e) return 'png'; if (b?.[0] === 0xff && b[1] === 0xd8) return 'jpeg'; return '';
}
// Remove EXIF, XMP (APP1), IPTC (APP13) and comments (COM) without recompressing. The rotation is kept, rewritten as an EXIF that holds only that
export function stripMetadata(b) {
  const kept = [b.subarray(0, 2)]; let i = 2, rotation = 1, dropped = false;
  while (i + 4 <= b.length && b[i] === 0xff && b[i + 1] !== 0xda) {
    if (b[i + 1] === 0xff) { i++; continue; }
    const m = b[i + 1], end = i + 2 + (b[i + 2] << 8 | b[i + 3]); if (end > b.length) return b;
    if (m === 0xe1 || m === 0xed || m === 0xfe) { dropped = true; if (m === 0xe1) rotation = readRotation(b.subarray(i + 4, end)) || rotation; } else kept.push(b.subarray(i, end)); i = end;
  }
  if (!dropped) return b; kept.push(b.subarray(i));
  if (rotation > 1) kept.splice(1, 0, Uint8Array.of(0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 0x2a, 0, 0, 0, 8, 0, 1, 1, 0x12, 0, 3, 0, 0, 0, 1, 0, rotation, 0, 0, 0, 0, 0, 0));
  const out = new Uint8Array(kept.reduce((a, x) => a + x.length, 0)); let o = 0; for (const x of kept) { out.set(x, o); o += x.length; } return out;
}
function readRotation(d) { // d: after the first 4 bytes of the APP1 segment
  if (String.fromCharCode(...d.subarray(0, 4)) !== 'Exif') return 0; const v = new DataView(d.buffer, d.byteOffset + 6, d.length - 6);
  try { const le = v.getUint16(0) === 0x4949, i = v.getUint32(4, le), n = v.getUint16(i, le); for (let k = 0; k < n; k++) { const o = i + 2 + k * 12; if (v.getUint16(o, le) === 0x112) { const x = v.getUint16(o + 8, le); return x >= 1 && x <= 8 ? x : 0; } } } catch { /* broken EXIF counts as not rotated */ } return 0;
}
