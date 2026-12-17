import '../../test/mockReceiptQueue';

import { beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../app';
import { prisma } from '../../utils/prismaClient';
import { queryParetoByCategory, queryReceiptTrend } from '../../repositories/receiptRepository';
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

  it('rejects a month outside 1 through 12', async () => {
    const token = await loginAsTestMember(app);
    const response = await request(app).get('/api/stats/monthly?month=2031-13').set('Authorization', `Bearer ${token}`);
    expect(response.status).toBe(400);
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

  it('uses the same month boundary for receipt lists, monthly totals and category items', async () => {
    const token = await loginAsTestMember(app);
    const previousTimeZone = process.env.TZ;
    process.env.TZ = 'Asia/Tokyo';
    const receipts: number[] = [];
    try {
      for (const [date, amount] of [['2031-04-30T14:59:00Z', 100], ['2031-04-30T15:00:00Z', 200]] as const) {
        const receipt = await prisma.receipt.create({ data: {
          familyGroupId: 1, memberId: 1, storeName: '月境界テスト', date: new Date(date), totalAmount: amount,
          items: { create: { name: '月境界明細', price: amount, quantity: 1 } },
        } });
        receipts.push(receipt.id);
      }
      const [monthly, list] = await Promise.all([
        request(app).get('/api/stats/monthly?month=2031-05').set('Authorization', `Bearer ${token}`),
        request(app).get('/api/receipts?month=2031-05').set('Authorization', `Bearer ${token}`),
      ]);
      expect(monthly.status).toBe(200);
      expect(list.status).toBe(200);
      expect(monthly.body.data).toMatchObject({ totalAmount: 200, receiptCount: 1 });
      expect(monthly.body.data.stats.reduce((sum: number, row: { totalAmount: number }) => sum + row.totalAmount, 0)).toBe(200);
      expect(list.body.data.summary).toEqual({ receiptCount: 1, totalAmount: 200 });
      const [pareto, trend] = await Promise.all([queryParetoByCategory(1, '2031-05'), queryReceiptTrend(1)]);
      expect(pareto.reduce((sum, row) => sum + (row.amount ?? 0), 0)).toBe(200);
      expect(trend).toEqual(expect.arrayContaining([
        expect.objectContaining({ period: '2031-04', total: 100 }),
        expect.objectContaining({ period: '2031-05', total: 200 }),
      ]));
    } finally {
      if (previousTimeZone === undefined) delete process.env.TZ;
      else process.env.TZ = previousTimeZone;
      await prisma.receipt.deleteMany({ where: { id: { in: receipts } } });
    }
  });
});
