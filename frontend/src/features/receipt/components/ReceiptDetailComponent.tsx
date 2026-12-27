import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import type { CategorySummary, ReceiptDetail } from '../../../types/receipt';
import type { ReceiptForSplitEditor } from '../../../types/settlement';
import { useReceiptDetail } from '../hooks/useReceiptDetail';
import { ReceiptDetailActions } from './ReceiptDetailActions';
import { ReceiptDetailHeader } from './ReceiptDetailHeader';
import { ReceiptDetailImagePanel } from './ReceiptDetailImagePanel';
import { ReceiptImageModal } from './ReceiptImageViewer';
import { ReceiptDetailItemList } from './ReceiptDetailItemList';
import { ProductClassificationCorrectionModal } from '../../../components/ProductClassificationCorrectionModal';
import { useReceiptDetailStyles } from '../styles/receiptDetailStyles';
import { AppButton } from '../../../components/ui';
import { receiptApi } from '../../../api';
import type { FamilyMemberSummary } from '../../../api/generated';
import { calculateReceiptAmounts } from '../utils/receiptAmounts';

export interface ReceiptDetailComponentProps {
  receipt: ReceiptDetail | null | undefined;
  categories: CategorySummary[];
  fullWidth?: boolean;
  onSaveSuccess?: () => void;
  onGoToSplitEditor?: (receipt: ReceiptForSplitEditor) => void;
  onEditStateChange?: (hasChanges: boolean, isSaving: boolean) => void;
  familyMembers?: FamilyMemberSummary[];
}

/** Issue #100-12 (#436): レシート詳細 — 表示・編集の orchestrator */
export const ReceiptDetailComponent: React.FC<ReceiptDetailComponentProps> = ({
  receipt,
  categories,
  fullWidth = true,
  onSaveSuccess,
  onGoToSplitEditor,
  onEditStateChange,
  familyMembers,
}) => {
  const styles = useReceiptDetailStyles();
  const detail = useReceiptDetail({ receipt, categories, fullWidth, onSaveSuccess });
  const [compareImage, setCompareImage] = useState(false);
  const [editImageOpen, setEditImageOpen] = useState(false);
  const [loadedMembers, setLoadedMembers] = useState<FamilyMemberSummary[]>([]);
  useEffect(() => {
    if (familyMembers || !receipt?.memberId) return;
    let active = true;
    void receiptApi.getFamilyMembers().then((response) => { if (active) setLoadedMembers(response.data); }).catch(() => { if (active) setLoadedMembers([]); });
    return () => { active = false; };
  }, [familyMembers, receipt?.memberId]);
  useEffect(() => { setCompareImage(false); }, [receipt?.id]);
  useEffect(() => { setEditImageOpen(false); }, [receipt?.id, detail.isEditing, detail.isWide]);

  useEffect(() => {
    onEditStateChange?.(detail.hasChanges || detail.correctionDirty, detail.isEditing && detail.loading);
  }, [onEditStateChange, detail.hasChanges, detail.isEditing, detail.loading, detail.correctionDirty]);
  useEffect(() => () => onEditStateChange?.(false, false), [onEditStateChange]);

  if (!detail.receipt || !detail.editData) {
    return (
      <View style={styles.placeholderContainer}>
        <Text style={styles.emptyText}>レシートを選択してください</Text>
      </View>
    );
  }

  const amounts = calculateReceiptAmounts(detail.receipt.items, detail.receipt.taxAmount);

  const mobileEditing = detail.isEditing && !detail.isWide;

  const content = (
    <ScrollView
      style={styles.detailScroll}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={{ flexGrow: 1 }}
    >
      <View style={detail.isWide ? styles.wideContentWrapper : styles.mobileContentWrapper}>
        {detail.isWide && (detail.isEditing || compareImage) ? <ReceiptDetailImagePanel
          receipt={detail.receipt}
          imageSource={detail.imageSourceWithCache}
          loading={detail.imageLoading}
          onRetry={detail.retryImage}
          isWide={detail.isWide}
        /> : null}

        <View style={detail.isWide ? styles.wideInfoColumn : styles.mobileInfoArea}>
          <ReceiptDetailActions
            isEditing={detail.isEditing}
            loading={detail.loading}
            receipt={detail.receipt}
            onStartEdit={() => void detail.startEdit()}
            onCancelEdit={detail.cancelEdit}
            onSave={() => void detail.handleSave()}
            onGoToSplitEditor={onGoToSplitEditor}
          />
          {!detail.isEditing && detail.receipt.imagePath ? <AppButton title={compareImage ? '画像と明細の比較を閉じる' : '画像と明細を見比べる'} variant={compareImage ? 'secondary' : 'outline'} size="sm" onPress={() => setCompareImage((value) => !value)} /> : null}
          {!detail.isEditing && !detail.isWide && compareImage ? <ReceiptDetailImagePanel
            receipt={detail.receipt}
            imageSource={detail.imageSourceWithCache}
            loading={detail.imageLoading}
            onRetry={detail.retryImage}
            isWide={false}
            showToggle={false}
          /> : null}

          <ReceiptDetailHeader
            isEditing={detail.isEditing}
            receipt={detail.receipt}
            editData={detail.editData}
            displayTotal={detail.displayTotal}
            payerName={(familyMembers ?? loadedMembers).find((member) => member.id === detail.receipt?.memberId)?.name}
            onUpdateField={detail.updateEditField}
          />
          {!detail.isEditing && compareImage && amounts ? <Text style={styles.detailDate}>
            明細と外税の合計 ¥{amounts.total.toLocaleString()}（{amounts.total === detail.receipt.totalAmount ? 'レシート合計と一致' : 'レシート合計と不一致'}）
          </Text> : null}

          <ReceiptDetailItemList
            isEditing={detail.isEditing}
            receipt={detail.receipt}
            editData={detail.editData}
            categorySelectOptions={detail.categorySelectOptions}
            productTypeDrafts={detail.isEditing ? detail.productTypeDrafts : {}}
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
          {!detail.isEditing && !detail.receipt.imagePath ? <ReceiptDetailImagePanel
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
        saveLabel="編集内容に反映"
        allowLearning={Boolean(detail.correctionItem && detail.correctionItem.id > 0)}
        onClose={detail.closeProductClassificationCorrection}
        onProductTypeChange={detail.setCorrectionProductTypeId}
        onScopeChange={detail.setCorrectionScope}
        onSave={() => void detail.saveProductClassificationCorrection()}
      />
      <View style={styles.scrollFooter} />
    </ScrollView>
  );

  return (
    <>
      {mobileEditing ? (
        <View style={styles.mobileEditImageControl}>
          {detail.receipt.imagePath ? (
            <AppButton title="レシート画像を見る" variant="outline" onPress={() => setEditImageOpen(true)} />
          ) : (
            <Text style={styles.emptyText}>レシート画像がありません。</Text>
          )}
        </View>
      ) : null}
      {content}
      {mobileEditing && detail.receipt.imagePath ? (
        <ReceiptImageModal
          visible={editImageOpen}
          source={detail.imageSourceWithCache}
          loading={detail.imageLoading}
          onRetry={detail.retryImage}
          onClose={() => setEditImageOpen(false)}
        />
      ) : null}
    </>
  );
};

export default ReceiptDetailComponent;
