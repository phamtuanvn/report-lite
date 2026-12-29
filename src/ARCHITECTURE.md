# Kiến trúc Report Lite

Trang này nói mã được chia thế nào, dữ liệu đi đường nào và luật nào giữ nó khỏi rối khi thêm tính năng. Cách dựng, chạy test và việc của từng file nằm ở README.vi.md, mục Dựng lại. Cú pháp bài viết nằm ở `src/ai-guide.md`.

Bảng tầng ở mục 3 được `tests/regression.mjs` đọc và kiểm trong `npm test` (nhóm "tầng của src/js"). Các mục khác là quy ước; chỗ nào có test hay build canh thì ghi ngay tại đó.

## 1. Ràng buộc gốc

- Một file HTML chạy offline, có đủ ba ngôn ngữ giao diện. CSP chặn mọi kết nối mạng, nên wasm, font, mẫu Typst, khung và bài mẫu đều nhúng sẵn: `build.mjs` nén chúng vào các thẻ `<script id="d-…">`, `unpack` / `unpackText` (`engine.js`) mở ra lúc chạy.
- `src/js` là module ES, esbuild gộp thành hai gói: `main.js` cho trang và `worker.js` cho engine. Hai bên chỉ nói chuyện bằng `postMessage`.
- Dàn trang do Typst làm hết. JS sinh ra mã Typst và hiện kết quả, không tự tính layout. Trang xem và PDF dựng từ cùng một nguồn nên giống nhau.
- Tên biến, tên hàm, `id`, `class`, chú thích, tên file và thư mục viết tiếng Anh. Chuỗi giao diện viết tiếng Việt ngay trong mã. Bản tiếng Anh, tiếng Nhật do build thay chuỗi theo `src/i18n/en.txt`, `ja.txt`: mỗi ngôn ngữ thành một bộ mã đã dịch nằm trong cùng file, lúc mở trang chỉ chạy một bộ. Đổi ngôn ngữ là cất bài vào bản nháp rồi tải lại trang.

## 2. Dữ liệu

| Cái gì | Ở đâu | Là gì | Lưu vào file report |
|---|---|---|---|
| `D` | `doc.js` | Bài đang mở: `meta` (thông tin, kiểu trang), `text`, `refs`, `images` | có, nguyên cả `D` |
| `processed` | `doc.js` | Hình đã xử lý cho Typst, tính lại từ `D.images` | không |
| `savedFile`, `dirty` | `main.js` | File đang mở trên đĩa, có thay đổi chưa lưu không | không |
| `prefs` | `main.js` | Cách xem, bảng đang mở và bề rộng của nó, tỉ lệ chia, có lưu kèm chữ và hình không (localStorage `report-lite-view`; tới v0.1.9 là `report-lite-xem`, vẫn đọc được) | không |
| Bản nháp | `drafts.js` | IndexedDB `report-lite`, mỗi cửa sổ một bản, giữ bằng Web Locks | bản sao của `D` |
| Mẫu riêng | `templates.js` | IndexedDB `report-lite-templates` | cùng định dạng file report, thêm trường `template` |
| Font người dùng thêm | `fonts.js` | IndexedDB `report-lite-fonts`: `info` là thông tin Typst đọc được, `data` là cả file | chỉ tên font: `custom:<họ font>` |
| Thư mục dùng lần cuối | `lastdir.js` | IndexedDB `report-lite-last-dir`: `report` cho mở và lưu, `xuat` cho xuất | không |
| Thư mục `.files` | `sidecar.js` | `text.txt` và `figs/` sinh lại mỗi lần lưu, nếu bật. IndexedDB `report-lite-folders` nhớ thư mục đã được phép ghi | bản sao để xem, không đọc ngược |

Luật:

- **Thay cả bài** chỉ qua `load()` trong `main.js`, nơi duy nhất gọi `setReport` (có test). `load` xử lý xong hết hình rồi mới đổi `D` và `processed` trong một nhịp, để chữ của bài này không bao giờ đi với hình của bài kia.
- **Hàm có `await`** rồi mới ghi vào `D` thì nhớ bài lúc bắt đầu và thôi nếu `D` đã khác (xem `addFigures`, `buildOnce`).
- **Đổi chữ** qua ô soạn (`S.insert`, `S.insertBlock`, `S.replace`, `S.set`), không gán thẳng `D.text`: hoàn tác và vị trí gạch lỗi bám theo ô soạn. Hoàn tác chỉ có cho chữ, không có cho thông tin, hình và tài liệu tham khảo.
- **Đổi phần khác của `D`** xong thì gọi `onChanged()`: đánh dấu chưa lưu, hẹn dựng, hẹn ghi nháp.
- **Đổi một hình** thì gán đối tượng mới vào `D.images[tên]`, không sửa tại chỗ (bản nháp nhận ra hình mới theo đối tượng), và cập nhật `processed` cùng lúc.
- **File ↔ `D`** chỉ qua `parseFile` / `serialize` (`model.js`). `parseFile` kiểm file hỏng và điền giá trị thiếu. Tên trường trong file trùng tên trong mã; đã phát hành thì không đổi nữa. `fileformat.js` lo chỗ khác nhau: vài mảng ghi ra thành đối tượng, file v0.1.0 còn tên tiếng Việt (có test). Trường thêm sau v0.1.8 vào `META` thì ghi cả vào `LATER`, để file không dùng tới nó không đổi. Đổi định dạng thì vẫn phải đọc được file cũ; chỉ tăng `FORMAT_VERSION` khi bản tool cũ không được phép mở file mới.
- **Không đổi tên** kho `nhap` và khoá `cuoi`, `nhap/…`, `hinh/…` trong IndexedDB. Đổi là mất bản nháp của người đang dùng.

## 3. Tầng

Mỗi file trong `src/js` thuộc một tầng và chỉ import file **cùng tầng hoặc tầng thấp hơn**. File mới phải thêm vào bảng này, không thêm thì test trượt.

| Tầng | File | Được làm | Không được làm |
|---|---|---|---|
| 1. Thuần | `scan` `explain` `fileformat` `latex` `symbols` `model` `ai` `diff` `pages` `photo` `review` `suggest` `sync` `table` `zip` | Tính từ đầu vào ra kết quả. Chạy được trong Node | Đụng trang, kho lưu, bài đang mở |
| 2. Công cụ | `dom` `svg` `figures` `engine` `worker` `drafts` `templates` `sidecar` `lastdir` `fonts` `combo` `editor` `equation` `preview` `wordpaste` | Dùng trình duyệt: worker, IndexedDB, canvas, dựng phần tử | Đọc `D`. Cần gì thì nhận qua tham số |
| 3. Bài đang mở | `doc` `references` `panels` `aitab` `newreport` `compare` `reviewtab` `main` | Đọc và sửa `D`, nối các phần lại | |

Tại sao: tầng 1 là phần khó viết đúng (quét nguồn, đổi LaTeX, sinh mã Typst, dịch lỗi). Tách khỏi giao diện thì thử được bằng `node tests/regression.mjs pure`, không cần dựng và không cần Chrome.

Tầng 2 không gọi ngược lên `main.js` mà nhận hàm lúc tạo: `createEditor(…, { onChange, onDrop, onPaste })`, `createPreview`, `createEngine`, `createDrafts`, `createEquationDialog`. Vài file tầng 3 cũng nhận hàm như vậy (`createPanels`, `createAiTab`, `attachRefDialogs`, `openNewDialog`) để không phải import `main.js`; không file nào import `main.js`.

## 4. Từ lúc gõ tới lúc thấy trang

```
gõ (editor.js) → D.text, onChanged() (main.js) → E.schedule (engine.js, chờ ngừng gõ)
  → buildOnce (main.js) → TL.generate (model.js): prepare (scan.js) sửa chỗ hay vấp, ghép main.typ
  → worker.js: Typst dựng, vẽ SVG → pages.js: tách trang, băm từng trang
  → preview.js: chỉ thay trang có mã khác, vẽ trang ở gần ra canvas
lỗi: worker trả vị trí trong main.typ → translateError (model.js) đổi về vị trí trong bài và dịch câu lỗi → gạch trong ô soạn
```

- `prepare` được phép đổi chữ người dùng gõ (ví dụ `~5` thành `\~5`), nhưng phải trả hàm `toSource` để đổi vị trí ngược lại. Thêm một chỗ tự sửa thì thêm vào `edits`, hoặc thay 1 ký tự bằng 1 ký tự.
- Mã đọc bài viết (tìm nhãn, trích dẫn, mục) đi qua `scanSource` (`scan.js`) để bỏ qua chú thích, mã và công thức, không dùng regex thẳng lên `D.text`.
- `engine.js` chỉ gửi file đã đổi sang worker. Đường dẫn bên trong Typst: `/main.typ`, `/refs.bib`, `/images/<tên hình>`, cùng các file của `src/typ` nằm ngay ở gốc.
- Đợt review nằm trong file, ở trường `review`: bản gốc và góp ý (mô tả ở đầu `review.js`). Trường này bỏ đi khi kết thúc review hoặc lưu làm mẫu. Ai thay hay xoá hình trong `D.images` thì gọi `keepFigure` trước, để bản gốc còn hình cũ.
- So hai bản (tab Review): ô soạn dùng `@codemirror/merge` để nhận hoặc bỏ từng chỗ. PDF đánh dấu đi đường khác: `mergeReports` (`diff.js`) trộn hai bản thành một bài có lệnh `rl-added`, `rl-removed` của `template.typ`, rồi dựng như bài thường. Dựng không được thì `mergeRoughly` chỉ kẻ vạch cạnh đoạn đã đổi.
- Luận văn (`layout: 'thesis'`): `prepare` chèn `#start-body` trước chương đầu (mục lục, danh mục, đổi trang i ii iii sang 1 2 3) và `#references` trước `#appendix`. Số "2.1" do `by-chapter` trong `template.typ` tính tại chỗ đặt hình.
- Tham khảo: thường dựng bằng `enja`, danh sách là lệnh trong `main.typ`. Riêng APA dùng bộ có sẵn của Typst, nên mọi mục đi vào `/refs.bib` (`apaEntry` trong `model.js`).
- Xuất PDF đi cùng đường, với `/pdf.typ` và tuỳ chọn của `generate`: `external` (bỏ link nội bộ, `links.typ`), `part` (2 PDF nộp ISSCC).
- SVG đưa vào trang phải bỏ mã chạy được: `clean` trong `pages.js`, `renderTrial` trong `main.js`, `importSVG` trong `svg.js`.

### Chỗ trông lạ mà có lý do

- **Trang xem có canvas nằm dưới SVG:** Chrome vẽ SVG bằng card màn hình thì chữ nhỏ bị răng cưa. Canvas vẽ bằng CPU từ chính SVG đó mới là hình nhìn thấy; SVG còn lại chữ trong suốt để bôi đen, link, nhấp đúp. Phóng quá to thì bỏ canvas, để SVG hiện.
- **Cuộn hai bên theo nhau (`sync.js`)** khớp chữ trên trang với chữ trong bài, vì typst.ts không cho biết chữ nào từ đâu ra. Chữ có hai chỗ giống nhau thì bỏ qua.
- **Hai engine cùng chạy trong vài giây:** typst.ts bản web không có cách dọn bộ nhớ đệm, càng dựng càng chậm và tốn RAM. `renew()` mở engine dự bị ở nền, dựng nóng rồi mới tráo.
- **`sent` trong `pages.js`** nhớ nét chữ đã gửi theo đời worker, nên engine dự bị dựng nóng với `have: null` (chỉ soát lỗi, không vẽ) để không đánh dấu nhầm là đã gửi.
- **`currentScript` giả trong `build.mjs`:** MathLive đòi biết URL của chính nó, file HTML đơn thì không có.
- **`src/typ/enja`, `src/typ/citegeist`** là mã của người khác, xem `THIRD-PARTY.md`.

## 5. Muốn thêm thì sửa ở đâu

- **Chữ giao diện:** viết tiếng Việt trong `src/js` hay `src/index.html`, thêm bản dịch vào `src/i18n/en.txt` và `ja.txt` (`[js]` hoặc `[html]`). Thiếu hoặc thừa mục thì build dừng.
- **File JS mới:** tên chỉ gồm chữ, số, gạch dưới. Có gạch ngang thì bước dịch của `build.mjs` bỏ qua file đó. Thêm vào bảng tầng ở trên và bảng trong README.
- **Trường trong thông tin report:** giá trị mặc định ở `META()` (`model.js`), ô có `name` trùng tên trường trong `#f-info` (`src/index.html`), truyền qua `generate` (`model.js`), nhận ở `report` (`template.typ`). `panels.js` tự đọc và ghi các ô theo `name`.
- **Lệnh Typst cho người viết:** định nghĩa trong `template.typ`, gợi ý ở `commands` (`main.js`), tuỳ chọn trong ngoặc ở `OPTIONS` (`suggest.js`), danh sách nhận `＃` full-width trong `prepare` (`scan.js`, có test so với `commands`), `src/ai-guide.md`, ba trang `src/i18n/help.*.html`. Chữ của lệnh không được tính vào giới hạn ISSCC thì sửa thêm `countChars` (`scan.js`).
- **Khung có sẵn:** các file `<số>-<tên>.<ja|en|vi>.txt` trong `src/templates`, không phải sửa mã. Bản `en` bắt buộc phải có, vì ngôn ngữ nào thiếu thì dùng bản đó. Các dòng `#` ở đầu file giải thích trong `build.mjs`, sai dạng thì build dừng.
- **Hình và tên chưa có:** chỉ trang xem trước (`preview: true`) mới vẽ khung đỏ. `generate` thay `figures.typ` bằng danh sách hình đang có, `links.typ` đặt link `rl-figure:`, `rl-missing:`, `missingInText` (`explain.js`) đọc lại thành lỗi có vị trí và chặn xuất.
- **Loại hình:** `addFigures` (`main.js`), `accept` của `#i-figure` (`src/index.html`), `processFigure` và `figureURL` (`figures.js`).
- **Ngôn ngữ của report:** `today` (`model.js`), `FIRST_ENTRY` và `CAPTION` (`doc.js`), bảng `labels` (`template.typ`), các ô chọn ngôn ngữ trong `src/index.html`, khung trong `src/templates` và mẫu tên file mà `build.mjs` nhận.
- **Ngôn ngữ giao diện:** `src/i18n/<mã>.txt`, `help.<mã>.html`, mã trong `LANGS` (`build.mjs`), một `option` của `#ui-lang` (`src/index.html`).
- **Font chọn được cho report:** file tĩnh trong `src/fonts` (Typst không dùng được font biến thiên), `FONT` (`model.js`), `font-stack` (`template.typ`), `option` của `bodyFont`, `headingFont` (`src/index.html`), danh sách font trong README của zip (`main.js`). Thử đủ dấu tiếng Việt và chữ Hy Lạp. Thêm tên vào cả `BUILT_IN` (`model.js`), để người dùng không thêm trùng.
- **Font người dùng tự thêm:** `CUSTOM_FONTS` (`model.js`) giữ những font trình duyệt này đang có, `generate` đưa thông tin của chúng vào `custom-fonts` (`template.typ`). Font thiếu thì `generate` thay bằng font mặc định, `missingFonts` báo, còn tên trong report giữ nguyên. Typst chỉ nhận font lúc khởi động nên thêm hay xoá font là mở lại engine.
- **Font, gói npm, đổi bản typst.ts:** khai giấy phép trong `src/licenses` (README.vi.md, mục Dựng lại). Thiếu thì build dừng.

Sửa lỗi: thêm nhóm vào `tests/regression.mjs` và xem nó hỏng trên bản cũ trước, rồi mới sửa. Tính năng thì thử trong `tests/run.mjs` hoặc `tests/regression.mjs`; cả hai chạy trên bản Việt và bản Anh.
