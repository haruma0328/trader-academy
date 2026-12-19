# TRADER ACADEMY — Multi-file preview (Phase 24)

## 改善内容
- 共通ルーティングAPI `TA-Router` を追加
- 共通保存API `TA-Storage` を追加
- Node.jsによるリソース参照・JavaScript構文の検証コマンドを追加
- HTTPサーバー起動コマンドを追加
- HTML内にグローバル関数や既存保存キーを直接追加せず段階移行できる構成に変更

## 起動方法
1. ZIPをすべて展開します。
2. このフォルダーでコマンドを実行します。

   npm run serve

3. ブラウザーで http://localhost:4173/index.html を開きます。
4. HTTPサーバーを使わず直接開く場合は index.html をダブルクリックしますが、ブラウザーの設定によって外部ファイルが制限される場合があります。

## 配布ビルド
配布版を生成するには次を実行します。

   npm run build

生成先は `dist/`です。配布版をブラウザーで確認するには次を実行します。

   npm run serve-dist

確認URLは http://localhost:4174/index.html です。

## 構成
- `index.html`: 画面の基本構造
- `assets/css/`: CSS 68ファイル
- `assets/js/`: JavaScriptファイル群（coreを含む）
- `assets/js/core/`: 共通ルーター・保存・アクション処理
- `assets/data/`: カリキュラム・分析ラボのカタログデータ
- `assets/fragments/`: レッスン本文・分析ラボ画面の挿入ローダー
- `scripts/validate.mjs`: リソース参照、重複ID、JavaScript構文の検証

## 検証
外部リソース参照とJavaScript構文を確認するには、次を実行します。

   npm run validate

検証は欠落リソース、assets配下の全JavaScript構文、重複HTML IDを検出します。既存のブラウザー動作、保存データ互換性、画面ごとの表示確認も継続して行います。

一括確認には次を実行します。

   npm run check

## 保存キー台帳
既存保存キーを確認するには次を実行します。

   npm run inventory

結果は `validation-storage-keys.json` に出力されます。現在134種類の既存保存キーが検出されています。共通保存APIは既存キーを削除せず、そのまま読取・バックアップ・復元できます。

## アセット台帳
全CSS・JavaScript・画面断片・データファイルと段階移行状況を確認するには次を実行します。

   npm run manifest

結果は `assets-manifest.json` に出力されます。

## 段階移行状況
- 共通ルーター・保存処理を追加済み
- 学習バックアップと復元を共通保存APIへ移行済み
- 共通モジュールへキャッシュバージョンを付与
- 重複して読み込まれていたホームメニュースクリプトを削除済み
- 検証コマンドで重複IDを検査
- インラインイベント、連番CSS、連番JavaScript、単一HTML分割は段階移行中
- ダッシュボードの次レッスン判定を修正済み
- レッスン一覧、レッスン詳細、主要分析ラボ、学習サポート画面をブラウザー回帰確認済み

## 段階移行済みの主要導線
- 共通ルーティングAPI
- 共通保存API
- 共通アクション委譲モジュール
- レッスン一覧ボタン
- 進捗リセットボタン

多くの既存画面は互換性維持のため従来のインラインハンドラーを残しています。各画面は機能単位で `data-ta-action` または `addEventListener`へ段階移行します。
