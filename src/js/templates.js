// Mẫu riêng của người dùng: một report đã lưu kèm tên và ghi chú (trường template), giữ trong IndexedDB riêng, không chung với bản nháp.
// Chuỗi lưu trong kho và file .template.json là một: đúng định dạng file report, thêm trường template: { name, note }
import { docFile, ghiFile, homNay } from './model.js';

const mo = () => new Promise((r, x) => { const q = indexedDB.open('report-lite-templates', 1); q.onupgradeneeded = () => q.result.createObjectStore('templates', { keyPath: 'name' }); q.onsuccess = () => r(q.result); q.onerror = () => x(q.error); });
async function lam(kieu, f) {
  const db = await mo(); try { return await new Promise((r, x) => { const t = db.transaction('templates', kieu), q = f(t.objectStore('templates')); t.oncomplete = () => r(q.result); t.onabort = () => x(t.error); }); } finally { db.close(); }
}
// Danh sách mẫu, xếp theo tên. Mẫu đọc không được vẫn trả về, kèm loi, để người dùng còn thấy mà xoá hay xuất ra
export const dsMau = async () => (await lam('readonly', s => s.getAll())).map(m => { try { return { ...m, d: docFile(m.report) }; } catch (e) { return { ...m, loi: e.message }; } }).sort((a, b) => a.name.localeCompare(b.name));
export const coMau = async ten => await lam('readonly', s => s.getKey(ten)) != null;
export const xoaMau = ten => lam('readwrite', s => s.delete(ten));
export function luuMau(D, name, note = '') { const { template, review, ...d } = D; return lam('readwrite', s => s.put({ name, note, report: ghiFile({ ...d, template: { name, note } }) })); }

// Report mới từ mẫu: những gì chỉ đúng với report cũ thì làm lại, còn lại giữ nguyên
export function tuMau(report, banDau) {
  const { template, review, ...d } = docFile(report), m = d.meta; m.date = homNay(m.lang); m.id = ''; if (m.lichSu.length) m.lichSu = [['1.0', m.date, banDau[m.lang], m.author]]; return d;
}
