import { createTypstCompiler, createTypstRenderer } from '@myriaddreamin/typst.ts';
import { TypstFontResolverBuilder } from '@myriaddreamin/typst-ts-web-compiler';
import { splitPages } from './pages.js';
import { loadFonts } from '@myriaddreamin/typst.ts/dist/esm/options.init.mjs';
for (const k of ['error', 'log', 'warn']) { const g = console[k]; console[k] = (...a) => { if (!/ProxyAccessModel|deprecated parameters/.test(String(a[0]))) g.apply(console, a); }; } // harmless noise from typst.ts
let c, r; const enc = new TextEncoder(); const idle = Promise.resolve(); let queue = idle;
const VEC = 0, PDF = 1;
const applyFiles = ({ set = {}, unset = [] }) => { for (const k of unset) c.unmapShadow(k); for (const k in set) c.mapShadow(k, typeof set[k] === 'string' ? enc.encode(set[k]) : set[k]); };
// Fonts added by the user: only their information is registered, Typst asks for the file when it needs it. A broken font is skipped so the app still opens
const addCustom = f => async (_, { builder }) => { try { await builder.add_lazy_font({ info: f.info, conditions: [{ t: 'Sha256', v: f.id }] }, () => f.data); } catch (e) { console.warn(e); } };
async function handle(m) {
  if (m.task === 'start') {
    c = createTypstCompiler(); await c.init({ getModule: () => ({ module_or_path: m.compiler }), beforeBuild: [loadFonts(m.fonts, { assets: false }), ...m.custom.map(addCustom)] });
    r = createTypstRenderer(); await r.init({ getModule: () => ({ module_or_path: m.renderer }) });
    applyFiles({ set: m.files }); return {};
  }
  if (m.task === 'font') { const b = new TypstFontResolverBuilder(); try { const k = b.get_font_info(m.data); return { info: k.info, id: k.conditions[0].v }; } finally { b.free(); } }
  applyFiles(m); const path = m.path || '/main.typ'; c.addSource(path, m.main);
  const t0 = performance.now();
  const k = await c.compile({ mainFilePath: path, format: m.task === 'pdf' ? PDF : VEC, diagnostics: 'full' });
  const diagnostics = (k.diagnostics || []).map(d => ({ path: d.path, package: d.package, range: d.range, severity: d.severity, message: d.message }));
  if (!k.result) return { diagnostics };
  if (m.task === 'pdf') return { diagnostics, pdf: k.result };
  if (m.task === 'build' && !m.have) return { diagnostics, ok: true, ms: performance.now() - t0 }; // check for errors only, no drawing
  const svg = await r.renderSvg({ format: 'vector', artifactContent: k.result });
  return { diagnostics, ok: true, ...(m.task === 'build' ? { view: splitPages(svg, m.have) } : { svg }), ms: performance.now() - t0 };
}
self.onmessage = e => { queue = queue.then(async () => { const m = e.data; try { const result = await handle(m); postMessage({ seq: m.seq, ...result }, result.pdf ? [result.pdf.buffer] : []); } catch (x) { postMessage({ seq: m.seq, failed: String(x?.message || x) }); } }); };
