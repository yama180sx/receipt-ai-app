# Issue #171 実装完了に向けた照合

調査対象は確定画面案 `final-draft/all-screens-review-complete.html` と、着手前の調査記録 `ui-implementation-inventory.md`。この文書は途中経過であり、全項目の完了を示さない。

| 対象 | コード・テストの根拠 | 状態 |
|---|---|---|
| 共通ナビ・明暗 | `PrimaryNavigation`、`useThemeColors`、`ColorSchemeSettings.test.ts` | 実装あり。実機・ブラウザーでの表示確認は別途必要 |
| 未保存時の画面離脱 | `useUnsavedChangesGuard`、`unsavedChangesRegistry`、`app/(app)/_layout.tsx` | 共通ナビ・Android戻る・Webページ離脱に接続。ブラウザー内戻るはコード上の未対応を確認し、Expo Routerの削除防止に接続中。確認・保存中・保存後の画面遷移を実ブラウザーで検証する必要がある |
| レシート編集の明細・分類・按分保持、電話番号・外税 | `receiptUpdateService.ts`、`receipt.integration.test.ts` | 実装とPostgreSQL CIテストあり。実機操作・競合時の確認は別途必要 |
| 按分のレシート単位保存 | `receiptSplitsService`、`receipt.integration.test.ts` | 原子的な保存、他レシート拒否、途中失敗時の復元の結合テストあり。実機操作は別途必要 |
| 履歴のフィルター・追加読み込み | `useReceiptHistory`、`ReceiptHistoryList`、`receiptHistoryPagination.test.ts` | 店舗・金額・日別表示とページ切替あり。時刻・支払者、初期の当月・世帯全体表示、絞り込み結果の全件数・合計を作業ブランチで追加。集計はカーソルを除く同じ検索条件を使う。PostgreSQL結合テスト・実操作の確認は別途必要 |
| 再分類の履歴・世帯排他・再開 | PR #1010、ADR-025、`productClassification.integration.test.ts` | developにマージ済み。PostgreSQL結合テストと全CI成功 |
| AI予算の今月の利用額と予算比 | `GlobalAiBudgetScreen`、`aiBudgetSummary` | PR #1011 でdevelopに反映。利用額は記録済み分の概算で、予約額を含まない。サーバーが予算判定に使う月を返すAPI変更を含む |
| 家計の件数 | `receiptStatsService`、`StatsSummaryCard` | PR #1011 でdevelopに反映。買い物の訪問回数とは断定できないため「レシート件数」と表記する |
| 月境界の整合 | `receiptStatsReadRepository`、`yearMonth.ts`、`receiptDateInput.ts` | 履歴と月次集計の境界算出が異なることを確認し、月次合計・カテゴリ・最新・パレートを同じサーバーの月範囲に変更中。月次推移もサーバーのタイムゾーンに揃えた。日本時間の月初境界に対するPostgreSQL結合テストを追加し、CI実行が必要 |

ホーム、家計、認証、管理者画面の全項目と画面サンプルとの一対一の照合はまだ行っていない。各画面の表示・文言の一致は、コード上の存在確認だけでは確定しない。

## 確定サンプルの対応先

以下はコード上の入口を探した結果であり、各画面の全操作やデザインの一致を確認済みという意味ではない。同じ実画面の表示状態はまとめている。

| 確定サンプル | 主な実装先 |
|---|---|
| ホーム | `HomeScreen`、`features/home` |
| 買い物履歴 | `HistoryScreen`、`features/history` |
| レシート詳細・レシート編集・画像と明細 | `ReceiptDetailComponent`、`useReceiptEdit`、`ReceiptDetailImagePanel` |
| 確認トレイ・解析結果の確認・重複候補の確認 | `ReceiptTrayScreen`、`ReceiptScanScreen`、`DuplicateReceiptReview` |
| 未保存時の確認 | `useUnsavedChangesGuard`、`unsavedChangesRegistry` |
| 家計 | `StatisticsScreen`、`features/stats` |
| 精算・送金を記録 | `SettlementSummaryScreen`、`SettlementTransferModal` |
| 明細を分ける・人数が増えた場合・3〜6人の例 | `SplitEditorScreen`、`SplitEditorMobileList`、`SplitEditorItemTable` |
| その他・表示設定 | `OtherScreen`、`ColorSchemeSettings` |
| 商品分類の確認・分類学習データ | `ProductClassificationReviewScreen`、`ProductClassificationLearningDataScreen` |
| セキュリティ | `TotpSettingsScreen` |
| 招待コード・メンバー選択・パスワード・認証コード・二要素認証の初期設定 | `LoginScreen`、`features/auth` |
| 生体認証 | `BiometricLockScreen` |
| 管理メニュー・手動レシート登録 | `AdminMenuScreen`、`ManualReceiptScreen` |
| 標準分類ルール・既存明細の再分類 | `StandardProductClassificationRulesScreen`、`ProductClassificationReclassificationScreen` |
| AI予算・通知・プロンプト管理・AIコスト統計 | `GlobalAiBudgetScreen`、`PromptEditorScreen`、`AdminStatsScreen` |
| 読み込み・空・エラー・管理画面の編集例 | 各画面の読み込み、エラー、入力状態。独立した製品画面ではない |

次の照合では、各入口に対して、サンプルの表示項目・操作、元の調査一覧にある内部処理、失敗時の挙動をそれぞれ確認し、未対応と確認済みの根拠を記録する。
