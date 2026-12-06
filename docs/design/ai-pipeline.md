# 3層正規化 & AI パイプライン（As-built）

Epic: [#276 Issue #90](https://github.com/yama180sx/receipt-ai-app/issues/276)  
子 Issue: [#295 Issue #90-4](https://github.com/yama180sx/receipt-ai-app/issues/295)  
計画: [plan.md](./plan.md)

本ドキュメントは **実装準拠（as-built）** で記述する。Gemini 解析・BullMQ 非同期処理・Store 正規化と商品分類の挙動を正とし、API 詳細は [api-spec.md](./api-spec.md)（#90-3）、システム構成は [architecture.md](./architecture.md)（#90-1）を参照する。

| 資料 | 内容 |
|------|------|
| [architecture.md](./architecture.md) §5.2 | 非同期解析のシーケンス概要（#90-1） |
| [api-spec.md](./api-spec.md) §5.3, §6 | upload / commit / ジョブ API（#90-3） |
| [domain-model.md](./domain-model.md) §3.4 | Store と商品分類の精算との関係（#90-2） |
| [MILESTONE_PHASE1.md](../MILESTONE_PHASE1.md) | 3層正規化の設計起源 |

---

## 1. 概要

RecAIpt の AI パイプラインは、レシート画像を **Google Gemini** で構造化し、ユーザー確認後に **PostgreSQL へ永続化** する。AI の揺らぎを抑える **3層正規化** と、解析と保存の **責務分離**（`analyzeOnly` / `commit`）が中核である。

| コンポーネント | 実装 | 役割 |
|----------------|------|------|
| Gemini API | `backend/src/services/geminiService.ts` | 画像 → JSON（店名・日付・明細・税額） |
| 解析サービス | `backend/src/services/receipt/receiptAnalysisService.ts` | `analyzeOnly` |
| ジョブキュー | `backend/src/queues/receiptQueue.ts` | BullMQ キュー `receipt-analysis` |
| Worker | `backend/src/workers/receiptWorker.ts` | 非同期で `analyzeOnly` を実行 |
| 正規化 | `backend/src/utils/normalizer.ts` | NFKC・店舗名寄せ |
| プロンプト | DB `PromptTemplate` + Admin API | 世帯別プロンプト管理 |

---

## 1.1 商品分類 AI の契約境界

商品分類はレシート画像解析とは別の AI 呼び出しとして扱う。画像や自由入力の分類候補を渡さず、類似検索などで絞り込んだ候補だけを Gemini に提示する。

| 項目 | 内容 |
|------|------|
| プロンプトキー | `PRODUCT_CLASSIFICATION`（`PromptTemplate` の世帯別レコード） |
| Provider | `ProductClassificationProvider` / `GeminiProductClassificationProvider` |
| 入力 | `familyGroupId`、任意の店舗名、明細 ID・OCR 名・正規化名・候補の商品種別（標準カテゴリを含む） |
| 出力 | 明細 ID、候補内の商品種別 ID または `null`、`high` / `medium` / `low` の確信度 |
| 検証 | JSON スキーマ、明細 ID の重複・未知 ID、候補外商品種別、確信度を全件検証する。不正な応答はバッチ全体を拒否する。 |
| 永続化 | Provider / 契約検証層は DB に保存しない。保存後の統合サービスが結果を反映し、利用量記録は別途の分類フローが担当する。 |

実装は `backend/src/ai/productClassificationAiService.ts` を契約境界とする。Provider は Gemini の生テキストを返し、サービス層が契約検証済みの結果だけを後続処理へ渡す。これにより、AI が候補外の種別を返しても保存処理へ到達しない。

`productClassificationAiIntegrationService.ts` は、レシート・明細の保存完了後に候補を持つ `needs_review` 明細だけを一括送信する。承認済みの明細名パターンに一致する負額の値引き・アプリ適用行は、候補作成前に `not_applicable` として保存されるため、AI入力に含まれない。`high` の候補内選択だけを `classified` / `ai` として確定し、それ以外・未返却結果は候補を残した `needs_review` とする。AI通信・検証・反映の失敗は記録して吸収し、レシート保存を失敗させない。失敗監査には設定モデル名と、`http_429`・`network_etimedout`・`prompt_not_found`・`response_validation` などの安全な固定コードだけを保存し、生の例外文や認証情報は保存しない。

---

## 2. 3層正規化

フェーズ1（[MILESTONE_PHASE1.md](../MILESTONE_PHASE1.md)）で定義した設計思想を、現行実装に沿って整理する。3 層は **適用タイミング** が異なる。

```mermaid
flowchart LR
    subgraph layer1 [1. 形式の正規化]
        NFKC["sanitize / getCleanText<br/>Unicode NFKC"]
    end

    subgraph layer2 [2. 表記の正規化]
        Store["Store.officialName + aliases<br/>normalizeStoreName"]
    end

    subgraph layer3 [3. 意味の正規化]
        Classification["確定履歴 / 世帯別辞書 / 標準ルール<br/>商品種別分類"]
    end

    Gemini[Gemini 生出力] --> NFKC
    NFKC --> Analyze[analyzeOnly<br/>カテゴリ推定]
    Analyze --> Confirm[ユーザー確認画面]
    Confirm --> Store
    Store --> Classification
    Classification --> DB[(Receipt / Item / 分類候補)]
```

### 2.1 形式の正規化（Automatic）

**目的**: 全角・半角、括弧、大文字小文字の揺れを統一し、マスタ照合のキーを安定させる。

| 項目 | 内容 |
|------|------|
| 実装 | `getCleanText` / `sanitize`（`normalizer.ts`） |
| 処理 | Unicode **NFKC** → 小文字化 → 制御文字除去 → 連続空白を 1 つに |
| 適用タイミング | 解析直後の店名・品名クリーニング、店舗・商品分類の検索キー、commit 時の `Item.normalizedName` |

```typescript
// normalizer.ts — 形式正規化の核心
.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim()
```

### 2.2 表記の正規化（Master-driven）

**目的**: OCR が返す表記ゆれ（例: `コストコ` ⇔ `COSTCO`）を、世帯マスタの正式名称に寄せる。

| 項目 | 内容 |
|------|------|
| モデル | `Store`（`officialName`, `aliases: Json`）— 世帯スコープ |
| 実装 | `normalizeStoreName`（`normalizer.ts`） |
| 適用タイミング | **`commit` 時**（`saveConfirmedReceipt` 内）。解析中は Gemini 生出力をそのまま UI に表示 |
| 照合ロジック | 正規化済み OCR 店名が、正規化済み `officialName` または `aliases` のいずれかを **部分一致** で含む場合、`officialName` を採用 |

> Store は世帯別マスタとしてseedされ、現行UIにはStore CRUD画面・APIはない。精算計算には影響しない（[domain-model.md §3.4](./domain-model.md)）。

### 2.3 意味の正規化（商品分類）

**目的**: 商品名を根拠付きの商品種別へ分類し、世帯内の確定履歴・辞書を次回以降に再利用する。

| 項目 | 内容 |
|------|------|
| モデル | `ProductClassificationHistory`、`HouseholdProductDictionary`、`StandardProductClassificationRule`、`ProductClassificationCandidate` |
| キー | `getCleanText(品名)` による `normalizedName`。世帯固有データは `familyGroupId` で分離 |
| 適用タイミング | 解析画面表示時とcommit時に同じ分類優先順位で評価する。候補はcommit時に`Item`へ保存し、分類AIは保存後に要確認明細だけを処理する |

**商品種別分類の優先順位**（`productClassificationService`）:

1. 値引き・アプリ適用行を`not_applicable`として除外
2. 世帯内の確定履歴
3. 有効な世帯別辞書
4. 有効な全世帯共通の標準分類ルール
5. 類似検索候補（商品種別は確定せず`needs_review`）
6. 保存後の分類AI（候補内かつhigh確信度だけ確定）

家計簿の初期`categoryId`は、別途`categoryEstimationService`が世帯内`Category.keywords`の一致、なければ「その他」カテゴリで推定する。

---

## 3. 解析と永続化の責務分離

Issue #49-8 / #71 により、**AI 解析（読み取り）** と **DB 保存（書き込み）** は明確に分離されている。これが本パイプラインの最重要設計判断である。

| フェーズ | 関数 / エンドポイント | DB 書き込み | 説明 |
|----------|----------------------|-------------|------|
| 解析のみ | Worker → `analyzeOnly` | **なし** | Gemini 呼び出し、カテゴリ推定、バリデーション。結果は BullMQ `returnvalue` に保持 |
| 結果参照 | `GET /api/receipts/status/:jobId` 等 | **なし** | 完了ジョブの `parsedData` をフロントへ返却 |
| ユーザー確認 | `ReceiptScanScreen`（フロント） | **なし** | 店名・明細・税額・カテゴリを編集 |
| 確定保存 | `POST /api/receipts/commit` → `commitReceipt` | **あり** | 重複チェック、Store正規化、Receipt / Item・商品分類候補作成、`ApiUsageLog`紐付け |

**解析のみで行うこと**（`analyzeOnly`）:

- Gemini API 呼び出し（`analyzeReceiptImage`）
- 明細への初期`categoryId`付与（世帯内`Category.keywords`による推定）と、商品種別分類の表示用評価
- 閾値ベースの警告生成（`validationService.validateReceiptItems`）
- OCRの`ApiUsageLog`はGemini解析内で作成（`receiptId` はcommitまで未設定）。有効な`AiPricingRevision`が登録済みなら、呼出し開始時点のIDも保存する

**commit で初めて行うこと**（`saveConfirmedReceipt`）:

- `normalizeStoreName` による店舗名寄せ
- 重複レシート判定（409 `DUPLICATE`）
- `Receipt` / `Item` のトランザクション作成
- `Item`と`ProductClassificationCandidate`を含むトランザクション保存
- `ApiUsageLog.receiptId` の紐付け
- 同一 `imagePath` の再 commit は **冪等**（既存 Receipt を返却）

> レガシー関数 `processAndSaveReceipt`（解析＋保存一括）は残存するが、通常フロー（upload → Worker → commit）では **使用しない**。

---

## 4. レシート解析フロー

### 4.1 全体シーケンス

```mermaid
sequenceDiagram
    participant C as Client
    participant API as Backend API
    participant FS as uploads/
    participant Q as BullMQ Queue
    participant W as receiptWorker
    participant G as Gemini
    participant DB as PostgreSQL

    C->>API: POST /api/receipts/upload (multipart)
    API->>API: 元画像の SHA-256 を世帯内で照合
    alt 同じ画像が保存済み・解析中
        API-->>C: 202 { status: "already_saved" | "existing_job" }
    else 初回画像
        API->>FS: sharp → WebP 保存
    API->>Q: add("analyze-receipt", { memberId, familyGroupId, imagePath })
    API-->>C: 202 { jobId }
    end

    loop トレイ表示中・解析中のみポーリング（約 5 秒間隔）
        C->>API: GET /api/receipts/jobs
        API->>Q: getJobs（本人ジョブのみ）
        API-->>C: ジョブ一覧（state, parsedData サマリ）
    end

    Q->>W: dequeue
    W->>W: runWithTenant → analyzeOnly
    W->>G: analyzeReceiptImage
    G-->>W: ParsedReceipt + usageLogId
    W->>W: カテゴリ推定・バリデーション
    W-->>Q: returnvalue（DB 未保存）

    C->>API: GET /api/receipts/status/:jobId
    API-->>C: completed + result + duplicateSuspected

    Note over C: ReceiptScanScreen で確認・編集

    C->>API: POST /api/receipts/commit
    API->>DB: saveConfirmedReceipt（正規化・学習・永続化）
    API->>Q: job.remove（jobId 指定時）
    API-->>C: 201 { receipt }
```

### 4.2 各ステップの詳細

#### アップロード（`POST /api/receipts/upload`）

| 項目 | 内容 |
|------|------|
| 画像処理 | multer 受信（最大10 MiB）→ 事前検査（復号可否・最小寸法・ほぼ単色の白紙/黒紙）→ 元バイト列の SHA-256 を**同一世帯内だけ**で照合 → 初回だけ sharp で向きを補正し、寸法を縮小せず WebP（quality 75）で保存。入力画像は端末側で加工される場合がある |
| 保存先 | `backend/uploads/receipt-{timestamp}-{random}.webp` |
| レスポンス | 初回は `202 Accepted` + `{ jobId, status: "queued" }`。同じ元画像が保存済みなら `status: "already_saved"`、未確定ジョブがあれば `status: "existing_job"` を返し、Gemini を再実行しない。SHA-256 は照合専用で、API・画面・ログには含めない。 |
| 実装 | `receiptRoutes.ts`（ルート定義）/ `receiptController.uploadReceipt` |

SHA-256 は WebP 変換・向き補正より前のアップロード byte 列から計算する。PR #944 の寸法縮小撤去は、同一画像ハッシュの照合条件を変更しない。ハッシュで検出できるのは同じ byte 列の再送であり、トリミング・再圧縮・端末側変換後の画像は別ハッシュになる。Gemini は保存後の WebP 全体を受け取るため、解像度変更は画像の読み取り結果には影響し得るが、撮影・トリミング差や AI 抽出値の揺れによる候補見逃しを防ぐものではない。

購入日時は `YYYY-MM-DD` または `YYYY-MM-DD HH:mm` を日本時間として解釈し、DB の `timestamptz` には対応する時点を保存する。API の ISO 日時（UTC）も同じ時点として受け付ける。日付だけの入力は日本時間の 00:00 とする。保存前の重複候補は世帯・合計額・日時（時刻ありは前後1分、日付のみは日本時間の同一日）が一致し、店舗名（世帯別別名を含む）または印字電話番号が一致するものを対象にする。電話番号は日本国内番号として正規化できた値だけを比較する。これは確認候補の抽出条件であり、AI が店舗・日時・金額を候補範囲外に誤抽出した場合や、電話番号も店舗名も異なる場合の同一レシート検出を保証しない。

事前検査を通過しても、紙のしわ・影だけが写った画像のように局所的な濃淡を持つ非レシート画像は残り得る。この場合はGemini応答後に、店舗名・購入日時・明細・正の合計がすべて欠ける空結果を失敗として扱い、空の確認画面を表示しない。確認トレイにはNode.jsやGeminiの内部エラーではなく、日本語の利用者向け失敗理由だけを表示する。画像内容をAIで事前分類する処理は費用削減にならないため行わない。

#### ジョブ監視（フロント）

| 項目 | 内容 |
|------|------|
| ポーリング | 確認トレイの表示中かつ解析中ジョブがある間、５秒ごとに `GET /api/receipts/jobs` を取得。アプリが非アクティブの間は取得しない |
| 確認トレイ | `ReceiptTrayContext` — 完了ジョブを一覧表示し、`ReceiptScanScreen` へ遷移 |
| 重複警告 | 完了ジョブに `duplicateSuspected` / `existingReceiptId` を enrich |
| 破棄 | `DELETE /api/receipts/jobs/:jobId` — キュー除去 + 未保存画像削除 |
| 失敗ジョブの再実行 | `POST /api/receipts/jobs/:jobId/retry` — 元画像が残る本人の Gemini 日次クォータ超過だけを同じ画像で再投入。自動再試行はしない |

#### 確認画面（`ReceiptScanScreen`）

ユーザーが保存前に以下を編集できる:

- 店名、購入日時、外税（`taxAmount`）、明細（品名・単価・数量・カテゴリ）
- 確定時に `parsedData`（`usageLogId` 含む）、`imagePath`、`validation`、`jobId` を `commit` へ POST

#### 確定保存（`POST /api/receipts/commit`）

[api-spec.md §5.3](./api-spec.md) 参照。409 時は `{ message: "DUPLICATE", existingId }`。

---

## 5. BullMQ Queue / Worker

Valkey（Redis互換）上の BullMQ が **API プロセスと Gemini 呼び出しを非同期化** する。Queue（投入側）と Worker（実行側）の役割分担は以下のとおり。接続先サービス名と`REDIS_*`設定名はBullMQ/ioredis互換のため維持する。

```mermaid
flowchart TB
    subgraph api [Backend API プロセス]
        Upload["POST /upload"]
        QueueInst["receiptQueue<br/>(Queue インスタンス)"]
        StatusAPI["GET /jobs, /status"]
    end

    subgraph redis [Valkey（Redis互換）]
        Jobs[("receipt-analysis<br/>ジョブストア")]
    end

    subgraph worker [Backend Worker<br/>同一コンテナ・同一プロセス]
        WorkerInst["receiptWorker<br/>(Worker インスタンス)"]
        Analyze["analyzeOnly()"]
    end

    Upload -->|"add(jobData)"| QueueInst
    QueueInst --> Jobs
    Jobs -->|"dequeue"| WorkerInst
    WorkerInst --> Analyze
    Analyze -->|"returnvalue"| Jobs
    StatusAPI -->|"getJob / getJobs"| Jobs
```

### 5.1 Queue（`receiptQueue.ts`）

| 項目 | 値 |
|------|-----|
| キュー名 | `receipt-analysis` |
| ジョブ名 | `analyze-receipt` |
| ジョブデータ | `{ memberId, familyGroupId, imagePath }` |
| リトライ | `attempts: 3`, exponential backoff 5s |
| 完了保持 | `removeOnComplete: false`（利用者が登録または破棄するまで保持。変更前に投入されたジョブには従来設定が残る） |
| 失敗保持 | `removeOnFail: false` |

**責務**: ジョブの enqueue のみ。Gemini は呼ばない。

### 5.2 Worker（`receiptWorker.ts`）

| 項目 | 値 |
|------|-----|
| 起動 | `server.ts` の `import './workers/receiptWorker'`（本番・開発サーバーのみ） |
| concurrency | 5 |
| テナント | `runWithTenant({ familyGroupId, memberId })` で AsyncLocalStorage 設定 |
| 処理 | `analyzeOnly({ familyGroupId, memberId }, imagePath)` → 戻り値を `job.returnvalue` に格納 |
| テスト | `createApp()` 経路では **import しない**（Valkey 未接続回避 — #91-3） |

**責務**: Gemini 解析とカテゴリ推定。**Receipt テーブルへの書き込みは行わない**。

### 5.3 ジョブ所有権

| ルール | 内容 |
|--------|------|
| 一覧・参照 | `familyGroupId` + `memberId` が一致するジョブのみ |
| 404 秘匿 | 他世帯・他メンバーのジョブ ID は 404（存在を漏らさない） |
| commit 後 | `removeReceiptJobAfterCommit` — キューから除去（画像は Receipt に紐づくため残す） |
| 破棄 | `discardReceiptJobForMember` — キュー除去 + 未保存画像ファイル削除 |
| 再実行 | `retryFailedReceiptJobForMember` — `failed` 状態・元画像・再実行ポリシーを検証後、新規ジョブを投入して元の失敗ジョブを除去。Gemini 日次クォータ超過時は次の太平洋時間午前0時以後だけ手動再実行できる。自動再投入はしない |

---

## 6. Gemini 連携

### 6.1 設定

| 環境変数 | デフォルト | 用途 |
|----------|------------|------|
| `GEMINI_API_KEY` | — | API キー（必須） |
| `GEMINI_RECEIPT_MODEL` | `gemini-3.5-flash-lite` | レシート画像OCR・構造化に使う固定モデルID。`*-latest` の別名は禁止 |
| `GEMINI_PRODUCT_CLASSIFICATION_MODEL` | `gemini-3.5-flash-lite` | 商品分類に使う固定モデルID。OCRとは独立に切替可能 |
| `GEMINI_RETRY_COUNT` | `3` | 429 / 5xx リトライ回数 |
| `GEMINI_RETRY_DELAY` | `2000` | 初回リトライ待機 ms（指数バックオフ） |
| `RECEIPT_MANUAL_RETRY_LIMIT` | `1` | 1レシートあたりの手動再実行上限。変更時は worker / API の再起動が必要。Gemini 日次クォータ超過は次の太平洋時間午前0時以後に限る |
| `RECEIPT_MANUAL_RETRY_FAILURE_CODES` | `gemini_daily_quota` | 手動再実行を許可する失敗コード（カンマ区切り）。現行の候補は `gemini_daily_quota`、`http_429`、`http_5xx` |

### 6.2 解析処理（`analyzeReceiptImage`）

1. **プロンプト構築** — DB から**解析対象世帯に限定して** `PromptTemplate`（`key=RECEIPT_ANALYSIS`, `isActive=true`）を取得。`domainHints` があれば業態別指示を追記
2. **JSON モード** — `responseMimeType: "application/json"` で構造化出力
3. **算術整合性チェック** — `(Σ price×quantity) + taxAmount = totalAmount`（許容誤差 1 円）
4. **自己修復リトライ** — 不整合時、同じ世帯の `RECEIPT_ANALYSIS_REPAIR` の有効版と前回 JSON を含めて 1 回再解析。再解析の指示もDBで管理し、トークンは同一 `ApiUsageLog` に累積する。再解析指示がなければ失敗とする。

店舗電話番号を重複候補判定に使う場合は、世帯ごとの有効な `RECEIPT_ANALYSIS` と `RECEIPT_ANALYSIS_REPAIR` に、レシート上で「店舗の電話番号」と確認できる番号を `storePhoneNumber` として出力し、未記載・判読不能なら `null` とする指示を追加する。FAX、問い合わせ窓口、推測した番号は含めない。プロンプト本文は管理画面で新しい版として登録し、コードやマイグレーションへ固定文を埋め込まない。旧プロンプトの解析結果や手動登録では電話番号が `null` となり、店舗名・別名による従来判定を使う。
5. **API リトライ** — 429 / 5xx は `withRetry` で最大 3 回

### 6.3 出力スキーマ（`ParsedReceipt`）

```json
{
  "storeName": "店舗名",
  "storePhoneNumber": null,
  "purchaseDate": "YYYY-MM-DD HH:mm",
  "totalAmount": 1500,
  "taxAmount": 0,
  "items": [
    { "name": "品名", "price": 300, "quantity": 1 }
  ],
  "usageLogId": 99
}
```

| フィールド | 備考 |
|------------|------|
| `taxAmount` | 外税のみ。内税レシートは `0`（プロンプトで指示） |
| `storePhoneNumber` | レシート上の店舗電話番号。未記載・判読不能なら `null`。DB列には国内番号の数字のみを保存 |
| `price` / `quantity` | 小数可（ガソリンスタンド等） |
| `usageLogId` | サーバー側で付与。commit 時に `Receipt` へ紐付け |

共通指示は、商品価格を印字どおり抽出し、行合計と印字された単価・数量を区別し、商品直下・小計付近の値引きを別の負額明細として返すよう求める。内税は再加算しない。ただし指示の遵守は保証できず、算術一致も印字との一致を保証しない。行合計の画像上の印字を独立した根拠として検証する仕組みはなく、現行スキーマは内税・外税の根拠や値引きの種別を構造化して保持せず、税額の機械的な補正もしないため、引き続き確認と実画像での評価が必要である。

### 6.4 トークン使用量（`ApiUsageLog`）

| タイミング | 操作 |
|------------|------|
| 初回解析 | `ApiUsageLog.create`（`familyMemberId`, トークン数, `modelId`, `durationMs`, 有効なら`pricingRevisionId`、世帯別プロンプトID・版・本文SHA-256） |
| 自己修復リトライ | 同一レコードへtokenと`durationMs`を`increment`で累積し、`selfRepairRetryCount`を加算。再解析テンプレートID・版と、初回指示と再解析指示を結合したハッシュを保存する（前回の解析値はハッシュに含めない） |
| commit 成功 | `ApiUsageLog.receiptId` を更新（1 対 1 紐付け） |
| 手動登録 | `usageLogId` なし（AI コスト対象外） |

管理者は `GET /api/admin/stats/cost` で世帯別トークン使用量・概算コストを参照できる（[api-spec.md §4.7](./api-spec.md)）。

### 6.5 抽出安定性の評価

算術不整合を含む試行を継続して調査する `npm run ocr:diagnose` の安全な実行・期待値・比較手順は [receipt-ai-diagnostics.md](../testing/receipt-ai-diagnostics.md) を参照する。実値の出力は明示指定時のみである。

`npm run ocr:stability-evaluate` は、秘密情報・実利用者データを含まないテスト用レシートを同一条件で2〜10回解析し、`storeName`・`purchaseDate`・`totalAmount` の組合せが何通りになったかを集計する。実行には `RECEIPT_STABILITY_IMAGE_PATH`、`RECEIPT_TEST_FAMILY_GROUP_ID`、`RECEIPT_TEST_MEMBER_ID` を明示指定する。API呼び出しと通常の利用量ログを発生させるため、dev環境のテスト画像だけに使用する。

出力にはモデルID、実行回数、組合せ数、各組合せの件数と店名・日時・金額が含まれる。画像本文・明細・認証情報は表示しない。実在レシートを扱う場合、結果の共有時には店名・日時・金額を伏せる。モデルまたはプロンプトを変える前後で同じ画像・同じ回数を比較し、`ApiUsageLog` のプロンプト来歴と併せて評価する。

---

## 7. プロンプトテンプレート（Admin）

Gemini へ渡すシステムプロンプトは **ハードコードではなく DB 管理** である。管理者が `PromptEditorScreen` から編集し、次回解析から反映される。

### 7.1 データモデル（`PromptTemplate`）

| フィールド | 説明 |
|------------|------|
| `key` | 用途識別子。初回は `RECEIPT_ANALYSIS`、再解析は `RECEIPT_ANALYSIS_REPAIR` |
| `name` / `description` | 管理用ラベル |
| `systemPrompt` | Gemini へ渡す本体（Chain-of-Thought 指示・JSON スキーマ含む） |
| `domainHints` | 業態別追加指示（JSON。例: `gas_station`, `pharmacy`） |
| `isActive` | 同一 `key` で 1 件のみ `true`（activate API で切替） |
| `familyGroupId` | 世帯スコープ（#93-4） |

初期 seed: `backend/prisma/seeds/household_settings.json`。管理画面の編集はDBだけに反映し、初期データへ反映する場合はレビューしたJSONを明示更新する。

### 7.2 取得ロジック

`geminiService.buildPrompt()` が解析直前に DB を参照する。

- 条件: 初回は `key = "RECEIPT_ANALYSIS"`、再解析は `key = "RECEIPT_ANALYSIS_REPAIR"`。いずれも `isActive = true`
- 世帯フィルタ: Worker 内 `runWithTenant` により Prisma 拡張が `familyGroupId` を自動注入
- `domainHints` がある場合、`systemPrompt` 末尾に `### 業態別特別指示:` として結合

### 7.3 管理 API

| メソッド | パス | 説明 |
|----------|------|------|
| GET | `/api/admin/prompts` | 一覧 |
| POST | `/api/admin/prompts` | 新規作成（`isActive=true` 時は同 key を非アクティブ化） |
| PATCH | `/api/admin/prompts/:id` | 更新 |
| PATCH | `/api/admin/prompts/:id/activate` | アクティブ切替 |
| DELETE | `/api/admin/prompts/:id` | 削除 |

保護: JWT + tenant + `ADMIN` + TOTP（[api-spec.md §4.7](./api-spec.md)）

管理画面の変更はJSONへ自動同期しない。

---

## 8. バリデーションと重複検知

### 8.1 解析後バリデーション（`validationService`）

`analyzeOnly` 完了時に閾値チェックを行い、`validation.isSuspicious` / `validation.warnings` を返す。DB には保存しない。

| チェック | 内容 |
|----------|------|
| 単価上限 | カテゴリ別 `VALIDATION_THRESHOLDS.maxUnitPrice` |
| 数量上限 | `maxQuantity` |
| 行合計 | `price × quantity` と `amount` の乖離（10 円超） |

フロントは警告を表示するが、ユーザー判断で commit 可能。

### 8.2 重複レシート（`duplicateReceiptService`）

| タイミング | 挙動 |
|------------|------|
| ジョブ一覧 / status | read-only で `duplicateSuspected` を enrich |
| commit | 確認した候補IDと現在の候補を照合し、未確認の候補がある場合は **409**。同じ世帯の保存はトランザクションの世帯単位ロックで直列化する |
| 同一 imagePath | 冪等 — 既存 Receipt を返却（409 ではない） |

確認画面では店舗名・日時・金額を編集できる。欠落した日時は現在日時で補完せず、入力を求める。保存前に同一世帯・同額・日時（時刻があれば前後１分、日付のみなら当日）の候補を取得し、電話番号または世帯別店舗マスタと限定的な表記変換による店名の一致を確認する。電話番号が異なる場合も、店名が一致すれば従来どおり候補に含める。比較画面には候補となった理由と両レシートの店舗電話番号を表示し、通常の詳細画面でも保存済み番号を確認できる。候補の画像は今回の画像と上下に並べて確認でき、候補が未確認のまま新たに現れた場合は再確認する。電話番号・店名の両方に揺れがある場合は見逃す可能性がある。詳細は ADR-020 を参照。

---

## 9. テスト時のモック方針（#91-7）

Gemini API と BullMQ Worker は **非決定論・外部依存** のため、自動テストではモックする。

| 対象 | 方針 | 根拠 |
|------|------|------|
| Gemini | レシート解析フローは `ReceiptAnalysisProvider` を差し替え、直接依存のテストだけ `vi.mock()` を使う | [testing/plan.md §4](../testing/plan.md) |
| BullMQ Worker | テスト時は `server.ts` / `receiptWorker` を import しない | `app.ts` / `server.ts` 分離（#91-3） |
| Valkey / Queue | Supertest結合テストはファイル先頭で `test/mockReceiptQueue` を import し、Valkey接続なしで API のみ検証する | `mockReceiptQueue.ts` |
| normalizer | `getCleanText` は単体テスト、Prisma依存の `normalizeStoreName` はDB結合テスト | [testing/plan.md §4](../testing/plan.md) |

実Gemini OCR・実Valkey Workerを通すE2Eは [testing/plan.md §3](../testing/plan.md) のスコープ外とし、手動回帰で確認する。

---

## 10. 実装ファイル索引

| パス | 内容 |
|------|------|
| `backend/src/services/geminiService.ts` | Gemini 呼び出し・プロンプト・算術チェック |
| `backend/src/services/receipt/receiptAnalysisService.ts` | OCR結果の初期カテゴリ・商品分類評価 |
| `backend/src/services/receipt/receiptCommitService.ts` | commitとジョブ削除の編成 |
| `backend/src/services/receipt/receiptCommitPersistence.ts` | Receipt / Item / 候補のトランザクション保存 |
| `backend/src/workers/receiptWorker.ts` | BullMQ Worker |
| `backend/src/queues/receiptQueue.ts` | キュー定義 |
| `backend/src/services/receiptJobService.ts` | ジョブ一覧・enrich・破棄・失敗ジョブ再実行 |
| `backend/src/utils/normalizer.ts` | 3層正規化（形式・表記） |
| `backend/src/services/category/categoryEstimationService.ts` | 初期カテゴリ推定 |
| `backend/src/controllers/adminController.ts` | プロンプト CRUD |
| `frontend/src/contexts/ReceiptTrayContext.tsx` | 確認トレイ |
| `frontend/src/screens/ReceiptScanScreen.tsx` | 確認・編集画面 |

---

## 11. 関連資料

- [architecture.md](./architecture.md) — Docker / Valkey / Worker 起動
- [api-spec.md](./api-spec.md) — upload / commit / jobs API
- [domain-model.md](./domain-model.md) — Store / 商品分類 / ApiUsageLog
- [MILESTONE_PHASE1.md](../MILESTONE_PHASE1.md) — 3層正規化の起源
- [testing/plan.md](../testing/plan.md) — テスト計画・モック方針（#91）
