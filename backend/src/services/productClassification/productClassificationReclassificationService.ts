import {
  ProductClassificationReclassificationItemOutcome,
  ProductTypeStatus,
} from '#prisma';
import { runInTransaction, type PrismaTx } from '../../utils/prismaTransaction';
import { updateItemCategoryInTx } from '../../repositories/receiptRepository';
import {
  createProductClassificationReclassificationItemAuditInTx,
  createProductClassificationReclassificationRun,
  findItemForProductClassificationReclassificationInTx,
  findItemsForProductClassificationReclassification,
  findProductClassificationReclassificationRunByRequest,
  listProductClassificationReclassificationRuns,
  lockReclassificationRunInTx,
  advanceReclassificationRunInTx,
  finishEmptyReclassificationRunInTx,
  getReclassificationRun,
  replaceProductClassificationCandidatesInTx,
} from '../../repositories/productClassificationRepository';
import {
  classifyItemWithSimilarityCandidates,
  toProductClassificationCandidateInputs,
} from './productClassificationService';
import { AppError } from '../../utils/appError';

const reclassifiableStatuses = new Set<ProductTypeStatus>([
  ProductTypeStatus.UNCLASSIFIED,
  ProductTypeStatus.NEEDS_REVIEW,
]);

export async function listReclassificationRuns(familyGroupId: number) {
  return listProductClassificationReclassificationRuns(familyGroupId);
}

export type ProductClassificationReclassificationInput = {
  requestId?: string;
  statuses: ProductTypeStatus[];
  startDate?: Date;
  endDate?: Date;
  limit: number;
};

function classificationChanged(
  current: {
    categoryId: number | null;
    standardCategoryId: number | null;
    productTypeId: number | null;
    productTypeStatus: ProductTypeStatus;
    classificationSource: unknown;
    classificationConfidence: unknown;
  },
  next: {
    categoryId: number | null;
    standardCategoryId: number | null;
    productTypeId: number | null;
    productTypeStatus: ProductTypeStatus;
    classificationSource: unknown;
    classificationConfidence: unknown;
  }
) {
  return current.categoryId !== next.categoryId
    || current.standardCategoryId !== next.standardCategoryId
    || current.productTypeId !== next.productTypeId
    || current.productTypeStatus !== next.productTypeStatus
    || current.classificationSource !== next.classificationSource
    || current.classificationConfidence !== next.classificationConfidence;
}

function candidatesChanged(
  current: Array<{
    productTypeId: number;
    source: unknown;
    matchedNormalizedName: string;
    similarity: number;
    rank: number;
  }>,
  next: ReturnType<typeof toProductClassificationCandidateInputs>
) {
  return current.length !== next.length || current.some((candidate, index) => {
    const nextCandidate = next[index];
    return !nextCandidate
      || candidate.productTypeId !== nextCandidate.productTypeId
      || candidate.source !== nextCandidate.source
      || candidate.matchedNormalizedName !== nextCandidate.matchedNormalizedName
      || candidate.similarity !== nextCandidate.similarity
      || candidate.rank !== nextCandidate.rank;
  });
}

async function reclassifyItemInTx(
  tx: PrismaTx,
  runId: number,
  itemId: number,
  familyGroupId: number
): Promise<'updated' | 'unchanged'> {
  const item = await findItemForProductClassificationReclassificationInTx(tx, itemId, familyGroupId);
  if (!item || !reclassifiableStatuses.has(item.productTypeStatus)) return 'unchanged';

  const { classification, candidates } = await classifyItemWithSimilarityCandidates(tx, {
    familyGroupId,
    itemName: item.name,
    price: item.price,
    categoryId: item.categoryId,
    categoryManuallySelected: item.categoryManuallySelected,
  });
  const candidateInputs = toProductClassificationCandidateInputs(candidates);
  const hasClassificationChanged = classificationChanged(item, classification);
  const hasCandidatesChanged = candidatesChanged(item.productClassificationCandidates, candidateInputs);

  if (!hasClassificationChanged && !hasCandidatesChanged) return 'unchanged';

  await updateItemCategoryInTx(tx, itemId, classification);
  await replaceProductClassificationCandidatesInTx(tx, itemId, candidateInputs);
  await createProductClassificationReclassificationItemAuditInTx(tx, {
    runId,
    itemId,
    outcome: ProductClassificationReclassificationItemOutcome.UPDATED,
    previousCategoryId: item.categoryId,
    nextCategoryId: classification.categoryId,
    previousStandardCategoryId: item.standardCategoryId,
    nextStandardCategoryId: classification.standardCategoryId,
    previousProductTypeId: item.productTypeId,
    nextProductTypeId: classification.productTypeId,
    previousProductTypeStatus: item.productTypeStatus,
    nextProductTypeStatus: classification.productTypeStatus,
    previousClassificationSource: item.classificationSource,
    nextClassificationSource: classification.classificationSource,
  });
  return 'updated';
}

/**
 * 未確定の既存明細だけを、通常取込と同じ完全一致・類似候補の規則で再評価する。
 * 明細ごとに結果と進捗を確定し、失敗時は同じ明細から再開する。
 */
export async function reclassifyProductClassificationItems(
  familyGroupId: number,
  actorMemberId: number,
  input: ProductClassificationReclassificationInput
) {
  const statuses = input.statuses.filter((status) => reclassifiableStatuses.has(status));
  const previous = async () => {
    if (!input.requestId) return null;
    const run = await findProductClassificationReclassificationRunByRequest(familyGroupId, input.requestId);
    if (!run) return null;
    const sameDate = (a: Date | null, b: Date | undefined) => (a?.getTime() ?? null) === (b?.getTime() ?? null);
    if (run.actorMemberId !== actorMemberId || run.limit !== input.limit ||
        !sameDate(run.startDate, input.startDate) || !sameDate(run.endDate, input.endDate) ||
        run.targetStatuses.length !== statuses.length || !statuses.every((s) => run.targetStatuses.includes(s))) {
      throw new AppError('同じ実行IDを異なる条件で使用できません。', 409);
    }
    return run;
  };
  const existing = await previous();
  if (existing?.completedAt || (existing && !existing.recoveryEnabled)) return existing;
  const targets = existing ? [] : await findItemsForProductClassificationReclassification({
    familyGroupId,
    statuses,
    startDate: input.startDate,
    endDate: input.endDate,
    limit: input.limit,
  });
  let run = existing;
  try {
    if (!run) {
    run = await createProductClassificationReclassificationRun({
    familyGroupId,
    actorMemberId,
    requestId: input.requestId,
    targetStatuses: statuses,
    startDate: input.startDate,
    endDate: input.endDate,
    limit: input.limit,
    selectedCount: targets.length,
    targetItemIds: targets.map((target) => target.id),
    });
    }
  } catch (error: unknown) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'P2002') {
      const duplicate = await previous();
      if (duplicate?.completedAt || (duplicate && !duplicate.recoveryEnabled)) return duplicate;
      if (duplicate) run = duplicate;
      else throw new AppError('この世帯では再分類が実行中です。実行履歴を確認してください。', 409);
    } else {
      throw error;
    }
  }
  if (!run) throw new AppError('再分類の実行を取得できません。', 500);
  return resumeReclassificationRun(familyGroupId, run.id);
}

/** 世帯管理者が保存済みの実行を、明細位置を保って再開する。 */
export async function resumeReclassificationRun(familyGroupId: number, runId: number) {
  for (;;) {
    let attempted: { index: number; itemId: number } | undefined;
    let finished: boolean;
    try {
      finished = await runInTransaction(async (tx) => {
      const current = await lockReclassificationRunInTx(tx, runId, familyGroupId);
      if (!current) throw new AppError('再分類の実行が見つかりません。', 404);
      if (current.completedAt) return true;
      if (!current.recoveryEnabled) throw new AppError('この実行は自動再開に対応していません。', 409);
      if (current.nextItemIndex >= current.targetItemIds.length) {
        await finishEmptyReclassificationRunInTx(tx, runId);
        return true;
      }
      attempted = { index: current.nextItemIndex, itemId: current.targetItemIds[current.nextItemIndex] };
      const outcome = await reclassifyItemInTx(tx, runId, attempted.itemId, familyGroupId);
      const last = current.nextItemIndex + 1 === current.targetItemIds.length;
      await advanceReclassificationRunInTx(tx, runId, outcome, last, current.failedCount > 0);
      return last;
      });
    } catch (error: unknown) {
      if (!attempted) throw error;
      const failed = attempted;
      finished = await runInTransaction(async (tx) => {
        const current = await lockReclassificationRunInTx(tx, runId, familyGroupId);
        if (!current) throw new AppError('再分類の実行が見つかりません。', 404);
        if (current.completedAt) return true;
        if (current.nextItemIndex !== failed.index) return false;
        const item = await findItemForProductClassificationReclassificationInTx(tx, failed.itemId, familyGroupId);
        if (item) {
          await createProductClassificationReclassificationItemAuditInTx(tx, {
            runId, itemId: item.id, outcome: ProductClassificationReclassificationItemOutcome.FAILED,
            previousCategoryId: item.categoryId, nextCategoryId: item.categoryId,
            previousStandardCategoryId: item.standardCategoryId, nextStandardCategoryId: item.standardCategoryId,
            previousProductTypeId: item.productTypeId, nextProductTypeId: item.productTypeId,
            previousProductTypeStatus: item.productTypeStatus, nextProductTypeStatus: item.productTypeStatus,
            previousClassificationSource: item.classificationSource, nextClassificationSource: item.classificationSource,
            errorMessage: error instanceof Error ? error.message.slice(0, 500) : 'Reclassification failed',
          });
        }
        const last = current.nextItemIndex + 1 === current.targetItemIds.length;
        await advanceReclassificationRunInTx(tx, runId, 'failed', last, true);
        return last;
      });
    }
    if (finished) break;
  }
  const completed = await getReclassificationRun(familyGroupId, runId);
  if (!completed) throw new AppError('再分類の実行が見つかりません。', 404);
  return completed;
}
