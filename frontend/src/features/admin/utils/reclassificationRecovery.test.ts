import { describe, expect, it } from 'vitest';
import { canDiscardRejectedReclassification } from './reclassificationRecovery';

describe('reclassification request recovery', () => {
  it('discards only a new request rejected as invalid before execution', () => {
    expect(canDiscardRejectedReclassification(false, 400)).toBe(true);
    expect(canDiscardRejectedReclassification(false, 409)).toBe(true);
    for (const status of [400, 401, 403, 409, 500, undefined]) {
      expect(canDiscardRejectedReclassification(true, status)).toBe(false);
    }
    for (const status of [401, 403, 500, undefined]) {
      expect(canDiscardRejectedReclassification(false, status)).toBe(false);
    }
  });
});
