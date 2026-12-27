import { useThemeColors } from '../hooks/useThemeColors';
import { useThemedStyles } from '../hooks/useThemedStyles';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AppButton, AppModal, AppSelect } from './ui';
import type { ProductTypeSummary, ReceiptItemDetail } from '../api/generated';
import type { ProductClassificationCorrectionScope } from '../api/receiptApi';
import { spacing } from '../theme/spacing';

type Props = {
  item: ReceiptItemDetail | null;
  productTypes: ProductTypeSummary[];
  selectedProductTypeId: number | null;
  scope: ProductClassificationCorrectionScope;
  loading: boolean;
  saveLabel?: string;
  allowLearning?: boolean;
  onClose: () => void;
  onProductTypeChange: (productTypeId: number | null) => void;
  onScopeChange: (scope: ProductClassificationCorrectionScope) => void;
  onSave: () => void;
};

const scopeOptions: Array<{ value: ProductClassificationCorrectionScope; label: string; detail: string }> = [
  { value: 'item_only', label: 'この明細だけ', detail: '明細の修正履歴のみ残します。' },
  { value: 'same_ocr_name', label: '同じOCR商品名にも適用', detail: '同じOCR商品名を世帯内で再利用します。' },
];

export const ProductClassificationCorrectionModal: React.FC<Props> = ({
  item, productTypes, selectedProductTypeId, scope, loading, saveLabel = '保存', allowLearning = true, onClose,
  onProductTypeChange, onScopeChange, onSave,
}) => {
  const { colors, styles } = useThemedStyles(createStyles);
  return (
  <AppModal
    visible={Boolean(item)} onRequestClose={onClose} title="商品種別を修正"
    description={item ? `対象明細: ${item.name}` : undefined}
    footer={<>
      <AppButton title="キャンセル" variant="secondary" onPress={onClose} disabled={loading} />
      <AppButton title={saveLabel} onPress={onSave} loading={loading}
        disabled={!selectedProductTypeId || loading} />
    </>}
  >
    <Text style={styles.label}>商品種別</Text>
    <AppSelect<number | null> selectedValue={selectedProductTypeId} onValueChange={onProductTypeChange}
      options={productTypes.map((productType) => ({ label: productType.name, value: productType.id }))}
      placeholder="商品種別を選択" />
    {allowLearning ? <Text style={styles.label}>適用範囲</Text> : null}
    {allowLearning && scopeOptions.map((option) => {
      const selected = option.value === scope;
      return <TouchableOpacity key={option.value} style={[styles.scopeOption, selected && styles.scopeOptionSelected]}
        onPress={() => onScopeChange(option.value)} accessibilityRole="radio" accessibilityState={{ selected }}>
        <Text style={[styles.scopeLabel, selected && styles.scopeLabelSelected]}>{option.label}</Text>
        <Text style={styles.scopeDetail}>{option.detail}</Text>
      </TouchableOpacity>;
    })}
  </AppModal>
  );
};

const createStyles = (colors: ReturnType<typeof useThemeColors>) => StyleSheet.create({
  label: { color: colors.text.main, fontSize: 14, fontWeight: '600', marginBottom: spacing.xs, marginTop: spacing.sm },
  scopeOption: { borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: spacing.sm, marginTop: spacing.xs },
  scopeOptionSelected: { borderColor: colors.primary, backgroundColor: colors.semantic.active.bg },
  scopeLabel: { color: colors.text.main, fontSize: 14, fontWeight: '600' },
  scopeLabelSelected: { color: colors.link }, scopeDetail: { color: colors.text.muted, fontSize: 12, marginTop: 2 },
});
