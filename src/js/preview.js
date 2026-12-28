// Trang xem trước: chỉ thay trang nào đổi (worker so mã từng trang).
// Mỗi trang có hai lớp. SVG giữ chữ để bôi đen, link và nhấp đúp. Hình nhìn thấy là canvas vẽ từ chính SVG đó bằng CPU, đúng từng điểm ảnh của màn hình:
// để trình duyệt tự vẽ SVG bằng card màn hình thì nét chữ nhỏ bị đứt, răng cưa
const TOI_DA = 2.4e7; // canvas lớn hơn chừng này điểm ảnh thì để SVG: đã phóng to thì chữ không còn vỡ, mà canvas tốn RAM
export function taoXem(khung, { nhay, mo, doiCo, doiTrang, boQua = () => false, day = () => false }) {
  const kho = document.createElement('div'); kho.className = 'kho'; kho.innerHTML = '<div></div><svg xmlns="http://www.w3.org/2000/svg" width="0" height="0"><defs></defs></svg>'; const [khac, netSvg] = kho.children, net = new Map(); /* id nét chữ → { h, el } */ const to = document.createElement('div'); to.className = 'to'; let khacChu = ''; khung.append(kho, to);
  let lanVe = 0, dauCu = '', zoom = 1, rong = 596; const trang = [];
  // Nét chữ mới. Worker chỉ gửi mỗi nét một lần, nên phải nhận kể cả khi không vẽ trang của lần dựng đó
  function nhanNet(them = []) {
    const moi = them.filter(([id, h]) => net.get(id)?.h !== h);
    if (moi.length) { const t = document.createElementNS('http://www.w3.org/2000/svg', 'defs'); t.innerHTML = moi.map(x => x[1]).join(''); for (const [id, h] of moi) { const el = t.firstElementChild; net.get(id)?.el.remove(); net.set(id, { h, el }); netSvg.firstElementChild.append(el); } }
  }
  function ve({ dau, trang: ds }) { // kết quả của pages.js
    let dauTien = null; lanVe++;
    if (dau.svg != null) { khacChu = dau.svg; khac.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0">${dau.svg}</svg>`; } dauCu = dau.ma;
    ds.forEach(({ ma, w, h, svg }, i) => {
      let t = trang[i]; if (!t) { t = trang[i] = { el: document.createElement('div') }; t.el.className = 'trang'; t.el.dataset.so = i + 1; t.el.t = t; to.append(t.el); gan.observe(t.el); }
      if (svg == null) return; dauTien ??= i; t.ma = ma; t.cao = h; t.ngang = w; t.svg = svg; t.chu = null; if (!i) rong = w; /* theo trang đầu: trang ngang ở giữa không đổi cỡ xem */
      t.el.style.aspectRatio = `${w} / ${h}`; const cu = t.canvas; t.el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${svg}</svg>`; if (cu) t.el.prepend(cu); // hình cũ ở lại tới khi vẽ xong hình mới, để không nháy
      t.net = ''; if (t.gan) veNet(t);
    });
    while (trang.length > ds.length) { const t = trang.pop(); gan.unobserve(t.el); boNet(t); t.el.remove(); } dangO();
    return { so: ds.length, dauTien };
  }
  // Vẽ lớp nhìn thấy. t.net: đã vẽ cho bản nào, cỡ nào
  const boNet = t => { t.net = ''; t.lan = (t.lan || 0) + 1; if (t.canvas) { t.canvas.width = 0; t.canvas.remove(); t.canvas = null; } t.el.classList.remove('net'); };
  let hang = Promise.resolve(); const veNet = t => { hang = hang.then(() => t.gan && ve1Trang(t)).then(() => new Promise(r => setTimeout(r, 0))); }; // từng trang một, nhường chỗ cho cuộn và gõ ở giữa
  async function ve1Trang(t) {
    const d = devicePixelRatio, W = Math.round(rongPx * d), H = Math.round(W * t.cao / t.ngang), dau = t.ma + W; if (!W || t.net === dau) return; if (W * H > TOI_DA) return boNet(t);
    t.net = dau; const lan = t.lan = (t.lan || 0) + 1, id = new Set([...t.svg.matchAll(/href="#([^"]+)"/g)].map(m => m[1]));
    const s = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${t.ngang} ${t.cao}" preserveAspectRatio="none">${khacChu}<defs>${[...id].map(k => net.get(k)?.h || '').join('')}</defs>${t.svg.replace(/<foreignObject[\s\S]*?<\/foreignObject>/g, '')}</svg>`;
    const u = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' })), im = new Image();
    try {
      im.src = u; await im.decode(); if (t.lan !== lan) return;
      const c = document.createElement('canvas'); c.width = W; c.height = H; c.style.width = W / d + 'px'; c.style.height = H / d + 'px';
      const g = c.getContext('2d', { willReadFrequently: true, alpha: false }); /* willReadFrequently: vẽ bằng CPU */ g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(im, 0, 0);
      t.canvas?.remove(); t.canvas = c; t.el.prepend(c); t.el.classList.add('net');
    } catch (e) { console.warn(e); if (t.lan === lan) boNet(t); } finally { URL.revokeObjectURL(u); } // không vẽ được thì SVG vẫn hiện
  }
  let rongPx = 0, henNet = 0; const veLai = () => { for (const t of trang) if (t.gan) veNet(t); };
  const gan = new IntersectionObserver(ds => { for (const x of ds) { const t = x.target.t; t.gan = x.isIntersecting; if (t.gan) veNet(t); else boNet(t); } }, { root: khung, rootMargin: '100% 0px' }); // chỉ giữ hình của trang ở gần
  const chu = e => [...e.querySelectorAll('.tsel')];
  khung.addEventListener('click', e => {
    const a = e.target.closest('a') || document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest('a')).find(Boolean); if (!a || !khung.contains(a)) return; e.preventDefault(); const t = a.dataset.toi || a.querySelector('[data-toi]')?.dataset.toi; const h = a.getAttribute('href') || a.getAttribute('xlink:href');
    if (t) { const [p, y] = t.split(',').map(Number); const el = trang[p - 1]?.el; if (el) khung.scrollTo({ top: el.offsetTop + (y / trang[p - 1].cao) * el.offsetHeight - 60, behavior: 'smooth' }); }
    else if (/^(https?|mailto|file):/i.test(h || '')) mo(h);
  });
  khung.addEventListener('dblclick', e => {
    const chuO = x => (x.querySelector('.tsel') || x).textContent.trim(), g = [e.target, ...document.elementsFromPoint(e.clientX, e.clientY)].map(x => x.closest('.typst-text') || x.closest('.tsel')).find(x => x && chuO(x) && !boQua(chuO(x))); const el = e.target.closest('.trang'); if (!el) return;
    const s = (g?.querySelector('.tsel') || g)?.textContent?.trim(); if (!s) return; const r = el.getBoundingClientRect(); nhay(s, (el.dataset.so - 1 + (e.clientY - r.top) / r.height) / trang.length);
  });
  const co = () => { if (!khung.clientWidth) return; /* đang ẩn */ const w = Math.max(200, khung.clientWidth - 40); const r = (day() ? w : Math.min(w, rong * 1.333)) * zoom, cu = rongPx, cho = khung.scrollTop / khung.scrollHeight; /* day: trang giãn hết khung */ rongPx = Math.round(r * devicePixelRatio) / devicePixelRatio; to.style.setProperty('--rong', rongPx + 'px'); if (cu !== rongPx) khung.scrollTop = cho * khung.scrollHeight; /* đổi cỡ vẫn ở đoạn đang xem */ clearTimeout(henNet); henNet = setTimeout(veLai, 120); doiCo(Math.round(r / (rong * 1.333) * 100)); };
  const dangO = () => { const y = khung.scrollTop + khung.clientHeight * .4; doiTrang(Math.max(0, trang.findLastIndex(t => t.el.offsetTop <= y)) + 1, trang.length); };
  let khungVe = 0; khung.addEventListener('scroll', () => { cancelAnimationFrame(khungVe); khungVe = requestAnimationFrame(dangO); });
  new ResizeObserver(co).observe(khung); addEventListener('resize', co); // đổi tỉ lệ màn hình cũng báo bằng resize
  khung.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); phong(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); }, { passive: false });
  const phong = z => { zoom = Math.min(4, Math.max(.3, z)); co(); return zoom; };
  // Từng dòng chữ và chiều cao của nó, theo thứ tự in. Cộng các translate trong SVG chứ không đo phần tử: đo thì trình duyệt phải dàn cả những trang đang khuất
  const cacChu = () => trang.flatMap((t, i) => t.chu ??= chu(t.el).map(e => {
    let y = 0; for (let g = e.closest('.typst-text')?.parentNode; g && g !== t.el; g = g.parentNode) y += +(/translate\([^,]+,\s*([-\d.]+)/.exec(g.getAttribute('transform') || '')?.[1] || 0); return { s: e.textContent, i, y: y / t.cao };
  }));
  return {
    ve, nhanNet, khung, cacChu, lan: () => lanVe, cho: (i, y) => trang[i].el.offsetTop + y * trang[i].el.offsetHeight, co: () => ({ dau: dauCu, trang: trang.map(t => t.ma) }), phong, zoom: () => zoom,
    hien(cau, tiLe) { // cuộn tới đoạn chứa câu này nếu đang khuất
      const ds = []; for (const t of trang) for (const e of chu(t.el)) if (e.textContent.includes(cau)) ds.push([t, e]); if (!ds.length) return false;
      const vt = ([t]) => trang.indexOf(t) / Math.max(1, trang.length); ds.sort((a, b) => Math.abs(vt(a) - tiLe) - Math.abs(vt(b) - tiLe)); const g = ds[0][1].closest('.typst-text'); if (!g) return false;
      const r = g.getBoundingClientRect(), k = khung.getBoundingClientRect(); if (r.top < k.top + 20 || r.bottom > k.bottom - 20) khung.scrollBy({ top: r.top - k.top - k.height * .35, behavior: 'smooth' }); return true;
    },
    toiTrang(i) { trang[i]?.el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, soTrang: () => trang.length,
  };
}
