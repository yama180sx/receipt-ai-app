import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useAvailableReceiptMonths } from '../../../hooks/useAvailableReceiptMonths';
import { statsApi } from '../../../api/statsApi';
import { getCurrentYearMonth } from '../../../utils/monthSelectOptions';
import { getApiErrorStatus, showApiErrorAlert } from '../../../utils/apiError';
import { showAlert } from '../../../utils/alertMessage';
import { showConfirmDialog } from '../../../utils/confirmDialog';
import { BUTTON_LABELS } from '../../../constants/buttonLabels';
import {
  isTransferFormValid,
  validateSettlementTransferForm,
  type TransferFormErrors,
} from '../utils/settlementTransferForm';
import { parsePositiveYenAmount } from '../../../utils/parsePositiveYenAmount';
import type {
  SettlementMemberSummary,
  SettlementTransfer,
} from '../../../types/settlement';

export function useSettlementSummary() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const requestId = useRef(0);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentYearMonth);
  const [summaryData, setSummaryData] = useState<SettlementMemberSummary[]>([]);
  const [transferList, setTransferList] = useState<SettlementTransfer[]>([]);
  const [cancellingTransferId, setCancellingTransferId] = useState<number | null>(null);

  const [isTransferModalVisible, setTransferModalVisible] = useState(false);
  const [transferFrom, setTransferFrom] = useState<number | null>(null);
  const [transferTo, setTransferTo] = useState<number | null>(null);
  const [transferAmount, setTransferAmount] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const cancellingRef = useRef(false);
  const [transferResultUnknown, setTransferResultUnknown] = useState(false);
  const [transferFieldErrors, setTransferFieldErrors] = useState<TransferFormErrors>({});

  const months = useAvailableReceiptMonths(6, selectedMonth);
  const changeMonth = useCallback((month: string) => {
    if (month === selectedMonth || isSubmitting || cancellingTransferId !== null) return;
    requestId.current++;
    setLoading(true);
    setSelectedMonth(month);
  }, [selectedMonth, isSubmitting, cancellingTransferId]);

  const memberSelectOptions = useMemo(
    () =>
      summaryData.map((m) => ({
        label: m.name,
        value: m.memberId,
      })),
    [summaryData]
  );

  const memberNameById = useMemo(() => {
    const map = new Map<number, string>();
    summaryData.forEach((m) => map.set(m.memberId, m.name));
    return map;
  }, [summaryData]);

  const sortedTransfers = useMemo(
    () =>
      [...transferList].sort(
        (a, b) =>
          new Date(b.settledAt).getTime() - new Date(a.settledAt).getTime()
      ),
    [transferList]
  );

  const loadSettlementData = useCallback(async (options?: { silent?: boolean }) => {
    const id = ++requestId.current;
    try {
      if (!options?.silent) {
        setLoading(true);
      }
      const res = await statsApi.getSettlementStatus(selectedMonth);
      if (id !== requestId.current) return;
      if (res.success) {
        setSummaryData(res.data?.members ?? []);
        setTransferList(res.data?.transfers ?? []);
        setLoadError(false);
      } else setLoadError(true);
    } catch (err) {
      if (id === requestId.current) setLoadError(true);
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, [selectedMonth]);

  useEffect(() => {
    void loadSettlementData();
    return () => { requestId.current++; };
  }, [loadSettlementData]);

  const openTransferModal = useCallback(() => {
    setTransferFieldErrors({});
    setTransferResultUnknown(false);
    setTransferModalVisible(true);
  }, []);

  const closeTransferModal = useCallback(() => {
    if (isSubmitting) return;
    setTransferModalVisible(false);
    setTransferFrom(null);
    setTransferTo(null);
    setTransferAmount('');
    setTransferFieldErrors({});
  }, [isSubmitting]);

  const handleTransferSubmit = useCallback(async () => {
    if (submittingRef.current || isSubmitting || transferResultUnknown) return;
    const errors = validateSettlementTransferForm({
      transferFrom,
      transferTo,
      transferAmount,
    });
    setTransferFieldErrors(errors);
    if (!isTransferFormValid(errors)) {
      return;
    }

    const amountNum = parsePositiveYenAmount(transferAmount);
    if (amountNum === null) {
      return;
    }

    submittingRef.current = true;
    setIsSubmitting(true);
    try {
      const res = await statsApi.addSettlementTransfer({
        month: selectedMonth,
        fromMemberId: transferFrom!,
        toMemberId: transferTo!,
        amount: amountNum,
      });
      if (res.success) {
        showAlert('成功', '送金記録を登録しました。');
        setTransferModalVisible(false);
        setTransferFrom(null);
        setTransferTo(null);
        setTransferAmount('');
        setTransferFieldErrors({});
        await loadSettlementData();
      }
    } catch (err) {
      const status = getApiErrorStatus(err);
      if (status === undefined || status >= 500) {
        setTransferResultUnknown(true);
        showAlert('登録結果を確認してください', '通信などの問題で登録結果を確認できませんでした。二重登録を避けるため、再度保存する前に画面を閉じて送金履歴を確認してください。');
        await loadSettlementData({ silent: true });
      } else {
        showApiErrorAlert('登録できませんでした', err, '入力内容を確認してください。');
      }
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }, [
    loadSettlementData,
    isSubmitting,
    selectedMonth,
    transferAmount,
    transferFrom,
    transferTo,
    transferResultUnknown,
  ]);

  const executeCancelTransfer = useCallback(
    async (transfer: SettlementTransfer) => {
      if (cancellingRef.current) return;
      const fromName =
        memberNameById.get(transfer.fromMemberId) ??
        `ID:${transfer.fromMemberId}`;
      const toName =
        memberNameById.get(transfer.toMemberId) ?? `ID:${transfer.toMemberId}`;

      cancellingRef.current = true;
      setCancellingTransferId(transfer.id);
      try {
        const res = await statsApi.deleteSettlementTransfer(transfer.id);
        if (res.success) {
          showAlert('完了', '送金記録を取り消しました。');
          await loadSettlementData({ silent: true });
        }
      } catch (err) {
        showApiErrorAlert(
          'エラー',
          err,
          `${fromName} → ${toName} ¥${transfer.amount.toLocaleString()} の取消に失敗しました。`
        );
      } finally {
        cancellingRef.current = false;
        setCancellingTransferId(null);
      }
    },
    [loadSettlementData, memberNameById]
  );

  const handleCancelTransfer = useCallback(
    (transfer: SettlementTransfer) => {
      const fromName =
        memberNameById.get(transfer.fromMemberId) ??
        `ID:${transfer.fromMemberId}`;
      const toName =
        memberNameById.get(transfer.toMemberId) ?? `ID:${transfer.toMemberId}`;

      showConfirmDialog(
        '送金記録の取消',
        `${fromName} → ${toName}\n¥${transfer.amount.toLocaleString()}\n\nこの送金記録を取り消しますか？精算残額が更新されます。`,
        [
          { text: BUTTON_LABELS.cancel, style: 'cancel' },
          {
            text: BUTTON_LABELS.cancelTransfer,
            style: 'destructive',
            onPress: () => void executeCancelTransfer(transfer),
          },
        ]
      );
    },
    [executeCancelTransfer, memberNameById]
  );

  return {
    loading,
    loadError,
    retryLoad: loadSettlementData,
    selectedMonth,
    setSelectedMonth: changeMonth,
    summaryData,
    months,
    memberSelectOptions,
    memberNameById,
    sortedTransfers,
    cancellingTransferId,
    isTransferModalVisible,
    transferFrom,
    setTransferFrom,
    transferTo,
    setTransferTo,
    transferAmount,
    setTransferAmount,
    transferFieldErrors,
    setTransferFieldErrors,
    isSubmitting,
    transferResultUnknown,
    hasTransferChanges: isTransferModalVisible && (transferFrom !== null || transferTo !== null || transferAmount !== ''),
    openTransferModal,
    closeTransferModal,
    handleTransferSubmit,
    handleCancelTransfer,
  };
}
