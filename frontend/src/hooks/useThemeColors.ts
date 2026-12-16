import { useColorSchemePreference } from '../contexts/ColorSchemeContext';
import { colors } from '../theme/colors';
import { darkColors } from '../theme/darkColors';

// 開発時の確認用。本番では全画面の移行・確認が終わるまで無効。
export const DARK_THEME_PREVIEW = __DEV__ && process.env.EXPO_PUBLIC_DARK_THEME_PREVIEW === '1';

export function useThemeColors() {
  const { scheme } = useColorSchemePreference();
  return DARK_THEME_PREVIEW && scheme === 'dark' ? darkColors : colors;
}
