import {
  findLatestReceiptInMonth,
  findMonthlyCategoryStatItems,
  queryMonthlyReceiptTotal,
  queryParetoByCategory,
  queryReceiptTrend,
} from '../../repositories/receiptRepository';
import { allocateAdjustmentsToCategories } from './adjustmentCategoryAllocation';
import { getCurrentYearMonthLocal } from '../../utils/yearMonth';

/** 月別統計 */
export async function getMonthlyStats(familyGroupId: number, month: string) {
  const { totalAmount, receiptCount } = await queryMonthlyReceiptTotal(familyGroupId, month);
  const categoryStatItems = await findMonthlyCategoryStatItems(familyGroupId, month);
  const categoryStats = allocateAdjustmentsToCategories(categoryStatItems);
  const latestReceipt = await findLatestReceiptInMonth(familyGroupId, month);

  return {
    month,
    totalAmount,
    receiptCount,
    stats: categoryStats,
    latestReceipt,
  };
}

/** 高度な統計（トレンド・パレート） */
export async function getAdvancedStats(familyGroupId: number) {
  const trend = await queryReceiptTrend(familyGroupId);
  const month = getCurrentYearMonthLocal();
  const paretoRaw = await queryParetoByCategory(familyGroupId, month);

  const total = paretoRaw.reduce((sum, item) => sum + (item.amount || 0), 0);
  let cumulative = 0;
  const pareto = paretoRaw.map((item) => {
    const ratio = total > 0 ? Math.round((item.amount / total) * 100) : 0;
    cumulative += ratio;
    return {
      ...item,
      ratio,
      cumulative_ratio: cumulative > 100 ? 100 : cumulative,
    };
  });

  return { trend, pareto };
}
