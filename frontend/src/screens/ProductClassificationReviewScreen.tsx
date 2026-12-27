import React, { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { ProductClassificationCorrectionModal } from '../components/ProductClassificationCorrectionModal';
import { AppBackButton, AppButton } from '../components/ui';
import {
  ProductClassificationReviewFilters,
  ProductClassificationReviewList,
  useProductClassificationReview,
} from '../features/productClassification';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { useThemedLayout } from '../hooks/useThemedLayout';
import { useThemeColors } from '../hooks/useThemeColors';

type Props = { onBack: () => void };

export default function ProductClassificationReviewScreen({ onBack }: Props) {
  const review = useProductClassificationReview();
  const { screen } = useThemedLayout();
  const c = useThemeColors();
  const { guard, guardNavigation, onEditStateChange } = useUnsavedChangesGuard('商品分類の確認');
  useEffect(() => onEditStateChange(review.isCorrectionDirty, review.correctionLoading), [onEditStateChange, review.correctionLoading, review.isCorrectionDirty]);
  return <View style={screen.container}>
    <View style={screen.header}>
      <AppBackButton onPress={() => guardNavigation(onBack)} />
      <Text style={screen.headerTitle}>商品分類の確認</Text>
      <View style={styles.headerSpacer} />
    </View>
    <ProductClassificationReviewFilters
      statuses={review.statuses} statusOptions={review.statusOptions} categoryId={review.categoryId}
      statusCounts={review.loading || review.loadError ? null : review.statusCounts}
      categoryOptions={review.categoryOptions} month={review.month} monthOptions={review.monthOptions}
      onToggleStatus={review.toggleStatus} onCategoryChange={review.setCategoryId} onMonthChange={review.setMonth}
    />
    {review.categoryError ? <View><Text style={{ color: c.text.main }}>カテゴリを取得できませんでした。</Text><AppButton title="カテゴリを再読み込み" variant="outline" onPress={() => void review.fetchCategories()} /></View> : null}
    {review.loading ? <View style={styles.loading}><ActivityIndicator size="large" color={c.link} /></View>
      : review.loadError ? <View style={styles.loading}><Text style={{ color: c.text.main }}>分類確認一覧を取得できませんでした。</Text><AppButton title="再読み込み" variant="outline" onPress={() => void review.fetchItems()} /></View> : <ProductClassificationReviewList items={review.items} onSelect={(entry) => void review.openCorrection(entry.item)} />}
    <ProductClassificationCorrectionModal
      item={review.correctionItem} productTypes={review.productTypes} selectedProductTypeId={review.correctionProductTypeId}
      scope={review.correctionScope} loading={review.correctionLoading}
      onClose={() => guard(review.closeCorrection)} onProductTypeChange={review.setCorrectionProductTypeId}
      onScopeChange={review.setCorrectionScope}
      onSave={() => void review.saveCorrection()}
    />
  </View>;
}

const styles = StyleSheet.create({ headerSpacer: { width: 40 }, loading: { flex: 1, justifyContent: 'center', alignItems: 'center' } });
