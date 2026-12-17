import { describe, expect, it } from 'vitest';
import { receiptHistoryMeta } from './receiptHistoryMeta';

describe('receipt history metadata', () => {
  it('shows Japan time, the payer and item count', () => {
    expect(receiptHistoryMeta('2026-12-14T03:18:00Z', 1, [{ id: 1, name: '花子' }], 8)).toBe('12:18 · 花子 · 8点');
  });

  it('omits missing dates and unknown members', () => {
    expect(receiptHistoryMeta(undefined, 2, [], 0)).toBe('0点');
  });
});
