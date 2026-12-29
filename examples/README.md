# Examples

Open a `.report.json` file with the Open button in Report Lite, or view the PDF.

| Report | Language and layout | What it shows |
|---|---|---|
| `cheatsheet` ([en](cheatsheet.en.pdf), [ja](cheatsheet.ja.pdf), [vi](cheatsheet.vi.pdf)) | Two columns, 2 pages | The syntax, equations and shortcuts, to print or keep open while writing |
| `rc-filter` ([en](rc-filter.en.pdf), [ja](rc-filter.ja.pdf), [vi](rc-filter.vi.pdf)) | One column | A short report with figures, a table, equations, cross-references, an approval box and a revision history |
| [`failure-analysis.ja`](failure-analysis.ja.pdf) | Japanese, one column | A failure report with a conclusion box, a diagonal 執筆中 (draft) stamp and a 承認・確認・作成 approval box. The failure and all the data are made up |
| [`ldo-sky130.en`](ldo-sky130.en.pdf) | English, one column, 18 pages | A long report with contents, 13 figures and many tables and equations |
| [`ktc-noise.vi`](ktc-noise.vi.pdf) | Vietnamese, two columns | IEEE style, with figures, tables and equations that fit one column |

To rebuild the PDFs and images, run `npm run build && node examples/build.mjs [report name]`. You need Chrome. `node examples/demo.mjs` records the animation in the main README, and also needs ffmpeg.

## License

`ldo-sky130.en` and `ktc-noise.vi`, including the text, figures, PDFs and page images, come from [AMS Blog](https://ams-blog.com/). They are under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/), not the license of the source code.
