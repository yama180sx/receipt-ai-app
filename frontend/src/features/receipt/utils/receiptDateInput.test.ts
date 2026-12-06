import { describe, expect, it } from 'vitest';
import { formatReceiptDateDisplay, formatReceiptDateInput, formatReceiptDateTimeDisplay } from './receiptDateInput';

describe('formatReceiptDateInput', () => {
  it('formats UTC API timestamps as Japan local time, regardless of the device timezone', () => {
    expect(formatReceiptDateInput('2026-12-03T01:00:00.000Z')).toBe('2026-12-03 10:00');
  });

  it('keeps an already edited Japan-local input unchanged', () => {
    expect(formatReceiptDateInput('2026-12-03 10:00')).toBe('2026-12-03 10:00');
  });

  it('returns an empty value for missing or invalid timestamps', () => {
    expect(formatReceiptDateInput(null)).toBe('');
    expect(formatReceiptDateInput('not a date')).toBe('');
  });
});

describe('receipt date display formatting', () => {
  it('uses Japan local date and time for UTC API timestamps', () => {
    const value = '2026-12-03T01:00:00.000Z';
    expect(formatReceiptDateTimeDisplay(value)).toBe('2026/12/03 10:00');
    expect(formatReceiptDateDisplay(value)).toBe('2026/12/03');
  });
});
