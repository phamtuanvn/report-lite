// Drafts saved automatically in the browser's IndexedDB. The store 'nhap' has two kinds of entries. These names are already on users' machines, so they must never be changed:
// 'cuoi' or 'nhap/…': a draft { d: text and settings, sua: has changes not saved to a file, luc: time, hinh: [[figure name, key]], hong: version that could not read it }
// 'hinh/…': one figure. A value can be at most 133 MB, so figures are stored apart, and written only when missing
// One draft per window, held with Web Locks so another window cannot overwrite it. Closing the window releases the lock, and the next start picks the draft up again
import { parseFile, serialize } from './model.js';

const isFigure = k => String(k).startsWith('hinh/'), SESSION_KEY = 'report-lite-nhap';
// Take draft k for this window: returns a function that releases it, or null when another window holds it
const claim = k => new Promise(r => { if (!navigator.locks) return r(() => {}); navigator.locks.request('report-lite/' + k, { ifAvailable: true }, l => l ? new Promise(release => r(release)) : r(null)).catch(() => r(() => {})); });

// getState(): { D, dirty } at the moment of saving; onSaved(e): called after every save, e is the error if any; version: of the tool, to know which drafts this version already failed to read
export function createDrafts({ getState, onSaved, version }) {
  let draftKey = 'cuoi', timer, connection = null, opening = null; // a connection kept open, so a save can start at once when the page is left
  const figureKeys = new WeakMap(), stored = new Set(); // figure in D.images → key. A changed figure is a new object, so it gets a new key. stored: keys that are certainly in the store
  const open = () => connection ? Promise.resolve(connection) : opening ??= new Promise((r, x) => {
    const q = indexedDB.open('report-lite', 1), forget = () => { connection = null; }; q.onupgradeneeded = () => q.result.createObjectStore('nhap'); q.onerror = () => { opening = null; x(q.error); };
    q.onsuccess = () => { opening = null; connection = q.result; connection.onclose = forget; connection.onversionchange = () => { connection?.close(); forget(); }; r(connection); };
  });
  const run = (db, f) => new Promise((r, x) => { const t = db.transaction('nhap', 'readwrite'); t.oncomplete = () => r(); t.onabort = () => x(t.error); try { f(t.objectStore('nhap'), e => { x(e); t.abort(); }, t); } catch (e) { x(e); t.abort(); } });
  const withStore = async f => { try { return await run(await open(), f); } catch (e) { if (e?.name !== 'InvalidStateError') throw e; connection = null; return run(await open(), f); } }; // the connection was closed: open it again
  function currentRecord() { // the entry to write for the current report
    const { D, dirty } = getState(), figures = Object.entries(D.images).map(([n, h]) => { if (!figureKeys.has(h)) figureKeys.set(h, 'hinh/' + crypto.randomUUID()); return [n, figureKeys.get(h), h]; });
    return { figures, record: { d: serialize({ ...D, images: {} }), sua: dirty, luc: Date.now(), hinh: figures.map(x => x.slice(0, 2)) } };
  }
  async function save() {
    clearTimeout(timer);
    try {
      let figures; await withStore((s, broken) => {
        const m = currentRecord(); figures = m.figures; s.put(m.record, draftKey); const needed = new Set(figures.map(x => x[1]));
        s.getAllKeys().onsuccess = e => { try {
          const existing = new Set(e.target.result), cleanUp = () => { for (const record of existing) if (isFigure(record) && !needed.has(record)) s.delete(record); }, others = [...existing].filter(record => !isFigure(record) && record !== draftKey); let remaining = others.length;
          for (const [, m, h] of figures) if (!existing.has(m)) s.put(h, m); if (!remaining) cleanUp(); // delete figures no draft uses any more
          for (const record of others) s.get(record).onsuccess = e => { for (const x of e.target.result?.hinh || []) needed.add(x[1]); if (!--remaining) cleanUp(); };
        } catch (x) { broken(x); } };
      });
      stored.clear(); for (const x of figures) stored.add(x[1]); onSaved(null);
    } catch (e) { console.warn(e); onSaved(e); }
  }
  function saveNow() { // leaving the page: send everything at once and commit, waiting for nothing
    if (!connection) return save();
    run(connection, (s, _, t) => { const { figures, record } = currentRecord(); s.put(record, draftKey); for (const [, m, h] of figures) if (!stored.has(m)) s.put(h, m); t.commit(); }).catch(e => console.warn(e));
  }
  // The newest draft no window holds: { d, dirty, others, error }. others: number of other unsaved drafts, error: a draft could not be read
  async function read() {
    const entries = []; let found = null, others = 0, error = null, previous = null; try { previous = sessionStorage[SESSION_KEY]; } catch { /* blocked: carry on without it */ }
    await withStore(s => { s.getAllKeys().onsuccess = e => { for (const m of e.target.result) if (!isFigure(m)) s.get(m).onsuccess = e => { entries.push([m, e.target.result]); }; }; });
    for (const [m, record] of entries.sort((a, b) => (b[0] === previous) - (a[0] === previous) || (b[1].luc || 0) - (a[1].luc || 0))) { // after a reload, go back to the same report
      if (record.hong === version) continue; const release = await claim(m); if (!release) continue;
      if (found) { if (record.sua) others++; else await withStore(s => s.delete(m)); release(); continue; }
      try {
        const d = parseFile(record.d), h = {}; // in old versions the figures are inside d
        if (record.hinh) { await withStore(s => { for (const [n, m] of record.hinh) s.get(m).onsuccess = e => { const x = e.target.result; if (x) { h[n] = x; figureKeys.set(x, m); } }; }); d.images = h; }
        found = { d, dirty: record.sua }; draftKey = m;
      } catch (e) { error = e; await withStore(s => s.put({ ...record, hong: version }, m)); release(); } // leave it there, another version of the tool will try again
    }
    if (!found) { draftKey = 'cuoi'; if (entries.some(x => x[0] === 'cuoi') || !await claim('cuoi')) { draftKey = 'nhap/' + crypto.randomUUID(); await claim(draftKey); } }
    try { sessionStorage[SESSION_KEY] = draftKey; } catch { /* blocked: carry on without it */ } return { ...found, others, error };
  }
  return { read, save, saveNow, schedule: () => { clearTimeout(timer); timer = setTimeout(save, 900); } };
}
