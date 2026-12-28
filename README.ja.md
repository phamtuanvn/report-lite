# Report Lite

[English](README.md) | **日本語** | [Tiếng Việt](README.vi.md)

テキストで書くだけで、体裁の整った技術報告書の PDF ができるツールです。HTML ファイル 1 つで動き、インストールは不要です。Chrome または Edge で、オフラインのまま使えます。

**[ブラウザーで試す](https://phamtuanvn.github.io/report-lite/)**（初回の読み込みは約 27 MB）、または[ファイルをダウンロード](../../releases/latest)。

![Report Lite：本文の入力、図のドロップ、Excel の表の貼り付け、相互参照、PDF の書き出し](examples/images/demo.gif)

| 1 段組、目次付き | 2 段組、IEEE 形式 | 日本語の故障解析報告 |
|---|---|---|
| [![LDO の報告](examples/images/ldo-sky130.en.png)](examples/ldo-sky130.en.pdf) | [![kT/C 雑音の報告](examples/images/ktc-noise.vi.png)](examples/ktc-noise.vi.pdf) | [![故障解析報告](examples/images/failure-analysis.ja.png)](examples/failure-analysis.ja.pdf) |

日本語の記載例は [`rc-filter.ja.pdf`](examples/rc-filter.ja.pdf) と [`failure-analysis.ja.pdf`](examples/failure-analysis.ja.pdf) です（故障解析の事例と数値は架空）。アプリで開けるファイルを含むすべての記載例は [`examples/`](examples/) にあります。

**使い方：**[Releases](../../releases/latest) から `report-lite.html` をダウンロードし、Chrome か Edge で開きます。画面は日本語、英語、ベトナム語に対応しています。最初はブラウザーの言語で表示され、右上でいつでも切り替えられます。起動すると見本が開き、「ヘルプ」タブにコマンドの一覧があります。

## 主な機能

- 左に文章を入力すると、右に PDF と同じ A4 のページが表示されます。図、表、式、章節、参考文献の番号は自動で付きます。
- SVG、PNG、JPG の図はドラッグ＆ドロップで追加できます。同じ名前のファイルをもう一度ドロップすると、図が差し替わります。
- 数式は直接入力、専用の編集画面、LaTeX の貼り付け（Ctrl+M）に対応しています。
- BibTeX、Web ページ、社内資料（SharePoint のリンク、共有フォルダー、報告書番号）を引用できます。
- 「新規」ボタンから、評価、設計、実現性検討、不具合解析、デザインレビュー、技術調査、8D (不具合報告書)、議事録、週報、出張報告書、社内連絡メモ、実験レポート、課題・プロジェクト報告書、宿題、2 段組論文のひな形を選べます。自作のひな形も保存でき、`.template.json` ファイルで共有できます。
- フォントは内蔵の 6 種類から選べます。手元の TTF、OTF、TTC も追加できます。追加したフォントはブラウザーにだけ保存され、報告書ファイルには入りません。
- 日本語の 2 段組は、国内学会の論文に合わせた体裁です。英語とベトナム語の 2 段組は IEEE の論文誌に準じます。
- 行頭の「・」や「①」、全角スペースの字下げなど、日本語でよく使う書き方をそのまま入力できます。
- ISSCC の 2027 年の規定に沿った原稿を作成できます。制限を確認するページと、提出用の 2 つの PDF の書き出しがあります。提出前に必ず公式の規定を確認してください。
- 好きな AI チャットと組み合わせて使えます。AI タブが書式の説明を含む依頼文を作り、貼り付けた回答の Markdown や LaTeX を変換します。アプリ自体が AI サービスに接続することはありません。
- 承認・確認・作成の押印欄、改訂履歴、ヘッダーとフッター、「執筆中」などの斜めの透かし文字、背景の透かし、著作権表示を入れられます。
- ファイル内でレビューできます。レビュー担当が本文を修正してコメントを付け、作成者が 1 か所ずつ承認または却下し、返信します。
- 旧版と比較し、ほかの人が修正した箇所を 1 か所ずつ承認または却下できます。変更箇所を示した PDF も書き出せます。
- 本文と図を 1 つの `.report.json` ファイルに保存します。PDF、社内リンクを除いた社外向け PDF、Typst フォルダーを書き出せます。

## プライバシー

HTML ファイル内のコンテンツセキュリティポリシー（CSP）が、すべてのネットワーク接続を遮断します。オンライン版も同じファイルです。報告書の内容はブラウザー内にとどまり、GitHub に伝わるのはページを開いたことだけです。下書きと自作のひな形は、使用中のパソコンのブラウザー内（IndexedDB）に保存されます。共用のパソコンでは、席を離れる前にすべてのウィンドウで「新規」を押し、下書きを置き換えてください。ほかの下書きがあると表示された場合は、別のウィンドウを開き、同じ操作を繰り返してください。自作のひな形は「新規」の画面から削除できます。

## ビルド

Node.js が必要です。テストには Chrome も使います。

```
npm install
npm run build     # dist/report-lite.html を出力
npm test          # ビルド後、Chrome で全テストを実行
```

ページの体裁は `src/typ/template.typ` にあります。各ファイルの役割は[ベトナム語の README](README.vi.md)、構成は [`src/ARCHITECTURE.md`](src/ARCHITECTURE.md) に記載しています。コードのコメントと開発者向けの説明はベトナム語です。

## ライセンス

ソースコードは [MIT License](LICENSE) です。同梱のエンジン、ライブラリー、フォントにはそれぞれのライセンスが適用されます。一覧は [THIRD-PARTY.md](THIRD-PARTY.md)、全文はアプリの「ヘルプ」にあります。記載例のうち `ldo-sky130.en` と `ktc-noise.vi`（図、PDF、ページ画像を含む）は [AMS Blog](https://ams-blog.com/) の記事で、[CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.ja) で提供しています。作成した報告書の権利は作成者にあります。
