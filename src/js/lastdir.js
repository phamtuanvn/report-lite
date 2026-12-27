// Nhớ thư mục dùng lần cuối cho hộp chọn file, còn nguyên khi đóng rồi mở lại. Trình duyệt tự nhớ thì không chắc: mỗi loại hộp nhớ riêng, và mở tool từ file thì có lúc quên.
// Giữ handle của file (hay thư mục) vừa chọn trong IndexedDB riêng. Trình duyệt không cho giữ thì chỉ nhớ tới khi đóng cửa sổ
const mo = () => new Promise((r, x) => { const q = indexedDB.open('report-lite-last-dir', 1); q.onupgradeneeded = () => q.result.createObjectStore('last'); q.onsuccess = () => r(q.result); q.onerror = () => x(q.error); });
async function kho(kieu, f) { const db = await mo(); try { return await new Promise((r, x) => { const t = db.transaction('last', kieu), q = f(t.objectStore('last')); t.oncomplete = () => r(q.result); t.onabort = () => x(t.error); }); } finally { db.close(); } }
const nho = {};
export function nhoCho(loai, h) { nho[loai] = h; kho('readwrite', s => s.put(h, loai)).catch(e => console.warn(e)); }

// Gửi handle của file đang mở qua một lần tải lại trang (đổi ngôn ngữ): cất vào rồi lấy ra đúng một lần. Không cất được thì thôi, lần lưu sau hỏi chỗ lưu
export async function guiTep(h) { const k = 'gui/' + crypto.randomUUID(); try { await kho('readwrite', s => s.put(h, k)); return k; } catch (e) { console.warn(e); return null; } }
export async function nhanTep(k) { try { const h = await kho('readonly', s => s.get(k)); await kho('readwrite', s => s.delete(k)); return h || null; } catch (e) { console.warn(e); return null; } }

// hop: showSaveFilePicker… Mở hộp ở chỗ dùng lần cuối của loai; chưa có thì ở duPhong. Chọn xong thì nhớ chỗ mới
export async function chonCho(hop, loai, o, duPhong = null) {
  const cho = await kho('readonly', s => s.get(loai)).catch(() => null) || nho[loai] || duPhong; let k; // đọc lại từ kho: cửa sổ khác có thể vừa đổi
  try { k = await window[hop]({ id: loai, ...o, ...(cho ? { startIn: cho } : {}) }); }
  catch (e) { if (!cho || e.name === 'AbortError') throw e; console.warn(e); k = await window[hop]({ id: loai, ...o }); } // chỗ cũ không dùng được nữa
  nhoCho(loai, Array.isArray(k) ? k[0] : k); return k;
}
