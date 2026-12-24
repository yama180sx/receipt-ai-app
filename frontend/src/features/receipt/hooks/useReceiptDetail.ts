import { useEffect, useMemo, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import { receiptApi } from '../../../api/receiptApi';
import type { ProductClassificationCorrectionScope } from '../../../api/receiptApi';
import { useIsWideLayout } from '../../../hooks/useIsWideLayout';
import type { CategorySummary, ProductTypeSummary, ReceiptDetail, ReceiptItemDetail } from '../../../types/receipt';
import { getApiErrorMessage } from '../../../utils/apiError';
import { showAlert } from '../../../utils/alertMessage';
import { showConfirmDialog } from '../../../utils/confirmDialog';
import { useReceiptImageSourceState } from '../../../utils/receiptImageSource';
import { useReceiptEdit } from './useReceiptEdit';

type UseReceiptDetailOptions = {
  receipt: ReceiptDetail | null | undefined;
  categories: CategorySummary[];
  fullWidth?: boolean;
  onSaveSuccess?: () => void;
};

export function useReceiptDetail({
  receipt,
  categories,
  fullWidth = true,
  onSaveSuccess,
}: UseReceiptDetailOptions) {
  const { width: windowWidth } = useWindowDimensions();
  const effectiveWidth = fullWidth ? windowWidth : windowWidth - 350;
  const isWide = useIsWideLayout({ width: effectiveWidth });

  const edit = useReceiptEdit(receipt, onSaveSuccess);
  const [productTypes, setProductTypes] = useState<ProductTypeSummary[]>([]);
  const [correctionItem, setCorrectionItem] = useState<ReceiptItemDetail | null>(null);
  const [correctionProductTypeId, setCorrectionProductTypeId] = useState<number | null>(null);
  const [correctionScope, setCorrectionScope] = useState<ProductClassificationCorrectionScope>('item_only');
  const [correctionLoading, setCorrectionLoading] = useState(false);
  const stagedCorrection = correctionItem ? edit.productTypeDrafts[correctionItem.id] : undefined;
  const correctionDirty = Boolean(correctionItem && (
    correctionProductTypeId !== (stagedCorrection?.productTypeId ?? correctionItem.productTypeId) ||
    correctionScope !== (stagedCorrection?.scope ?? 'item_only')
  ));

  useEffect(() => { setCorrectionItem(null); }, [receipt?.id, edit.isEditing]);

  const cacheKey = useMemo(() => Date.now(), []);
  const image = useReceiptImageSourceState(receipt?.imagePath);
  const imageSource = image.source;
  const imageSourceWithCache = useMemo(() => {
    if (!imageSource) return null;
    if (!imageSource.uri.startsWith('http')) return imageSource;
    return { ...imageSource, uri: `${imageSource.uri}?v=${cacheKey}` };
  }, [imageSource, cacheKey]);

  const categorySelectOptions = useMemo(
    () => categories.map((c) => ({ label: c.name, value: c.id as number })),
    [categories]
  );

  const openProductClassificationCorrection = async (item: ReceiptItemDetail) => {
    setCorrectionItem(item);
    setCorrectionProductTypeId(edit.productTypeDrafts[item.id]?.productTypeId ?? item.productTypeId);
    setCorrectionScope(edit.productTypeDrafts[item.id]?.scope ?? 'item_only');
    if (productTypes.length > 0) return;

    setCorrectionLoading(true);
    try {
      const res = await receiptApi.listProductTypes();
      if (res.success) setProductTypes(res.data);
    } catch (err: unknown) {
      console.error('Failed to load product types', getApiErrorMessage(err));
      showAlert('エラー', '商品種別の取得に失敗しました。');
      setCorrectionItem(null);
    } finally {
      setCorrectionLoading(false);
    }
  };

  const closeProductClassificationCorrection = () => {
    if (correctionLoading) return;
    if (!correctionDirty) { setCorrectionItem(null); return; }
    showConfirmDialog('変更を破棄しますか？', '保存していない分類の変更が失われます。', [
      { text: '編集を続ける', style: 'cancel' },
      { text: '破棄する', style: 'destructive', onPress: () => setCorrectionItem(null) },
    ]);
  };

  const saveProductClassificationCorrection = () => {
    if (!edit.isEditing || !correctionItem || !correctionProductTypeId) return;
    const productType = productTypes.find(({ id }) => id === correctionProductTypeId);
    if (!productType) return;
    edit.setProductTypeDraft(correctionItem.id, {
      productTypeId: productType.id,
      label: productType.name,
      scope: correctionScope,
    });
    setCorrectionItem(null);
  };

  return {
    ...edit,
    isWide,
    receipt,
    imageSourceWithCache,
    imageLoading: image.loading,
    retryImage: image.retry,
    categorySelectOptions,
    productTypes,
    correctionItem,
    correctionProductTypeId,
    correctionScope,
    correctionLoading,
    correctionDirty,
    setCorrectionProductTypeId,
    setCorrectionScope,
    openProductClassificationCorrection,
    closeProductClassificationCorrection,
    saveProductClassificationCorrection,
  };
}

export type ReceiptDetailFlow = ReturnType<typeof useReceiptDetail>;
