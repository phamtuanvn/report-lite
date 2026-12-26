// node examples/build.mjs [tên] : dựng lại PDF và ảnh trang của các bài trong examples/ bằng chính app (cần npm run build trước, và Chrome)
import { chromium } from 'playwright-core'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const E = path.dirname(fileURLToPath(import.meta.url)), url = pathToFileURL(path.join(E, '../dist/report-lite-en.html')).href, loc = process.argv[2] || '', DUOI = '.report.json';
const ANH = { 'ldo-sky130.en': 3, 'ktc-noise.vi': 1, 'failure-analysis.ja': 1 }; // bài → trang chụp làm ảnh cho README
const b = await chromium.launch({ channel: 'chrome' }); let hong = 0;
for (const f of fs.readdirSync(E).filter(x => x.endsWith(DUOI) && x.includes(loc))) {
  const ten = f.slice(0, -DUOI.length), p = await b.newPage({ viewport: { width: 1500, height: 940 }, deviceScaleFactor: 1.5 }); await p.goto(url); await p.waitForFunction(() => window.__rl?.sanSang);
  if (ten === 'rc-filter.en') { await p.waitForTimeout(1500); await p.screenshot({ path: path.join(E, 'images/app.png') }); } // màn hình lần đầu mở app
  const lan = await p.evaluate(() => __rl.lan);
  await p.evaluate(async d => { const x = structuredClone(__rl.lay()); await __rl.nap({ ...x, ...d, meta: { ...x.meta, subtitle: '', author: '', dept: '', id: '', mat: '', lichSu: [], ...d.meta } }); }, JSON.parse(fs.readFileSync(path.join(E, f), 'utf8')));
  await p.waitForFunction(n => __rl.lan > n, lan, { timeout: 120000 }); await p.waitForTimeout(1500);
  const loi = await p.evaluate(() => document.querySelector('#loi').innerText.trim()), k = await p.evaluate(async () => { const k = await __rl.goi({ viec: 'pdf', duong: '/pdf.typ', main: __rl.sinh({}).main }); if (!k.pdf) return null; let s = ''; for (let i = 0; i < k.pdf.length; i += 8192) s += String.fromCharCode(...k.pdf.subarray(i, i + 8192)); return btoa(s); });
  if (k) fs.writeFileSync(path.join(E, ten + '.pdf'), Buffer.from(k, 'base64')); if (loi || !k) hong++;
  if (ANH[ten]) { await p.setViewportSize({ width: 1500, height: 1400 }); const t = p.locator('.trang').nth(ANH[ten] - 1); await t.scrollIntoViewIfNeeded(); await p.waitForTimeout(1500); await t.screenshot({ path: path.join(E, 'images', ten + '.png') }); } // cửa sổ phải cao hơn trang, không thì ảnh dính thanh dưới
  console.log(ten, await p.innerText('#so-trang'), loi || 'ok'); await p.close();
}
await b.close(); process.exit(hong ? 1 : 0);
