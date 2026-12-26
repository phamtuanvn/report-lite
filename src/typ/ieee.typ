// Danh sách tham khảo kiểu IEEE, dựng trên bộ enja (chỉ đổi mục tiếng Anh; mục tiếng Nhật giữ kiểu 電子情報通信学会)
#import "enja/bib-style.typ": set-style
#import "enja/bib-setting-function.typ": author-ja

#let thang = (jan: "Jan.", feb: "Feb.", mar: "Mar.", apr: "Apr.", may: "May", jun: "Jun.", jul: "Jul.", aug: "Aug.", sep: "Sep.", oct: "Oct.", nov: "Nov.", dec: "Dec.")
#let ieee-thang(d, k) = { let x = d.fields.at(k); thang.at(lower(x).slice(0, calc.min(3, x.len())), default: x) }
// Chun-Cheng Liu → C.-C. Liu; quá 6 người thì ghi người đầu và et al.
#let ten(a) = {
  if a.values().sum().contains(regex("[\\p{Han}\\p{Hiragana}\\p{Katakana}]")) { return author-ja(a) }
  let g = a.given.split(regex("\\s+")).filter(x => x != "").map(x => x.split("-").filter(y => y != "").map(y => upper(y.clusters().first()) + ".").join("-")).join(" ")
  (g, a.prefix, a.family, a.suffix).filter(x => x != none and x != "").join(" ")
}
#let ieee-nguoi(d, k) = {
  let ds = d.parsed_names.at(k, default: ()).map(ten)
  if ds.len() > 1 and ds.last() == "others" { return ds.slice(0, -1).join(", ") + " _et al._" }
  if ds.len() > 6 { ds.first() + " _et al._" } else if ds.len() > 2 { ds.slice(0, -1).join(", ") + ", and " + ds.last() } else { ds.join(" and ") }
}
#let kieu = {
  let s = toml("enja/bib-setting-custom/tieice.toml")
  let tr = (truoc: "", ham: "all-return", sau: "", noi: ", ", khi: (), thay: "", het: ".") => (thay, truoc, ham, sau, noi, khi, het)
  let nguoi = tr(ham: "ieee-nguoi"); let nam = tr(); let ten = tr(truoc: "\"", sau: ",\"", noi: " ", het: ".\"")
  let thang = tr(ham: "ieee-thang", noi: " "); let trang = tr(ham: "page-set"); let so = (volume: tr(truoc: "vol. "), number: tr(truoc: "no. "))
  for (loai, m) in s.entry {
    let e = m.en
    for (k, v) in (author: nguoi, title: ten, year: nam) { if k in e { e.insert(k, v) } }
    s.entry.at(loai).insert("en", e)
  }
  s.entry.article.insert("en", (author: nguoi, title: ten, journal: tr(ham: "all-emph"), ..so, pages: trang, month: thang, year: nam, note: tr()))
  let hoi = (author: nguoi, title: ten, booktitle: tr(truoc: "in ", ham: "all-emph"), address: tr(), month: thang, year: nam, pages: trang, note: tr())
  s.entry.inproceedings.insert("en", hoi); s.entry.conference.insert("en", hoi)
  s.entry.book.insert("en", (author: nguoi, title: tr(ham: "all-emph", noi: ". "), volume: tr(truoc: "vol. ", khi: ("title",), thay: ", ", noi: ". "), edition: tr(sau: " ed", khi: ("title", "volume"), thay: ", ", noi: ". ", het: " ed."),
    address: tr(noi: ": "), publisher: tr(), year: nam, note: tr()))
  for (loai, chu) in (phdthesis: "Ph.D. dissertation, ", mastersthesis: "M.S. thesis, ") { s.entry.at(loai).insert("en", (author: nguoi, title: ten, school: tr(truoc: chu), address: tr(), month: thang, year: nam, note: tr())) }
  s.entry.techreport.insert("en", (author: nguoi, title: ten, institution: tr(), address: tr(), number: tr(truoc: "Rep. "), month: thang, year: nam, note: tr()))
  s
}
#let k = set-style(kieu, add-utils: (ieee-thang: ieee-thang, ieee-nguoi: ieee-nguoi))
#let ieee-bib-file = k.bib-file
#let ieee-list = k.bibliography-list
