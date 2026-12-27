// Font người dùng tự thêm, giữ trong IndexedDB riêng của trình duyệt này, không đi theo file report. Kho 'info': những gì Typst đọc được từ file; kho 'data': cả file, chỉ lấy ra khi mở engine
import { RIENG, gomFont, soatFont } from './model.js';

const mo = () => new Promise((r, x) => { const q = indexedDB.open('report-lite-fonts', 1); q.onupgradeneeded = () => { q.result.createObjectStore('info', { keyPath: 'id' }); q.result.createObjectStore('data'); }; q.onsuccess = () => r(q.result); q.onerror = () => x(q.error); });
async function lam(kieu, f) {
  const db = await mo(); try { return await new Promise((r, x) => { const t = db.transaction(['info', 'data'], kieu), q = f(t.objectStore('info'), t.objectStore('data')); t.oncomplete = () => r(q?.result); t.onabort = () => x(t.error); }); } finally { db.close(); }
}
const mat = x => x.info.map(i => [i.family, i.variant.style, i.variant.weight, i.variant.stretch].join('/'));
let ds = [];
export async function docFont() { ds = await lam('readonly', i => i.getAll()); RIENG.clear(); for (const [k, v] of gomFont(ds)) RIENG.set(k, v); }
export async function layFont() { // cho engine: [{ id, info, data }]
  const d = await lam('readonly', i => i.getAll()); return (await Promise.all(d.map(async x => ({ ...x, data: await lam('readonly', (_, k) => k.get(x.id)) })))).filter(x => x.data);
}
// thongTin(data): hỏi Typst trong worker. Trả các họ font đã thêm và lý do của từng file không nhận
export async function themFont(files, thongTin) {
  const them = new Set(), loi = [];
  for (const f of files) try {
    const data = new Uint8Array(await f.arrayBuffer()), { id, info } = await thongTin(data), hong = soatFont(info); if (hong) { loi.push(`${f.name}: ${hong}`); continue; }
    const m = mat({ info }), cu = ds.filter(x => x.id !== id && mat(x).every(y => m.includes(y))); // bản khác của đúng kiểu chữ này thì thay
    await lam('readwrite', (i, d) => { for (const x of cu) { i.delete(x.id); d.delete(x.id); } i.put({ id, info }); d.put(data, id); }); await docFont(); them.add(info[0].family);
  } catch (e) { console.warn(e); loi.push(`${f.name}: ${e.message || e}`); }
  return { them: [...them], loi };
}
export async function xoaFont(ids) { await lam('readwrite', (i, d) => { for (const x of ids) { i.delete(x); d.delete(x); } }); await docFont(); }
