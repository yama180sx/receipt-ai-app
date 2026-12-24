import { useMemo } from 'react';
import { cardStyles } from '../theme/cardStyles';
import { screenLayout } from '../theme/screenLayout';
import { tableStyles } from '../theme/tableStyles';
import { useThemeColors } from './useThemeColors';

/** 共通レイアウトの色を現在のテーマに合わせる。 */
export function useThemedLayout() {
  const c = useThemeColors();
  return useMemo(() => ({
    screen: {
      ...screenLayout,
      container: [screenLayout.container, { backgroundColor: c.background }],
      header: [screenLayout.header, { backgroundColor: c.surface, borderBottomColor: c.border }],
      headerTitle: [screenLayout.headerTitle, { color: c.text.main }],
    },
    cards: {
      ...cardStyles,
      summaryCard: [cardStyles.summaryCard, { backgroundColor: c.surface, borderColor: c.border }],
      chartCard: [cardStyles.chartCard, { backgroundColor: c.surface, borderColor: c.border }],
      listCard: [cardStyles.listCard, { backgroundColor: c.surface, borderColor: c.border }],
    },
    table: {
      ...tableStyles,
      wrapper: [tableStyles.wrapper, { borderColor: c.semantic.table.rowBorder }],
      row: [tableStyles.row, { borderBottomColor: c.semantic.table.rowBorder }],
      headerRow: [tableStyles.headerRow, { backgroundColor: c.semantic.table.headerBg, borderBottomColor: c.border }],
      headerText: [tableStyles.headerText, { color: c.text.muted }],
      bodyText: [tableStyles.bodyText, { color: c.text.main }],
    },
  }), [c]);
}
