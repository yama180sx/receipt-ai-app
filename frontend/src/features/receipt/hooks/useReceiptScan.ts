import { useProductTypes } from '../../../hooks/useProductTypes';
import { useEffect, useMemo, useState } from 'react';
import { receiptApi } from '../../../api/receiptApi';
import type { DuplicateCandidate } from '../../../api/generated';
import type { ParsedReceiptItemInput } from '../../../types/receipt';
import type { ReceiptScanInitialData } from '../../../types/receiptScan';
import { showAlert } from '../../../utils/alertMessage';
import { getApiErrorMessage, getApiErrorResponseData } from '../../../utils/apiError';
import { useReceiptImageSourceState } from '../../../utils/receiptImageSource';
import { isValidReceiptDate, resolveReviewButton } from '../utils/receiptReviewButton';

type ReceiptFormData = ReceiptScanInitialData['parsedData'] & {
  taxAmount: string | number;
};

type UseReceiptScanOptions = {
  initialData: ReceiptScanInitialData;
  categories: Array<{ id: number; name: string }>;
  onSuccess: () => void;
  onCancel: () => void;
};

export function useReceiptScan({
  initialData,
  categories,
  onSuccess,
  onCancel,
}: UseReceiptScanOptions) {
  const productTypeOptions = useProductTypes();
  const [loading, setLoading] = useState(false);
  const [totalOverride, setTotalOverride] = useState(() => initialData.parsedData.totalAmount == null ? '' : String(initialData.parsedData.totalAmount));
  const [candidates, setCandidates] = useState<DuplicateCandidate[] | null>(null);
  const [receiptData, setReceiptData] = useState<ReceiptFormData>({
    ...initialData.parsedData,
    taxAmount: initialData.parsedData.taxAmount ?? '0',
  });
  const originalReceiptData = useMemo<ReceiptFormData>(() => ({
    ...initialData.parsedData,
    taxAmount: initialData.parsedData.taxAmount ?? '0',
  }), [initialData]);
  const originalTotalOverride = initialData.parsedData.totalAmount == null ? '' : String(initialData.parsedData.totalAmount);
  const isDirty = useMemo(() => (
    JSON.stringify(receiptData) !== JSON.stringify(originalReceiptData) || totalOverride !== originalTotalOverride
  ), [originalReceiptData, originalTotalOverride, receiptData, totalOverride]);
  const [lookup, setLookup] = useState<{ key: string; status: 'ready' | 'error'; count: number }>({ key: '', status: 'ready', count: 0 });
  const [lookupAttempt, setLookupAttempt] = useState(0);

  const categorySelectOptions = useMemo(
    () => categories.map((c) => ({ label: c.name, value: c.id })),
    [categories]
  );

  const image = useReceiptImageSourceState(initialData.imagePath);
  const imageSource = image.source;

  const calculatedTotal = useMemo(() => {
    const itemsTotal = receiptData.items.reduce((sum, item) => {
      const p = parseFloat(String(item.price)) || 0;
      const q = parseFloat(String(item.quantity)) || 0;
      return sum + p * q;
    }, 0);

    const tax = parseFloat(String(receiptData.taxAmount)) || 0;
    return Math.round(itemsTotal + tax);
  }, [receiptData.items, receiptData.taxAmount]);

  const lookupInput = useMemo(() => {
    const storeName = receiptData.storeName?.trim() ?? '';
    const storePhoneNumber = receiptData.storePhoneNumber?.trim() || null;
    const purchaseDate = receiptData.purchaseDate?.trim() ?? '';
    const totalAmount = totalOverride.trim() === '' ? calculatedTotal : Number(totalOverride);
    if (!storeName || !isValidReceiptDate(purchaseDate) || ((receiptData.totalAmount == null || !Number.isFinite(Number(receiptData.totalAmount))) && totalOverride.trim() === '') || !Number.isSafeInteger(totalAmount) || totalAmount < 0) return null;
    return { storeName, storePhoneNumber, purchaseDate, totalAmount };
  }, [receiptData.storeName, receiptData.storePhoneNumber, receiptData.purchaseDate, receiptData.totalAmount, totalOverride, calculatedTotal]);
  const lookupKey = lookupInput ? JSON.stringify(lookupInput) : '';
  const lookupCurrent = lookup.key === lookupKey;
  useEffect(() => {
    if (!lookupInput || (lookup.key === lookupKey && lookup.status === 'ready')) return undefined;
    setLookup((current) => current.key === lookupKey ? current : { key: lookupKey, status: 'error', count: 0 });
    let cancelled = false;
    const timer = setTimeout(() => {
      receiptApi.findDuplicateCandidates(lookupInput).then((result) => {
        if (!cancelled) setLookup({ key: lookupKey, status: 'ready', count: result.hasMore ? 51 : result.candidates.length });
      }).catch(() => {
        if (!cancelled) setLookup({ key: lookupKey, status: 'error', count: 0 });
      });
    }, 500);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [lookupKey, lookupAttempt, lookupInput, lookup.key, lookup.status]);
  const reviewButton = !lookupInput
    ? { pending: false, failed: false, label: '入力内容を確認' }
    : !lookupCurrent
      ? { pending: true, failed: false, label: '重複を確認中' }
      : resolveReviewButton(lookupKey, lookup);
  const lookupPending = reviewButton.pending;
  const lookupFailed = reviewButton.failed;

  const updateItem = <Key extends keyof ParsedReceiptItemInput>(index: number, key: Key, value: ParsedReceiptItemInput[Key]) => {
    setReceiptData((current) => ({
      ...current,
      items: current.items.map((item, itemIndex) => itemIndex === index
        ? { ...item, [key]: value, ...(key === 'categoryId' ? { categoryManuallySelected: true } : {}) }
        : item),
    }));
  };

  const applyCategoryToAll = (categoryId: number) => {
    setReceiptData((current) => ({
      ...current,
      items: current.items.map((item) => ({ ...item, categoryId, categoryManuallySelected: true })),
    }));
  };

  const removeItem = (index: number) => {
    const newItems = receiptData.items.filter((_, i) => i !== index);
    setReceiptData({ ...receiptData, items: newItems });
  };

  const addItem = () => {
    const newItems = [...receiptData.items, { name: '', price: 0, quantity: 1, categoryId: null }];
    setReceiptData({ ...receiptData, items: newItems });
  };

  const handleCommit = async (reviewed?: number[]) => {
    if (loading) return;
    if (!receiptData.storeName?.trim()) { showAlert('店舗名を確認してください', 'レシートの店舗名を入力してください。'); return; }
    if (!receiptData.purchaseDate?.trim()) {
      showAlert('購入日時を確認してください', 'レシートの日付を入力してください。');
      return;
    }
    if (!isValidReceiptDate(receiptData.purchaseDate)) {
      showAlert('購入日時を確認してください', '実在する日付を YYYY-MM-DD または YYYY-MM-DD HH:mm の形式で入力してください。');
      return;
    }
    if (receiptData.items.some((item) => !item.name.trim() || !String(item.price).trim() || !String(item.quantity).trim() || !Number.isFinite(Number(item.price)) || !Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0)) {
      showAlert('明細を確認してください', '商品名、単価、数量を確認してください。');
      return;
    }
    if (!String(receiptData.taxAmount).trim() || !Number.isFinite(Number(receiptData.taxAmount)) || Number(receiptData.taxAmount) < 0) {
      showAlert('外税を確認してください', '0円以上の外税を入力してください。');
      return;
    }
    if ((receiptData.totalAmount == null || !Number.isFinite(Number(receiptData.totalAmount))) && totalOverride.trim() === '') {
      showAlert('合計金額を確認してください', 'レシートの合計金額を入力してください。');
      return;
    }
    setLoading(true);
    try {
      const totalAmount = totalOverride.trim() === '' ? calculatedTotal : Number(totalOverride);
      if (!Number.isFinite(totalAmount) || !Number.isInteger(totalAmount) || totalAmount < 0) { showAlert('金額を確認してください', '正しい合計金額を入力してください。'); return; }
      if (reviewed === undefined) {
        const result = await receiptApi.findDuplicateCandidates({
          storeName: receiptData.storeName,
          storePhoneNumber: receiptData.storePhoneNumber?.trim() || null,
          purchaseDate: receiptData.purchaseDate,
          totalAmount,
        });
        if (result.hasMore) { setCandidates(null); showAlert('候補が多すぎます', '履歴で確認してください。'); return; }
        setCandidates(result.candidates);
        if (result.candidates.length) return;
      }
      const payload = {
        jobId: initialData.jobId,
        reviewedDuplicateIds: reviewed ?? [],
        parsedData: {
          ...receiptData,
          storePhoneNumber: receiptData.storePhoneNumber?.trim() || null,
          totalAmount,
          taxAmount: parseFloat(String(receiptData.taxAmount)) || 0,
          items: receiptData.items.map((item) => ({
            name: item.name,
            selectedProductTypeId: item.selectedProductTypeId,
            categoryManuallySelected: item.categoryManuallySelected,
            price: parseFloat(String(item.price)) || 0,
            quantity: parseFloat(String(item.quantity)) || 0,
            categoryId: item.categoryId ? Number(item.categoryId) : null,
          })),
        },
        imagePath: initialData.imagePath,
        validation: initialData.validation,
      };

      const res = await receiptApi.commitReceipt(payload);
      if (res.success) {
        showAlert('成功', 'レシートを保存しました。', { onOk: onSuccess });
        return;
      }
    } catch (err: unknown) {
      const apiError = getApiErrorResponseData(err);
      const message = getApiErrorMessage(err, '保存に失敗しました。');

      if (message === 'DUPLICATE') {
        setCandidates(null);
        setLookup({ key: '', status: 'ready', count: 0 });
        setLookupAttempt((value) => value + 1);
        showAlert('候補が変更されました', '登録済みのレシートをもう一度確認してください。');
        return;
      }

      console.error('Commit error:', apiError || message);
      showAlert('エラー', message || '保存に失敗しました。');
    } finally {
      setLoading(false);
    }
  };

  return {
    ...productTypeOptions,
    loading,
    isDirty,
    receiptData,
    setReceiptData,
    categorySelectOptions,
    imageSource,
    imageLoading: image.loading,
    imageAvailable: Boolean(initialData.imagePath),
    retryImage: image.retry,
    calculatedTotal,
    totalOverride,
    setTotalOverride,
    candidates,
    closeCandidates: () => setCandidates(null),
    confirmCandidates: () => { if (candidates) { const ids = candidates.map((candidate) => candidate.id); setCandidates(null); void handleCommit(ids); } },
    updateItem,
    applyCategoryToAll,
    removeItem,
    addItem,
    handleCommit,
    lookupPending,
    lookupFailed,
    showDuplicate: Boolean(lookupKey) && lookupCurrent && !lookupPending && !lookupFailed && lookup.count > 0,
    submitLabel: reviewButton.label,
    handleSubmit: () => {
      if (lookupPending) return;
      if (lookupFailed) { setLookup({ key: '', status: 'ready', count: 0 }); setLookupAttempt((value) => value + 1); return; }
      void handleCommit();
    },
  };
}

export type ReceiptScanFlow = ReturnType<typeof useReceiptScan>;
