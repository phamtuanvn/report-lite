// Collects the licenses of the Rust crates inside the 2 wasm files of typst.ts and writes src/licenses/rust.txt.
// Not part of the build. Run it again only when typst.ts changes version; it needs the network:
//   git clone --depth 1 --branch v0.7.0 https://github.com/Myriad-Dreamin/typst.ts <folder>
//   node src/licenses/collect-rust.mjs <folder>
// The list comes from Cargo.lock and follows the runtime dependencies of the wasm32 target. It may name a few crates too many (features that are off) but must not lack any:
// the crate names still found in the wasm files are used as a check.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.join(HERE, '../..'), SOURCE = process.argv[2]; if (!SOURCE) throw new Error('the typst.ts source folder is missing');
const version = JSON.parse(fs.readFileSync(path.join(ROOT, 'node_modules/@myriaddreamin/typst.ts/package.json'))).version, read = f => fs.readFileSync(path.join(SOURCE, f), 'utf8').replace(/\r\n/g, '\n');
if (!read('Cargo.toml').includes(`version = "${version}"`)) throw new Error(`the source is not version ${version}, the one in use`);

const locked = new Map(); // name → [{ version, source, deps }]
for (const k of read('Cargo.lock').split('[[package]]').slice(1)) { const g = x => new RegExp(`^${x} = "(.*)"`, 'm').exec(k)?.[1]; const n = g('name'); if (!locked.has(n)) locked.set(n, []); locked.get(n).push({ name: n, version: g('version'), source: g('source') || '', deps: [...(/^dependencies = \[([\s\S]*?)\]/m.exec(k)?.[1] || '').matchAll(/"([^" ]+)(?: ([^" ]+))?[^"]*"/g)].map(m => [m[1], m[2]]) }); }

// does cfg(…) hold for wasm32-unknown-unknown?
const TARGET = { target_arch: 'wasm32', target_family: 'wasm', target_os: 'unknown', target_env: '', target_vendor: 'unknown', target_pointer_width: '32', target_endian: 'little' };
function matchesTarget(s) {
  if (!s.startsWith('cfg(')) return s.startsWith('wasm32-unknown'); let i = 4; const skip = () => { while (/[\s,]/.test(s[i])) i++; };
  const parseOne = () => { skip(); const t = /^[\w-]+/.exec(s.slice(i))[0]; i += t.length; skip(); if (s[i] === '(') { i++; const list = []; for (skip(); s[i] !== ')'; skip()) list.push(parseOne()); i++; return t === 'all' ? list.every(Boolean) : t === 'any' ? list.some(Boolean) : !list[0]; } if (s[i] === '=') { i++; skip(); const v = /^"([^"]*)"/.exec(s.slice(i)); i += v[0].length; return t in TARGET ? TARGET[t] === v[1] : t !== 'target_feature'; } return t !== 'windows' && t !== 'unix' && t !== 'miri' && t !== 'test'; };
  return parseOne();
}
const renames = rootToml => new Map([...rootToml.matchAll(/^([\w-]+)\s*=\s*\{[^}\n]*package\s*=\s*"([^"]+)"/gm)].map(m => [m[1], m[2]])); // other names declared in the root Cargo.toml of the repo
function dependenciesOf(toml, aliases = new Map()) { // names of the runtime dependencies
  const out = new Set(); let inDeps = null, name = null;
  for (const d of toml.split('\n')) {
    const h = /^\[(.+)\]\s*$/.exec(d); if (h) { name = null; const m = /^(?:target\.(?:'([^']+)'|"((?:[^"\\]|\\.)+)"|([\w-]+))\.)?dependencies(?:\.(.+))?$/.exec(h[1]), target = m && (m[1] || m[2]?.replace(/\\(.)/g, '$1') || m[3]); inDeps = !!m && (!target || matchesTarget(target)); if (inDeps && m[4]) { name = m[4].replace(/"/g, ''); out.add(name); } continue; }
    if (!inDeps) continue; const p = /(?:^|[{,]\s*)package\s*=\s*"([^"]+)"/.exec(d);
    if (name) { if (p) { out.delete(name); out.add(p[1]); } } else { const n = /^([\w-]+)(?:\.workspace)?\s*=/.exec(d); if (n) out.add(p ? p[1] : n[1]); }
  }
  return new Set([...out].map(n => aliases.get(n) ?? n));
}
const readTar = b => { const out = new Map(); for (let i = 0; i + 512 <= b.length && b[i];) { const c = (a, n) => b.toString('utf8', i + a, i + a + n).replace(/\0[\s\S]*$/, ''), length = parseInt(c(124, 12), 8), name = [c(345, 155), c(0, 100)].filter(Boolean).join('/'); if ('0\0'.includes(String.fromCharCode(b[i + 156]))) out.set(name.replace(/^[^/]+\//, ''), b.subarray(i + 512, i + 512 + length)); i += 512 + Math.ceil(length / 512) * 512; } return out; };
async function download(u) { for (let l = 0; ; l++) { const r = await fetch(u, { headers: { 'user-agent': 'license-collector' } }); if (r.ok) return readTar(zlib.gunzipSync(Buffer.from(await r.arrayBuffer()))); if (l > 2) throw new Error(`${u}: ${r.status}`); await new Promise(r => setTimeout(r, 1500)); } }

// packages taken straight from a git repo (typst.ts uses a fork of Typst): the whole repo is downloaded once, then the folder of the package is used; a missing license is taken from the root of the repo
const gitRepos = new Map(); async function downloadGit(source, name) {
  const [, g, sha] = /^git\+https:\/\/github\.com\/([^?#]+?)(?:\.git)?(?:\?[^#]*)?#(\w+)$/.exec(source) || []; if (!g) throw new Error(`${name}: unknown source ${source}`); const u = `https://codeload.github.com/${g}/tar.gz/${sha}`; if (!gitRepos.has(u)) gitRepos.set(u, download(u)); const t = await gitRepos.get(u);
  const f = [...t.keys()].find(f => /(^|\/)Cargo\.toml$/.test(f) && new RegExp(`^\\[package\\][^\\[]*^name = "${name}"`, 'm').test(t.get(f).toString())), d = f.slice(0, -10), out = new Map([...t].filter(([k]) => !k.includes('/'))); for (const [k, v] of t) if (k.startsWith(d)) out.set(k.slice(d.length), v); out.set('Cargo.toml', t.get(f)); out.root = t.get('Cargo.toml').toString(); return out;
}
// packages inside the typst.ts repo itself: Cargo.toml is read on the spot
const localPackages = new Map(); (function walk(d) { for (const f of fs.readdirSync(path.join(SOURCE, d), { withFileTypes: true })) { if (f.isDirectory() && !/^(node_modules|\.git|target)$/.test(f.name)) walk(d + '/' + f.name); else if (f.name === 'Cargo.toml') { const s = read(d + '/Cargo.toml'), n = /^\[package\][\s\S]*?^name = "(.+)"/m.exec(s)?.[1]; if (n) localPackages.set(n, s); } } })('.');
const done = new Map(), queue = ['typst-ts-web-compiler', 'typst-ts-renderer'].map(n => locked.get(n)[0]);
const pick = (p, n) => p.deps.filter(x => x[0] === n).map(d => locked.get(n).find(x => !d[1] || x.version === d[1]));
while (queue.length) await Promise.all(queue.splice(0, 12).map(async p => {
  const k = `${p.name} ${p.version}`; if (done.has(k)) return; done.set(k, null); let toml, files = null;
  if (!p.source) toml = localPackages.get(p.name); else { files = await (p.source.startsWith('registry+') ? download(`https://static.crates.io/crates/${p.name}/${p.name}-${p.version}.crate`) : downloadGit(p.source, p.name)); toml = files.get('Cargo.toml').toString(); }
  const g = x => new RegExp(`^${x} = "(.*)"`, 'm').exec(toml)?.[1]; done.set(k, { p, files, license: g('license') || /^license = "(.*)"/m.exec(files?.root || '')?.[1], repo: g('repository') || g('homepage') || `https://crates.io/crates/${p.name}`, authors: (/^authors = \[([\s\S]*?)\]/m.exec(toml)?.[1].match(/"([^"]+)"/g) || []).map(x => x.slice(1, -1).replace(/\s*<[^>]*>/, '')) });
  for (const n of dependenciesOf(toml.replace(/\r\n/g, '\n'), renames(p.source ? files.root || '' : read('Cargo.toml')))) queue.push(...pick(p, n));
}));

// check against the crate names left in the wasm files (paths in error messages)
const seen = new Set(); for (const f of ['typst-ts-web-compiler/pkg/typst_ts_web_compiler_bg.wasm', 'typst-ts-renderer/pkg/typst_ts_renderer_bg.wasm']) for (const m of fs.readFileSync(path.join(ROOT, 'node_modules/@myriaddreamin', f)).toString('latin1').matchAll(/registry[\\/]src[\\/][^\\/]+[\\/]([\w-]+?)-(\d+\.\d+\.\d+[\w.+-]*)[\\/]/g)) seen.add(`${m[1]} ${m[2]}`);
const missing = [...seen].filter(k => !done.has(k)); if (!seen.size || missing.length) throw new Error(`in the wasm file but not in the list: ${missing.join(', ') || 'no name could be read'}`);

async function fromRepo(repo, wantMIT) { // a published package without a license: take the one kept in its GitHub repo
  const g = /^https:\/\/github\.com\/([^/]+\/[^/#?]+)/.exec(repo)?.[1].replace(/\.git$/, ''); if (!g) return '';
  for (const t of [...(wantMIT ? ['LICENSE-MIT', 'LICENSE_MIT', 'LICENSE-MIT.txt', 'LICENSE-MIT.md'] : []), 'LICENSE', 'LICENSE.md', 'LICENSE.txt', 'COPYING', 'LICENSE-APACHE', 'LICENSE_APACHE']) { const r = await fetch(`https://raw.githubusercontent.com/${g}/HEAD/${t}`); if (r.ok) return clean(await r.text()); } return '';
}
const clean = s => s.toString('utf8').replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').trim(), items = [], without = [];
for (const [k, x] of [...done].sort((a, b) => a[0] < b[0] ? -1 : 1)) {
  if (!x.files) continue; // code of typst.ts itself, whose license is included separately
  let f = [...x.files.keys()].filter(t => !/\.rs$/.test(t) && /^(?:licen[sc]es?\/.*|(licen[sc]e|copying|copyright|notice|unlicense)[^/]*)$/i.test(t)); const mitFiles = f.filter(t => /mit/i.test(t));
  if (mitFiles.length && /\bOR\b|\//.test(x.license || '') && /\bMIT\b/.test(x.license) && !/\bAND\b/.test(x.license)) f = [...mitFiles, ...f.filter(t => /^(notice|copyright)/i.test(t))]; // when there is a choice, MIT is used, because the MIT file has the copyright line
  let text = [...new Set(f.map(t => clean(x.files.get(t))))].join('\n\n'); if (!text) text = await fromRepo(x.repo, /\bMIT\b/.test(x.license)); if (!text) without.push(k);
  items.push({ k, license: x.license || 'see text', repo: x.repo, authors: x.authors, text });
}
items.push({ k: 'Rust standard library', license: 'MIT OR Apache-2.0', repo: 'https://github.com/rust-lang/rust', authors: ['The Rust Project Contributors'], text: await fromRepo('https://github.com/rust-lang/rust', true) });
const groups = new Map(); for (const m of items) { const k = m.text.replace(/\s+/g, ' '); if (m.text) { if (!groups.has(k)) groups.set(k, []); groups.get(k).push(m); } }
fs.writeFileSync(path.join(HERE, 'rust.txt'), [`Rust crates compiled into typst.ts ${version} (compiler and renderer). Where a crate offers a choice that includes MIT, its MIT text is given. The list follows Cargo.lock, so a few crates may be listed that the build leaves out.`,
  items.map(m => `- ${m.k}: ${m.license}${m.text ? '' : ` (no license file in the package; ${m.authors.length ? m.authors.join(', ') + '; ' : ''}${m.repo})`}`).join('\n'),
  ...[...groups.values()].map(n => ['-'.repeat(78), n.map(m => m.k).join(', '), '', n[0].text].join('\n'))].join('\n\n') + '\n');
console.log(`${items.length} crates, ${groups.size} texts, ${without.length} without a license file: ${without.join(', ')}\n${seen.size} crates seen in the wasm files, all of them in the list`);
const count = {}; for (const m of items) count[m.license] = (count[m.license] || 0) + 1; console.log(count);
