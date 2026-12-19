# TRADER ACADEMY Phase 24 — 複数ファイル版 試作レポート

## 目的
単体HTML配布版を変更せず、HTML・CSS・JavaScript・データ・画面断片を外部ファイルとして読み込む複数ファイル起動版を作成。

## 出力構成
- `index.html`: 起動ファイル
- CSS: 68ファイル
- JavaScript: 195ファイル
- JSON由来データ: 2個の外部JSグローバル定義
- HTML画面断片: 16個の外部JSローダー
- 画面断片の挿入: 元の位置でparser-blocking classic scriptが`insertAdjacentHTML`を実行

## 検査
- 未解決プレースホルダー: 0
- 外部リソース参照の欠落: 0
- 外部JavaScript構文エラー: 0
- HTMLテンプレート内のID重複: 0
- ZIP整合性: 合格
- 外部リソースHTTP取得: 281 / 281 成功（すべてHTTP 200）
- `fetch()` / XMLHttpRequest: 使用なし
- `file://` 実機ブラウザーテスト: 未完了（検査環境のChromiumがタイムアウト。実機動作を保証するものではありません）

## 起動方法
ZIPを展開し、`TRADER-ACADEMY-MultiFile-Phase24/index.html` をダブルクリック。ブラウザーのローカルファイル制限により外部ファイルが読み込めない場合は、フォルダ構造を保ったままローカルHTTPサーバーで起動してください。

## 注意
これは現状構成を見比べるための試作です。既存の単体HTML版、保存キー、画面デザイン、元のJavaScriptファイルは変更していません。`file://` での起動可否は利用ブラウザーの設定にも依存するため、ユーザー環境での確認が必要です。
