import { StyleSheet } from 'react-native';
import { borderRadius } from '../../../theme/radii';
import { spacing } from '../../../theme/spacing';
import { useThemeColors } from '../../../hooks/useThemeColors';
import { useThemedStyles } from '../../../hooks/useThemedStyles';

const createAuthScreenStyles = (colors: ReturnType<typeof useThemeColors>) => StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.background },
  scrollContent: { flexGrow: 1, padding: spacing.lg, paddingBottom: spacing.xl },
  scrollContentCentered: { justifyContent: 'center' },
  scrollContentTotp: { justifyContent: 'flex-start', paddingTop: spacing.lg, paddingBottom: 160 },
  content: { width: '100%', maxWidth: 480, alignSelf: 'center' },
  wideContent: { maxWidth: 1040 },
  columns: { flexDirection: 'row', alignItems: 'center', gap: 48 },
  introduction: { flex: 1 },
  introTitle: { fontSize: 32, fontWeight: '700', color: colors.text.main, marginBottom: spacing.md },
  introText: { color: colors.text.muted, fontSize: 16, lineHeight: 24, marginBottom: spacing.lg },
  introStep: { color: colors.text.muted, fontSize: 15, marginBottom: spacing.sm },
  introStepActive: { color: colors.link, fontWeight: '700' },
  formColumn: { flex: 1, maxWidth: 480 },
  title: { fontSize: 28, fontWeight: 'bold', color: colors.text.main, marginBottom: spacing.xs },
  tagline: { fontSize: 14, color: colors.text.muted, marginBottom: spacing.lg },
  step: { fontSize: 12, fontWeight: '700', color: colors.link, marginBottom: spacing.sm },
  panel: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: borderRadius.lg, padding: spacing.lg },
  familyLabel: { fontSize: 20, fontWeight: '600', color: colors.text.main, marginBottom: spacing.sm },
  subtitle: { fontSize: 16, color: colors.text.muted, marginBottom: spacing.lg },
  helper: { fontSize: 13, color: colors.text.muted, lineHeight: 20, marginBottom: spacing.md },
  secretBox: { width: '100%', backgroundColor: colors.semantic.neutral.bg, borderRadius: borderRadius.md, padding: spacing.md, marginBottom: spacing.md },
  secretLabel: { color: colors.text.muted, fontSize: 13, marginBottom: spacing.sm },
  secretText: { color: colors.text.main, fontSize: 14, fontFamily: 'monospace' },
  codeGroup: { flexDirection: 'row', gap: spacing.xs, position: 'relative' },
  codeCell: { flex: 1, minHeight: 50, borderWidth: 1, borderColor: colors.border, borderRadius: borderRadius.md, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background },
  codeCellActive: { borderColor: colors.link, borderWidth: 2 },
  codeDigit: { color: colors.text.main, fontSize: 20, fontWeight: '700' },
  codeInput: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, color: 'transparent', fontSize: 16 },
  inputWrapper: { width: '100%', marginBottom: spacing.lg },
  input: { backgroundColor: colors.surface, borderRadius: borderRadius.md, padding: spacing.md, color: colors.text.main, fontSize: 18, borderWidth: 1, borderColor: colors.border, minHeight: 48 },
  primaryButton: { backgroundColor: colors.primary, width: '100%', padding: spacing.md + 2, borderRadius: borderRadius.md, marginBottom: spacing.md - 4, alignItems: 'center', minHeight: 48, justifyContent: 'center' },
  primaryButtonText: { color: colors.text.inverse, fontWeight: 'bold', fontSize: 16 },
  secondaryButton: { width: '100%', padding: 14, alignItems: 'center', marginBottom: spacing.sm, minHeight: 48 },
  secondaryButtonText: { color: colors.link, fontSize: 15 },
  linkButton: { width: '100%', padding: spacing.md - 4, alignItems: 'center', minHeight: 48, justifyContent: 'center' },
  linkButtonText: { color: colors.link, fontSize: 14, textDecorationLine: 'underline' },
  buttonDisabled: { opacity: 0.7 },
  memberList: { maxHeight: 280, width: '100%', marginBottom: spacing.md },
  memberListContent: { gap: spacing.md - 4 },
  memberButton: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, padding: spacing.md + 2, borderRadius: borderRadius.md, alignItems: 'center', minHeight: 48 },
  memberButtonText: { color: colors.text.main, fontWeight: 'bold', fontSize: 16 },
});

export function useAuthScreenStyles() {
  return useThemedStyles(createAuthScreenStyles).styles;
}
