// npm test: runs the main suite and the regression suite at the same time, each on the Vietnamese and the English interface, each run in its own Chrome. The command fails when any of them fails
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), t0 = Date.now();
const runTest = (...a) => new Promise(r => {
  let out = ''; const c = spawn(process.execPath, [path.join(HERE, a[0]), ...a.slice(1)]); for (const s of [c.stdout, c.stderr]) s.setEncoding('utf8').on('data', x => { out += x; });
  c.on('close', code => { console.log(out.trimEnd() + (code ? `\n^ ${a.join(' ')} thoát với mã ${code}` : '')); r(code === 0); }); // printed in one go at the end, so that the suites do not mix their lines
});
const results = await Promise.all([runTest('run.mjs'), runTest('run.mjs', 'en'), runTest('regression.mjs'), runTest('regression.mjs', 'en')]);
console.log(`${results.every(Boolean) ? 'qua hết' : 'CÓ BỘ HỎNG'}, ${Math.round((Date.now() - t0) / 1000)} s`); process.exit(results.every(Boolean) ? 0 : 1);
