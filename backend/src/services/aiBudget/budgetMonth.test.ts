import { describe, expect, it } from 'vitest';
import { currentPacificMonth } from './budgetMonth';

describe('AI budget month', () => {
  it('uses the Pacific month boundary', () => {
    expect(currentPacificMonth(new Date('2026-01-01T07:59:59Z'))).toBe('2025-12');
    expect(currentPacificMonth(new Date('2026-01-01T08:00:00Z'))).toBe('2026-01');
  });
});
