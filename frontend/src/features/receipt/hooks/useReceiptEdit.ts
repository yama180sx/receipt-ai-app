import type { ProductClassificationCorrectionScope } from '../../../api/receiptApi';
import { useEffect, useMemo, useRef, useState } from 'react';
import { receiptApi } from '../../../api/receiptApi';
import type { FamilyMemberSummary } from '../../../api/generated';
import type { ReceiptDetail, ReceiptItemDetail } from '../../../types/receipt';
import { showAlert } from '../../../utils/alertMessage';
import { showConfirmDialog } from '../../../utils/confirmDialog';
import { getApiErrorMessage } from '../../../utils/apiError';
import { getConfirmedSplits, receiptAmountChanged, receiptItemChanged, requiresSplitReview, type SplitDrafts } from '../utils/receiptEdit';

type ProductTypeDraft = { productTypeId: number; label: string; scope: ProductClassificationCorrectionScope };

export function useReceiptEdit(receipt: ReceiptDetail | null | undefined, onSaveSuccess?: () => void) {
  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [editData, setEditData] = useState<ReceiptDetail | null>(null);
  const [original, setOriginal] = useState<ReceiptDetail | null>(null);
  const [members, setMembers] = useState<FamilyMemberSummary[]>([]);
  const [splitDrafts, setSplitDrafts] = useState<SplitDrafts>({});
  const [productTypeDrafts, setProductTypeDrafts] = useState<Record<number, ProductTypeDraft>>({});
  const [confirmed, setConfirmed] = useState<Record<number, boolean>>({});
  const nextId = useRef(-1);
  const selectedId = useRef<number | null>(null);
  selectedId.current = receipt?.id ?? null;

  useEffect(() => {
    // 一覧の再取得などで同じレシートのオブジェクトが更新されても、編集中の入力は破棄しない。
    if (isEditing && original?.id === receipt?.id) return;
    setEditData(receipt ? JSON.parse(JSON.stringify(receipt)) as ReceiptDetail : null);
    setOriginal(receipt ?? null);
    setProductTypeDrafts({});
    setIsEditing(false);
    setConfirmed({});
    // 編集開始・取消そのものでは同期せず、親から渡されるレシートが変わったときに判定する。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receipt]);

  const displayTotal = useMemo(() => {
    if (!receipt || !editData) return 0;
    if (!isEditing || !original) return receipt.totalAmount;
    if (!receiptAmountChanged(original, editData)) return original.totalAmount;
    return Math.round(editData.items.reduce((sum, item) => sum + (Number(item.price) || 0) * (Number(item.quantity) || 0), 0) + (Number(editData.taxAmount) || 0));
  }, [receipt, editData, original, isEditing]);

  const startEdit = async () => {
    if (!receipt || loading) return;
    setLoading(true);
    try {
      const latest = (await receiptApi.getReceipt(receipt.id)).data;
      const family = latest.items.some((item) => item.splits?.length) ? (await receiptApi.getFamilyMembers()).data : [];
      if (selectedId.current !== receipt.id) return;
      const copy = JSON.parse(JSON.stringify(latest)) as ReceiptDetail;
      const drafts: SplitDrafts = {};
      copy.items.forEach((item) => { drafts[item.id] = Object.fromEntries((item.splits ?? []).map((split) => [split.familyMemberId, String(split.amount)])); });
      setProductTypeDrafts({});
      setMembers(family); setOriginal(latest); setEditData(copy); setSplitDrafts(drafts); setConfirmed({}); setIsEditing(true);
    } catch (error) {
      showAlert('編集を開始できません', getApiErrorMessage(error, 'レシートまたはメンバー情報の取得に失敗しました。'));
    } finally { setLoading(false); }
  };

  const updateEditField = (key: keyof ReceiptDetail, value: ReceiptDetail[keyof ReceiptDetail] | string) => {
    setEditData((current) => current ? { ...current, [key]: value } as ReceiptDetail : current);
  };
  const updateEditItem = (index: number, key: keyof ReceiptItemDetail, value: ReceiptItemDetail[keyof ReceiptItemDetail] | string) => {
    const id = editData?.items[index]?.id;
    if (id !== undefined && (key === 'price' || key === 'quantity')) setConfirmed((current) => ({ ...current, [id]: false }));
    if (id !== undefined && key === 'price' && Number(value) < 0 && productTypeDrafts[id]) {
      setProductTypeDrafts((current) => {
        const next = { ...current };
        delete next[id];
        return next;
      });
    }
    setEditData((current) => current ? { ...current, items: current.items.map((item, i) => i === index ? { ...item, [key]: value } as ReceiptItemDetail : item) } : current);
  };
  const setProductTypeDraft = (itemId: number, draft: ProductTypeDraft) => {
    setProductTypeDrafts((current) => ({ ...current, [itemId]: draft }));
  };
  const addItem = () => {
    const id = nextId.current--;
    const item: ReceiptItemDetail = { id, name: '', price: 0, quantity: 1, categoryId: null, standardCategoryId: null, productTypeId: null, productType: null, productTypeStatus: 'unclassified', classificationSource: null, classificationConfidence: null, splits: [] };
    setEditData((current) => current ? { ...current, items: [...current.items, item] } : current);
  };
  const removeItem = (item: ReceiptItemDetail) => {
    const remove = () => setEditData((current) => current ? { ...current, items: current.items.filter((entry) => entry.id !== item.id) } : current);
    if (item.splits?.length) showConfirmDialog('按分済みの明細を削除', 'この明細の負担が精算から除かれ、精算額が変わります。削除しますか？', [
      { text: 'キャンセル', style: 'cancel' }, { text: '削除', style: 'destructive', onPress: remove },
    ]);
    else remove();
  };
  const updateSplitDraft = (itemId: number, memberId: number, value: string) => {
    setSplitDrafts((current) => ({ ...current, [itemId]: { ...current[itemId], [memberId]: value } }));
    setConfirmed((current) => ({ ...current, [itemId]: false }));
  };
  const confirmSplits = (item: ReceiptItemDetail) => {
    if (!getConfirmedSplits(item, splitDrafts)) { showAlert('負担額を確認してください', '各メンバーの負担額を0円以上の整数で入力し、合計を明細金額に合わせてください。'); return; }
    setConfirmed((current) => ({ ...current, [item.id]: true }));
  };
  const needsReview = (item: ReceiptItemDetail) => requiresSplitReview(original?.items.find((entry) => entry.id === item.id), item);
  const hasChanges = !!(isEditing && original && editData && (JSON.stringify(original) !== JSON.stringify(editData) || Object.keys(productTypeDrafts).length > 0));
  const cancelEdit = () => {
    const close = () => { setIsEditing(false); setEditData(original ? JSON.parse(JSON.stringify(original)) as ReceiptDetail : null); setConfirmed({}); };
    if (hasChanges) {
      showConfirmDialog('変更を破棄しますか？', '保存していない変更が失われます。', [
        { text: '編集を続ける', style: 'cancel' }, { text: '破棄する', style: 'destructive', onPress: close },
      ]);
    } else close();
  };

  const handleSave = async () => {
    if (!receipt || !editData || !original || loading) return;
    if (!editData.storeName.trim() || !editData.date || editData.items.some((item) => !item.name.trim() || !String(item.price).trim() || !String(item.quantity).trim() || !Number.isFinite(Number(item.price)) || !Number.isFinite(Number(item.quantity)) || Number(item.quantity) <= 0) || !String(editData.taxAmount ?? 0).trim() || !Number.isFinite(Number(editData.taxAmount ?? 0)) || Number(editData.taxAmount ?? 0) < 0) {
      showAlert('入力内容を確認してください', '店舗名、購入日時、明細の名前・金額・数量、外税を確認してください。'); return;
    }
    if (editData.items.some((item) => needsReview(item) && (!confirmed[item.id] || !getConfirmedSplits(item, splitDrafts)))) {
      showAlert('負担額を確認してください', '金額または数量を変えた按分済み明細の負担額を確認してください。'); return;
    }
    const toInput = (item: ReceiptItemDetail, before?: ReceiptItemDetail) => ({
      name: item.name.trim(),
      price: Number(item.price),
      quantity: Number(item.quantity),
      ...(before && (before.categoryId ?? null) === (item.categoryId ?? null) ? {} : { categoryId: item.categoryId ?? null }),
      productTypeId: productTypeDrafts[item.id]?.productTypeId,
    });
    const changedItems = editData.items.filter((item) => {
      const before = original.items.find((entry) => entry.id === item.id);
      return item.id > 0 && before && (receiptItemChanged(before, item) || Boolean(productTypeDrafts[item.id]));
    });
    const payload = {
      ...(editData.storeName.trim() !== original.storeName ? { storeName: editData.storeName.trim() } : {}),
      ...(editData.date !== original.date ? { date: String(editData.date) } : {}),
      ...((editData.storePhoneNumber ?? null) !== (original.storePhoneNumber ?? null) ? { storePhoneNumber: editData.storePhoneNumber ?? null } : {}),
      ...(Number(editData.taxAmount ?? 0) !== Number(original.taxAmount ?? 0) ? { taxAmount: Number(editData.taxAmount ?? 0) } : {}),
      items: changedItems.map((item) => ({ id: item.id, ...toInput(item, original.items.find((entry) => entry.id === item.id)), productTypeScope: productTypeDrafts[item.id]?.scope, ...(needsReview(item) ? { splits: getConfirmedSplits(item, splitDrafts)! } : {}) })),
      newItems: editData.items.filter((item) => item.id < 0).map((item) => toInput(item)),
      deletedItemIds: original.items.filter((item) => !editData.items.some((entry) => entry.id === item.id)).map((item) => item.id),
    };
    setLoading(true);
    try {
      const saved = (await receiptApi.updateReceipt(receipt.id, payload)).data;
      setOriginal(saved);
      setEditData(saved);
      setProductTypeDrafts({});
      showAlert('保存しました', '変更を保存しました。'); setIsEditing(false); onSaveSuccess?.();
    } catch (error) { showAlert('保存に失敗しました', getApiErrorMessage(error, '入力した内容を残しました。もう一度お試しください。')); }
    finally { setLoading(false); }
  };
  return { productTypeDrafts, setProductTypeDraft, isEditing, loading, hasChanges, editData, displayTotal, startEdit, cancelEdit, updateEditField, updateEditItem, addItem, removeItem, splitDrafts, updateSplitDraft, confirmSplits, needsReview, confirmed, members, handleSave };
}
