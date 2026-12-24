import { useThemeColors } from '../../../hooks/useThemeColors';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { AppFormField, AppTextInput } from '../../../components/ui';
import { modalStyles } from '../../../theme/modalStyles';
import { spacing } from '../../../theme/spacing';
import { useThemedLayout } from '../../../hooks/useThemedLayout';
import type { ReceiptScanFlow } from '../hooks/useReceiptScan';


type Props = {
  scan: ReceiptScanFlow;
};

export function ReceiptScanForm({ scan }: Props) {
  const { colors, styles } = useThemedStyles(createStyles);
  const { cards } = useThemedLayout();
  const total = scan.totalOverride.trim() === '' ? null : Number(scan.totalOverride);
  const canCompare = total !== null && Number.isSafeInteger(total) && total >= 0 && String(scan.receiptData.taxAmount).trim() !== '' && Number.isFinite(Number(scan.receiptData.taxAmount)) && Number(scan.receiptData.taxAmount) >= 0 && scan.receiptData.items.length > 0 && scan.receiptData.items.every((item) => String(item.price).trim() !== '' && String(item.quantity).trim() !== '' && Number.isFinite(Number(item.price)) && Number.isFinite(Number(item.quantity)) && Number(item.quantity) > 0);
  return (
    <View style={[cards.chartCard, styles.card]}>
      <Text style={styles.sectionLabel}>基本情報</Text>
      {scan.lookupPending ? <Text style={{ color: colors.text.main }}>店舗名・日時・合計から登録済みのレシートを確認しています。</Text> : null}
      {scan.lookupFailed && <Text style={{ color: colors.text.main }}>登録済みのレシートを確認できませんでした。「再確認」を押してください。</Text>}
      <AppFormField label="店舗名">
        <AppTextInput
          value={scan.receiptData.storeName ?? ''}
          onChangeText={(val) => scan.setReceiptData({ ...scan.receiptData, storeName: val })}
          placeholder="店舗名"
        />
      </AppFormField>
      <AppFormField label="電話番号">
        <AppTextInput
          value={scan.receiptData.storePhoneNumber ?? ''}
          onChangeText={(val) => scan.setReceiptData({ ...scan.receiptData, storePhoneNumber: val })}
          placeholder="レシートに記載がある場合"
          keyboardType="phone-pad"
        />
        <Text style={styles.helper}>レシートに記載がない場合は空欄にしてください。</Text>
      </AppFormField>
      <AppFormField label="購入日時">
        {!scan.receiptData.purchaseDate?.trim() && <Text style={styles.warning}>日付を読み取れませんでした。レシートを確認して入力してください。</Text>}
        <AppTextInput
          value={scan.receiptData.purchaseDate ?? ''}
          onChangeText={(val) => scan.setReceiptData({ ...scan.receiptData, purchaseDate: val })}
          placeholder="YYYY-MM-DD HH:mm"
        />
      </AppFormField>

      <AppFormField label="消費税 (外税・加算額)">
        <View style={[modalStyles.inputWithUnit, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <AppTextInput
            variant="inline"
            value={String(scan.receiptData.taxAmount)}
            keyboardType="decimal-pad"
            onChangeText={(val) => scan.setReceiptData({ ...scan.receiptData, taxAmount: val })}
          />
          <Text style={[modalStyles.unitSuffix, { color: colors.text.muted }]}>円</Text>
        </View>
      </AppFormField>

      <View style={styles.totalDisplay}>
        <Text style={styles.totalLabel}>明細から計算した金額</Text>
        <Text style={styles.totalValue}>¥ {scan.calculatedTotal.toLocaleString()}</Text>
      </View>
      <AppFormField label="レシートの合計金額">
        {scan.receiptData.totalAmount == null && <Text style={styles.warning}>合計金額を読み取れませんでした。レシートを確認して入力してください。</Text>}
        <AppTextInput value={scan.totalOverride} onChangeText={scan.setTotalOverride} keyboardType="number-pad" placeholder={String(scan.calculatedTotal)} />
        {canCompare ? <Text style={{ color: total === scan.calculatedTotal ? colors.text.main : colors.semantic.warning.text }}>{total === scan.calculatedTotal ? '明細の合計と一致しています。' : '明細の合計とレシートの合計が異なります。'}</Text> : null}
      </AppFormField>
    </View>
  );
}

const createStyles = (colors: ReturnType<typeof useThemeColors>) => {
  const c = colors;
  const s = colors.semantic.scan;
  return StyleSheet.create({
  card: { minHeight: undefined, alignItems: 'stretch', margin: spacing.md, marginTop: 0, elevation: 2 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: s.textMuted,
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  totalDisplay: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: s.borderInput,
  },
  totalLabel: { fontSize: 14, color: s.textSecondary },
  totalValue: { fontSize: 24, fontWeight: 'bold', color: c.link },
  helper: { color: c.text.muted, fontSize: 12 },
  warning: { color: c.semantic.warning.text, marginBottom: spacing.xs },
});
};
