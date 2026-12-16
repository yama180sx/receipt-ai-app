import { describe, expect, it, vi } from 'vitest';

const repository = vi.hoisted(() => ({ findMemberTotpStatus: vi.fn() }));
vi.mock('../repositories/memberRepository', () => repository);

import { getTotpStatusForMember } from './authService';

describe('二要素認証状態', () => {
  it('ログイン中の世帯とメンバーに絞って取得する', async () => {
    repository.findMemberTotpStatus.mockResolvedValueOnce({ totpEnabled: true });
    await expect(getTotpStatusForMember(12, 34)).resolves.toEqual({ totpEnabled: true });
    expect(repository.findMemberTotpStatus).toHaveBeenCalledWith(12, 34);
  });

  it('対象が世帯内にない場合は状態を返さない', async () => {
    repository.findMemberTotpStatus.mockResolvedValueOnce(null);
    await expect(getTotpStatusForMember(12, 99)).rejects.toMatchObject({ statusCode: 404 });
  });
});
