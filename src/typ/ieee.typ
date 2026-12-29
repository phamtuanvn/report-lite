// IEEE reference list built on the enja package (only English entries change; Japanese entries keep the IEICE style)
#import "enja/bib-style.typ": set-style
#import "enja/bib-setting-function.typ": author-ja

#let months = (jan: "Jan.", feb: "Feb.", mar: "Mar.", apr: "Apr.", may: "May", jun: "Jun.", jul: "Jul.", aug: "Aug.", sep: "Sep.", oct: "Oct.", nov: "Nov.", dec: "Dec.")
#let ieee-month(d, k) = { let x = d.fields.at(k); months.at(lower(x).slice(0, calc.min(3, x.len())), default: x) }
// Chun-Cheng Liu → C.-C. Liu; with more than 6 people, the first one and et al.
#let initials(a) = {
  if a.values().sum().contains(regex("[\\p{Han}\\p{Hiragana}\\p{Katakana}]")) { return author-ja(a) }
  let g = a.given.split(regex("\\s+")).filter(x => x != "").map(x => x.split("-").filter(y => y != "").map(y => upper(y.clusters().first()) + ".").join("-")).join(" ")
  (g, a.prefix, a.family, a.suffix).filter(x => x != none and x != "").join(" ")
}
#let ieee-people(d, k) = {
  let names = d.parsed_names.at(k, default: ()).map(initials)
  if names.len() > 1 and names.last() == "others" { return names.slice(0, -1).join(", ") + " _et al._" }
  if names.len() > 6 { names.first() + " _et al._" } else if names.len() > 2 { names.slice(0, -1).join(", ") + ", and " + names.last() } else { names.join(" and ") }
}
#let style = {
  let s = toml("enja/bib-setting-custom/tieice.toml")
  let field = (before: "", function: "all-return", after: "", joint: ", ", unless-key: (), instead: "", last: ".") => (instead, before, function, after, joint, unless-key, last)
  let people = field(function: "ieee-people"); let year = field(); let title = field(before: "\"", after: ",\"", joint: " ", last: ".\"")
  let month = field(function: "ieee-month", joint: " "); let pages = field(function: "page-set"); let numbers = (volume: field(before: "vol. "), number: field(before: "no. "))
  for (entry-type, m) in s.entry {
    let e = m.en
    for (k, v) in (author: people, title: title, year: year) { if k in e { e.insert(k, v) } }
    s.entry.at(entry-type).insert("en", e)
  }
  s.entry.article.insert("en", (author: people, title: title, journal: field(function: "all-emph"), ..numbers, pages: pages, month: month, year: year, note: field()))
  let conference = (author: people, title: title, booktitle: field(before: "in ", function: "all-emph"), address: field(), month: month, year: year, pages: pages, note: field())
  s.entry.inproceedings.insert("en", conference); s.entry.conference.insert("en", conference)
  s.entry.book.insert("en", (author: people, title: field(function: "all-emph", joint: ". "), volume: field(before: "vol. ", unless-key: ("title",), instead: ", ", joint: ". "), edition: field(after: " ed", unless-key: ("title", "volume"), instead: ", ", joint: ". ", last: " ed."),
    address: field(joint: ": "), publisher: field(), year: year, note: field()))
  for (entry-type, prefix) in (phdthesis: "Ph.D. dissertation, ", mastersthesis: "M.S. thesis, ") { s.entry.at(entry-type).insert("en", (author: people, title: title, school: field(before: prefix), address: field(), month: month, year: year, note: field())) }
  s.entry.techreport.insert("en", (author: people, title: title, institution: field(), address: field(), number: field(before: "Rep. "), month: month, year: year, note: field()))
  s
}
#let k = set-style(style, add-utils: (ieee-month: ieee-month, ieee-people: ieee-people))
#let ieee-bib-file = k.bib-file
#let ieee-list = k.bibliography-list
