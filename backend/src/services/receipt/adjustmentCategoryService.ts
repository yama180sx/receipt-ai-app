import type { PrismaTx } from '../../utils/prismaTransaction';
import { findOrCreateAdjustmentCategoryInTx } from '../../repositories/categoryRepository';
import { findCategoryByIdInTx } from '../../repositories/receiptRepository';
import { AppError } from '../../utils/appError';
import { isNonProductAdjustmentLine } from '../../utils/nonProductAdjustment';

/** 明示的なカテゴリ指定がない調整明細には世帯ごとの専用Categoryを適用する。 */
export async function resolveAdjustmentCategoryIdInTx(
  tx: PrismaTx,
  input: { familyGroupId: number; itemName: string; price: number; categoryId: number | null; categoryManuallySelected?: boolean }
): Promise<number | null> {
  if (input.categoryManuallySelected === true && input.categoryId !== null) {
    if (!Number.isSafeInteger(input.categoryId) || input.categoryId <= 0) {
      throw new AppError('カテゴリを確認してください。', 400);
    }
    if (!await findCategoryByIdInTx(tx, input.categoryId, input.familyGroupId)) {
      throw new AppError('CategoryNotFound', 404);
    }
    return input.categoryId;
  }
  if (!isNonProductAdjustmentLine(input)) return input.categoryId;
  const adjustmentCategory = await findOrCreateAdjustmentCategoryInTx(tx, input.familyGroupId);
  return adjustmentCategory.id;
}
