import React, { useEffect } from 'react';
import {
  StyleSheet,
  View,
  ScrollView,
  ActivityIndicator,
  Text,
} from 'react-native';
import { AppButton } from '../components/ui';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { screenLayout } from '../theme/screenLayout';
import { useIsWideLayout } from '../hooks/useIsWideLayout';
import {
  useSettlementSummary,
  SettlementSummaryHeader,
  SettlementMemberCards,
  SettlementDetailTable,
  SettlementTransferHistory,
  SettlementTransferModal,
} from '../features/settlement';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { useThemedLayout } from '../hooks/useThemedLayout';
import { useThemeColors } from '../hooks/useThemeColors';

interface SettlementSummaryScreenProps {
  onBack: () => void;
}

export const SettlementSummaryScreen: React.FC<SettlementSummaryScreenProps> = ({
  onBack,
}) => {
  const isWide = useIsWideLayout();
  const settlement = useSettlementSummary();
  const { guard, guardNavigation, onEditStateChange } = useUnsavedChangesGuard('精算した送金を記録');
  const { screen } = useThemedLayout();
  const c = useThemeColors();

  useEffect(() => {
    onEditStateChange(settlement.hasTransferChanges, settlement.isSubmitting);
  }, [settlement.hasTransferChanges, settlement.isSubmitting, onEditStateChange]);

  const handleTransferAmountChange = (value: string) => {
    settlement.setTransferAmount(value);
    if (settlement.transferFieldErrors.amount) {
      settlement.setTransferFieldErrors((prev) => ({ ...prev, amount: undefined }));
    }
  };

  return (
    <View style={screen.container}>
      <SettlementSummaryHeader
        isWide={isWide}
        selectedMonth={settlement.selectedMonth}
        months={settlement.months}
        onBack={() => guardNavigation(onBack)}
        onMonthChange={settlement.setSelectedMonth}
        onOpenTransferModal={settlement.openTransferModal}
        transferDisabled={settlement.loading || settlement.loadError || settlement.cancellingTransferId !== null}
        monthDisabled={settlement.isSubmitting || settlement.cancellingTransferId !== null}
      />

      {settlement.loading ? (
        <View style={styles.centerLoading}>
          <ActivityIndicator size="large" color={c.link} />
        </View>
      ) : settlement.loadError ? (
        <View style={styles.centerLoading}>
          <Text style={[styles.loadErrorText, { color: c.text.main }]}>精算情報を取得できませんでした。</Text>
          <AppButton title="再読み込み" variant="outline" onPress={() => void settlement.retryLoad()} />
        </View>
      ) : (
        <ScrollView
          style={styles.scrollContainer}
          contentContainerStyle={[screenLayout.scrollContent, styles.scrollContentSettlement]}
        >
          <Text style={[styles.description, { color: c.text.muted }]}>レシートの支払額と品目ごとの負担分から計算しています。送金記録を追加すると、残額に反映されます。</Text>
          <SettlementMemberCards
            summaryData={settlement.summaryData}
            isWide={isWide}
          />
          <SettlementDetailTable summaryData={settlement.summaryData} />
          <SettlementTransferHistory
            selectedMonth={settlement.selectedMonth}
            transfers={settlement.sortedTransfers}
            memberNameById={settlement.memberNameById}
            cancellingTransferId={settlement.cancellingTransferId}
            onCancelTransfer={settlement.handleCancelTransfer}
          />
        </ScrollView>
      )}

      <SettlementTransferModal
        visible={settlement.isTransferModalVisible}
        memberSelectOptions={settlement.memberSelectOptions}
        transferFrom={settlement.transferFrom}
        transferTo={settlement.transferTo}
        transferAmount={settlement.transferAmount}
        transferFieldErrors={settlement.transferFieldErrors}
        isSubmitting={settlement.isSubmitting}
        transferResultUnknown={settlement.transferResultUnknown}
        onClose={() => guard(settlement.closeTransferModal)}
        onSubmit={() => void settlement.handleTransferSubmit()}
        onTransferFromChange={settlement.setTransferFrom}
        onTransferToChange={settlement.setTransferTo}
        onTransferAmountChange={handleTransferAmountChange}
        onClearFieldError={(field) =>
          settlement.setTransferFieldErrors((prev) => ({ ...prev, [field]: undefined }))
        }
      />
    </View>
  );
};

const styles = StyleSheet.create({
  centerLoading: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContainer: { flex: 1 },
  scrollContentSettlement: { paddingBottom: 40 },
  loadErrorText: { color: colors.text.main, marginBottom: spacing.md },
  description: { marginBottom: spacing.lg, lineHeight: 20 },
});
