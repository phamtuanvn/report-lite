// Gom giấy phép của mọi thứ nằm trong file dist thành một văn bản (tiếng Anh, dùng chung cho các bản giao diện).
// Thêm font hay thư viện mà chưa có giấy phép thì dựng báo lỗi, để dist không bao giờ thiếu.
import fs from 'node:fs';
import path from 'node:path';

const FONT = [ // font trong src/fonts → tên in ra, giấy phép, file giấy phép
  [/^Arimo-/, 'Arimo (static instances cut from the variable font)', 'OFL-1.1', 'OFL-arimo.txt'], [/^Tinos-/, 'Tinos', 'OFL-1.1', 'OFL-tinos.txt'],
  [/^BIZUDGothic-/, 'BIZ UDGothic', 'OFL-1.1', 'OFL-bizudgothic.txt'], [/^BIZUDMincho-/, 'BIZ UDMincho', 'OFL-1.1', 'OFL-bizudmincho.txt'],
  [/^texgyreheroscn-/, 'TeX Gyre Heros Cn', 'GUST Font License', 'GUST-FONT-LICENSE.txt'], [/^texgyretermes-math/, 'TeX Gyre Termes Math', 'GUST Font License', 'GUST-FONT-LICENSE.txt'],
  [/^IBMPlexSerif-/, 'IBM Plex Serif', 'OFL-1.1', 'OFL-ibmplex.txt'], [/^IBMPlexSans-/, 'IBM Plex Sans', 'OFL-1.1', 'OFL-ibmplex.txt'],
  [/^BeVietnamPro-/, 'Be Vietnam Pro', 'OFL-1.1', 'OFL-bevietnampro.txt'], [/^Cousine-/, 'Cousine', 'OFL-1.1', 'OFL-cousine.txt'],
  [/^DejaVuSansMono/, 'DejaVu Sans Mono', 'Bitstream Vera, public domain changes', 'LICENSE-dejavu.txt'],
];
const VACH = '='.repeat(78);

// R: gốc repo; goi: tên các gói npm có mã trong dist; fonts: tên file font được nhúng
export function gomGiayPhep(R, goi, fonts) {
  const doc = (...x) => fs.readFileSync(path.join(R, ...x), 'utf8').replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').trim();
  const muc = [], them = (ten, gp, chu, dau = '') => muc.push({ ten, gp, chu, dau });
  const giayPhepGoi = g => { const d = path.join(R, 'node_modules', g), f = fs.readdirSync(d).find(x => /^licen[sc]e/i.test(x)); if (!f) throw new Error(`gói ${g} không kèm giấy phép`); return doc('node_modules', g, f); };

  them('Typst 0.14.2, typst.ts (compiler and renderer)', 'Apache-2.0', giayPhepGoi('@myriaddreamin/typst.ts'));
  them('Parts inside Typst (its NOTICE file)', 'see text', doc('src/licenses/typst-NOTICE.txt'));
  const vt = JSON.parse(doc('node_modules/@myriaddreamin/typst.ts/package.json')).version, rust = doc('src/licenses/rust.txt'); if (!rust.startsWith(`Rust crates compiled into typst.ts ${vt} `)) throw new Error('đổi bản typst.ts thì chạy lại src/licenses/collect-rust.mjs');
  them('Rust crates inside Typst and typst.ts', 'MIT, Apache-2.0, BSD, Unicode-3.0 and others, listed in the text', rust);
  for (const g of [...new Set(goi)].filter(g => !g.startsWith('@myriaddreamin/')).sort()) { const p = JSON.parse(doc('node_modules', g, 'package.json')); them(`${g} ${p.version}`, p.license, giayPhepGoi(g)); }
  for (const f of fs.readdirSync(path.join(R, 'src/typ'), { withFileTypes: true })) if (f.isDirectory()) { them(`${f.name} (Typst package)`, 'MIT', doc('src/typ', f.name, 'LICENSE')); }

  // OFL: phần thân giống nhau, chỉ in một lần, dòng bản quyền của từng font in riêng ở trên
  const ofl = s => { const i = s.indexOf('-----'); return [s.slice(0, s.indexOf('\n')), s.slice(i)]; }, dung = new Map();
  for (const f of fonts) { const m = FONT.find(x => x[0].test(f)); if (!m) throw new Error(`font ${f} chưa khai giấy phép trong src/licenses/collect.mjs`); dung.set(m[1], m); }
  for (const [, ten, gp, f] of dung.values()) { const s = doc('src/fonts', f); if (gp === 'OFL-1.1') { const [dau, than] = ofl(s); them(ten, gp, than, dau); } else them(ten, gp, s); }
  const katex = fs.readdirSync(path.join(R, 'node_modules/mathlive/fonts')).map(f => /^(KaTeX_\w+)-/.exec(f)?.[1]).filter(Boolean);
  them('KaTeX fonts', 'OFL-1.1', ofl(doc('src/fonts/OFL-arimo.txt'))[1], `Copyright (c) 2009-2010, Design Science, Inc. (<www.mathjax.org>), Copyright (c) 2014-2018 Khan Academy (<www.khanacademy.org>),\nwith Reserved Font Names ${[...new Set(katex)].join(', ')}.`);

  const nhom = new Map(); for (const m of muc) { const k = m.chu.replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' '); if (!nhom.has(k)) nhom.set(k, []); nhom.get(k).push(m); }
  return ['LICENSES', `Report Lite itself is under the MIT License:\n\n${doc('LICENSE')}`, 'Report Lite contains the components below. Each one stays under its own license.', muc.map(m => `- ${m.ten}: ${m.gp}`).join('\n'),
    ...[...nhom.values()].map(n => [VACH, n.map(m => m.ten).join('\n'), VACH, '', ...n.map(m => m.dau).filter(Boolean), ...(n.some(m => m.dau) ? [''] : []), n[0].chu].join('\n'))].join('\n\n') + '\n';
}
