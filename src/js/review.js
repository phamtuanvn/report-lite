// Đợt review nằm ngay trong file report, ở trường review:
//   base: bài lúc bắt đầu { text, meta, refs, images, imageNames }. images chỉ chứa hình đã bị thay hoặc xoá, hình còn nguyên thì lấy trong bài
//   accepted: chữ của base cộng những chỗ sửa đã nhận, chỉ có khi khác base.text; started: ngày giờ; reviewers: tên người góp ý
//   comments: [{ id, author, date, start, end, quote, text, resolved, replies: [{ author, date, text }] }]. start, end tính trên chữ đang có của bài; quote là chữ ở đó
// Đã phát hành thì không đổi tên trường nào
export const batDau = (d, ten, luc) => ({ started: luc, reviewers: [ten], base: { text: d.text, meta: structuredClone(d.meta), refs: structuredClone(d.refs), images: {}, imageNames: Object.keys(d.images) }, comments: [] });
// Bài lúc bắt đầu review, đủ cả hình
export const banGoc = d => { const b = d.review.base, images = {}; for (const n of b.imageNames) { const h = Object.hasOwn(b.images, n) ? b.images[n] : d.images[n]; if (h) images[n] = h; } return { ...d, text: b.text, meta: b.meta, refs: b.refs, images }; };
// Gọi trước khi thay hay xoá hình n của bài
export function giuHinh(d, n) { const b = d.review?.base; if (b && d.images[n] && b.imageNames.includes(n) && !Object.hasOwn(b.images, n)) b.images[n] = d.images[n]; }

// Chữ vừa đổi: chuyển chỗ của góp ý theo. cs là ChangeSet của CodeMirror, s là chữ sau khi đổi, tra: vừa hoàn tác hay trả lại chữ cũ
export function theoChu(c, cs, s, tra = false) {
  const dich = (p, ben) => cs.mapPos(p, ben); let a = dich(c.start, 1), b = dich(c.end, -1); if (b <= a) { a = dich(c.start, -1); b = dich(c.end, 1); } // cả cụm bị thay: theo chữ mới
  if (c.start === c.end) { // cụm đã xoá: chỉ nhận lại đúng chữ cũ, và chữ đó phải nằm trong phần vừa thêm vào chỗ này
    const L = c.quote.length, p = c.start, moc = dich(p, -1); let gan = -1;
    if (L) cs.iterChanges((x, x2, y, y2) => {
      if (y === y2 || p < x - 1 || p > x2 + 1) return; // chữ quay lại có thể lệch một dấu cách
      for (let i = s.indexOf(c.quote, Math.max(0, y - L + 1)); i >= 0 && i < y2; i = s.indexOf(c.quote, i + 1)) if ((tra || i >= y && i + L <= y2) && (gan < 0 || Math.abs(i - moc) < Math.abs(gan - moc))) gan = i;
    });
    a = gan < 0 ? moc : gan; b = gan < 0 ? moc : gan + L;
  }
  c.start = a; c.end = b; if (b > a) c.quote = s.slice(a, b);
}
// Mở file: chữ ở chỗ đã ghi không khớp (file sửa bằng tool khác) thì tìm cụm từ giống nhất ở gần đó
export function neoLai(c, s) {
  if (c.end > c.start && s.slice(c.start, c.end) === c.quote) return; let gan = -1; if (c.quote && c.end > c.start) for (let i = s.indexOf(c.quote); i >= 0; i = s.indexOf(c.quote, i + 1)) if (gan < 0 || Math.abs(i - c.start) < Math.abs(gan - c.start)) gan = i;
  if (gan >= 0) { c.start = gan; c.end = gan + c.quote.length; } else c.start = c.end = Math.min(c.start, s.length);
}

const laDT = x => !!x && typeof x === 'object' && !Array.isArray(x), chu = x => typeof x === 'string', so = x => Number.isInteger(x) && x >= 0;
// Kiểm trường review đọc từ file. docBai đọc và kiểm phần bài. Trả null nếu hỏng
export function docReview(r, docBai) {
  const loi = x => laDT(x) && chu(x.author) && chu(x.text); if (!laDT(r) || !laDT(r.base) || !Array.isArray(r.comments ?? []) || !(r.comments ?? []).every(c => loi(c) && so(c.start) && so(c.end) && c.end >= c.start && (c.replies ?? []).every?.(loi))) return null;
  const { text, meta, refs, images } = docBai(r.base), ds = x => Array.isArray(x) ? x.filter(chu) : [];
  return { ...r, started: chu(r.started) ? r.started : '', reviewers: ds(r.reviewers), base: { text, meta, refs, images, imageNames: ds(r.base.imageNames) }, ...chu(r.accepted) ? {} : { accepted: undefined }, comments: (r.comments ?? []).map((c, i) => ({ ...c, id: chu(c.id) ? c.id : 'c' + i, date: chu(c.date) ? c.date : '', quote: chu(c.quote) ? c.quote : '', resolved: !!c.resolved, replies: (c.replies ?? []).map(x => ({ ...x, date: chu(x.date) ? x.date : '' })) })) };
}
