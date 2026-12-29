# Generates sample.{vi,en,ja}.report.json, the sample report in the New dialog. Each interface language opens its own sample the first time
import json, pathlib
d = pathlib.Path(__file__).parent
t = r'''= 概要 <sec-gaiyo>

これは *Report Lite* の見本である。左に文章を書くと、右に仕上がりが出る。体裁はツールが決めるので、書き手は本文だけに集中できる。
文の途中で改行しても、余分な空白は入らない。

本報告では、RC フィルタの帯域と電源投入時のリセット時間を確認した。回路は@fig-rcに、結果は@tbl-kekkaに示す。

#note[
  *要点：* 遮断周波数は 1.02 MHz で、目標の 1 MHz に対して +2% に収まった。
]

= 帯域の見積もり

== 回路

#fig("rc-filter.svg", [RC ローパスフィルタ]) <fig-rc>

伝達関数の大きさは次式で表される。

$ |H(j omega)| = 1 / sqrt(1 + (omega R C)^2), quad f_c = 1 / (2 pi R C) $ <eq-h>

@eq-hより、$R$ が大きいほど帯域は狭くなる。抵抗の熱雑音は出力で次の値になる。

$ overline(v_n^2) = (k T) / C $ <eq-ktc>

== 結果

#tbl([コーナーごとの結果（例）], ```
項目 | TT | SS | FF
遮断周波数 (MHz) | 1.02 | 0.87 | 1.21
出力雑音 $V_rms$ (µV) | 64 | 65 | 63
消費電流 (µA) | 120 | 104 | 139
```) <tbl-kekka>

= リセット時間 <sec-reset>

電源投入時の動作を@fig-timingに示す。判定基準は社内の手順書@TR-000[]に、雑音の考え方は@razavi2017に従った。測定の詳細は@sec-gaiyoと同じ条件である。

#fig("timing.svg", [電源投入時のタイミング]) <fig-timing>
'''
refs = [
    {"key": "razavi2017", "type": "bib", "entryType": "book", "fields": {"author": "Razavi, Behzad", "title": "Design of Analog CMOS Integrated Circuits", "edition": "2nd", "publisher": "McGraw-Hill", "year": "2017"}},
    {"key": "TR-000", "type": "internal", "title": "リセット回路 評価手順書（例）", "author": "", "no": "TR-000", "url": "https://example.sharepoint.com/sites/sample/Shared%20Documents/procedure.docx", "date": "2026-10"},
]
t_en = r'''= Overview <sec-overview>

This is a sample report made with *Report Lite*. Write on the left and the finished page appears on the right. The tool fixes the layout, so you only work on the text.

This report checks the bandwidth of an RC filter and the reset time at power-up. The circuit is shown in @fig-rc and the results in @tbl-results.

#note[
  *Key point:* The cutoff frequency is 1.02 MHz, within +2% of the 1 MHz target.
]

= Bandwidth estimate

== Circuit

#fig("rc-filter.svg", [RC low-pass filter]) <fig-rc>

The magnitude of the transfer function is

$ |H(j omega)| = 1 / sqrt(1 + (omega R C)^2), quad f_c = 1 / (2 pi R C) $ <eq-h>

@eq-h shows that a larger $R$ gives a narrower bandwidth. The thermal noise of the resistor at the output is

$ overline(v_n^2) = (k T) / C $ <eq-ktc>

== Results

#tbl([Results per corner (example)], ```
Item | TT | SS | FF
Cutoff frequency (MHz) | 1.02 | 0.87 | 1.21
Output noise $V_rms$ (µV) | 64 | 65 | 63
Supply current (µA) | 120 | 104 | 139
```) <tbl-results>

= Reset time <sec-reset>

@fig-timing shows the behavior at power-up. The pass criteria follow the internal procedure @TR-000, and the noise analysis follows @razavi2017. The conditions are the same as in @sec-overview.

#fig("timing-en.svg", [Timing at power-up]) <fig-timing>
'''
refs_en = [refs[0], {**refs[1], "title": "Reset circuit test procedure (example)"}]
t_vi = r'''= Tóm tắt <sec-tom-tat>

Đây là bài mẫu viết bằng *Report Lite*. Gõ chữ ở bên trái, trang hoàn chỉnh hiện ở bên phải. Tool lo phần dàn trang, bạn chỉ cần lo nội dung.

Report này kiểm tra băng thông của một bộ lọc RC và thời gian reset khi bật nguồn. Mạch ở @fig-rc, kết quả ở @tbl-ket-qua. Số liệu chỉ để minh hoạ.

#note[
  *Ý chính:* tần số cắt là 1.02 MHz, lệch +2% so với mục tiêu 1 MHz.
]

= Ước lượng băng thông

== Mạch

#fig("rc-filter.svg", [Bộ lọc thông thấp RC]) <fig-rc>

Độ lớn của hàm truyền là

$ |H(j omega)| = 1 / sqrt(1 + (omega R C)^2), quad f_c = 1 / (2 pi R C) $ <eq-h>

Theo @eq-h, $R$ càng lớn thì băng thông càng hẹp. Nhiễu nhiệt của điện trở ở đầu ra là

$ overline(v_n^2) = (k T) / C $ <eq-ktc>

== Kết quả

#tbl([Kết quả theo từng góc (ví dụ)], ```
Thông số | TT | SS | FF
Tần số cắt (MHz) | 1.02 | 0.87 | 1.21
Nhiễu đầu ra $V_rms$ (µV) | 64 | 65 | 63
Dòng tiêu thụ (µA) | 120 | 104 | 139
```) <tbl-ket-qua>

= Thời gian reset <sec-reset>

@fig-timing là hoạt động lúc bật nguồn. Tiêu chuẩn đạt theo quy trình nội bộ @TR-000, phần nhiễu theo @razavi2017. Điều kiện giống @sec-tom-tat.

#fig("timing-en.svg", [Giản đồ thời gian lúc bật nguồn]) <fig-timing>
'''
refs_vi = [refs[0], {**refs[1], "title": "Quy trình kiểm tra mạch reset (ví dụ)"}]
def write(name, meta, text, refs, figures):
    im = {n: {"type": "svg", "data": (d / n).read_text(encoding="utf8")} for n in figures}
    (d / name).write_text(json.dumps({"format": "report-lite", "version": 2, "meta": meta, "text": text, "refs": refs, "images": im}, ensure_ascii=False, indent=1) + "\n", encoding="utf8", newline="\n")
def history(date, change, author): return {"date": date, "history": [{"version": "1.0", "date": date, "change": change, "author": author}]}
# every field, in the order the app writes them (src/js/fileformat.js)
meta = {"title": "RC フィルタの帯域とリセット時間の確認", "subtitle": "", "author": "作成者", "dept": "", "date": "", "id": "TR-001", "confidentiality": "", "lang": "ja", "layout": "one-column", "bodyFont": "times", "headingFont": "arial", "fontSize": "normal", "tableOfContents": True, "coverPage": False, "approvalBox": True, "approver": "", "checker": "", "history": [],
        "internalDomains": "sharepoint.com", "header": None, "footer": None, "watermark": "", "watermarkColor": "red", "watermarkStrength": "medium", "repeatedText": "", "backgroundImage": "", "copyright": "", **history("2026年12月25日", "初版", "作成者")}
meta_en = {**meta, "title": "RC Filter Bandwidth and Reset Time Check", "author": "Author", "lang": "en", **history("2026-12-25", "First issue", "Author")}
meta_vi = {**meta, "title": "Kiểm tra băng thông bộ lọc RC và thời gian reset", "author": "Người viết", "lang": "vi", **history("25/12/2026", "Bản đầu", "Người viết")}
write("sample.vi.report.json", meta_vi, t_vi, refs_vi, ("rc-filter.svg", "timing-en.svg"))
write("sample.ja.report.json", meta, t, refs, ("rc-filter.svg", "timing.svg"))
write("sample.en.report.json", meta_en, t_en, refs_en, ("rc-filter.svg", "timing-en.svg"))
