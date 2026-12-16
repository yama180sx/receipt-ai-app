import { useMemo } from 'react';
import { useThemeColors } from '../../../hooks/useThemeColors';
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { AppButton, AppFormField, AppSelect, AppTextInput } from '../../../components/ui';
import { BUTTON_LABELS } from '../../../constants/buttonLabels';
import { spacing } from '../../../theme/spacing';
import { useThemedLayout } from '../../../hooks/useThemedLayout';
import type { ReceiptScanFlow } from '../hooks/useReceiptScan';


type Props = {
  scan: ReceiptScanFlow;
};

export function ReceiptScanItemList({ scan }: Props) {
  const colors = useThemeColors();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const { cards } = useThemedLayout();
  return (
    <>
      <View style={styles.itemsHeader}>
        <Text style={styles.sectionLabel}>商品明細 ({scan.receiptData.items.length})</Text>
        <AppButton
          title={`+ ${BUTTON_LABELS.add}`}
          onPress={scan.addItem}
          variant="outline"
          size="sm"
        />
      </View>

      {scan.receiptData.items.map((item, idx) => (
        <View key={idx} style={[cards.chartCard, styles.itemCard]}>
          <View style={styles.itemHeaderRow}>
            <AppTextInput
              style={styles.itemNameInput}
              value={item.name}
              onChangeText={(val) => scan.updateItem(idx, 'name', val)}
              placeholder="商品名"
            />
            <TouchableOpacity onPress={() => scan.removeItem(idx)} accessibilityRole="button" accessibilityLabel={`${item.name || '明細'}を削除`} style={styles.deleteButton}>
              <Text style={styles.deleteIcon}>削除</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.itemDetailRow}>
            <View style={styles.itemSubGroup}>
              <Text style={styles.subLabel}>単価 (¥)</Text>
              <AppTextInput
                value={String(item.price)}
                keyboardType="decimal-pad"
                onChangeText={(val) => scan.updateItem(idx, 'price', val)}
              />
            </View>
            <View style={[styles.itemSubGroup, { flex: 0.6 }]}>
              <Text style={styles.subLabel}>数量</Text>
              <AppTextInput
                value={String(item.quantity)}
                keyboardType="decimal-pad"
                onChangeText={(val) => scan.updateItem(idx, 'quantity', val)}
              />
            </View>
            <View style={[styles.itemSubGroup, { alignItems: 'flex-end' }]}>
              <Text style={styles.subLabel}>小計</Text>
              <Text style={styles.subTotalText}>
                ¥{' '}
                {Math.round(
                  (parseFloat(String(item.price)) || 0) * (parseFloat(String(item.quantity)) || 0)
                ).toLocaleString()}
              </Text>
            </View>
          </View>

          <AppFormField label="カテゴリ">
            <AppSelect<number | null>
              selectedValue={item.categoryId}
              onValueChange={(val) => scan.updateItem(idx, 'categoryId', val)}
              options={scan.categorySelectOptions}
              placeholder="未選択"
            />
          </AppFormField>
          <Text style={styles.classification}>
            商品種別: {item.productTypeName ?? (
              item.productTypeStatus === 'needs_review' ? '要確認'
                : item.productTypeStatus === 'outside_initial_scope' ? '初期分類の対象外'
                  : item.productTypeStatus === 'not_applicable' ? '対象外' : '未分類'
            )}
            {item.classificationSource === 'standard_dictionary' ? '（標準ルール）' : ''}
          </Text>
        </View>
      ))}
      <View style={{ height: 60 }} />
    </>
  );
}

const createStyles = (colors: ReturnType<typeof useThemeColors>) => {
  const c = colors;
  const s = colors.semantic.scan;
  return StyleSheet.create({
  itemsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginHorizontal: spacing.md,
    marginBottom: 12,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: 'bold',
    color: s.textMuted,
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  itemCard: {
    minHeight: undefined,
    alignItems: 'stretch',
    marginHorizontal: spacing.md,
    marginBottom: 12,
    borderLeftWidth: 4,
    borderLeftColor: c.primary,
    elevation: 1,
  },
  itemHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 12 },
  itemNameInput: { flex: 1, marginRight: 8 },
  deleteIcon: { fontSize: 18, color: s.deleteIcon },
  deleteButton: { minWidth: 56, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  itemDetailRow: { flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 12 },
  itemSubGroup: { flex: 1 },
  subLabel: { fontSize: 10, color: s.textMuted, fontWeight: 'bold', marginBottom: 4 },
  subTotalText: { fontSize: 14, fontWeight: '700', color: s.textItem, paddingTop: 4 },
  classification: { color: s.textMuted, fontSize: 12, marginTop: 4 },
});
};
