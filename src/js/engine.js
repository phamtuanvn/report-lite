// The Typst engine runs in a worker: start it, send the files that changed, schedule builds, recover when it breaks, renew it when it gets slow.
// Knows nothing about the interface: main.js passes its functions to createEngine
export const b64 = s => Uint8Array.fromBase64 ? Uint8Array.fromBase64(s) : Uint8Array.from(atob(s), c => c.charCodeAt(0)); // the second way is a hundred times slower, only for old versions of Chrome
export const unpack = async id => { // compressed data embedded in the HTML file, see pack() in build.mjs
  const b = b64(document.getElementById(id).textContent.trim());
  return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
};
export const unpackText = async id => new TextDecoder().decode(await unpack(id));

// status(s): write the status line; figures: Map of figure name → { data }; isTyping(): an IME composition is in progress;
// buildOnce(send): build once and draw, returns the worker's result, or null when another report was opened meanwhile
// loadFonts(): fonts added by the user, read again every time the engine starts
export function createEngine({ setStatus: status, figures, isTyping, buildOnce, loadFonts }) {
  let machine = null, counter = 0, ready = false, templateFiles, lastJob = null; // lastJob: the last report built, used to warm up the standby engine
  let stopped = false; // the engine broke several times in a row, so it stopped; the next build or export tries again
  function openWorker() { // one worker together with what it holds
    const u = URL.createObjectURL(new Blob([document.getElementById('d-worker').textContent], { type: 'text/javascript' })), W = new Worker(u), waiting = new Map(); let sent = new Map(), dead = false; URL.revokeObjectURL(u);
    const releaseAll = failed => { for (const r of waiting.values()) r({ failed }); waiting.clear(); };
    W.onmessage = e => { const r = waiting.get(e.data.seq); waiting.delete(e.data.seq); r?.(e.data); }; W.onerror = e => releaseAll(e.message || 'worker');
    const call = (m, transfer = []) => new Promise(r => { if (dead) return r({ failed: 'khởi động lại' }); m.seq = ++counter; waiting.set(m.seq, r); W.postMessage(m, transfer); });
    return { call, busy: () => waiting.size > 0, stop() { dead = true; W.terminate(); releaseAll('khởi động lại'); },
      send(m, g) { // g comes from TL.generate. Only new files, or files changed since last time, are sent
        const needed = new Map(Object.entries(g.files)); for (const [n, x] of figures) needed.set('/images/' + n, x.data);
        const set = {}, unset = []; for (const [k, v] of needed) if (sent.get(k) !== v) set[k] = v;
        for (const k of sent.keys()) if (!needed.has(k)) unset.push(k); sent = needed; return call({ ...m, main: g.main, set, unset });
      } };
  }
  async function loadMachine(M) {
    const [compiler, renderer] = await Promise.all([unpack('d-compiler'), unpack('d-renderer')]);
    const fonts = await Promise.all([...document.querySelectorAll('script[id^="d-font-"]')].map(x => unpack(x.id)));
    let custom = []; try { custom = await loadFonts(); } catch (e) { console.warn(e); }
    if (!templateFiles) { const t = JSON.parse(await unpackText('d-files')); for (const k in t) if (t[k].b64) t[k] = b64(t[k].b64); templateFiles = t; }
    const k = await M.call({ task: 'start', compiler, renderer, fonts, custom, files: templateFiles }, [compiler.buffer, renderer.buffer, ...fonts.map(f => f.buffer), ...custom.map(f => f.data.buffer)]); if (k.failed) throw new Error(k.failed);
  }
  const call = (...a) => machine.call(...a), send = (m, g) => { if (m.task === 'build') lastJob = g; return machine.send(m, g); };
  async function start() {
    ready = false; machine?.stop(); const M = machine = openWorker(); buildCount = 0; fastest = Infinity;
    try { await loadMachine(M); ready = true; stopped = false; } catch (e) { stopped = true; throw e; }
  }
  async function whenReady() { // wait until the engine can be used; if it has stopped, restart it once
    if (stopped) { stopped = false; status('Engine gặp sự cố, đang khởi động lại…'); await start(); }
    while (!ready) { if (stopped) throw new Error('Engine không khởi động lại được'); await new Promise(r => setTimeout(r, 100)); }
  }

  // Typst's cache only grows and typst.ts has no way to clear it: every build takes more RAM and more time (a 32-page report goes from 0.24 s to 0.66 s after 90 builds).
  // So a standby engine is opened in the background, warmed up with the current report, and swapped in when the old one is idle. The person typing never waits
  // count: builds before renewal; or after `after` builds when a build takes longer than `ms` and `gap` times the fastest one
  const RENEW = { count: 200, after: 20, ms: 300, gap: 1.5 }; let buildCount = 0, fastest = Infinity, renewing = false;
  async function renew() {
    if (renewing || !ready) return; renewing = true; const old = machine, M = openWorker();
    try {
      await loadMachine(M); const k = await M.send({ task: 'build', have: null }, lastJob); if (k.failed) throw new Error(k.failed);
      while (machine === old && ready && old.busy()) await new Promise(r => setTimeout(r, 20)); // building, exporting a PDF or trying an equation: let it finish
      if (machine !== old || !ready) return M.stop(); // the old engine broke and was restarted meanwhile
      machine = M; old.stop(); E.renewals++;
    } catch (e) { console.warn(e); M.stop(); } finally { renewing = false; buildCount = 0; fastest = Infinity; } // renewal failed: keep the old engine and try again later
  }
  const restart = async () => { try { await start(); return true; } catch (e) { status('Engine không dựng được: ' + e.message); return false; } };

  // Build only after typing stops: wait at least 0.35 s; for a heavy report, twice the time of the last build
  let building = false, needed = false, buildTimer, failures = 0, lastTime = 0;
  const schedule = (ms = Math.min(1500, Math.max(350, lastTime * 2))) => { clearTimeout(buildTimer); buildTimer = setTimeout(build, ms); };
  async function build() {
    if (!ready && !stopped || building) { needed = true; return; }
    if (isTyping()) return schedule(200);
    building = true; needed = false; let k; const t0 = performance.now(), slowTimer = setTimeout(() => status('Đang dựng…'), 700);
    try { if (stopped) await whenReady(); k = await buildOnce(send); lastTime = performance.now() - t0; } catch (e) { console.warn(e); status('Không dựng được: ' + (e.message || e)); } finally { building = false; clearTimeout(slowTimer); }
    if (k?.failed && k.failed !== 'khởi động lại') {
      console.warn(k.failed); ready = false; if (++failures > 3) { stopped = true; status('Engine không dựng được: ' + k.failed.slice(0, 200)); return; }
      status('Engine gặp sự cố, đang khởi động lại…'); if (await restart()) schedule(0); return;
    }
    if (k === null || k?.failed) needed = true;
    else if (k) {
      failures = 0; buildCount++; if (k.ms) fastest = Math.min(fastest, k.ms);
      if (buildCount >= RENEW.count || buildCount >= RENEW.after && k.ms > Math.max(RENEW.ms, RENEW.gap * fastest)) renew();
    }
    if (needed) schedule();
  }
  async function pdf(makeJob) { // if the engine breaks half way, try once more
    let k; for (let attempt = 0; attempt < 2; attempt++) {
      await whenReady(); status('Đang xuất PDF…'); k = await send({ task: 'pdf', path: '/pdf.typ' }, makeJob()); status('');
      if (!k.failed) break; console.warn(k.failed); if (k.failed !== 'khởi động lại') await start();
    }
    if (needed) schedule(0); if (k.failed) throw new Error(k.failed); return k;
  }
  const E = { RENEW, renewals: 0, call, start, ready: whenReady, schedule, build, pdf, templateFiles: () => templateFiles };
  return E;
}
