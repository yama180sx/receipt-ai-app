import { useMemo } from 'react';
import { useThemeColors } from './useThemeColors';

/** テーマ変更時だけスタイルを再生成し、色も同じテーマから取得する。 */
export function useThemedStyles<T>(createStyles: (colors: ReturnType<typeof useThemeColors>) => T) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors, createStyles]);
  return { colors, styles };
}
