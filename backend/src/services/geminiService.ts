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
import { composeReceiptPrompt } from './receipt/receiptPromptComposition';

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
    let repairProvenance: { id: number; version: number; fingerprint: string } | undefined;

    if (retryWithCorrection && previousErrorData) {
      const repairTemplate = await findActivePromptTemplateByKeyForFamilyGroup(familyGroupId, 'RECEIPT_ANALYSIS_REPAIR');
      if (!repairTemplate) throw new Error('再解析プロンプトがDBに見つかりません。');
      const repairPrompt = composeReceiptPrompt({ systemPrompt: repairTemplate.systemPrompt, domainHints: repairTemplate.domainHints as Record<string, string> | null });
      repairProvenance = { id: repairTemplate.id, version: repairTemplate.version, fingerprint: createHash('sha256').update(prompt).update('\n\n').update(repairPrompt).digest('hex') };
      prompt = composeReceiptPrompt({ systemPrompt: prompt, domainHints: null, repairPrompt, previousResponse: previousErrorData });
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
            ...(repairProvenance ? { repairPromptTemplateId: repairProvenance.id, repairPromptTemplateVersion: repairProvenance.version, repairPromptFingerprint: repairProvenance.fingerprint } : {}),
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
      durationMs, promptTemplateId: repairProvenance?.id ?? promptProvenance.templateId,
      promptTemplateVersion: repairProvenance?.version ?? promptProvenance.templateVersion,
      promptFingerprint: repairProvenance?.fingerprint ?? promptProvenance.fingerprint,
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
