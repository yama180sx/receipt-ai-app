import '../../test/mockReceiptQueue';

import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app';
import { prisma } from '../../utils/prismaClient';
import {
  ensureTestMemberPassword,
  loginAsTestMember,
  shouldRunDbIntegration,
} from './helpers/integrationHelpers';

const app = createApp();

describe.skipIf(!shouldRunDbIntegration())('Stats API integration', () => {
  beforeAll(async () => {
    await ensureTestMemberPassword(1);
  });

  it('POST /api/stats/settlement/transfers with invalid body returns error envelope', async () => {
    const token = await loginAsTestMember(app);
    const res = await request(app)
      .post('/api/stats/settlement/transfers')
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(typeof res.body.message).toBe('string');
  });

  it('counts only receipts in the requested month and household', async () => {
    const token = await loginAsTestMember(app);
    const receipts = await Promise.all([
      prisma.receipt.create({ data: { familyGroupId: 1, memberId: 1, storeName: '件数テスト', date: new Date('2031-05-15T12:00:00Z'), totalAmount: 100 } }),
      prisma.receipt.create({ data: { familyGroupId: 2, memberId: 4, storeName: '別世帯テスト', date: new Date('2031-05-15T12:00:00Z'), totalAmount: 200 } }),
      prisma.receipt.create({ data: { familyGroupId: 1, memberId: 1, storeName: '別月テスト', date: new Date('2031-06-15T12:00:00Z'), totalAmount: 300 } }),
    ]);
    try {
      const res = await request(app).get('/api/stats/monthly?month=2031-05').set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.data).toMatchObject({ receiptCount: 1, totalAmount: 100 });
    } finally {
      await prisma.receipt.deleteMany({ where: { id: { in: receipts.map((receipt) => receipt.id) } } });
    }
  });
});
