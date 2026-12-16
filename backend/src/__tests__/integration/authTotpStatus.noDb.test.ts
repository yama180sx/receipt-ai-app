import '../../test/mockReceiptQueue';
import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const repository = vi.hoisted(() => ({
  findMemberAuthVersion: vi.fn().mockResolvedValue({ authVersion: 1 }),
  findMemberTotpStatus: vi.fn().mockResolvedValue({ totpEnabled: true }),
}));
vi.mock('../../repositories/memberRepository', async (importOriginal) => ({
  ...await importOriginal<object>(),
  ...repository,
}));

import { createApp } from '../../app';
import { generateAccessToken } from '../../utils/auth';

describe('TOTP 状態 API', () => {
  it('認証された本人と世帯を使い、状態のみを返してキャッシュしない', async () => {
    const token = generateAccessToken({ id: 7, name: 'test', familyGroupId: 9, role: 'USER', authVersion: 1 });
    const res = await request(createApp())
      .get('/api/auth/totp/status?memberId=100&familyGroupId=200')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ totpEnabled: true });
    expect(res.headers['cache-control']).toBe('no-store');
    expect(repository.findMemberTotpStatus).toHaveBeenCalledWith(7, 9);
  });
});
