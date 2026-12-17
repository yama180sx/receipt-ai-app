import { describe, expect, it } from 'vitest';
import { summarizeBudgetUsage } from './aiBudgetSummary';

describe('AI budget summary', () => {
  it('sums all models in the target month, including fractional costs', () => {
    const row = { modelId: 'x', totalPromptTokens: 1, totalCandidatesTokens: 1 };
    expect(summarizeBudgetUsage([
      { ...row, month: '2026-01', estimatedCostJpy: 1.125 },
      { ...row, month: '2026-01', estimatedCostJpy: 2.25 },
      { ...row, month: '2025-12', estimatedCostJpy: 100 },
    ], '2026-01')).toBe(3.375);
    expect(summarizeBudgetUsage([], '2026-01')).toBe(0);
  });
});
