import { describe, expect, it, vi } from 'vitest';
import { colors } from '../theme/colors';
import { darkColors } from '../theme/darkColors';

const preference = vi.hoisted(() => ({ scheme: 'light' as 'light' | 'dark' }));
vi.mock('../contexts/ColorSchemeContext', () => ({ useColorSchemePreference: () => preference }));

import { useThemeColors } from './useThemeColors';

describe('画面の色', () => {
  it('選択された明暗の配色を返す', () => {
    preference.scheme = 'light';
    expect(useThemeColors()).toBe(colors);
    preference.scheme = 'dark';
    expect(useThemeColors()).toBe(darkColors);
  });
});
