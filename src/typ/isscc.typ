// ISSCC manuscript. Dimensions come from the Sample Draft Manuscript and Figure Template of ISSCC 2027:
// Letter paper, Arial Narrow 12 pt, 27.55 pt between lines; figures are gathered on their own pages, 6 slots per page, tables count as figures; no author names.
#import "ieee.typ": ieee-list
#import "links.typ": link-style, missing-ref
#import "enja/bib-setting-custom/bib-setting-tieice.typ": bib-init
#let config = state("rl-config", (:))
#let figure-list = state("rl-isscc-figures", ())
#let abstract-text = state("rl-isscc-abstract", none)
#let is-supplementary(e) = e.supplement == [S] // supplementary figures Fig. S1–S3, only for reviewers
#let any-figure = figure.where(kind: image).or(figure.where(kind: table))
#let figure-number(e) = { let supplementary = is-supplementary(e); "Fig. " + if supplementary { "S" } + str(query(selector(any-figure).before(e.location())).filter(x => is-supplementary(x) == supplementary).len()) }
#let fonts = ("TeX Gyre Heros", "BIZ UDGothic")

// Headings are not printed, but Typst still writes them into the structure tree of the PDF, so the submitted files leave them out. A heading referred to with @ stays, because its name is printed in the text
#let drop-heading(c) = if c.func() != heading { c } else {
  let label = c.at("label", default: none)
  parbreak(); if label != none { context if query(ref.where(target: label)).len() > 0 { c } }
}
// submission: true makes the 2 PDFs to submit: no links at all, because a link can reveal the authors
#let isscc(title: "", external: false, internal-domains: (), submission: false, foreground: none, background: none, preview: false, body) = {
  config.update((lang: "en", external: external, internal-domains: internal-domains, two-column: false, ieee: true, ieee-refs: true, citation-style: "", isscc: true))
  set document(title: title) // no author in the metadata
  set page(width: 612pt, height: 792pt, margin: (left: 83pt, right: 58pt, top: 65.6pt, bottom: 80pt), foreground: foreground, background: background)
  set text(font: fonts, size: 12pt, lang: "en", top-edge: 8.6pt, bottom-edge: "baseline")
  set par(justify: true, leading: 18.95pt, spacing: 18.95pt, first-line-indent: 0pt)
  set heading(numbering: none, outlined: false, bookmarked: false); show heading: none // an ISSCC paper has no headings: they only help the author order ideas in the outline tab and must not end up in the PDF bookmarks
  show link: link-style.with(external, internal-domains, "internal document", drop-links: submission)
  set math.equation(numbering: "(1)"); show math.equation: set text(font: ("TeX Gyre Termes Math", "BIZ UDGothic"))
  show math.equation.where(block: true): set block(above: 18.95pt, below: 18.95pt)
  show raw: set text(font: "DejaVu Sans Mono", size: 9pt)
  let collect(it) = context figure-list.update(a => a + ((body: it.body, caption: if it.caption != none { it.caption.body }, wide: it.scope == "parent", supplementary: is-supplementary(it), is-table: it.kind == table),))
  show figure.where(kind: image): collect
  show figure.where(kind: table): collect
  show ref: it => {
    let e = it.element
    if e == none { if preview { missing-ref(it) } else { it } } else if e.func() == math.equation { link(e.location(), numbering("(1)", ..counter(math.equation).at(e.location()))) }
    else if e.func() == figure and e.kind in (image, table) { link(e.location(), figure-number(e)) }
    else if e.func() == heading { emph(e.body) } else { it }
  }
  show: bib-init // citation numbers [1]
  if submission and body.has("children") { body.children.map(drop-heading).join() } else { body }
}

// Figure pages: a grid of 2 × 3 slots with grey lines, as in the ISSCC template
#let figure-pages(extra) = page(margin: (left: 19pt, right: 24pt, top: 31pt, bottom: 29pt), context {
  set text(size: 8pt, top-edge: "cap-height"); set par(leading: .5em, spacing: .5em, justify: false)
  place(extra)
  let figures = figure-list.final(); let count = (0, 0); let cells = ()
  for h in figures.filter(x => not x.supplementary) + figures.filter(x => x.supplementary) {
    let i = if h.supplementary { 1 } else { 0 }; count.at(i) += 1
    let title = "Fig. " + if h.supplementary { "S" } + str(count.at(i)) + ": "
    let content = if h.is-table { layout(c => { let m = measure(h.body, width: c.width); let k = calc.min(1, c.width / m.width, c.height / m.height); if k < 1 { scale(k * 100%, reflow: true, block(width: m.width, h.body)) } else { h.body } }) } else { h.body }
    cells.push(grid.cell(colspan: if h.wide { 2 } else { 1 }, block(width: 100%, height: 100%, inset: (x: 6pt, top: 4pt, bottom: 7pt), grid(rows: (1fr, auto), row-gutter: 5pt, columns: 1fr, align(center + horizon, content), text(weight: "bold", title + h.caption)))))
  }
  grid(columns: (284pt, 284pt), rows: 243.4pt, stroke: 1.25pt + luma(204), ..cells)
})

// Last page: abstract, references and a checklist. It is not in the 2 files to submit
#let check-page(title, chars, max-chars, abstract-chars, unusual, hype, entries) = page(margin: 54pt, context {
  set text(size: 9.5pt, top-edge: "cap-height"); set par(leading: .6em, spacing: .9em, justify: false)
  let end = query(<rl-text-end>); let page-count = if end.len() > 0 { end.first().location().page() } else { 1 }
  let figures = query(any-figure); let main = figures.filter(x => not is-supplementary(x)); let supplementary = figures.filter(is-supplementary)
  let cited = query(ref).map(r => r.target); let is-cited = x => x.has("label") and x.label in cited
  let uncited = main.filter(x => not is-cited(x)).map(figure-number); let cited-supplementary = supplementary.filter(is-cited).map(figure-number)
  let slots = figures.map(x => if x.scope == "parent" { 2 } else { 1 }).sum(default: 0)
  let title-words = title.split(regex("\\s+")).filter(x => x != "").len(); let reference-count = query(figure.where(kind: "bib")).len()
  let rows = (
    ("Text pages", str(page-count), "5 at most", page-count <= 5), ("Characters in the text (approx.)", str(chars), "under " + max-chars.at(1), chars < max-chars.at(0)),
    ("Words in the title", str(title-words), "12 to 14 at most", title-words <= 14), ("Characters in the abstract (approx.)", str(abstract-chars), "500 at most", abstract-chars <= 500),
    ("Promotional words in title or abstract", if hype.len() > 0 { hype.join(", ") } else { "none" }, "none", hype.len() == 0),
    ("Characters other than Roman and Greek", if unusual != "" { unusual } else { "none" }, "none", unusual == ""),
    ("Main figures, tables included", str(main.len()), "7 at most", main.len() <= 7), ("Main figures not cited in the text", if uncited.len() > 0 { uncited.join(", ") } else { "none" }, "none", uncited.len() == 0),
    ("Supplementary figures", str(supplementary.len()), "3 at most", supplementary.len() <= 3), ("Supplementary figures cited in the text", if cited-supplementary.len() > 0 { cited-supplementary.join(", ") } else { "none" }, "none", cited-supplementary.len() == 0),
    ("Figure slots used", str(slots), "12 at most (2 pages)", slots <= 12), ("References", str(reference-count), "30 at most", reference-count <= 30),
  )
  block(width: 100%, fill: rgb("#fdf3d7"), stroke: .6pt + rgb("#d9b45b"), inset: 8pt, [*Working page. It is not in the two PDF files for submission.*])
  text(12pt, weight: "bold")[Check against the ISSCC 2027 rules]
  table(columns: (1fr, auto, auto, auto), stroke: .4pt + luma(190), inset: 4.5pt, align: (left, left, left, center),
    table.header(..("Item", "Now", "Limit", "").map(strong)), ..rows.map(((a, b, c, d)) => (a, b, c, if d { text(fill: rgb("#1a7f37"), weight: "bold")[OK] } else { text(fill: rgb("#b42318"), weight: "bold")[Check] })).flatten())
  text(8.5pt)[Check by yourself: no names, affiliations, logos or product names anywhere, own work cited in the third person, no patents, no subfigure labels (a), (b), and figures still readable in the ISSCC Figure Density Check.]
  v(4pt); text(12pt, weight: "bold")[Abstract (paste into the submission website)]; parbreak()
  let a = abstract-text.final(); if a == none { text(fill: luma(110))[Write it with \#abstract\[…\].] } else { a }
  if entries.pos().len() > 0 { v(4pt); text(12pt, weight: "bold")[References (enter one by one on the submission website)]; ieee-list(title: none, leading: .5em, ..entries) }
})

// part: "all" shows everything; "text" only the text; "figures" only the figure pages (content is the whole paper, laid out hidden so that the numbers are right)
#let isscc-end(title: "", part: "all", chars: 0, max-chars: (0, ""), abstract-chars: 0, unusual: "", hype: (), content: none, ..entries) = {
  let numbering-pass = place(hide(block(width: 471pt, { show pagebreak: none; content; if part != "all" and entries.pos().len() > 0 { ieee-list(title: none, ..entries) } })))
  if part != "figures" { parbreak(); [\[Placeholder for Acknowledgements\]#metadata(none)<rl-text-end>] }
  if part == "text" { numbering-pass }
  if part == "figures" { figure-pages(numbering-pass) }
  if part == "all" { context if figure-list.final().len() > 0 { figure-pages(none) }; check-page(title, chars, max-chars, abstract-chars, unusual, hype, entries) }
}
