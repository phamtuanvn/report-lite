// Records examples/images/demo.gif: real actions in Chrome at real speed. Needs ffmpeg and dist/report-lite.html.  node examples/demo.mjs
import { chromium } from 'playwright-core';
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import { fileURLToPath, pathToFileURL } from 'url';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))), OUT = path.join(ROOT, 'tests/out/demo'), W = 1120, H = 660, BAR = 44;
fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT, { recursive: true });
const b = await chromium.launch({ channel: 'chrome' }), p = await (await b.newContext({ viewport: { width: W, height: H + BAR }, locale: 'en-US' })).newPage(), sleep = ms => new Promise(r => setTimeout(r, ms));
await p.addInitScript(() => { window.showSaveFilePicker = async o => ({ name: o.suggestedName, getFile: async () => new File(['x'], 'x'), createWritable: async () => ({ write: async () => {}, close: async () => {} }) }); });
await p.goto(pathToFileURL(path.join(ROOT, 'dist/report-lite.html')).href); await p.waitForFunction(() => window.__rl?.ready);
await p.evaluate(() => { const x = structuredClone(__rl.report()); Object.assign(x.meta, { title: 'RC Filter Check', author: 'Author', id: 'TR-002', layout: 'one-column', approvalBox: false, tableOfContents: false, coverPage: false, history: [] }); return __rl.load({ ...x, text: '', refs: [], images: {} }); });
// The caption bar at the top and a drawn mouse pointer, because page captures do not show the mouse
await p.evaluate(BAR => {
  const s = document.createElement('style'); s.textContent = `body{margin-top:${BAR}px!important;height:calc(100vh - ${BAR}px)!important} #q-caption{position:fixed;inset:0 0 auto;width:100%;margin:0;border:0;padding:0;height:${BAR}px;background:#17202e;color:#fff;font:600 19px/${BAR}px "Segoe UI",sans-serif;text-align:center;z-index:99} #q-mouse{position:fixed;left:0;top:0;z-index:99;border:0;padding:0;margin:0;background:none;overflow:visible;pointer-events:none;transition:transform .45s ease-in-out} #q-mouse span{position:absolute;left:16px;top:16px;font:13px "Segoe UI",sans-serif;white-space:nowrap;background:#fff;border:1px solid #1d4ed8;border-radius:5px;padding:4px 9px;color:#17202e}`;
  const c = document.createElement('div'); c.id = 'q-caption'; c.popover = 'manual'; const m = document.createElement('div'); m.id = 'q-mouse'; m.popover = 'manual'; m.innerHTML = '<svg width="20" height="26" viewBox="0 0 20 26"><path d="M2 2v18l4.5-4 3 7 3.500-1.500-3-7H16z" fill="#111" stroke="#fff" stroke-width="1.500"/></svg>';
  document.head.append(s); document.body.append(c, m); window.__q = { raise() { /* above a dialog that has just opened */ for (const x of [c, m]) { if (x.matches(':popover-open')) x.hidePopover(); x.showPopover(); } }, caption(t) { c.textContent = t; }, moveTo(x, y) { window.__q.raise(); m.getBoundingClientRect(); m.style.transform = `translate(${x}px,${y}px)`; }, carry(t) { m.querySelector('span')?.remove(); if (t) { const e = document.createElement('span'); e.textContent = t; m.append(e); } } }; __q.moveTo(700, 420);
}, BAR);
const caption = t => p.evaluate(t => __q.caption(t), t), moveTo = async (x, y) => { await p.evaluate(([x, y]) => __q.moveTo(x, y), [x, y]); await sleep(520); }, type = (s, d = 42) => p.keyboard.type(s, { delay: d });
const click = async o => { const r = await p.locator(o).boundingBox(); const x = r.x + r.width / 2, y = r.y + r.height / 2; await moveTo(x, y); await p.mouse.click(x, y); }, goToEnd = () => p.keyboard.press('Control+End');

{ const v = await p.locator('#divider').boundingBox(); await p.mouse.move(v.x + v.width / 2, 400); await p.mouse.down(); await p.mouse.move(v.x - 75, 400, { steps: 4 }); await p.mouse.up(); await sleep(600); } // a wider page is easier to read
await p.click('.cm-content'); const s = await p.context().newCDPSession(p), frames = [];
s.on('Page.screencastFrame', f => { const n = path.join(OUT, `${String(frames.length).padStart(5, '0')}.png`); frames.push([n, f.metadata.timestamp]); fs.writeFileSync(n, Buffer.from(f.data, 'base64')); s.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
await caption('Type plain text. The PDF page follows.'); await sleep(300); await s.send('Page.startScreencast', { format: 'png' }); await sleep(700);
await type('= Bandwidth\n\n'); await sleep(600); await type('The cutoff frequency is\n\n'); await sleep(600); await type('$ f_c = 1 / (2 pi R C) $ <eq-fc>\n\n', 50); await sleep(900);
await caption('Drop in a figure'); await p.evaluate(() => __q.carry('rc-filter.svg')); await moveTo(320, 480);
await p.evaluate(svg => { const d = new DataTransfer(); d.items.add(new File([svg], 'rc-filter.svg', { type: 'image/svg+xml' })); const e = document.querySelector('.cm-content'), r = e.getBoundingClientRect(); __q.carry(null); e.dispatchEvent(new DragEvent('drop', { dataTransfer: d, bubbles: true, cancelable: true, clientX: r.left + 60, clientY: 480 })); }, fs.readFileSync(path.join(ROOT, 'src/samples/rc-filter.svg'), 'utf8'));
await sleep(900); await type('RC low-pass filter'); await sleep(900);
await caption('Paste a table from Excel'); await goToEnd(); await type('\n\n'); await sleep(200);
await p.evaluate(() => { const d = new DataTransfer(); d.setData('text/plain', 'Item\tTarget\tMeasured\nCutoff (MHz)\t1.00\t1.02\nNoise (µV)\t70\t64\nReset (ms)\t10\t8.4'); document.querySelector('.cm-content').dispatchEvent(new ClipboardEvent('paste', { clipboardData: d, bubbles: true, cancelable: true })); });
await p.evaluate(() => __q.raise()); await sleep(900); await type('Measured results'); await sleep(300); await click('#tb-done'); await sleep(1100);
await caption('Refer to it with @. Numbering is automatic.'); await goToEnd(); await type('\n\nThe circuit in @fi'); await sleep(750); await p.keyboard.press('Enter'); await type(' meets every target in @tb'); await sleep(750); await p.keyboard.press('Enter'); await type('.'); await sleep(1500);
await caption('Export the PDF'); await click('#b-pdf'); await p.evaluate(() => __q.raise()); await sleep(700); await click('[data-x=pdf]'); await p.mouse.move(700, 500); await sleep(1500);
await caption('Report Lite: one HTML file, works offline, nothing to install'); await moveTo(1000, 640); await sleep(2600);
await s.send('Page.stopScreencast'); console.log(JSON.stringify(await p.evaluate(() => __rl.S.get()))); await b.close();

const list = frames.map(([n, t], i) => `file '${n.replaceAll('\\', '/')}'\nduration ${(Math.max(.02, (frames[i + 1]?.[1] ?? t + 2) - t)).toFixed(3)}`).join('\n') + `\nfile '${frames.at(-1)[0].replaceAll('\\', '/')}'\n`;
fs.writeFileSync(path.join(OUT, 'list.txt'), list); const output = path.join(ROOT, 'examples/images/demo.gif');
execFileSync('ffmpeg', ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(OUT, 'list.txt'), '-vf', 'fps=12,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];[b][p]paletteuse=dither=none:diff_mode=rectangle', output]);
console.log(`${frames.length} frames, ${(frames.at(-1)[1] - frames[0][1]).toFixed(1)} seconds, ${(fs.statSync(output).size / 1e6).toFixed(2)} MB`);
