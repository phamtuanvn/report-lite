// Gom giấy phép của các crate Rust nằm trong 2 file wasm của typst.ts, ghi ra src/licenses/rust.txt.
// Không chạy khi dựng. Chỉ chạy lại khi đổi phiên bản typst.ts, cần mạng:
//   git clone --depth 1 --branch v0.7.0 https://github.com/Myriad-Dreamin/typst.ts <thư mục>
//   node src/licenses/collect-rust.mjs <thư mục>
// Danh sách lấy từ Cargo.lock, đi theo phụ thuộc lúc chạy của đích wasm32. Có thể thừa vài crate (tính năng không bật), không được thiếu:
// tên crate còn sót trong file wasm được dùng để soát lại.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const O = path.dirname(fileURLToPath(import.meta.url)), R = path.join(O, '../..'), T = process.argv[2]; if (!T) throw new Error('thiếu thư mục mã nguồn typst.ts');
const vt = JSON.parse(fs.readFileSync(path.join(R, 'node_modules/@myriaddreamin/typst.ts/package.json'))).version, doc = f => fs.readFileSync(path.join(T, f), 'utf8').replace(/\r\n/g, '\n');
if (!doc('Cargo.toml').includes(`version = "${vt}"`)) throw new Error(`mã nguồn không phải bản ${vt} đang dùng`);

const khoa = new Map(); // tên → [{ version, source, deps }]
for (const k of doc('Cargo.lock').split('[[package]]').slice(1)) { const g = x => new RegExp(`^${x} = "(.*)"`, 'm').exec(k)?.[1]; const n = g('name'); if (!khoa.has(n)) khoa.set(n, []); khoa.get(n).push({ ten: n, ban: g('version'), nguon: g('source') || '', deps: [...(/^dependencies = \[([\s\S]*?)\]/m.exec(k)?.[1] || '').matchAll(/"([^" ]+)(?: ([^" ]+))?[^"]*"/g)].map(m => [m[1], m[2]]) }); }

// cfg(…) có đúng với wasm32-unknown-unknown không
const DICH = { target_arch: 'wasm32', target_family: 'wasm', target_os: 'unknown', target_env: '', target_vendor: 'unknown', target_pointer_width: '32', target_endian: 'little' };
function hopDich(s) {
  if (!s.startsWith('cfg(')) return s.startsWith('wasm32-unknown'); let i = 4; const bo = () => { while (/[\s,]/.test(s[i])) i++; };
  const doc1 = () => { bo(); const t = /^[\w-]+/.exec(s.slice(i))[0]; i += t.length; bo(); if (s[i] === '(') { i++; const ds = []; for (bo(); s[i] !== ')'; bo()) ds.push(doc1()); i++; return t === 'all' ? ds.every(Boolean) : t === 'any' ? ds.some(Boolean) : !ds[0]; } if (s[i] === '=') { i++; bo(); const v = /^"([^"]*)"/.exec(s.slice(i)); i += v[0].length; return t in DICH ? DICH[t] === v[1] : t !== 'target_feature'; } return t !== 'windows' && t !== 'unix' && t !== 'miri' && t !== 'test'; };
  return doc1();
}
const doiTen = goc => new Map([...goc.matchAll(/^([\w-]+)\s*=\s*\{[^}\n]*package\s*=\s*"([^"]+)"/gm)].map(m => [m[1], m[2]])); // tên gọi khác khai ở Cargo.toml gốc của kho
function phuThuoc(toml, khac = new Map()) { // tên các gói phụ thuộc lúc chạy
  const ra = new Set(); let muc = null, ten = null;
  for (const d of toml.split('\n')) {
    const h = /^\[(.+)\]\s*$/.exec(d); if (h) { ten = null; const m = /^(?:target\.(?:'([^']+)'|"((?:[^"\\]|\\.)+)"|([\w-]+))\.)?dependencies(?:\.(.+))?$/.exec(h[1]), dich = m && (m[1] || m[2]?.replace(/\\(.)/g, '$1') || m[3]); muc = !!m && (!dich || hopDich(dich)); if (muc && m[4]) { ten = m[4].replace(/"/g, ''); ra.add(ten); } continue; }
    if (!muc) continue; const p = /(?:^|[{,]\s*)package\s*=\s*"([^"]+)"/.exec(d);
    if (ten) { if (p) { ra.delete(ten); ra.add(p[1]); } } else { const n = /^([\w-]+)(?:\.workspace)?\s*=/.exec(d); if (n) ra.add(p ? p[1] : n[1]); }
  }
  return new Set([...ra].map(n => khac.get(n) ?? n));
}
const trongTar = b => { const ra = new Map(); for (let i = 0; i + 512 <= b.length && b[i];) { const c = (a, n) => b.toString('utf8', i + a, i + a + n).replace(/\0[\s\S]*$/, ''), dai = parseInt(c(124, 12), 8), ten = [c(345, 155), c(0, 100)].filter(Boolean).join('/'); if ('0\0'.includes(String.fromCharCode(b[i + 156]))) ra.set(ten.replace(/^[^/]+\//, ''), b.subarray(i + 512, i + 512 + dai)); i += 512 + Math.ceil(dai / 512) * 512; } return ra; };
async function tai(u) { for (let l = 0; ; l++) { const r = await fetch(u, { headers: { 'user-agent': 'license-collector' } }); if (r.ok) return trongTar(zlib.gunzipSync(Buffer.from(await r.arrayBuffer()))); if (l > 2) throw new Error(`${u}: ${r.status}`); await new Promise(r => setTimeout(r, 1500)); } }

// gói lấy thẳng từ kho git (typst.ts dùng bản Typst rẽ nhánh): tải cả kho một lần rồi lấy thư mục của gói, thiếu giấy phép thì lấy ở gốc kho
const khoGit = new Map(); async function taiGit(nguon, ten) {
  const [, g, sha] = /^git\+https:\/\/github\.com\/([^?#]+?)(?:\.git)?(?:\?[^#]*)?#(\w+)$/.exec(nguon) || []; if (!g) throw new Error(`${ten}: nguồn lạ ${nguon}`); const u = `https://codeload.github.com/${g}/tar.gz/${sha}`; if (!khoGit.has(u)) khoGit.set(u, tai(u)); const t = await khoGit.get(u);
  const f = [...t.keys()].find(f => /(^|\/)Cargo\.toml$/.test(f) && new RegExp(`^\\[package\\][^\\[]*^name = "${ten}"`, 'm').test(t.get(f).toString())), d = f.slice(0, -10), ra = new Map([...t].filter(([k]) => !k.includes('/'))); for (const [k, v] of t) if (k.startsWith(d)) ra.set(k.slice(d.length), v); ra.set('Cargo.toml', t.get(f)); ra.goc = t.get('Cargo.toml').toString(); return ra;
}
// gói nằm trong chính kho typst.ts: đọc Cargo.toml tại chỗ
const noiBo = new Map(); (function di(d) { for (const f of fs.readdirSync(path.join(T, d), { withFileTypes: true })) { if (f.isDirectory() && !/^(node_modules|\.git|target)$/.test(f.name)) di(d + '/' + f.name); else if (f.name === 'Cargo.toml') { const s = doc(d + '/Cargo.toml'), n = /^\[package\][\s\S]*?^name = "(.+)"/m.exec(s)?.[1]; if (n) noiBo.set(n, s); } } })('.');
const xong = new Map(), hang = ['typst-ts-web-compiler', 'typst-ts-renderer'].map(n => khoa.get(n)[0]);
const chon = (p, n) => p.deps.filter(x => x[0] === n).map(d => khoa.get(n).find(x => !d[1] || x.ban === d[1]));
while (hang.length) await Promise.all(hang.splice(0, 12).map(async p => {
  const k = `${p.ten} ${p.ban}`; if (xong.has(k)) return; xong.set(k, null); let toml, tep = null;
  if (!p.nguon) toml = noiBo.get(p.ten); else { tep = await (p.nguon.startsWith('registry+') ? tai(`https://static.crates.io/crates/${p.ten}/${p.ten}-${p.ban}.crate`) : taiGit(p.nguon, p.ten)); toml = tep.get('Cargo.toml').toString(); }
  const g = x => new RegExp(`^${x} = "(.*)"`, 'm').exec(toml)?.[1]; xong.set(k, { p, tep, gp: g('license') || /^license = "(.*)"/m.exec(tep?.goc || '')?.[1], kho: g('repository') || g('homepage') || `https://crates.io/crates/${p.ten}`, tacGia: (/^authors = \[([\s\S]*?)\]/m.exec(toml)?.[1].match(/"([^"]+)"/g) || []).map(x => x.slice(1, -1).replace(/\s*<[^>]*>/, '')) });
  for (const n of phuThuoc(toml.replace(/\r\n/g, '\n'), doiTen(p.nguon ? tep.goc || '' : doc('Cargo.toml')))) hang.push(...chon(p, n));
}));

// soát lại bằng tên crate còn trong file wasm (đường dẫn trong thông báo lỗi)
const sot = new Set(); for (const f of ['typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm', 'typst-ts-renderer/pkg/typst_ts_renderer_bg.wasm']) for (const m of fs.readFileSync(path.join(R, 'node_modules/@myriaddreamin', f)).toString('latin1').matchAll(/registry[\\/]src[\\/][^\\/]+[\\/]([\w-]+?)-(\d+\.\d+\.\d+[\w.+-]*)[\\/]/g)) sot.add(`${m[1]} ${m[2]}`);
const thieu = [...sot].filter(k => !xong.has(k)); if (!sot.size || thieu.length) throw new Error(`trong wasm có mà danh sách thiếu: ${thieu.join(', ') || 'không đọc được tên nào'}`);

async function tuKho(kho, mit) { // gói phát hành không kèm giấy phép thì lấy bản đang để ở kho GitHub của nó
  const g = /^https:\/\/github\.com\/([^/]+\/[^/#?]+)/.exec(kho)?.[1].replace(/\.git$/, ''); if (!g) return '';
  for (const t of [...(mit ? ['LICENSE-MIT', 'LICENSE_MIT', 'LICENSE-MIT.txt', 'LICENSE-MIT.md'] : []), 'LICENSE', 'LICENSE.md', 'LICENSE.txt', 'COPYING', 'LICENSE-APACHE', 'LICENSE_APACHE']) { const r = await fetch(`https://raw.githubusercontent.com/${g}/HEAD/${t}`); if (r.ok) return chuan(await r.text()); } return '';
}
const chuan = s => s.toString('utf8').replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').trim(), muc = [], khongCo = [];
for (const [k, x] of [...xong].sort((a, b) => a[0] < b[0] ? -1 : 1)) {
  if (!x.tep) continue; // mã của chính typst.ts, giấy phép đã kèm riêng
  let f = [...x.tep.keys()].filter(t => !/\.rs$/.test(t) && /^(?:licen[sc]es?\/.*|(licen[sc]e|copying|copyright|notice|unlicense)[^/]*)$/i.test(t)); const mit = f.filter(t => /mit/i.test(t));
  if (mit.length && /\bOR\b|\//.test(x.gp || '') && /\bMIT\b/.test(x.gp) && !/\bAND\b/.test(x.gp)) f = [...mit, ...f.filter(t => /^(notice|copyright)/i.test(t))]; // cho chọn thì theo MIT, vì file MIT có dòng bản quyền
  let chu = [...new Set(f.map(t => chuan(x.tep.get(t))))].join('\n\n'); if (!chu) chu = await tuKho(x.kho, /\bMIT\b/.test(x.gp)); if (!chu) khongCo.push(k);
  muc.push({ k, gp: x.gp || 'see text', kho: x.kho, tacGia: x.tacGia, chu });
}
muc.push({ k: 'Rust standard library', gp: 'MIT OR Apache-2.0', kho: 'https://github.com/rust-lang/rust', tacGia: ['The Rust Project Contributors'], chu: await tuKho('https://github.com/rust-lang/rust', true) });
const nhom = new Map(); for (const m of muc) { const k = m.chu.replace(/\s+/g, ' '); if (m.chu) { if (!nhom.has(k)) nhom.set(k, []); nhom.get(k).push(m); } }
fs.writeFileSync(path.join(O, 'rust.txt'), [`Rust crates compiled into typst.ts ${vt} (compiler and renderer). Where a crate offers a choice that includes MIT, its MIT text is given. The list follows Cargo.lock, so a few crates may be listed that the build leaves out.`,
  muc.map(m => `- ${m.k}: ${m.gp}${m.chu ? '' : ` (no license file in the package; ${m.tacGia.length ? m.tacGia.join(', ') + '; ' : ''}${m.kho})`}`).join('\n'),
  ...[...nhom.values()].map(n => ['-'.repeat(78), n.map(m => m.k).join(', '), '', n[0].chu].join('\n'))].join('\n\n') + '\n');
console.log(`${muc.length} crate, ${nhom.size} văn bản, ${khongCo.length} không kèm file giấy phép: ${khongCo.join(', ')}\n${sot.size} crate thấy trong wasm, đều có trong danh sách`);
const dem = {}; for (const m of muc) dem[m.gp] = (dem[m.gp] || 0) + 1; console.log(dem);
