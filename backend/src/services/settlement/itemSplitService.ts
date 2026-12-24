import { AppError } from '../../utils/appError';
import { runInTransaction, type PrismaTx } from '../../utils/prismaTransaction';
import { calcItemLineTotal } from '../../utils/itemLineTotal';
import {
  createItemSplitsInTx,
  deleteItemSplitsInTx,
  findFamilyMembersByIdsInTx,
  findItemSplitsInTx,
  findItemWithReceiptInTx,
  findItemForReceiptInTenantInTx,
  findReceiptByIdForTenantInTx,
  lockReceiptForTenantInTx,
} from '../../repositories/receiptRepository';
import { allocateItemSplits, type SplitInput } from './itemSplitAllocation';

export async function updateItemSplitsInTx(
  tx: PrismaTx,
  itemId: number,
  familyGroupId: number,
  splits: SplitInput[] | undefined | null,
  receiptId?: number,
  protectNegative = receiptId !== undefined
) {
  const item = receiptId === undefined
    ? await findItemWithReceiptInTx(tx, itemId)
    : await findItemForReceiptInTenantInTx(tx, itemId, receiptId, familyGroupId);

  if (!item || item.receipt.familyGroupId !== familyGroupId || (receiptId !== undefined && item.receiptId !== receiptId)) {
    throw new AppError('ItemNotFound', 404);
  }

  const totalAmount = calcItemLineTotal(item.price, item.quantity);
  if (protectNegative && totalAmount < 0) {
    throw new AppError('負額の明細は按分を変更できません。', 400);
  }

  if (!splits || !Array.isArray(splits) || splits.length === 0) {
    await deleteItemSplitsInTx(tx, itemId);
    return { message: 'Splits cleared (Fallback to default payer)' };
  }

  const splitInputs: SplitInput[] = splits.map((split) => ({
    familyMemberId: Number(split.familyMemberId),
    ratio: split.ratio,
    amount: split.amount,
  }));

  const memberIds = [...new Set(splitInputs.map((s) => s.familyMemberId))];
  const validMembers = await findFamilyMembersByIdsInTx(tx, memberIds, familyGroupId);
  if (validMembers.length !== memberIds.length) {
    throw new AppError('Invalid familyMemberId in splits', 403);
  }

  const finalSplits = allocateItemSplits(totalAmount, splitInputs);

  await deleteItemSplitsInTx(tx, itemId);
  await createItemSplitsInTx(
    tx,
    finalSplits.map((fs) => ({
      itemId,
      familyMemberId: fs.familyMemberId,
      amount: fs.amount,
    }))
  );

  return findItemSplitsInTx(tx, itemId);
}

export async function updateReceiptSplitsById(
  receiptId: number,
  familyGroupId: number,
  items: Array<{ itemId: number; splits: SplitInput[] }>
) {
  if (!Number.isSafeInteger(receiptId) || receiptId <= 0 || !Array.isArray(items) || items.length === 0 ||
      new Set(items.map((item) => item.itemId)).size !== items.length) {
    throw new AppError('Invalid receipt splits', 400);
  }
  return runInTransaction(async (tx) => {
    await lockReceiptForTenantInTx(tx, receiptId, familyGroupId);
    await findReceiptByIdForTenantInTx(tx, receiptId, familyGroupId);
    for (const item of items) {
      await updateItemSplitsInTx(tx, item.itemId, familyGroupId, item.splits, receiptId);
    }
    return { message: 'Splits saved' };
  });
}

/** 明細（Item）の負担内訳（ItemSplit）を更新・保存 */
export async function updateItemSplitsById(
  itemId: number,
  familyGroupId: number,
  splits: SplitInput[] | undefined | null
) {
  return runInTransaction(async (tx) => {
    const item = await findItemWithReceiptInTx(tx, itemId);
    if (!item || item.receipt.familyGroupId !== familyGroupId) throw new AppError('ItemNotFound', 404);
    await lockReceiptForTenantInTx(tx, item.receiptId, familyGroupId);
    return updateItemSplitsInTx(tx, itemId, familyGroupId, splits, item.receiptId, false);
  });
}

export type { SplitInput } from './itemSplitAllocation';
