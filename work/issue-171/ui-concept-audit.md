# UI刷新案の整理（レビュー用・未確定）

この資料は会話内で確認した方針、`work/issue-171` のサンプル、現行フロントエンドの照合結果をまとめた作業メモです。画面内の金額・人物・店舗は例です。サンプルは動作する製品ではありません。確認できる範囲の会話を基にしており、承認状況に食い違いがあれば会話上の指摘を優先します。

## 統一する画面と重複

| 利用場面 | 採用する方向・確認用サンプル | 整理 |
|---|---|---|
| ホーム | `ui-concept-family-review-preview.html` | 「今日の買い物を記録」「あなたの確認が必要です」を採用。元の3案 `ui-concepts-preview.html` は比較用。 |
| 買い物履歴・詳細・編集 | `ui-concept-shopping-history-preview.html`、`ui-concept-receipt-detail-preview.html`、`ui-concept-receipt-edit-preview.html` | 詳細では画像を常時表示せず、必要なときに開く。 |
| 画像の比較 | `ui-concept-receipt-image-compare-preview.html` | 画像と明細を見比べる操作。解析結果確認とは役割が異なる。 |
| 撮影・解析・確認 | `ui-concept-receipt-tray-preview.html`、`ui-concept-receipt-review-preview.html`、`ui-concept-duplicate-review-preview.html` | トレイ、解析結果、登録済み候補の比較は連続する別の状態。電話番号と照合理由を確認できるようにする。 |
| 家計 | `ui-concept-household-spending-unified-preview.html` | 「今月の家計」を共通の中心画面とする。`ui-concept-spending-breakdown-preview.html` と `ui-concept-household-statistics-preview.html` は内容が重複するため独立採用しない。商品分類など不足する機能は統一画面への統合を検討する。 |
| 精算・按分 | `ui-concept-settlement-preview.html`、`ui-concept-settlement-transfer-preview.html`、`ui-concept-item-split-preview.html`、`ui-concept-item-split-four-members-preview.html` | 4人の案は人数が増えた場合の補足であり別画面ではない。3〜6人でも使える構成にする。 |
| その他・分類 | `ui-concept-more-menu-preview.html`、`ui-concept-product-classification-preview.html`、`ui-concept-classification-learning-preview.html` | 管理者用メニューとの役割と権限を明確にする。 |
| ログイン | `ui-concept-login-preview.html`、`ui-concept-login-member-select-preview.html`、`ui-concept-login-password-preview.html`、`ui-concept-login-totp-verify-preview.html`、`ui-concept-login-totp-setup-preview.html`、`ui-concept-biometric-lock-preview.html` | 招待コード、メンバー、パスワード、認証コード、初期設定、生体認証は一連の状態。生体認証の対象環境は実装と端末で確認する。 |
| セキュリティ | `ui-concept-security-settings-preview.html` | 認証の状態や操作は現行実装と再照合する。 |
| 管理 | `ui-concept-admin-menu-preview.html`、`ui-concept-admin-manual-receipt-preview.html`、`ui-concept-admin-classification-rules-preview.html`、`ui-concept-admin-reclassification-preview.html`、`ui-concept-admin-ai-budget-preview.html`、`ui-concept-admin-prompts-preview.html`、`ui-concept-admin-ai-stats-preview.html` | 管理機能ごとに分ける。画面案には現行より省略・追加された項目があるため、実装前に各機能を確認する。 |
| 未保存時の確認 | `ui-concept-unsaved-changes-preview.html` | 共通の確認ダイアログであり独立メニューではない。 |

重複案や古いファイルは比較のため残しており、削除していません。`preview.html` は確認用、対応する `.html` は多くの場合その元データです。後から作った一部には確認用ファイルだけのものがあります。

## 既存機能と追加の提案

- 基本となる履歴、解析結果、重複候補、送金、分類、管理、ログインは現行機能を基にした案です。案を承認したことは、画面内の例示されたすべての動作が実装済みであることを意味しません。
- スマホ下部・Web側面の共通ナビゲーションは画面の入口を組み替える提案です。操作中の表示や未保存時の扱いは別途設計します。
- 未保存変更時の離脱確認は追加要件です。アプリ内遷移とブラウザーの戻る操作は実装方法を確認し、再読み込み・タブを閉じる場合はブラウザーの標準確認に制約があります。
- 画像と明細を見比べる案は既存の画像閲覧を使いやすくする提案です。並列表示、拡大、スクロールの扱いは画面幅ごとに実装・確認が必要です。
- 精算・按分のスマホ導線、3〜6人への対応は画面案として承認済みですが、現行の表示条件や操作方法との差分を確認して実装します。
- AI予算案の今月利用額やAI統計案のグラフは、案の表示例です。現在の画面が同じ数値を同じ計算方法で提供していると決めつけず、データ取得元と料金計算を確認します。
- 手動レシート登録案には現行の任意カテゴリ選択が省略されています。標準分類ルール案には現行の編集・無効化、プロンプト案には既存版上書きなど、最終画面で落としてはいけない操作があります。
- 再分類の「直近の実行結果」は案の表現です。現行画面は実行後に結果を表示するため、再訪後も履歴を表示するには取得方法の確認が必要です。

## デザインと色

共通の方向は、青を主要操作に使い、カードで情報を区切り、スマホは下部メニュー、Webは左側メニューを使うことです。色、文字の大きさ、余白、アイコン、ボタン、フォーム、確認ダイアログはまだ全サンプルで統一されていません。特に重複確認案は明色固定、未保存確認案は暗色固定、送金記録案は端末設定に応じた色の指定です。これまで色の説明を取り違えたため、どちらか一方を最終決定済みとは扱いません。

現行アプリは `frontend/app.json` の `userInterfaceStyle: light` と、`frontend/src/theme/colors.ts` の明色中心の固定値を使っており、色の自動切替や手動切替が完成している状態ではありません。現在の「自動／スマホ／Web」は画面幅の表示設定で、色の設定ではありません。

Android・iPhone・Webで「端末に合わせる／明るい／暗い」を選べる設計は可能です。推奨は初期値を「端末に合わせる」とし、変更を端末ごとに保存することです。色の設定は共通トークンで切り替え、画像、入力欄、状態表示、グラフ、OS標準画面も両方で確認します。Nativeの設定変更やビルドが必要になる可能性があり、Android・iPhone・Webの実機確認が必要です。

参考: [Expo Color themes](https://docs.expo.dev/develop/user-interface/color-themes/)、[MDN prefers-color-scheme](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/%40media/prefers-color-scheme)

## 実装前の確認

1. 既存機能と権限の漏れ、サンプルの数値・ラベル・操作が実際の仕様と一致するかを画面単位で確認する。
2. 明色・暗色の両方でホーム、一覧、入力、確認ダイアログを代表例として揃え、色の方向を確定する。
3. スマホの固定ナビゲーション、キーボード表示中や入力途中の移動、ブラウザーの戻る操作を決める。
4. 空、読み込み中、失敗、再試行、長い文字、複数候補、画面読み上げと文字拡大を確認する。
5. 承認済みのサンプルは未追跡のファイルが多いため、バックアップ先を確認したうえで整理して保存する。
