// Mô hình tài liệu và phần sinh main.typ
import { chuanBi, congThucRieng, demChu, nhan, quet, trichDan, boDau } from './scan.js'; import { docTen, ghiTen, tenFileCua } from './fileformat.js'; import { docReview } from './review.js';
export const MAC = globalThis.document?.documentElement.lang || 'vi'; // report mới theo ngôn ngữ giao diện
export const homNay = (lang = MAC) => { const d = new Date(); return lang === 'ja' ? `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日` : lang === 'vi' ? `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}` : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const META = () => ({ title: '', subtitle: '', author: '', dept: '', date: homNay(), id: '', mat: '', lang: MAC, kieu: 'mot', fThan: 'times', fMuc: 'arial', co: 'thuong', mucLuc: true, bia: false, khung: false, duyet: '', kiem: '', lichSu: [], noiBo: 'sharepoint.com', dauTrang: null, chanTrang: null, dauCheo: '', dauMau: 'do', dauDam: 'vua', chimChu: '', chimHinh: '', banQuyen: '', truong: '', mssv: '', gvhd: '', logo: '', le: null, coChu: null, gian: null, dsHinh: false, trich: '' });
// Luận văn, khi người viết chưa tự đặt: lề trái, phải, trên, dưới (mm), cỡ chữ (pt), giãn dòng. Mỗi trường một khác, đây chỉ là trị hay gặp
export const LUAN_MAC = { vi: { le: [35, 20, 35, 30], coChu: 13, gian: 1.5 }, en: { le: [38, 25, 25, 25], coChu: 12, gian: 1.5 }, ja: { le: [25, 25, 25, 25], coChu: 11, gian: 1.5 } };
export const FONT = { times: 'Times', arial: 'Arial', hep: 'Arial Narrow', plexs: 'IBM Plex Serif', plex: 'IBM Plex Sans', bvn: 'Be Vietnam Pro' }; // tên trong code → tên hiện ra; tên trong file report ở fileformat.js; font thật ở ho trong template.typ
// Font người dùng tự thêm (fonts.js): giá trị là 'custom:<họ font>', trong code và trong file report như nhau. RIENG: họ font → { ten, ids, chan, ja, vi, dam, nghieng }, chỉ có những font đang có trong trình duyệt này
export const RIENG = new Map(), LA_RIENG = /^custom:(\S.{0,199})$/;
export const hoFont = x => LA_RIENG.exec(x)?.[1], tenFont = x => FONT[x] ?? hoFont(x) ?? x;
const CO_SAN = ['Tinos', 'Arimo', 'Cousine', 'BIZ UDMincho', 'BIZ UDGothic', 'Be Vietnam Pro', 'IBM Plex Sans', 'IBM Plex Serif', 'DejaVu Sans Mono', 'TeX Gyre Heros', 'TeX Gyre Heros Cn', 'TeX Gyre Termes Math'].map(x => x.toLowerCase());
const VIET = String.fromCodePoint(0x103, 0x111, 0x1a1, 0x1b0, 0x1ea3, 0x1eb7, 0x1ed7, 0x1ef1, 0x1ef9, 0x110, 0x1ec4); // chữ có dấu, viết bằng mã vì bước dịch tìm chữ Việt trong code
const fontDung = (x, thay) => hoFont(x) && !RIENG.has(hoFont(x)) ? thay : x;
export const fontThieu = m => m.kieu === 'isscc' ? [] : [...new Set([m.fThan, m.kieu === 'hai' && m.lang !== 'ja' ? '' : m.fMuc].map(hoFont).filter(x => x && !RIENG.has(x)))];
export const phuChu = (cov, chu) => [...chu].every(c => { let p = 0; const n = c.codePointAt(0); for (let i = 0; i < cov.length; i++) { p += cov[i]; if (n < p) return i % 2 === 1; } return false; }); // coverage của Typst: số mã bỏ qua, số mã có, xen nhau
export function soatFont(info) { // lý do không nhận file font, hoặc ''
  if (!info.length) return 'không đọc được. Font cần là file TTF, OTF hoặc TTC'; if (info.some(i => /VARIABLE/.test(i.flags))) return 'là font biến thiên (variable), Typst chưa dùng được. Tải bản static của font này rồi thêm lại';
  const san = info.find(i => CO_SAN.includes(i.family.toLowerCase())); if (san) return `font ${san.family} đã có sẵn`; if (!info.some(i => phuChu(i.coverage, 'AZaz09'))) return 'không có chữ cái Latin'; return '';
}
export function gomFont(ds) { // ds: [{ id, info }] → Map như RIENG
  const ra = new Map(); for (const { id, info } of ds) for (const i of info) {
    const f = ra.get(i.family) || { ten: i.family, ids: [], chan: false, ja: false, vi: false, dam: false, nghieng: false }; ra.set(i.family, f); if (!f.ids.includes(id)) f.ids.push(id);
    f.chan ||= /\bSERIF/.test(i.flags); f.ja ||= phuChu(i.coverage, 'あア日本語'); f.vi ||= phuChu(i.coverage, VIET); f.dam ||= i.variant.weight >= 600; f.nghieng ||= i.variant.style !== 'normal';
  } return ra;
}
export const BAN = 2; // số bản của định dạng file, chỉ khai ở đây
export const moi = () => ({ format: 'report-lite', version: BAN, meta: META(), text: '', refs: [], images: {} });

export function docFile(s) {
  let d; try { d = JSON.parse(s); } catch { throw new Error('File không phải report của Report Lite'); }
  if (d?.format !== 'report-lite') throw new Error('File không phải report của Report Lite');
  if (d.version > BAN) throw new Error('File này do bản Report Lite mới hơn lưu');
  d = docTen(d);
  const cu = { mincho: ['times', 'arial'], gakkai: ['times', 'times'], gothic: ['arial', 'arial'] }[d.meta?.font]; // file viết trước khi tách 2 ô font
  if (cu && !d.meta.fThan) [d.meta.fThan, d.meta.fMuc] = cu; if (d.meta) delete d.meta.font;
  const goc = META(), meta = { ...goc, ...d.meta }, laDT = x => !!x && typeof x === 'object' && !Array.isArray(x), hong = p => { throw new Error('File report bị hỏng ở phần ' + p); };
  for (const k in goc) if (meta[k] == null) meta[k] = goc[k]; if (!['mot', 'hai', 'isscc', 'luan'].includes(meta.kieu)) meta.kieu = 'mot';
  for (const k of ['fThan', 'fMuc']) if (!Object.hasOwn(FONT, meta[k]) && !(typeof meta[k] === 'string' && LA_RIENG.test(meta[k]))) meta[k] = goc[k]; if (meta.co !== 'to') meta.co = goc.co;
  const so = (x, a, b) => typeof x === 'number' && x >= a && x <= b; if (!Array.isArray(meta.le) || meta.le.length !== 4 || !meta.le.every(x => so(x, 0, 80))) meta.le = null; if (!so(meta.coChu, 6, 24)) meta.coChu = null; if (!so(meta.gian, .8, 3)) meta.gian = null;
  if (!['ieee', 'apa', 'mu'].includes(meta.trich)) meta.trich = '';
  const refs = d.refs ?? [], images = d.images ?? {}; if (typeof d.text !== 'string') hong('text'); if (d.meta != null && !laDT(d.meta)) hong('meta');
  if (!Array.isArray(meta.lichSu) || !meta.lichSu.every(Array.isArray)) hong('history'); for (const k of ['dauTrang', 'chanTrang']) if (meta[k] != null && !(Array.isArray(meta[k]) && meta[k].length === 3)) hong(tenFileCua(k));
  if (!Array.isArray(refs) || !refs.every(r => laDT(r) && typeof r.key === 'string' && (r.type === 'bib' ? laDT(r.f) && typeof r.f.title === 'string' : ['web', 'noibo'].includes(r.type)))) hong('refs');
  if (!laDT(images) || !Object.values(images).every(laDT)) hong('images');
  const ra = { ...moi(), ...d, version: BAN, meta, refs, images }; if (d.review != null && !(ra.review = docReview(d.review, x => docFile(JSON.stringify({ format: 'report-lite', version: BAN, text: x.text, meta: x.meta, refs: x.refs, images: x.images }))))) hong('review');
  return ra;
}
export const ghiFile = d => JSON.stringify({ ...ghiTen(d), version: BAN }, null, 1);
const sachTen = s => s.replace(/[\\/:*?"<>|\s]+/g, '_');
// Số tài liệu, tiêu đề, rồi số bản cuối trong lịch sử sửa đổi (1.0 → r1.0), để bản sau không trùng tên bản trước
export const tenFile = d => { const b = sachTen((d.meta.lichSu.at(-1)?.[0] || '').trim()).slice(0, 20); return sachTen([d.meta.id, d.meta.title].filter(Boolean).join('_') || 'report').slice(0, 80) + (b ? '_' + (/^\d/.test(b) ? 'r' : '') + b : ''); };
export { tenFileCua };

const q = s => '"' + String(s ?? '').replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\r?\n/g, ' ') + '"';
const mang = a => '(' + a.map(x => x + ',').join('') + ')';

// ---- BibTeX ----
const LOAI = new Set(['article', 'book', 'booklet', 'inbook', 'incollection', 'inproceedings', 'conference', 'manual', 'mastersthesis', 'misc', 'phdthesis', 'proceedings', 'techreport', 'unpublished']);
export function docBib(s) {
  const ra = [], bien = {}, re = /@(\w+)\s*([{(])/g;
  for (let m; (m = re.exec(s));) {
    const loai = m[1].toLowerCase(), dau = re.lastIndex; let i = dau, sau = 0, nhay = false;
    for (; i < s.length; i++) { const c = s[i]; if (c === '{') sau++; else if (c === '}') { if (!sau && m[2] === '{') break; sau--; } else if (c === '"' && !sau) nhay = !nhay; else if (c === ')' && m[2] === '(' && !sau && !nhay) break; }
    if (['comment', 'preamble'].includes(loai)) { re.lastIndex = i + 1; continue; }
    if (i >= s.length) throw new Error('BibTeX thiếu dấu } ở mục @' + m[1]);
    const than = s.slice(dau, i); re.lastIndex = i + 1;
    const phay = loai === 'string' ? -1 : than.indexOf(','), key = loai === 'string' ? '' : (phay < 0 ? than : than.slice(0, phay)).trim().replace(/[^\p{L}\d_\-.:]/gu, '-');
    const f = {}; let p = loai !== 'string' && phay < 0 ? than.length : phay + 1;
    const dungLai = () => { throw new Error(`Mục ${key || '@' + m[1]}: không đọc được từ chỗ “${than.slice(p).trim().slice(0, 40)}”`); };
    const manh = () => { // một mảnh giá trị: {…}, "…", số, hoặc tên khai bằng @string
      while (/\s/.test(than[p])) p++; const a = p;
      if (than[p] === '{') { let d = 0; do { if (than[p] === '{') d++; if (than[p] === '}') d--; p++; } while (d && p < than.length); return than.slice(a + 1, p - 1); }
      if (than[p] === '"') { let d = 0; p++; while (p < than.length && (d || than[p] !== '"')) { if (than[p] === '{') d++; if (than[p] === '}') d--; p++; } if (p >= than.length) { p = a; dungLai(); } return than.slice(a + 1, p++); }
      while (p < than.length && !/[,\s#{}"]/.test(than[p])) p++; if (p === a) dungLai(); const x = than.slice(a, p); return bien[x.toLowerCase()] ?? x;
    };
    while (/[^\s,]/.test(than.slice(p))) {
      const k = /[\s,]*([\w-]+)\s*=/y; k.lastIndex = p; const mk = k.exec(than); if (!mk) dungLai(); p = k.lastIndex;
      let v = manh(); for (let n; (n = /\s*#/y, n.lastIndex = p, n.test(than));) { p = n.lastIndex; v += manh(); }
      if (!/^\s*(,|$)/.test(than.slice(p))) dungLai(); f[mk[1].toLowerCase()] = v.replace(/\s+/g, ' ').trim();
    }
    if (loai === 'string') { Object.assign(bien, f); continue; }
    if (!key) throw new Error('Có mục BibTeX không có khoá'); if (!f.title) throw new Error(`Mục ${key} thiếu title`);
    ra.push({ key, type: 'bib', loai, f });
  }
  return ra;
}
// Một mục đã nhập → BibTeX để sửa tay: giữ mọi trường, docBib đọc lại ra đúng như cũ
export const vietBib = r => `@${r.loai || 'misc'}{${r.key},\n${Object.entries(r.f).map(([k, v]) => `  ${k} = {${v}},\n`).join('')}}`;
// $\Delta\Sigma$, $\mu$W… trong tên paper: đổi sang ký tự. Công thức phức tạp hơn thì để nguyên
const KY_BIB = { mu: 'µ', Omega: 'Ω', omega: 'ω', Delta: 'Δ', delta: 'δ', Sigma: 'Σ', sigma: 'σ', alpha: 'α', beta: 'β', gamma: 'γ', lambda: 'λ', pi: 'π', phi: 'φ', eta: 'η', times: '×', pm: '±', circ: '°', sim: '~', cdot: '·', leq: '≤', le: '≤', geq: '≥', ge: '≥', lt: '<', gt: '>', approx: '≈', rightarrow: '→', to: '→' };
const kyBib = s => s.replace(/\\(['`^"~=.uvHcdbrk])\s*(?:\{\s*\\([ij])\s*\}|\\([ij])(?![A-Za-z]))/g, (_, d, a, b) => `\\${d}{${a || b}}`).replace(/\\url\s*\{([^{}]*)\}|\\href\s*\{[^{}]*\}\s*\{([^{}]*)\}/g, (_, u, t) => t ?? u.replace(/\\([_%&#~])/g, '$1')).replace(/\\text(less|greater)(?:\{\}|\s+|(?![A-Za-z]))/g, (_, x) => x === 'less' ? '<' : '>').replace(/\$([^$]*)\$/g, (m, x) => { const y = x.replace(/\^\{?\\circ\}?/g, '°').replace(/\\(?:math(?:rm|bf|it)|text)\s*/g, '').replace(/\\([A-Za-z]+)\s*/g, (m, n) => KY_BIB[n] ?? m); return /[\\^_]/.test(y) ? m : y; });
const tron = s => kyBib(s || '').replace(/[{}]/g, '').replace(/\\([&%_#$])/g, '$1');
export const tenRef = r => r.type === 'bib' ? tron(r.f.title) : r.title;
// Bộ dựng danh mục đọc từng trường như mã Typst: các ký tự này gửi đi bằng mã riêng U+E011…, tới bib-tex.typ mới đổi lại thành ký tự thường
const kinBib = s => s.replace(/\\?</g, '\uE011').replace(/\\?#/g, '\uE012').replace(/\\\$/g, '\uE013').replace(/(?<!:)\/(?=\/)/g, '\uE014');
const kDOI = x => '\uE015' + [...new TextEncoder().encode(x)].map(b => b.toString(16).padStart(2, '0')).join('') + '\uE016';
// DOI in ở cuối mục, thành link. Nằm trong note vì kiểu nào cũng in note; U+E015…E016 bao quanh DOI, xem mo-ky trong bib-tex.typ
const layDOI = f => { const x = /10\.\d{4,9}\/[^\s"{}]+/.exec((f.doi || '').replace(/\\([_%&#])/g, '$1').replace(/\\/g, ''))?.[0].replace(/[.,;]+$/, ''); return x && !Object.entries(f).some(([k, v]) => k !== 'doi' && k !== 'url' && v.toLowerCase().includes(x.toLowerCase())) ? x : ''; };
// Loại mục của biblatex: đổi sang loại mà bộ dựng danh mục biết, giữ trường riêng của loại đó
const chuanLoai = r => { const l = r.loai, f = { ...r.f }, them = x => { if (x && !f.howpublished) f.howpublished = x; };
  if (l === 'thesis') return { ...r, loai: /master|bachelor|^m\.?s/i.test(f.type || '') ? 'mastersthesis' : 'phdthesis', f: { ...f, school: f.school || f.institution, type: /^(?:master|phd|bachelor)s?thesis$/i.test(f.type || '') ? '' : f.type || '' } };
  if (l === 'report') return { ...r, loai: 'techreport', f }; if (l === 'patent') { them([f.type || 'Patent', f.number].filter(Boolean).join(' ')); return { ...r, loai: 'misc', f: { ...f, url: '', number: '' } }; }
  if (/^(?:dataset|software)$/.test(l) && !f.url) { them(f.publisher || f.organization); return { ...r, loai: 'misc', f }; } return r; };
const ghiBib = (r, inDOI) => { const f = { ...r.f }, doi = inDOI && layDOI(f); if (f.journaltitle && !f.journal) f.journal = f.journaltitle; if (f.date && !f.year) f.year = f.date.slice(0, 4);
  const giu = ['author', 'title', 'journal', 'volume', 'number', 'pages', 'year', 'month', 'publisher', 'address', 'edition', 'series', 'editor', 'booktitle', 'chapter', 'school', 'institution', 'organization', 'howpublished', 'note', 'type', 'yomi'];
  return `@${LOAI.has(r.loai) ? r.loai : 'misc'}{${r.key},\n` + giu.filter(k => f[k]).map(k => `  ${k} = {${kinBib(kyBib(f[k])).replace(/@/g, ' at ')}${k === 'note' && doi ? ', ' + kDOI(doi) : ''}}`).concat(doi && !f.note ? `  note = {${kDOI(doi)}}` : []).join(',\n') + '\n}\n'; };

// Kiểu APA do Typst tự dựng (CSL có sẵn), nên mọi mục, cả trang web và tài liệu nội bộ, đi vào một file .bib. Trường nào Typst không đọc được thì báo lỗi cả bài, nên năm và tháng phải lọc trước
const HO_VIET = /^(?:nguyen|tran|le|pham|hoang|huynh|phan|vu|vo|dang|bui|do|ho|ngo|duong|ly|dinh|truong|trinh|dao|doan|mai|lam|luong|cao|ta|chu|thai|quach|to)$/i, HAN = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
export const tenAPA = s => s.split(/\s+and\s+/i).map(x => { x = x.trim(); const [ho, ...ten] = x.split(/\s+/); if (!x || /[{}]/.test(x)) return x; return HAN.test(x) ? `{${x.replace(/,?\s+/g, ' ')}}` : !x.includes(',') && ten.length && boDau(x) !== x && HO_VIET.test(boDau(ho)) ? `${ho}, ${ten.join(' ')}` : x; }).filter(Boolean).join(' and '); // Nguyễn Văn An: họ đứng trước
const ngayISO = x => { const m = /(\d{4})[-/.年]\s*(\d{1,2})[-/.月]\s*(\d{1,2})/.exec(x || '')?.slice(1) || /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(x || '')?.slice(1).reverse(); return m && +m[1] >= 1 && +m[1] <= 12 && +m[2] >= 1 && +m[2] <= 31 ? m.map((v, i) => i ? v.padStart(2, '0') : v).join('-') : ''; };
function bibAPA(r, kin) { // kin: bản gửi ngoài không ghi địa chỉ nội bộ
  const web = r.type !== 'bib', f = web ? { title: r.title, author: r.author && `{${r.author.replace(/[{}]/g, '')}}`, date: r.date, number: r.no, url: r.url, urldate: r.type === 'web' ? ngayISO(r.date) : '' } : { ...r.f, author: tenAPA(tron2(r.f.author)), editor: tenAPA(tron2(r.f.editor)) };
  const nam = r.type === 'web' ? '' : /\d{4}/.exec(f.date || f.year || '')?.[0], doi = layDOI({ doi: f.doi || '' }), sach = x => (web ? x.replace(/[\\{}]/g, '') : kyBib(x)).replace(/(?<!\\)([%#&_$])/g, '\\$1');
  const giu = { ...f, journal: f.journal || f.journaltitle, year: nam, doi, urldate: web ? f.urldate : ngayISO(f.urldate), url: doi || !f.url || kin(f.url) ? '' : f.url.replace(/\\([_%&#~])/g, '$1') };
  const ra = ['author', 'title', 'journal', 'volume', 'number', 'pages', 'year', 'publisher', 'address', 'edition', 'series', 'editor', 'booktitle', 'chapter', 'school', 'institution', 'organization', 'howpublished', 'note'].filter(k => giu[k]).map(k => `  ${k} = {${/^(?:author|editor)$/.test(k) ? giu[k].replace(/(?<!\\)([%#&_$])/g, '\\$1') : sach(giu[k])}}`);
  return `@${r.type === 'web' ? 'online' : web ? 'techreport' : LOAI.has(r.loai) ? r.loai : f.url ? 'online' : 'misc'}{${r.key},\n${ra.concat(['doi', 'url', 'urldate'].filter(k => giu[k]).map(k => `  ${k} = {${giu[k].replace(/[{}]/g, '')}}`)).join(',\n')}\n}\n`;
}
const tron2 = s => kyBib(s || '');

// Sinh các file Typst. Trả { main, dau (số ký tự trước phần thân), ve, tep }
const ISSCC_CHU = 11000; // số ký tự tối đa của bài ISSCC; các giới hạn khác nằm trong trang-kiem ở isscc.typ
const QUANG_CAO = /\b(new|advanced|novel|high-performance|high-speed)\b/gi; // từ ISSCC không nhận trong tiêu đề và tóm tắt
export function sinh(d, { ngoai = false, phan = 'tat', soat = false } = {}) { // phan: chỉ cho bản thảo ISSCC, xem isscc.typ. soat: trang xem trước tìm công thức dài hơn cột, xem soat-rong ở template.typ
  const m = d.meta; const khoa = [...nhan(d.text).map(x => x.khoa), ...d.refs.map(r => r.key)];
  const luan = m.kieu === 'luan', trich = m.kieu === 'isscc' ? '' : m.trich, coDanhSach = quet(d.text).some(x => x.kieu === 'chu' && /(?<!\\)#references\b/.test(d.text.slice(x.tu, x.den))); // người viết tự đặt chỗ in danh sách tham khảo
  const { text, ve } = chuanBi(d.text, khoa, { luan, coDanhSach }); const dung = new Set(); const td = trichDan(text); for (const k of td) { const x = d.refs.find(r => r.key === k || r.key === k.replace(/[.:]+$/, '')); if (x) dung.add(x.key); }
  const fThan = fontDung(m.fThan, 'times'), fMuc = fontDung(m.fMuc, 'arial'), rieng = [...new Set([fThan, fMuc])].filter(hoFont);
  const mien = (m.noiBo || '').split(/[\s,;]+/).filter(Boolean);
  const chimHinh = d.images[m.chimHinh] ? m.chimHinh : '', coDau = phan === 'tat' && (m.dauCheo || m.chimChu || chimHinh); // 2 PDF nộp ISSCC không bao giờ có dấu
  const dauC = coDau ? `, dau: (cheo: ${q(m.dauCheo)}, mau: ${q(m.dauMau)}, dam: ${q(m.dauDam)}, chim: ${q(m.chimChu)}, hinh: ${q(chimHinh)})` : '';
  const luanC = luan ? `, truong: ${q(m.truong)}, mssv: ${q(m.mssv)}, gvhd: ${q(m.gvhd)}, logo: ${q(d.images[m.logo] ? m.logo : '')}, ds-hinh: ${!!m.dsHinh}, le: ${mang(m.le || LUAN_MAC[m.lang].le)}, co-chu: ${m.coChu || LUAN_MAC[m.lang].coChu}, gian: ${m.gian || LUAN_MAC[m.lang].gian}` : '';
  let dau = `#import "/template.typ": *\n#show: bao-cao.with(title: ${q(m.title)}, subtitle: ${q(m.subtitle)}, author: ${q(m.author)}, dept: ${q(m.dept)}, date: ${q(m.date)}, id: ${q(m.id)}, mat: ${q(m.mat)}, lang: ${q(m.lang)}, font-than: ${q(fThan)}, font-muc: ${q(fMuc)}${rieng.length ? `, rieng: (${rieng.map(x => { const f = RIENG.get(hoFont(x)); return `${q(x)}: (ten: ${q(f.ten)}, chan: ${f.chan}, ja: ${f.ja}, vi: ${f.vi}), `; }).join('')})` : ''}, co: ${q(m.co)}, kieu: ${q(m.kieu)}, muc-luc: ${!!m.mucLuc}, bia: ${!!m.bia}, khung: ${!!m.khung}, duyet: ${q(m.duyet)}, kiem: ${q(m.kiem)}, lich-su: ${mang(m.lichSu.filter(h => h.some(x => x)).map(h => mang(h.map(q))))}, ngoai: ${ngoai}, nop: ${phan !== 'tat'}, ${soat ? 'soat: true, ' : ''}noibo: ${mang(mien.map(q))}${m.dauTrang ? `, dau-trang: ${mang(m.dauTrang.map(q))}` : ''}${m.chanTrang ? `, chan-trang: ${mang(m.chanTrang.map(q))}` : ''}${dauC}${luanC}${trich ? `, trich: ${q(trich)}` : ''}${trich === 'apa' ? `, khoa-apa: ${mang([...dung].map(q))}` : ''}, ban-quyen: ${q((m.banQuyen || '').replace(/\(c\)/gi, '©'))}, nam: ${q(/\d{4}/.exec(m.date)?.[0] || new Date().getFullYear())})\n`;
  const refs = d.refs.filter(r => dung.has(r.key)), noiBo = u => /^\s*(?:file:|\\\\)/i.test(u) || mien.some(x => u.toLowerCase().includes(x.toLowerCase())); const bib = []; const muc = []; // noiBo: như la-noi-bo ở links.typ
  for (const r0 of refs) { const r = r0.type === 'bib' ? chuanLoai(r0) : r0;
    if (trich === 'apa') { bib.push(bibAPA(r, u => ngoai && noiBo(u))); continue; }
    if (r.type === 'bib' && !LOAI.has(r.loai) && r.f.url || r.type === 'bib' && r.loai === 'misc' && r.f.url) muc.push(`tk-web(<${r.key}>, ${q(tron(r.f.title))}, author: ${q(tron(r.f.author || r.f.organization || '').replace(/ and /g, ', '))}, url: ${q(r.f.url.replace(/\\_/g, '_'))}, date: ${q(r.f.urldate || r.f.year)})`);
    else if (r.type === 'bib') bib.push(ghiBib(r, m.kieu !== 'isscc'));
    else muc.push(`tk-${r.type}(<${r.key}>, ${q(r.title)}, author: ${q(r.author)}, ${r.type === 'noibo' ? `no: ${q(r.no)}, ` : ''}url: ${q(r.url)}, date: ${q(r.date)})`);
  }
  if (bib.length && trich !== 'apa') muc.unshift(`..${m.kieu === 'isscc' || trich === 'ieee' || m.kieu === 'hai' && m.lang !== 'ja' ? 'ieee-' : ''}bib-file(read("/refs.bib"))`);
  const tep = { '/refs.bib': bib.join('\n'), '/figures.typ': `#let co-hinh = ${soat ? mang(Object.keys(d.images).map(q)) : 'none'}\n` };
  let cuoi = refs.length && trich === 'apa' ? '\n\n#danh-sach-apa(read("/refs.bib", encoding: none))\n' : refs.length ? `\n\n#danh-sach(\n  ${muc.join(',\n  ')},\n)\n` : '\n';
  if (m.kieu !== 'isscc' && (coDanhSach || luan && quet(text).some(x => x.kieu === 'chu' && text.slice(x.tu, x.den).includes('#references ')))) { dau += `#let references = [${cuoi.trim()}]\n`; cuoi = '\n'; }
  if (m.kieu === 'isscc') {
    const { chu, tomTat } = demChu(d.text, k => d.refs.some(r => r.key === k)), qc = [...new Set((m.title + ' ' + tomTat).match(QUANG_CAO)?.map(x => x.toLowerCase()) || [])];
    const la = [...new Set((m.title + d.text.replace(/\/\/.*$/gm, '')).match(/[^\x00-\x7f\p{Script=Greek}\p{P}\p{S}\u00a0-\u00bf]/gu) || [])].slice(0, 12).join('');
    const c = than => `#isscc-cuoi(title: ${q(m.title)}, phan: ${q(phan)}, chu: ${chu.length}, chu-max: (${ISSCC_CHU}, ${q(ISSCC_CHU.toLocaleString('en'))}), tt: ${tomTat.length}, la: ${q(la)}, qc: ${mang(qc.map(q))}, ${than}${muc.join(', ')})\n`;
    return { main: phan === 'hinh' ? '#import "/template.typ": *\n#show: isscc.with(nop: true, title: ' + q(m.title) + ')\n' + c(`than: [\n${text}\n], `) : dau + text + '\n\n' + c(''), dau: dau.length, than: text.length, ve, tep, khoa, dung, soChu: chu.length, soChuMax: ISSCC_CHU };
  }
  return { main: dau + text + cuoi, dau: dau.length, than: text.length, ve, tep, khoa, dung };
}

// Địa chỉ mà soat-rong đặt vào trang xem trước, rl-tran:<tổng số công thức>:<thứ tự>,… → cảnh báo ở đúng dòng
export function congThucTran(dich, text, luan = false) { // luan: số in ra theo chương, nên câu báo không ghi số
  const m = /^rl-tran:(\d+):([\d,]+)$/.exec(dich || ''); if (!m) return [];
  const ds = congThucRieng(text), khop = ds.length === +m[1]; // số lượng lệch (công thức do lệnh khác sinh ra) thì chỉ nói số in trong trang
  const khongSo = d => /#nonum\[\s*$/.test(text.slice(0, d.tu)), so = i => khop ? ds.slice(0, i).filter(d => !khongSo(d)).length : i;
  return m[2].split(',').map(i => ({ tu: khop ? ds[i - 1].tu : null, den: khop ? ds[i - 1].den : null, loi: luan || khop && khongSo(ds[i - 1]) ? 'Công thức này dài hơn bề ngang cột nên tràn ra ngoài. Thêm dấu \\ ở chỗ muốn xuống dòng' : `Công thức (${so(i)}) dài hơn bề ngang cột nên tràn ra ngoài. Thêm dấu \\ ở chỗ muốn xuống dòng`, goc: `equation (${so(i)}) is wider than the column: break it into lines with \\`, muc: 'warning', sua: null, noi: '' }));
}
// Dấu $ mở mà quên đóng: Typst ghép nó với dấu $ của công thức sau, nên báo lỗi ở rất xa. Công thức không bao giờ có dòng trống ở giữa, nên cái đầu tiên như thế là chỗ sai
export function dollarLac(text) {
  const d = quet(text).find(d => { if (d.kieu !== 'toan') return false; const t = text.slice(d.tu, d.den); return /\n[ \t]*\n/.test(t) || t.length < 2 || !t.endsWith('$'); }); return d ? { tu: d.tu, den: d.tu + 1, loi: 'Dấu $ này chưa có dấu $ đóng. Muốn in ra dấu $ thì gõ \\$', goc: 'unclosed $: close the equation, or write \\$ for a dollar sign', muc: 'error', sua: { ten: 'Đổi thành \\$', thay: '\\$' }, noi: '' } : null;
}
// Địa chỉ rl-bang:<thứ tự bảng> do tbl trong template.typ đặt, khi đã thu nhỏ hết mức mà cột vẫn hẹp hơn chữ
export function bangTran(dich, text, luan = false) {
  const so = dich.map(x => /^rl-bang:(\d+)$/.exec(x || '')?.[1]).filter(Boolean), ds = quet(text).filter(d => d.kieu === 'chu').flatMap(d => [...text.slice(d.tu, d.den).matchAll(/#(?:tbl|hyo)\(/g)].map(m => d.tu + m.index));
  return [...new Set(so)].map(i => { const tu = ds[i - 1] ?? null; return { tu, den: tu == null ? null : tu + 4, loi: luan ? 'Bảng này có quá nhiều cột nên chữ chờm sang nhau. Đặt con trỏ vào bảng, bấm nút Bảng rồi chọn trang ngang, hoặc bớt cột' : `Bảng ${i} có quá nhiều cột nên chữ chờm sang nhau. Đặt con trỏ vào bảng, bấm nút Bảng rồi chọn trang ngang, hoặc bớt cột`, goc: `table ${i} is too wide for the page: put it in #landscape[...] or remove columns`, muc: 'warning', sua: null, noi: '' }; });
}
// Lỗi của Typst → vị trí trong bài + lời giải thích tiếng Việt
export function dichLoi(x, g) {
  let tu = null, den = null;
  if (x.duong === '/main.typ' && !x.goi) {
    const m = /(\d+):(\d+)-(\d+):(\d+)/.exec(x.vung) || (/(\d+):(\d+)-(\d+)/.exec(x.vung) || []).toSpliced?.(3, 0, null);
    if (m) {
      const dong = g.main.split('\n'); const off = (l, c) => { let o = 0; for (let i = 0; i < l && i < dong.length; i++) o += dong[i].length + 1; let i = 0; for (const ch of dong[l] || '') { if (c-- <= 0) break; i += ch.length; } return o + i; }; // Typst đếm cột theo ký tự, JS đếm emoji và chữ Hán hiếm là 2
      const a = off(+m[1], +m[2]) - g.dau, b = off(m[3] == null ? +m[1] : +m[3], +m[4]) - g.dau;
      if (a >= 0 && a <= g.than) { tu = g.ve(a); den = Math.max(tu, g.ve(Math.min(b, g.than))); }
    }
  }
  const [goc, ...h] = x.loi.split(', hints: '); let loi = goc, sua = null; let m;
  if ((m = /label `<(.+?)>` does not exist/.exec(goc))) loi = `Không có hình, bảng, công thức hay tài liệu nào tên “${m[1]}”`;
  else if ((m = /label `<(.+?)>` occurs multiple times/.exec(goc))) loi = `Tên “${m[1]}” đang dùng cho nhiều chỗ, đổi một chỗ`;
  else if ((m = /unknown variable: (\S+)/.exec(goc))) { if (h.length) { loi = `“${m[1]}” không phải ký hiệu. Nếu là chữ thường, đặt trong ngoặc kép: "${m[1]}"`; sua = { ten: `Đổi thành "${m[1]}"`, thay: `"${m[1]}"` }; } else loi = `Không có lệnh “#${m[1]}”`; }
  else if (/unclosed delimiter/.test(goc)) loi = 'Mở ngoặc hoặc dấu $ mà chưa đóng';
  else if (/unclosed string/.test(goc)) loi = 'Thiếu dấu ngoặc kép đóng "';
  else if (/unexpected closing/.test(goc)) loi = 'Thừa dấu đóng ngoặc';
  else if (/unclosed raw text/.test(goc)) loi = 'Mở dấu ` mà chưa đóng';
  else if ((m = /file not found \(searched at (.+?)\)/.exec(goc)) || /failed to load file/.test(goc)) loi = m ? `Chưa có hình “${m[1].replace(/^.*[\\/]/, '')}”. Kéo file vào trang` : 'Chưa có hình này. Kéo file vào trang';
  else if (/cannot reference/.test(goc)) loi = 'Chỗ này không có số nên không tham chiếu được';
  else if ((m = /missing argument: (\S+)/.exec(goc))) loi = `Lệnh thiếu phần “${m[1]}”`;
  else if (/expected expression/.test(goc)) loi = 'Thiếu nội dung sau dấu # hoặc trong công thức';
  else if ((m = /the character `?(.+?)`? is not valid/.exec(goc))) loi = `Ký tự ${m[1]} không dùng được ở đây`;
  else if (/expected comma/.test(goc)) loi = 'Thiếu dấu phẩy giữa hai phần trong ngoặc của lệnh';
  else if (/expected colon/.test(goc)) loi = 'Dòng bắt đầu bằng / là mục giải nghĩa, viết: / từ: nghĩa';
  else if (/expected (?:block|path|identifier|pattern|keyword)/.test(goc)) loi = 'Lệnh sau dấu # viết chưa đủ';
  else if ((m = /unexpected argument: (\S+)/.exec(goc))) loi = `Lệnh không có tuỳ chọn “${m[1]}”`;
  else if (/unexpected argument|unexpected (?:comma|colon|equals|identifier|string|number)/.test(goc)) loi = 'Phần trong ngoặc của lệnh viết chưa đúng';
  return { tu, den, loi, goc: x.loi, muc: x.muc, sua, noi: tu == null ? (x.duong || '') : '' };
}
