// node tests/memory.mjs : types in 4 rounds of 220 keys with a pause after each, and watches the RAM of the Chrome processes this test opened
import { chromium } from 'playwright-core'; import path from 'node:path'; import { fileURLToPath, pathToFileURL } from 'node:url';
const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))), b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage({ locale: 'vi-VN' }); await p.goto(pathToFileURL(path.join(ROOT, 'dist/report-lite.html')).href); await p.waitForFunction(() => window.__rl?.ready);
const c = await b.newBrowserCDPSession(); const { execFileSync } = await import('node:child_process');
const ram = async () => { const { processInfo } = await c.send('SystemInfo.getProcessInfo'); const ids = processInfo.filter(x => x.type === 'renderer').map(x => x.id); return execFileSync('powershell', ['-NoProfile', '-c', `(Get-Process -Id ${ids.join(',')} | Measure-Object WorkingSet64 -Sum).Sum/1MB`]).toString().trim(); };
await p.evaluate(() => __rl.S.goTo(__rl.S.get().length)); console.log('đầu', await ram());
for (let d = 1; d <= 4; d++) {
  for (let i = 1; i <= 220; i++) { const n = await p.evaluate(() => __rl.builds); await p.keyboard.type(i % 40 ? 'ab '[i % 3] : '\n\n'); await p.waitForFunction(n => __rl.builds > n, n); }
  const high = await ram(); await p.waitForFunction(d => __rl.renewals >= d, d, { timeout: 30000 }); await p.waitForTimeout(6000); console.log(`đợt ${d}: gõ xong ${high}, sau khi nghỉ ${await ram()}`);
}
console.log(await p.evaluate(() => [document.querySelector('#status').textContent, document.querySelector('#errors').hidden])); await b.close();
