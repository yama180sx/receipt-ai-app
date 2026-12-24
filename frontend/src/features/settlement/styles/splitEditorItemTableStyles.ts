import { StyleSheet } from 'react-native';
import { useThemeColors } from '../../../hooks/useThemeColors';
import { useThemedStyles } from '../../../hooks/useThemedStyles';



const createSplitEditorItemTableStyles = (colors: ReturnType<typeof useThemeColors>) => {
  const sem = colors.semantic;
  return StyleSheet.create({
  tableScroll: { flex: 1 },
  tableRowWide: { minWidth: 800 },
  totalRow: {
    backgroundColor: sem.warning.bg,
    borderTopWidth: 2,
    borderTopColor: sem.warning.border,
  },
  totalText: { fontWeight: 'bold', color: sem.warning.text },
  totalInputGroup: { borderColor: sem.warning.border, backgroundColor: sem.warning.inputBg },
  totalInputBox: { fontWeight: 'bold', color: sem.warning.text },
  totalUnitText: { color: sem.warning.text, fontWeight: 'bold' },
  cellName: { width: 160 },
  cellAmount: { width: 90, textAlign: 'right' },
  cellInputCol: { width: 180, alignItems: 'center' },
  dualInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    width: '100%',
  },
  inputGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 6,
    minHeight: 44,
    paddingRight: 4,
  },
  inputBox: {
    minHeight: 42,
    paddingVertical: 8,
    paddingLeft: 4,
    textAlignVertical: 'center',
    textAlign: 'right',
    fontSize: 14,
    color: colors.text.main,
    paddingRight: 4,
  },
  percentBox: { width: 35 },
  amountBox: { width: 60 },
  disabledInputBox: { backgroundColor: sem.neutral.bg, color: colors.text.muted },
  unitText: { fontSize: 11, color: colors.text.muted },
  cellAction: { width: 70, alignItems: 'center' },
  mobileContent: { padding: 12, gap: 12 },
  mobileCard: { padding: 14, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 12, gap: 8 },
  mobileHeading: { color: colors.text.main, fontSize: 16, fontWeight: '700' },
  mobileDescription: { color: colors.text.muted, fontSize: 13, lineHeight: 19 },
  mobileRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  mobileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  mobileGridCell: { flexBasis: '48%', flexGrow: 1, minWidth: 150, gap: 4, alignItems: 'flex-start' },
  mobileName: { color: colors.text.main, flex: 1, fontSize: 14 },
  mobileValue: { color: colors.text.main, fontSize: 14 },
  mobileInput: { width: 150, flexShrink: 0 },
  mobileSummary: { backgroundColor: sem.warning.bg, borderColor: sem.warning.border },
});
};

export function useSplitEditorItemTableStyles() {
  return useThemedStyles(createSplitEditorItemTableStyles).styles;
}
