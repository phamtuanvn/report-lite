# Report Lite

[English](README.md) | [日本語](README.ja.md) | **Tiếng Việt**

Viết báo cáo kỹ thuật bằng text, layout cố định, ra PDF. Một file HTML, chạy offline trong Chrome hoặc Edge, không cần cài gì.

**[Dùng thử ngay trên trình duyệt](https://phamtuanvn.github.io/report-lite/)** (lần đầu tải khoảng 27 MB) hoặc [tải file về](../../releases/latest).

![Report Lite: gõ chữ, thả hình, dán bảng từ Excel, nhắc tới hình và bảng, xuất PDF](examples/images/demo.gif)

| Một cột, có mục lục | Hai cột kiểu IEEE | Báo cáo sự cố tiếng Nhật |
|---|---|---|
| [![Bài LDO](examples/images/ldo-sky130.en.png)](examples/ldo-sky130.en.pdf) | [![Bài nhiễu kT/C](examples/images/ktc-noise.vi.png)](examples/ktc-noise.vi.pdf) | [![Báo cáo sự cố](examples/images/failure-analysis.ja.png)](examples/failure-analysis.ja.pdf) |

Bài mẫu đầy đủ, kèm file mở được trong app: [`examples/`](examples/README.md).

Tờ tra nhanh cú pháp và phím tắt, 2 trang: [`cheatsheet.vi.pdf`](examples/cheatsheet.vi.pdf).

**Dùng:** tải `report-lite.html` ở trang [Releases](../../releases/latest), rồi mở bằng Chrome hoặc Edge. Giao diện có tiếng Việt, Anh và Nhật: lần đầu theo ngôn ngữ của trình duyệt, đổi ở góc trên bên phải. Bài mẫu mở sẵn, tab Trợ giúp có bảng lệnh.

- Trái gõ text, phải là trang A4 đúng như PDF. Hình, bảng, công thức, mục, tài liệu tham khảo tự đánh số.
- Kéo thả hình SVG, PNG, JPG vào bài. Thả lại file trùng tên thì hình cập nhật.
- Công thức: gõ thẳng, soạn trực quan, hoặc dán LaTeX (Ctrl+M).
- Tham khảo: BibTeX, trang web, tài liệu nội bộ (link SharePoint, ổ mạng, số report). Kiểu trích dẫn: IEEE, APA 7, số nhỏ phía trên.
- Bấm Mới để chọn khung có sẵn: đo đánh giá, thiết kế, khảo sát khả thi, phân tích lỗi, design review, khảo sát kỹ thuật, 8D, biên bản họp, báo cáo tuần, báo cáo công tác, thư nội bộ, báo cáo thí nghiệm, đồ án môn học, bài tập, bài báo 2 cột (Nhật, Anh, Việt).
- Mẫu riêng: trong nút Mới, bấm "Lưu report đang mở làm mẫu". Mẫu xuất ra file `.template.json` để chia cho người khác; mở hay kéo thả file đó vào tool là nhập mẫu.
- Bố cục 1 cột (báo cáo) hoặc 2 cột: tiếng Anh, tiếng Việt theo kiểu IEEE journal, tiếng Nhật theo bài 2段組 của học hội.
- Luận văn, đồ án tốt nghiệp: trang bìa, trang i ii iii trước chương đầu, danh mục hình và bảng, đánh số theo chương (Hình 2.1), tự đặt lề, cỡ chữ, giãn dòng. Xem lại quy định của trường bạn trước khi nộp.
- Bản thảo ISSCC theo quy định 2027: hình tự dồn về trang 6 ô, có trang tự kiểm giới hạn, xuất đúng 2 PDF để nộp. Quy định đổi thì sửa `src/typ/isscc.typ`, riêng giới hạn số ký tự ở `src/js/model.js`.
- Viết cùng AI chat: tab AI soạn lời nhắc kèm hướng dẫn cú pháp (`src/ai-guide.md`), nhận câu trả lời dán về và đổi Markdown, LaTeX sang cú pháp của tool. Tool không tự gọi mạng.
- Font chọn riêng cho thân bài và tiêu đề: Times, Arial, Arial Narrow, IBM Plex Serif, IBM Plex Sans, Be Vietnam Pro, đều đủ dấu tiếng Việt. Thêm được font riêng từ file TTF, OTF, TTC; font thêm vào chỉ lưu trong trình duyệt, không kèm trong file report. Bố cục 1 cột có thêm cỡ 13 pt, giãn dòng 1.5.
- Đầu trang, chân trang đặt được 3 ô trái, giữa, phải.
- Đóng dấu chéo cả trang (DRAFT, 執筆中…), watermark bằng chữ lặp hoặc hình, dòng bản quyền ở chân trang. 2 PDF nộp ISSCC không bao giờ có dấu.
- Review ngay trong file: người góp ý sửa thẳng và ghi góp ý, người viết nhận hoặc bỏ từng chỗ, trả lời góp ý.
- So với bản cũ: xem đã đổi gì, nhận hoặc bỏ từng chỗ trong bản người khác sửa, xuất PDF đánh dấu chỗ thêm, chỗ bỏ.
- Lưu thành một file `.report.json` chứa cả chữ lẫn hình. Bật "Lưu kèm chữ và hình" ở cuối màn hình thì mỗi lần lưu còn sinh lại thư mục `<tên>.files` cạnh đó, có `text.txt` và `figs/`, để xem khi không có tool. Xuất PDF, PDF gửi ngoài (bỏ link nội bộ), thư mục Typst (.zip).
- Báo cáo tiếng Nhật, Anh, Việt, chọn ở tab Thông tin. Report mới theo ngôn ngữ của giao diện, đổi được trong nút Mới.

## Riêng tư

CSP trong file HTML chặn mọi kết nối mạng. Bản trên web là đúng file đó: nội dung report nằm trong trình duyệt của bạn, GitHub chỉ biết có người mở trang. Bản nháp tự lưu trong IndexedDB của trình duyệt trên máy đang dùng, mỗi cửa sổ một bản. Máy dùng chung thì trước khi rời máy bấm Mới ở từng cửa sổ để thay bản nháp; nếu tool báo còn bản nháp khác thì mở thêm cửa sổ và làm như vậy với bản đó. Mẫu riêng cũng nằm trong trình duyệt (IndexedDB `report-lite-templates`) cho tới khi bấm xoá trong nút Mới.

## Dựng lại

```
npm install
npm run build     # ra dist/report-lite.html
npm test          # dựng rồi chạy cùng lúc bộ chung và bộ hồi quy, trên cả giao diện Việt lẫn Anh, trong Chrome thật
node tests/regression.mjs pure   # hồi quy phần không cần trình duyệt; thay "pure" bằng một phần tên nhóm để chạy riêng nhóm đó
node tests/heavy.mjs <thư mục svg> <thư mục ra>   # thử nặng
node tests/memory.mjs                               # RAM khi gõ lâu
```

| Chỗ | Việc |
|---|---|
| `src/typ/template.typ` | Mẫu trang: sửa layout ở đây |
| `src/typ/ieee.typ` | Danh sách tham khảo kiểu IEEE cho bài 2 cột |
| `src/typ/isscc.typ` | Bản thảo ISSCC và trang tự kiểm |
| `src/typ/links.typ`, `figures.typ` | Bỏ link nội bộ khi gửi ra ngoài; khung đỏ ở trang xem trước cho hình và tên chưa có |
| `src/js/ai.js`, `src/ai-guide.md` | Lời nhắc và đọc câu trả lời của AI chat |
| `src/js/scan.js` | Quét nguồn, tự sửa chỗ hay vấp trước khi đưa cho Typst |
| `src/js/explain.js` | Chỉ ra chỗ sai trong bài và cách sửa: công thức LaTeX, hình thiếu, ô bảng hỏng, việc nên xem lại trước khi gửi |
| `src/js/suggest.js` | Tìm xem chỗ con trỏ cần gợi ý gì |
| `src/js/fileformat.js` | Đọc, ghi trường của file report, kể cả tên trường cũ của v0.1.0 |
| `src/js/latex.js` | LaTeX → Typst |
| `src/js/svg.js` | Nhập SVG: nướng CSS, đổi font, bỏ script |
| `src/js/sync.js` | Khớp chữ trên trang với chữ trong bài, để hai bên cuộn theo nhau |
| `src/js/diff.js`, `compare.js` | So hai bản của một bài và trộn thành bài có đánh dấu; danh sách chỗ sửa trong tab Review |
| `src/js/review.js`, `reviewtab.js` | Đợt review nằm trong file: bản gốc, góp ý và chỗ của chúng trong bài; phần góp ý của tab Review |
| `src/js/table.js` | Đọc và sửa lệnh `#tbl` đã có trong bài, đoán tiêu đề hai dòng, tìm chỗ chèn được một khối |
| `src/js/wordpaste.js` | Đổi đoạn chép từ Word, Google Docs, LibreOffice sang cú pháp của bài |
| `src/js/photo.js` | Ảnh PNG, JPG: nhận loại, bỏ thông tin kèm |
| `src/js/model.js` | Mô hình tài liệu, sinh main.typ, dịch lỗi |
| `src/js/worker.js` | Engine Typst chạy nền |
| `src/js/engine.js` | Khởi động worker, thay engine ở nền khi dựng chậm dần, hẹn giờ dựng, xuất PDF |
| `src/js/drafts.js` | Bản nháp trong IndexedDB, mỗi cửa sổ một bản |
| `src/licenses/collect.mjs` | Gom giấy phép nhúng vào dist. Thêm font thì khai ở đây, thiếu thì dựng báo lỗi |
| `src/licenses/collect-rust.mjs` | Sinh `rust.txt`: giấy phép các crate Rust trong engine. Chạy tay khi đổi bản typst.ts, cách chạy ở đầu file |
| `src/js/combo.js` | Ô gõ tự do kèm danh sách có sẵn |
| `src/js/doc.js` | Bài đang mở (`D`), tên gọi các nhãn |
| `src/js/panels.js`, `aitab.js` | Các bảng bên trái, tab AI |
| `src/js/newreport.js`, `references.js` | Hộp Mới, hộp tài liệu tham khảo |
| `src/js/templates.js` | Mẫu riêng của người dùng |
| `src/js/sidecar.js` | Thư mục `.files` sinh kèm khi lưu |
| `src/js/figures.js`, `dom.js` | Đọc và xử lý hình; hàm nhỏ dựng giao diện |
| `src/js/fonts.js` | Font người dùng tự thêm, giữ trong trình duyệt |
| `src/js/lastdir.js` | Nhớ thư mục dùng lần cuối cho hộp mở, lưu, xuất |
| `src/js/preview.js`, `editor.js`, `equation.js` | Trang xem, ô soạn, hộp công thức |
| `src/js/main.js` | Ghép lại: dựng trang, mở lưu xuất, bảng số liệu, nút và phím |
| `src/templates/` | Khung report trong nút Mới. Mỗi khung 3 file `<số>-<tên>.<ja\|en\|vi>.txt`, 2 dòng đầu là tên và mô tả |
| `src/i18n/` | Từ điển và trang trợ giúp của từng ngôn ngữ giao diện. Thêm chữ mới vào code mà chưa dịch thì build báo lỗi |
| `examples/` | Bài mẫu để xem và mở thử, có PDF. `node examples/build.mjs` dựng lại |
| `src/samples/` | Bài mẫu Việt, Anh, Nhật trong nút Mới (`python src/samples/generate.py`) |

Các phần nối với nhau ra sao, luật giữa các file và muốn thêm thứ gì thì sửa ở đâu: `src/ARCHITECTURE.md`.

Engine: typst.ts 0.7.0 = Typst 0.14.2. Nâng bản thì chạy `src/licenses/collect-rust.mjs`, rồi `npm test` và so PDF, vì cú pháp Typst còn có thể đổi.

Phần của người khác: xem `THIRD-PARTY.md`.

## Giấy phép

Mã nguồn theo [MIT](LICENSE). Thư viện, font và engine đi kèm giữ giấy phép riêng, liệt kê ở [THIRD-PARTY.md](THIRD-PARTY.md). Hai bài mẫu lấy từ AMS Blog theo CC BY-NC-SA 4.0, xem [examples/README.md](examples/README.md). Report bạn viết ra là của bạn.
