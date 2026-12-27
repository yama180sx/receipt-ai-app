import { useThemeColors } from '../../../hooks/useThemeColors';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { AppButton, AppFormField, AppModal, AppSelect, AppTextInput } from '../../../components/ui';
import { BUTTON_LABELS } from '../../../constants/buttonLabels';
import { spacing } from '../../../theme/spacing';
import { useThemedLayout } from '../../../hooks/useThemedLayout';
import type { ReceiptScanFlow } from '../hooks/useReceiptScan';


type Props = {
  scan: ReceiptScanFlow;
};

export function ReceiptScanItemList({ scan }: Props) {
  const { colors, styles } = useThemedStyles(createStyles);
  const { cards } = useThemedLayout();
  const [bulkCategoryOpen, setBulkCategoryOpen] = useState(false);
  const [bulkCategory, setBulkCategory] = useState<number | null>(null);
  const closeBulkCategory = () => {
    setBulkCategoryOpen(false);
    setBulkCategory(null);
  };
  const productTypes = scan.productTypes.map(({ id, name }) => ({ value: id, label: name }));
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

      {scan.receiptData.items.length > 0 ? (
        <AppButton title="カテゴリを一括変更" variant="outline" size="sm" style={styles.bulkButton} onPress={() => setBulkCategoryOpen(true)} />
      ) : null}
      {scan.productTypesStatus === 'error' ? (
        <AppButton title="商品種別を再読み込み" variant="outline" size="sm" style={styles.bulkButton} onPress={scan.retryProductTypes} />
      ) : null}
      <AppModal
        visible={bulkCategoryOpen}
        title="カテゴリを一括変更"
        description="値引きを含む全明細に同じカテゴリを設定します。あとから明細ごとに変更できます。"
        onRequestClose={closeBulkCategory}
        footer={
          <>
            <AppButton title={BUTTON_LABELS.cancel} variant="secondary" onPress={closeBulkCategory} />
            <AppButton title="全明細に適用" disabled={bulkCategory === null} onPress={() => {
              if (bulkCategory === null) return;
              scan.applyCategoryToAll(bulkCategory);
              closeBulkCategory();
            }} />
          </>
        }
      >
        <AppFormField label="カテゴリ">
          <AppSelect<number | null> selectedValue={bulkCategory} options={scan.categorySelectOptions} onValueChange={setBulkCategory} />
        </AppFormField>
      </AppModal>

      {scan.receiptData.items.map((item, idx) => (
        <View key={idx} style={[cards.chartCard, styles.itemCard]}>
          <View style={styles.itemHeaderRow}>
            <AppTextInput
              style={styles.itemNameInput}
              value={item.name}
              onChangeText={(val) => scan.updateItem(idx, 'name', val)}
              placeholder="商品名"
            />
            <AppButton
              title={BUTTON_LABELS.delete}
              accessibilityLabel={`${item.name || '明細'}を削除`}
              variant="danger"
              size="sm"
              onPress={() => scan.removeItem(idx)}
            />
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
          {item.selectedProductTypeId === undefined ? <Text style={styles.classification}>
            商品種別: {item.productTypeName ?? (
              item.productTypeStatus === 'needs_review' ? '要確認'
                : item.productTypeStatus === 'outside_initial_scope' ? '初期分類の対象外'
                  : item.productTypeStatus === 'not_applicable' ? '対象外' : '未分類'
            )}
            {item.classificationSource === 'standard_dictionary' ? '（標準ルール）' : ''}
          </Text> : null}
          {Number(item.price) < 0 && item.productTypeStatus === 'not_applicable' ? null : (
            <AppFormField label="商品種別（任意）">
              <AppSelect<number | null>
                selectedValue={item.selectedProductTypeId ?? null}
                onValueChange={(value) => scan.updateItem(idx, 'selectedProductTypeId', value ?? undefined)}
                options={productTypes}
                placeholder={scan.productTypesStatus === 'loading' ? '読み込み中…' : '自動分類'}
                disabled={scan.productTypesStatus !== 'ready'}
              />
            </AppFormField>
          )}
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
  bulkButton: { alignSelf: 'flex-start', marginHorizontal: spacing.md, marginBottom: spacing.sm },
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
  itemHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  itemNameInput: { flex: 1, marginRight: 8 },
  itemDetailRow: { flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 12 },
  itemSubGroup: { flex: 1 },
  subLabel: { fontSize: 10, color: s.textMuted, fontWeight: 'bold', marginBottom: 4 },
  subTotalText: { fontSize: 14, fontWeight: '700', color: s.textItem, paddingTop: 4 },
  classification: { color: s.textMuted, fontSize: 12, marginTop: 4 },
});
};
