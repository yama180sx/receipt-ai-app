import { describe, expect, it, vi } from 'vitest';
import type { ReceiptDetail } from '../../../types/receipt';
import { resolveReceiptTarget } from './resolveReceiptTarget';

describe('resolveReceiptTarget', () => {
  const receipt = { id: 12 } as ReceiptDetail;

  it('一覧にあるレシートは追加取得せず選択する', async () => {
    const fetchReceipt = vi.fn();
    await expect(resolveReceiptTarget([receipt], 12, fetchReceipt)).resolves.toEqual({ target: receipt, failed: false });
    expect(fetchReceipt).not.toHaveBeenCalled();
  });

  it('一覧の範囲外にあるレシートを取得する', async () => {
    const fetchReceipt = vi.fn().mockResolvedValue(receipt);
    await expect(resolveReceiptTarget([], 12, fetchReceipt)).resolves.toEqual({ target: receipt, failed: false });
    expect(fetchReceipt).toHaveBeenCalledWith(12);
  });

  it('指定レシートの取得失敗を一覧の失敗とは分けて返す', async () => {
    await expect(resolveReceiptTarget([], 12, vi.fn().mockRejectedValue(new Error('network')))).resolves.toEqual({ target: null, failed: true });
  });
});
