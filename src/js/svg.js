// Nhập SVG: nướng CSS thành thuộc tính (Typst không đọc biến CSS), đổi font, bỏ thứ chạy được.
const THUOC = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'marker-start', 'marker-mid', 'marker-end', 'visibility'];
const THUOC_CHU = ['font-size', 'font-weight', 'font-style', 'letter-spacing', 'paint-order', 'text-anchor', 'dominant-baseline', 'text-decoration-line'];
const THUOC_NHOM = ['opacity', 'clip-path', 'mask', 'filter'];
const KHONG_VE = new Set(['defs', 'marker', 'symbol', 'clipPath', 'mask', 'pattern', 'linearGradient', 'radialGradient', 'filter', 'title', 'desc', 'metadata']);

// Tên đầu là font đóng gói (engine dùng khi xuất PDF); tên sau cùng bề rộng để trình duyệt vẽ trang xem trước giống PDF.
export function doiFont(ho) {
  const x = ho.toLowerCase();
  if (/mono|courier|consol|menlo/.test(x)) return 'DejaVu Sans Mono, Consolas, monospace';
  if (/biz ud/.test(x)) return ho;
  if (/narrow|condensed/.test(x)) return 'TeX Gyre Heros, Arial Narrow, Arial, sans-serif';
  if (/times|libertin|georgia|cambria|mincho|明朝|(^|[^-])\bserif/.test(x) && !/sans/.test(x)) return 'Tinos, Times New Roman, serif';
  return 'Arimo, Arial, Helvetica, sans-serif';
}

function lamSach(goc) {
  goc.querySelectorAll('script,iframe,object,embed,audio,video,animate,animateTransform,animateMotion,set').forEach(e => e.remove());
  for (const e of [goc, ...goc.querySelectorAll('*')]) for (const a of [...e.attributes]) {
    if (/^on/i.test(a.name)) e.removeAttribute(a.name);
    else if (/(^|:)href$/i.test(a.name) && !/^(#|data:image\/)/i.test(a.value.trim())) e.removeAttribute(a.name);
  }
}

// Nét vẽ được <use> dùng lại thừa kế màu từ chỗ dùng, nên không được ghi cứng màu tính ở chỗ gốc (matplotlib vẽ chữ kiểu này).
// Tìm thuộc tính nào là thừa kế: đặt lên cha của nét gốc hai bộ giá trị khác nhau, giá trị nào đổi theo cha cả hai lần là thừa kế.
const THU = { fill: ['#010203', '#040506'], 'fill-opacity': ['.11', '.22'], 'fill-rule': ['evenodd', 'nonzero'], stroke: ['#010203', '#040506'], 'stroke-width': ['11px', '22px'], 'stroke-opacity': ['.11', '.22'], 'stroke-dasharray': ['11px', '22px'], 'stroke-dashoffset': ['11px', '22px'], 'stroke-linecap': ['round', 'square'], 'stroke-linejoin': ['round', 'bevel'], 'stroke-miterlimit': ['11', '22'],
  'marker-start': ['url(#t1)', 'url(#t2)'], 'marker-mid': ['url(#t1)', 'url(#t2)'], 'marker-end': ['url(#t1)', 'url(#t2)'], visibility: ['hidden', 'visible'], 'font-size': ['11px', '22px'], 'font-weight': ['300', '800'], 'font-style': ['italic', 'normal'], 'font-family': ['t1', 't2'], 'letter-spacing': ['11px', '22px'], 'paint-order': ['stroke', 'markers'], 'text-anchor': ['middle', 'end'], 'dominant-baseline': ['middle', 'hanging'] };
function timThuaKe(s) { // Trả { ke: phần tử → các thuộc tính thừa kế từ chỗ dùng, boc: nét gốc cũng tự hiện trong hình → thuộc tính của cha }
  const dich = new Set(), ke = new Map(), boc = new Map();
  for (const u of s.querySelectorAll('use')) { const h = u.getAttribute('href') || u.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || '', t = h[0] === '#' && s.querySelector('#' + CSS.escape(h.slice(1))); if (t) dich.add(t); }
  if (!dich.size) return { ke, boc };
  for (const t of dich) { let c = t; while (c && c !== s && !KHONG_VE.has(c.localName)) c = c.parentElement; if (c === s) { const g = getComputedStyle(t.parentElement); boc.set(t, Object.fromEntries(Object.keys(THU).map(k => [k, g.getPropertyValue(k)]).filter(([k, v]) => v && v !== 'normal' && !(k.startsWith('marker') && v === 'none')))); } }
  const cha = [...new Set([...dich].map(t => t.parentElement))], cu = cha.map(e => e.getAttribute('style')), ds = [...new Set([...dich].flatMap(t => [t, ...t.querySelectorAll('*')]))], lan = [];
  for (const i of [0, 1]) {
    for (const e of cha) for (const k in THU) e.style.setProperty(k, THU[k][i], 'important'); const g = getComputedStyle(cha[0]), goc = Object.fromEntries(Object.keys(THU).map(k => [k, g.getPropertyValue(k)]));
    lan.push(ds.map(e => { const c = getComputedStyle(e); return new Set(Object.keys(THU).filter(k => c.getPropertyValue(k) === goc[k])); }));
  }
  cha.forEach((e, i) => cu[i] === null ? e.removeAttribute('style') : e.setAttribute('style', cu[i]));
  ds.forEach((e, i) => ke.set(e, new Set([...lan[0][i]].filter(k => lan[1][i].has(k))))); return { ke, boc };
}

export async function nhapSVG(text) {
  const canh = []; const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const svg = doc.documentElement;
  if (svg.localName !== 'svg' || doc.querySelector('parsererror')) throw new Error('File SVG không đọc được');
  lamSach(svg);
  svg.querySelectorAll('metadata,[id$="-src"][display="none"]').forEach(e => e.remove()); // mã bản vẽ: giữ ở bản gốc, không cần khi dàn trang
  const [, , vw, vh] = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
  const so = a => { const v = svg.getAttribute(a); return v && !v.includes('%') ? parseFloat(v) : NaN; };
  if (!(so('width') > 0) && vw) svg.setAttribute('width', vw);
  if (!(so('height') > 0) && vh) svg.setAttribute('height', vh);
  if (!vw && so('width')) svg.setAttribute('viewBox', `0 0 ${so('width')} ${so('height')}`);

  if (svg.querySelector('foreignObject')) {
    canh.push('Hình có phần chữ kiểu HTML mà engine không vẽ được, nên đã chuyển cả hình sang ảnh PNG.');
    return { png: await sangPNG(new XMLSerializer().serializeToString(svg)), canh };
  }
  const coCSS = svg.querySelector('style') || /var\(|light-dark\(/.test(text);
  if (coCSS) {
    const cho = document.createElement('div'); cho.style.cssText = 'position:absolute;left:-99999px;top:0;width:2000px;color-scheme:light';
    const bong = cho.attachShadow({ mode: 'open' }); const s = document.importNode(svg, true); bong.append(s); document.body.append(cho);
    try {
      const viec = [], { ke, boc } = timThuaKe(s), coChu = [...ke.keys()].some(e => e.localName === 'text');
      for (const e of s.querySelectorAll('*')) {
        if (e.localName === 'style') continue;
        const c = getComputedStyle(e), ghi = {}; const chu = /^(text|tspan|textPath)$/.test(e.localName);
        if (!KHONG_VE.has(e.localName) && c.display === 'none') ghi.display = 'none';
        if (chu || /^(path|rect|circle|ellipse|line|polyline|polygon|use|stop)$/.test(e.localName)) for (const k of THUOC) { const v = c.getPropertyValue(k); if (v && v !== 'normal' && !(k.startsWith('marker') && v === 'none') && !(k === 'visibility' && v === 'visible')) ghi[k] = v; }
        if (chu) { for (const k of THUOC_CHU) { const v = c.getPropertyValue(k); if (v && !['normal', 'none', 'auto'].includes(v)) ghi[k === 'text-decoration-line' ? 'text-decoration' : k] = v; } ghi['font-family'] = c.fontFamily; if (c.textTransform === 'uppercase') viec.push([e, null]); }
        if (e.localName === 'use' && coChu) { for (const k of THUOC_CHU) if (k !== 'text-decoration-line') { const v = c.getPropertyValue(k); if (v && !['normal', 'auto'].includes(v)) ghi[k] = v; } ghi['font-family'] = c.fontFamily; }
        if (e.localName === 'stop') { ghi['stop-color'] = c.stopColor; ghi['stop-opacity'] = c.stopOpacity; }
        for (const k of THUOC_NHOM) { const v = c.getPropertyValue(k); if (v && v !== 'none' && v !== '1') ghi[k] = v; }
        for (const k of ke.get(e) || []) delete ghi[k];
        viec.push([e, ghi]);
      }
      for (const [e, ghi] of viec) {
        if (!ghi) { for (const n of e.childNodes) if (n.nodeType === 3) n.data = n.data.toUpperCase(); continue; }
        e.removeAttribute('style'); e.removeAttribute('class');
        for (const k in ghi) e.setAttribute(k, ghi[k].replace(/url\("?[^"#)]*(#[^")]+)"?\)/g, 'url($1)').replace(/(\d)px/g, '$1'));
      }
      for (const [t, m] of boc) { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); for (const k in m) g.setAttribute(k, m[k].replace(/url\("?[^"#)]*(#[^")]+)"?\)/g, 'url($1)').replace(/(\d)px/g, '$1')); t.replaceWith(g); g.append(t); }
      s.querySelectorAll('style').forEach(e => e.remove());
      svg.replaceChildren(...s.childNodes);
    } finally { cho.remove(); }
  }
  for (const e of [svg, ...svg.querySelectorAll('*')]) {
    if (e.hasAttribute('font-family')) e.setAttribute('font-family', doiFont(e.getAttribute('font-family')));
    const st = e.getAttribute('style'); if (st && /font/.test(st)) e.setAttribute('style', st.replace(/font-family\s*:\s*([^;]+)/g, (_, f) => `font-family:${doiFont(f)}`).replace(/font\s*:\s*([^;]*?)([\d.]+)(px|pt)?(?:\/[\d.]+)?\s+([^;]+)/g, (_, dau, co, dv, f) => `${dau.trim() ? `font-weight:${/bold|[6-9]00/.test(dau) ? 700 : 400};font-style:${/italic/.test(dau) ? 'italic' : 'normal'};` : ''}font-size:${co}${dv || 'px'};font-family:${doiFont(f)}`));
  }
  // Engine bỏ mất khoảng trắng đầu <tspan>: tự gộp khoảng trắng rồi giữ nguyên
  for (const t of svg.querySelectorAll('text')) {
    if (t.getAttribute('xml:space') === 'preserve') continue;
    const n = []; const di = document.createTreeWalker(t, NodeFilter.SHOW_TEXT); while (di.nextNode()) n.push(di.currentNode); let truoc = true;
    for (const x of n) { x.data = x.data.replace(/\s+/g, ' '); if (truoc) x.data = x.data.replace(/^ /, ''); if (x.data) truoc = x.data.endsWith(' '); }
    t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
  }
  if (!svg.hasAttribute('font-family')) svg.setAttribute('font-family', doiFont('sans'));
  if (/filter=|filter:/.test(new XMLSerializer().serializeToString(svg)) && svg.querySelector('filter')) canh.push('Hình có hiệu ứng (bộ lọc SVG): nét sẽ thành ảnh điểm trong PDF.');
  return { svg: new XMLSerializer().serializeToString(svg), canh };
}

export function sangPNG(text, ti = 3) {
  return new Promise((xong, hong) => {
    const im = new Image(); im.onload = () => {
      const c = document.createElement('canvas'); c.width = im.naturalWidth * ti; c.height = im.naturalHeight * ti; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      try { const u = c.toDataURL('image/png'); xong(u.slice(u.indexOf(',') + 1)); } catch (e) { hong(new Error('Không chuyển được hình sang PNG')); }
    }; im.onerror = () => hong(new Error('Trình duyệt không vẽ được hình này')); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text);
  });
}
