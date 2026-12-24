import { Platform, StyleSheet, type ViewStyle } from 'react-native';
import { useThemeColors } from '../../../hooks/useThemeColors';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { borderRadius } from '../../../theme/radii';
import { screenLayout } from '../../../theme/screenLayout';
import { spacing } from '../../../theme/spacing';
import { typography } from '../../../theme/typography';

const createHomeScreenStyles = (colors: ReturnType<typeof useThemeColors>) => StyleSheet.create({
  container: { ...screenLayout.container, backgroundColor: colors.background },
  scrollContent: { padding: spacing.md },
  wideScrollContent: Platform.select<ViewStyle>({
    web: screenLayout.scrollContent,
    default: { ...screenLayout.scrollContent, width: '100%', maxWidth: 1160, alignSelf: 'center' },
  }),
  dashboardColumns: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.lg },
  dashboardMain: { flex: 3, minWidth: 0 },
  dashboardAside: { flex: 2, minWidth: 0 },
  header: {
    gap: spacing.xs,
    marginBottom: spacing.md,
  },
  headerDev: {
    borderLeftWidth: 4,
    borderLeftColor: '#b45309',
    paddingLeft: spacing.sm,
  },
  headerSubtitle: { ...typography.caption, color: colors.text.muted },
  headerTitle: { ...typography.h1, color: colors.text.main },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
  },
  summaryLabel: { ...typography.label, color: colors.text.muted },
  summaryAmountRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', gap: spacing.xs },
  summarySymbol: { ...typography.h2, color: colors.text.main },
  summaryAmount: { color: colors.text.main, fontSize: 30, fontWeight: '700' },
  summaryFooter: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
  summaryLinkButton: { minHeight: 44, marginLeft: 'auto', backgroundColor: colors.surface },
  retryButton: { alignSelf: 'flex-start', marginTop: spacing.sm },
  acceptanceBanner: {
    backgroundColor: colors.semantic.surplus.bg,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.semantic.surplus.border,
  },
  acceptanceBannerText: { ...typography.label, color: colors.semantic.surplus.text },
  captureButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.lg,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 56,
  },
  captureHelper: { ...typography.caption, color: colors.text.muted, textAlign: 'center', marginTop: spacing.xs, marginBottom: spacing.md },
  captureButtonBody: { flex: 1 },
  iconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureButtonText: { ...typography.button, color: colors.text.inverse },
  captureSubText: { fontSize: 12, color: colors.text.inverse, marginTop: spacing.xs },
  captureCountBadge: {
    minWidth: 28,
    minHeight: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  captureCountBadgeText: { color: colors.text.inverse, fontSize: 12, fontWeight: '700' },
  traySection: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    marginBottom: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    gap: spacing.xs,
  },
  trayError: { gap: spacing.sm, alignItems: 'flex-start' },
  sectionHeader: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: spacing.sm },
  sectionTitle: { ...typography.h2, color: colors.text.main, flexShrink: 1 },
  sectionAction: { minHeight: 44, justifyContent: 'center', marginLeft: 'auto' },
  sectionLink: { ...typography.label, color: colors.link },
  recentSection: { gap: spacing.xs },
  amountText: { ...typography.label, color: colors.link, fontWeight: '700' },
  detailText: { ...typography.caption, color: colors.text.muted },
  sourcePickerActions: { gap: 10, width: '100%' },
});

export function useHomeScreenStyles() {
  return useThemedStyles(createHomeScreenStyles).styles;
}
