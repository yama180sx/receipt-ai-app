import React, { useEffect } from 'react';
import { ScrollView, Text, View } from 'react-native';
import type { CategorySummary, ReceiptDetail } from '../../../types/receipt';
import type { ReceiptForSplitEditor } from '../../../types/settlement';
import { useReceiptDetail } from '../hooks/useReceiptDetail';
import { ReceiptDetailActions } from './ReceiptDetailActions';
import { ReceiptDetailHeader } from './ReceiptDetailHeader';
import { ReceiptDetailImagePanel } from './ReceiptDetailImagePanel';
import { ReceiptDetailItemList } from './ReceiptDetailItemList';
import { ProductClassificationCorrectionModal } from '../../../components/ProductClassificationCorrectionModal';
import { useReceiptDetailStyles } from '../styles/receiptDetailStyles';

export interface ReceiptDetailComponentProps {
  receipt: ReceiptDetail | null | undefined;
  categories: CategorySummary[];
  onCategoryChange: (itemId: number, categoryId: number | null) => void;
  baseUrl: string;
  fullWidth?: boolean;
  onSaveSuccess?: () => void;
  onGoToSplitEditor?: (receipt: ReceiptForSplitEditor) => void;
  onEditStateChange?: (hasChanges: boolean, isSaving: boolean) => void;
}

/** Issue #100-12 (#436): レシート詳細 — 表示・編集の orchestrator */
export const ReceiptDetailComponent: React.FC<ReceiptDetailComponentProps> = ({
  receipt,
  categories,
  onCategoryChange,
  baseUrl: _baseUrl,
  fullWidth = true,
  onSaveSuccess,
  onGoToSplitEditor,
  onEditStateChange,
}) => {
  const styles = useReceiptDetailStyles();
  const detail = useReceiptDetail({ receipt, categories, fullWidth, onSaveSuccess });

  useEffect(() => {
    onEditStateChange?.(detail.hasChanges, detail.isEditing && detail.loading);
  }, [onEditStateChange, detail.hasChanges, detail.isEditing, detail.loading]);
  useEffect(() => () => onEditStateChange?.(false, false), [onEditStateChange]);

  if (!detail.receipt || !detail.editData) {
    return (
      <View style={styles.placeholderContainer}>
        <Text style={styles.emptyText}>レシートを選択してください</Text>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.detailScroll}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ flexGrow: 1 }}
    >
      <View style={detail.isWide ? styles.wideContentWrapper : styles.mobileContentWrapper}>
        {detail.isWide && detail.isEditing ? <ReceiptDetailImagePanel
          receipt={detail.receipt}
          imageSource={detail.imageSourceWithCache}
          loading={detail.imageLoading}
          onRetry={detail.retryImage}
          isWide={detail.isWide}
        /> : null}

        <View style={detail.isWide ? styles.wideInfoColumn : styles.mobileInfoArea}>
          {!detail.isWide && detail.isEditing ? <ReceiptDetailImagePanel
            receipt={detail.receipt}
            imageSource={detail.imageSourceWithCache}
            loading={detail.imageLoading}
            onRetry={detail.retryImage}
            isWide={false}
          /> : null}
          <ReceiptDetailActions
            isEditing={detail.isEditing}
            loading={detail.loading}
            receipt={detail.receipt}
            onStartEdit={() => void detail.startEdit()}
            onCancelEdit={detail.cancelEdit}
            onSave={() => void detail.handleSave()}
            onGoToSplitEditor={onGoToSplitEditor}
          />

          <ReceiptDetailHeader
            isEditing={detail.isEditing}
            receipt={detail.receipt}
            editData={detail.editData}
            displayTotal={detail.displayTotal}
            onUpdateField={detail.updateEditField}
          />

          <ReceiptDetailItemList
            isEditing={detail.isEditing}
            receipt={detail.receipt}
            editData={detail.editData}
            categorySelectOptions={detail.categorySelectOptions}
            onCategoryChange={onCategoryChange}
            onUpdateItem={detail.updateEditItem}
            onUpdateField={detail.updateEditField}
            onEditProductClassification={(item) => void detail.openProductClassificationCorrection(item)}
            onAddItem={detail.addItem}
            onRemoveItem={detail.removeItem}
            needsReview={detail.needsReview}
            members={detail.members}
            splitDrafts={detail.splitDrafts}
            confirmed={detail.confirmed}
            onSplitDraftChange={detail.updateSplitDraft}
            onConfirmSplits={detail.confirmSplits}
          />
          {!detail.isEditing ? <ReceiptDetailImagePanel
            receipt={detail.receipt}
            imageSource={detail.imageSourceWithCache}
            loading={detail.imageLoading}
            onRetry={detail.retryImage}
            isWide={false}
          /> : null}
        </View>
      </View>
      <ProductClassificationCorrectionModal
        item={detail.correctionItem}
        productTypes={detail.productTypes}
        selectedProductTypeId={detail.correctionProductTypeId}
        scope={detail.correctionScope}
        loading={detail.correctionLoading}
        onClose={detail.closeProductClassificationCorrection}
        onProductTypeChange={detail.setCorrectionProductTypeId}
        onScopeChange={detail.setCorrectionScope}
        onSave={() => void detail.saveProductClassificationCorrection()}
      />
      <View style={styles.scrollFooter} />
    </ScrollView>
  );
};

export default ReceiptDetailComponent;
