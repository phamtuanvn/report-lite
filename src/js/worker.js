import { createTypstCompiler, createTypstRenderer } from '@myriaddreamin/typst.ts';
import { tachTrang } from './pages.js';
import { loadFonts } from '@myriaddreamin/typst.ts/dist/esm/options.init.mjs';
for (const k of ['error', 'log', 'warn']) { const g = console[k]; console[k] = (...a) => { if (!/ProxyAccessModel|deprecated parameters/.test(String(a[0]))) g.apply(console, a); }; } // ồn vô hại của typst.ts
let c, r; const enc = new TextEncoder(); const cho = Promise.resolve(); let hang = cho;
const VEC = 0, PDF = 1;
const nap = ({ dat = {}, bo = [] }) => { for (const k of bo) c.unmapShadow(k); for (const k in dat) c.mapShadow(k, typeof dat[k] === 'string' ? enc.encode(dat[k]) : dat[k]); };
async function xuLy(m) {
  if (m.viec === 'khoi-dong') {
    c = createTypstCompiler(); await c.init({ getModule: () => ({ module_or_path: m.compiler }), beforeBuild: [loadFonts(m.fonts, { assets: false })] });
    r = createTypstRenderer(); await r.init({ getModule: () => ({ module_or_path: m.renderer }) });
    nap({ dat: m.tep }); return {};
  }
  nap(m); const duong = m.duong || '/main.typ'; c.addSource(duong, m.main);
  const t0 = performance.now();
  const k = await c.compile({ mainFilePath: duong, format: m.viec === 'pdf' ? PDF : VEC, diagnostics: 'full' });
  const loi = (k.diagnostics || []).map(d => ({ duong: d.path, goi: d.package, vung: d.range, muc: d.severity, loi: d.message }));
  if (!k.result) return { loi };
  if (m.viec === 'pdf') return { loi, pdf: k.result };
  if (m.viec === 'dung' && !m.co) return { loi, duoc: true, ms: performance.now() - t0 }; // chỉ soát lỗi, không vẽ
  const svg = await r.renderSvg({ format: 'vector', artifactContent: k.result });
  return { loi, duoc: true, ...(m.viec === 'dung' ? { ve: tachTrang(svg, m.co) } : { svg }), ms: performance.now() - t0 };
}
self.onmessage = e => { hang = hang.then(async () => { const m = e.data; try { const kq = await xuLy(m); postMessage({ so: m.so, ...kq }, kq.pdf ? [kq.pdf.buffer] : []); } catch (x) { postMessage({ so: m.so, hong: String(x?.message || x) }); } }); };
