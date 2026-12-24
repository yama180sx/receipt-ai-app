import { describe, expect, it, vi } from 'vitest';

const client = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('../utils/apiClient', () => ({ default: client }));

import { authApi } from './authApi';

describe('二要素認証状態の取得', () => {
  it('認証中メンバーの状態を取得する', async () => {
    client.get.mockResolvedValueOnce({ data: { success: true, data: { totpEnabled: true } } });
    await expect(authApi.getTotpStatus()).resolves.toEqual({ totpEnabled: true });
    expect(client.get).toHaveBeenCalledWith('/auth/totp/status');
  });

  it('通信失敗を再試行可能なエラーとして呼び出し元へ返す', async () => {
    client.get.mockRejectedValueOnce(new Error('offline'));
    await expect(authApi.getTotpStatus()).rejects.toThrow('offline');
  });
});
