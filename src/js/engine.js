// Engine Typst chạy trong worker: khởi động, gửi file đã đổi, hẹn giờ dựng, tự cứu khi hỏng, tự thay khi chậm.
// Không biết gì về giao diện: main.js đưa vào các hàm ở taoEngine
export const b64 = s => Uint8Array.fromBase64 ? Uint8Array.fromBase64(s) : Uint8Array.from(atob(s), c => c.charCodeAt(0)); // cách sau chậm hơn trăm lần, chỉ cho Chrome cũ
export const giai = async id => { // dữ liệu nén nhúng trong file HTML, xem kho() ở build.mjs
  const b = b64(document.getElementById(id).textContent.trim());
  return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
};
export const giaiChu = async id => new TextDecoder().decode(await giai(id));

// tt(s): ghi dòng trạng thái; hinh: Map tên hình → { dat }; dangGo(): đang gõ dở bằng IME;
// dungMot(gui): dựng một lần rồi vẽ, trả kết quả của worker, hoặc null nếu bài đã đổi thành bài khác
// layFont(): font người dùng tự thêm, đọc lại mỗi lần mở engine
export function taoEngine({ tt, hinh, dangGo, dungMot, layFont }) {
  let May = null, so = 0, ok = false, tepMau, cuoi = null; // cuoi: bài dựng lần cuối, để dựng nóng engine dự bị
  let ngung = false; // engine hỏng liên tiếp nên thôi; lần dựng hay lần xuất kế tiếp thì thử lại
  function moMay() { // một worker cùng những gì nó đang giữ
    const u = URL.createObjectURL(new Blob([document.getElementById('d-worker').textContent], { type: 'text/javascript' })), W = new Worker(u), doi = new Map(); let daGui = new Map(), chet = false; URL.revokeObjectURL(u);
    const traHet = hong => { for (const r of doi.values()) r({ hong }); doi.clear(); };
    W.onmessage = e => { const r = doi.get(e.data.so); doi.delete(e.data.so); r?.(e.data); }; W.onerror = e => traHet(e.message || 'worker');
    const goi = (m, chuyen = []) => new Promise(r => { if (chet) return r({ hong: 'khởi động lại' }); m.so = ++so; doi.set(m.so, r); W.postMessage(m, chuyen); });
    return { goi, ban: () => doi.size > 0, tat() { chet = true; W.terminate(); traHet('khởi động lại'); },
      gui(m, g) { // g từ TL.sinh. Chỉ gửi file mới hoặc đã đổi so với lần trước
        const can = new Map(Object.entries(g.tep)); for (const [n, x] of hinh) can.set('/images/' + n, x.dat);
        const dat = {}, bo = []; for (const [k, v] of can) if (daGui.get(k) !== v) dat[k] = v;
        for (const k of daGui.keys()) if (!can.has(k)) bo.push(k); daGui = can; return goi({ ...m, main: g.main, dat, bo });
      } };
  }
  async function napMay(M) {
    const [compiler, renderer] = await Promise.all([giai('d-compiler'), giai('d-renderer')]);
    const fonts = await Promise.all([...document.querySelectorAll('script[id^="d-font-"]')].map(x => giai(x.id)));
    let rieng = []; try { rieng = await layFont(); } catch (e) { console.warn(e); }
    if (!tepMau) { const t = JSON.parse(await giaiChu('d-tep')); for (const k in t) if (t[k].b64) t[k] = b64(t[k].b64); tepMau = t; }
    const k = await M.goi({ viec: 'khoi-dong', compiler, renderer, fonts, rieng, tep: tepMau }, [compiler.buffer, renderer.buffer, ...fonts.map(f => f.buffer), ...rieng.map(f => f.data.buffer)]); if (k.hong) throw new Error(k.hong);
  }
  const goi = (...a) => May.goi(...a), gui = (m, g) => { if (m.viec === 'dung') cuoi = g; return May.gui(m, g); };
  async function khoiDong() {
    ok = false; May?.tat(); const M = May = moMay(); soLan = 0; nhanhNhat = Infinity;
    try { await napMay(M); ok = true; ngung = false; } catch (e) { ngung = true; throw e; }
  }
  async function cho() { // chờ engine dùng được, đã thôi thì khởi động lại một lần
    if (ngung) { ngung = false; tt('Engine gặp sự cố, đang khởi động lại…'); await khoiDong(); }
    while (!ok) { if (ngung) throw new Error('Engine không khởi động lại được'); await new Promise(r => setTimeout(r, 100)); }
  }

  // Bộ nhớ đệm của Typst chỉ có thêm, typst.ts không có cách dọn: càng dựng càng tốn RAM và càng chậm (bài 32 trang: 0.24 s lên 0.66 s sau 90 lần).
  // Nên mở engine dự bị ở nền, dựng sẵn bài đang mở cho nóng, rồi tráo vào lúc engine cũ rảnh. Người đang gõ không phải chờ
  // lan: số lần dựng trước khi thay; hoặc sau `it` lần mà dựng lâu hơn `ms` và hơn `gap` lần lúc nhanh nhất
  const NGHI = { lan: 200, it: 20, ms: 300, gap: 1.5 }; let soLan = 0, nhanhNhat = Infinity, dangThay = false;
  async function thay() {
    if (dangThay || !ok) return; dangThay = true; const cu = May, M = moMay();
    try {
      await napMay(M); const k = await M.gui({ viec: 'dung', co: null }, cuoi); if (k.hong) throw new Error(k.hong);
      while (May === cu && ok && cu.ban()) await new Promise(r => setTimeout(r, 20)); // đang dựng, đang xuất PDF hay xem thử công thức thì để xong đã
      if (May !== cu || !ok) return M.tat(); // trong lúc đó engine cũ đã hỏng và được khởi động lại
      May = M; cu.tat(); E.thay++;
    } catch (e) { console.warn(e); M.tat(); } finally { dangThay = false; soLan = 0; nhanhNhat = Infinity; } // không thay được thì vẫn dùng engine cũ, lần sau thử lại
  }
  const khoiLai = async () => { try { await khoiDong(); return true; } catch (e) { tt('Engine không dựng được: ' + e.message); return false; } };

  // Ngừng gõ mới dựng: chờ ít nhất 0.35 s, bài nặng thì chờ gấp đôi thời gian dựng lần trước
  let dangDung = false, canDung = false, henD, hongLien = 0, lanTruoc = 0;
  const hen = (ms = Math.min(1500, Math.max(350, lanTruoc * 2))) => { clearTimeout(henD); henD = setTimeout(dung, ms); };
  async function dung() {
    if (!ok && !ngung || dangDung) { canDung = true; return; }
    if (dangGo()) return hen(200);
    dangDung = true; canDung = false; let k; const t0 = performance.now(), lau = setTimeout(() => tt('Đang dựng…'), 700);
    try { if (ngung) await cho(); k = await dungMot(gui); lanTruoc = performance.now() - t0; } catch (e) { console.warn(e); tt('Không dựng được: ' + (e.message || e)); } finally { dangDung = false; clearTimeout(lau); }
    if (k?.hong && k.hong !== 'khởi động lại') {
      console.warn(k.hong); ok = false; if (++hongLien > 3) { ngung = true; tt('Engine không dựng được: ' + k.hong.slice(0, 200)); return; }
      tt('Engine gặp sự cố, đang khởi động lại…'); if (await khoiLai()) hen(0); return;
    }
    if (k === null || k?.hong) canDung = true;
    else if (k) {
      hongLien = 0; soLan++; if (k.ms) nhanhNhat = Math.min(nhanhNhat, k.ms);
      if (soLan >= NGHI.lan || soLan >= NGHI.it && k.ms > Math.max(NGHI.ms, NGHI.gap * nhanhNhat)) thay();
    }
    if (canDung) hen();
  }
  async function pdf(sinh) { // engine hỏng giữa chừng thì thử thêm một lần
    let k; for (let lan = 0; lan < 2; lan++) {
      await cho(); tt('Đang xuất PDF…'); k = await gui({ viec: 'pdf', duong: '/pdf.typ' }, sinh()); tt('');
      if (!k.hong) break; console.warn(k.hong); if (k.hong !== 'khởi động lại') await khoiDong();
    }
    if (canDung) hen(0); if (k.hong) throw new Error(k.hong); return k;
  }
  const E = { NGHI, thay: 0, goi, khoiDong, cho, hen, dung, pdf, tepMau: () => tepMau };
  return E;
}
