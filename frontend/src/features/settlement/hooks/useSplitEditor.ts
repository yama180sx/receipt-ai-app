import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { receiptApi } from '../../../api/receiptApi';
import { showApiErrorAlert } from '../../../utils/apiError';
import { showAlert } from '../../../utils/alertMessage';
import {
  buildItemSplitSavePayload,
  calcItemTotal,
  deriveInitialActiveMembers,
} from '../../../domain/settlement';
import {
  addMemberToAllItems,
  applyCascadePercentToItems,
  buildInitialSplits,
  calcReceiptTotalAmount,
  getNegativeItemMemberIds,
  getSplitEditableItems,
  parseNonNegativeInt,
  parsePercentInt,
  removeMemberFromAllItems,
  splitAmountEqually,
  sumMemberAmountsAcrossItems,
  updateItemAmount,
  updateItemPercent,
} from '../utils/splitEditorMutations';
import type {
  FamilyMemberSummary,
  ReceiptForSplitEditor,
} from '../../../types/settlement';

export function useSplitEditor(
  receipt: ReceiptForSplitEditor,
  onBack: () => void
) {
  const [allMembers, setAllMembers] = useState<FamilyMemberSummary[]>([]);
  const [activeMembers, setActiveMembers] = useState<FamilyMemberSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  const [initialState, setInitialState] = useState('');
  const [editSplits, setEditSplits] = useState<
    Record<number, Record<number, number>>
  >({});

  const memberIds = useMemo(
    () => activeMembers.map((m) => m.id),
    [activeMembers]
  );
  const remainderMemberId = activeMembers[0]?.id;
  const negativeItemMemberIds = useMemo(() => getNegativeItemMemberIds(receipt), [receipt]);
  const hasNegativeItems = useMemo(() => receipt.items.some((item) => calcItemTotal(item) < 0), [receipt.items]);

  const init = useCallback(async () => {
      setLoading(true);
      setLoadError(false);
      try {
        const res = await receiptApi.getFamilyMembers();
        if (res.success) {
          setAllMembers(res.data);
          const initialActive = deriveInitialActiveMembers(res.data, receipt);
          const initialSplits = buildInitialSplits(receipt, initialActive);
          setActiveMembers(initialActive);
          setEditSplits(initialSplits);
          setInitialState(JSON.stringify({ members: initialActive.map((member) => member.id), splits: initialSplits }));
        } else setLoadError(true);
      } catch (err) {
        setLoadError(true);
      } finally {
        setLoading(false);
      }
  }, [receipt]);

  useEffect(() => {
    void init();
  }, [init]);

  const receiptTotalAmount = useMemo(
    () => calcReceiptTotalAmount(receipt.items),
    [receipt.items]
  );

  const getMemberTotalAmount = useCallback(
    (memberId: number) =>
      sumMemberAmountsAcrossItems(receipt.items, editSplits, memberId),
    [editSplits, receipt.items]
  );

  const addMember = useCallback(
    (memberId: number) => {
      if (activeMembers.find((m) => m.id === memberId)) return;
      const memberToAdd = allMembers.find((m) => m.id === memberId);
      if (!memberToAdd) return;

      setActiveMembers((prev) => [...prev, memberToAdd]);
      setEditSplits((prev) => addMemberToAllItems(prev, memberId));
    },
    [activeMembers, allMembers]
  );

  const removeMember = useCallback(
    (memberId: number) => {
      if (activeMembers.length <= 1) {
        showAlert('エラー', '対象者は最低1人必要です。');
        return;
      }
      if (negativeItemMemberIds.has(memberId)) {
        showAlert('対象者を変更できません', '値引きなどの負担があるメンバーは、対象者から外せません。');
        return;
      }
      setActiveMembers((prev) => prev.filter((m) => m.id !== memberId));
      setEditSplits((prev) => removeMemberFromAllItems(prev, memberId));
    },
    [activeMembers.length, negativeItemMemberIds]
  );

  const handleAmountChange = useCallback(
    (itemId: number, memberId: number, value: string, itemTotal: number) => {
      if (itemTotal < 0) return;
      setEditSplits((prev) => ({
        ...prev,
        [itemId]: updateItemAmount(
          prev[itemId] ?? {},
          memberId,
          value,
          itemTotal,
          remainderMemberId,
          memberIds
        ),
      }));
    },
    [memberIds, remainderMemberId]
  );

  const handlePercentChange = useCallback(
    (itemId: number, memberId: number, value: string, itemTotal: number) => {
      if (itemTotal < 0) return;
      setEditSplits((prev) => ({
        ...prev,
        [itemId]: updateItemPercent(
          prev[itemId] ?? {},
          memberId,
          value,
          itemTotal,
          remainderMemberId,
          memberIds
        ),
      }));
    },
    [memberIds, remainderMemberId]
  );

  const splitItemEqually = useCallback(
    (itemId: number, itemTotal: number) => {
      if (memberIds.length === 0 || itemTotal < 0) return;
      setEditSplits((prev) => ({
        ...prev,
        [itemId]: splitAmountEqually(itemTotal, memberIds),
      }));
    },
    [memberIds]
  );

  const applyCascadePercent = useCallback(
    (memberId: number, percent: number) => {
      if (!remainderMemberId) return;
      setEditSplits((prev) =>
        applyCascadePercentToItems(
          prev,
          receipt.items,
          memberId,
          percent,
          remainderMemberId,
          memberIds
        )
      );
    },
    [memberIds, receipt.items, remainderMemberId]
  );

  const handleTotalAmountChange = useCallback(
    (memberId: number, value: string) => {
      if (hasNegativeItems) return;
      const valToSet = parseNonNegativeInt(value, receiptTotalAmount);
      const percent =
        receiptTotalAmount > 0 ? (valToSet / receiptTotalAmount) * 100 : 0;
      applyCascadePercent(memberId, percent);
    },
    [applyCascadePercent, receiptTotalAmount, hasNegativeItems]
  );

  const handleTotalPercentChange = useCallback(
    (memberId: number, value: string) => {
      if (hasNegativeItems) return;
      applyCascadePercent(memberId, parsePercentInt(value));
    },
    [applyCascadePercent, hasNegativeItems]
  );

  const splitWholeReceiptEqually = useCallback(() => {
    getSplitEditableItems(receipt.items).forEach((item) => {
      splitItemEqually(item.id, calcItemTotal(item));
    });
  }, [receipt.items, splitItemEqually]);

  const handleSave = useCallback(async () => {
    if (savingRef.current) return;
    if (activeMembers.length === 0) {
      showAlert('エラー', '対象者を1人以上選択してください。');
      return;
    }

    const editableItems = getSplitEditableItems(receipt.items);
    if (editableItems.length === 0) {
      showAlert('按分対象がありません', '値引きなど負額の明細は、現在の負担を維持します。');
      return;
    }

    const saveRemainderMemberId = activeMembers[0].id;
    savingRef.current = true;
    setSaving(true);
    try {
      const items = editableItems.map((item) => {
        const amounts = editSplits[item.id] ?? {};
        const payloadSplits = buildItemSplitSavePayload(
          activeMembers,
          amounts,
          saveRemainderMemberId
        );
        return { itemId: item.id, splits: payloadSplits };
      });

      await receiptApi.saveReceiptSplits(receipt.id, items);
      showAlert('保存完了', '割り勘設定を保存しました。', { onOk: onBack });
    } catch (err) {
      showApiErrorAlert('エラー', err, '保存に失敗しました。');
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [activeMembers, editSplits, onBack, receipt.items]);

  const inactiveMembers = useMemo(
    () => allMembers.filter((am) => !activeMembers.find((m) => m.id === am.id)),
    [activeMembers, allMembers]
  );

  return {
    loading,
    loadError,
    retryLoad: init,
    saving,
    hasChanges: !!initialState && initialState !== JSON.stringify({ members: memberIds, splits: editSplits }),
    activeMembers,
    inactiveMembers,
    editSplits,
    receiptTotalAmount,
    hasNegativeItems,
    addMember,
    removeMember,
    handleAmountChange,
    handlePercentChange,
    splitItemEqually,
    handleTotalAmountChange,
    handleTotalPercentChange,
    splitWholeReceiptEqually,
    getMemberTotalAmount,
    handleSave,
  };
}
