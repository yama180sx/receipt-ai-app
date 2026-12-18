import { describe, expect, it } from 'vitest';
import { calculateReceiptAmounts } from './receiptAmounts';

describe('レシートの金額表示', () => {
  it('値引き・数量・外税を含めて保存時と同じ順序で丸める', () => {
    expect(calculateReceiptAmounts([{ price: 101, quantity: 1.5 }, { price: -20, quantity: 1 }], 10)).toEqual({ subtotal: 132, total: 142 });
  });
  it('入力途中の空欄や不正な数値を0円として表示しない', () => {
    expect(calculateReceiptAmounts([{ price: '', quantity: 1 }], 0)).toBeNull();
    expect(calculateReceiptAmounts([{ price: 1, quantity: 0 }], 0)).toBeNull();
    expect(calculateReceiptAmounts([{ price: 1, quantity: 1 }], '')).toBeNull();
  });
});
