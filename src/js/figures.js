// Đọc file hình và xử lý thành thứ Typst nhận được. Không biết gì về bài hay giao diện
import { nhapSVG } from './svg.js';
import { loaiAnh, bocThongTin } from './photo.js';
import { b64 } from './engine.js';

export const urlHinh = h => h.type === 'svg' ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(h.data) : `data:image/${h.type};base64,${h.data}`;
export const kichThuoc = u => new Promise((r, x) => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.onerror = () => x(new Error('File hình không đọc được')); i.src = u; });
const THAY = 'Hình bị hỏng, đang để khung trống';
async function veLai(ve, duoi, w, c) { // vẽ lên canvas rồi mã hoá theo đuôi file
  const o = new OffscreenCanvas(w, c), g = o.getContext('2d'); if (duoi === 'jpeg') { g.fillStyle = '#fff'; g.fillRect(0, 0, w, c); } ve(g); return new Uint8Array(await (await o.convertToBlob({ type: 'image/' + duoi, quality: .95 })).arrayBuffer());
}
export async function xuLyHinh(n, h) { // → { dat, canh } cho engine. Hỏng thì trả khung trống, không ném lỗi
  if (/\.svg$/i.test(n)) try {
    const k = await nhapSVG(h.data);
    if (k.png) { const [w, c] = await kichThuoc(urlHinh(h)); k.svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${w}" height="${c}" viewBox="0 0 ${w} ${c}"><image width="${w}" height="${c}" xlink:href="data:image/png;base64,${k.png}"/></svg>`; }
    return { dat: k.svg, canh: k.canh };
  } catch (e) { return { dat: '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="60"><rect width="200" height="60" fill="none" stroke="red"/></svg>', canh: [e.message] }; }
  const duoi = /\.png$/i.test(n) ? 'png' : 'jpeg'; // Typst đọc hình theo đuôi file
  try {
    let b = b64(h.data); if (loaiAnh(b) !== duoi) { const a = await createImageBitmap(new Blob([b])); b = await veLai(g => g.drawImage(a, 0, 0), duoi, a.width, a.height); }
    return { dat: duoi === 'jpeg' ? bocThongTin(b) : b, canh: [] };
  } catch { return { dat: await veLai(g => { g.strokeStyle = 'red'; g.strokeRect(1, 1, 198, 58); }, duoi, 200, 60), canh: [THAY] }; }
}
export async function sangPNG(f) { // WebP, GIF, BMP…: Typst không đọc được nên đổi ra PNG. GIF động chỉ còn khung đầu
  const a = await createImageBitmap(f); return new File([await veLai(g => g.drawImage(a, 0, 0), 'png', a.width, a.height)], f.name.replace(/\.[^.]*$/, '') + '.png', { type: 'image/png' });
}
export const CANH_ANH = 2400; // px, cạnh dài: in ngang trang A4 vẫn hơn 300 dpi
export async function thuNho(h) { // ảnh chụp quá to → cạnh dài CANH_ANH. Trả hình mới, hoặc null nếu không nhẹ hơn
  const a = await createImageBitmap(new Blob([b64(h.data)])), k = CANH_ANH / Math.max(a.width, a.height); if (k >= 1) return null;
  const w = Math.round(a.width * k), c = Math.round(a.height * k), b = await veLai(g => { g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, w, c); }, 'jpeg', w, c), data = await new Promise(r => { const d = new FileReader(); d.onload = () => r(d.result.slice(d.result.indexOf(',') + 1)); d.readAsDataURL(new Blob([b])); });
  return data.length < h.data.length ? { type: h.type, data } : null;
}
