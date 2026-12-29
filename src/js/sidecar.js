// A copy to read without the app: every time abc.report.json is saved, the folder abc.files beside it is written again, with text.txt and figs/.
// One way only: the report file is the original, the app never reads this folder back
import { refTitle, writeBib } from './model.js';
import { b64 } from './engine.js';

const WRITE = { mode: 'readwrite' }, README = 'README.txt', encoder = new TextEncoder();
export const folderName = file => file.replace(/(\.report)?\.json$/i, '') + '.files';
export function readableCopy(D, file) { // → Map of path in the folder → content (Uint8Array)
  const m = D.meta, out = new Map(), taken = new Set(), figureNames = [];
  for (const [n, h] of Object.entries(D.images)) { // a figure name in the report file may contain characters Windows refuses, or differ from another only by upper and lower case
    const [, a, z] = /^(.*?)(\.[^.]*)?$/s.exec(n.replace(/[\\/:*?"<>|\x00-\x1f]/g, '_').replace(/^\.+/, '_')); let t = a + (z ?? ''); for (let i = 2; taken.has(t.toLowerCase()); i++) t = `${a}-${i}${z ?? ''}`;
    taken.add(t.toLowerCase()); figureNames.push('figs/' + t); out.set('figs/' + t, h.type === 'svg' ? encoder.encode(h.data) : b64(h.data));
  }
  const ref = r => r.type === 'bib' ? writeBib(r) : `@${r.key}: ${[refTitle(r), r.author, r.no, r.date, r.url].filter(Boolean).join(', ')}`;
  out.set('text.txt', encoder.encode([[m.title, m.subtitle, [m.id, m.date, m.author, m.dept].filter(Boolean).join(' | ')].filter(Boolean).join('\n'), D.text.trim(), D.refs.map(ref).join('\n')].filter(Boolean).join('\n\n----------\n\n') + '\n'));
  out.set(README, encoder.encode(`Report Lite tự sinh lại thư mục này mỗi lần lưu ${file}. Chỉ để xem: sửa ở đây thì lần lưu sau sẽ mất, và không vào report.\n\n${['text.txt', ...figureNames].join('\n')}\n`));
  return out;
}

const readFile = async (folder, name) => { try { return new Uint8Array(await (await (await folder.getFileHandle(name)).getFile()).arrayBuffer()); } catch (e) { if (e.name === 'NotFoundError') return null; throw e; } };
export async function writeCopy(parent, file, files) { // parent: the folder that holds the report file. Only files that differ from the disk are written, and only figures the app itself wrote last time (listed in README.txt) are deleted
  const folder = await parent.getDirectoryHandle(folderName(file), { create: true }), figs = await folder.getDirectoryHandle('figs', { create: true });
  const before = new TextDecoder().decode(await readFile(folder, README) ?? new Uint8Array()).split(/\r?\n/).filter(x => /^figs\/[^\\/]+$/.test(x)), after = new Set([...files.keys()].map(x => x.toLowerCase()));
  for (const [d, b] of files) {
    const dir = d.startsWith('figs/') ? figs : folder, name = d.replace('figs/', ''), a = await readFile(dir, name); if (a?.length === b.length && a.every((x, i) => x === b[i])) continue;
    const w = await (await dir.getFileHandle(name, { create: true })).createWritable(); await w.write(b); await w.close();
  }
  for (const d of before) if (!after.has(d.toLowerCase())) await figs.removeEntry(d.slice(5)).catch(e => { if (e.name !== 'NotFoundError') throw e; });
}

// The browser only allows writing to folders the user has picked. They are remembered in their own IndexedDB; when the browser refuses, only until the window closes
const open = () => new Promise((r, x) => { const q = indexedDB.open('report-lite-folders', 1); q.onupgradeneeded = () => q.result.createObjectStore('folders', { autoIncrement: true }); q.onsuccess = () => r(q.result); q.onerror = () => x(q.error); });
async function withStore(mode, f) { const db = await open(); try { return await new Promise((r, x) => { const t = db.transaction('folders', mode), q = f(t.objectStore('folders')); t.oncomplete = () => r(q.result); t.onabort = () => x(t.error); }); } finally { db.close(); } }
let remembered = null;
async function folderWithin(h, file) { // the folder that holds the report file, if it is inside h (at any depth)
  const d = await h.resolve(file); if (!d) return null; for (const x of d.slice(0, -1)) h = await h.getDirectoryHandle(x); return h;
}
export async function findFolder(file) { // a folder picked earlier that contains the file and may still be written to
  if (!remembered) try { remembered = await withStore('readonly', s => s.getAll()); } catch (e) { console.warn(e); remembered = []; }
  for (const h of remembered) try { if (await h.resolve(file) && (await h.queryPermission(WRITE) === 'granted' || await h.requestPermission(WRITE) === 'granted')) return await folderWithin(h, file); } catch (e) { console.warn(e); } // the folder was deleted, or the browser does not allow asking for permission now
  return null;
}
export async function pickFolder(file) { // open the picker. Returns null when the chosen folder does not contain the file
  const h = await showDirectoryPicker({ id: 'kem', startIn: file, ...WRITE }), t = await folderWithin(h, file); if (!t) return null;
  for (const x of remembered) if (await x.isSameEntry(h)) return t; remembered.push(h); withStore('readwrite', s => s.add(h)).catch(e => console.warn(e)); return t;
}
