import { useProductTypes } from '../../../hooks/useProductTypes';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { receiptApi } from '../../../api/receiptApi';
import { showAlert } from '../../../utils/alertMessage';
import { getApiErrorMessage } from '../../../utils/apiError';
import { isValidReceiptDate } from '../../receipt/utils/receiptReviewButton';
import type { FamilyMemberSummary } from '../../../api/generated';
import { useAppSessionContext } from '../../app/contexts/AppSessionContext';

export type ManualReceiptItem = {
  name: string;
  price: string;
  quantity: string;
  categoryId: number | null;
  productTypeId?: number;
};

const emptyItem = (): ManualReceiptItem => ({ name: '', price: '', quantity: '1', categoryId: null });
const today = () => { const date = new Date(); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; };

export function useManualReceipt(onSaved: () => void) {
  const productTypeOptions = useProductTypes();
  const { currentMemberId, categories } = useAppSessionContext();
  const [members, setMembers] = useState<FamilyMemberSummary[]>([]);
  const [memberId, setMemberId] = useState<number | null>(currentMemberId);
  const [storeName, setStoreName] = useState('');
  const [storePhoneNumber, setStorePhoneNumber] = useState('');
  const initialDate = useRef(today()).current;
  const [date, setDate] = useState(initialDate);
  const [items, setItems] = useState<ManualReceiptItem[]>([emptyItem()]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [memberLoadError, setMemberLoadError] = useState(false);
  const savingRef = useRef(false);

  const loadMembers = useCallback(async () => {
      setIsLoading(true);
      try {
        const response = await receiptApi.getFamilyMembers();
        if (response.success) setMembers(response.data);
        setMemberLoadError(false);
      } catch {
        setMemberLoadError(true);
      } finally {
        setIsLoading(false);
      }
  }, []);
  useEffect(() => { void loadMembers(); }, [loadMembers]);

  const categoryOptions = useMemo(
    () => categories.map((category) => ({ label: category.name, value: category.id })),
    [categories]
  );
  const total = useMemo(
    () => items.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0), 0),
    [items]
  );
  const isDirty = useMemo(() => (
    memberId !== currentMemberId || storeName !== '' || storePhoneNumber !== '' || date !== initialDate ||
    items.length !== 1 || items[0]?.name !== '' || items[0]?.price !== '' ||
    items[0]?.quantity !== '1' || items[0]?.categoryId !== null || items[0]?.productTypeId !== undefined
  ), [currentMemberId, date, initialDate, items, memberId, storeName, storePhoneNumber]);

  const updateItem = useCallback(<Key extends keyof ManualReceiptItem>(index: number, key: Key, value: ManualReceiptItem[Key]) => {
    setItems((current) => current.map((item, itemIndex) => (
      itemIndex === index ? { ...item, [key]: value } : item
    )));
  }, []);
  const addItem = useCallback(() => setItems((current) => [...current, emptyItem()]), []);
  const removeItem = useCallback((index: number) => {
    setItems((current) => current.length > 1 ? current.filter((_, itemIndex) => itemIndex !== index) : current);
  }, []);

  const save = useCallback(async () => {
    if (savingRef.current || memberLoadError) return;
    if (!memberId || !storeName.trim() || !isValidReceiptDate(date.trim()) || items.some((item) => !item.name.trim() || !item.price.trim() || !item.quantity.trim() || !Number.isFinite(Number(item.price)) || !Number.isFinite(Number(item.quantity)) || Number(item.price) < 0 || Number(item.quantity) <= 0)) {
      showAlert('入力内容を確認', '登録先、店舗名、購入日、商品名、金額、数量を入力してください。');
      return;
    }
    savingRef.current = true; setIsSaving(true);
    try {
      await receiptApi.createManualReceipt({
        memberId,
        storeName: storeName.trim(),
        storePhoneNumber: storePhoneNumber.trim() || null,
        date: date.trim(),
        items: items.map((item) => ({
          name: item.name.trim(), price: Number(item.price), quantity: Number(item.quantity), categoryId: item.categoryId, productTypeId: item.productTypeId,
        })),
      });
      showAlert('登録しました', '手入力のレシートを保存しました。履歴で登録先メンバーを選ぶと確認できます。');
      onSaved();
    } catch (error) {
      showAlert('登録できませんでした', getApiErrorMessage(error, '入力内容を残しました。通信を確認してもう一度お試しください。'));
    } finally {
      savingRef.current = false; setIsSaving(false);
    }
  }, [date, items, memberId, memberLoadError, onSaved, storeName, storePhoneNumber]);

  return { ...productTypeOptions, members, memberId, setMemberId, storeName, setStoreName, storePhoneNumber, setStorePhoneNumber, date, setDate, items, isLoading, isSaving, isDirty, total, categoryOptions, updateItem, addItem, removeItem, save, memberLoadError, loadMembers };
}
