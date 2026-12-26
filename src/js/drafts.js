// Bản nháp tự lưu trong IndexedDB của trình duyệt. Kho 'nhap' có hai loại mục:
//   'cuoi' hoặc 'nhap/…': một bản nháp { d: chữ và thông tin, sua: có thay đổi chưa lưu ra file, luc, hinh: [[tên hình, mã]], hong }
//   'hinh/…': một hình. Mỗi giá trị chỉ được 133 MB nên hình nằm riêng, và chỉ ghi khi chưa có
// Mỗi cửa sổ một bản nháp, giữ bằng Web Locks để cửa sổ khác không ghi đè. Đóng cửa sổ thì khoá tự nhả, lần mở sau nhận lại
import { docFile, ghiFile } from './model.js';

const laHinh = k => String(k).startsWith('hinh/'), NHO = 'report-lite-nhap';
// Nhận bản nháp k về cửa sổ này: trả hàm nhả, hoặc null nếu cửa sổ khác đang giữ
const giu = k => new Promise(r => { if (!navigator.locks) return r(() => {}); navigator.locks.request('report-lite/' + k, { ifAvailable: true }, l => l ? new Promise(nha => r(nha)) : r(null)).catch(() => r(() => {})); });

// lay(): { D, sua } của lúc ghi; xong(e): gọi sau mỗi lần ghi, e là lỗi nếu có; ban: bản của tool, để biết bản nháp nào bản này đã thử mà không đọc được
export function taoNhap({ lay, xong, ban }) {
  let ma = 'cuoi', hen, noi = null, dangMo = null; // noi: kết nối giữ sẵn, để lúc rời trang ghi được ngay
  const maHinh = new WeakMap(), daCo = new Set(); // hình trong D.images → mã. Hình đổi thì là đối tượng mới nên có mã mới. daCo: mã chắc chắn đã nằm trong kho
  const mo = () => noi ? Promise.resolve(noi) : dangMo ??= new Promise((r, x) => {
    const q = indexedDB.open('report-lite', 1), bo = () => { noi = null; }; q.onupgradeneeded = () => q.result.createObjectStore('nhap'); q.onerror = () => { dangMo = null; x(q.error); };
    q.onsuccess = () => { dangMo = null; noi = q.result; noi.onclose = bo; noi.onversionchange = () => { noi?.close(); bo(); }; r(noi); };
  });
  const lam = (db, f) => new Promise((r, x) => { const t = db.transaction('nhap', 'readwrite'); t.oncomplete = () => r(); t.onabort = () => x(t.error); try { f(t.objectStore('nhap'), e => { x(e); t.abort(); }, t); } catch (e) { x(e); t.abort(); } });
  const kho = async f => { try { return await lam(await mo(), f); } catch (e) { if (e?.name !== 'InvalidStateError') throw e; noi = null; return lam(await mo(), f); } }; // kết nối đã đóng thì mở lại
  function muc() { // mục cần ghi cho bài hiện tại
    const { D, sua } = lay(), ds = Object.entries(D.images).map(([n, h]) => { if (!maHinh.has(h)) maHinh.set(h, 'hinh/' + crypto.randomUUID()); return [n, maHinh.get(h), h]; });
    return { ds, k: { d: ghiFile({ ...D, images: {} }), sua, luc: Date.now(), hinh: ds.map(x => x.slice(0, 2)) } };
  }
  async function ghi() {
    clearTimeout(hen);
    try {
      let ds; await kho((s, hong) => {
        const m = muc(); ds = m.ds; s.put(m.k, ma); const can = new Set(ds.map(x => x[1]));
        s.getAllKeys().onsuccess = e => { try {
          const co = new Set(e.target.result), don = () => { for (const k of co) if (laHinh(k) && !can.has(k)) s.delete(k); }, khac = [...co].filter(k => !laHinh(k) && k !== ma); let con = khac.length;
          for (const [, m, h] of ds) if (!co.has(m)) s.put(h, m); if (!con) don(); // hình không bản nháp nào còn dùng thì xoá
          for (const k of khac) s.get(k).onsuccess = e => { for (const x of e.target.result?.hinh || []) can.add(x[1]); if (!--con) don(); };
        } catch (x) { hong(x); } };
      });
      daCo.clear(); for (const x of ds) daCo.add(x[1]); xong(null);
    } catch (e) { console.warn(e); xong(e); }
  }
  function ghiGap() { // sắp rời trang: gửi hết trong một nhịp rồi chốt, không chờ gì
    if (!noi) return ghi();
    lam(noi, (s, _, t) => { const { ds, k } = muc(); s.put(k, ma); for (const [, m, h] of ds) if (!daCo.has(m)) s.put(h, m); t.commit(); }).catch(e => console.warn(e));
  }
  // Bản nháp mới nhất chưa cửa sổ nào giữ: { d, sua, con, loi }. con: số bản chưa lưu khác, loi: có bản đọc không được
  async function doc() {
    const ds = []; let ra = null, con = 0, loi = null, cu = null; try { cu = sessionStorage[NHO]; } catch { /* bị chặn thì thôi */ }
    await kho(s => { s.getAllKeys().onsuccess = e => { for (const m of e.target.result) if (!laHinh(m)) s.get(m).onsuccess = e => { ds.push([m, e.target.result]); }; }; });
    for (const [m, k] of ds.sort((a, b) => (b[0] === cu) - (a[0] === cu) || (b[1].luc || 0) - (a[1].luc || 0))) { // tải lại trang thì về đúng bài của nó
      if (k.hong === ban) continue; const nha = await giu(m); if (!nha) continue;
      if (ra) { if (k.sua) con++; else await kho(s => s.delete(m)); nha(); continue; }
      try {
        const d = docFile(k.d), h = {}; // bản cũ thì hình nằm ngay trong d
        if (k.hinh) { await kho(s => { for (const [n, m] of k.hinh) s.get(m).onsuccess = e => { const x = e.target.result; if (x) { h[n] = x; maHinh.set(x, m); } }; }); d.images = h; }
        ra = { d, sua: k.sua }; ma = m;
      } catch (e) { loi = e; await kho(s => s.put({ ...k, hong: ban }, m)); nha(); } // cất đó, bản tool khác sẽ thử lại
    }
    if (!ra) { ma = 'cuoi'; if (ds.some(x => x[0] === 'cuoi') || !await giu('cuoi')) { ma = 'nhap/' + crypto.randomUUID(); await giu(ma); } }
    try { sessionStorage[NHO] = ma; } catch { /* bị chặn thì thôi */ } return { ...ra, con, loi };
  }
  return { doc, ghi, ghiGap, hen: () => { clearTimeout(hen); hen = setTimeout(ghi, 900); } };
}
