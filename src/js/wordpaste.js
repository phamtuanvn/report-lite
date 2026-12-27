// Đoạn chép từ Word, Google Docs, LibreOffice: HTML trên clipboard → cú pháp của bài. Giữ mục, đoạn, đậm, nghiêng, chỉ số trên dưới, danh sách, link, bảng
import { thoatChu, LA_DON_VI } from './scan.js';
import { haiDong, chonDau } from './table.js';

const TU_SOAN_THAO = /schemas-microsoft-com:office:word|class="?Mso|docs-internal-guid|name="?generator"? content="LibreOffice/i, KHOI = /^(P|H[1-6]|LI|UL|OL|DIV|TABLE|BODY|SECTION|BLOCKQUOTE|PRE|DL|DD|DT)$/;
const gon = s => s.replace(/[\s\u00a0]+/g, ' ');

// Các mẩu chữ trong một khối, mỗi mẩu một kiểu: { t, b, i, v: '' | 'sub' | 'super', link }
function mau(nut, dem) {
  const ra = [], di = (n, k) => {
    if (n.nodeType === 3) { ra.push({ ...k, t: gon(n.data) }); return; } if (n.nodeType !== 1) return;
    if (n.tagName === 'BR') { ra.push({ ...k, t: '\n' }); return; } if (n.tagName === 'IMG') { dem.hinh++; return; } if (/^(TABLE|STYLE|SCRIPT)$/.test(n.tagName)) return;
    const st = n.getAttribute('style') || '', x = { ...k }; if (/mso-list:\s*Ignore/i.test(st)) return; // số hay chấm đầu dòng do Word tự đánh
    const w = /font-weight:\s*(\w+)/i.exec(st)?.[1], f = /font-style:\s*(\w+)/i.exec(st)?.[1], va = /vertical-align:\s*(\w+)/i.exec(st)?.[1];
    if (/^(B|STRONG)$/.test(n.tagName)) x.b = true; if (/^(I|EM)$/.test(n.tagName)) x.i = true; if (w) x.b = w === 'bold' || +w >= 600; if (f) x.i = f === 'italic';
    if (n.tagName === 'SUB' || va === 'sub') x.v = 'sub'; if (n.tagName === 'SUP' || va === 'super') x.v = 'super'; if (n.tagName === 'A' && /^(https?|mailto):/i.test(n.getAttribute('href') || '')) x.link = n.getAttribute('href');
    for (const c of n.childNodes) di(c, x);
  };
  for (const c of nut.childNodes) if (!KHOI.test(c.tagName || '')) di(c, { b: false, i: false, v: '', link: '' });
  return ra;
}
const chuCuoi = /[\p{L}\p{N}]$/u, chuDau = /^[\p{L}\p{N}]/u;
function chuNguon(ds, { muc = false, o = false } = {}) { // muc: tiêu đề mục, bỏ đậm nghiêng; o: ô của bảng
  const gop = []; for (const m of ds) { const c = gop.at(-1), x = muc ? { ...m, b: false, i: false } : m; if (c && c.b === x.b && c.i === x.i && c.v === x.v && c.link === x.link) c.t += x.t; else gop.push({ ...x }); }
  let ra = ''; const tron = gop.map(x => x.t).join('');
  if (!tron.trim()) return '';
  gop.forEach((x, n) => {
    const [, a, giua, z] = /^(\s*)([\s\S]*?)(\s*)$/.exec(x.t.replace(/ *\n */g, '\n')), xuong = s => s.replace(/\n/g, o ? '<br>' : ' \\\n'); if (!giua) { ra += xuong(a); return; }
    const thoat = ra ? thoatChu('x' + giua).slice(1) : thoatChu(giua); let t = xuong(o ? thoat.replace(/\|/g, '\\|') : thoat); // - = 1. chỉ có nghĩa ở đầu dòng
    if (x.v) t = `#${x.v}[${t}]`;
    const dinh = !a && chuCuoi.test(ra) || !z && chuDau.test(gop[n + 1]?.t || ''); if (x.i) t = dinh ? `#emph[${t}]` : `_${t}_`; if (x.b) t = dinh ? `#strong[${t}]` : `*${t}*`; if (x.link) t = `#link("${x.link.replace(/"/g, '%22')}")[${t}]`;
    ra += xuong(a) + t + xuong(z);
  });
  return ra.replace(/ {2,}/g, ' ').trim().replace(/^(?:<br>)+|(?:<br>)+$|(?: ?\\\n?)+$/g, m => /\\/.test(m) && /\\\S/.test(m) ? m : '');
}
// Ô gộp thành ô trống, như Excel chép ra
function hangCua(bang, chu) {
  const luoi = []; [...bang.rows].forEach((r, y) => { let x = 0; luoi[y] ??= []; for (const c of r.cells) { while (luoi[y][x] != null) x++; for (let j = 0; j < Math.min(c.rowSpan || 1, bang.rows.length - y); j++) for (let i = 0; i < c.colSpan; i++) (luoi[y + j] ??= [])[x + i] = j || i ? '' : chu(c); x += c.colSpan; } });
  const n = Math.max(0, ...luoi.map(r => r.length)); return luoi.map(r => Array.from({ length: n }, (_, i) => r[i] ?? ''));
}
const chuTron = c => { const p = [...c.querySelectorAll('p, li')]; return (p.length ? p : [c]).map(x => gon(x.textContent).trim()).filter(Boolean).join('<br>'); };
const TEN = /^(?:B\p{L}ng|Table|表)\s*[\d.\-]*\d\s*[:.．：]?\s*/iu; // B\p{L}ng: tên bảng tiếng Việt, viết vậy để bước dịch của build không tưởng là chữ giao diện

// Trả null nếu không phải từ phần mềm soạn thảo; { bang } nếu chỉ có một bảng (chữ cách nhau bằng Tab); còn lại { text, boHinh }
export function tuWord(html, { tenBang, khoa }) {
  if (!html || !TU_SOAN_THAO.test(html) || /office:excel|content="?Excel/i.test(html)) return null;
  const goc = new DOMParser().parseFromString(html, 'text/html').body, dem = { hinh: 0 }, ra = []; let soBang = 0; // ra: [{ loai, chu }]
  const bangs = [...goc.querySelectorAll('table')].filter(b => !b.parentElement.closest('table')), ngoai = goc.cloneNode(true); ngoai.querySelectorAll('table, style').forEach(x => x.remove());
  if (bangs.length === 1 && !ngoai.textContent.trim()) return { bang: hangCua(bangs[0], chuTron).map(r => r.join('\t')).join('\n') };
  const them = (loai, chu) => { if (chu) ra.push({ loai, chu }); };
  const oBang = c => { const p = [...c.querySelectorAll('p, li')].filter(x => x.closest('td, th') === c); return (p.length ? p : [c]).map(x => chuNguon(mau(x, dem), { o: true })).filter(Boolean).join('<br>'); };
  const di = (n, cap = 0) => {
    for (const c of n.children) {
      const t = c.tagName, st = c.getAttribute('style') || '', lop = c.className || '';
      if (t === 'TABLE') {
        const h = hangCua(c, oBang), truoc = ra.at(-1), dau = haiDong(h) ? 2 : 1; let ten = tenBang; if (truoc && (truoc.ten || TEN.test(truoc.chu))) { ten = truoc.chu.replace(TEN, '') || tenBang; ra.pop(); }
        them('bang', `#tbl([${ten}], ${dau === 1 ? '' : chonDau(dau) + ', '}\`\`\`\n${h.map(r => r.join(' | ')).join('\n')}\n\`\`\`) <${khoa(++soBang)}>`);
      } else if (/^H[1-6]$/.test(t)) { let s = chuNguon(mau(c, dem), { muc: true }).replace(/ \\\n/g, ' ').replace(/^(?:Ch\p{L}{2}ng|Chapter)\s+\d+\s*\\?[.:]?\s+|^\d+\\?\.\s+/iu, ''); const m = /^\d+(?:\.\d+)+\\?\.?\s+/.exec(s); if (m && !LA_DON_VI.test(s.slice(m[0].length))) s = s.slice(m[0].length); them('muc', s && '='.repeat(Math.min(3, +t[1])) + ' ' + s); }
      else if (t === 'UL' || t === 'OL') di(c, cap + 1);
      else if (t === 'LI') { const s = [mau(c, dem), ...[...c.children].filter(x => x.tagName === 'P').map(x => mau(x, dem))].map(x => chuNguon(x)).filter(Boolean).join(' \\\n'), k = Math.max(0, cap - 1); them('ds', s && '  '.repeat(k) + (c.parentElement.tagName === 'OL' ? '+ ' : '- ') + s.replace(/\n/g, '\n' + '  '.repeat(k + 1))); for (const x of c.children) if (/^(UL|OL)$/.test(x.tagName)) di(x, cap + 1); }
      else if (t === 'P') {
        const s = chuNguon(mau(c, dem)), l = /mso-list:\s*l\d+\s+level(\d)/i.exec(st);
        if (l) { const so = [...c.querySelectorAll('span')].find(x => /mso-list:\s*Ignore/i.test(x.getAttribute('style') || ''))?.textContent.trim() || '', k = +l[1] - 1; them('ds', s && '  '.repeat(k) + (/^\(?\w+[.)]/.test(so) ? '+ ' : '- ') + s.replace(/\n/g, '\n' + '  '.repeat(k + 1))); }
        else if (s) ra.push({ loai: 'doan', chu: s, ten: /MsoCaption/.test(lop) && TEN.test(s) });
        for (const x of c.children) if (x.tagName === 'TABLE') di({ children: [x] }, cap);
      } else if ([...c.children].some(x => KHOI.test(x.tagName) || x.querySelector?.('p, table, li, h1, h2, h3'))) di(c, cap);
      else them('doan', chuNguon(mau(c, dem)));
    }
  };
  if ([...goc.querySelectorAll('p, li, table, h1, h2, h3, h4, h5, h6, div')].length) di(goc); else them('doan', chuNguon(mau(goc, dem)));
  if (!ra.length) return null;
  return { text: ra.map((x, i) => (i ? x.loai === 'ds' && ra[i - 1].loai === 'ds' ? '\n' : '\n\n' : '') + x.chu).join(''), boHinh: dem.hinh };
}
