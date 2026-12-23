import { Prisma } from '#prisma';
import { prisma } from '../../utils/prismaClient';
import { receiptWithItemsCategory } from './receiptIncludes';
import { getLocalMonthDateRange } from '../../utils/yearMonth';

/** 月別合計（raw SQL） */
export async function queryMonthlyReceiptTotal(familyGroupId: number, month: string) {
  const { start, end } = getLocalMonthDateRange(month);
  const totalRes = await prisma.$queryRaw<{ total: number | null; receipt_count: number }[]>`
    SELECT SUM("totalAmount")::double precision as total, COUNT(*)::integer as receipt_count
    FROM "Receipt"
    WHERE "familyGroupId" = ${familyGroupId}
    AND date >= ${start} AND date < ${end}
  `;
  return { totalAmount: totalRes[0]?.total ?? 0, receiptCount: totalRes[0]?.receipt_count ?? 0 };
}

export async function findMonthlyCategoryStatItems(familyGroupId: number, month: string) {
  const { start, end } = getLocalMonthDateRange(month);
  return prisma.item.findMany({
    where: {
      receipt: {
        familyGroupId,
        date: {
          gte: start,
          lt: end,
        },
      },
    },
    select: {
      receiptId: true,
      price: true,
      quantity: true,
      category: { select: { id: true, name: true, color: true, isAdjustment: true } },
    },
  });
}

export async function findLatestReceiptInMonth(familyGroupId: number, month: string) {
  const { start, end } = getLocalMonthDateRange(month);
  return prisma.receipt.findFirst({
    where: {
      familyGroupId,
      date: {
        gte: start,
        lt: end,
      },
    },
    orderBy: { date: 'desc' },
    include: receiptWithItemsCategory,
  });
}

export async function queryReceiptMonths(familyGroupId: number): Promise<string[]> {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const rows = await prisma.$queryRaw<{ month: string }[]>`
    SELECT DISTINCT TO_CHAR(date AT TIME ZONE ${timeZone}, 'YYYY-MM') AS month
    FROM "Receipt"
    WHERE "familyGroupId" = ${familyGroupId}
    ORDER BY month DESC
  `;
  return rows.map(({ month }) => month);
}

export async function queryReceiptTrend(familyGroupId: number, limit = 6, range?: { start: Date; end: Date }) {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const dateFilter = range ? Prisma.sql`AND date >= ${range.start} AND date < ${range.end}` : Prisma.empty;
  return prisma.$queryRaw<{ period: string; total: number }[]>`
    SELECT 
      TO_CHAR(date AT TIME ZONE ${timeZone}, 'YYYY-MM') as period,
      SUM("totalAmount")::double precision as total 
    FROM "Receipt" 
    WHERE "familyGroupId" = ${familyGroupId} 
    ${dateFilter}
    GROUP BY period
    ORDER BY period DESC 
    LIMIT ${limit}
  `;
}

export async function queryParetoByCategory(familyGroupId: number, month: string) {
  const { start, end } = getLocalMonthDateRange(month);
  return prisma.$queryRaw<{ name: string; amount: number }[]>`
    SELECT 
      COALESCE(c.name, '未分類') as name,
      SUM(i.price * i.quantity)::double precision as amount
    FROM "Item" i
    JOIN "Receipt" r ON i."receiptId" = r.id
    LEFT JOIN "Category" c ON i."categoryId" = c.id
    WHERE r."familyGroupId" = ${familyGroupId}
    AND r.date >= ${start} AND r.date < ${end}
    GROUP BY c.name
    ORDER BY amount DESC
  `;
}
