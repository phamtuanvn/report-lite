// Mẫu cố định của Report Lite. Người viết không sửa file này.
#import "enja/lib.typ": *
#import bib-setting-tieice: *
#import "ieee.typ": ieee-bib-file, ieee-list
#import "isscc.typ": isscc, isscc-cuoi, tom-tat
#import "links.typ": boxed, kieu-link, la-noi-bo, nhac-thieu, hinh-thieu, thieu-hinh

#let chu = (
  ja: (hinh: "図", bang: "表", ma: "リスト", canh-bao: "警告", phu-luc: "付録", chuong: n => "第" + str(n) + "章", ds-hinh: "図目次", ds-bang: "表目次", sv: "氏名", mssv: "学籍番号", gvhd: "指導教員", ct: "式", muc: n => numbering("1.1", ..n) + if n.len() == 1 { "章" } else { "節" },
    duyet: "承認", kiem: "確認", lap: "作成", lichsu: "改訂履歴", cot: ("版", "日付", "内容", "担当"), noibo: "社内資料", link: "リンク", xem: "参照日", muc-luc: "目次", tltk: "参考文献", tomtat: "あらまし", tukhoa: "キーワード"),
  en: (hinh: "Fig.", bang: "Table", ma: "Listing", canh-bao: "Warning", phu-luc: "Appendix ", chuong: n => "Chapter " + str(n), ds-hinh: "List of Figures", ds-bang: "List of Tables", sv: "Author", mssv: "Student ID", gvhd: "Advisor", ct: "Eq.", muc: n => "Section " + numbering("1.1", ..n),
    duyet: "Approved", kiem: "Checked", lap: "Prepared", lichsu: "Revision history", cot: ("Rev.", "Date", "Description", "By"), noibo: "internal document", link: "link", xem: "accessed", muc-luc: "Contents", tltk: "References", tomtat: "Abstract", tukhoa: "Index Terms"),
  vi: (hinh: "Hình", bang: "Bảng", ma: "Mã", canh-bao: "Cảnh báo", phu-luc: "Phụ lục ", chuong: n => "Chương " + str(n), ds-hinh: "Danh mục hình", ds-bang: "Danh mục bảng", sv: "Sinh viên thực hiện", mssv: "Mã số sinh viên", gvhd: "Giảng viên hướng dẫn", ct: "Công thức", muc: n => "Mục " + numbering("1.1", ..n),
    duyet: "Duyệt", kiem: "Kiểm tra", lap: "Lập", lichsu: "Lịch sử sửa đổi", cot: ("Bản", "Ngày", "Nội dung", "Người sửa"), noibo: "tài liệu nội bộ", link: "liên kết", xem: "xem ngày", muc-luc: "Mục lục", tltk: "Tài liệu tham khảo", tomtat: "Tóm tắt", tukhoa: "Từ khoá"),
)
#let cau-hinh = state("rl-cau-hinh", (lang: "ja", ngoai: false, noibo: (), hai: false, ieee: false, isscc: false))
// Chữ hoa nhỏ: chữ thường thành chữ hoa cỡ 80% (font không có sẵn kiểu này)
// Đơn vị giữ nguyên chữ thường: µm thành MM, mV thành MV là sai nghĩa
#let don-vi = "m µm nm mm cm km pm mm² µm² nm² m² cm² V mV µV nV kV A mA µA nA pA fA W mW µW nW pW kW F fF pF nF µF aF Ω mΩ kΩ MΩ GΩ Hz kHz MHz GHz THz √Hz dB dBm dBc dBFS s ms µs μs ns ps fs K C mS µS nS rad deg sq ppm bit".split(" ")
#let la-don-vi(x) = x.split(regex("[/·]")).all(p => p.trim(regex("[⁻¹²³]"), at: end).replace("μ", "µ") in don-vi or p in don-vi)
#let hoa-nho(x) = {
  let nho = c => for m in c.matches(regex("\p{Ll}+|[^\p{Ll}]+")) { if m.text.match(regex("^\p{Ll}")) != none { text(.8em, upper(m.text)) } else { m.text } }
  show regex("[\d(][\d.,]*[\s\u{a0}-]*[\p{L}√Ω°][\p{L}√Ω°/·⁻¹²³]*|\p{L}*[µμ][\p{L}√Ω/·⁻¹²³]*|\p{Ll}+"): c => {
    let m = c.text.match(regex("^([\d(][\d.,]*[\s\u{a0}-]*)?(.*)$")); let dau = m.captures.at(0)
    if (dau != none or m.text.match(regex("[µμ]")) != none) and la-don-vi(m.captures.at(1)) { c } else { nho(c.text) }
  }
  x
}
#let so-ieee = (..n) => { let n = n.pos(); if n.len() == 1 { numbering("I.", ..n) } else if n.len() == 2 { numbering("A.", n.last()) } else { numbering("1)", n.last()) } }
#let xanh = rgb("#1d4ed8")
// Số của phụ lục: "Phụ lục A", rồi A.1. Dòng #appendix trong bài được chuanBi (scan.js) đổi thành lệnh dùng hàm này cho các mục từ đó về sau
#let phu-luc = state("rl-phu-luc", false)
#let vao-phu-luc = { counter(heading).update(0); phu-luc.update(true) }
#let so-phu-luc = (..n) => if n.pos().len() == 1 { context { chu.at(cau-hinh.get().lang).phu-luc; numbering("A", ..n) } } else { numbering("A.1", ..n) }

// Một hàng đầu trang hoặc chân trang: 3 chuỗi trái, giữa, phải; {title} {no} {date} {page} {pages} {author} {dept} {conf} {rev} được thay bằng giá trị. Cần context
// Luận văn: trang trước chương đầu đánh số i, ii, iii. <rl-vao-bai> do vao-bai đặt ở đầu chương đầu; bố cục khác không có nhãn này nên luôn là 1, 2, 3
#let so-trang(loc) = { let v = query(<rl-vao-bai>); numbering(if v.len() > 0 and loc.page() < v.first().location().page() { "i" } else { "1" }, counter(page).at(loc).first()) }
// Mục lục, danh mục hình, danh mục bảng. chuanBi chèn lệnh này trước chương đầu của luận văn
#let vao-bai = context {
  let c = cau-hinh.get(); if not c.at("luan", default: false) { return }
  let t = chu.at(c.lang)
  if c.muc-luc { outline(title: t.muc-luc, depth: 3, indent: 1em) }
  if c.ds-hinh { for (k, ten) in ((image, t.ds-hinh), (table, t.ds-bang)) { if query(figure.where(kind: k)).len() > 0 { outline(title: ten, target: figure.where(kind: k)) } } }
  pagebreak(weak: true); counter(page).update(1); [#metadata(none)<rl-vao-bai>]
}
#let dien(s, muc) = {
  let p = 0
  for m in s.matches(regex("\\{(\\w+)\\}")) {
    [#s.slice(p, m.start)]; let k = m.captures.first(); p = m.end
    if k == "page" { so-trang(here()) } else if k == "pages" { str(counter(page).final().first()) } else { [#muc.at(k, default: m.text)] }
  }
  [#s.slice(p)]
}
#let hang-dc(ba, muc) = {
  if ba.all(x => x.trim() == "") { return none }
  let (a, b, c) = ba.map(s => dien(s, muc))
  if ba.at(1).trim() == "" { grid(columns: (1fr, auto), column-gutter: 1.2em, a, c) } else { grid(columns: (1fr, auto, 1fr), column-gutter: 1em, a, align(center, b), align(right, c)) }
}

// Dấu chéo và watermark. Nằm lớp trên, trong suốt, để hình có nền trắng không che mất; watermark bằng hình thì nằm dưới chữ
#let font-dau = ("Arimo", "BIZ UDGothic")
#let lop-tren(dau, muc) = if dau.cheo.trim() != "" or dau.chim.trim() != "" { context {
  set par(first-line-indent: 0pt, justify: false, leading: .5em); let (w, h) = (page.width, page.height)
  let mau = (do: rgb("#c01c28"), xam: rgb("#4b5563"), xanh: rgb("#1d4ed8")).at(dau.mau, default: rgb("#c01c28")).transparentize((nhat: 90%, vua: 82%, dam: 68%).at(dau.dam, default: 82%))
  if dau.chim.trim() != "" {
    let c = text(10pt, font: font-dau, fill: rgb("#4b5563").transparentize(78%), dien(dau.chim, muc)); let m = measure(c)
    let (bx, by) = (calc.max(m.width + 70pt, 170pt), 105pt); let hang = 0; let y = 30pt
    while y < h { let x = if calc.odd(hang) { 20pt - bx / 2 } else { 20pt }; while x < w { place(top + left, dx: x, dy: y, rotate(-30deg, block(width: m.width + 2pt, c))); x += bx }; y += by; hang += 1 }
  }
  if dau.cheo.trim() != "" {
    let c = co => text(co, font: font-dau, weight: "bold", fill: mau, dien(dau.cheo, muc)); let r = measure(c(100pt)).width; let co = calc.min(150pt, 100pt * (680pt / r))
    place(center + horizon, rotate(-45deg, block(width: r * (co / 100pt) + 4pt, align(center, c(co)))))
  }
} }
#let lop-duoi(dau) = if dau.hinh != "" { context { place(center + horizon, image("/images/" + dau.hinh, width: page.width * .6, height: page.height * .5, fit: "contain")); place(top + left, rect(width: page.width, height: page.height, fill: white.transparentize(14%), stroke: none)) } }

// Typst không báo khi công thức dài hơn cột. Trang xem trước thì đo từng cái, rồi để lại một link ẩn cho congThucTran ở model.js đọc. PDF không có phần này
#let soat-rong(rong) = context {
  let ds = query(math.equation.where(block: true))
  let dai = ds.enumerate(start: 1).filter(((i, e)) => {
    let so = if e.numbering == none { 0pt } else { measure(numbering("(1)", i)).width + measure(h(.5em)).width }
    measure(math.equation(block: true, numbering: none, e.body)).width + so > rong + .5pt
  }).map(((i, e)) => str(i))
  if dai.len() > 0 { place(link("rl-tran:" + str(ds.len()) + ":" + dai.join(","), box(width: 1pt, height: 1pt))) }
}

// kieu: "mot" là báo cáo 1 cột. "hai" là 2 cột: tiếng Anh, tiếng Việt theo IEEE journal; tiếng Nhật theo bài 2段組 của học hội
#let bao-cao(
  kieu: "mot",
  title: "", subtitle: "", author: "", dept: "", date: "", id: "", mat: "",
  lang: "ja", font-than: "times", font-muc: "arial", rieng: (:), co: "thuong", muc-luc: true, bia: false,
  khung: false, duyet: "", kiem: "", lich-su: (), ngoai: false, nop: false, noibo: (), dau-trang: none, chan-trang: none, dau: (cheo: "", mau: "do", dam: "vua", chim: "", hinh: ""), ban-quyen: "", nam: "", soat: false,
  le: (25, 25, 25, 25), co-chu: 12, gian: 1.5, ds-hinh: false, truong: "", mssv: "", gvhd: "", logo: "", trich: "", khoa-apa: (), body, // chỉ cho kieu "luan". le: (trái, phải, trên, dưới) theo mm
) = {
  if kieu == "isscc" { return isscc(title: title, ngoai: ngoai, noibo: noibo, nop: nop, tren: lop-tren(dau, (title: title, no: id, date: date, author: "", dept: "", rev: "", conf: mat, year: nam)), duoi: lop-duoi(dau), soat: soat, [#par[*#title*]\[Placeholder for Author List\]\ \[Placeholder for Affiliations\]

] + body + if soat { soat-rong(612pt - 83pt - 58pt) }) }
  let t = chu.at(lang)
  let ja = lang == "ja"
  let hai = kieu == "hai"; let ieee = hai and not ja; let bia = bia and not hai
  let luan = kieu == "luan" // luận văn: chia chương, hình và công thức đánh số theo chương
  let co-chu = co-chu * 1pt
  let to = luan or kieu == "mot" and co == "to" // cỡ 13, giãn dòng 1.5 như luận văn và văn bản hành chính trong nước
  // Tiếng Nhật: dấu câu như “ ” … lấy từ font Nhật. Ngôn ngữ khác: font Latin trước, font Nhật chỉ cho chữ Nhật
  // du: font thay cho chữ Hy Lạp mà latin không có (Ω, Δ…), không thì chúng lấy từ font Nhật và rộng cả ô
  let ghep = (latin, du, nhat) => if ja { ((name: latin, covers: "latin-in-cjk"), nhat, latin, du) } else { (latin, du, nhat) }
  // rieng: font người dùng tự thêm. Font đó có chữ Nhật thì chữ Nhật và dấu câu cũng lấy từ nó
  let co-chan = x => x in ("times", "plexs") or rieng.at(x, default: (chan: false)).chan
  // Font đó thiếu ế, ữ… thì Typst tách dấu ra khỏi chữ chứ không đổi font, nên phải nói rõ là chữ tiếng Việt lấy từ font có sẵn. Trong report tiếng Nhật, dấu câu vẫn lấy từ font Nhật (như latin-in-cjk)
  let tru(ten, them) = (name: ten, covers: regex("[^\u{1ea0}-\u{1ef9}ĂăĐđĨĩŨũƠơƯư" + them + "]"))
  let ho = (nhat, x) => { let f = rieng.at(x, default: (ten: "Arimo", ja: false, vi: true)); let du = if co-chan(x) { "Tinos" } else { "Arimo" }; let ten = if f.vi { f.ten } else { tru(f.ten, "") }
    if f.ja { (ten, du, nhat) } else if ja and not f.vi { (tru(f.ten, "\u{b7}\u{2013}\u{2014}\u{2018}\u{2019}\u{201c}\u{201d}\u{2025}-\u{2027}"), tru(nhat, ""), du) } else { ghep((times: "Tinos", arial: "Arimo", hep: "TeX Gyre Heros", plexs: "IBM Plex Serif", plex: "IBM Plex Sans", bvn: "Be Vietnam Pro").at(x, default: ten), du, nhat) } } // hep: cùng bề rộng chữ với Arial Narrow
  let than = ho(if co-chan(font-than) { "BIZ UDMincho" } else { "BIZ UDGothic" }, font-than)
  // chú thích, đầu trang, chữ đậm: theo font tiêu đề mục, trừ khi đó là font có chân thì dùng font không chân đi cùng. Cỡ 13 thì giữ đúng font đã chọn, vì văn bản kiểu đó dùng Times cả bài
  let goth = if ieee { than } else { ho(if to and co-chan(font-muc) { "BIZ UDMincho" } else { "BIZ UDGothic" }, if to { font-muc } else { (times: "arial", plexs: "plex").at(font-muc, default: font-muc) }) }
  let muc = ho("BIZ UDGothic", font-muc)
  let muc-dc = (title: title, no: id, date: date, author: author, dept: dept, year: nam, rev: if lich-su.len() > 0 { lich-su.last().first() } else { "" }, conf: if mat != "" { text(fill: rgb("#b91c1c"), weight: "bold", mat) } else { "" })
  set document(title: title, author: if author == "" { () } else { author })
  set page(
    foreground: lop-tren(dau, muc-dc), background: lop-duoi(dau),
    paper: "a4", columns: if hai { 2 } else { 1 }, header-ascent: 35%,
    margin: if ieee { (x: 14.3mm, top: 19mm, bottom: 17mm) } else if hai { (x: 18mm, top: 27mm, bottom: 23mm) } else if luan { (left: le.at(0) * 1mm, right: le.at(1) * 1mm, top: le.at(2) * 1mm, bottom: le.at(3) * 1mm) } else { (x: 24mm, top: 27mm, bottom: 23mm) },
    header: context {
      if bia and here().page() == 1 { return }
      set par(first-line-indent: 0pt); set text(if ieee { 7.5pt } else { 8.5pt }, font: goth)
      let hang = hang-dc(if dau-trang != none { dau-trang } else if ieee { ("{no}  {title}", "", "{conf}  {page}") } else if luan { ("", "", "") } else { ("{title}", "", "{conf}  {no}") }, muc-dc)
      if hang != none { if ieee { if dau-trang == none { upper(hang) } else { hang } } else { stack(spacing: 4pt, hang, line(length: 100%, stroke: .5pt)) } }
    },
    footer: context {
      let bq = if ban-quyen.trim() != "" { align(center, text(7.5pt, font: goth, dien(ban-quyen, muc-dc))) } // bản quyền in cả ở trang bìa
      if bia and here().page() == 1 { return bq }
      set par(first-line-indent: 0pt); set text(if ieee { 7.5pt } else if luan { co-chu - 2pt } else { 8.5pt }, font: goth)
      stack(spacing: 5pt, ..(hang-dc(if chan-trang != none { chan-trang } else if ieee { ("", "", "") } else if luan { ("", "{page}", "") } else { ("{date}", "", "{page} / {pages}") }, muc-dc), bq).filter(x => x != none))
    },
  )
  set columns(gutter: if ieee { 4.3mm } else { 7mm })
  set text(font: than, size: if ieee { 10pt } else if hai { 9pt } else if luan { co-chu } else if to { 13pt } else { 10.5pt }, lang: lang, region: if ja { "JP" } else { none })
  set par(justify: true, leading: if ieee { .54em } else if hai { .78em } else if luan { (1.15 * gian - .655) * 1em } else if to { .98em } else if ja { .9em } else { .72em }, spacing: if ieee { .54em } else if hai { .78em } else if luan { (1.15 * gian - .655 + if ja { 0 } else { .45 }) * 1em } else if to { 1.4em } else if ja { .9em } else { 1em },
    first-line-indent: if ja or hai { (amount: 1em, all: true) } else if luan and lang == "vi" { (amount: 10mm, all: true) } else { 0pt })
  // Như tiêu chuẩn IEEE và các học hội Nhật: "1." ở cấp 1, "1.1" ở cấp dưới, cách tên mục một chữ
  let so-theo = n => { let c = counter(heading).get().first(); (if c == 0 { "" } else if phu-luc.get() { numbering("A", c) + "." } else { str(c) + "." }) + str(n) } // Hình 2.1, A.1. Typst gọi hàm này ở đúng chỗ của hình, kể cả khi in tham chiếu
  let so-muc = if ieee { so-ieee } else if luan { (..n) => if n.pos().len() == 1 { (t.chuong)(..n) } else { numbering("1.1", ..n) } } else { (..n) => if n.pos().len() == 1 { numbering("1.", ..n) } else { numbering("1.1", ..n) } }
  set heading(numbering: so-muc)
  show heading: set text(font: if ieee { than } else { muc })
  show heading: it => if luan and it.level == 1 {
    pagebreak(weak: true); if it.numbering != none { for k in (image, table, "ma", raw) { counter(figure.where(kind: k)).update(0) }; counter(math.equation).update(0) }
    block(above: 0pt, below: 1.4em, width: 100%, sticky: true, align(if lang == "vi" or it.numbering == none { center } else { left }, { if it.numbering != none { counter(heading).display(it.numbering); if ja { h(1em) } else { [. ] } }; it.body }))
  } else if ieee {
    let so = if it.numbering != none { counter(heading).display(it.numbering) + h(.6em) }
    if it.level == 1 { block(above: 1.3em, below: .75em, width: 100%, sticky: true, align(center, text(10pt, weight: "regular", hoa-nho(so + it.body)))) }
    else { block(above: 1.1em, below: .65em, sticky: true, inset: (left: if it.level == 2 { 0pt } else { 1em }), text(10pt, weight: "regular", style: "italic", so + it.body)) }
  } else if it.numbering == none { it } else {
    block(above: 1.5em, below: .8em, sticky: true, grid(columns: (auto, 1fr), column-gutter: if ja { 1em } else { .8em }, counter(heading).display(it.numbering), it.body))
  }
  show heading: set par(first-line-indent: 0pt, justify: false)
  show heading.where(level: 1): set text(if hai { 10.5pt } else if luan { co-chu + 3pt } else if to { 14pt } else { 12pt })
  show heading.where(level: 2): set text(if hai { 9.5pt } else if luan { co-chu + 1pt } else if to { 13pt } else { 11pt })
  show heading.where(level: 3): set text(if hai { 9pt } else if luan { co-chu } else if to { 13pt } else { 10.5pt })
  show heading: set block(above: 1.6em, below: .9em, sticky: true)
  show strong: set text(font: goth, weight: "bold")
  show raw: set text(font: if lang == "vi" { ("Cousine", "DejaVu Sans Mono", "BIZ UDGothic") } else { ("DejaVu Sans Mono", "BIZ UDGothic") }, size: if to { 11pt } else { 9pt }) // DejaVu thiếu ả, ử, ỗ… nên dấu tách rời, rơi vào chữ sau
  show regex("[○◎●△▲□■◇◆☆★]"): set text(font: "BIZ UDGothic") // dấu chấm điểm kiểu Nhật: đủ một ô chữ, không lấy từ font Latin
  // Dấu ： ； nằm giữa ô chữ, mà Typst ép dòng thì chỉ cắt bên phải nên dính vào chữ sau: đóng hộp để không bị ép. \u{2060}: không cho đứng đầu dòng
  show regex("[：；]"): it => if ja { "\u{2060}" + box(width: 1em, align(left, it)) } else { it }
  show regex("\d–\d"): it => if ja { text(font: if co-chan(font-than) { "Tinos" } else { "Arimo" }, it) } else { it } // 28–31: gạch của font Nhật ngắn và cao
  show raw.where(block: true): set par(leading: .65em)
  show raw.where(block: true): block.with(fill: luma(246), inset: 8pt, radius: 2pt, width: 100%)
  set list(indent: 1em); set enum(indent: 1em)
  set math.equation(numbering: if luan { n => "(" + so-theo(n) + ")" } else { "(1)" })
  set figure(numbering: if luan { so-theo } else { "1" })
  show math.equation: set text(font: ("TeX Gyre Termes Math", "BIZ UDMincho"))
  show figure: set par(first-line-indent: 0pt, justify: false)
  show figure: set block(above: 1.4em, below: 1.4em)
  show figure.where(kind: image): set figure(supplement: t.hinh)
  show figure.where(kind: table): set figure(supplement: t.bang)
  show figure.where(kind: table): set figure.caption(position: top)
  show figure.caption.where(kind: table): set block(sticky: true) // tên bảng không nằm lại cuối trang trước
  show figure.where(kind: table): set block(breakable: true)
  show figure.where(kind: "ma"): set block(breakable: true); show figure.where(kind: "ma"): set figure.caption(position: top); show figure.caption.where(kind: "ma"): set block(sticky: true)
  show figure.where(kind: "ma"): it => if it.placement != none { it } else { layout(c => block(width: 100%, breakable: measure(it, width: c.width).height > 85mm, it)) }
  show figure.where(kind: raw): set block(breakable: true) // mã dài hơn một trang: không ngắt thì phần thừa rơi khỏi giấy
  show figure.where(kind: raw): it => if it.placement != none { it } else { layout(c => block(width: 100%, breakable: measure(it, width: c.width).height > 85mm, it)) }
  // bảng thấp thì đi liền một khối cùng với tên, không cắt đôi qua hai trang. Đo cả figure vì sticky ở trên không giữ được tên khi thân bảng là một khối không ngắt
  show figure.where(kind: table): it => if it.placement != none { it } else { layout(c => block(width: 100%, breakable: measure(it, width: c.width).height > 85mm, it)) }
  show figure.caption: set text(font: goth, size: if hai { 8pt } else if to { 11pt } else { 9pt })
  show figure.where(kind: table): set figure(numbering: if ieee { "I" } else if luan { so-theo } else { "1" })
  show figure.caption.where(kind: image): it => if ieee { align(left, it) } else { it }
  show figure.caption.where(kind: table): it => if ieee { align(center, { upper(it.supplement); [ ]; context it.counter.display(it.numbering); linebreak(); hoa-nho(it.body) }) } else { it }
  show math.equation.where(block: true): it => if hai { set block(above: .95em, below: .95em); it } else { it }
  show footnote.entry: set text(if to { 10pt } else { 8pt }); show footnote.entry: set par(leading: .6em)
  set figure.caption(separator: if ja { h(1em) } else { [. ] })
  show table: set par(leading: .55em)
  show link: kieu-link.with(ngoai, noibo, t.noibo, mau: xanh)
  // Tham chiếu: @x[] nối liền chữ Nhật; công thức có ngoặc; mục ghi 章/節
  show ref: it => {
    let e = it.element
    if e == none { if soat and str(it.target) not in khoa-apa { nhac-thieu(it) } else { it } }
    else if e.func() == heading {
      let n = counter(heading).at(e.location())
      if e.numbering == so-muc and not luan or e.numbering == none { link(e.location(), if ieee { (if lang == "vi" { "Mục " } else { "Section " }) + numbering("I", n.first()) + if n.len() > 1 { "-" + numbering("A1", ..n.slice(1)) } } else { (t.muc)(n) }) }
      else { // người viết tự đặt cách đánh số: in đúng số đó. Đã có sẵn chữ như "Chương 2" thì không thêm "Mục"
        let so = numbering(e.numbering, ..n); if type(so) == str { so = so.trim(".", at: end) }
        link(e.location(), if ja or type(so) != str or so.contains(regex("\p{L}{2}")) { so } else { (if lang == "vi" { "Mục" } else { "Section" }) + "\u{a0}" + so })
      }
    } else if e.func() == math.equation {
      let ten = if ieee { "" } else { t.ct } + if ja or ieee { "" } else { "\u{a0}" }
      if it.supplement == none { it } // lượt hai của dòng dưới: Typst tự tính số ở đúng chỗ của công thức
      else if type(e.numbering) == function { link(e.location(), ten) + ref(it.target, supplement: none) }
      else { link(e.location(), ten + numbering(if e.numbering == none { "(1)" } else { e.numbering }, ..counter(math.equation).at(e.location()))) }
    } else if e.func() == figure and it.supplement == [] and e.kind != "bib" { ref(it.target) } else { it }
  }
  show outline.entry: it => if not luan { it } else { let l = it.element.location(); let dam = it.level == 1 and it.element.func() == heading; block(above: (1.15 * gian - .655 + if dam { .35 } else { 0 }) * 1em, link(l, text(fill: black, weight: if dam { "bold" } else { "regular" }, it.indented(it.prefix(), it.body() + box(width: 1fr, inset: (x: .4em), it.fill) + so-trang(l))))) }
  show: bib-init.with(..if trich == "mu" { (bib-cite: ("", x => super(str(x.at(2)) + ")"), "", "")) }) // trich: "" theo bố cục, "ieee", "apa", hoặc "mu" là số nhỏ phía trên ¹⁾
  cau-hinh.update((lang: lang, ngoai: ngoai, noibo: noibo, hai: hai, ieee: ieee, tk-ieee: trich == "ieee" or trich == "" and ieee, trich: trich, isscc: false, luan: luan, muc-luc: muc-luc, ds-hinh: ds-hinh, to: to, goth: goth, soat: soat))

  // ---- đầu báo cáo ----
  let dau-trang = if luan and bia { // bìa luận văn: trường, khoa, logo, loại đồ án, tên đề tài, người làm, thời gian
    set par(first-line-indent: 0pt, justify: false, leading: .7em, spacing: 1em); set align(center); set text(13pt, font: goth)
    strong(upper(truong)); if dept != "" { linebreak(); dept }
    v(1fr); if logo != "" { if thieu-hinh(logo) { hinh-thieu(logo) } else { image("/images/" + logo, height: 30mm, fit: "contain") } }
    v(1fr); if subtitle != "" { text(15pt, weight: "bold", upper(subtitle)); v(6mm) }
    text(20pt, weight: "bold", title)
    v(1.4fr); block(grid(columns: (auto, auto), column-gutter: 6mm, row-gutter: 4mm, align: left, ..((t.sv, author), (t.mssv, mssv), (t.gvhd, gvhd)).filter(x => x.at(1) != "").map(((a, b)) => (a + if ja { "" } else { ":" }, strong(b))).flatten()))
    v(1.6fr); (id, date).filter(x => x != "").join(h(1.5em)); pagebreak()
  } else {
    set par(first-line-indent: 0pt, justify: false)
    let o = (x, n) => table(columns: 18mm, rows: (5.5mm, 14mm), align: center + horizon, inset: 1pt, stroke: .5pt, text(8pt, font: goth, x), text(9pt, n))
    let dau = if khung { grid(columns: 3, o(t.duyet, duyet), o(t.kiem, kiem), o(t.lap, author)) }
    if bia { v(35mm) }
    if khung { align(right, dau); v(2mm) }
    if bia { v(25mm) }
    align(center, stack(spacing: 4mm,
      if bia and mat != "" { text(11pt, font: goth, weight: "bold", fill: rgb("#b91c1c"), mat) },
      { set text(if ieee { 24pt } else if bia { 22pt } else { 17pt }, font: goth, weight: if ieee { "regular" } else { "bold" }); par(leading: if ja { .65em } else { .5em }, title) }, // đặt cỡ chữ trước để leading tính theo cỡ này
      if subtitle != "" { text(12pt, font: goth, subtitle) },
    ))
    v(if bia { 12mm } else { 1mm })
    if ieee { align(center, { v(1.5mm); text(11pt, author); if dept != "" { linebreak(); text(9pt, style: "italic", dept) }; if id + date != "" { linebreak(); text(8.5pt, (id, date).filter(x => x != "").join(h(1.2em))) } }) } else { align(center, text(10.5pt, (id, date, dept, author).filter(x => x != "").join(if bia { linebreak() } else { h(1.2em) }))) }
    if lich-su.len() > 0 {
      v(if bia { 25mm } else { 2mm })
      text(9pt, font: goth, weight: "bold", t.lichsu); v(-1.5mm)
      set text(9pt)
      table(columns: (auto, auto, 1fr, auto), stroke: .4pt, inset: 5pt, align: left + horizon,
        table.header(..t.cot.map(c => text(font: goth, weight: "bold", c))), ..lich-su.flatten())
    }
    if bia { pagebreak() }
  }
  // phần tiêu đề cũng là khối trôi, đứng đầu hàng, để hình float: true không nhảy lên trên nó. Bìa và bảng sửa đổi quá dài thì để trong dòng chảy vì phải ngắt trang được
  if hai or not bia and lich-su.len() < 12 { place(top + center, scope: "parent", float: true, clearance: 7mm, block(width: 100%, align(left, dau-trang))) } else { dau-trang }
  {
    set par(first-line-indent: 0pt, justify: false)
    if muc-luc and not luan { context if query(heading.where(outlined: true)).len() > 0 { outline(title: t.muc-luc, depth: 3, indent: 1em); if not bia { v(2mm) } }; if bia { pagebreak(weak: true) } }
  }
  body
  if soat { soat-rong(if ieee { (210mm - 2 * 14.3mm - 4.3mm) / 2 } else if hai { (210mm - 2 * 18mm - 7mm) / 2 } else if luan { (210 - le.at(0) - le.at(1)) * 1mm } else { 210mm - 2 * 24mm }) }
}

// ---- lệnh cho người viết ----
// Hình: tự co vừa trang. w: tỉ lệ bề ngang (vd 60%), h: cao tối đa, float: true cho hình trôi lên đầu hoặc cuối trang, wide: true cho hình chạy ngang cả 2 cột, sup: true cho hình phụ S1–S3 của bản thảo ISSCC
#let fig(file, caption, w: auto, h: 95mm, float: false, wide: false, sup: false) = figure(
  layout(cho => {
    if thieu-hinh(file) { return hinh-thieu(file) }
    let p = "/images/" + file
    let m = measure(image(p))
    let k = if cau-hinh.get().isscc { calc.min(cho.width / m.width, cho.height / m.height) } else if w == auto { calc.min(1, cho.width / m.width, h.to-absolute() / m.height) } else { w * cho.width / m.width }
    align(center, image(p, width: m.width * k))
  }), caption: caption, kind: image, placement: if float or wide { auto } else { none }, scope: if wide { "parent" } else { "column" }, ..if sup { (supplement: [S]) })

// Nhiều hình đặt cạnh nhau, tự ghi (a) (b): #figs(("a.svg", [chữ]), ("b.svg", [chữ]), [Chú thích chung]). Hình có thể chỉ ghi tên file
#let figs(..ds, cols: auto, w: 100%, h: 95mm, float: false, wide: false, sup: false) = {
  let ds = ds.pos(); let chung = if ds.len() > 0 and type(ds.last()) == content { ds.pop() } else { [] }
  let hinh = ds.map(x => if type(x) == array { (x.first(), x.at(1, default: none)) } else { (x, none) }); let n = hinh.len()
  let cot = if cols != auto { calc.max(1, cols) } else if n <= 3 { calc.max(1, n) } else if n == 4 { 2 } else { 3 }
  figure(layout(cho => {
    let c = cau-hinh.get(); let isscc = c.isscc; let ho = 5mm
    set text(size: if isscc or c.hai { 8pt } else if c.at("to", default: false) { 11pt } else { 9pt }, ..if "goth" in c { (font: c.goth) })
    let rong = cho.width * (w / 100%); let o = (rong - ho * (cot - 1)) / cot; let hang = hinh.chunks(cot)
    let nhan = (i, chu) => align(center, { numbering("(a)", i + 1); if chu != none [ #chu] })
    let cao = if isscc { calc.max(1pt, (cho.height - hinh.enumerate().map(((i, x)) => measure(nhan(i, x.last()), width: o).height).fold(0pt, calc.max) * hang.len() - 4mm * hang.len()) / hang.len()) } else { h.to-absolute() }
    let ve = file => if thieu-hinh(file) { hinh-thieu(file) } else { let p = "/images/" + file; let m = measure(image(p)); image(p, width: m.width * if isscc { calc.min(o / m.width, cao / m.height) } else { calc.min(1, o / m.width, cao / m.height) }) }
    align(center, grid(columns: (o,) * cot, column-gutter: ho, row-gutter: 2mm, align: center + horizon,
      ..hang.enumerate().map(((r, x)) => { let bu = (none,) * (cot - x.len()); x.map(y => ve(y.first())) + bu + x.enumerate().map(((i, y)) => grid.cell(align: center + top, inset: (bottom: if r + 1 < hang.len() { 2mm } else { 0mm }), nhan(r * cot + i, y.last()))) + bu }).flatten()))
  }), caption: chung, kind: image, placement: if float or wide { auto } else { none }, scope: if wide { "parent" } else { "column" }, ..if sup { (supplement: [S]) })
}

// Dấu của PDF so hai bản, do diff.js sinh ra: chữ thêm màu xanh gạch chân, chữ bỏ màu đỏ gạch ngang; khối thì kẻ vạch bên trái
#let mau-them = rgb("#1d4ed8")
#let mau-bo = rgb("#c01c28")
#let rl-them(body) = text(fill: mau-them, underline(offset: .16em, body))
#let rl-bo(body) = { set math.equation(numbering: none); text(fill: mau-bo, strike(body)) }
#let rl-them-khoi(body) = block(width: 100%, stroke: (left: 2pt + mau-them), inset: (left: 7pt), text(fill: mau-them, body))
#let rl-bo-khoi(body, loai: "") = block(width: 100%, stroke: (left: 2pt + mau-bo), inset: (left: 7pt, y: 2pt), {
  set math.equation(numbering: none); set par(first-line-indent: 0pt); set text(fill: mau-bo)
  if loai != "" { context { let t = chu.at(cau-hinh.get().lang); [#t.at(loai): ] } }; show math.equation: set strike(stroke: 0pt); if loai == "" { body } else { strike(body) }
})
#let rl-doi(loai) = context { let l = cau-hinh.get().lang; rl-them([(] + (vi: (hinh: "hình đã thay", bang: "bảng đã đổi cột"), en: (hinh: "figure replaced", bang: "columns changed"), ja: (hinh: "図を差し替え", bang: "列を変更")).at(l).at(loai) + [)]) }
#let o-dau-doi = x => if x.contains("\u{E020}") or x.contains("\u{E022}") { x.replace(regex("\u{E020}([^\u{E021}]*)\u{E021}"), m => "#text(fill: rgb(\"#1d4ed8\"), underline[#h(0pt)" + m.captures.first() + "])").replace(regex("\u{E022}([^\u{E023}]*)\u{E023}"), m => "#text(fill: rgb(\"#c01c28\"), strike[#h(0pt)" + m.captures.first() + "])") } else { x }

// Bảng: mỗi dòng một hàng, cột cách nhau bằng | (hoặc Tab). Dòng đầu là tiêu đề, trừ khi header: false. header: 2 là tiêu đề hai dòng: ô trống ở dòng một nhập vào ô bên trái, ô trống ở dòng hai nhập vào ô bên trên
// align: "lcr" là căn trái, giữa, phải cho từng cột. mark: true thì ô chỉ ghi kết quả (Đạt, FAIL, 合格, ○…) có màu xanh, vàng, đỏ
#let mau-o(x) = {
  let x = lower(x.replace(regex("[\u{E020}-\u{E023}*_]"), "").trim()); let la = r => x.match(regex("^(" + r + ")$")) != none
  if la("pass(ed)?|ok|go|done|closed|met|green|on track|đạt|xong|xanh|đúng hạn|合格|可|良|済|完了|緑|順調|○|◎|✓|☑") { rgb("#1a7f37") }
  else if la("fail(ed)?|ng|nok|no-?go|not met|red|late|blocked|không đạt|đỏ|trễ|不合格|不可|否|赤|遅れ|×|✗") { rgb("#b42318") }
  else if la("tbd|tba|open|conditional|yellow|amber|at risk|in progress|not tested|chưa đo|chưa xong|đang làm|có điều kiện|vàng|có rủi ro|条件付き|条件付き合格|未|未測定|対応中|黄|注意|△") { rgb("#b45309") }
}
// Hình nhỏ đặt trong dòng hoặc trong ô bảng
#let img(file, h: 15mm, w: auto) = if thieu-hinh(file) { box(width: 30mm, hinh-thieu(file)) } else { box(baseline: 30%, image("/images/" + file, height: h, width: w, fit: "contain")) }
#let lenh-o = (boxed: boxed, img: img) // lệnh của tool dùng được trong ô bảng; thêm ở đây thì thêm cả ở baiThuO (explain.js)
#let tbl(caption, data, cols: auto, header: true, wide: false, align: auto, mark: false) = {
  let nguon = data.text.replace(regex("(`[^`\n]*`)|[ \t]*<[bB][rR][ \t]*/?>[ \t]*"), m => if m.captures.first() != none { m.captures.first() } else { " \\ " }) // <br> trong ô là xuống dòng, trừ khi nằm trong `mã`
  if not nguon.contains("|") and not nguon.contains("\t") { nguon = nguon.replace("｜", "|") } // gạch đứng full-width do IME
  let hang = nguon.split("\n").filter(r => r.trim() != "").enumerate().filter(((i, r)) => i != 1 or header in (false, 0) or r.trim().match(regex("^[\s|:\-]*--[\s|:\-]*$")) == none).map(x => x.last()) // dòng kẻ kiểu markdown |---|---| ngay dưới tiêu đề
  let hai-dau = r => r.starts-with("|") and r.trim(" ").ends-with("|") and r.trim(" ").len() > 1
  let md = hang.len() > 0 and hai-dau(hang.first()) and hang.all(r => r.starts-with("|")) // cả bảng viết kiểu markdown | a | b |. Còn lại, | ở đầu nghĩa là ô đầu để trống
  hang = hang.map(r => {
      let r = r.replace("\\|", "\u{E000}")
      if md { r = r.trim(" ").slice(1); if r.ends-with("|") { r = r.slice(0, -1) } }
      r.split(regex("[|\t]")).map(c => c.trim().replace("\u{E000}", "|"))
    })
  let n = calc.max(1, ..hang.map(r => { let k = r.len(); while k > 1 and r.at(k - 1) == "" { k -= 1 }; k })) // cột cuối trống ở mọi hàng thì bỏ
  hang = hang.map(r => if r.len() > n { r.slice(0, n) } else { r + ("",) * (n - r.len()) }).map(r => if r.all(c => c == "") { ("~",) + r.slice(1) } else { r }) // hàng trống vẫn cao một dòng
  let dau = calc.min(if type(header) == int { header } else if header { 1 } else { 0 }, hang.len())
  let so = c => {
    let o = hang.slice(dau).map(r => r.at(c).replace(regex("\u{E022}[^\u{E023}]*\u{E023}|[\u{E020}\u{E021}\\\\]"), "").trim().replace(regex("^[*_]+([^*_]+)[*_]+$"), m => m.captures.first())).filter(x => x != "")
    o.len() > 0 and o.all(x => (x.match(regex("^[<>≤≥~≈±+\-−約～]*\s*[\d.,]+")) != none and x.match(regex("[、。，：（]|\d[/:]\d|[\p{Han}\p{Hiragana}\p{Katakana}]{3}")) == none) or x in ("-", "−", "—", "–"))
  }
  let canh = range(n).map(c => if type(align) == str and c < align.len() { (l: left, c: center, r: right).at(align.at(c), default: left) } else if type(align) == array and c < align.len() { align.at(c) } else if type(align) == alignment { align } else if so(c) { right } else { left })
  let co-mau = x => mark and mau-o(x) != none
  let o = x => if x in ("-", "+", "=") { x } else { eval(o-dau-doi(x).replace(regex("^([-+=/]+|\\d+\\.)(\\s)"), m => if m.captures.at(0).ends-with(".") { m.captures.at(0).slice(0, -1) + "\\." } else { m.captures.at(0).clusters().map(k => "\\" + k).join() } + m.captures.at(1)), mode: "markup", scope: lenh-o) } // + - = 1. ở đầu ô là chữ, không phải gạch đầu dòng
  // Ô tiêu đề: (chữ, cột, dòng, rộng mấy cột, cao mấy dòng). Hai dòng thì gộp ô trống
  let o-dau = if dau != 2 { hang.slice(0, dau).enumerate().map(((y, r)) => r.enumerate().map(((x, c)) => (c, x, y, 1, 1))).flatten().chunks(5) } else {
    let ra = (); let x = 0
    while x < n {
      let k = 1; if hang.at(0).at(x) not in ("", "~") { while x + k < n and hang.at(0).at(x + k) == "" { k += 1 } }
      let cao = if k == 1 and hang.at(1).at(x) in ("", "~") { 2 } else { 1 }
      ra.push((hang.at(0).at(x), x, 0, k, cao)); if cao == 1 { for i in range(x, x + k) { ra.push((hang.at(1).at(i), i, 1, 1, 1)) } }
      x += k
    }
    ra
  }
  let nhom = if dau == 2 { o-dau.filter(o => o.at(3) > 1).map(o => range(o.at(1), o.at(1) + o.at(3))).flatten() } else { () } // các cột nằm dưới một ô gộp
  let ke = (x, y) => (top: if y == 0 { .9pt } else if y == dau { .5pt } else if y < dau { if x in nhom { .4pt } else { 0pt } } else { .25pt + luma(190) }, bottom: if y == hang.len() - 1 { .9pt } else { 0pt })
  let than = (co, le, cot) => { set text(co); table(columns: cot, align: (x, y) => canh.at(x) + horizon, inset: (x: le, y: if le < 5pt { 3pt } else { 4.5pt }), stroke: ke,
    ..if dau > 0 { (table.header(..o-dau.map(((c, x, y, rong, cao)) => table.cell(x: x, y: y, colspan: rong, rowspan: cao, align: if rong > 1 { center + horizon } else { auto }, strong(o(c))))),) },
    ..hang.slice(dau).flatten().map(x => if co-mau(x) { let m = mau-o(x); table.cell(fill: m.lighten(88%), text(fill: m, strong(o(x)))) } else { o(x) })) }
  // Typst chia đều các cột khi thiếu chỗ, nên chữ dài chờm sang cột bên. Ở đây cột nào cũng rộng ít nhất bằng chữ dài nhất của nó. Vẫn không đủ thì bớt lề rồi thu nhỏ chữ, tới 65%
  let vua-khung = (co, le, rong) => {
    let ds = range(n).map(c => o-dau.filter(o => o.at(1) == c and o.at(3) == 1).map(o => (o.at(0), true)) + hang.slice(dau).map(r => (r.at(c), co-mau(r.at(c)))))
    let do = (x, dam) => measure(text(co, if dam { strong(o(x)) } else { o(x) })).width
    let tron = (t, dam) => if t == "" { 0pt } else { measure(text(co, if dam { strong(t) } else { t })).width } // chữ không qua eval: nửa câu có dấu * hay ngoặc lẻ thì eval sẽ báo lỗi
    let tu-dai = (x, dam) => { // chữ dài nhất không ngắt được: một công thức cùng chữ dính với nó, một từ, hay một chữ Nhật
      let toan = not x.contains("\\$") and not x.contains("`") and calc.even(x.matches("$").len()); let cjk = "\\p{Han}\\p{Hiragana}\\p{Katakana}"; let x = x.replace(regex("[\u{E020}-\u{E023}]"), ""); let bo = regex("#link\\(\"[^\"]*\"\\)|#\\w+(\\([^)\\s]*\\))?|[\\\\*\\[\\]]")
      let kq = if toan { x.matches(regex("([^\\s$" + cjk + "]*)(\\$[^$]*\\$)([^\\s$" + cjk + "]*)")).map(m => { let (a, b, c) = m.captures; tron(a.replace(bo, ""), dam) + measure(text(co, eval(b, mode: "markup", scope: lenh-o))).width + tron(c.replace(bo, ""), dam) }) } else { () }
      let tu = (if toan { x.replace(regex("\\$[^$]*\\$"), " ") } else { x }).replace(bo, "").matches(regex("[" + cjk + "]|[^\\s" + cjk + "]+")).map(m => m.text).dedup().sorted(key: t => -t.clusters().len())
      calc.max(0pt, ..kq, ..tu.slice(0, calc.min(3, tu.len())).map(t => tron(t, dam)))
    }
    let it = ds.map(c => calc.max(0pt, ..c.map(((x, dam)) => tu-dai(x, dam)))); let het = ds.map(c => calc.max(0pt, ..c.map(((x, dam)) => do(x, dam)))); het = het.zip(it).map(((a, b)) => calc.max(a, b))
    it = it.map(x => x + .3pt); het = het.map(x => x + .3pt); let can = it.sum(); let cho = le => rong - 2 * le * n
    let k = 1; if can > cho(le) { le = calc.min(le, 3pt); if can > cho(le) { k = calc.max(.65, cho(le) / can) } }
    // Cột ngắn giữ đủ bề rộng, chỉ cột dài bị chặn ở mức tran, như Typst vẫn làm
    let (duoi, tren) = (0pt, calc.max(..het)); let chia = tran => it.zip(het).map(((a, b)) => calc.max(a, calc.min(b, tran)))
    for _ in range(24) { let giua = (duoi + tren) / 2; if chia(giua).sum() * k > cho(le) { tren = giua } else { duoi = giua } }
    (co * k, le, chia(duoi).map(x => x * k + 2 * le), can * k > cho(le) + .5pt)
  }
  figure(kind: table, caption: caption, placement: if wide { auto } else { none }, scope: if wide { "parent" } else { "column" }, context {
    let c = cau-hinh.get(); let hai = c.hai or c.isscc; let co = if hai { 8pt } else if c.at("to", default: false) { 11.5pt } else { 9.5pt }; let le = if hai { 4.5pt } else { 7pt }
    if cols != auto { return than(co, le, cols) }
    layout(cho => std.align(center, if measure(than(co, le, n)).width <= cho.width { than(co, le, n) } else {
      let (co, le, cot, tran) = vua-khung(co, le, cho.width)
      if tran and c.at("soat", default: false) { place(link("rl-bang:" + str(if c.at("luan", default: false) { query(selector(figure.where(kind: table)).before(here())).len() } else { counter(figure.where(kind: table)).get().first() }), box(width: 1pt, height: 1pt))) }
      than(co, le, cot)
    }))
  })
}

// Trang nằm ngang, cho bảng hoặc hình rộng
#let landscape(body) = page(flipped: true, columns: 1, body)

// Kết luận nổi bật: #status("GO")[lý do]. Màu theo chữ: có điều kiện, chưa rõ → vàng; không đạt → đỏ; đạt → xanh
#let status(ket, body) = {
  let co = r => ket.contains(regex("(?i)" + r))
  let mau = if ket.trim() == "" { rgb("#64748b") } else if mau-o(ket) != none { mau-o(ket) } else if co("condition|điều kiện|条件|保留|tbd|未|chưa|\\bnot (yet|tested|done|started|released|applicable)\\b|on.?hold|pending|\\bopen\\b|warning|caution|cảnh báo|要修正|対応中") { rgb("#b45309") } else if co("no.?go|fail|\\bnot\\b|\\bnok\\b|(un|dis)approv|danger|\\bng\\b|reject|không|不|否|中止|khó") { rgb("#b42318") } else if co("\\bgo\\b|\\bok\\b|pass|approv|đạt|duyệt|合格|可|承認|完了|done|closed") { rgb("#1a7f37") } else { rgb("#1d4ed8") }
  block(width: 100%, above: 1.2em, below: 1.2em, breakable: false, stroke: .8pt + mau, grid(columns: (auto, 1fr), fill: (x, _) => if x == 0 { mau } else { mau.lighten(92%) }, inset: (x: 10pt, y: 9pt), align: horizon,
    text(fill: white, size: 1.1em, strong(if ket.trim() == "" { "?" } else { ket })), { set par(first-line-indent: 0pt); body }))
}

// Tóm tắt và từ khoá, đặt ở đầu bài
#let mo-dau(ten, body) = context if cau-hinh.get().isscc { if ten == "tomtat" { tom-tat.update(body) } } else {
  let c = cau-hinh.get(); let t = chu.at(c.lang).at(ten)
  if c.ieee { text(9pt, weight: "bold", block(above: .7em, below: .9em, h(1em) + emph(t) + [—] + body)) }
  else { block(above: 1em, below: 1em, { set par(first-line-indent: 0pt); strong(t); h(1em); body }) }
}
#let abstract(body) = mo-dau("tomtat", body)
#let keywords(body) = mo-dau("tukhoa", body)

// Khung nhấn ý chính
#let note(body) = block(width: 100%, inset: (x: 10pt, y: 9pt), stroke: (left: 3pt + xanh), fill: rgb("#f1f5fd"), above: 1.2em, below: 1.2em, {
  set par(first-line-indent: 0pt); body
})

#let warning(body) = block(width: 100%, inset: (x: 10pt, y: 9pt), stroke: (left: 3pt + rgb("#b45309")), fill: rgb("#fdf4e7"), above: 1.2em, below: 1.2em, {
  set par(first-line-indent: 0pt); context strong(text(fill: rgb("#92400e"), chu.at(cau-hinh.get().lang).canh-bao)); h(.8em); body
})

// Mã nguồn có số và tên, nhắc tới được bằng @: #code([Tên], ```c … ```) <ma-ten>
#let code(caption, body) = figure(std.align(left, body), caption: caption, kind: "ma", supplement: context chu.at(cau-hinh.get().lang).ma)
// Mục không đánh số (Lời cảm ơn, Tóm tắt) và công thức riêng dòng không số
#let unnumbered(body) = heading(level: 1, numbering: none, body)
#let nonum(body) = { set math.equation(numbering: none); body }
#let references = [] // chỗ in danh sách tham khảo, sinh ở model.js đặt lại. Không gọi thì danh sách nằm cuối bài
#let appendix = [] // đứng riêng một dòng thì chuanBi đã đổi, xem so-phu-luc

// Tên cũ (tiếng Nhật), giữ để mở được file viết trước khi đổi tên
#let zu(..a, troi: false) = fig(..a, ..if troi { (float: true) })
#let hyo(..a, tieu-de: true) = tbl(..a, ..if not tieu-de { (header: false) })
#let youten = note

// ---- mục tham khảo không phải BibTeX ----
#let tk-noibo(label, title, author: "", no: "", url: "", date: "") = bib-item(label: label, author: author, year: "", context {
  let c = cau-hinh.final(); let t = chu.at(c.lang)
  let ten = if c.lang == "ja" [「#title」] else ["#title"]
  if c.tk-ieee { return [#if author != "" [#author, ]"#title," #((no, t.noibo, date).filter(x => x != "").join(", "))#if url != "" and not c.ngoai [ \[#link(url, t.link)\]].] }
  let phan = (ten,)
  if no != "" { phan.push([#no]) }
  phan.push(t.noibo)
  if author != "" [#author: ]
  phan.join(", "); if date != "" [ (#date)]
  if url != "" and not c.ngoai [ \[#link(url, t.link)\]]
  [.]
})
#let tk-web(label, title, author: "", url: "", date: "") = bib-item(label: label, author: author, year: "", context {
  let c = cau-hinh.final(); let t = chu.at(c.lang); let kin = c.ngoai and la-noi-bo(url, c.noibo); let url = if kin { "" } else { url }
  if c.tk-ieee { return [#if author != "" [#author, ]"#title#if kin [,] else [.]"#if kin [ #t.noibo]#if url != "" [ #link(url)]#if date != "" [ (#t.xem #date)].] }
  if author != "" [#author: ]
  if c.lang == "ja" [「#title」] else ["#title"]
  if kin [, #t.noibo]
  if url != "" [, #link(url)]
  if date != "" [ (#t.xem: #date)]
  [.]
})
#let danh-sach(..muc) = context {
  // Tên tài liệu tiếng Anh trong report tiếng Nhật: ngoặc kép lấy từ font Latin, không thì hở như chữ full-width
  show regex("[\"“][^\"“”\\p{Han}\\p{Hiragana}\\p{Katakana}]+[\"”]|[A-Za-z]['’][a-z]"): it => {
    let chu = it.text.replace(regex("^\""), "“").replace(regex("\"$"), "”").replace("'", "’") // luật regex làm mất ngoặc cong tự động
    context if cau-hinh.get().lang == "ja" and text.font.len() == 4 { text(font: (..text.font.slice(2), text.font.at(1)), chu) } else { chu } // 4 font: xem ghep ở trên
  }
  let c = cau-hinh.final(); let ds = if c.tk-ieee { ieee-list } else { bibliography-list }
  show: x => if c.hai { set text(8pt); x } else { x }
  ds(title: chu.at(c.lang).tltk, leading: if c.ieee { .5em } else if c.hai { .7em } else { 1em }, ..if c.trich == "mu" { (bib-vancouver: "1)") }, ..muc)
}
#let danh-sach-apa(bib) = context { let c = cau-hinh.final(); show: x => if c.hai { set text(8pt); x } else { x }; set par(first-line-indent: 0pt); 
  show regex("\d+(?:st|nd|rd|th) a\.b\.?"): it => "ấn bản " + it.text.find(regex("^\d+")) // bản dịch tiếng Việt của Typst in "2nd a.b"
  show regex("\d{4}[a-z]?, \)"): it => it.text.replace(", ", "") // mục chỉ có năm: Typst in "(2018, )"
  show "technical report No.": "báo cáo số"
  heading(chu.at(c.lang).tltk, numbering: none); set text(lang: "en") if c.lang == "ja" // không thì in (2017年a)
  bibliography(bib, title: none, style: "apa") }
