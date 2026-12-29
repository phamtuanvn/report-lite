// Fonts added by the user, kept in a separate IndexedDB of this browser; they do not travel with the report file. Store 'info': what Typst reads from the file; store 'data': the whole file, taken out only when the engine starts
import { CUSTOM_FONTS, groupFonts, checkFont } from './model.js';

const open = () => new Promise((r, x) => { const q = indexedDB.open('report-lite-fonts', 1); q.onupgradeneeded = () => { q.result.createObjectStore('info', { keyPath: 'id' }); q.result.createObjectStore('data'); }; q.onsuccess = () => r(q.result); q.onerror = () => x(q.error); });
async function run(mode, f) {
  const db = await open(); try { return await new Promise((r, x) => { const t = db.transaction(['info', 'data'], mode), q = f(t.objectStore('info'), t.objectStore('data')); t.oncomplete = () => r(q?.result); t.onabort = () => x(t.error); }); } finally { db.close(); }
}
const faces = x => x.info.map(i => [i.family, i.variant.style, i.variant.weight, i.variant.stretch].join('/'));
let installed = [];
export async function readFonts() { installed = await run('readonly', i => i.getAll()); CUSTOM_FONTS.clear(); for (const [k, v] of groupFonts(installed)) CUSTOM_FONTS.set(k, v); }
export async function loadFonts() { // for the engine: [{ id, info, data }]
  const d = await run('readonly', i => i.getAll()); return (await Promise.all(d.map(async x => ({ ...x, data: await run('readonly', (_, k) => k.get(x.id)) })))).filter(x => x.data);
}
// readInfo(data): asks Typst in the worker. Returns the font families that were added and the reason for each refused file
export async function addFonts(files, readInfo) {
  const added = new Set(), errors = [];
  for (const f of files) try {
    const data = new Uint8Array(await f.arrayBuffer()), { id, info } = await readInfo(data), refused = checkFont(info); if (refused) { errors.push(`${f.name}: ${refused}`); continue; }
    const own = faces({ info }), replaced = installed.filter(x => x.id !== id && faces(x).every(y => own.includes(y))); // another version of exactly this face is replaced
    await run('readwrite', (i, d) => { for (const x of replaced) { i.delete(x.id); d.delete(x.id); } i.put({ id, info }); d.put(data, id); }); await readFonts(); added.add(info[0].family);
  } catch (e) { console.warn(e); errors.push(`${f.name}: ${e.message || e}`); }
  return { added: [...added], errors };
}
export async function removeFonts(ids) { await run('readwrite', (i, d) => { for (const x of ids) { i.delete(x); d.delete(x); } }); await readFonts(); }
