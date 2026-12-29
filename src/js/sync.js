// Scroll both sides together: match the text on the pages with the text of the report to get anchors (position in the report ↔ place on the page), and interpolate between them.
const isLetter = /[\p{L}\p{N}]/u;
// Keep only letters and digits: the marks * and _, curly quotes, hyphens at line ends… differ between the report and the page
const compact = s => { let out = ''; const positions = []; for (let i = 0; i < s.length; i++) if (isLetter.test(s[i])) { const c = s[i].toLowerCase(); out += c.length === 1 ? c : s[i]; positions.push(i); } return [out, positions]; };

// printed: the text on the pages in print order, [{ s, ... }]. Returns anchors { ...printed, p } with increasing p, the position in the report
export function matchAnchors(text, printed) {
  const [t, positions] = compact(text), candidates = [];
  for (const c of printed) {
    const [k] = compact(c.s); if (k.length < (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(k) ? 4 : 7)) continue;
    const i = t.indexOf(k); if (i >= 0 && t.indexOf(k, i + 1) < 0) candidates.push({ ...c, p: positions[i] }); // with two identical places there is no way to know which one, so skip it
  }
  // Longest increasing run: drops the contents, headers and floating figures, which print out of report order
  const tails = [], previous = []; candidates.forEach((c, i) => { let a = 0, b = tails.length; while (a < b) { const m = (a + b) >> 1; if (candidates[tails[m]].p < c.p) a = m + 1; else b = m; } previous[i] = a ? tails[a - 1] : -1; tails[a] = i; });
  const out = []; for (let i = tails.at(-1) ?? -1; i >= 0; i = previous[i]) out.push(candidates[i]); return out.reverse();
}
// anchors: [[x, y]…] in report order. Find the y for x. A two-column report runs back up at some points, so take the first part that contains x
export function interpolate(anchors, x) {
  for (let i = 1; i < anchors.length; i++) { const [a, c] = anchors[i - 1], [b, d] = anchors[i]; if (a <= x && x <= b) return b > a ? c + (d - c) * (x - a) / (b - a) : c; }
  return anchors.length ? anchors.at(x < anchors[0][0] ? 0 : -1)[1] : 0;
}
