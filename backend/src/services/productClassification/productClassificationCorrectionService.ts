import {
  ClassificationConfidence,
  ClassificationCorrectionScope,
  ClassificationSource,
  ProductTypeStatus,
} from '#prisma';
import { AppError } from '../../utils/appError';
import { getCleanText } from '../../utils/normalizer';
import { isNonProductAdjustmentLine } from '../../utils/nonProductAdjustment';
import { runInTransaction, type PrismaTx } from '../../utils/prismaTransaction';
import {
  createClassificationCorrectionInTx,
  deleteProductClassificationCandidatesInTx,
  findActiveProductTypeWithCategoryInTx,
  findCategoryForProductTypeInTx,
  upsertHouseholdProductDictionaryInTx,
} from '../../repositories/productClassificationRepository';
import { findItemWithReceiptInTx, updateItemCategoryInTx } from '../../repositories/receiptRepository';

export type ProductClassificationCorrectionInput = {
  productTypeId: number;
  scope: ClassificationCorrectionScope;
};

export async function resolveManualProductClassificationInTx(
  tx: PrismaTx,
  input: { familyGroupId: number; itemName: string; price: number; categoryId: number | null; categoryManuallySelected?: boolean; productTypeId: number }
) {
  if (isNonProductAdjustmentLine(input)) {
    throw new AppError('値引き・アプリ適用の明細は商品種別の対象外です。', 409);
  }
  if (!Number.isSafeInteger(input.productTypeId) || input.productTypeId <= 0) {
    throw new AppError('商品種別を確認してください。', 400);
  }

  const productType = await findActiveProductTypeWithCategoryInTx(tx, input.productTypeId);
  if (!productType) throw new AppError('ProductTypeNotFound', 404);

  const rootCategoryName = productType.standardCategory.parent?.name ?? productType.standardCategory.name;
  const category = input.categoryManuallySelected && input.categoryId !== null
    ? null
    : await findCategoryForProductTypeInTx(tx, input.familyGroupId, rootCategoryName);
  return {
    categoryId: category?.id ?? input.categoryId,
    standardCategoryId: productType.standardCategoryId,
    productTypeId: productType.id,
    productTypeStatus: ProductTypeStatus.CLASSIFIED,
    classificationSource: ClassificationSource.MANUAL,
    classificationConfidence: ClassificationConfidence.HIGH,
  };
}

export async function recordProductClassificationCorrectionInTx(
  tx: PrismaTx,
  input: {
    familyGroupId: number;
    itemId: number;
    actorMemberId: number;
    previousProductTypeId: number | null;
    nextProductTypeId: number;
    scope: ClassificationCorrectionScope;
    itemName: string;
  }
) {
  const { itemName, ...audit } = input;
  await createClassificationCorrectionInTx(tx, audit);
  if (input.scope === ClassificationCorrectionScope.SAME_OCR_NAME) {
    const normalizedName = getCleanText(itemName);
    if (!normalizedName) throw new AppError('ItemNameRequired', 400);
    await upsertHouseholdProductDictionaryInTx(tx, {
      familyGroupId: input.familyGroupId,
      normalizedName,
      productTypeId: input.nextProductTypeId,
    });
  }
}

async function correctItemProductClassificationInTx(
  tx: PrismaTx,
  itemId: number,
  familyGroupId: number,
  actorMemberId: number,
  input: ProductClassificationCorrectionInput
) {
  const item = await findItemWithReceiptInTx(tx, itemId, familyGroupId);
  if (!item || item.receipt.familyGroupId !== familyGroupId) {
    throw new AppError('ItemNotFound', 404);
  }

  const classification = await resolveManualProductClassificationInTx(tx, {
    familyGroupId,
    itemName: item.name,
    price: item.price,
    categoryId: item.categoryId,
    categoryManuallySelected: item.categoryId != null,
    productTypeId: input.productTypeId,
  });
  const updatedItem = await updateItemCategoryInTx(tx, itemId, { ...classification, categoryManuallySelected: item.categoryId != null });
  await deleteProductClassificationCandidatesInTx(tx, itemId);
  await recordProductClassificationCorrectionInTx(tx, {
    familyGroupId,
    itemId,
    actorMemberId,
    previousProductTypeId: item.productTypeId,
    nextProductTypeId: input.productTypeId,
    scope: input.scope,
    itemName: item.name,
  });
  return updatedItem;
}

export async function correctItemProductClassification(
  itemId: number,
  familyGroupId: number,
  actorMemberId: number,
  input: ProductClassificationCorrectionInput
) {
  return runInTransaction((tx) =>
    correctItemProductClassificationInTx(tx, itemId, familyGroupId, actorMemberId, input)
  );
}
