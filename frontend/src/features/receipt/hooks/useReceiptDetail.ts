import { useMemo, useState } from 'react';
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
  const correctionDirty = Boolean(correctionItem && (correctionProductTypeId !== correctionItem.productTypeId || correctionScope !== 'item_only'));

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
    setCorrectionProductTypeId(item.productTypeId);
    setCorrectionScope('item_only');
    if (productTypes.length > 0) return;

    try {
      const res = await receiptApi.listProductTypes();
      if (res.success) setProductTypes(res.data);
    } catch (err: unknown) {
      console.error('Failed to load product types', getApiErrorMessage(err));
      showAlert('エラー', '商品種別の取得に失敗しました。');
      setCorrectionItem(null);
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

  const saveProductClassificationCorrection = async () => {
    if (!correctionItem || !correctionProductTypeId) return;
    setCorrectionLoading(true);
    try {
      const res = await receiptApi.updateItemProductClassification(correctionItem.id, {
        productTypeId: correctionProductTypeId,
        scope: correctionScope,
      });
      if (res.success) {
        showAlert('成功', '商品種別を修正しました。');
        setCorrectionItem(null);
        onSaveSuccess?.();
      }
    } catch (err: unknown) {
      console.error('Failed to correct product classification', getApiErrorMessage(err));
      showAlert('エラー', '商品種別の修正に失敗しました。');
    } finally {
      setCorrectionLoading(false);
    }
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
