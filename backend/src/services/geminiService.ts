import { GoogleGenerativeAI } from "@google/generative-ai";
import { createHash, randomUUID } from 'crypto';
import * as fs from "fs";
import * as path from "path";
import logger from "../utils/logger";
import { getHttpStatusFromError, isRetryableHttpError } from "../utils/httpError";
import type { ParsedReceipt } from "../types/receipt";
import { findActivePromptTemplateByKeyForFamilyGroup } from "../repositories/promptRepository";
import {
  createApiUsageLog,
  incrementApiUsageLogTokens,
} from "../repositories/apiUsageLogRepository";
import { findEffectiveAiPricingRevision } from '../repositories/aiPricingRevisionRepository';
import { AiUsagePurpose, type AiPricingRevision } from '#prisma';
import { Prisma } from '#prisma';
import { releaseAiBudgetReservation, reserveAiBudget } from './aiBudget/aiBudgetGuardService';
import { getConfiguredReceiptModelId } from '../config/geminiModel';

export type { ParsedItem, ParsedReceipt } from "../types/receipt";

/** 実データは呼出元のメモリだけで扱い、ログやDBには保存しない。 */
export type ReceiptDiagnosticAttempt = {
  phase: 'initial' | 'repair';
  data: ParsedReceipt;
  arithmeticDiff: number | null;
  durationMs: number;
  promptTemplateId: number;
  promptTemplateVersion: number;
  promptFingerprint: string;
  promptSource: 'template' | 'diagnostic_override';
  promptTokens: number | null;
  responseTokens: number | null;
  pricingRevisionId: number | null;
  estimatedCostJpy: string | null;
};

export class ReceiptArithmeticError extends Error {
  constructor(diff: number) {
    super(`Gemini解析結果の算術整合性を確認できませんでした（差分:${diff}円）。`);
    this.name = 'ReceiptArithmeticError';
  }
}

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);

const GEMINI_MODEL = getConfiguredReceiptModelId();
const RETRY_COUNT = parseInt(process.env.GEMINI_RETRY_COUNT || "3", 10);
const RETRY_DELAY = parseInt(process.env.GEMINI_RETRY_DELAY || "2000", 10);

const getMimeType = (filePath: string): string => {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case ".png": return "image/png";
    case ".webp": return "image/webp";
    case ".heic": return "image/heic";
    default: return "image/jpeg";
  }
};

/**
 * 汎用リトライラッパー (API制限やネットワークエラー用)
 */
async function withRetry<T>(
  fn: () => Promise<T>,
  retries: number = RETRY_COUNT,
  delay: number = RETRY_DELAY 
): Promise<T> {
  try {
    return await fn();
  } catch (error: unknown) {
    const status = getHttpStatusFromError(error);
    if (retries <= 0 || !isRetryableHttpError(error)) throw error;
    
    logger.warn(`⚠️ Gemini APIリトライ中... 残り ${retries} 回 (Error: ${status})`);
    await new Promise(resolve => setTimeout(resolve, delay));
    return withRetry(fn, retries - 1, delay * 2);
  }
}

/**
 * [Issue #72/76] プロンプトをDBから取得し、ドメインヒントを結合
 */
async function buildPrompt(familyGroupId: number, diagnosticPromptOverride?: string): Promise<{
  prompt: string;
  templateId: number;
  templateVersion: number;
  fingerprint: string;
  source: 'template' | 'diagnostic_override';
}> {
  const template = await findActivePromptTemplateByKeyForFamilyGroup(
    familyGroupId,
    "RECEIPT_ANALYSIS"
  );

  if (!template) {
    throw new Error("プロンプトテンプレート(RECEIPT_ANALYSIS)がDBに見つかりません。");
  }

  let prompt = diagnosticPromptOverride ?? template.systemPrompt;

  if (template.domainHints) {
    const hints = template.domainHints as Record<string, string>;
    const hintText = Object.entries(hints)
      .map(([key, val]) => `- ${key}: ${val}`)
      .join("\n");
    prompt += `\n\n### 業態別特別指示:\n${hintText}`;
  }

  prompt += '\n\n### 読み取りの確認\n店舗名はレシートに印字された表記を忠実に転記し、アルファベットとカタカナを勝手に変換しない。店舗名、購入日時、合計金額が読み取れない場合は推測や現在日時を使わず、その項目を null とする。日時は日付だけ分かる場合は YYYY-MM-DD とする。';
  prompt += `\n\n### 明細・値引き・税額の読み取り
商品名、単価、数量は画像に印字された値を優先し、合計を合わせるために商品単価や数量を推測して変更しない。複数個の行は印字された単価と数量を使う。
行合計、単価、数量を別々に確認する。例えば「200円（@100円 × 2個）」なら単価100円・数量2個であり、200円は行合計である。数量が印字されていれば1個に置き換えず、行合計を単価にしない。不明な値は推測しない。
商品直下または小計付近のマイナス額は、値引きという文字がなくても「感謝デー」等の印字を確認し、商品価格に配分せず符号付きの別明細として抽出する。値下対象額や税の内訳、支払額を値引きとして重複計上しない。
taxAmount は明細合計に別途加算される外税のみとする。税込価格に含まれる内税の表示は再加算せず、外税がない場合は 0 とする。税込・税抜の根拠を画像で確認する。
例えば税込の明細合計が108円で、税の内訳が「内税8円」と印字されていても、8円は108円に含まれるため taxAmount は0とする。一方、税抜の明細合計100円に「外税8円」を加えて合計108円と印字されている場合、taxAmount は8とする。税率ごとの税額が複数印字されても、内税の内訳を外税として足さない。画像に根拠がない税額は推測しない。`;

  return {
    prompt,
    templateId: template.id,
    templateVersion: template.version,
    fingerprint: createHash('sha256').update(prompt).digest('hex'),
    source: diagnosticPromptOverride === undefined ? 'template' : 'diagnostic_override',
  };
}

/**
 * 抽出データの算術整合性チェック
 */
function validateArithmetic(data: ParsedReceipt): { isValid: boolean; diff: number } {
  const itemsTotal = data.items.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const calculatedTotal = itemsTotal + (data.taxAmount || 0);
  const diff = Math.abs(calculatedTotal - data.totalAmount);
  
  return { isValid: diff <= 1, diff };
}

/**
 * [Issue #72] レシート画像を解析
 * - DBからの動的プロンプト取得
 * - 算術不整合時の自己修復リトライ
 * - [Issue #63] usageLogId の返却（自己修復時の累積トークン合算に対応）
 */
export const analyzeReceiptImage = async (
  imagePath: string,
  familyMemberId: number | undefined,
  familyGroupId: number,
  onDiagnosticAttempt?: (attempt: ReceiptDiagnosticAttempt) => void,
  diagnosticPromptOverride?: string
): Promise<ParsedReceipt> => {
  if (diagnosticPromptOverride !== undefined && !onDiagnosticAttempt) throw new Error('Diagnostic prompt requires an observer.');
  // #124 がPaid Tier有効時の「単価未登録なら停止」を担当するまで、単価解決失敗は既存OCRを阻害しない。
  // 有効な改定があれば開始時点のIDだけをログへ固定し、後からの単価変更で過去額を変えない。
  let pricingRevision: AiPricingRevision | null | undefined;
  try {
    pricingRevision = await findEffectiveAiPricingRevision(
      AiUsagePurpose.OCR,
      GEMINI_MODEL
    );
  } catch (error) {
    logger.error('❌ AI単価改定の取得に失敗しました:', error);
  }

  const promptProvenance = await buildPrompt(familyGroupId, diagnosticPromptOverride);

  const processAnalysis = async (
    retryWithCorrection: boolean = false, 
    previousErrorData?: string,
    existingLogId?: number
  ): Promise<ParsedReceipt> => {
    const model = genAI.getGenerativeModel({ 
      model: GEMINI_MODEL, 
      generationConfig: { responseMimeType: "application/json" }
    });

    let prompt = promptProvenance.prompt;

    if (retryWithCorrection && previousErrorData) {
      prompt += `\n\n前回の解析結果に算術不整合があります: ${previousErrorData}\n画像をもう一度確認し、見落とした値引き行、数量、税込・税抜と外税を再点検してください。合計を合わせるためだけに印字と異なる単価・数量・値引きを作ったり、全体値引きを商品単価に配分したりしないでください。画像から確認できた値を返し、不明な箇所を推測で補わないでください。`;
    }

    if (!fs.existsSync(imagePath)) throw new Error(`File not found: ${imagePath}`);

    const imageData = {
      inlineData: {
        data: fs.readFileSync(imagePath).toString("base64"),
        mimeType: getMimeType(imagePath),
      },
    };

    const startedAt = Date.now();
    const result = await model.generateContent([prompt, imageData]);
    const response = await result.response;
    const durationMs = Date.now() - startedAt;
    
    // トークンログ記録
    let usageLogId: number | undefined = existingLogId;
    const usage = response.usageMetadata;
    if (usage) {
      try {
        if (existingLogId) {
          await incrementApiUsageLogTokens(existingLogId, {
            promptTokens: usage.promptTokenCount ?? 0,
            candidatesTokens: usage.candidatesTokenCount ?? 0,
            totalTokens: usage.totalTokenCount ?? 0,
            selfRepairRetryCount: retryWithCorrection ? 1 : 0,
            durationMs,
          });
          logger.info(`[Gemini_Log] 自己修復リトライ分のトークンを合算しました (LogID: ${existingLogId})`);
        } else {
          const log = await createApiUsageLog({
            familyMemberId: familyMemberId || null,
            modelId: GEMINI_MODEL,
            promptTemplateId: promptProvenance.templateId,
            promptTemplateVersion: promptProvenance.templateVersion,
            promptFingerprint: promptProvenance.fingerprint,
            promptTokens: usage.promptTokenCount ?? 0,
            candidatesTokens: usage.candidatesTokenCount ?? 0,
            totalTokens: usage.totalTokenCount ?? 0,
            durationMs,
            pricingRevisionId: pricingRevision?.id,
          });
          usageLogId = log.id;
        }
      } catch (e) {
        logger.error("❌ ApiUsageLog の保存・更新に失敗しました:", e);
      }
    }

    const text = response.text();
    let data: ParsedReceipt;
    
    try {
      data = JSON.parse(text) as ParsedReceipt;
    } catch (e) {
      logger.error('[JSON Parse Error] Gemini response was not valid JSON');
      throw new Error("Geminiのレスポンスが正しいJSON形式ではありません。");
    }

    // usageLogId をデータに付与
    data.usageLogId = usageLogId;

    // 算術整合性チェック
    if (!Array.isArray(data.items)) throw new Error('Gemini解析結果の明細形式が不正です。');
    // 合計が不明な場合は推測や再試行で値を作らず、確認画面で入力してもらう。
    const arithmetic = data.totalAmount == null ? null : validateArithmetic(data);
    onDiagnosticAttempt?.({
      phase: retryWithCorrection ? 'repair' : 'initial', data,
      arithmeticDiff: arithmetic && Number.isFinite(arithmetic.diff) ? arithmetic.diff : null,
      durationMs, promptTemplateId: promptProvenance.templateId,
      promptTemplateVersion: promptProvenance.templateVersion,
      promptFingerprint: promptProvenance.fingerprint,
      promptSource: promptProvenance.source,
      promptTokens: usage?.promptTokenCount ?? null, responseTokens: usage?.candidatesTokenCount ?? null,
      pricingRevisionId: pricingRevision?.id ?? null,
      estimatedCostJpy: pricingRevision && usage?.promptTokenCount != null && usage.candidatesTokenCount != null
        ? new Prisma.Decimal(usage.promptTokenCount).mul(pricingRevision.inputPriceJpyPerMillion).plus(new Prisma.Decimal(usage.candidatesTokenCount).mul(pricingRevision.outputPriceJpyPerMillion)).div(1_000_000).toString()
        : null,
    });
    if (!arithmetic) return data;
    const { isValid, diff } = arithmetic;
    if (!isValid) {
      if (!retryWithCorrection) {
        logger.warn(`[Issue #72] 算術不整合(差分:${diff}円)。自己修復リトライを開始します。`);
        return await processAnalysis(true, text, usageLogId);
      }
      throw new ReceiptArithmeticError(diff);
    }

    return data;
  };

  // 一時画像のパスを予算予約テーブルへ残さない。
  const jobKey = `ocr:${randomUUID()}`;
  const maxCostJpy = pricingRevision
    ? new Prisma.Decimal(pricingRevision.maxInputTokens)
      .mul(pricingRevision.inputPriceJpyPerMillion)
      .plus(new Prisma.Decimal(pricingRevision.maxOutputTokens).mul(pricingRevision.outputPriceJpyPerMillion))
      .div(1_000_000)
      // 通信リトライ3回と自己修復再解析を保守的に含める。
      .mul(8)
    : new Prisma.Decimal(0);
  // 有効化時は単価取得失敗もガードへ渡し、設定不備としてフェイルクローズする。
  await reserveAiBudget({ purpose: AiUsagePurpose.OCR, pricingRevisionId: pricingRevision?.id, maxCostJpy, jobKey });
  try {
    return await withRetry(() => processAnalysis());
  } finally {
    await releaseAiBudgetReservation(jobKey);
  }
};
