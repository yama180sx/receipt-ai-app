import { describe, expect, it } from 'vitest';
import { inspectReceiptTaxEvidence } from './receiptTaxEvidence';

describe('diagnostic tax evidence', () => {
  it('accepts a structured report without changing the tax amount', () => {
    expect(inspectReceiptTaxEvidence({ priceBasis: 'inclusive', basisEvidence: 'printed_inclusive', printedTaxAmount: 93 })).toEqual({
      status: 'reported', priceBasis: 'inclusive', basisEvidence: 'printed_inclusive', printedTaxAmount: 93,
    });
  });

  it('does not accept malformed or extra AI fields', () => {
    expect(inspectReceiptTaxEvidence({ priceBasis: 'inclusive', basisEvidence: 'unclear', printedTaxAmount: '93' })).toEqual({ status: 'invalid' });
    expect(inspectReceiptTaxEvidence({ priceBasis: 'inclusive', basisEvidence: 'unclear', printedTaxAmount: 93, privateText: 'unexpected' })).toEqual({ status: 'invalid' });
    expect(inspectReceiptTaxEvidence(undefined)).toEqual({ status: 'absent' });
  });
});
