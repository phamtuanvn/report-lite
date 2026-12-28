# Third-party components

`src/licenses/collect.mjs` collects the full license texts at build time. You can read them in the app (Help, "Third-party licenses" button), and they are included in the Typst folder (.zip) export.

| Component | License | Notes |
|---|---|---|
| Typst, typst.ts | Apache-2.0 | Engine, bundled in the HTML file |
| 418 Rust crates in the engine | MIT, Apache-2.0, BSD, Unicode-3.0 and others | List and texts in `src/licenses/rust.txt`. No license file could be found for 4 crates, so only their name, license type and authors are given |
| CodeMirror 6 | MIT | Text editor |
| MathLive (with the KaTeX fonts) | MIT, OFL | Visual equation editor |
| enja-bib 0.2.0 | MIT | In `src/typ/enja`, modified: auto-jrubby removed, the tieice style prints vol./no., `@x[]` is accepted, `@x[p. 5]` keeps the number and prints [1, p. 5], line spacing of the list can be set, "and others" is understood, and the characters `<` `#` `$` `//` are printed correctly |
| citegeist 0.3.1 | MIT | In `src/typ/citegeist` |
| BIZ UDMincho, BIZ UDGothic | OFL 1.1 | Japanese fonts |
| Arimo | OFL 1.1 | Static instances cut from the Google Fonts variable font |
| Tinos | OFL 1.1 | Same character widths as Times New Roman |
| TeX Gyre Heros Cn | GUST Font License | Same character widths as Arial Narrow |
| TeX Gyre Termes Math | GUST Font License | Times-style equations |
| IBM Plex Serif, IBM Plex Sans | OFL 1.1 | Can be chosen for body text and headings |
| Be Vietnam Pro | OFL 1.1 | Can be chosen for body text and headings |
| Cousine | OFL 1.1 | Code in Vietnamese reports, because DejaVu Sans Mono lacks some accented Vietnamese letters |
| DejaVu Sans Mono | Bitstream Vera, public domain changes | Code in English and Japanese reports |
