// Read figure files and turn them into something Typst accepts. Knows nothing about the report or the interface
import { importSVG } from './svg.js';
import { imageType, stripMetadata } from './photo.js';
import { b64 } from './engine.js';

export const figureURL = h => h.type === 'svg' ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(h.data) : `data:image/${h.type};base64,${h.data}`;
export const imageSize = u => new Promise((r, x) => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => x(new Error('File hình không đọc được')); i.src = u; });
const PLACEHOLDER = 'Hình bị hỏng, đang để khung trống';
async function encode(draw, type, w, h) { // draw on a canvas, then encode by file extension
  const o = new OffscreenCanvas(w, h), g = o.getContext('2d'); if (type === 'jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); } draw(g); return new Uint8Array(await (await o.convertToBlob({ type: 'image/' + type, quality: .95 })).arrayBuffer());
}
export async function processFigure(n, h) { // → { data, warnings } for the engine. A broken file gives an empty frame, never an exception
  if (/\.svg$/i.test(n)) try {
    const k = await importSVG(h.data);
    if (k.png) { const [w, height] = await imageSize(figureURL(h)); k.svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${height}" viewBox="0 0 ${w} ${height}"><image width="${w}" height="${height}" xlink:href="data:image/png;base64,${k.png}"/></svg>`; }
    return { data: k.svg, warnings: k.warnings };
  } catch (e) { return { data: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60"><rect width="200" height="60" fill="none" stroke="red"/></svg>', warnings: [e.message] }; }
  const type = /\.png$/i.test(n) ? 'png' : 'jpeg'; // Typst decides how to read a figure from its extension
  try {
    let b = b64(h.data); if (imageType(b) !== type) { const a = await createImageBitmap(new Blob([b])); b = await encode(g => g.drawImage(a, 0, 0), type, a.width, a.height); }
    return { data: type === 'jpeg' ? stripMetadata(b) : b, warnings: [] };
  } catch { return { data: await encode(g => { g.strokeStyle = 'red'; g.strokeRect(1, 1, 198, 58); }, type, 200, 60), warnings: [PLACEHOLDER] }; }
}
export async function toPNG(f) { // WebP, GIF, BMP…: Typst cannot read them, so they become PNG. An animated GIF keeps only its first frame
  const a = await createImageBitmap(f); return new File([await encode(g => g.drawImage(a, 0, 0), 'png', a.width, a.height)], f.name.replace(/\.[^.]*$/, '') + '.png', { type: 'image/png' });
}
export const MAX_PHOTO_SIDE = 2400; // px, long side: still over 300 dpi on a landscape A4 page
export async function shrinkPhoto(h) { // an oversized photo → long side MAX_PHOTO_SIDE. Returns the new figure, or null when it is not smaller
  const a = await createImageBitmap(new Blob([b64(h.data)])), k = MAX_PHOTO_SIDE / Math.max(a.width, a.height); if (k >= 1) return null;
  const w = Math.round(a.width * k), height = Math.round(a.height * k), b = await encode(g => { g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, w, height); }, 'jpeg', w, height), data = await new Promise(r => { const d = new FileReader(); d.onload = () => r(d.result.slice(d.result.indexOf(',') + 1)); d.readAsDataURL(new Blob([b])); });
  return data.length < h.data.length ? { type: h.type, data } : null;
}
