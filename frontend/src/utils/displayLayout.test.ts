import { describe, expect, it } from 'vitest';
import { BREAKPOINTS } from '../theme/breakpoints';
import { resolveIsWideLayout } from './displayLayout';

describe('resolveIsWideLayout', () => {
  it('スマホ設定では画面が広くても1列にする', () => {
    expect(resolveIsWideLayout(1024, 'mobile')).toBe(false);
  });

  it.each(['auto', 'web'] as const)('%s設定では2列に必要な幅を確認する', (mode) => {
    expect(resolveIsWideLayout(BREAKPOINTS.TABLET - 1, mode)).toBe(false);
    expect(resolveIsWideLayout(BREAKPOINTS.TABLET, mode)).toBe(true);
  });

  it('画面ごとの幅条件を適用する', () => {
    expect(resolveIsWideLayout(819, 'web', 820)).toBe(false);
    expect(resolveIsWideLayout(820, 'web', 820)).toBe(true);
  });
});
