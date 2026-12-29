# Report Lite

**English** | [日本語](README.ja.md) | [Tiếng Việt](README.vi.md)

Write technical reports as plain text and get a PDF with a fixed layout. It is a single HTML file that runs offline in Chrome or Edge, with nothing to install.

**[Try it in your browser](https://phamtuanvn.github.io/report-lite/)** (about 27 MB on first load) or [download the file](../../releases/latest).

![Report Lite: type text, drop in a figure, paste a table from Excel, refer to them and export the PDF](examples/images/demo.gif)

| One column with contents | Two columns, IEEE style | Failure report in Japanese |
|---|---|---|
| [![LDO report](examples/images/ldo-sky130.en.png)](examples/ldo-sky130.en.pdf) | [![kT/C noise report](examples/images/ktc-noise.vi.png)](examples/ktc-noise.vi.pdf) | [![Failure report](examples/images/failure-analysis.ja.png)](examples/failure-analysis.ja.pdf) |

A short example in English: [`rc-filter.en.pdf`](examples/rc-filter.en.pdf). All examples, with files you can open in the app, are in [`examples/`](examples/).

Cheat sheet, 2 pages: [`cheatsheet.en.pdf`](examples/cheatsheet.en.pdf).

**To use it:** download `report-lite.html` from [Releases](../../releases/latest) and open it in Chrome or Edge. The interface is in English, Japanese and Vietnamese: it starts in your browser's language, and you can switch at the top right. A sample report is open when you start, and the Help tab lists the commands.

## Features

- Type on the left. The A4 page on the right matches the PDF. Figures, tables, equations, sections and references are numbered for you.
- Drag SVG, PNG or JPG files into the report. Drop a file with the same name again to update the figure.
- Type equations directly, build them in a visual editor, or paste LaTeX (Ctrl+M).
- Cite BibTeX entries, web pages and internal documents (SharePoint links, network drives, report numbers). Styles: IEEE, APA 7, superscript numbers.
- Click New to start from a template: evaluation, design, feasibility study, failure analysis, design review, technical survey, 8D, meeting minutes, weekly report, trip report, memo, lab report, course project, homework or two-column paper. You can also save your own templates and share them as `.template.json` files.
- Choose from six built-in font families, or add your own TTF, OTF or TTC files. Fonts you add stay in your browser and are not saved in the report file.
- Write reports in English, Japanese or Vietnamese. Two-column English and Vietnamese reports follow the IEEE journal style, and Japanese ones follow the style of Japanese academic societies.
- Write a thesis: cover page, roman numerals before the first chapter, lists of figures and tables, numbering by chapter (Figure 2.1), your own margins, font size and line spacing. Check your university's rules before you submit.
- Prepare ISSCC manuscripts under the 2027 rules, with a page that checks the limits and an export of the two PDFs to submit. Always check the official rules before you submit.
- Work with any AI chat: the AI tab writes a prompt that explains the syntax, then converts the Markdown or LaTeX answer you paste back. The app itself never calls an AI service.
- Add an approval box, revision history, headers and footers, a diagonal stamp such as DRAFT, a watermark or a copyright line.
- Review inside the file: a reviewer edits and comments, then the author accepts or rejects each change and replies.
- Compare the report with an older file, accept or reject each change in a copy someone sent back, and export a PDF with the changes marked.
- Save everything, text and figures, in one `.report.json` file. Export a PDF, a PDF for external readers with internal links removed, or a Typst folder.

## Privacy

The HTML file has a content security policy that blocks all network connections. The online version is the same file: your report stays in your browser, and GitHub only sees that you opened the page. Drafts are saved automatically in your browser (IndexedDB) on the computer you are using, and so are your own templates. On a shared computer, click New in every window before you leave to replace the draft. If the app says there are other drafts, open another window and do the same for each one. Delete your own templates from the New dialog.

## Build from source

You need Node.js, and Chrome for the tests.

```
npm install
npm run build     # writes dist/report-lite.html
npm test          # builds, then runs all tests in Chrome
```

The page layout is in `src/typ/template.typ`. The [Vietnamese README](README.vi.md) lists what each file does, and [`src/ARCHITECTURE.md`](src/ARCHITECTURE.md) describes the structure. Names and comments in the code are in English; these two documents are in Vietnamese.

## License

The source code is under the [MIT License](LICENSE). The bundled engine, libraries and fonts keep their own licenses, listed in [THIRD-PARTY.md](THIRD-PARTY.md); the full texts are in the app under Help. The examples `ldo-sky130.en` and `ktc-noise.vi`, including their figures, PDFs and page images, come from [AMS Blog](https://ams-blog.com/) and are under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). The reports you write are yours.
