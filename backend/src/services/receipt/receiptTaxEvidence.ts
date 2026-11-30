import { z } from 'zod';

// 診断専用。AIの申告であり、正しさの証明や自動補正の根拠にはしない。
const schema = z.object({
  priceBasis: z.enum(['inclusive', 'exclusive', 'mixed', 'unknown']),
  basisEvidence: z.enum(['printed_inclusive', 'printed_exclusive', 'printed_mixed', 'unclear']),
  printedTaxAmount: z.number().finite().nonnegative().nullable(),
}).strict();

export function inspectReceiptTaxEvidence(value: unknown) {
  if (value === undefined) return { status: 'absent' as const };
  const result = schema.safeParse(value);
  if (!result.success) return { status: 'invalid' as const };
  return { status: 'reported' as const, ...result.data };
}
