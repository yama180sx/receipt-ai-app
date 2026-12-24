import { resolveManualProductClassificationInTx } from '../productClassification/productClassificationCorrectionService';
import logger from '../../utils/logger';
import { getCleanText } from '../../utils/normalizer';
import { normalizeReceiptStorePhoneNumber } from '../../utils/receiptStorePhoneNumber';
import type { PrismaTx } from '../../utils/prismaTransaction';
import type { ReceiptCommitPayload } from '../../types/receipt';
import {
  createReceiptInTx,
  linkApiUsageLogToReceiptInTx,
} from '../../repositories/receiptRepository';
import {
  classifyItemWithSimilarityCandidates,
  toProductClassificationCandidateInputs,
} from '../productClassification/productClassificationService';
import { resolveAdjustmentCategoryIdInTx } from './adjustmentCategoryService';

/** commit トランザクション内で永続化するための準備済み入力 */
export type ReceiptCommitTxInput = {
  memberId: number;
  familyGroupId: number;
  parsedData: ReceiptCommitPayload;
  officialStoreName: string;
  jstDate: Date;
  totalAmount: number;
  taxAmount: number;
  imagePath: string;
  imageHash?: string;
  isSuspicious: boolean;
  warnings: string[];
  usageLogId: number | null;
};

/**
 * レシート commit の DB 書込（tx は呼び出し元が開始）
 * 商品完全一致分類 → Receipt 作成 → ApiUsageLog 紐付け
 */
export async function persistReceiptCommitInTx(
  tx: PrismaTx,
  input: ReceiptCommitTxInput
): Promise<number> {
  const {
    memberId,
    familyGroupId,
    parsedData,
    officialStoreName,
    jstDate,
    totalAmount,
    taxAmount,
    imagePath,
    imageHash,
    isSuspicious,
    warnings,
    usageLogId,
  } = input;

  const itemsToCreate = await Promise.all(
    parsedData.items.map(async (item) => {
      const price = parseFloat(String(item.price || 0));
      const categoryManuallySelected = item.categoryManuallySelected === true && item.categoryId != null;
      const categoryId = await resolveAdjustmentCategoryIdInTx(tx, {
        familyGroupId,
        itemName: item.name,
        price,
        categoryId: item.categoryId == null ? null : Number(item.categoryId),
        categoryManuallySelected,
      });
      const classificationInput = { familyGroupId, itemName: item.name, price, categoryId, categoryManuallySelected };
      const { classification, candidates } = item.selectedProductTypeId === undefined
        ? await classifyItemWithSimilarityCandidates(tx, classificationInput)
        : {
            classification: await resolveManualProductClassificationInTx(tx, {
              ...classificationInput,
              productTypeId: item.selectedProductTypeId,
            }),
            candidates: [],
          };

      return {
        name: item.name,
        normalizedName: getCleanText(item.name),
        price,
        quantity: parseFloat(String(item.quantity || 1)),
        ...classification,
        categoryManuallySelected,
        productClassificationCandidates: toProductClassificationCandidateInputs(candidates),
      };
    })
  );

  const created = await createReceiptInTx(tx, {
    memberId,
    familyGroupId,
    storeName: officialStoreName,
    storePhoneNumber: normalizeReceiptStorePhoneNumber(parsedData.storePhoneNumber),
    normalizedStoreName: getCleanText(officialStoreName),
    date: jstDate,
    totalAmount,
    taxAmount,
    imagePath,
    imageHash,
    rawText: JSON.stringify({ ...parsedData, validation: { isSuspicious, warnings } }),
    items: itemsToCreate,
  });

  if (usageLogId && !isNaN(usageLogId)) {
    await linkApiUsageLogToReceiptInTx(tx, usageLogId, created.id);
    logger.info(`[Link_Log] ApiUsageLog(ID: ${usageLogId}) を Receipt(ID: ${created.id}) に紐付けました。`);
  }

  return created.id;
}
