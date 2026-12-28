# 画面遷移 & フロント設計（As-built）

Epic: [#276 Issue #90](https://github.com/yama180sx/receipt-ai-app/issues/276) / [#423 Issue #100](https://github.com/yama180sx/receipt-ai-app/issues/423) / [#459 Issue #101](https://github.com/yama180sx/receipt-ai-app/issues/459)  
子 Issue: [#296 Issue #90-5](https://github.com/yama180sx/receipt-ai-app/issues/296) / [#439 Issue #100-15](https://github.com/yama180sx/receipt-ai-app/issues/439) / [#461 Issue #101-7](https://github.com/yama180sx/receipt-ai-app/issues/461)  
計画: [plan.md](../refactor/plan.md)

本ドキュメントは **実装準拠（as-built）** で記述する。`frontend/app/`（Expo Router）と各 Screen / `features/` の挙動を正とし、ドメインルールは [domain-model.md](./domain-model.md)（#90-2）、API は [api-spec.md](./api-spec.md)（#90-3）、層ルールは [architecture.md](./architecture.md) §6、[実装規約](./frontend-conventions.md) を参照する。

| 資料 | 内容 |
|------|------|
| [architecture.md](./architecture.md) §6 | フロントエンド概要（#90-1） |
| [frontend-conventions.md](./frontend-conventions.md) | 実装規約・行数上限・AI プロンプト（#101-7） |
| [domain-model.md](./domain-model.md) §4–5 | 按分・精算の業務ルール（#90-2） |
| [api-spec.md](./api-spec.md) §7 | 精算・按分 API（#90-3） |
| [docs/reviews/issue-87/](../reviews/issue-87/README.md) | 精算ドメイン LLM レビュー資材 |

---

## 1. 概要

RecAIpt のフロントエンドは **Expo（React Native + Web）+ Expo Router** のファイルベースルーティングアプリである（#98-8 Phase 2）。旧来の `App.tsx` + `currentView` 切替は廃止済み。

| 項目 | 内容 |
|------|------|
| エントリポイント | `frontend/app/_layout.tsx`（ルートレイアウト） |
| 認証ゲート | `(app)/_layout.tsx` — 未ログイン時 `/login` へ Redirect |
| 画面定義 | `frontend/app/` 配下のルート一覧を参照 |
| 状態管理 | `AppSessionProvider` + `ReceiptTrayProvider` + `features/*/hooks` |
| API 接続 | `src/api/*` → `apiClient.ts`（Hook 経由。Screen 直 import 禁止 #100-14） |
| 永続化 | AsyncStorage（セッション・画面復元） |

---

## 2. ナビゲーションアーキテクチャ

### 2.1 ルート一覧（Expo Router）

`frontend/app/` のファイルパスが URL になる。旧 ViewType 名との対応は移行期の参照用。

| ルート | 画面コンポーネント | 主な Hook / features | 戻り先 |
|--------|-------------------|----------------------|--------|
| `/` | `HomeScreen` | `features/home` | — |
| `/history` | `HistoryScreen` | `useReceiptHistory` | `/` |
| `/product-classification-review` | `ProductClassificationReviewScreen` | `useProductClassificationReview` | `/` |
| `/product-classification-learning-data` | `ProductClassificationLearningDataScreen` | `useProductClassificationLearningData` | `/` |
| `/stats` | `StatisticsScreen` | `useStatistics` | `/` |
| `/tray` | `ReceiptTrayScreen` | `ReceiptTrayContext` | `/` |
| `/other` | `OtherScreen` | — | `/` |
| `/scan/[jobId]` | `ReceiptScanScreen` | `useReceiptScan` | query `returnTo`（`home` / `tray`） |
| `/history/[receiptId]/split` | `SplitEditorScreen` | `useSplitEditor` | `/history` |
| `/settlement` | `SettlementSummaryScreen` | `useSettlementSummary` | `/` |
| `/admin` | `AdminMenuScreen` | — | `/` |
| `/admin/categories` | `CategoryManagementScreen` | `useCategoryManagement` | `/admin` |
| `/admin/prompts` | `PromptEditorScreen` | — | `/admin` |
| `/admin/stats` | `AdminStatsScreen` | — | `/admin` |
| `/admin/product-classification-reclassification` | `ProductClassificationReclassificationScreen` | `useProductClassificationReclassification` | `/admin` |
| `/admin/product-classification-rules` | `StandardProductClassificationRulesScreen` | `useStandardProductClassificationRules` | `/admin` |
| `/settings/totp` | `TotpSettingsScreen` | `useTotpSettings` | `/other` |
| `/settings/display` | 表示設定 | `ColorSchemeSettings`, `DisplayModeSettings` | `/other` |
| `/login` | `LoginScreen` | `useLoginFlow` | ログイン後 `/` |

**認証ゲート（ルート外）:**

| 画面 | ファイル | 表示条件 |
|------|----------|----------|
| スプラッシュ / 初期化 | `app/_layout.tsx` `RootGate` | `!isReady` |
| 生体認証ロック | `screens/BiometricLockScreen.tsx` | `biometricLockActive && pendingSession`（Native のみ） |

> `/settings/totp` は「その他」から開く。TOTP 有効化 UI は `LoginScreen` 内フローでも完結する。

Web・Android・iOSの「その他 → 表示設定」から、画面の色（端末に合わせる・明るい・暗い）と表示幅（自動・スマホ・Web）を端末ごとに保存する。明暗はログイン画面を含む共通テーマへ反映する。表示幅が「スマホ」の場合は1列を使い、その他の設定では画面ごとの必要幅を満たす場合に2列表示する。

認証後の通常画面は、解析結果の確認と割り勘を含めて共通メニューを表示する。幅768以上のWebでは左側、スマホ設定・狭いWeb・ネイティブでは下部に配置する。ネイティブのキーボード表示中は一時的に隠す。送金記録やカテゴリ一括変更などのモーダルは専用の操作欄を使う。

未保存の編集から移動する場合、Webでは編集中の画面名を見出しにした確認を表示する。「編集を続ける」は入力を保ち、「破棄する」は要求された操作を実行する。保存中は移動を止める。ブラウザーの更新・タブを閉じる操作は `beforeunload` で保護する。

ログイン・生体認証・認証済み画面の上端は、ルートレイアウトでOSのステータスバー領域を確保する。モーダルの内側ではモーダル自身のセーフエリアを適用する。

端末の生体認証によるロック解除が有効な場合は、スマホアプリの「その他 → 表示設定」で状態に応じてオン・オフを切り替えられる。オンにするときは端末の生体認証を行う。

買い物履歴、家計、精算、商品分類確認の月選択には、最近の月に加えて、世帯内にレシートが登録されている購入月を表示する。家計の月次推移は表示月を末尾に、3か月・6か月・1年・2年・3年・5年を選択して集計する。

二要素認証画面は表示時に `GET /auth/totp/status` から本人の状態を取得する。再起動後も現在のサーバー上の状態を表示し、取得に失敗した場合は再読み込みできる。保存済みの世帯名・メンバー名があれば表示する。

### 2.2 画面遷移図

```mermaid
flowchart TD
  Start[App 起動] --> Ready{isReady?}
  Ready -->|No| Loading[ActivityIndicator]
  Ready -->|Yes| Bio{生体ロック?}
  Bio -->|Yes| BioScreen[BiometricLockScreen]
  Bio -->|No| Auth{userToken?}
  Auth -->|No| Login["/login"]
  Auth -->|Yes| Routes[Expo Router Stack]

  Routes --> Home["/ HomeScreen"]
  Routes --> Hist["/history"]
  Routes --> ClassReview["/product-classification-review"]
  Routes --> Split["/history/.../split"]
  Routes --> Settle["/settlement"]
  Routes --> Stats["/stats"]
  Routes --> Tray["/tray"]
  Routes --> Scan["/scan/jobId"]
  Routes --> Admin["/admin"]
  Routes --> Cat["/admin/categories"]
  Routes --> Prompt["/admin/prompts"]
  Routes --> AdminS["/admin/stats"]
  Routes --> Reclassification["/admin/product-classification-reclassification"]
  Routes --> Rules["/admin/product-classification-rules"]
  Routes --> Totp["/settings/totp"]

  Home --> Hist & ClassReview & Stats & Tray & Settle & Admin
  Tray --> Scan
  Hist --> Split
  Admin --> Cat & Prompt & AdminS & Reclassification & Rules
```

### 2.3 セッション・ナビゲーション状態

| カテゴリ | 実装 | 用途 |
|----------|------|------|
| 認証 | `AppSessionProvider` / `useAppSession` | トークン・メンバー・ロール・TOTP・生体認証 |
| ナビ | `useAppNavigation` + Expo Router | `router.push` / `replace` / `back` |
| スキャン戻り | `scanRoutes.ts` query `returnTo` | スキャン画面の戻り先（`home` / `tray`） |
| トレイ | `ReceiptTrayProvider` | ジョブポーリング・スキャン画面起動 |

セッション本体は `authService` が AsyncStorage の `@token`, `@member_id`, `@role` 等を管理する。

### 2.4 プロバイダー階層

```
SafeAreaProvider
  └ DisplayModeProvider
       └ AppSessionProvider（features/app）
            └ RootGate（スプラッシュ / 生体ロック）
                 └ Slot（Expo Router）
                      └ (app)/_layout
                           └ ReceiptTrayProvider（ログイン時）
                                └ Stack（各ルート Screen）
```

| Context | ファイル | 役割 |
|---------|----------|------|
| `DisplayModeContext` | `contexts/DisplayModeContext.tsx` | Web 向けレイアウトモード切替 |
| `ReceiptTrayContext` | `contexts/ReceiptTrayContext.tsx` | 解析ジョブのポーリング・トレイ操作 |

---

## 3. 各画面の責務と API

### 3.1 ユーザー向け画面

| 画面 | ファイル | 主な Hook | 主要 API（Hook 内） |
|------|----------|-----------|---------------------|
| **Home** | `screens/HomeScreen.tsx` | `useHomeDashboard`, `useReceiptUpload` | `GET /receipts/latest`, `GET /stats/monthly`, `POST /receipts/upload` |
| **History** | `screens/HistoryScreen.tsx` | `useReceiptHistory` | `GET /categories`, `GET /family-groups/members`, `GET /receipts`（カーソル追加読み込み）, `PATCH /receipts/items/:id` |
| **ProductClassificationReview** | `screens/ProductClassificationReviewScreen.tsx` | `useProductClassificationReview` | `GET /product-classification/review-items`, `GET /categories`, `GET /product-types`, `PATCH /receipts/items/:id/product-classification` |
| **ProductClassificationLearningData** | `screens/ProductClassificationLearningDataScreen.tsx` | `useProductClassificationLearningData` | `GET /product-classification/learning-data`, `PATCH /product-classification/learning-data/:type/:id/deactivate` |
| **Statistics** | `screens/StatisticsScreen.tsx` | `useStatistics` | `GET /stats/monthly`, `GET /stats/advanced`, `GET /stats/product-classification`, `GET /categories`, `PATCH /receipts/items/:id` |
| **ReceiptTray** | `screens/ReceiptTrayScreen.tsx` | `ReceiptTrayContext` | `GET /receipts/jobs`, `GET /receipts/status/:id`, `POST /receipts/jobs/:id/retry`, `DELETE /receipts/jobs/:id` |
| **ReceiptScan** | `screens/ReceiptScanScreen.tsx` | `useReceiptScan` | `POST /receipts/duplicate-candidates`, `POST /receipts/commit` |
| **SplitEditor** | `screens/SplitEditorScreen.tsx` | `useSplitEditor` | `GET /family-groups/members`, `PUT /receipts/:id/splits` |
| **Settlement** | `screens/SettlementSummaryScreen.tsx` | `useSettlementSummary` | `GET /stats/settlement`, `POST /stats/settlement/transfers`, `DELETE /stats/settlement/transfers/:id` |

### 3.2 管理者向け画面（ADMIN）

| 画面 | ファイル | 主な責務 | 主要 API |
|------|----------|----------|----------|
| **AdminMenu** | `screens/AdminMenuScreen.tsx` | 管理機能へのナビゲーションハブ | なし |
| **CategoryManagement** | `screens/CategoryManagementScreen.tsx` | `useCategoryManagement` | `GET/POST/DELETE /categories` |
| **PromptEditor** | `screens/PromptEditorScreen.tsx` | Gemini プロンプトテンプレート管理 | `GET/PATCH/POST/DELETE /admin/prompts` |
| **AdminStats** | `screens/AdminStatsScreen.tsx` | AI トークン・コスト統計テーブル | `GET /admin/stats` |
| **GlobalAiBudget** | `screens/GlobalAiBudgetScreen.tsx` | 全体AI予算・通知の設定、配送履歴、全体AI予算管理者の一覧・追加・削除 | `GET/PUT /admin/ai-budget`、`GET/POST/DELETE /admin/ai-budget/managers`、`GET /admin/ai-budget/manager-candidates` |
| **ProductClassificationReclassification** | `screens/ProductClassificationReclassificationScreen.tsx` | 既存の未分類・要確認明細を安全に再評価し結果を表示 | `POST /admin/product-classification/reclassification-runs` |
| **StandardProductClassificationRules** | `screens/StandardProductClassificationRulesScreen.tsx` | 全世帯共通キーワード分類ルールの管理 | `GET/POST/PATCH /admin/product-classification/standard-rules` |

### 3.3 認証・その他

| 画面 | ファイル | 主な責務 | 主要 API |
|------|----------|----------|----------|
| **Login** | `screens/LoginScreen.tsx` | `useLoginFlow` | `/auth/resolve-family`, `/auth/login`, `/auth/totp/*`, `/auth/verify-totp` |
| **TotpSettings** | `screens/TotpSettingsScreen.tsx` | ログイン後の TOTP 有効化 | `POST /auth/totp/setup`, `POST /auth/totp/confirm` |
| **BiometricLock** | `screens/BiometricLockScreen.tsx` | Native 生体認証アンロック | なし（ローカル生体認証のみ） |

### 3.4 共有コンポーネント（画面ロジックを持つ）

| コンポーネント | ファイル | 責務 |
|----------------|----------|------|
| `ReceiptDetailComponent` | `features/receipt/components/ReceiptDetailComponent.tsx` | 履歴/統計でのレシート詳細・編集・割り勘ボタン（`useReceiptDetail`） |
| `ReceiptTrayPanel` | `components/ReceiptTrayPanel.tsx` | トレイ UI（ホーム/トレイ画面） |
| `ReceiptImageCropModal` | `components/ReceiptImageCropModal.tsx` | Web 向け画像クロップ |
| `DisplayModeSettings` | `components/DisplayModeSettings.tsx` | Web 表示モード切替（ホーム `MainToolbar`） |
| `DevEnvironmentBanner` | `components/DevEnvironmentBanner.tsx` | dev 環境バナー |

レシート編集は開始時に詳細と必要なメンバー情報を再取得する。電話番号・外税と明細の追加・削除を編集でき、按分済み明細の削除時および変更破棄時は確認する。按分済み明細の金額・数量変更時は各負担額の確認を求め、保存失敗時は入力を保持する。履歴の選択・検索条件変更・戻る、履歴と家計の詳細を閉じる操作では未保存変更の破棄を確認し、Webの再読み込みやタブを閉じる操作にはブラウザー標準の確認を使用する。システムの戻る操作などを含む全画面共通の未保存確認は別途必要。

---

## 4. 権限（ADMIN / USER）

### 4.1 フロントエンドでのゲート

| 層 | 実装 | 内容 |
|----|------|------|
| **ナビゲーション** | `HomeScreen` | `userRole === 'ADMIN'` のときのみ「管理者メニュー」を表示 |
| **ロール保持** | `AppSessionProvider` / `authService` | ログイン時 `result.member.role` → Context、ストレージ `@role` |
| **API 403** | `apiClient` レスポンス interceptor | `showAlert('アクセス権限エラー', ...)` |
| **AdminStats** | `AdminStatsScreen` | 403 時 UI にエラー帯表示 |

### 手動レシート登録（管理者）

- 導線は管理者メニューのみに置き、通常のホーム画面・レシート撮影フローには表示しない。
- 管理者は同一世帯の登録先メンバー、店舗名、購入日、明細、任意のカテゴリを入力できる。
- 画面上のロール判定は誤操作防止であり、代理登録の認可と世帯境界は `POST /api/receipts` 側で強制する。
- 保存後は選択したメンバーの履歴に通常のレシートと同じ形式で表示される。

**重要:** 管理画面（`/admin/*`）へのルートは **UI で ADMIN のみリンク表示** する。URL を直接開けば USER も遷移可能だが、**実際の制限はバックエンドの `isAdmin` ミドルウェア（403）** に依存する。

### 4.2 バックエンドとの対応

| 操作 | フロント | バックエンド |
|------|----------|-------------|
| 一般業務 API | 全 USER / ADMIN | JWT + tenantMiddleware |
| `/api/admin/*` | ADMIN のみ UI 導線 | JWT + tenant + `isAdmin` + TOTP |

詳細は [api-spec.md](./api-spec.md) §1.1 を参照。

---

## 5. 精算・按分のユーザーフロー

ホームの精算入口は画面幅にかかわらず表示する。ホームの月次支出と最新レシートは別々に取得結果を判定し、失敗時には該当箇所に再読み込みを表示する。

精算画面は月の切替時に対象月を再取得し、取得失敗時は古い残額を表示せず再読み込みを案内する。精算内訳の表は狭い画面で横スクロールする。送金記録は送金元・送金先・正の整数円を入力する記録操作で、実際の送金は行わない。入力を破棄して閉じる際は確認し、保存中の重複操作を抑止する。通信途絶などで登録結果が不明な場合は、再送する前に送金履歴の確認を案内する。

履歴一覧は購入日を日本時間の日付ごとに表示し、初回取得と追加読み込みの失敗をそれぞれ再試行できる。詳細からの按分入口はスマートフォンにも表示する。按分画面は狭い画面で画像をコンパクトにし、明細表を横スクロールできる。画面内の戻る操作とWebのページ離脱では未保存変更の破棄を確認する。

家計画面は選択月とその前月の月次統計を取得して増減を算出する。前月が0円以下なら割合は表示しない。月次、前月、商品分類、高度統計、カテゴリ取得の失敗を区別し、再取得できる。カテゴリの割合は正額カテゴリの合計が分母で、0円・負額カテゴリは割合の対象外。高度統計APIのパレートは選択月ではなくサーバーのタイムゾーンにおける現在月、推移は登録がある直近6か月であるため、それぞれ画面に対象を明示する。画像のないレシートも詳細を開ける。

確認トレイとホームの受付プレビューは、一覧の取得中・取得失敗・0件を区別する。取得失敗時は保持中の一覧を表示しつつ最新でない可能性を案内し、再読み込みできる。受付、再実行、破棄の後は進行中の一覧取得が終わってから再取得する。再実行の可否や無料枠回復時刻は既存のジョブ情報に従う。

二要素認証設定は共通ヘッダー・ボタンを使い、認証アプリのコード入力でOSのワンタイムコード自動入力を提示する。表示幅切替とログアウトなどの共通操作は読み上げ可能なボタンとして扱う。

ログインは招待コード・メンバー・パスワード・二要素認証の進行段階を表示し、各段階の案内を共通の画面色と入力スタイルで示す。初回設定と認証コードにはOSのワンタイムコード自動入力を提示し、処理中は認証要求の重複を防ぐ。認証失敗時は従来どおりパスワードまたは認証コードを消去する。生体ロックでは再試行とパスワードでの再ログインを表示する。

ログイン後は全ルート共通の下部ナビゲーションを表示する。ホーム・買い物・撮影・家計・その他を配置し、管理画面への入口はADMINだけに表示する。スキャン・按分の集中操作画面ではナビゲーションを隠す。撮影ボタンはホームへ移動して既存のカメラ／画像選択フローを起動する。ナビゲーション操作は編集中の画面が未保存変更を登録している場合、共通確認を経由する。

解析結果の確認は、合計が変わるたびに重複候補照合をやり直し、現在の入力に対する照合が終わるまで保存操作を止める。保存直前にも照合して候補を確認し、候補が多すぎる場合は保存しない。商品名・金額・数量・外税を検証し、画像がない場合も明示する。

[domain-model.md](./domain-model.md) §4–5 および [issue-87 レビュー](../reviews/issue-87/README.md) と整合する導線を以下に示す。

### 5.1 按分（割り勘）フロー

```mermaid
sequenceDiagram
  participant U as ユーザー
  participant H as HistoryScreen
  participant D as ReceiptDetailComponent
  participant S as SplitEditorScreen
  participant API as Backend API

  U->>H: 履歴を開く
  U->>H: レシートを選択
  H->>D: 詳細表示（wideはペイン、狭い画面はモーダル）
  U->>D: 「➗ 割り勘」タップ
  D->>S: onGoToSplitEditor(receipt)
  S->>API: GET /family-groups/members
  U->>S: 対象者・明細ごとの％/円を編集
  U->>S: 保存
  S->>API: PUT /receipts/:id/splits（レシート単位）
  Note over S,API: buildItemSplitSavePayload() で<br/>端数負担者を配列末尾に並べ替え
  S->>H: onBack
```

| ステップ | UI | ドメインルール |
|----------|-----|---------------|
| 1. 対象者選択 | チップ UI（先頭 = 端数負担者） | UI 上は先頭メンバーが端数吸収 |
| 2. 明細編集 | 行ごとに％/円入力、均等ボタン | `calcItemTotal()` で小計算出 |
| 3. 一括調整 | 合計行の％/金額 → 全明細にカスケード | — |
| 4. 保存 | 按分対象の明細を1回の API 呼び出しで保存 | `buildItemSplitSavePayload()` が端数負担者を **配列末尾** に移動してから送信。サーバーは一つのトランザクションで更新（[domain-model.md](./domain-model.md) §4.4） |

負額の明細は現在の負担を維持して表示し、按分更新から除外する。按分がない負額明細は支払者の負担となる。均等割りは負額を除いて適用し、負額を含む場合は合計欄の直接入力を無効にする。

レシートの支払者情報がある場合、狭い画面でも詳細から按分画面へ進める。

### 5.2 精算フロー

```mermaid
sequenceDiagram
  participant U as ユーザー
  participant Home as HomeScreen
  participant Set as SettlementSummaryScreen
  participant API as Backend API

  U->>Home: 精算サマリー
  Home->>Set: onGoToSettlement
  Set->>API: GET /stats/settlement?month=YYYY-MM
  API-->>Set: メンバー別 balance / 内訳
  U->>Set: 「＋ 送金を記録」
  Set->>API: POST /stats/settlement/transfers
  U->>Set: 送金取消（確認ダイアログ）
  Set->>API: DELETE /stats/settlement/transfers/:id
```

| 表示要素 | データソース | ドメイン対応 |
|----------|-------------|-------------|
| メンバー別カード | `summaryData[]` | `balance = (totalPaid - totalOwed) + transferredOut - transferredIn`（[domain-model.md](./domain-model.md) §5.2） |
| 内訳テーブル | 同上 | ItemSplit あり → 按分額、なし → 支払者負担（暗黙デフォルト） |
| 送金履歴 | `transferList[]` | `SettlementTransfer` の CRUD |
| 精算済バッジ | `balance ≈ 0` | — |

家計から「立て替えの精算」を開ける。家計の「この月の履歴を見る」は表示月を指定して買い物履歴を開く。

### 5.3 issue-87 との整合

| レビュー観点 | フロント実装 | 参照 |
|-------------|-------------|------|
| 按分端数（末尾メンバー） | `splitEditorSplits.ts` — `buildItemSplitSavePayload()` | [domain-model.md](./domain-model.md) §4.3–4.4, T-ref-01 / T-ref-03 |
| 精算サマリーと ItemSplit の整合 | `SettlementSummaryScreen` が API レスポンスをそのまま表示 | [domain-model.md](./domain-model.md) §5, T-ref-03 |
| 送金モーダルバリデーション | `AppFormField` + `parsePositiveYenAmount()` | [issue-87/assignment.md](../reviews/issue-87/assignment.md) |

---

## 6. レシート撮影〜登録フロー

現行の主フローは **アップロード → 確認トレイ → スキャン画面** である。

```mermaid
sequenceDiagram
  participant U as ユーザー
  participant Home as HomeScreen
  participant Tray as ReceiptTrayContext
  participant Scan as ReceiptScanScreen
  participant API as Backend API

  U->>Home: レシートを撮影・解析
  Home->>API: POST /receipts/upload
  API-->>Tray: ジョブポーリング（BullMQ 解析）
  Tray->>Scan: 解析完了 → onOpenScan
  U->>Scan: 内容確認・編集
  U->>Scan: 登録
  Scan->>API: POST /receipts/duplicate-candidates
  API-->>Scan: 世帯内の候補
  U->>Scan: 候補と画像を確認
  Scan->>API: POST /receipts/commit（確認済み候補ID）
  Scan->>Home: onSuccess → scanReturnView へ復帰
```

| 経路 | 戻り先 | トリガー |
|------|--------|----------|
| ホームから | `/` | `scanPath(jobId, 'home')` |
| トレイから | `/tray` | `scanPath(jobId, 'tray')` |

`ReceiptTrayProvider` はジョブ一覧を保持し、確認トレイの表示中かつ解析中ジョブがある間だけ約５秒ごとに状態を更新する。解析完了後、利用者がトレイからスキャン画面を開く。失敗行に元画像がある場合は「レシート画像を見る」で拡大表示できる。画像はサムネイルと共用し、取得失敗時は再読み込みできる。画像のないジョブと端末内のアップロード失敗は別の案内を出す。再実行はサーバーが許可した場合に限り、同じ画像で新規ジョブを投入する。

解析結果の保存・取消・取得失敗からの戻る操作は、元の画面が履歴にあればその画面に戻る。直接開いて履歴がない場合は指定された戻り先へ置き換える。確認トレイから連続して保存しても、トレイを追加で履歴に積まない。

解析結果のカテゴリは明細ごとに選択でき、「全明細に適用」で値引きも含む全明細に一括指定する。キャンセルまたは端末の戻る操作では選択途中のカテゴリを破棄し、各明細の入力を保持する。解析結果の確認と手動登録では商品種別を明細単位で確定できる。保存済みレシートでは「内容を編集」からカテゴリ・商品種別を変更し、商品種別の修正範囲を選択してレシートと一緒に保存する。

スキャン画面では解析結果の店舗電話番号を確認・編集できる。編集値は重複候補の検索と登録に使い、未記載の場合は空欄のまま登録する。

---

## 7. 共通 UI コンポーネント（#82〜#85）

Issue #82〜#85 で共通化された UI 部品。`frontend/src/components/ui/index.ts` からエクスポートする。

| コンポーネント / スタイル | ファイル | Issue | 主な利用画面 |
|--------------------------|----------|-------|-------------|
| `AppButton` | `components/ui/AppButton.tsx` | #82 | 全画面 |
| `AppBackButton` | `components/ui/AppBackButton.tsx` | #82 | サブ画面ヘッダー |
| `AppModalCloseButton` | `components/ui/AppModalCloseButton.tsx` | #82 | モーダル |
| `AppListItem`, `AppListColorDot` | `components/ui/AppListItem.tsx` | #82 | Home ナビグリッド、一覧 |
| `BUTTON_LABELS` | `constants/buttonLabels.ts` | #83 | 保存・取消等の表記統一 |
| `tableStyles` | `theme/tableStyles.ts` | #84 | SplitEditor, Settlement, AdminStats |
| `formStyles` | `theme/formStyles.ts` | #85 | フォーム入力全般 |
| `modalStyles` | `theme/modalStyles.ts` | #85 | AppModal, 送金モーダル |
| `AppTextInput` | `components/ui/AppTextInput.tsx` | #85 | フォーム |
| `AppFormField` | `components/ui/AppFormField.tsx` | #85 | 送金モーダル等 |
| `AppModal` | `components/ui/AppModal.tsx` | #85 | History 詳細、送金 |
| `AppSelect` | `components/ui/AppSelect.tsx` | #85 | 月選択、送金元/先 |

> issue-87 レビュー（[scope.md](../reviews/issue-87/scope.md)）では #82〜#86 の UI 共通化はスコープ外としている。本節は参照用。

### 7.1 Screen Style Pattern（#100-6 / #100-10 / #100-11）

全 Screen は **共通 theme + feature 固有 styles** の 2 層でスタイルを定義する（big-bang 移行禁止）。

| レイヤー | ファイル | 用途 |
|----------|----------|------|
| 共通レイアウト | `theme/screenLayout.ts` | `container`, `header`, `headerTitle`, `scrollContent` |
| 共通カード | `theme/cardStyles.ts` | `summaryCard`, `chartCard`, `listCard`, `section` |
| 画面固有 | `features/*/styles/*ScreenStyles.ts` または Screen 内 `StyleSheet` | ドメイン色・余白の上書き |

**ルール**

1. `theme/index.ts` バレル経由の import は **禁止**（循環参照で `spacing` が `undefined` になる）。`theme/colors`, `theme/spacing` 等を個別 import する。
2. 一覧行には `cardStyles.listCard` を使う。`chartCard`（`minHeight: 220`）はグラフ・サマリー専用。
3. 新規 Screen は API を Hook に寄せ、Screen ファイルは **UI + Hook 接続のみ**（[architecture.md](./architecture.md) §6.2）。

---

## 8. Web / モバイルの差分

### 8.1 ResponsiveContainer

**ファイル:** `frontend/src/components/ResponsiveContainer.tsx`

| 条件 | 挙動 |
|------|------|
| Web + wide + `fullWidth={false}` | `maxWidth: 600px`（`theme.layout.maxContentWidth`）+ 左右ボーダーで中央寄せ |
| `fullWidth={true}` または Native / 狭い画面 | 幅 100% |

`AppScreenShell` / ルートファイルの `fullWidth` で制御する。ホーム（`/`）のみ `fullWidth={false}`、サブ画面は原則 `true`。

### 8.2 レイアウト判定フック

| フック | ファイル | 役割 |
|--------|----------|------|
| `useResponsive` | `hooks/useResponsive.ts` | `isWideScreen`, `isDesktop`（1024px+） |
| `useIsWideLayout` | `hooks/useIsWideLayout.ts` | デフォルト breakpoint **768px**（`BREAKPOINTS.TABLET`） |
| `useIsWideHomeMenu` | `hooks/useIsWideLayout.ts` | 従来のホーム用 **600px** 判定。現在の精算入口の表示には使用しない |
| `resolveIsWideLayout` | `utils/displayLayout.ts` | Web のみ `DisplayModeContext` の `auto` / `mobile` / `web` を反映 |

### 8.3 DisplayMode（Web のみ）

`DisplayModeSettings` は **`main` 画面のツールバー** に表示する。

| モード | 挙動 |
|--------|------|
| `auto` | 画面幅で wide / narrow を判定 |
| `mobile` | 幅に関わらず狭いレイアウト（2 ペイン無効化） |
| `web` | 幅に関わらずワイドレイアウトを優先 |

Native は常に幅ベース判定。永続化は `displayModeService`（AsyncStorage）。

### 8.4 画面別レスポンシブパターン

| 画面 | Wide（768px+ 等） | Narrow / Mobile |
|------|-------------------|-----------------|
| **Home** | 精算サマリーを表示 | 精算サマリーを表示 |
| **History** | 左 350px 一覧 + 右詳細ペイン | 一覧 + 詳細は `AppModal`（sheet） |
| **Statistics** | 2 カラム系レイアウト | 1 カラム + モーダル詳細 |
| **SplitEditor** | 画像左 + テーブル右（row） | 縦積み（column） |
| **Settlement** | ヘッダー横並び（月選択 + 送金ボタン） | ヘッダー縦積み |
| **ReceiptDetail** | 支払者情報があれば按分ボタンを表示 | 支払者情報があれば按分ボタンを表示 |

### 8.5 Platform 分岐のその他

| 機能 | Web | Native |
|------|-----|--------|
| 生体認証 | 無効（ロック画面・有効化プロンプトなし） | Face ID / 指紋でロック解除 |
| 撮影 | カメラ/ギャラリー選択 → `ReceiptImageCropModal` | カメラ直接 + `allowsEditing` |
| FormData アップロード | `Content-Type` 自動 | `multipart/form-data` 明示（`apiClient`） |
| アラート | `showAlert` / `showConfirmDialog` | 全プラットフォーム統一（#100-13） |

---

## 9. ファイル早見表

```
frontend/
├── app/                                 # Expo Router ルート
│   ├── _layout.tsx                      # ルートレイアウト・AppSessionProvider
│   ├── login.tsx
│   └── (app)/
│       ├── _layout.tsx                  # 認証ゲート・ReceiptTrayProvider
│       ├── index.tsx                    # Home
│       ├── history.tsx
│       ├── stats.tsx
│       ├── tray.tsx
│       ├── settlement.tsx
│       ├── scan/[jobId].tsx
│       ├── history/[receiptId]/split.tsx
│       ├── settings/totp.tsx
│       └── admin/                       # categories, prompts, ...
└── src/
    ├── screens/                         # 薄型 Screen（UI）
    ├── features/                        # Hook + サブコンポーネント + styles
    │   ├── app/                         # useAppSession, useAppNavigation
    │   ├── auth/                        # useLoginFlow
    │   ├── home/                        # useHomeDashboard, useReceiptUpload
    │   ├── history/                     # useReceiptHistory
    │   ├── receipt/                     # useReceiptDetail, useReceiptScan
    │   ├── stats/                       # useStatistics
    │   ├── settlement/                  # useSettlementSummary, useSplitEditor
    │   └── category/                    # useCategoryManagement
    ├── api/                             # categoryApi, receiptApi, statsApi
    ├── mappers/                         # statsMapper 等
    ├── components/
    │   ├── ResponsiveContainer.tsx
    │   ├── ReceiptTrayPanel.tsx
    │   └── ui/                          # 共通 UI (#82–#85)
    ├── contexts/
    │   ├── DisplayModeContext.tsx
    │   └── ReceiptTrayContext.tsx
    ├── hooks/
    │   ├── useResponsive.ts
    │   └── useIsWideLayout.ts
    ├── utils/
    │   ├── apiClient.ts
    │   ├── alertMessage.ts              # showAlert
    │   ├── confirmDialog.ts
    │   └── splitEditorSplits.ts
    ├── types/
    └── theme/
        ├── screenLayout.ts              # Issue #100-6
        ├── cardStyles.ts                # Issue #100-6
        ├── tableStyles.ts               # Issue #84
        ├── formStyles.ts                # Issue #85
        └── modalStyles.ts               # Issue #85
```

---

## 10. テストからのフィードバック

[findings.md](../testing/findings.md) の該当項目と本ドキュメントの対応:

| ID | 内容 | 本書での記述 |
|----|------|-------------|
| T-ref-01 | 按分端数は配列末尾メンバーに残額 | §5.1 — `buildItemSplitSavePayload()` |
| T-ref-03 | Frontend payload 末尾配置と Backend allocate 一致 | §5.1, §5.3 |
| — | 精算サマリーと ItemSplit の整合 | §5.2, §5.3 |
