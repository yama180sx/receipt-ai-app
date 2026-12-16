import type { ReceiptDetail, ReceiptItemDetail } from '../../../types/receipt';

export type SplitDrafts = Record<number, Record<number, string>>;

export function receiptItemChanged(original: ReceiptItemDetail, item: ReceiptItemDetail): boolean {
  return original.name !== item.name.trim() || Number(original.price) !== Number(item.price) ||
    Number(original.quantity) !== Number(item.quantity) || (original.categoryId ?? null) !== (item.categoryId ?? null);
}

export function requiresSplitReview(original: ReceiptItemDetail | undefined, item: ReceiptItemDetail): boolean {
  return !!original?.splits?.length &&
    (Number(original.price) !== Number(item.price) || Number(original.quantity) !== Number(item.quantity));
}

export function getConfirmedSplits(item: ReceiptItemDetail, drafts: SplitDrafts) {
  const oldSplits = item.splits ?? [];
  if (!oldSplits.length) return null;
  const entries = oldSplits.map((split) => ({
    familyMemberId: split.familyMemberId,
    value: drafts[item.id]?.[split.familyMemberId] ?? '',
  }));
  if (entries.some((entry) => !/^\d+$/.test(entry.value) || !Number.isSafeInteger(Number(entry.value)))) return null;
  const result = entries.map((entry) => ({ familyMemberId: entry.familyMemberId, amount: Number(entry.value) }));
  const target = Math.round(Number(item.price) * Number(item.quantity));
  if (!Number.isSafeInteger(target) || target < 0 || result.reduce((sum, entry) => sum + entry.amount, 0) !== target) return null;
  return result;
}

export function receiptAmountChanged(original: ReceiptDetail, edited: ReceiptDetail): boolean {
  if (Number(original.taxAmount ?? 0) !== Number(edited.taxAmount ?? 0) || original.items.length !== edited.items.length) return true;
  const byId = new Map(original.items.map((item) => [item.id, item]));
  return edited.items.some((item) => {
    const before = byId.get(item.id);
    return !before || Number(before.price) !== Number(item.price) || Number(before.quantity) !== Number(item.quantity);
  });
}
