import { describe, expect, it, vi } from 'vitest';
import apiClient from '../utils/apiClient';
import { receiptApi } from './receiptApi';

vi.mock('../utils/apiClient', () => ({ default: { put: vi.fn() } }));

describe('レシート単位の按分API', () => {
  it('複数の明細を1回のリクエストで送信する', async () => {
    const items = [
      { itemId: 11, splits: [{ familyMemberId: 1, amount: 100 }] },
      { itemId: 12, splits: [{ familyMemberId: 1, amount: 200 }] },
    ];
    vi.mocked(apiClient.put).mockResolvedValueOnce({ data: { success: true, data: { message: 'Splits saved' } } } as never);
    await receiptApi.saveReceiptSplits(10, items);
    expect(apiClient.put).toHaveBeenCalledOnce();
    expect(apiClient.put).toHaveBeenCalledWith('/receipts/10/splits', { items });
  });
});
