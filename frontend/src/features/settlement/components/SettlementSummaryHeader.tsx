import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AppBackButton, AppButton, AppSelect } from '../../../components/ui';
import { BUTTON_LABELS } from '../../../constants/buttonLabels';
import { theme } from '../../../theme';
import { useMonthSelectOptions } from '../../../utils/monthSelectOptions';
import { useThemeColors } from '../../../hooks/useThemeColors';

interface SettlementSummaryHeaderProps {
  isWide: boolean;
  selectedMonth: string;
  months: string[];
  onBack: () => void;
  onMonthChange: (month: string) => void;
  onOpenTransferModal: () => void;
  transferDisabled: boolean;
  monthDisabled: boolean;
}

export const SettlementSummaryHeader: React.FC<SettlementSummaryHeaderProps> = ({
  isWide,
  selectedMonth,
  months,
  onBack,
  onMonthChange,
  onOpenTransferModal,
  transferDisabled,
  monthDisabled,
}) => {
  const monthSelectOptions = useMonthSelectOptions(months, isWide);
  const c = useThemeColors();

  if (isWide) {
    return (
      <View style={[styles.header, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
        <AppBackButton onPress={onBack} />
        <Text style={[styles.headerTitle, { color: c.text.main }]}>立て替えの精算</Text>
        <View style={styles.headerRight}>
          <View style={styles.monthPickerContainerWide}>
            <AppSelect<string>
              accessibilityLabel="精算する月"
              selectedValue={selectedMonth}
              onValueChange={onMonthChange}
              options={monthSelectOptions}
              includePlaceholder={false}
              disabled={monthDisabled}
            />
          </View>
          <AppButton
            title={`＋ ${BUTTON_LABELS.recordTransfer}`} variant="outline"
            onPress={onOpenTransferModal}
            disabled={transferDisabled}
            size="sm"
            style={styles.addTransferButton}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.header, styles.headerMobile, { backgroundColor: c.surface, borderBottomColor: c.border }]}>
      <View style={styles.headerTopRow}>
        <AppBackButton onPress={onBack} />
        <Text style={[styles.headerTitleMobile, { color: c.text.main }]}>立て替えの精算</Text>
      </View>
      <View style={styles.monthPickerContainerMobile}>
        <AppSelect<string>
          accessibilityLabel="精算する月"
          selectedValue={selectedMonth}
          onValueChange={onMonthChange}
          options={monthSelectOptions}
          includePlaceholder={false}
          disabled={monthDisabled}
        />
      </View>
      <AppButton
        title={`＋ ${BUTTON_LABELS.recordTransfer}`} variant="outline"
        onPress={onOpenTransferModal}
        disabled={transferDisabled}
        size="sm"
        style={styles.addTransferButton}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    gap: 12,
  },
  headerMobile: { flexDirection: 'column', alignItems: 'stretch', gap: 10 },
  headerTopRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerTitle: { fontSize: 20, fontWeight: 'bold', color: theme.colors.text.main, flex: 1 },
  headerTitleMobile: { fontSize: 18, fontWeight: 'bold', color: theme.colors.text.main, flex: 1 },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 0 },
  addTransferButton: { paddingHorizontal: 16 },
  monthPickerContainerMobile: { width: '100%' },
  monthPickerContainerWide: { width: 140, justifyContent: 'center' },
});
