// node examples/build.mjs [name] : rebuilds the PDFs and page images of the reports in examples/ with the app itself (needs npm run build first, and Chrome)
import { chromium } from 'playwright-core'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url'; import { parseFile } from '../src/js/model.js';
const HERE = path.dirname(fileURLToPath(import.meta.url)), url = pathToFileURL(path.join(HERE, '../dist/report-lite.html')).href, filter = process.argv[2] || '', SUFFIX = '.report.json';
const SHOTS = { 'ldo-sky130.en': 3, 'ktc-noise.vi': 1, 'failure-analysis.ja': 1 }; // report → the page used as the image in the README
const b = await chromium.launch({ channel: 'chrome' }); let failed = 0;
for (const f of fs.readdirSync(HERE).filter(x => x.endsWith(SUFFIX) && x.includes(filter))) {
  const name = f.slice(0, -SUFFIX.length), p = await b.newPage({ locale: 'en-US', viewport: { width: 1500, height: 940 }, deviceScaleFactor: 1.5 }); await p.goto(url); await p.waitForFunction(() => window.__rl?.ready);
  const builds = await p.evaluate(() => __rl.builds);
  await p.evaluate(d => __rl.load(d), parseFile(fs.readFileSync(path.join(HERE, f), 'utf8')));
  await p.waitForFunction(n => __rl.builds > n, builds, { timeout: 120000 }); await p.waitForTimeout(1500);
  const errors = await p.evaluate(() => document.querySelector('#errors').innerText.trim()), k = await p.evaluate(async () => { const k = await __rl.call({ task: 'pdf', path: '/pdf.typ', main: __rl.generate({}).main }); if (!k.pdf) return null; let s = ''; for (let i = 0; i < k.pdf.length; i += 8192) s += String.fromCharCode(...k.pdf.subarray(i, i + 8192)); return btoa(s); });
  if (k) fs.writeFileSync(path.join(HERE, name + '.pdf'), Buffer.from(k, 'base64')); if (errors || !k) failed++;
  if (SHOTS[name]) { await p.setViewportSize({ width: 1500, height: 1400 }); const t = p.locator('.sheet').nth(SHOTS[name] - 1); await t.scrollIntoViewIfNeeded(); await p.waitForTimeout(1500); await t.screenshot({ path: path.join(HERE, 'images', name + '.png') }); } // the window must be taller than the page, otherwise the bottom bar gets into the image
  console.log(name, await p.innerText('#page-number'), errors || 'ok'); await p.close();
}
await b.close(); process.exit(failed ? 1 : 0);
