import { describe, expect, it, vi } from 'vitest';

vi.mock('../utils/normalizer', () => ({ getCleanText: (value: string) => value.toLowerCase(), normalizeStoreName: async (value: string) => value, normalizeStoreNames: async (values: string[]) => values.map((value) => value === 'ダイソー' ? 'DAISO' : value) }));
vi.mock('../repositories/receiptRepository', () => ({ findReceiptForDuplicate: vi.fn(), findDuplicateReceiptCandidates: vi.fn().mockResolvedValue([]) }));

import { checkDuplicateReceipt, comparableStoreName, findDuplicateCandidates, parseReceiptDate, unreviewedDuplicateId } from './duplicateReceiptService';
import { findDuplicateReceiptCandidates } from '../repositories/receiptRepository';

describe('receipt date parsing', () => {
  it('rejects missing, invalid and impossible dates instead of using today', () => {
    for (const value of [undefined, '', 'not a date', '2026-02-30', '2026-01-01 25:00']) {
      expect(parseReceiptDate(value)).toBeNull();
    }
  });

  it('interprets local receipt dates as Japan time, independently of the Node timezone', () => {
    expect(parseReceiptDate('2026-11-23 17:27')?.toISOString()).toBe('2026-11-23T08:27:00.000Z');
    expect(parseReceiptDate('2026-11-23')?.toISOString()).toBe('2026-11-22T15:00:00.000Z');
  });

  it('accepts an API ISO timestamp without shifting its instant', () => {
    expect(parseReceiptDate('2026-11-23T08:27:00.000Z')?.toISOString()).toBe('2026-11-23T08:27:00.000Z');
  });

  it('rejects impossible dates and out-of-range clock values in zoned input', () => {
    for (const value of ['2026-02-30T08:27:00.000Z', '2026-11-23T25:00:00.000Z', '2026-11-23T08:60:00.000Z']) {
      expect(parseReceiptDate(value)).toBeNull();
    }
  });
});

it('requires a new confirmation when a candidate appears after review', () => {
  expect(unreviewedDuplicateId([{ id: 1 }, { id: 2 }], [1])).toBe(2);
  expect(unreviewedDuplicateId([{ id: 1 }], [1, 2])).toBeNull();
});

it('equates DAISO and ダイソー while preserving the branch name', () => {
  expect(comparableStoreName('DAISO イオン店')).toBe(comparableStoreName('ダイソー イオン店'));
  expect(comparableStoreName('DAISO 別店')).not.toBe(comparableStoreName('ダイソー イオン店'));
});

it('searches within the same household and amount, including midnight as a precise time', async () => {
  vi.mocked(findDuplicateReceiptCandidates).mockClear();
  await findDuplicateCandidates(3, { storeName: '店', purchaseDate: '2026-11-23 00:00', totalAmount: 1430 });
  const query = vi.mocked(findDuplicateReceiptCandidates).mock.calls[0][0];
  expect(query).toMatchObject({ familyGroupId: 3, totalAmount: 1430 });
  const range = query.date as { gte: Date; lte: Date };
  expect(range.lte.getTime() - range.gte.getTime()).toBe(120000);
  expect(range.gte.toISOString()).toBe('2026-11-22T14:59:00.000Z');
  expect(range.lte.toISOString()).toBe('2026-11-22T15:01:00.000Z');
});

it('queries the full Japan-local day when only a purchase date is known', async () => {
  vi.mocked(findDuplicateReceiptCandidates).mockClear();
  await findDuplicateCandidates(3, { storeName: '店', purchaseDate: '2026-11-23', totalAmount: 1430 });
  const query = vi.mocked(findDuplicateReceiptCandidates).mock.calls[0][0];
  const range = query.date as { gte: Date; lte: Date };
  expect(range.gte.toISOString()).toBe('2026-11-22T15:00:00.000Z');
  expect(range.lte.toISOString()).toBe('2026-11-23T14:59:59.999Z');
});

it('returns only matching store names after aliases are resolved', async () => {
  vi.mocked(findDuplicateReceiptCandidates).mockResolvedValueOnce([
    { id: 1, storeName: 'DAISO', storePhoneNumber: null, date: new Date(), totalAmount: 1430, imagePath: null },
    { id: 2, storeName: '別店舗', storePhoneNumber: null, date: new Date(), totalAmount: 1430, imagePath: null },
  ]);
  const result = await findDuplicateCandidates(3, { storeName: 'ダイソー', purchaseDate: '2026-11-23 17:27', totalAmount: 1430 });
  expect(result.map((item) => item.id)).toEqual([1]);
});

it('marks a tray item as a possible duplicate even if a different store is returned first', async () => {
  vi.mocked(findDuplicateReceiptCandidates).mockResolvedValueOnce([
    { id: 2, storeName: '別店舗', storePhoneNumber: null, date: new Date(), totalAmount: 1430, imagePath: null },
    { id: 1, storeName: 'DAISO イオン店', storePhoneNumber: null, date: new Date(), totalAmount: 1430, imagePath: null },
  ]);
  expect(await checkDuplicateReceipt(3, { storeName: 'ダイソー イオン店', purchaseDate: '2026-11-23 17:27', totalAmount: 1430 })).toEqual({ duplicateSuspected: true, existingReceiptId: 1 });
});

it('does not search if essential data is missing', async () => {
  vi.mocked(findDuplicateReceiptCandidates).mockClear();
  expect(await findDuplicateCandidates(3, { storeName: '', purchaseDate: '2026-11-23', totalAmount: 1430 })).toEqual([]);
  expect(await findDuplicateCandidates(3, { storeName: '店', purchaseDate: '', totalAmount: 1430 })).toEqual([]);
  expect(await findDuplicateCandidates(3, { storeName: '店', purchaseDate: '2026-11-23' })).toEqual([]);
  expect(findDuplicateReceiptCandidates).not.toHaveBeenCalled();
});
