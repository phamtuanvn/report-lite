// Import an SVG: bake the CSS into attributes (Typst does not read CSS variables), map the fonts, remove everything that can run.
const PROPS = ['fill', 'fill-opacity', 'fill-rule', 'stroke', 'stroke-width', 'stroke-opacity', 'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'marker-start', 'marker-mid', 'marker-end', 'visibility'];
const TEXT_PROPS = ['font-size', 'font-weight', 'font-style', 'letter-spacing', 'paint-order', 'text-anchor', 'dominant-baseline', 'text-decoration-line'];
const GROUP_PROPS = ['opacity', 'clip-path', 'mask', 'filter'];
const NOT_DRAWN = new Set(['defs', 'marker', 'symbol', 'clipPath', 'mask', 'pattern', 'linearGradient', 'radialGradient', 'filter', 'title', 'desc', 'metadata']);

// The first name is the bundled font (used by the engine for the PDF); the following names have the same widths, so the browser preview looks like the PDF.
export function mapFont(family) {
  const x = family.toLowerCase();
  if (/mono|courier|consol|menlo/.test(x)) return 'DejaVu Sans Mono, Consolas, monospace';
  if (/biz ud/.test(x)) return family;
  if (/narrow|condensed/.test(x)) return 'TeX Gyre Heros, Arial Narrow, Arial, sans-serif';
  if (/times|libertin|georgia|cambria|mincho|明朝|(^|[^-])\bserif/.test(x) && !/sans/.test(x)) return 'Tinos, Times New Roman, serif';
  return 'Arimo, Arial, Helvetica, sans-serif';
}

function sanitize(root) {
  root.querySelectorAll('script,iframe,object,embed,audio,video,animate,animateTransform,animateMotion,set').forEach(e => e.remove());
  for (const e of [root, ...root.querySelectorAll('*')]) for (const a of [...e.attributes]) {
    if (/^on/i.test(a.name)) e.removeAttribute(a.name);
    else if (/(^|:)href$/i.test(a.name) && !/^(#|data:image\/)/i.test(a.value.trim())) e.removeAttribute(a.name);
  }
}

// Outlines reused by <use> inherit the colour from where they are used, so the colour computed at the original must not be written in (matplotlib draws text this way).
// To find which attributes are inherited: put two different sets of values on the parent of the original; a value that follows the parent both times is inherited.
const PROBES = { fill: ['#010203', '#040506'], 'fill-opacity': ['.11', '.22'], 'fill-rule': ['evenodd', 'nonzero'], stroke: ['#010203', '#040506'], 'stroke-width': ['11px', '22px'], 'stroke-opacity': ['.11', '.22'], 'stroke-dasharray': ['11px', '22px'], 'stroke-dashoffset': ['11px', '22px'], 'stroke-linecap': ['round', 'square'], 'stroke-linejoin': ['round', 'bevel'], 'stroke-miterlimit': ['11', '22'],
  'marker-start': ['url(#t1)', 'url(#t2)'], 'marker-mid': ['url(#t1)', 'url(#t2)'], 'marker-end': ['url(#t1)', 'url(#t2)'], visibility: ['hidden', 'visible'], 'font-size': ['11px', '22px'], 'font-weight': ['300', '800'], 'font-style': ['italic', 'normal'], 'font-family': ['t1', 't2'], 'letter-spacing': ['11px', '22px'], 'paint-order': ['stroke', 'markers'], 'text-anchor': ['middle', 'end'], 'dominant-baseline': ['middle', 'hanging'] };
function findInherited(s) { // Returns { inherited: element → attributes inherited from the place of use, wrapped: originals that are also visible in the figure → attributes of their parent }
  const targets = new Set(), inherited = new Map(), wrapped = new Map();
  for (const u of s.querySelectorAll('use')) { const h = u.getAttribute('href') || u.getAttributeNS('http://www.w3.org/1999/xlink', 'href') || '', t = h[0] === '#' && s.querySelector('#' + CSS.escape(h.slice(1))); if (t) targets.add(t); }
  if (!targets.size) return { inherited, wrapped };
  for (const t of targets) { let c = t; while (c && c !== s && !NOT_DRAWN.has(c.localName)) c = c.parentElement; if (c === s) { const g = getComputedStyle(t.parentElement); wrapped.set(t, Object.fromEntries(Object.keys(PROBES).map(k => [k, g.getPropertyValue(k)]).filter(([k, v]) => v && v !== 'normal' && !(k.startsWith('marker') && v === 'none')))); } }
  const parents = [...new Set([...targets].map(t => t.parentElement))], saved = parents.map(e => e.getAttribute('style')), elements = [...new Set([...targets].flatMap(t => [t, ...t.querySelectorAll('*')]))], rounds = [];
  for (const i of [0, 1]) {
    for (const e of parents) for (const k in PROBES) e.style.setProperty(k, PROBES[k][i], 'important'); const g = getComputedStyle(parents[0]), probe = Object.fromEntries(Object.keys(PROBES).map(k => [k, g.getPropertyValue(k)]));
    rounds.push(elements.map(e => { const c = getComputedStyle(e); return new Set(Object.keys(PROBES).filter(k => c.getPropertyValue(k) === probe[k])); }));
  }
  parents.forEach((e, i) => saved[i] === null ? e.removeAttribute('style') : e.setAttribute('style', saved[i]));
  elements.forEach((e, i) => inherited.set(e, new Set([...rounds[0][i]].filter(k => rounds[1][i].has(k))))); return { inherited, wrapped };
}

export async function importSVG(text) {
  const warnings = []; const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
  const svg = doc.documentElement;
  if (svg.localName !== 'svg' || doc.querySelector('parsererror')) throw new Error('File SVG không đọc được');
  sanitize(svg);
  svg.querySelectorAll('metadata,[id$="-src"][display="none"]').forEach(e => e.remove()); // drawing source code: kept in the original, not needed for layout
  const [, , vw, vh] = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number);
  const size = a => { const v = svg.getAttribute(a); return v && !v.includes('%') ? parseFloat(v) : NaN; };
  if (!(size('width') > 0) && vw) svg.setAttribute('width', vw);
  if (!(size('height') > 0) && vh) svg.setAttribute('height', vh);
  if (!vw && size('width')) svg.setAttribute('viewBox', `0 0 ${size('width')} ${size('height')}`);

  if (svg.querySelector('foreignObject')) {
    warnings.push('Hình có phần chữ kiểu HTML mà engine không vẽ được, nên đã chuyển cả hình sang ảnh PNG.');
    return { png: await toPNG(new XMLSerializer().serializeToString(svg)), warnings };
  }
  const hasCSS = svg.querySelector('style') || /var\(|light-dark\(/.test(text);
  if (hasCSS) {
    const host = document.createElement('div'); host.style.cssText = 'position:absolute;left:-99999px;top:0;width:2000px;color-scheme:light';
    const shadow = host.attachShadow({ mode: 'open' }); const s = document.importNode(svg, true); shadow.append(s); document.body.append(host);
    try {
      const jobs = [], { inherited, wrapped } = findInherited(s), hasText = [...inherited.keys()].some(e => e.localName === 'text');
      for (const e of s.querySelectorAll('*')) {
        if (e.localName === 'style') continue;
        const c = getComputedStyle(e), attrs = {}; const isText = /^(text|tspan|textPath)$/.test(e.localName);
        if (!NOT_DRAWN.has(e.localName) && c.display === 'none') attrs.display = 'none';
        if (isText || /^(path|rect|circle|ellipse|line|polyline|polygon|use|stop)$/.test(e.localName)) for (const k of PROPS) { const v = c.getPropertyValue(k); if (v && v !== 'normal' && !(k.startsWith('marker') && v === 'none') && !(k === 'visibility' && v === 'visible')) attrs[k] = v; }
        if (isText) { for (const k of TEXT_PROPS) { const v = c.getPropertyValue(k); if (v && !['normal', 'none', 'auto'].includes(v)) attrs[k === 'text-decoration-line' ? 'text-decoration' : k] = v; } attrs['font-family'] = c.fontFamily; if (c.textTransform === 'uppercase') jobs.push([e, null]); }
        if (e.localName === 'use' && hasText) { for (const k of TEXT_PROPS) if (k !== 'text-decoration-line') { const v = c.getPropertyValue(k); if (v && !['normal', 'auto'].includes(v)) attrs[k] = v; } attrs['font-family'] = c.fontFamily; }
        if (e.localName === 'stop') { attrs['stop-color'] = c.stopColor; attrs['stop-opacity'] = c.stopOpacity; }
        for (const k of GROUP_PROPS) { const v = c.getPropertyValue(k); if (v && v !== 'none' && v !== '1') attrs[k] = v; }
        for (const k of inherited.get(e) || []) delete attrs[k];
        jobs.push([e, attrs]);
      }
      for (const [e, attrs] of jobs) {
        if (!attrs) { for (const n of e.childNodes) if (n.nodeType === 3) n.data = n.data.toUpperCase(); continue; }
        e.removeAttribute('style'); e.removeAttribute('class');
        for (const k in attrs) e.setAttribute(k, attrs[k].replace(/url\("?[^"#)]*(#[^")]+)"?\)/g, 'url($1)').replace(/(\d)px/g, '$1'));
      }
      for (const [t, m] of wrapped) { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); for (const k in m) g.setAttribute(k, m[k].replace(/url\("?[^"#)]*(#[^")]+)"?\)/g, 'url($1)').replace(/(\d)px/g, '$1')); t.replaceWith(g); g.append(t); }
      s.querySelectorAll('style').forEach(e => e.remove());
      svg.replaceChildren(...s.childNodes);
    } finally { host.remove(); }
  }
  for (const e of [svg, ...svg.querySelectorAll('*')]) {
    if (e.hasAttribute('font-family')) e.setAttribute('font-family', mapFont(e.getAttribute('font-family')));
    const st = e.getAttribute('style'); if (st && /font/.test(st)) e.setAttribute('style', st.replace(/font-family\s*:\s*([^;]+)/g, (_, f) => `font-family:${mapFont(f)}`).replace(/font\s*:\s*([^;]*?)([\d.]+)(px|pt)?(?:\/[\d.]+)?\s+([^;]+)/g, (_, before, size, unit, f) => `${before.trim() ? `font-weight:${/bold|[6-9]00/.test(before) ? 700 : 400};font-style:${/italic/.test(before) ? 'italic' : 'normal'};` : ''}font-size:${size}${unit || 'px'};font-family:${mapFont(f)}`));
  }
  // The engine drops the spaces at the start of a <tspan>: collapse the spaces here and then preserve them
  for (const t of svg.querySelectorAll('text')) {
    if (t.getAttribute('xml:space') === 'preserve') continue;
    const n = []; const walker = document.createTreeWalker(t, NodeFilter.SHOW_TEXT); while (walker.nextNode()) n.push(walker.currentNode); let afterSpace = true;
    for (const x of n) { x.data = x.data.replace(/\s+/g, ' '); if (afterSpace) x.data = x.data.replace(/^ /, ''); if (x.data) afterSpace = x.data.endsWith(' '); }
    t.setAttributeNS('http://www.w3.org/XML/1998/namespace', 'xml:space', 'preserve');
  }
  if (!svg.hasAttribute('font-family')) svg.setAttribute('font-family', mapFont('sans'));
  if (/filter=|filter:/.test(new XMLSerializer().serializeToString(svg)) && svg.querySelector('filter')) warnings.push('Hình có hiệu ứng (bộ lọc SVG): nét sẽ thành ảnh điểm trong PDF.');
  return { svg: new XMLSerializer().serializeToString(svg), warnings };
}

export function toPNG(text, scale = 3) {
  return new Promise((resolve, reject) => {
    const im = new Image(); im.onload = () => {
      const c = document.createElement('canvas'); c.width = im.naturalWidth * scale; c.height = im.naturalHeight * scale; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
      try { const u = c.toDataURL('image/png'); resolve(u.slice(u.indexOf(',') + 1)); } catch (e) { reject(new Error('Không chuyển được hình sang PNG')); }
    }; im.onerror = () => reject(new Error('Trình duyệt không vẽ được hình này')); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(text);
  });
}
