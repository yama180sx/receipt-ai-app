import { useThemeColors } from '../hooks/useThemeColors';
import { useThemedStyles } from '../hooks/useThemedStyles';
import { useThemedLayout } from '../hooks/useThemedLayout';
import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { AppBackButton, AppButton, AppModal, AppTextInput } from '../components/ui';
import {
  ProductClassificationLearningDataFilters,
  ProductClassificationLearningDataList,
  useProductClassificationLearningData,
} from '../features/productClassification';
import { screenLayout } from '../theme/screenLayout';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';

type Props = { onBack: () => void };

export default function ProductClassificationLearningDataScreen({ onBack }: Props) {
  const { colors, styles } = useThemedStyles(createStyles);
  const { screen } = useThemedLayout();
  const learningData = useProductClassificationLearningData();
  const { guard, guardNavigation, onEditStateChange } = useUnsavedChangesGuard('分類学習データ');
  useEffect(() => onEditStateChange(learningData.isDirty, learningData.isSaving), [learningData.isDirty, learningData.isSaving, onEditStateChange]);
  return <View style={screen.container}>
    <View style={screen.header}><AppBackButton onPress={() => guardNavigation(onBack)} /><Text style={screen.headerTitle}>分類学習データ</Text><View style={styles.spacer} /></View>
    <Text style={styles.description}>世帯辞書を確認・無効化できます。確定履歴と標準ルールは変更できません。</Text>
    <ProductClassificationLearningDataFilters value={learningData.type} onChange={learningData.setType} />
    {learningData.loading ? <View style={styles.loading}><ActivityIndicator size="large" color={colors.link} /></View> : learningData.loadError ? <View style={styles.loading}><Text style={{ color: colors.text.main }}>学習データを取得できませんでした。</Text><AppButton title="再読み込み" variant="outline" onPress={() => void learningData.fetchRecords()} /></View> : <ProductClassificationLearningDataList records={learningData.records} deactivatingId={learningData.deactivatingId} onDeactivate={learningData.deactivate} />}
    <AppModal
      visible={Boolean(learningData.pendingRecord)}
      onRequestClose={() => guard(learningData.closeDeactivateModal)}
      title="学習データを無効化"
      description={learningData.pendingRecord ? `「${learningData.pendingRecord.normalizedName}」を無効化します。理由を記録してください。` : undefined}
      footer={<>
        <AppButton title="キャンセル" variant="secondary" onPress={() => guard(learningData.closeDeactivateModal)} disabled={Boolean(learningData.deactivatingId)} />
        <AppButton title="無効化" variant="dangerFilled" onPress={() => void learningData.confirmDeactivate()} loading={Boolean(learningData.deactivatingId)} disabled={!learningData.reason.trim()} />
      </>}
    >
      <AppTextInput value={learningData.reason} onChangeText={learningData.setReason} placeholder="例: 商品種別の対応付けが誤っているため" variant="textarea" autoCapitalize="sentences" />
    </AppModal>
  </View>;
}

const createStyles = (colors: ReturnType<typeof useThemeColors>) => {
  const adm = colors.semantic.admin;
  return StyleSheet.create({ spacer: { width: 40 }, description: { color: colors.text.muted, paddingHorizontal: 16, paddingBottom: 12 }, loading: { flex: 1, justifyContent: 'center', alignItems: 'center' } });
};
