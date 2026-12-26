// npm test: chạy cùng lúc bộ chung và bộ hồi quy, mỗi bộ trên cả bản Việt lẫn bản Anh, mỗi lượt một Chrome riêng. Bộ nào hỏng thì cả lệnh hỏng
import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const O = path.dirname(fileURLToPath(import.meta.url)), t0 = Date.now();
const chay = (...a) => new Promise(r => {
  let ra = ''; const c = spawn(process.execPath, [path.join(O, a[0]), ...a.slice(1)]); for (const s of [c.stdout, c.stderr]) s.setEncoding('utf8').on('data', x => { ra += x; });
  c.on('close', ma => { console.log(ra.trimEnd() + (ma ? `\n^ ${a.join(' ')} thoát với mã ${ma}` : '')); r(ma === 0); }); // in một lượt khi xong, để các bộ không xen dòng vào nhau
});
const kq = await Promise.all([chay('run.mjs'), chay('run.mjs', 'en'), chay('regression.mjs'), chay('regression.mjs', 'en')]);
console.log(`${kq.every(Boolean) ? 'qua hết' : 'CÓ BỘ HỎNG'}, ${Math.round((Date.now() - t0) / 1000)} s`); process.exit(kq.every(Boolean) ? 0 : 1);
