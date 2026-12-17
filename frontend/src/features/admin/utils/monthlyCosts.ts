import type { AdminCostStatRow } from '../../../api';

export function aggregateMonthlyCosts(rows: AdminCostStatRow[]) {
  const totals = new Map<string, number>();
  for (const row of rows) totals.set(row.month, (totals.get(row.month) ?? 0) + row.estimatedCostJpy);
  return [...totals].sort(([a], [b]) => a.localeCompare(b)).map(([month, amount]) => ({ month, amount }));
}
