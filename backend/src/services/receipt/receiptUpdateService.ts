import { ClassificationCorrectionScope, ClassificationSource } from '#prisma';
import {
  recordProductClassificationCorrectionInTx,
  resolveManualProductClassificationInTx,
} from '../productClassification/productClassificationCorrectionService';
import { AppError } from '../../utils/appError';
import { getCleanText } from '../../utils/normalizer';
import { parseReceiptDate } from '../duplicateReceiptService';
import { runInTransaction, type PrismaTx } from '../../utils/prismaTransaction';
import type { ReceiptCreateItemInput } from '../../types/receipt';
import type { TenantContext } from '../../utils/context';
import {
  createReceiptItemInTx,
  updateReceiptItemInTx,
  deleteReceiptItemsInTx,
  findCategoryByIdInTx,
  findItemWithReceiptInTx,
  findReceiptById,
  findReceiptForEditInTx,
  lockReceiptForTenantInTx,
  updateItemCategoryInTx,
  updateReceiptInTx as patchReceiptInTx,
} from '../../repositories/receiptRepository';
import {
  applyProductClassificationAiToItems,
  findItemAfterProductClassificationAi,
} from '../productClassification/productClassificationAiIntegrationService';
import { saveParsedReceipt } from './receiptPersistenceService';
import {
  classifyItemWithSimilarityCandidates,
  toProductClassificationCandidateInputs,
} from '../productClassification/productClassificationService';
import { replaceProductClassificationCandidatesInTx } from '../../repositories/productClassificationRepository';
import { resolveAdjustmentCategoryIdInTx } from './adjustmentCategoryService';
import { normalizeReceiptStorePhoneNumber } from '../../utils/receiptStorePhoneNumber';
import { calcItemLineTotal } from '../../utils/itemLineTotal';
import { isNonProductAdjustmentLine } from '../../utils/nonProductAdjustment';
import { updateItemSplitsInTx } from '../settlement/itemSplitService';

export type ManualReceiptInput = {
  date: string;
  storeName: string;
  storePhoneNumber?: string | null;
  items: ReceiptCreateItemInput[];
  imagePath?: string;
};

function buildCommitPayload(input: ManualReceiptInput) {
  const phone = normalizeReceiptStorePhoneNumber(input.storePhoneNumber);
  if (input.storePhoneNumber?.trim() && !phone) throw new AppError('店舗電話番号を確認してください。', 400);
  const typedItems = input.items;
  const calculatedTotal = typedItems.reduce((sum, i) => {
    return sum + Number(i.price || 0) * Number(i.quantity || 0);
  }, 0);

  return {
    storeName: input.storeName,
    storePhoneNumber: phone,
    purchaseDate: input.date,
    totalAmount: Math.round(calculatedTotal),
    items: typedItems.map((i) => ({
      name: i.name,
      price: parseFloat(String(i.price)),
      quantity: parseFloat(String(i.quantity || 1)),
      categoryId: i.categoryId ? Number(i.categoryId) : null,
      categoryManuallySelected: i.categoryId != null,
      selectedProductTypeId: i.productTypeId,
    })),
  };
}

/** 手動登録（解析 usageLogId 紐付けなし） */
export async function createManualReceipt(ctx: TenantContext, input: ManualReceiptInput) {
  const payload = buildCommitPayload(input);
  return saveParsedReceipt(ctx.memberId, ctx.familyGroupId, payload, input.imagePath || '', false, []);
}

type ReceiptEditItem = {
  id: number;
  name: string;
  price: number;
  quantity: number;
  categoryId?: number | null;
  productTypeId?: number;
  productTypeScope?: 'item_only' | 'same_ocr_name';
  splits?: Array<{ familyMemberId: number; amount: number }>;
};
type NewReceiptItem = Omit<ReceiptEditItem, 'id' | 'splits' | 'productTypeScope'>;

export type UpdateReceiptInput = {
  date?: string;
  storeName?: string;
  storePhoneNumber?: string | null;
  taxAmount?: number;
  items?: ReceiptEditItem[];
  newItems?: NewReceiptItem[];
  deletedItemIds?: number[];
};

async function classifyEditedItem(tx: PrismaTx, familyGroupId: number, item: NewReceiptItem, categoryManuallySelected: boolean) {
  if (item.categoryId != null && !await findCategoryByIdInTx(tx, item.categoryId, familyGroupId)) {
    throw new AppError('CategoryNotFound', 404);
  }
  const categoryId = categoryManuallySelected && item.categoryId != null ? item.categoryId : await resolveAdjustmentCategoryIdInTx(tx, {
    familyGroupId, itemName: item.name, price: item.price, categoryId: item.categoryId ?? null,
  });
  const input = { familyGroupId, itemName: item.name, price: item.price, categoryId, categoryManuallySelected };
  if (item.productTypeId !== undefined) {
    const classification = await resolveManualProductClassificationInTx(tx, { ...input, productTypeId: item.productTypeId });
    return { classification, candidates: [] };
  }
  const { classification, candidates } = await classifyItemWithSimilarityCandidates(tx, input);
  return { classification, candidates: toProductClassificationCandidateInputs(candidates) };
}

async function applyFullReceiptUpdateInTx(tx: PrismaTx, receiptId: number, familyGroupId: number, input: UpdateReceiptInput, actorMemberId: number) {
  await lockReceiptForTenantInTx(tx, receiptId, familyGroupId);
  const existing = await findReceiptForEditInTx(tx, receiptId, familyGroupId);
  const parsedDate = input.date === undefined ? undefined : parseReceiptDate(input.date);
  if (input.date !== undefined && !parsedDate) throw new AppError('購入日時を確認してください。', 400);
  const phone = input.storePhoneNumber === undefined ? undefined : normalizeReceiptStorePhoneNumber(input.storePhoneNumber);
  if (input.storePhoneNumber?.trim() && !phone) throw new AppError('店舗電話番号を確認してください。', 400);

  const updates = input.items ?? [];
  const deleted = input.deletedItemIds ?? [];
  const newItems = input.newItems ?? [];
  const updateIds = updates.map((item) => item.id);
  if (new Set(updateIds).size !== updateIds.length || new Set(deleted).size !== deleted.length || deleted.some((id) => updateIds.includes(id))) {
    throw new AppError('同じ明細を重複して変更できません。', 400);
  }
  const existingById = new Map(existing.items.map((item) => [item.id, item]));
  if ([...updateIds, ...deleted].some((id) => !existingById.has(id))) throw new AppError('ItemNotFound', 404);

  const changedForAi: number[] = [];
  const updatedValues = new Map<number, ReceiptEditItem>();
  for (const item of updates) {
    const before = existingById.get(item.id)!;
    const amountChanged = before.price !== item.price || before.quantity !== item.quantity;
    if (amountChanged && before.splits.length > 0 && !item.splits?.length) {
      throw new AppError('金額または数量を変更した明細の負担額を確認してください。', 409, undefined, 'SPLIT_CONFIRMATION_REQUIRED');
    }
    if (item.splits !== undefined) {
      const sum = item.splits.reduce((total, split) => total + split.amount, 0);
      if (!item.splits.length || calcItemLineTotal(item.price, item.quantity) < 0 || sum !== calcItemLineTotal(item.price, item.quantity)) {
        throw new AppError('負担額の合計を明細金額に合わせてください。', 400);
      }
    }
    const categoryId = item.categoryId === undefined ? before.categoryId : item.categoryId;
    const basic = { name: item.name, normalizedName: getCleanText(item.name), price: item.price, quantity: item.quantity };
    const categoryChanged = before.categoryId !== categoryId;
    const categoryManuallySelected = categoryId !== null && (categoryChanged || item.productTypeId !== undefined || before.categoryManuallySelected || isNonProductAdjustmentLine({
      itemName: before.name,
      price: before.price,
    }));
    const classificationInputsChanged = before.name !== item.name || (before.price < 0) !== (item.price < 0);
    const keepManualProduct = before.classificationSource === ClassificationSource.MANUAL &&
      !isNonProductAdjustmentLine({ itemName: item.name, price: item.price });
    if (item.productTypeId !== undefined || (!keepManualProduct && (classificationInputsChanged || categoryChanged))) {
      const { classification, candidates } = await classifyEditedItem(tx, familyGroupId, { ...item, categoryId }, categoryManuallySelected);
      await updateReceiptItemInTx(tx, item.id, receiptId, familyGroupId, { ...basic, ...classification, categoryManuallySelected });
      await replaceProductClassificationCandidatesInTx(tx, item.id, candidates);
      if (item.productTypeId !== undefined) {
        await recordProductClassificationCorrectionInTx(tx, {
          familyGroupId,
          itemId: item.id,
          actorMemberId,
          previousProductTypeId: before.productTypeId,
          nextProductTypeId: item.productTypeId,
          scope: item.productTypeScope === 'same_ocr_name' ? ClassificationCorrectionScope.SAME_OCR_NAME : ClassificationCorrectionScope.ITEM_ONLY,
          itemName: item.name,
        });
      } else {
        changedForAi.push(item.id);
      }
    } else {
      if (categoryChanged && categoryId != null && !await findCategoryByIdInTx(tx, categoryId, familyGroupId)) {
        throw new AppError('CategoryNotFound', 404);
      }
      await updateReceiptItemInTx(tx, item.id, receiptId, familyGroupId, categoryChanged
        ? { ...basic, categoryId, categoryManuallySelected }
        : basic);
    }
    if (item.splits !== undefined) await updateItemSplitsInTx(tx, item.id, familyGroupId, item.splits, receiptId);
    updatedValues.set(item.id, item);
  }
  await deleteReceiptItemsInTx(tx, receiptId, familyGroupId, deleted);
  for (const item of newItems) {
    const { classification, candidates } = await classifyEditedItem(tx, familyGroupId, item, item.categoryId != null);
    const created = await createReceiptItemInTx(tx, {
      receiptId, name: item.name, normalizedName: getCleanText(item.name), price: item.price, quantity: item.quantity,
      ...classification, categoryManuallySelected: item.categoryId != null, productClassificationCandidates: candidates,
    });
    changedForAi.push(created.id);
  }

  const amountChanged = updates.some((item) => {
    const previous = existingById.get(item.id)!;
    return previous.price !== item.price || previous.quantity !== item.quantity;
  }) || deleted.length > 0 || newItems.length > 0 || (input.taxAmount !== undefined && input.taxAmount !== existing.taxAmount);
  const remaining = existing.items.filter((item) => !deleted.includes(item.id)).map((item) => updatedValues.get(item.id) ?? item);
  const total = amountChanged
    ? Math.round([...remaining, ...newItems].reduce((sum, item) => sum + item.price * item.quantity, 0) + (input.taxAmount ?? existing.taxAmount))
    : undefined;
  await patchReceiptInTx(tx, receiptId, {
    date: parsedDate ?? undefined,
    storeName: input.storeName,
    storePhoneNumber: phone,
    normalizedStoreName: input.storeName === undefined ? undefined : getCleanText(input.storeName),
    taxAmount: input.taxAmount,
    totalAmount: total,
  });
  return changedForAi;
}

/** 保存済みレシートを、残す明細のID・按分・分類を維持しながら編集する。 */
export async function updateReceiptById(receiptId: number, familyGroupId: number, input: UpdateReceiptInput, actorMemberId: number) {
  const changedForAi = await runInTransaction((tx) => applyFullReceiptUpdateInTx(tx, receiptId, familyGroupId, input, actorMemberId));
  if (changedForAi.length) await applyProductClassificationAiToItems(familyGroupId, changedForAi);
  return findReceiptById(receiptId);
}

async function updateItemCategoryInTxHandler(
  tx: PrismaTx,
  itemId: number,
  familyGroupId: number,
  categoryId: number | null | undefined
) {
  const currentItem = await findItemWithReceiptInTx(tx, itemId, familyGroupId);

  if (!currentItem || currentItem.receipt.familyGroupId !== familyGroupId) {
    throw new AppError('ItemNotFound', 404);
  }

  if (categoryId) {
    const category = await findCategoryByIdInTx(tx, Number(categoryId), familyGroupId);
    if (!category) throw new AppError('CategoryNotFound', 404);
  }

  const resolvedCategoryId = categoryId ? Number(categoryId) : await resolveAdjustmentCategoryIdInTx(tx, {
    familyGroupId,
    itemName: currentItem.name,
    price: currentItem.price,
    categoryId: null,
  });

  const categoryManuallySelected = categoryId != null;
  if (currentItem.classificationSource === ClassificationSource.MANUAL && !isNonProductAdjustmentLine({ itemName: currentItem.name, price: currentItem.price })) {
    return updateItemCategoryInTx(tx, itemId, { categoryId: resolvedCategoryId, categoryManuallySelected });
  }
  const { classification, candidates } = await classifyItemWithSimilarityCandidates(tx, {
    familyGroupId,
    itemName: currentItem.name,
    price: currentItem.price,
    categoryId: resolvedCategoryId,
    categoryManuallySelected,
  });
  const updatedItem = await updateItemCategoryInTx(tx, itemId, { ...classification, categoryManuallySelected });
  await replaceProductClassificationCandidatesInTx(
    tx,
    itemId,
    toProductClassificationCandidateInputs(candidates)
  );

  return updatedItem;
}

/** 明細カテゴリ更新 ＋ 学習マスタ反映 */
export async function updateItemCategoryById(
  itemId: number,
  familyGroupId: number,
  categoryId: number | null | undefined
) {
  const updatedItem = await runInTransaction((tx) =>
    updateItemCategoryInTxHandler(tx, itemId, familyGroupId, categoryId)
  );
  await applyProductClassificationAiToItems(familyGroupId, [itemId]);
  return (await findItemAfterProductClassificationAi(itemId)) ?? updatedItem;
}
