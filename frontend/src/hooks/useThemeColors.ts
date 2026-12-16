import { useColorSchemePreference } from '../contexts/ColorSchemeContext';
import { colors } from '../theme/colors';
import { darkColors } from '../theme/darkColors';

export function useThemeColors() {
  const { scheme } = useColorSchemePreference();
  return scheme === 'dark' ? darkColors : colors;
}
