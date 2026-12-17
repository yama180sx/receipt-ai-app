import { describe, expect, it } from 'vitest';
import type { AdminCostStatRow } from '../../../api';
import { aggregateMonthlyCosts } from './monthlyCosts';

describe('月別AIコスト', () => {
  it('モデルごとの概算を月単位で合算し、月順に並べる', () => {
    const rows = [
      { month: '2026-02', estimatedCostJpy: 2 },
      { month: '2026-01', estimatedCostJpy: 1 },
      { month: '2026-02', estimatedCostJpy: 3 },
    ] as AdminCostStatRow[];
    expect(aggregateMonthlyCosts(rows)).toEqual([{ month: '2026-01', amount: 1 }, { month: '2026-02', amount: 5 }]);
    expect(aggregateMonthlyCosts([])).toEqual([]);
  });
});
