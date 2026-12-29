// Remember the last folder used by the file pickers, even after closing the app. The browser's own memory is not reliable: it is separate for each kind of picker, and is sometimes lost when the app is opened from a file.
// The handle of the chosen file (or folder) is kept in its own IndexedDB. When the browser refuses, it is remembered only until the window closes
const open = () => new Promise((r, x) => { const q = indexedDB.open('report-lite-last-dir', 1); q.onupgradeneeded = () => q.result.createObjectStore('last'); q.onsuccess = () => r(q.result); q.onerror = () => x(q.error); });
async function withStore(mode, f) { const db = await open(); try { return await new Promise((r, x) => { const t = db.transaction('last', mode), q = f(t.objectStore('last')); t.oncomplete = () => r(q.result); t.onabort = () => x(t.error); }); } finally { db.close(); } }
const memory = {};
export function rememberPlace(kind, h) { memory[kind] = h; withStore('readwrite', s => s.put(h, kind)).catch(e => console.warn(e)); }

// Carry the handle of the open file across one page reload (when the language changes): stored, then taken out exactly once. If it cannot be stored, the next save simply asks where to save
export async function stashFile(h) { const k = 'gui/' + crypto.randomUUID(); try { await withStore('readwrite', s => s.put(h, k)); return k; } catch (e) { console.warn(e); return null; } }
export async function takeFile(k) { try { const h = await withStore('readonly', s => s.get(k)); await withStore('readwrite', s => s.delete(k)); return h || null; } catch (e) { console.warn(e); return null; } }

// picker: showSaveFilePicker… Opens where this kind was last used, or at fallback the first time. The new place is remembered
export async function pickAt(picker, kind, options, fallback = null) {
  const place = await withStore('readonly', s => s.get(kind)).catch(() => null) || memory[kind] || fallback; let k; // read from the store again: another window may have just changed it
  try { k = await window[picker]({ id: kind, ...options, ...(place ? { startIn: place } : {}) }); }
  catch (e) { if (!place || e.name === 'AbortError') throw e; console.warn(e); k = await window[picker]({ id: kind, ...options }); } // the old place can no longer be used
  rememberPlace(kind, Array.isArray(k) ? k[0] : k); return k;
}
