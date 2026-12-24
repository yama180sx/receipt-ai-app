import path from 'path';
import { createHash } from 'crypto';
import fs from 'fs/promises';
import { AppError } from '../utils/appError';
import { receiptQueue } from '../queues/receiptQueue';
import {
  createReceiptAnalysisJob,
  findReceiptAnalysisJob,
  findReceiptAnalysisJobByImageHash,
} from '../repositories/receiptAnalysisJobRepository';
import { findReceiptByImageHash } from '../repositories/receiptRepository';
import { enqueueReceiptAnalysisJob } from '../services/receiptJobService';
import { isReceiptAnalysisMaintenanceMode } from '../config/receiptAnalysisMaintenance';
import { writeReceiptImage } from '../services/receipt/receiptImageStorage';
import {
  enrichCompletedJobPayload,
  listReceiptJobsForMember,
  discardReceiptJobForMember,
  retryFailedReceiptJobForMember,
} from '../services/receiptJobService';
import { requireTenantContext } from '../utils/context';
import { getRouteParam } from '../utils/routeParams';
import { sendMessage, sendSuccess } from '../utils/sendApiResponse';
import { asyncHandler } from '../utils/asyncHandler';
import logger from '../utils/logger';
import type { ReceiptCommitPayload, ReceiptCreateItemInput } from '../types/receipt';
import {
  mapFamilyMembersToSummary,
  mapItemSplitsUpdateResult,
  mapJobToStatus,
  mapReceiptItemToDetail,
  mapReceiptList,
  mapProductClassificationReviewItems,
  mapReceiptToDetail,
  mapUploadJobResponse,
} from '../mappers/receiptMapper';
import { mapAdvancedStatsToApi, mapMonthlyStatsToApi } from '../mappers/statsMapper';
import { commitReceipt as commitReceiptService } from '../services/receipt/receiptCommitService';
import { createManualReceiptForMember } from '../services/receipt/manualReceiptRegistrationService';
import {
  listReceipts,
  listReceiptMonths,
  getReceiptById,
  getLatestReceipt as fetchLatestReceipt,
  deleteReceiptById,
  listFamilyMembers,
} from '../services/receipt/receiptQueryService';
import { updateReceiptById, updateItemCategoryById } from '../services/receipt/receiptUpdateService';
import { correctItemProductClassification } from '../services/productClassification/productClassificationCorrectionService';
import { listProductClassificationCandidates } from '../services/productClassification/productClassificationCandidateService';
import { mapProductClassificationCandidatesToSummary } from '../mappers/productClassificationMapper';
import { listProductClassificationReviewItems } from '../services/productClassification/productClassificationReviewService';
import { updateItemSplitsById, updateReceiptSplitsById } from '../services/settlement/itemSplitService';
import {
  getMonthlyStats as fetchMonthlyStats,
  getAdvancedStats as fetchAdvancedStats,
} from '../services/receipt/receiptStatsService';
import { SplitInput } from '../services/settlement/itemSplitAllocation';
import { getCleanText } from '../utils/normalizer';
import { decodeReceiptCursor, type ReceiptPaginationFilters } from '../utils/receiptPaginationCursor';
import { getCurrentYearMonthLocal, normalizeYearMonth } from '../utils/yearMonth';
import { assertReceiptImageCanBeAnalyzed } from '../services/receipt/receiptImagePreflightService';
import { findDuplicateCandidates, parseReceiptDate } from '../services/duplicateReceiptService';

function invalidQueryParameter(message: string): never {
  throw new AppError(message, 400);
}

function getOptionalQueryValue(value: unknown, errorMessage: string): string | undefined {
  if (value === undefined) return undefined;
  if (typeof value !== 'string') return invalidQueryParameter(errorMessage);
  return value;
}

function parseMonth(value: string | undefined): string | undefined {
  if (value === undefined || value === '') return undefined;
  const month = normalizeYearMonth(value);
  if (!month) return invalidQueryParameter('InvalidMonth');
  return month;
}

function parseMemberId(value: string | undefined): number | undefined {
  if (value === undefined || value === '') return undefined;
  if (!/^[1-9]\d*$/.test(value)) return invalidQueryParameter('InvalidMemberId');
  const memberId = Number(value);
  if (!Number.isSafeInteger(memberId)) return invalidQueryParameter('InvalidMemberId');
  return memberId;
}

function parseLimit(value: string | undefined): number {
  if (value === undefined) return 20;
  if (!/^[1-9]\d*$/.test(value)) return invalidQueryParameter('InvalidLimit');
  const limit = Number(value);
  if (!Number.isSafeInteger(limit) || limit > 50) return invalidQueryParameter('InvalidLimit');
  return limit;
}

export const getJobStatus = asyncHandler(async (req, res) => {
  const { familyGroupId } = requireTenantContext();
  const jobId = getRouteParam(req, 'jobId');
  const job = await receiptQueue.getJob(jobId);
  if (!job) {
    const ledger = await findReceiptAnalysisJob(jobId, familyGroupId);
    if (!ledger) throw new AppError('ジョブが見つかりません。', 404);
    const state = ledger.status === 'FAILED' ? 'failed' : 'waiting';
    sendSuccess(res, { id: ledger.id, state, error: ledger.failureReason ?? undefined });
    return;
  }

  const jobFamilyGroupId = Number(job.data?.familyGroupId);
  if (!jobFamilyGroupId || jobFamilyGroupId !== familyGroupId) {
    throw new AppError('ジョブが見つかりません。', 404);
  }

  const state = await job.getState();
  const data = await enrichCompletedJobPayload(
    job,
    familyGroupId,
    mapJobToStatus(job, state)
  );

  sendSuccess(res, data);
});

export const getReceiptJobs = asyncHandler(async (_req, res) => {
  const ctx = requireTenantContext();
  const jobs = await listReceiptJobsForMember(ctx.familyGroupId, ctx.memberId);
  sendSuccess(res, jobs);
});

export const discardReceiptJob = asyncHandler(async (req, res) => {
  const ctx = requireTenantContext();
  await discardReceiptJobForMember(getRouteParam(req, 'jobId'), ctx.familyGroupId, ctx.memberId);
  sendMessage(res, 'Discarded');
});

export const retryReceiptJob = asyncHandler(async (req, res) => {
  if (isReceiptAnalysisMaintenanceMode()) throw new AppError('解析基盤を更新中です。しばらくしてから再実行してください。', 503);
  const ctx = requireTenantContext();
  const job = await retryFailedReceiptJobForMember(
    getRouteParam(req, 'jobId'),
    ctx.familyGroupId,
    ctx.memberId
  );
  sendSuccess(res, { jobId: String(job.id), status: 'queued' });
});

export const uploadReceipt = asyncHandler(async (req, res) => {
  if (isReceiptAnalysisMaintenanceMode()) throw new AppError('解析基盤を更新中です。しばらくしてから再試行してください。', 503);
  const file = req.file as Express.Multer.File | undefined;
  if (!file) throw new AppError('画像がアップロードされていません。', 400);

  const ctx = requireTenantContext();
  const { familyGroupId, memberId } = ctx;

  // Issue #136: 白紙など明らかに解析不能な画像は、保存・キュー投入・AI 呼び出しの前に止める。
  await assertReceiptImageCanBeAnalyzed(file.buffer);

  // 元アップロードのバイト列だけから算出する。照合キーは DB 内だけで扱い、応答・ログには含めない。
  const imageHash = createHash('sha256').update(file.buffer).digest('hex');
  const existingReceipt = await findReceiptByImageHash(familyGroupId, imageHash);
  if (existingReceipt) {
    sendSuccess(res, mapUploadJobResponse(undefined, 'already_saved', existingReceipt.id), 202);
    return;
  }

  const existingJob = await findReceiptAnalysisJobByImageHash(familyGroupId, imageHash);
  if (existingJob) {
    // ジョブ一覧は本人だけのため、別メンバーのジョブIDは返さない。
    sendSuccess(res, mapUploadJobResponse(existingJob.memberId === memberId ? existingJob.id : undefined, 'existing_job'), 202);
    return;
  }

  const timestamp = Date.now();
  const baseFileName = `receipt-${timestamp}-${Math.round(Math.random() * 1e9)}`;
  const uploadDir = 'uploads';
  const imagePath = path.join(uploadDir, `${baseFileName}.webp`);

  await writeReceiptImage(file.buffer, imagePath);

  let job;
  try {
    job = await createReceiptAnalysisJob({ memberId, familyGroupId, imagePath, imageHash });
  } catch (error) {
    // 同時アップロードで一意制約に先行された場合は、作成した未参照ファイルを消して既存状態を返す。
    if ((error as { code?: string }).code !== 'P2002') throw error;
    await fs.unlink(imagePath).catch(() => undefined);
    const savedAfterRace = await findReceiptByImageHash(familyGroupId, imageHash);
    if (savedAfterRace) {
      sendSuccess(res, mapUploadJobResponse(undefined, 'already_saved', savedAfterRace.id), 202);
      return;
    }
    const jobAfterRace = await findReceiptAnalysisJobByImageHash(familyGroupId, imageHash);
    if (!jobAfterRace) throw error;
    sendSuccess(res, mapUploadJobResponse(jobAfterRace.memberId === memberId ? jobAfterRace.id : undefined, 'existing_job'), 202);
    return;
  }
  await enqueueReceiptAnalysisJob({ id: job.id, memberId, familyGroupId, imagePath });

  logger.info(`[Queue] 解析ジョブ登録: ID ${job.id} (世帯: ${familyGroupId}, 会員: ${memberId})`);

  sendSuccess(res, mapUploadJobResponse(job.id, 'queued'), 202);
});

export const getDuplicateCandidates = asyncHandler(async (req, res) => {
  const { familyGroupId } = requireTenantContext();
  const { storeName, purchaseDate, totalAmount } = req.body ?? {};
  if (typeof storeName !== 'string' || !storeName.trim() || typeof purchaseDate !== 'string' || !parseReceiptDate(purchaseDate) || typeof totalAmount !== 'number' || !Number.isSafeInteger(totalAmount) || totalAmount < 0) {
    throw new AppError('店舗名・購入日時・金額を確認してください。', 400);
  }
  const candidates = await findDuplicateCandidates(familyGroupId, { storeName, purchaseDate, totalAmount });
  sendSuccess(res, { candidates: candidates.slice(0, 50), hasMore: candidates.length > 50 });
});

export const commitReceipt = asyncHandler(async (req, res) => {
  const ctx = requireTenantContext();
  const { parsedData, imagePath, validation, jobId, reviewedDuplicateIds } = req.body;

  if (!parsedData || !imagePath) throw new AppError('必要なデータが不足しています。', 400);
  if (reviewedDuplicateIds !== undefined && (!Array.isArray(reviewedDuplicateIds) || reviewedDuplicateIds.length > 50 || reviewedDuplicateIds.some((id: unknown) => !Number.isSafeInteger(id) || (id as number) < 1))) throw new AppError('確認済み候補が不正です。', 400);

  const result = await commitReceiptService({
    ctx,
    parsedData: parsedData as ReceiptCommitPayload,
    imagePath,
    isSuspicious: validation?.isSuspicious || false,
    warnings: validation?.warnings || [],
    jobId,
    reviewedDuplicateIds,
  });

  sendSuccess(res, mapReceiptToDetail(result), 201);
});

export const createReceipt = asyncHandler(async (req, res) => {
  const ctx = requireTenantContext();
  const { date, storeName, storePhoneNumber, items, imagePath, memberId: requestedMemberId } = req.body;
  let targetMemberId: number | undefined;

  if (requestedMemberId !== undefined) {
    const parsedMemberId = Number(requestedMemberId);
    if (!Number.isSafeInteger(parsedMemberId) || parsedMemberId <= 0) {
      throw new AppError('登録先メンバーが不正です。', 400);
    }
    targetMemberId = parsedMemberId;
  }

  const newReceipt = await createManualReceiptForMember(ctx, targetMemberId, {
    date,
    storeName,
    storePhoneNumber,
    items: items as ReceiptCreateItemInput[],
    imagePath,
  });

  sendSuccess(res, mapReceiptToDetail(newReceipt)!, 201);
});

export const updateReceipt = asyncHandler(async (req, res) => {
  const { familyGroupId, memberId } = requireTenantContext();
  const id = getRouteParam(req, 'id');
  const result = await updateReceiptById(Number(id), familyGroupId, req.body, memberId);

  sendSuccess(res, mapReceiptToDetail(result)!);
});

export const updateItemCategory = asyncHandler(async (req, res) => {
  const { familyGroupId } = requireTenantContext();
  const id = getRouteParam(req, 'id');
  const { categoryId } = req.body;

  const result = await updateItemCategoryById(Number(id), familyGroupId, categoryId);
  sendSuccess(res, mapReceiptItemToDetail(result));
});

export const updateItemProductClassification = asyncHandler(async (req, res) => {
  const { familyGroupId, memberId } = requireTenantContext();
  const itemId = getRouteParam(req, 'itemId');
  const result = await correctItemProductClassification(Number(itemId), familyGroupId, memberId, req.body);
  sendSuccess(res, mapReceiptItemToDetail(result));
});

export const getItemProductClassificationCandidates = asyncHandler(async (req, res) => {
  const { familyGroupId } = requireTenantContext();
  const itemId = getRouteParam(req, 'itemId');
  const candidates = await listProductClassificationCandidates(Number(itemId), familyGroupId);
  sendSuccess(res, mapProductClassificationCandidatesToSummary(candidates));
});

export const getProductClassificationReviewItems = asyncHandler(async (req, res) => {
  const { familyGroupId } = requireTenantContext();
  const { status, categoryId, month } = req.query;
  const statuses = Array.isArray(status)
    ? status.filter((value): value is string => typeof value === 'string')
    : typeof status === 'string'
      ? [status]
      : undefined;
  const parsedCategoryId = typeof categoryId === 'string' ? Number(categoryId) : undefined;

  const items = await listProductClassificationReviewItems({
    familyGroupId,
    statuses,
    ...(parsedCategoryId && Number.isInteger(parsedCategoryId) ? { categoryId: parsedCategoryId } : {}),
    ...(typeof month === 'string' ? { month } : {}),
  });
  sendSuccess(res, mapProductClassificationReviewItems(items));
});

export const getReceipts = asyncHandler(async (req, res) => {
  const { familyGroupId } = requireTenantContext();
  const monthValue = getOptionalQueryValue(req.query.month, 'InvalidMonth');
  const memberIdValue = getOptionalQueryValue(req.query.memberId, 'InvalidMemberId');
  const queryValue = getOptionalQueryValue(req.query.q, 'InvalidQuery');
  const limitValue = getOptionalQueryValue(req.query.limit, 'InvalidLimit');
  const cursorValue = getOptionalQueryValue(req.query.cursor, 'InvalidCursor');
  const month = parseMonth(monthValue);
  const memberId = parseMemberId(memberIdValue);
  const query = queryValue ? getCleanText(queryValue) || undefined : undefined;
  const limit = parseLimit(limitValue);
  const filters: ReceiptPaginationFilters = { month, memberId, query };
  if (cursorValue === '') invalidQueryParameter('InvalidCursor');
  const cursor = cursorValue ? decodeReceiptCursor(cursorValue, filters) : undefined;
  const page = await listReceipts({
    familyGroupId,
    ...filters,
    limit,
    cursor,
  });
  sendSuccess(res, {
    items: mapReceiptList(page.receipts),
    summary: page.summary,
    nextCursor: page.nextCursor,
    hasNext: page.hasNext,
  });
});

export const getReceipt = asyncHandler(async (req, res) => {
  const { familyGroupId } = requireTenantContext();
  const receiptId = Number(getRouteParam(req, 'id'));
  if (!Number.isSafeInteger(receiptId) || receiptId < 1) {
    throw new AppError('InvalidReceiptId', 400);
  }

  const receipt = await getReceiptById(receiptId, familyGroupId);
  sendSuccess(res, mapReceiptToDetail(receipt));
});

export const getReceiptMonths = asyncHandler(async (_req, res) => {
  const { familyGroupId } = requireTenantContext();
  sendSuccess(res, await listReceiptMonths(familyGroupId));
});

export const getLatestReceipt = asyncHandler(async (_req, res) => {
  const { familyGroupId } = requireTenantContext();
  const receipt = await fetchLatestReceipt(familyGroupId);
  sendSuccess(res, mapReceiptToDetail(receipt));
});

export const deleteReceipt = asyncHandler(async (req, res) => {
  const { familyGroupId } = requireTenantContext();
  await deleteReceiptById(Number(getRouteParam(req, 'id')), familyGroupId);
  sendMessage(res, 'Deleted');
});

export const getMonthlyStats = asyncHandler(async (req, res) => {
  const { familyGroupId } = requireTenantContext();
  const month = parseMonth(getOptionalQueryValue(req.query.month, 'InvalidMonth')) ?? getCurrentYearMonthLocal();
  const data = await fetchMonthlyStats(familyGroupId, month);
  sendSuccess(res, mapMonthlyStatsToApi(data));
});

export const getAdvancedStats = asyncHandler(async (req, res) => {
  const { familyGroupId } = requireTenantContext();
  const month = parseMonth(getOptionalQueryValue(req.query.month, 'InvalidMonth'));
  const count = getOptionalQueryValue(req.query.months, 'InvalidMonths');
  const months = count === undefined ? 6 : Number(count);
  if (count !== undefined && (!/^[1-9]\d*$/.test(count) || months > 60)) {
    throw new AppError('InvalidMonths', 400);
  }
  const range = month || count !== undefined ? { month: month ?? getCurrentYearMonthLocal(), months } : undefined;
  const data = await fetchAdvancedStats(familyGroupId, range);
  sendSuccess(res, mapAdvancedStatsToApi(data));
});

export const getFamilyMembers = asyncHandler(async (_req, res) => {
  const { familyGroupId } = requireTenantContext();
  const members = await listFamilyMembers(familyGroupId);
  sendSuccess(res, mapFamilyMembersToSummary(members));
});

export const updateItemSplits = asyncHandler(async (req, res) => {
  const { familyGroupId } = requireTenantContext();
  const itemId = getRouteParam(req, 'itemId');
  const { splits } = req.body;

  const result = await updateItemSplitsById(
    Number(itemId),
    familyGroupId,
    splits as SplitInput[] | undefined
  );

  sendSuccess(res, mapItemSplitsUpdateResult(result));
});

export const updateReceiptSplits = asyncHandler(async (req, res) => {
  const { familyGroupId } = requireTenantContext();
  const receiptId = Number(getRouteParam(req, 'id'));
  const result = await updateReceiptSplitsById(receiptId, familyGroupId, req.body.items);
  sendSuccess(res, result);
});
