import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PrismaTx } from '../../utils/prismaTransaction';
import { persistReceiptCommitInTx } from './receiptCommitPersistence';
import { updateItemCategoryById, updateReceiptById } from './receiptUpdateService';

const { tx, receipts, adjustmentCategory, products } = vi.hoisted(() => ({
  tx: {} as PrismaTx,
  receipts: {
    createReceiptInTx: vi.fn().mockResolvedValue({ id: 1 }),
    deleteReceiptItemsInTx: vi.fn(),
    findCategoryByIdInTx: vi.fn(),
    findItemWithReceiptInTx: vi.fn(),
    findReceiptForEditInTx: vi.fn(),
    findReceiptById: vi.fn(),
    lockReceiptForTenantInTx: vi.fn(),
    updateItemCategoryInTx: vi.fn(),
    updateReceiptInTx: vi.fn(),
    updateReceiptItemInTx: vi.fn(),
  },
  products: {
    createClassificationCorrectionInTx: vi.fn(),
    findActiveProductTypeWithCategoryInTx: vi.fn(),
    findCategoryForProductTypeInTx: vi.fn(),
    replaceProductClassificationCandidatesInTx: vi.fn(),
    upsertHouseholdProductDictionaryInTx: vi.fn(),
  },
  adjustmentCategory: vi.fn().mockResolvedValue({ id: 10 }),
}));

vi.mock('../../utils/prismaTransaction', () => ({
  runInTransaction: (run: (client: PrismaTx) => Promise<unknown>) => run(tx),
}));
vi.mock('../../repositories/receiptRepository', () => receipts);
vi.mock('../../repositories/categoryRepository', () => ({
  findOrCreateAdjustmentCategoryInTx: adjustmentCategory,
}));
vi.mock('../../repositories/productClassificationRepository', () => products);
vi.mock('../productClassification/productClassificationAiIntegrationService', () => ({
  applyProductClassificationAiToItems: vi.fn(),
  findItemAfterProductClassificationAi: vi.fn(),
}));

const familyGroupId = 2;
const foodCategoryId = 3;
const discount = { id: 1, name: 'まとめ売り値引', price: -100, quantity: 1, categoryId: 10 };
const selectedClassification = {
  categoryId: foodCategoryId,
  productTypeId: null,
  productTypeStatus: 'NOT_APPLICABLE',
};

function commitItems(items: Parameters<typeof persistReceiptCommitInTx>[1]['parsedData']['items']) {
  const parsedData = {
    storeName: '試験店',
    purchaseDate: '2026-12-24',
    totalAmount: 0,
    items,
  };
  return persistReceiptCommitInTx(tx, {
    memberId: 1,
    familyGroupId,
    parsedData,
    officialStoreName: parsedData.storeName,
    jstDate: new Date('2026-12-24T00:00:00Z'),
    totalAmount: parsedData.totalAmount,
    taxAmount: 0,
    imagePath: 'receipt.webp',
    isSuspicious: false,
    warnings: [],
    usageLogId: null,
  });
}

const commitDiscount = (categoryManuallySelected?: boolean) =>
  commitItems([{ ...discount, categoryId: foodCategoryId, categoryManuallySelected }]);

describe('manual category selection on a discount line', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    receipts.findCategoryByIdInTx.mockResolvedValue({ id: foodCategoryId });
    receipts.findItemWithReceiptInTx.mockResolvedValue({ ...discount, receipt: { familyGroupId } });
    receipts.findReceiptForEditInTx.mockResolvedValue({ items: [{ ...discount, splits: [] }] });
  });

  it('saves the category selected in review and scopes it to the receipt household', async () => {
    await commitDiscount(true);
    expect(receipts.findCategoryByIdInTx).toHaveBeenCalledWith(tx, foodCategoryId, familyGroupId);
    expect(receipts.createReceiptInTx).toHaveBeenCalledWith(tx, expect.objectContaining({
      items: [expect.objectContaining(selectedClassification)],
    }));

    receipts.findCategoryByIdInTx.mockResolvedValueOnce(null);
    await expect(commitDiscount(true)).rejects.toThrow('CategoryNotFound');
    expect(receipts.createReceiptInTx).toHaveBeenCalledTimes(1);
  });

  it('keeps the adjustment category as the default for an unedited OCR category', async () => {
    await commitDiscount();
    expect(receipts.createReceiptInTx).toHaveBeenCalledWith(tx, expect.objectContaining({
      items: [expect.objectContaining({ ...selectedClassification, categoryId: discount.categoryId })],
    }));
  });

  it('saves a single category update and restores the default on clearing', async () => {
    await updateItemCategoryById(discount.id, familyGroupId, foodCategoryId);
    expect(receipts.updateItemCategoryInTx).toHaveBeenLastCalledWith(tx, discount.id, expect.objectContaining(selectedClassification));

    await updateItemCategoryById(discount.id, familyGroupId, null);
    expect(receipts.updateItemCategoryInTx).toHaveBeenLastCalledWith(tx, discount.id, expect.objectContaining({
      ...selectedClassification,
      categoryId: discount.categoryId,
    }));
  });

  it('preserves the selected category when a later receipt edit changes the discount text', async () => {
    await updateReceiptById(1, familyGroupId, { items: [{ ...discount, categoryId: foodCategoryId }] }, 1);
    expect(receipts.updateReceiptItemInTx).toHaveBeenLastCalledWith(tx, discount.id, 1, familyGroupId, expect.objectContaining(selectedClassification));

    receipts.findReceiptForEditInTx.mockResolvedValueOnce({ items: [{ ...discount, categoryId: foodCategoryId, splits: [] }] });
    await updateReceiptById(1, familyGroupId, { items: [{ id: discount.id, name: 'LINE割引 5%', price: -100, quantity: 1 }] }, 1);
    expect(receipts.updateReceiptItemInTx).toHaveBeenLastCalledWith(tx, discount.id, 1, familyGroupId, expect.objectContaining(selectedClassification));
  });
});

describe('product type and category at receipt save', () => {
  const product = { id: 2, name: '試験商品', price: 300, quantity: 1 };
  const productTypeId = 12;
  const mappedCategoryId = 20;
  const manuallySelected = { categoryId: foodCategoryId, productTypeId, classificationSource: 'MANUAL' };

  beforeEach(() => {
    vi.clearAllMocks();
    receipts.findCategoryByIdInTx.mockResolvedValue({ id: foodCategoryId });
    products.findActiveProductTypeWithCategoryInTx.mockResolvedValue({
      id: productTypeId,
      standardCategoryId: 5,
      standardCategory: { name: '乳製品', parent: { name: '食費' } },
    });
    products.findCategoryForProductTypeInTx.mockResolvedValue({ id: mappedCategoryId });
    receipts.findReceiptForEditInTx.mockResolvedValue({ items: [
      { ...product, categoryId: null, productTypeId: null, splits: [] },
    ] });
  });

  it('commits explicit selections and assigns the suggested category only where needed', async () => {
    await commitItems([
      { ...product, categoryId: foodCategoryId, categoryManuallySelected: true, selectedProductTypeId: productTypeId },
      { ...product, selectedProductTypeId: productTypeId },
      { ...discount, categoryId: foodCategoryId, categoryManuallySelected: true },
    ]);
    expect(receipts.createReceiptInTx).toHaveBeenCalledWith(tx, expect.objectContaining({
      items: [
        expect.objectContaining({ ...manuallySelected, categoryManuallySelected: true }),
        expect.objectContaining({ ...manuallySelected, categoryId: mappedCategoryId, categoryManuallySelected: false }),
        expect.objectContaining(selectedClassification),
      ],
    }));
    expect(products.upsertHouseholdProductDictionaryInTx).not.toHaveBeenCalled();
  });

  it('applies the detail edit and its learning decision in the same transaction', async () => {
    await updateReceiptById(1, familyGroupId, { items: [{
      ...product, categoryId: foodCategoryId, productTypeId, productTypeScope: 'same_ocr_name',
    }] }, 7);
    expect(receipts.updateReceiptItemInTx).toHaveBeenCalledWith(tx, product.id, 1, familyGroupId, expect.objectContaining(manuallySelected));
    expect(products.createClassificationCorrectionInTx).toHaveBeenCalledWith(tx, expect.objectContaining({
      itemId: product.id, actorMemberId: 7, scope: 'SAME_OCR_NAME', nextProductTypeId: productTypeId,
    }));
    expect(products.upsertHouseholdProductDictionaryInTx).toHaveBeenCalledWith(tx, {
      familyGroupId, normalizedName: '試験商品', productTypeId,
    });
  });
});
