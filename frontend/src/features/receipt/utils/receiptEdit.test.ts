import { describe, expect, it } from 'vitest';
import type { ReceiptDetail, ReceiptItemDetail } from '../../../types/receipt';
import { getConfirmedSplits, receiptAmountChanged, receiptItemChanged, requiresSplitReview } from './receiptEdit';

const item: ReceiptItemDetail = {
  id: 1, name: '商品', price: 100, quantity: 1, categoryId: null,
  standardCategoryId: null, productTypeId: null, productType: null, productTypeStatus: 'unclassified',
  classificationSource: null, classificationConfidence: null,
  splits: [{ id: 1, itemId: 1, familyMemberId: 1, amount: 50 }, { id: 2, itemId: 1, familyMemberId: 2, amount: 50 }],
};
const receipt: ReceiptDetail = { id: 10, storeName: '店舗', totalAmount: 110, taxAmount: 10, items: [item] };

describe('保存済みレシートの編集', () => {
  it('按分済み明細の金額・数量を変更したときだけ確認が必要', () => {
    expect(requiresSplitReview(item, { ...item, price: 120 })).toBe(true);
    expect(requiresSplitReview(item, { ...item, quantity: 2 })).toBe(true);
    expect(requiresSplitReview(item, { ...item, name: '新しい名前' })).toBe(false);
    expect(requiresSplitReview({ ...item, splits: [] }, { ...item, price: 120 })).toBe(false);
  });
  it('各人の負担を整数で入力し、合計が明細金額と一致するときだけ確認できる', () => {
    const edited = { ...item, price: 120 };
    expect(getConfirmedSplits(edited, { 1: { 1: '60', 2: '60' } })).toEqual([{ familyMemberId: 1, amount: 60 }, { familyMemberId: 2, amount: 60 }]);
    expect(getConfirmedSplits(edited, { 1: { 1: '50', 2: '50' } })).toBeNull();
    expect(getConfirmedSplits(edited, { 1: { 1: '', 2: '120' } })).toBeNull();
    expect(getConfirmedSplits(edited, { 1: { 1: '0.5', 2: '119.5' } })).toBeNull();
  });
  it('店名だけの変更はOCR合計の再計算対象にせず、税や明細の変更は再計算する', () => {
    expect(receiptAmountChanged(receipt, { ...receipt, storeName: '別の店' })).toBe(false);
    expect(receiptAmountChanged(receipt, { ...receipt, taxAmount: 20 })).toBe(true);
    expect(receiptAmountChanged(receipt, { ...receipt, items: [{ ...item, price: 120 }] })).toBe(true);
    expect(receiptAmountChanged(receipt, { ...receipt, items: [] })).toBe(true);
  });
  it('変更した明細だけを更新対象にする', () => {
    expect(receiptItemChanged(item, { ...item })).toBe(false);
    expect(receiptItemChanged(item, { ...item, name: '更新' })).toBe(true);
    expect(receiptItemChanged(item, { ...item, categoryId: 3 })).toBe(true);
    expect(receiptItemChanged(item, { ...item, price: 120 })).toBe(true);
  });
});
