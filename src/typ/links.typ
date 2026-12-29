// Links in a copy sent outside: both the clickable area and an address printed as text are removed
#let is-internal(url, internal-domains) = { let u = lower(url).trim(); u.starts-with("file:") or u.starts-with("\\\\") or internal-domains.any(m => m != "" and u.contains(lower(m))) }
// replacement: the text printed instead of the address. drop-links: true removes every link to the web and keeps the text (the 2 PDFs submitted to ISSCC)
#let link-style(external, internal-domains, replacement, it, drop-links: false, color: none) = {
  if type(it.dest) != str { return it }
  if external and is-internal(it.dest, internal-domains) { return if it.body.has("text") and is-internal(it.body.text, internal-domains) { replacement } else { it.body } }
  if drop-links { it.body } else if color != none { text(fill: color, it) } else { it }
}

// Only in the preview: a figure or a name that does not exist yet is drawn as a red box instead of stopping the whole report, with a hidden link that missingInText in explain.js reads.
#import "figures.typ": known-figures
#let missing-red = rgb("#c01c28")
#let missing-ref(it) = box(fill: rgb("#fdeaea"), outset: (y: 2pt), link("rl-missing:" + str(it.target), text(fill: missing-red, "@" + str(it.target))))
#let missing-figure(file) = link("rl-figure:" + file, block(width: 100%, height: 28mm, stroke: 1pt + missing-red, fill: rgb("#fdeaea"), align(center + horizon, text(fill: missing-red, file))))
#let is-missing(file) = known-figures != none and file not in known-figures
#let boxed(body) = box(stroke: .5pt, inset: (x: .35em), outset: (y: .3em), $display(body)$) // \boxed of LaTeX. It is here because the equation dialog and the trial of table cells call it too
