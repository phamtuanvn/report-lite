// Cuộn hai bên theo nhau: khớp chữ in trên trang với chữ trong bài để có các mốc (vị trí trong bài ↔ chỗ trên trang), giữa hai mốc thì chia đều.
const laChu = /[\p{L}\p{N}]/u;
// Chỉ giữ chữ và số: dấu *, _, ngoặc kép cong, gạch nối cuối dòng… khác nhau giữa bài và trang
const gon = s => { let ra = ''; const vt = []; for (let i = 0; i < s.length; i++) if (laChu.test(s[i])) { const c = s[i].toLowerCase(); ra += c.length === 1 ? c : s[i]; vt.push(i); } return [ra, vt]; };

// chu: chữ trên trang theo thứ tự in, [{ s, ... }]. Trả các mốc { ...chu, p } tăng dần theo p, vị trí trong text
export function khopMoc(text, chu) {
  const [t, vt] = gon(text), ung = [];
  for (const c of chu) {
    const [k] = gon(c.s); if (k.length < (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(k) ? 4 : 7)) continue;
    const i = t.indexOf(k); if (i >= 0 && t.indexOf(k, i + 1) < 0) ung.push({ ...c, p: vt[i] }); // có hai chỗ giống nhau thì không biết chỗ nào, bỏ
  }
  // Dãy tăng dài nhất: bỏ mục lục, đầu trang, hình trôi, là những chữ in không theo thứ tự trong bài
  const cuoi = [], truoc = []; ung.forEach((c, i) => { let a = 0, b = cuoi.length; while (a < b) { const m = (a + b) >> 1; if (ung[cuoi[m]].p < c.p) a = m + 1; else b = m; } truoc[i] = a ? cuoi[a - 1] : -1; cuoi[a] = i; });
  const ra = []; for (let i = cuoi.at(-1) ?? -1; i >= 0; i = truoc[i]) ra.push(ung[i]); return ra.reverse();
}
// moc: [[x, y]…] theo thứ tự trong bài. Tìm y ứng với x. Bài hai cột thì có đoạn chạy ngược lên, nên lấy đoạn đầu tiên chứa x
export function noiSuy(moc, x) {
  for (let i = 1; i < moc.length; i++) { const [a, c] = moc[i - 1], [b, d] = moc[i]; if (a <= x && x <= b) return b > a ? c + (d - c) * (x - a) / (b - a) : c; }
  return moc.length ? moc.at(x < moc[0][0] ? 0 : -1)[1] : 0;
}
