import { StyleSheet } from 'react-native';
import { useThemeColors } from '../../../hooks/useThemeColors';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import { borderRadius } from '../../../theme/radii';
import { screenLayout } from '../../../theme/screenLayout';
import { spacing } from '../../../theme/spacing';
import { typography } from '../../../theme/typography';

/** Issue #100-9 (#433): ホーム画面の固有スタイル（screenLayout / cardStyles 準拠） */
const createHomeScreenStyles = (colors: ReturnType<typeof useThemeColors>) => StyleSheet.create({
  container: { ...screenLayout.container, backgroundColor: colors.background },
  scrollContent: {
    ...screenLayout.scrollContent,
    paddingBottom: 40,
  },
  dashboardColumns: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.lg },
  dashboardMain: { flex: 1.35, minWidth: 0 },
  dashboardAside: { flex: 0.9, minWidth: 0, marginTop: spacing.lg },
  header: {
    marginBottom: spacing.lg,
    marginTop: spacing.md,
  },
  headerDev: {
    borderLeftWidth: 4,
    borderLeftColor: '#b45309',
    paddingLeft: spacing.sm,
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.text.muted,
    letterSpacing: 0.5,
  },
  headerTitle: {
    ...typography.h1,
    color: colors.text.main,
    marginTop: spacing.xs,
  },
  summaryCard: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  summaryLabel: {
    color: colors.text.muted,
    fontSize: 14,
    fontWeight: '600',
  },
  summaryAmountRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginTop: 5,
  },
  summarySymbol: {
    color: colors.text.main,
    fontSize: 20,
    marginRight: spacing.xs,
    fontWeight: 'bold',
  },
  summaryAmount: {
    color: colors.text.main,
    fontSize: 36,
    fontWeight: 'bold',
  },
  summaryDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.md,
  },
  summaryLinkButton: {
    alignSelf: 'flex-end',
    marginTop: spacing.xs,
    backgroundColor: 'transparent',
    borderColor: colors.border,
  },
  summaryLinkText: {
    color: colors.link,
    fontSize: 14,
    fontWeight: '600',
  },
  summaryStatus: {
    color: colors.text.muted,
    fontSize: 14,
    marginTop: spacing.md,
  },
  retryButton: {
    alignSelf: 'flex-start',
    marginTop: spacing.sm,
  },
  acceptanceBanner: {
    backgroundColor: colors.semantic.surplus.bg,
    borderRadius: borderRadius.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.semantic.surplus.border,
  },
  acceptanceBannerText: {
    color: colors.semantic.surplus.text,
    fontSize: 14,
    fontWeight: '600',
  },
  captureButton: {
    backgroundColor: colors.primary,
    borderRadius: borderRadius.lg,
    padding: spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  captureHelper: { color: colors.text.muted, textAlign: 'center', fontSize: 12, marginBottom: spacing.lg },
  captureButtonBody: {
    flex: 1,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.18)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  captureButtonText: {
    ...typography.h2,
    color: colors.text.inverse,
  },
  captureSubText: {
    fontSize: 12,
    color: colors.text.inverse,
    marginTop: spacing.xs,
  },
  captureCountBadge: {
    minWidth: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.sm,
  },
  captureCountBadgeText: {
    color: colors.text.inverse,
    fontSize: 12,
    fontWeight: '700',
  },
  traySection: {
    backgroundColor: colors.surface,
    borderRadius: borderRadius.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.border,
  },
  trayError: { gap: spacing.sm, marginBottom: spacing.sm, alignItems: 'flex-start' },
  traySectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  trayOpenLink: {
    color: colors.link,
    fontSize: 13,
    fontWeight: '700',
  },
  gridCountBadge: {
    minWidth: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  gridCountBadgeText: {
    color: colors.text.inverse,
    fontSize: 11,
    fontWeight: '700',
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  gridCard: {
    flexGrow: 1,
    minWidth: 100,
    flexBasis: '30%',
  },
  gridEmoji: {
    fontSize: 28,
  },
  section: {
    marginTop: spacing.lg,
  },
  sectionTitle: {
    ...typography.h2,
    color: colors.text.main,
    marginBottom: spacing.sm,
  },
  settingsIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: spacing.md,
  },
  latestCard: {
    marginBottom: 0,
  },
  latestCardEmpty: {
    marginBottom: 0,
    justifyContent: 'center',
  },
  amountText: {
    ...typography.h2,
    color: colors.link,
    fontWeight: 'bold',
  },
  dateText: {
    ...typography.caption,
    color: colors.text.muted,
  },
  sourcePickerActions: {
    gap: 10,
    width: '100%',
  },
  loadingIndicator: {
    marginTop: 10,
  },
  adminListItem: {
    backgroundColor: colors.semantic.icon.adminSettings,
  },
});

export function useHomeScreenStyles() {
  return useThemedStyles(createHomeScreenStyles).styles;
}
