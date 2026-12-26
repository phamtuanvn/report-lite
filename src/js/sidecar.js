// Bản sao để xem khi không có tool: mỗi lần lưu abc.report.json thì sinh lại thư mục abc.files cạnh nó, gồm text.txt và figs/.
// Một chiều: file report là bản gốc, tool không bao giờ đọc ngược thư mục này
import { tenRef, vietBib } from './model.js';
import { b64 } from './engine.js';

const GHI = { mode: 'readwrite' }, DAU = 'README.txt', ma = new TextEncoder();
export const tenThuMuc = tep => tep.replace(/(\.report)?\.json$/i, '') + '.files';
export function banSao(D, tep) { // → Map đường dẫn trong thư mục → nội dung (Uint8Array)
  const m = D.meta, ra = new Map(), co = new Set(), hinh = [];
  for (const [n, h] of Object.entries(D.images)) { // tên hình trong file report có thể chứa thứ Windows không nhận, hay chỉ khác nhau chữ hoa chữ thường
    const [, a, z] = /^(.*?)(\.[^.]*)?$/s.exec(n.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/^\.+/, '_')); let t = a + (z ?? ''); for (let i = 2; co.has(t.toLowerCase()); i++) t = `${a}-${i}${z ?? ''}`;
    co.add(t.toLowerCase()); hinh.push('figs/' + t); ra.set('figs/' + t, h.type === 'svg' ? ma.encode(h.data) : b64(h.data));
  }
  const ref = r => r.type === 'bib' ? vietBib(r) : `@${r.key}: ${[tenRef(r), r.author, r.no, r.date, r.url].filter(Boolean).join(', ')}`;
  ra.set('text.txt', ma.encode([[m.title, m.subtitle, [m.id, m.date, m.author, m.dept].filter(Boolean).join(' | ')].filter(Boolean).join('\n'), D.text.trim(), D.refs.map(ref).join('\n')].filter(Boolean).join('\n\n----------\n\n') + '\n'));
  ra.set(DAU, ma.encode(`Report Lite tự sinh lại thư mục này mỗi lần lưu ${tep}. Chỉ để xem: sửa ở đây thì lần lưu sau sẽ mất, và không vào report.\n\n${['text.txt', ...hinh].join('\n')}\n`));
  return ra;
}

const docTep = async (tm, ten) => { try { return new Uint8Array(await (await (await tm.getFileHandle(ten)).getFile()).arrayBuffer()); } catch (e) { if (e.name === 'NotFoundError') return null; throw e; } };
export async function ghiBanSao(goc, tep, ds) { // goc: thư mục chứa file report. Chỉ ghi file khác với trên đĩa, chỉ xoá hình do chính tool sinh ra lần trước (README.txt có ghi)
  const tm = await goc.getDirectoryHandle(tenThuMuc(tep), { create: true }), figs = await tm.getDirectoryHandle('figs', { create: true });
  const cu = new TextDecoder().decode(await docTep(tm, DAU) ?? new Uint8Array()).split(/\r?\n/).filter(x => /^figs\/[^\\/]+$/.test(x)), moi = new Set([...ds.keys()].map(x => x.toLowerCase()));
  for (const [d, b] of ds) {
    const o = d.startsWith('figs/') ? figs : tm, ten = d.replace('figs/', ''), a = await docTep(o, ten); if (a?.length === b.length && a.every((x, i) => x === b[i])) continue;
    const w = await (await o.getFileHandle(ten, { create: true })).createWritable(); await w.write(b); await w.close();
  }
  for (const d of cu) if (!moi.has(d.toLowerCase())) await figs.removeEntry(d.slice(5)).catch(e => { if (e.name !== 'NotFoundError') throw e; });
}

// Trình duyệt chỉ cho ghi vào thư mục người dùng đã chọn. Nhớ các thư mục đó trong IndexedDB riêng; trình duyệt không cho nhớ thì chỉ nhớ tới khi đóng cửa sổ
const mo = () => new Promise((r, x) => { const q = indexedDB.open('report-lite-folders', 1); q.onupgradeneeded = () => q.result.createObjectStore('folders', { autoIncrement: true }); q.onsuccess = () => r(q.result); q.onerror = () => x(q.error); });
async function kho(kieu, f) { const db = await mo(); try { return await new Promise((r, x) => { const t = db.transaction('folders', kieu), q = f(t.objectStore('folders')); t.oncomplete = () => r(q.result); t.onabort = () => x(t.error); }); } finally { db.close(); } }
let nho = null;
async function trong(h, tep) { // thư mục chứa file report, nếu nó nằm trong h (kể cả nằm sâu bên trong)
  const d = await h.resolve(tep); if (!d) return null; for (const x of d.slice(0, -1)) h = await h.getDirectoryHandle(x); return h;
}
export async function timThuMuc(tep) { // thư mục đã chọn trước đây mà có chứa tep và còn quyền ghi
  if (!nho) try { nho = await kho('readonly', s => s.getAll()); } catch (e) { console.warn(e); nho = []; }
  for (const h of nho) try { if (await h.resolve(tep) && (await h.queryPermission(GHI) === 'granted' || await h.requestPermission(GHI) === 'granted')) return await trong(h, tep); } catch (e) { console.warn(e); } // thư mục đã bị xoá, hay trình duyệt không cho hỏi quyền lúc này
  return null;
}
export async function chonThuMuc(tep) { // mở hộp chọn. Trả null nếu thư mục vừa chọn không chứa tep
  const h = await showDirectoryPicker({ id: 'kem', startIn: tep, ...GHI }), t = await trong(h, tep); if (!t) return null;
  for (const x of nho) if (await x.isSameEntry(h)) return t; nho.push(h); kho('readwrite', s => s.add(h)).catch(e => console.warn(e)); return t;
}
