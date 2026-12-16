import { describe, expect, it } from 'vitest';
import { groupReceiptHistory } from './groupReceiptHistory';
import type { ReceiptDetail } from '../../../types/receipt';

describe('groupReceiptHistory', () => {
  it('groups by purchase day in Japan while keeping API order', () => {
    const receipts = [
      { id: 1, date: '2026-11-24T15:30:00Z' },
      { id: 2, date: '2026-11-24T15:00:00Z' },
      { id: 3, date: '2026-11-24T14:59:00Z' },
    ] as ReceiptDetail[];
    expect(groupReceiptHistory(receipts).map((section) => [section.title, section.data.map((item) => item.id)])).toEqual([
      ['2026/11/25', [1, 2]], ['2026/11/24', [3]],
    ]);
  });

  it('keeps receipts with an invalid date visible', () => {
    const receipts = [{ id: 1, date: 'invalid' }] as ReceiptDetail[];
    expect(groupReceiptHistory(receipts)).toEqual([{ title: '日付不明', data: receipts }]);
    expect(groupReceiptHistory([])).toEqual([]);
  });
});
