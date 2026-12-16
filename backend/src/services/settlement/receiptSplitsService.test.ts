import { beforeEach, describe, expect, it, vi } from 'vitest';

const mock = vi.hoisted(() => ({
  findReceipt: vi.fn(), findItem: vi.fn(), findMembers: vi.fn(),
  deleteSplits: vi.fn(), createSplits: vi.fn(), findSplits: vi.fn(), transaction: vi.fn(),
  lockReceipt: vi.fn(),
}));
vi.mock('../../utils/prismaTransaction', () => ({ runInTransaction: mock.transaction }));
vi.mock('../../repositories/receiptRepository', () => ({
  findReceiptByIdForTenantInTx: mock.findReceipt,
  findItemWithReceiptInTx: mock.findItem,
  findItemForReceiptInTenantInTx: mock.findItem,
  findFamilyMembersByIdsInTx: mock.findMembers,
  deleteItemSplitsInTx: mock.deleteSplits,
  createItemSplitsInTx: mock.createSplits,
  findItemSplitsInTx: mock.findSplits,
  lockReceiptForTenantInTx: mock.lockReceipt,
}));
import { updateReceiptSplitsById } from './itemSplitService';

describe('レシート単位の按分保存', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mock.transaction.mockImplementation(async (run) => run({}));
    mock.findReceipt.mockResolvedValue({ id: 10, familyGroupId: 1 });
    mock.findItem.mockImplementation(async (_tx, id) => ({ id, receiptId: 10, receipt: { familyGroupId: 1 }, price: 100, quantity: 1 }));
    mock.findMembers.mockResolvedValue([{ id: 1 }]);
    mock.findSplits.mockResolvedValue([]);
  });
  it('ひとつのトランザクションで全明細を保存する', async () => {
    await updateReceiptSplitsById(10, 1, [1, 2].map((itemId) => ({ itemId, splits: [{ familyMemberId: 1, amount: 100 }] })));
    expect(mock.transaction).toHaveBeenCalledTimes(1);
    expect(mock.findItem).toHaveBeenCalledWith(expect.anything(), 1, 10, 1);
    expect(mock.findItem).toHaveBeenCalledWith(expect.anything(), 2, 10, 1);
    expect(mock.createSplits).toHaveBeenCalledTimes(2);
  });
  it('他のレシートの明細は同じ世帯でも拒否する', async () => {
    mock.findItem.mockResolvedValue({ id: 3, receiptId: 99, receipt: { familyGroupId: 1 }, price: 100, quantity: 1 });
    await expect(updateReceiptSplitsById(10, 1, [{ itemId: 3, splits: [{ familyMemberId: 1, amount: 100 }] }])).rejects.toThrow('ItemNotFound');
    expect(mock.createSplits).not.toHaveBeenCalled();
  });
  it('同じ明細の重複を処理前に拒否する', async () => {
    await expect(updateReceiptSplitsById(10, 1, [{ itemId: 1, splits: [] }, { itemId: 1, splits: [] }])).rejects.toThrow('Invalid receipt splits');
    expect(mock.transaction).not.toHaveBeenCalled();
  });
  it('2件目の明細が不正な場合はエラーをトランザクションに伝える', async () => {
    mock.findItem.mockImplementation(async (_tx, id) => ({ id, receiptId: id === 2 ? 99 : 10, receipt: { familyGroupId: 1 }, price: 100, quantity: 1 }));
    await expect(updateReceiptSplitsById(10, 1, [1, 2].map((itemId) => ({ itemId, splits: [{ familyMemberId: 1, amount: 100 }] })))).rejects.toThrow('ItemNotFound');
    expect(mock.transaction).toHaveBeenCalledTimes(1);
    expect(mock.createSplits).toHaveBeenCalledTimes(1);
  });
  it('世帯外メンバーの指定を拒否する', async () => {
    mock.findMembers.mockResolvedValue([]);
    await expect(updateReceiptSplitsById(10, 1, [{ itemId: 1, splits: [{ familyMemberId: 2, amount: 100 }] }])).rejects.toThrow('Invalid familyMemberId');
    expect(mock.deleteSplits).not.toHaveBeenCalled();
  });
  it('負額明細は空の按分を指定しても変更しない', async () => {
    mock.findItem.mockResolvedValue({ id: 1, receiptId: 10, receipt: { familyGroupId: 1 }, price: -20, quantity: 1 });
    await expect(updateReceiptSplitsById(10, 1, [{ itemId: 1, splits: [] }])).rejects.toThrow('負額の明細');
    expect(mock.deleteSplits).not.toHaveBeenCalled();
  });
  it.each([3, 4, 5, 6])('%i人の按分を保存し、端数を末尾の負担者へ割り当てる', async (count) => {
    const memberIds = Array.from({ length: count }, (_, i) => i + 1);
    mock.findMembers.mockResolvedValue(memberIds.map((id) => ({ id })));
    const base = Math.floor(100 / count);
    await updateReceiptSplitsById(10, 1, [{
      itemId: 1,
      splits: memberIds.map((familyMemberId) => ({ familyMemberId, amount: base })),
    }]);
    const saved = mock.createSplits.mock.calls[0][1];
    expect(saved).toHaveLength(count);
    expect(saved.slice(0, -1).every((split: { amount: number }) => split.amount === base)).toBe(true);
    expect(saved[count - 1].amount).toBe(100 - base * (count - 1));
  });
});
