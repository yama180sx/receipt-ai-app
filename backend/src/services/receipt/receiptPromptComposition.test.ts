import { describe, expect, it } from 'vitest';
import { composeReceiptPrompt } from './receiptPromptComposition';

describe('receipt prompt composition', () => {
  it('uses household instructions and hints without appending hidden instructions', () => {
    expect(composeReceiptPrompt({ systemPrompt: '初回の指示', domainHints: { shop: '世帯の設定' } })).toBe('初回の指示\n\n### 業態別特別指示:\n- shop: 世帯の設定');
  });

  it('includes the configured repair instruction and previous data only on repair', () => {
    expect(composeReceiptPrompt({ systemPrompt: '初回', domainHints: null, repairPrompt: '再確認', previousResponse: '{"items":[]}' })).toBe('初回\n\n再確認\n\n{"items":[]}');
    expect(() => composeReceiptPrompt({ systemPrompt: '初回', domainHints: null, repairPrompt: '再確認' })).toThrow();
    expect(() => composeReceiptPrompt({ systemPrompt: '初回', domainHints: null, repairPrompt: ' ', previousResponse: '{}' })).toThrow();
  });
});
