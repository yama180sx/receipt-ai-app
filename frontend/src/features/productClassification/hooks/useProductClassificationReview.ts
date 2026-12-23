import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAvailableReceiptMonths } from '../../../hooks/useAvailableReceiptMonths';
import { categoryApi, receiptApi } from '../../../api';
import type { ProductClassificationCorrectionScope } from '../../../api/receiptApi';
import type {
  CategorySummary,
  ProductClassificationReviewItem,
  ProductTypeStatus,
  ProductTypeSummary,
  ReceiptItemDetail,
} from '../../../api/generated';
import { showApiErrorAlert } from '../../../utils/apiError';
import { useMonthSelectOptions } from '../../../utils/monthSelectOptions';
import { useIsWideLayout } from '../../../hooks/useIsWideLayout';
import { countReviewStatuses } from '../utils/reviewCounts';

const statusOptions: Array<{ label: string; value: ProductTypeStatus }> = [
  { label: '要確認', value: 'needs_review' },
  { label: '未分類', value: 'unclassified' },
  { label: '初期範囲外', value: 'outside_initial_scope' },
];

export function useProductClassificationReview() {
  const isWide = useIsWideLayout();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [categoryError, setCategoryError] = useState(false);
  const [items, setItems] = useState<ProductClassificationReviewItem[]>([]);
  const [recentCorrection, setRecentCorrection] = useState<ProductClassificationReviewItem | null>(null);
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [statuses, setStatuses] = useState<ProductTypeStatus[]>(statusOptions.map((option) => option.value));
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [month, setMonth] = useState('');
  const [productTypes, setProductTypes] = useState<ProductTypeSummary[]>([]);
  const [correctionItem, setCorrectionItem] = useState<ReceiptItemDetail | null>(null);
  const [correctionProductTypeId, setCorrectionProductTypeId] = useState<number | null>(null);
  const [correctionScope, setCorrectionScope] = useState<ProductClassificationCorrectionScope>('item_only');
  const [correctionLoading, setCorrectionLoading] = useState(false);
  const requestId = useRef(0);
  const isCorrectionDirty = Boolean(correctionItem && (
    correctionProductTypeId !== correctionItem.productTypeId || correctionScope !== 'item_only'
  ));

  const monthOptions = useMonthSelectOptions(useAvailableReceiptMonths(6, month), isWide);
  const categoryOptions = useMemo(
    () => categories.map((category) => ({ label: category.name, value: category.id })),
    [categories]
  );

  const fetchItems = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    try {
      const res = await receiptApi.listProductClassificationReviewItems({
        statuses: statusOptions.map((option) => option.value),
        ...(categoryId ? { categoryId } : {}),
        ...(month ? { month } : {}),
      });
      if (id !== requestId.current) return;
      if (res.success) setItems(res.data);
      setLoadError(false);
    } catch (error: unknown) {
      if (id !== requestId.current) return;
      setLoadError(true);
      showApiErrorAlert('エラー', error, '分類確認一覧の取得に失敗しました。');
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [categoryId, month]);

  useEffect(() => {
    setRecentCorrection(null);
    void fetchItems();
    return () => { requestId.current++; };
  }, [fetchItems]);

  const fetchCategories = useCallback(async () => {
      try {
        const res = await categoryApi.listCategories();
        if (res.success) setCategories(res.data);
        setCategoryError(false);
      } catch (error: unknown) {
        setCategoryError(true);
        showApiErrorAlert('エラー', error, 'カテゴリーの取得に失敗しました。');
      }
  }, []);
  useEffect(() => {
    void fetchCategories();
  }, [fetchCategories]);

  const toggleStatus = useCallback((status: ProductTypeStatus) => {
    setRecentCorrection(null);
    setStatuses((current) => {
      if (!current.includes(status)) return [...current, status];
      return current.length > 1 ? current.filter((value) => value !== status) : current;
    });
  }, []);

  const statusCounts = useMemo(() => countReviewStatuses(items, statusOptions.map(({ value }) => value)), [items]);
  const visibleItems = useMemo(() => {
    const filtered = items.filter((entry) => statuses.includes(entry.item.productTypeStatus));
    return recentCorrection && !filtered.some((entry) => entry.item.id === recentCorrection.item.id) ? [recentCorrection, ...filtered] : filtered;
  }, [items, statuses, recentCorrection]);

  const openCorrection = useCallback(async (item: ReceiptItemDetail) => {
    setCorrectionItem(item);
    setCorrectionProductTypeId(item.productTypeId);
    setCorrectionScope('item_only');
    if (productTypes.length > 0) return;
    try {
      const res = await receiptApi.listProductTypes();
      if (res.success) setProductTypes(res.data);
    } catch (error: unknown) {
      setCorrectionItem(null);
      showApiErrorAlert('エラー', error, '商品種別の取得に失敗しました。');
    }
  }, [productTypes.length]);

  const closeCorrection = useCallback(() => {
    if (!correctionLoading) setCorrectionItem(null);
  }, [correctionLoading]);

  const saveCorrection = useCallback(async () => {
    if (!correctionItem || !correctionProductTypeId) return;
    setCorrectionLoading(true);
    try {
      const response = await receiptApi.updateItemProductClassification(correctionItem.id, {
        productTypeId: correctionProductTypeId,
        scope: correctionScope,
      });
      const original = items.find((entry) => entry.item.id === correctionItem.id) ?? (recentCorrection?.item.id === correctionItem.id ? recentCorrection : undefined);
      if (original) setRecentCorrection({ ...original, item: response.data });
      setCorrectionItem(null);
      await fetchItems();
    } catch (error: unknown) {
      showApiErrorAlert('エラー', error, '商品種別の修正に失敗しました。');
    } finally {
      setCorrectionLoading(false);
    }
  }, [correctionItem, correctionProductTypeId, correctionScope, fetchItems, items, recentCorrection]);

  return {
    loading, loadError, categoryError, fetchCategories, items: visibleItems, statusCounts, statuses, categoryId, month, statusOptions, categoryOptions, monthOptions,
    setCategoryId, setMonth, toggleStatus, fetchItems,
    productTypes, correctionItem, correctionProductTypeId, correctionScope, correctionLoading, isCorrectionDirty,
    setCorrectionProductTypeId, setCorrectionScope, openCorrection, closeCorrection, saveCorrection,
  };
}
