// Collects the licenses of everything inside dist into one text (in English, shared by all interface languages).
// A font or library added without its license makes the build fail, so dist never lacks one.
import fs from 'node:fs';
import path from 'node:path';

const FONTS = [ // font in src/fonts → printed name, license, license file
  [/^Arimo-/, 'Arimo (static instances cut from the variable font)', 'OFL-1.1', 'OFL-arimo.txt'], [/^Tinos-/, 'Tinos', 'OFL-1.1', 'OFL-tinos.txt'],
  [/^BIZUDGothic-/, 'BIZ UDGothic', 'OFL-1.1', 'OFL-bizudgothic.txt'], [/^BIZUDMincho-/, 'BIZ UDMincho', 'OFL-1.1', 'OFL-bizudmincho.txt'],
  [/^texgyreheroscn-/, 'TeX Gyre Heros Cn', 'GUST Font License', 'GUST-FONT-LICENSE.txt'], [/^texgyretermes-math/, 'TeX Gyre Termes Math', 'GUST Font License', 'GUST-FONT-LICENSE.txt'],
  [/^IBMPlexSerif-/, 'IBM Plex Serif', 'OFL-1.1', 'OFL-ibmplex.txt'], [/^IBMPlexSans-/, 'IBM Plex Sans', 'OFL-1.1', 'OFL-ibmplex.txt'],
  [/^BeVietnamPro-/, 'Be Vietnam Pro', 'OFL-1.1', 'OFL-bevietnampro.txt'], [/^Cousine-/, 'Cousine', 'OFL-1.1', 'OFL-cousine.txt'],
  [/^DejaVuSansMono/, 'DejaVu Sans Mono', 'Bitstream Vera, public domain changes', 'LICENSE-dejavu.txt'],
];
const RULE = '='.repeat(78);

// root: the repo; packages: npm packages with code in dist; fonts: names of the embedded font files
export function collectLicenses(root, packages, fonts) {
  const read = (...x) => fs.readFileSync(path.join(root, ...x), 'utf8').replace(/\r\n?/g, '\n').replace(/[ \t]+$/gm, '').trim();
  const items = [], add = (name, license, text, intro = '') => items.push({ name, license, text, intro });
  const packageLicense = g => { const d = path.join(root, 'node_modules', g), f = fs.readdirSync(d).find(x => /^licen[sc]e/i.test(x)); if (!f) throw new Error(`package ${g} comes without a license`); return read('node_modules', g, f); };

  add('Typst 0.14.2, typst.ts (compiler and renderer)', 'Apache-2.0', packageLicense('@myriaddreamin/typst.ts'));
  add('Parts inside Typst (its NOTICE file)', 'see text', read('src/licenses/typst-NOTICE.txt'));
  const version = JSON.parse(read('node_modules/@myriaddreamin/typst.ts/package.json')).version, rust = read('src/licenses/rust.txt'); if (!rust.startsWith(`Rust crates compiled into typst.ts ${version} `)) throw new Error('typst.ts has changed: run src/licenses/collect-rust.mjs again');
  add('Rust crates inside Typst and typst.ts', 'MIT, Apache-2.0, BSD, Unicode-3.0 and others, listed in the text', rust);
  for (const g of [...new Set(packages)].filter(g => !g.startsWith('@myriaddreamin/')).sort()) { const p = JSON.parse(read('node_modules', g, 'package.json')); add(`${g} ${p.version}`, p.license, packageLicense(g)); }
  for (const f of fs.readdirSync(path.join(root, 'src/typ'), { withFileTypes: true })) if (f.isDirectory()) { add(`${f.name} (Typst package)`, 'MIT', read('src/typ', f.name, 'LICENSE')); }

  // OFL: the body is the same, so it is printed once, with the copyright line of each font above it
  const ofl = s => { const i = s.indexOf('-----'); return [s.slice(0, s.indexOf('\n')), s.slice(i)]; }, used = new Map();
  for (const f of fonts) { const m = FONTS.find(x => x[0].test(f)); if (!m) throw new Error(`font ${f} has no license entry in src/licenses/collect.mjs`); used.set(m[1], m); }
  for (const [, name, license, f] of used.values()) { const s = read('src/fonts', f); if (license === 'OFL-1.1') { const [intro, body] = ofl(s); add(name, license, body, intro); } else add(name, license, s); }
  const katex = fs.readdirSync(path.join(root, 'node_modules/mathlive/fonts')).map(f => /^(KaTeX_\w+)-/.exec(f)?.[1]).filter(Boolean);
  add('KaTeX fonts', 'OFL-1.1', ofl(read('src/fonts/OFL-arimo.txt'))[1], `Copyright (c) 2009-2010, Design Science, Inc. (<www.mathjax.org>), Copyright (c) 2014-2018 Khan Academy (<www.khanacademy.org>),\nwith Reserved Font Names ${[...new Set(katex)].join(', ')}.`);

  const groups = new Map(); for (const m of items) { const k = m.text.replace(/https?:\/\/\S+/g, '').replace(/\s+/g, ' '); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(m); }
  return ['LICENSES', `Report Lite itself is under the MIT License:\n\n${read('LICENSE')}`, 'Report Lite contains the components below. Each one stays under its own license.', items.map(m => `- ${m.name}: ${m.license}`).join('\n'),
    ...[...groups.values()].map(n => [RULE, n.map(m => m.name).join('\n'), RULE, '', ...n.map(m => m.intro).filter(Boolean), ...(n.some(m => m.intro) ? [''] : []), n[0].text].join('\n'))].join('\n\n') + '\n';
}
