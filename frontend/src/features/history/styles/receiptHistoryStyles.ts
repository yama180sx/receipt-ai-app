import { Platform, StyleSheet } from 'react-native';
import { useThemeColors } from '../../../hooks/useThemeColors';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { spacing } from '../../../theme/spacing';

const createReceiptHistoryStyles = (colors: ReturnType<typeof useThemeColors>) => StyleSheet.create({
  mainWrapper: { flex: 1, width: '100%', alignSelf: 'stretch', paddingTop: Platform.OS === 'ios' ? 44 : 0 },
  filterContainer: { padding: spacing.md, gap: 8, backgroundColor: colors.surface },
  filterContainerMobile: { flexDirection: 'column' },
  filterContainerWide: { flexDirection: 'row', justifyContent: 'flex-start' },
  filterSelectWrap: { width: '100%', justifyContent: 'center' },
  filterSelectWrapWide: { flex: 1, width: undefined, minWidth: 160, maxWidth: 220 },
  mainContentMobile: { flex: 1 },
  mainContentWide: { flex: 1, flexDirection: 'row', borderTopWidth: 1, borderTopColor: colors.border },
  masterPane: { width: 350, height: '100%', backgroundColor: colors.surface, borderRightWidth: 1, borderRightColor: colors.border },
  fullPane: { flex: 1 },
  detailPane: { flex: 1, height: '100%', backgroundColor: colors.background },
  list: { padding: spacing.md },
  summary: { padding: spacing.md, marginBottom: spacing.md, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, gap: spacing.xs },
  summaryLabel: { fontSize: 12, color: colors.text.muted },
  summaryAmount: { fontSize: 22, fontWeight: 'bold', color: colors.text.main },
  listCardExtra: { marginBottom: 8, padding: spacing.md, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border },
  activeCard: { borderColor: colors.primary, backgroundColor: colors.semantic.active.bg, elevation: 0 },
  dayHeading: { fontSize: 13, fontWeight: '700', color: colors.text.muted, marginTop: spacing.sm, marginBottom: spacing.sm },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  storeInfo: { flex: 1, minWidth: 0 },
  store: { fontSize: 15, fontWeight: '700', color: colors.text.main },
  amount: { fontSize: 16, fontWeight: 'bold', color: colors.text.main },
  itemCountText: { fontSize: 12, color: colors.text.muted, marginTop: spacing.xs },
  loadMoreContainer: { alignItems: 'center', paddingVertical: spacing.md },
  loadMoreButton: {
    minWidth: 160,
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 8,
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.md,
  },
  loadMoreButtonDisabled: { opacity: 0.6 },
  loadMoreText: { color: colors.link, fontWeight: '700' },
  errorBox: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 12, padding: spacing.md, gap: spacing.sm, alignItems: 'flex-start' },
  errorText: { color: colors.semantic.deficit.text, marginBottom: spacing.sm },
  empty: { textAlign: 'center', marginTop: 50, color: colors.text.muted },
  centerLoading: { flex: 1, justifyContent: 'center', alignItems: 'center', marginTop: 50 },
  emptyDetailWrapper: { flex: 1, justifyContent: 'center', alignItems: 'center' },
});

export function useReceiptHistoryStyles() {
  return useThemedStyles(createReceiptHistoryStyles).styles;
}
