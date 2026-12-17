# Issue #171 実装完了に向けた照合

調査対象は確定画面案 `final-draft/all-screens-review-complete.html` と、着手前の調査記録 `ui-implementation-inventory.md`。この文書は途中経過であり、全項目の完了を示さない。

| 対象 | コード・テストの根拠 | 状態 |
|---|---|---|
| 共通ナビ・明暗 | `PrimaryNavigation`、`useThemeColors`、`ColorSchemeSettings.test.ts` | 実装あり。実機・ブラウザーでの表示確認は別途必要 |
| 未保存時の画面離脱 | `useUnsavedChangesGuard`、`unsavedChangesRegistry`、`app/(app)/_layout.tsx` | 共通ナビ・Android戻る・Webページ離脱に接続。ブラウザー内戻るはコード上の未対応を確認し、Expo Routerの削除防止に接続中。確認・保存中・保存後の画面遷移を実ブラウザーで検証する必要がある |
| レシート編集の明細・分類・按分保持、電話番号・外税 | `receiptUpdateService.ts`、`receipt.integration.test.ts` | 実装とPostgreSQL CIテストあり。実機操作・競合時の確認は別途必要 |
| 按分のレシート単位保存 | `receiptSplitsService`、`receipt.integration.test.ts` | 原子的な保存、他レシート拒否、途中失敗時の復元の結合テストあり。実機操作は別途必要 |
| 履歴のフィルター・追加読み込み | `useReceiptHistory`、`ReceiptHistoryList`、`receiptHistoryPagination.test.ts` | 実装とページ切替の単体テストあり。実操作の回帰確認は別途必要 |
| 再分類の履歴・世帯排他・再開 | PR #1010、ADR-025、`productClassification.integration.test.ts` | developにマージ済み。PostgreSQL結合テストと全CI成功 |
| AI予算の今月の利用額と予算比 | `GlobalAiBudgetScreen`、`aiBudgetSummary` | 確定案にある表示が未実装と判明したため追加。利用額は記録済み分の概算で、予約額を含まない。サーバーが予算判定に使う月を返すAPI変更を含む |
| 家計の件数 | `receiptStatsService`、`StatsSummaryCard` | 確定案の件数が未表示と判明し、対象月の保存済みレシート件数を集計して表示する変更を作業中。買い物の訪問回数とは断定できないため「レシート件数」と表記する |

ホーム、家計、認証、管理者画面の全項目と画面サンプルとの一対一の照合はまだ行っていない。各画面の表示・文言の一致は、コード上の存在確認だけでは確定しない。
