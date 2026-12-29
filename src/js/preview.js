// The preview: only pages that changed are replaced (the worker compares a hash per page).
// Each page has two layers. The SVG holds the text for selecting, links and double clicks. What you see is a canvas painted by the CPU from that same SVG, matching the screen pixel by pixel:
// when the browser draws the SVG with the graphics card, small text looks broken and jagged
const MAX_PIXELS = 2.4e7; // above this many pixels keep the SVG: at that zoom the text is no longer jagged, and a canvas takes much RAM
export function createPreview(frame, { onJump, openLink, onZoom, onPage, ignore = () => false, fill = () => false }) {
  const store = document.createElement('div'); store.className = 'glyph-store'; store.innerHTML = '<div></div><svg xmlns="http://www.w3.org/2000/svg" width="0" height="0"><defs></defs></svg>'; const [rest, glyphSvg] = store.children, glyphs = new Map(); /* glyph id → { h, el } */ const sheet = document.createElement('div'); sheet.className = 'paper'; let restText = ''; frame.append(store, sheet);
  let drawCount = 0, headHash = '', zoom = 1, pageWidth = 596; const pages = [];
  // New glyphs. The worker sends each one only once, so they must be received even when the pages of that build are not drawn
  function receiveGlyphs(added = []) {
    const fresh = added.filter(([id, h]) => glyphs.get(id)?.h !== h);
    if (fresh.length) { const t = document.createElementNS('http://www.w3.org/2000/svg', 'defs'); t.innerHTML = fresh.map(x => x[1]).join(''); for (const [id, h] of fresh) { const el = t.firstElementChild; glyphs.get(id)?.el.remove(); glyphs.set(id, { h, el }); glyphSvg.firstElementChild.append(el); } }
  }
  function draw({ head, pages: list }) { // the result of pages.js
    let first = null; drawCount++;
    if (head.svg != null) { restText = head.svg; rest.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="0" height="0">${head.svg}</svg>`; } headHash = head.hash;
    list.forEach(({ hash, w, h, svg }, i) => {
      let t = pages[i]; if (!t) { t = pages[i] = { el: document.createElement('div') }; t.el.className = 'sheet'; t.el.dataset.number = i + 1; t.el.t = t; sheet.append(t.el); observer.observe(t.el); }
      if (svg == null) return; first ??= i; t.hash = hash; t.height = h; t.width = w; t.svg = svg; t.texts = null; if (!i) pageWidth = w; /* from the first page: a landscape page in the middle must not change the zoom */
      t.el.style.aspectRatio = `${w} / ${h}`; const old = t.canvas; t.el.innerHTML = `<svg viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg">${svg}</svg>`; if (old) t.el.prepend(old); // the old picture stays until the new one is painted, so nothing flickers
      t.drawn = ''; if (t.near) drawSharp(t);
    });
    while (pages.length > list.length) { const t = pages.pop(); observer.unobserve(t.el); dropSharp(t); t.el.remove(); } reportPage();
    return { count: list.length, first };
  }
  // Paint the visible layer. t.drawn: which version and size it was painted for
  const dropSharp = t => { t.drawn = ''; t.turn = (t.turn || 0) + 1; if (t.canvas) { t.canvas.width = 0; t.canvas.remove(); t.canvas = null; } t.el.classList.remove('sharp'); };
  let queue = Promise.resolve(); const drawSharp = t => { queue = queue.then(() => t.near && drawPage(t)).then(() => new Promise(r => setTimeout(r, 0))); }; // one page at a time, leaving room for scrolling and typing in between
  async function drawPage(t) {
    const d = devicePixelRatio, W = Math.round(widthPx * d), H = Math.round(W * t.height / t.width), stamp = t.hash + W; if (!W || t.drawn === stamp) return; if (W * H > MAX_PIXELS) return dropSharp(t);
    t.drawn = stamp; const turn = t.turn = (t.turn || 0) + 1, id = new Set([...t.svg.matchAll(/href="#([^"]+)"/g)].map(m => m[1]));
    const s = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${t.width} ${t.height}" preserveAspectRatio="none">${restText}<defs>${[...id].map(k => glyphs.get(k)?.h || '').join('')}</defs>${t.svg.replace(/<foreignObject[\s\S]*?<\/foreignObject>/g, '')}</svg>`;
    const u = URL.createObjectURL(new Blob([s], { type: 'image/svg+xml' })), im = new Image();
    try {
      im.src = u; await im.decode(); if (t.turn !== turn) return;
      const c = document.createElement('canvas'); c.width = W; c.height = H; c.style.width = W / d + 'px'; c.style.height = H / d + 'px';
      const g = c.getContext('2d', { willReadFrequently: true, alpha: false }); /* willReadFrequently: paint with the CPU */ g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.drawImage(im, 0, 0);
      t.canvas?.remove(); t.canvas = c; t.el.prepend(c); t.el.classList.add('sharp');
    } catch (e) { console.warn(e); if (t.turn === turn) dropSharp(t); } finally { URL.revokeObjectURL(u); } // when it cannot be painted the SVG is still shown
  }
  let widthPx = 0, sharpTimer = 0; const redraw = () => { for (const t of pages) if (t.near) drawSharp(t); };
  const observer = new IntersectionObserver(entries => { for (const x of entries) { const t = x.target.t; t.near = x.isIntersecting; if (t.near) drawSharp(t); else dropSharp(t); } }, { root: frame, rootMargin: '100% 0px' }); // only pages nearby keep their picture
  const textNodes = e => [...e.querySelectorAll('.tsel')];
  frame.addEventListener('click', e => {
    const a = e.target.closest('a') || document.elementsFromPoint(e.clientX, e.clientY).map(x => x.closest('a')).find(Boolean); if (!a || !frame.contains(a)) return; e.preventDefault(); const t = a.dataset.goto || a.querySelector('[data-goto]')?.dataset.goto; const h = a.getAttribute('href') || a.getAttribute('xlink:href');
    if (t) { const [p, y] = t.split(',').map(Number); const el = pages[p - 1]?.el; if (el) frame.scrollTo({ top: el.offsetTop + (y / pages[p - 1].height) * el.offsetHeight - 60, behavior: 'smooth' }); }
    else if (/^(https?|mailto|file):/i.test(h || '')) openLink(h);
  });
  frame.addEventListener('dblclick', e => {
    const textIn = x => (x.querySelector('.tsel') || x).textContent.trim(), g = [e.target, ...document.elementsFromPoint(e.clientX, e.clientY)].map(x => x.closest('.typst-text') || x.closest('.tsel')).find(x => x && textIn(x) && !ignore(textIn(x))); const el = e.target.closest('.sheet'); if (!el) return;
    const s = (g?.querySelector('.tsel') || g)?.textContent?.trim(); if (!s) return; const r = el.getBoundingClientRect(); onJump(s, (el.dataset.number - 1 + (e.clientY - r.top) / r.height) / pages.length);
  });
  const resize = () => { if (!frame.clientWidth) return; /* hidden */ const w = Math.max(200, frame.clientWidth - 40); const r = (fill() ? w : Math.min(w, pageWidth * 1.333)) * zoom, old = widthPx, place = frame.scrollTop / frame.scrollHeight; /* fill: the page takes the whole frame */ widthPx = Math.round(r * devicePixelRatio) / devicePixelRatio; sheet.style.setProperty('--page-width', widthPx + 'px'); if (old !== widthPx) frame.scrollTop = place * frame.scrollHeight; /* stay at the same passage after a resize */ clearTimeout(sharpTimer); sharpTimer = setTimeout(redraw, 120); onZoom(Math.round(r / (pageWidth * 1.333) * 100)); };
  const reportPage = () => { const y = frame.scrollTop + frame.clientHeight * .4; onPage(Math.max(0, pages.findLastIndex(t => t.el.offsetTop <= y)) + 1, pages.length); };
  let frameRequest = 0; frame.addEventListener('scroll', () => { cancelAnimationFrame(frameRequest); frameRequest = requestAnimationFrame(reportPage); });
  new ResizeObserver(resize).observe(frame); addEventListener('resize', resize); // a change of the screen scale is also reported by resize
  frame.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); setZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1)); }, { passive: false });
  const setZoom = z => { zoom = Math.min(4, Math.max(.3, z)); resize(); return zoom; };
  // Each line of text and its height, in print order. The translates in the SVG are added up instead of measuring elements: measuring would force the browser to lay out pages that are out of sight
  const allText = () => pages.flatMap((t, i) => t.texts ??= textNodes(t.el).map(e => {
    let y = 0; for (let g = e.closest('.typst-text')?.parentNode; g && g !== t.el; g = g.parentNode) y += +(/translate\([^,]+,\s*([-\d.]+)/.exec(g.getAttribute('transform') || '')?.[1] || 0); return { s: e.textContent, i, y: y / t.height };
  }));
  return {
    draw, receiveGlyphs, frame, allText, drawCount: () => drawCount, offsetOf: (i, y) => pages[i].el.offsetTop + y * pages[i].el.offsetHeight, have: () => ({ head: headHash, pages: pages.map(t => t.hash) }), setZoom, zoom: () => zoom,
    reveal(phrase, ratio) { // scroll to the passage that contains this phrase, if it is out of sight
      const matches = []; for (const t of pages) for (const e of textNodes(t.el)) if (e.textContent.includes(phrase)) matches.push([t, e]); if (!matches.length) return false;
      const position = ([t]) => pages.indexOf(t) / Math.max(1, pages.length); matches.sort((a, b) => Math.abs(position(a) - ratio) - Math.abs(position(b) - ratio)); const g = matches[0][1].closest('.typst-text'); if (!g) return false;
      const r = g.getBoundingClientRect(), k = frame.getBoundingClientRect(); if (r.top < k.top + 20 || r.bottom > k.bottom - 20) frame.scrollBy({ top: r.top - k.top - k.height * .35, behavior: 'smooth' }); return true;
    },
    goToPage(i) { pages[i]?.el.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, pageCount: () => pages.length,
  };
}
