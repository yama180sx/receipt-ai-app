import { describe, expect, it } from 'vitest';
import { compareMonthlyTotals, previousYearMonth } from './monthComparison';

describe('month comparison', () => {
  it('finds the previous month across a year boundary', () => {
    expect(previousYearMonth('2026-01')).toBe('2025-12');
    expect(previousYearMonth('2026-03')).toBe('2026-02');
  });

  it('calculates positive, negative and equal changes', () => {
    expect(compareMonthlyTotals(1500, 1000)).toEqual({ difference: 500, percentage: 50 });
    expect(compareMonthlyTotals(500, 1000)).toEqual({ difference: -500, percentage: -50 });
    expect(compareMonthlyTotals(1000, 1000)).toEqual({ difference: 0, percentage: 0 });
  });

  it('does not invent a percentage when the previous total is zero', () => {
    expect(compareMonthlyTotals(100, 0)).toEqual({ difference: 100, percentage: null });
    expect(compareMonthlyTotals(0, 0)).toEqual({ difference: 0, percentage: null });
    expect(compareMonthlyTotals(100, -10)).toEqual({ difference: 110, percentage: null });
  });
});
