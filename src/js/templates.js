// The user's own templates: a saved report with a name and a note (field template), kept in its own IndexedDB, separate from the drafts.
// The string in the store and the .template.json file are the same: the report file format plus the field template: { name, note }
import { parseFile, serialize, today } from './model.js';

const open = () => new Promise((r, x) => { const q = indexedDB.open('report-lite-templates', 1); q.onupgradeneeded = () => q.result.createObjectStore('templates', { keyPath: 'name' }); q.onsuccess = () => r(q.result); q.onerror = () => x(q.error); });
async function run(mode, f) {
  const db = await open(); try { return await new Promise((r, x) => { const t = db.transaction('templates', mode), q = f(t.objectStore('templates')); t.oncomplete = () => r(q.result); t.onabort = () => x(t.error); }); } finally { db.close(); }
}
// All templates sorted by name. One that cannot be read is still returned, with a message, so the user can see it and delete or export it
export const listTemplates = async () => (await run('readonly', s => s.getAll())).map(m => { try { return { ...m, d: parseFile(m.report) }; } catch (e) { return { ...m, message: e.message }; } }).sort((a, b) => a.name.localeCompare(b.name));
export const hasTemplate = async name => await run('readonly', s => s.getKey(name)) != null;
export const deleteTemplate = name => run('readwrite', s => s.delete(name));
export function saveTemplate(D, name, note = '') { const { template, review, ...d } = D; return run('readwrite', s => s.put({ name, note, report: serialize({ ...d, template: { name, note } }) })); }

// A new report from a template: whatever was true only for the old report is reset, the rest stays
export function fromTemplate(report, firstEntry) {
  const { template, review, ...d } = parseFile(report), m = d.meta; m.date = today(m.lang); m.id = ''; if (m.history.length) m.history = [['1.0', m.date, firstEntry[m.lang], m.author]]; return d;
}
