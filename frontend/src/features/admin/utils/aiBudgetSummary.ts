import type { AdminCostStatRow } from '../../../api/generated';

export function summarizeBudgetUsage(rows: AdminCostStatRow[], month: string): number {
  return rows.filter((row) => row.month === month).reduce((sum, row) => {
    if (!Number.isFinite(row.estimatedCostJpy)) throw new Error('Invalid AI cost');
    return sum + row.estimatedCostJpy;
  }, 0);
}
