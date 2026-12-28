// Bản thảo ISSCC. Số đo lấy từ Sample Draft Manuscript và Figure Template của ISSCC 2027:
// khổ Letter, Arial Narrow 12 pt, dòng cách 27.55 pt; hình dồn về trang riêng, 6 ô mỗi trang, bảng cũng tính là hình; không in tên tác giả.
#import "ieee.typ": ieee-list
#import "links.typ": kieu-link, nhac-thieu
#import "enja/bib-setting-custom/bib-setting-tieice.typ": bib-init
#let cau-hinh = state("rl-cau-hinh", (:))
#let ds-hinh = state("rl-isscc-hinh", ())
#let tom-tat = state("rl-isscc-tom-tat", none)
#let la-phu(e) = e.supplement == [S] // hình phụ Fig. S1–S3, chỉ cho người phản biện
#let chon = figure.where(kind: image).or(figure.where(kind: table))
#let so-hinh(e) = { let phu = la-phu(e); "Fig. " + if phu { "S" } + str(query(selector(chon).before(e.location())).filter(x => la-phu(x) == phu).len()) }
#let ho = ("TeX Gyre Heros", "BIZ UDGothic")

// Không in ra nhưng Typst vẫn ghi tên mục vào cây cấu trúc của PDF, nên bản nộp bỏ hẳn. Mục được nhắc bằng @ thì giữ, vì tên nó in ra trong bài
#let bo-muc(c) = if c.func() != heading { c } else {
  let ten = c.at("label", default: none)
  parbreak(); if ten != none { context if query(ref.where(target: ten)).len() > 0 { c } }
}
// nop: true là 2 PDF để nộp: không còn link nào, vì link có thể lộ nhóm tác giả
#let isscc(title: "", ngoai: false, noibo: (), nop: false, tren: none, duoi: none, soat: false, body) = {
  cau-hinh.update((lang: "en", ngoai: ngoai, noibo: noibo, hai: false, ieee: true, tk-ieee: true, trich: "", isscc: true))
  set document(title: title) // không ghi tác giả vào metadata
  set page(width: 612pt, height: 792pt, margin: (left: 83pt, right: 58pt, top: 65.6pt, bottom: 80pt), foreground: tren, background: duoi)
  set text(font: ho, size: 12pt, lang: "en", top-edge: 8.6pt, bottom-edge: "baseline")
  set par(justify: true, leading: 18.95pt, spacing: 18.95pt, first-line-indent: 0pt)
  set heading(numbering: none, outlined: false, bookmarked: false); show heading: none // bài ISSCC không có tiêu đề mục: chỉ dùng để tự sắp ý trong tab Mục lục, không được lọt vào dấu trang của PDF
  show link: kieu-link.with(ngoai, noibo, "internal document", tran: nop)
  set math.equation(numbering: "(1)"); show math.equation: set text(font: ("TeX Gyre Termes Math", "BIZ UDGothic"))
  show math.equation.where(block: true): set block(above: 18.95pt, below: 18.95pt)
  show raw: set text(font: "DejaVu Sans Mono", size: 9pt)
  let thu(it) = context ds-hinh.update(a => a + ((body: it.body, chu: if it.caption != none { it.caption.body }, rong: it.scope == "parent", phu: la-phu(it), bang: it.kind == table),))
  show figure.where(kind: image): thu
  show figure.where(kind: table): thu
  show ref: it => {
    let e = it.element
    if e == none { if soat { nhac-thieu(it) } else { it } } else if e.func() == math.equation { link(e.location(), numbering("(1)", ..counter(math.equation).at(e.location()))) }
    else if e.func() == figure and e.kind in (image, table) { link(e.location(), so-hinh(e)) }
    else if e.func() == heading { emph(e.body) } else { it }
  }
  show: bib-init // số trích dẫn [1]
  if nop and body.has("children") { body.children.map(bo-muc).join() } else { body }
}

// Trang hình: lưới 2 × 3 ô, nét xám như khuôn của ISSCC
#let trang-hinh(them) = page(margin: (left: 19pt, right: 24pt, top: 31pt, bottom: 29pt), context {
  set text(size: 8pt, top-edge: "cap-height"); set par(leading: .5em, spacing: .5em, justify: false)
  place(them)
  let ds = ds-hinh.final(); let dem = (0, 0); let o = ()
  for h in ds.filter(x => not x.phu) + ds.filter(x => x.phu) {
    let i = if h.phu { 1 } else { 0 }; dem.at(i) += 1
    let ten = "Fig. " + if h.phu { "S" } + str(dem.at(i)) + ": "
    let than = if h.bang { layout(c => { let m = measure(h.body, width: c.width); let k = calc.min(1, c.width / m.width, c.height / m.height); if k < 1 { scale(k * 100%, reflow: true, block(width: m.width, h.body)) } else { h.body } }) } else { h.body }
    o.push(grid.cell(colspan: if h.rong { 2 } else { 1 }, block(width: 100%, height: 100%, inset: (x: 6pt, top: 4pt, bottom: 7pt), grid(rows: (1fr, auto), row-gutter: 5pt, columns: 1fr, align(center + horizon, than), text(weight: "bold", ten + h.chu)))))
  }
  grid(columns: (284pt, 284pt), rows: 243.4pt, stroke: 1.25pt + luma(204), ..o)
})

// Trang cuối: tóm tắt, tài liệu tham khảo và bảng tự kiểm. Không nằm trong 2 file để nộp
#let trang-kiem(title, chu, chu-max, tt, la, qc, muc) = page(margin: 54pt, context {
  set text(size: 9.5pt, top-edge: "cap-height"); set par(leading: .6em, spacing: .9em, justify: false)
  let het = query(<rl-het-chu>); let so-trang = if het.len() > 0 { het.first().location().page() } else { 1 }
  let hinh = query(chon); let chinh = hinh.filter(x => not la-phu(x)); let phu = hinh.filter(la-phu)
  let nhac = query(ref).map(r => r.target); let co = x => x.has("label") and x.label in nhac
  let sot = chinh.filter(x => not co(x)).map(so-hinh); let thua = phu.filter(co).map(so-hinh)
  let o-chiem = hinh.map(x => if x.scope == "parent" { 2 } else { 1 }).sum(default: 0)
  let tu = title.split(regex("\\s+")).filter(x => x != "").len(); let so-tk = query(figure.where(kind: "bib")).len()
  let hang = (
    ("Text pages", str(so-trang), "5 at most", so-trang <= 5), ("Characters in the text (approx.)", str(chu), "under " + chu-max.at(1), chu < chu-max.at(0)),
    ("Words in the title", str(tu), "12 to 14 at most", tu <= 14), ("Characters in the abstract (approx.)", str(tt), "500 at most", tt <= 500),
    ("Promotional words in title or abstract", if qc.len() > 0 { qc.join(", ") } else { "none" }, "none", qc.len() == 0),
    ("Characters other than Roman and Greek", if la != "" { la } else { "none" }, "none", la == ""),
    ("Main figures, tables included", str(chinh.len()), "7 at most", chinh.len() <= 7), ("Main figures not cited in the text", if sot.len() > 0 { sot.join(", ") } else { "none" }, "none", sot.len() == 0),
    ("Supplementary figures", str(phu.len()), "3 at most", phu.len() <= 3), ("Supplementary figures cited in the text", if thua.len() > 0 { thua.join(", ") } else { "none" }, "none", thua.len() == 0),
    ("Figure slots used", str(o-chiem), "12 at most (2 pages)", o-chiem <= 12), ("References", str(so-tk), "30 at most", so-tk <= 30),
  )
  block(width: 100%, fill: rgb("#fdf3d7"), stroke: .6pt + rgb("#d9b45b"), inset: 8pt, [*Working page. It is not in the two PDF files for submission.*])
  text(12pt, weight: "bold")[Check against the ISSCC 2027 rules]
  table(columns: (1fr, auto, auto, auto), stroke: .4pt + luma(190), inset: 4.5pt, align: (left, left, left, center),
    table.header(..("Item", "Now", "Limit", "").map(strong)), ..hang.map(((a, b, c, d)) => (a, b, c, if d { text(fill: rgb("#1a7f37"), weight: "bold")[OK] } else { text(fill: rgb("#b42318"), weight: "bold")[Check] })).flatten())
  text(8.5pt)[Check by yourself: no names, affiliations, logos or product names anywhere, own work cited in the third person, no patents, no subfigure labels (a), (b), and figures still readable in the ISSCC Figure Density Check.]
  v(4pt); text(12pt, weight: "bold")[Abstract (paste into the submission website)]; parbreak()
  let a = tom-tat.final(); if a == none { text(fill: luma(110))[Write it with \#abstract\[…\].] } else { a }
  if muc.pos().len() > 0 { v(4pt); text(12pt, weight: "bold")[References (enter one by one on the submission website)]; ieee-list(title: none, leading: .5em, ..muc) }
})

// phan: "tat" xem đủ; "chu" chỉ phần chữ; "hinh" chỉ trang hình (than là cả bài, dựng ẩn để đánh số cho đúng)
#let isscc-cuoi(title: "", phan: "tat", chu: 0, chu-max: (0, ""), tt: 0, la: "", qc: (), than: none, ..muc) = {
  let an = place(hide(block(width: 471pt, { show pagebreak: none; than; if phan != "tat" and muc.pos().len() > 0 { ieee-list(title: none, ..muc) } })))
  if phan != "hinh" { parbreak(); [\[Placeholder for Acknowledgements\]#metadata(none)<rl-het-chu>] }
  if phan == "chu" { an }
  if phan == "hinh" { trang-hinh(an) }
  if phan == "tat" { context if ds-hinh.final().len() > 0 { trang-hinh(none) }; trang-kiem(title, chu, chu-max, tt, la, qc, muc) }
}
