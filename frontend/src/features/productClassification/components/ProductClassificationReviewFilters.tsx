import { useThemeColors } from '../../../hooks/useThemeColors';
import { useThemedStyles } from '../../../hooks/useThemedStyles';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AppSelect, type AppSelectOption } from '../../../components/ui';
import type { ProductTypeStatus } from '../../../api/generated';
import { spacing } from '../../../theme/spacing';

type Props = {
  statuses: ProductTypeStatus[];
  statusCounts: Partial<Record<ProductTypeStatus, number>> | null;
  statusOptions: Array<{ label: string; value: ProductTypeStatus }>;
  categoryId: number | null;
  categoryOptions: AppSelectOption<number>[];
  month: string;
  monthOptions: AppSelectOption<string>[];
  onToggleStatus: (status: ProductTypeStatus) => void;
  onCategoryChange: (categoryId: number | null) => void;
  onMonthChange: (month: string) => void;
};

export const ProductClassificationReviewFilters: React.FC<Props> = ({
  statuses, statusCounts, statusOptions, categoryId, categoryOptions, month, monthOptions,
  onToggleStatus, onCategoryChange, onMonthChange,
}) => {
  const { colors, styles } = useThemedStyles(createStyles);
  return (<View style={styles.container}>
  <Text style={styles.label}>状態</Text>
  <View style={styles.statuses}>{statusOptions.map((option) => {
    const selected = statuses.includes(option.value);
    return <TouchableOpacity key={option.value} onPress={() => onToggleStatus(option.value)}
      style={[styles.status, selected && styles.statusSelected]} accessibilityRole="checkbox" accessibilityState={{ checked: selected }}>
      <Text style={[styles.statusText, selected && styles.statusTextSelected]}>{option.label}{statusCounts ? ` ${statusCounts[option.value] ?? 0}` : ''}</Text>
    </TouchableOpacity>;
  })}</View>
  <View style={styles.selects}>
    <AppSelect<number | null> selectedValue={categoryId} onValueChange={onCategoryChange} options={categoryOptions} placeholder="すべてのカテゴリ" style={styles.select} />
    <AppSelect<string> selectedValue={month} onValueChange={onMonthChange} options={monthOptions} placeholder="全期間" placeholderValue="" style={styles.select} />
  </View>
</View>);
};

const createStyles = (colors: ReturnType<typeof useThemeColors>) => StyleSheet.create({
  container: { gap: spacing.sm, paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  label: { color: colors.text.main, fontSize: 13, fontWeight: '600' },
  statuses: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  status: { minHeight: 44, minWidth: 44, justifyContent: 'center', borderWidth: 1, borderColor: colors.border, borderRadius: 16, paddingHorizontal: spacing.sm, paddingVertical: 6 },
  statusSelected: { borderColor: colors.primary, backgroundColor: colors.semantic.active.bg },
  statusText: { color: colors.text.muted, fontSize: 12 }, statusTextSelected: { color: colors.link, fontWeight: '600' },
  selects: { flexDirection: 'row', gap: spacing.sm }, select: { flex: 1 },
});
