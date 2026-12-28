// Viết cùng AI chat (Copilot, ChatGPT…): soạn lời nhắc để chép đi, và đọc câu trả lời dán về. Tool không tự gọi mạng.
import { latexSangTypst } from './latex.js';
import { thayKhoa } from './scan.js';

const TEN_NN = { ja: 'Japanese', en: 'English', vi: 'Vietnamese' };
// Việc giao cho AI: [mã, câu lệnh tiếng Anh, có trả về đoạn để dán không]
export const VIEC = {
  viet: ['Turn the notes in the text below into finished report paragraphs. Keep the section structure, labels, tables and figures. Replace comments (//) with text only where the notes give enough information.', true],
  sua: ['Improve wording, grammar and flow of the text below. Do not change the meaning, the numbers, the structure or the order.', true],
  ngan: ['Shorten the text below by about one third. Keep every number, conclusion, table, figure and label.', true],
  ketluan: ['Write a short conclusion for the text below: the verdict first, then the two or three numbers that support it, then what remains open.', true],
  ja: ['Translate the text below into Japanese (である style). Keep commands, labels, references, equations and numbers unchanged. Translate captions and table cells.', true],
  en: ['Translate the text below into English. Keep commands, labels, references, equations and numbers unchanged. Translate captions and table cells.', true],
  vi: ['Translate the text below into Vietnamese. Keep commands, labels, references, equations and numbers unchanged. Translate captions and table cells.', true],
  soat: ['Review the text below as a critical senior engineer. List, by section: claims without evidence, numbers that disagree with each other, missing conditions or units, and unclear sentences. Do not rewrite the text and do not return a code block.', false],
  khac: ['', true],
};
// Khoá tài liệu nội bộ thường mang tên hoặc số tài liệu: khi gửi đi thì thay bằng noibo-1, noibo-2…, câu trả lời dán về thì đổi lại
export function biDanh(D, khoa) {
  let dau = 'noibo-'; while (khoa.some(k => k.startsWith(dau))) dau = 'x' + dau;
  const di = new Map(D.refs.filter(r => r.type === 'noibo').map((r, i) => [r.key, dau + (i + 1)])), ve = new Map([...di].map(([a, b]) => [b, a]));
  return { ten: k => di.get(k) ?? k, an: s => { s = thayKhoa(s, khoa, k => di.get(k) ?? k); for (const [a, b] of di) s = s.replaceAll(`<${a}>`, `<${b}>`); return s; }, hien: s => { s = thayKhoa(s, [...ve.keys()], k => ve.get(k)); for (const [a, b] of ve) s = s.replaceAll(`<${a}>`, `<${b}>`); return s; } };
}
const rao = s => { let n = 4; while (s.includes('~'.repeat(n))) n++; return '~'.repeat(n); };

export function loiNhac({ huongDan, viec, them, doan, tron, D, nhan, bi }) {
  const guc = doan; doan = bi.an(doan); them = bi.an(them);
  const [lenh, coKhoi] = VIEC[viec], r = rao(doan), hinh = Object.keys(D.images), dung = nhan.map(x => x.khoa);
  const tk = D.refs.filter(x => x.type !== 'noibo' || guc.includes('@' + x.key)).map(x => x.type === 'bib' ? `@${x.key}: ${(x.f.title || '').replace(/[{}]/g, '')}` : x.type === 'web' ? `@${x.key}: web page` : `@${bi.ten(x.key)}: internal document (details withheld)`); // tên, khoá và link tài liệu nội bộ không gửi đi
  return [huongDan && huongDan.trim() + '\n\n---', '# Task', [lenh, them].filter(Boolean).join('\n\n'), `Report language: ${TEN_NN[/^(ja|en|vi)$/.test(viec) ? viec : D.meta.lang]}.` + (coKhoi ? ` Answer with one ${r}report code block.` : ''),
    hinh.length && 'Figure files: ' + hinh.join(', '), tk.length && 'Reference keys:\n' + tk.map(x => '- ' + x).join('\n'), !tron && dung.length && 'Labels defined in the whole report: ' + dung.join(', '),
    `# ${tron ? 'Whole report' : 'Selected part of the report'}`, `${r}report\n${doan}\n${r}`].filter(Boolean).join('\n\n') + '\n';
}
export const nhacLoi = (ds, doan, bi) => (doan = bi.an(doan), `The report editor found errors in the text you wrote. Fix them and return the complete corrected text in one ${rao(doan)}report code block.\n\n${ds.map(x => `- line ${x.dong}: ${bi.an(x.goc)}`).join('\n')}\n\n${rao(doan)}report\n${doan}\n${rao(doan)}\n`);

// ---------- đọc câu trả lời ----------
function lay(s) { // phần trong khối mã, nếu người dùng dán cả câu trả lời
  const ds = [...s.matchAll(/(?:^|\n)(~{3,}|`{4,})[^\n]*\n([\s\S]*?)\n\1[ \t]*(?=\n|$)/g)]; if (ds.length) return ds.map(m => m[2]).join('\n\n'); // AI có khi chia ra nhiều khối
  const m = /(?:^|\n)```(?:report|typst|typ|markdown|md|text|plaintext)[ \t]*\n([\s\S]*)\n```[ \t]*(?=\n|$)/.exec(s); if (m) return m[1];
  return s;
}
// Số đứng đầu tiêu đề là số thứ tự (1. Intro, 1.1 Sub) hay là nội dung (3 dB bandwidth, 2026 results)? Là số thứ tự khi chúng nối tiếp nhau
function soThuTu(ds) {
  const N = ds.map(t => /^(\d+(?:\.\d+)*)(\.?)\s+\S/.exec(t)), co = N.filter(Boolean); if (!co.length) return false;
  const so = co.map(m => m[1].split('.').map(Number)), noi = (a, b) => b.length === a.length + 1 ? b.at(-1) === 1 && a.every((x, i) => x === b[i]) : b.length <= a.length && b.at(-1) === a[b.length - 1] + 1 && b.slice(0, -1).every((x, i) => x === a[i]);
  if (!so.every((x, i) => !i || noi(so[i - 1], x))) return false;
  return co.every(m => m[2] || m[1].includes('.')) && (co.length > 1 || !!co[0][2]) || co.length > 1 && co.length === N.length && so[0].every(x => x === 1);
}
// Bỏ số thứ tự ở tiêu đề nào: tiêu đề con có thể bắt đầu bằng số của nội dung (## 1. A, ### 3 dB…, ## 2. B), mục cuối có thể không có số
function boSoTieuDe(ds) {
  if (soThuTu(ds)) return ds.map(() => true);
  const N = ds.map(t => /^(\d+(?:\.\d+)*)(\.?)\s+\S/.exec(t)), goc = N.filter(m => m && m[2] && !m[1].includes('.')).map(m => +m[1]);
  if (goc.length < 2 || !goc.every((x, i) => !i || x === goc[i - 1] + 1)) return ds.map(() => false);
  let cha = 0, con = 0;
  return N.map(m => {
    if (!m) return false; const x = m[1].split('.').map(Number);
    if (x.length === 1) { if (!m[2]) return false; cha = x[0]; con = 0; return true; }
    if (x[0] !== cha || x[1] !== con && x[1] !== con + 1) return false; con = x[1]; return true;
  });
}
const LA_TEX = /\\[A-Za-z{,;:!]|[_^]\{/;
// Công thức viết sẵn kiểu Typst nằm lẫn trong bài LaTeX: có "chữ", x_(k+1), hoặc tên ký hiệu không có dấu \
const LA_TYPST = /"|[_^]\(|(?<![\\A-Za-z])(?:sqrt|root|overline|integral|approx|times|infinity|plus|dot|frac|alpha|beta|gamma|delta|Delta|epsilon|zeta|theta|kappa|lambda|sigma|Sigma|omega|Omega|phi|psi|rho|tau|pi|mu|eta)(?![A-Za-z])/;
const canNgoac = s => { let d = 0; for (const c of s) { if (c === '[') d++; if (c === ']' && --d < 0) return false; } return !d; };
const RIENG = /(?<!\\)\\\[([\s\S]*?)\\\]|\$\$([\s\S]*?)\$\$/g, TRONG = /(?<!\\)\\\(([\s\S]*?)\\\)|(?<![\\$])\$(?!\s)([^$\n]+?)(?<!\s)\$(?!\$)/g; // công thức đứng riêng, công thức trong dòng
// Bài viết bằng LaTeX: đổi mục, danh sách, trích dẫn, công thức có số về cú pháp của tool (hoặc Markdown, để phần sau đổi tiếp)
function texVanBan(s) {
  if (!/\\(?:(?:sub)*section|begin|textbf|textit|emph|cite[pt]?|eqref)\*?\{/.test(s)) return s; const nhom = '\\{((?:[^{}]|\\{(?:[^{}]|\\{[^{}]*\\})*\\})*)\\}', R = (ten, f, sau = '') => { const re = new RegExp('\\\\(?:' + ten + ')\\*?' + nhom + sau, 'g'); for (let i = 0; i < 4 && re.test(s); i++) { re.lastIndex = 0; s = s.replace(re, f); } };
  s = s.replace(/^[\s\S]*?\\begin\{document\}|\\end\{document\}[\s\S]*$/g, '').replace(/(?<!\\)%.*$/gm, '');
  s = s.replace(/\\begin\{(equation|align|gather|multline)(\*?)\}([\s\S]*?)\\end\{\1\2\}/g, (_, t, sao, x) => { const n = /\\label\{([^}]*)\}/.exec(x)?.[1]; x = x.replace(/\\label\{[^}]*\}|\\nonumber/g, '').trim(); return `\n\\[${t === 'align' ? `\\begin{aligned}${x}\\end{aligned}` : x}\\]${n ? ` <${n}>` : ''}\n`; });
  s = s.replace(new RegExp('\\\\((?:sub)*)section\\*?' + nhom + '(?:\\s*\\\\label\\{([^}]*)\\})?', 'g'), (_, sub, t, n) => `\n${'='.repeat(sub.length / 3 + 1)} ${t}${n ? ` <${n}>` : ''}\n`);
  R('textbf', '**$1**'); R('textit|emph', '_$1_'); R('texttt', '`$1`'); R('underline', '#underline[$1]'); R('footnote', '#footnote[$1]');
  s = s.replace(/\\cite[pt]?(?:\[[^\]]*\])?\{([^}]*)\}/g, (_, k) => k.split(',').map(x => '@' + x.trim()).join(' ')).replace(/([\p{L}\d]?)[ ~]?\\(?:eq|auto|c|C)?ref\{([^}]*)\}/gu, (m, c, k) => c + (c || /^[ ~]/.test(m) ? ' ' : '') + '@' + k);
  const tang = []; s = s.split('\n').map(d => { let m; if ((m = /^\s*\\begin\{(itemize|enumerate)\}/.exec(d))) { tang.push(m[1] === 'itemize' ? '-' : '+'); d = d.slice(m[0].length).replace(/^\[[^\]]*\]/, ''); if (!d.trim()) return null; } if ((m = /^\s*\\end\{(?:itemize|enumerate)\}/.exec(d))) { tang.pop(); d = d.slice(m[0].length); return tang.length && !d.trim() ? null : d; } return d.replace(/^\s*\\item\s*/, () => '  '.repeat(Math.max(0, tang.length - 1)) + (tang.at(-1) || '-') + ' '); }).filter(d => d != null).join('\n');
  return s.replace(/\\([%&#_])/g, (_, c) => c === '%' || c === '&' ? c : '\\' + c).replace(/(?<=[\p{L}\d.)])~(?=\S)/gu, ' ').replace(/``(?!`)([^`\n]*?)''/g, '“$1”');
}
const CAT = /\u0001(\d+)\u0001/g;
// AI hay quen tay viết Markdown và LaTeX: đổi về cú pháp của Report Lite. Phần trong ``` … ``` và ` … ` giữ nguyên
export function docTraLoi(s, chuThich = 'Table', la = []) { // la: nhận các lệnh LaTeX không hiểu
  s = texVanBan(lay(s.replace(/\r\n?/g, '\n'))).replace(/^\n+|\s+$/g, '');
  const giu = [], cat = x => `\u0001${giu.push(x) - 1}\u0001`, tra = s => s.replace(CAT, (_, i) => giu[i]);
  const ghi = {}; s = s.replace(/```[\s\S]*?```/g, cat).replace(/^\[\^([^\]\s]+)\]:[ \t]*(.*(?:\n[ \t]+\S.*)*)\n?/gm, (m, k, x) => canNgoac(x) ? (ghi[k] = x.replace(/\s*\n\s*/g, ' ').trim(), '') : m).replace(/[ \t]*\[\^([^\]\s]+)\](?!:)/g, (m, k) => ghi[k] ? `#footnote[${ghi[k]}]` : m); // chú thích [^1]
  s = s.replace(/`[^`\n]+`/g, cat);
  s = s.replace(/(?<=\|)([ \t]*<br\s*\/?>)+|(<br\s*\/?>[ \t]*)+(?=\|)/gi, '').replace(/[ \t]*<br\s*\/?>[ \t]*/gi, ' \\ '); // <br> trong Typst là một nhãn: mất tăm và hai chữ dính nhau
  const mu = s => s.replace(/(×\s?10)\^(?:\{([-−+]?\d+)\}|([-−+]?\d+))/g, '$1#super[$2$3]'); // 1.0×10^5 gõ như chữ thường
  // Đổi xong công thức thì cất đi, để dấu * _ [ | bên trong không bị hiểu là Markdown. Bài đã dùng LaTeX thì $kT$, $GBW$ cũng là LaTeX
  const caBai = s.search(RIENG) >= 0 || [...s.matchAll(TRONG)].some(m => m[1] != null || LA_TEX.test(m[2]));
  const toan = s => { if (!LA_TEX.test(s) && (!caBai || LA_TYPST.test(s))) return s.trim(); const k = latexSangTypst(s); la.push(...k.la.filter(x => !la.includes(x))); return k.typst; };
  s = s.replace(RIENG, (_, a, b) => cat(`$ ${toan(a ?? b).replace(/\s*\n\s*/g, ' ')} $`)).replace(TRONG, (_, a, b) => cat(`$${toan(a ?? b)}$`));
  const coMuc = /^=+ /m.test(s), laMd = !coMuc && /(?<!\\)\*\*\S/.test(s); // bài viết hẳn bằng Markdown thì *một sao* là nghiêng; trong bài Report Lite nó là đậm
  const td = [...s.matchAll(/^(#{1,6}) +(\S.*)/gm)], boSo = boSoTieuDe(td.map(m => m[2])), tru = td.length && !coMuc ? Math.min(...td.map(m => m[1].length)) - 1 : 0; let thu = 0;
  s = s.replace(/^(#{1,6}) +(\S.*?) *#*$/gm, (_, d, t) => '='.repeat(d.length - tru) + ' ' + (boSo[thu++] ? t.replace(/^\d+(?:\.\d+)*\.?\s+/, '') : t))
    .replace(/^> ?.*(?:\n> ?.*)*/gm, x => { const y = x.replace(/^> ?/gm, '').replace(/^\[!\w+\]\s*/, '').trim(); return y && canNgoac(y.replace(CAT, '')) ? `#note[${y}]` : x; });
  if (laMd) s = s.replace(/(?<!\\)\*\*\*(?=\S)([^*\n]+?)(?<=\S)\*\*\*/g, '**_$1_**').replace(/(?<![*\\\p{L}\d])\*(?![*\s])([^*\n]+?)\*(?=\*\*(?!\*))/gu, '_$1_').replace(/(?<![*\\])\*\*\*(?=\S)([^*\n]+?)\*(?!\*)/g, '**_$1_').replace(/(?<![*\\\p{L}\d])\*(?![*\s])([^*\n]+?)(?<![\s\\])\*(?![*\p{L}\d])/gu, '_$1_');
  const dinh = c => /[\p{L}\d]/u.test(c || '') && !/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u.test(c); // Typst không coi * đứng giữa một chữ là dấu đậm
  const dam = (m, a, o, ca) => dinh(ca[o - 1]) && dinh(a[0]) || dinh(ca[o + m.length]) && dinh(a.at(-1)) ? `#strong[${a}]` : `*${a}*`;
  s = s.replace(/(?<!\\)\*\*(?=\S)([^\n]+?)(?<=\S)\*\*/g, dam).replace(/(?<![\w\\])__(?=\S)([^\n]+?)(?<=\S)__(?!\w)/g, '*$1*')
    .replace(/(?<!["!#\w\]])\[([^\]\n]+)\]\((https?:\/\/(?:[^\s()]|\([^\s()]*\))+)\)/g, '#link("$2")[$1]').replace(/^(\s*)\* +(?=\S)/gm, '$1- ').replace(/^(\s*)\d{1,2}[.)] +(?=\S)/gm, '$1+ ').replace(/^ *(?:-{3,}|\*{3,}|_{3,}) *$\n?/gm, '')
    .replace(/(?:^[ *_]*(?:Table|表|B\u1ea3ng)[ \u3000]*(?:[A-Z]?\d+(?:[.-]\d+)*[a-z]?(?![\p{L}\d]))?[ \u3000.:：*_\-]*(.*?) *\n+)?((?:^\|.*\|[ \t]*\n)(?:^\|[ \t:|\-]+\|[ \t]*\n)(?:^\|.*\|[ \t]*(?:\n|$))*)/gmu, (_, ten, b) => {
      for (const c of '*_') if (ten?.endsWith(c) && ten.split(c).length % 2 === 0) ten = ten.slice(0, -1); // **Table 1: Tên**
      const o = x => { const y = x.trim().slice(1, -1).trimEnd().replace(CAT, (_, i) => giu[i].replace(/\\?\|/g, '\\|')), z = y.trimStart(); return z.startsWith('|') ? ' ' + z : z; }; // ô đầu trống: giữ dấu cách ở trước để không giống kiểu | a | b |
      return `#tbl([${ten?.trim() || chuThich}], \`\`\`\n${b.trim().split('\n').filter((x, i) => i !== 1).map(o).join('\n')}\n\`\`\`)\n`;
    });
  return tra(mu(s)).replace(/\n{3,}/g, '\n\n').trim();
}
