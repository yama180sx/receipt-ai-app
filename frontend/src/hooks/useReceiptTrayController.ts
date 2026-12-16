import { useCallback, useEffect, useMemo, useState } from 'react';
import { useReceiptJobs } from './useReceiptJobs';
import type { ReceiptScanInitialData } from '../types/receiptScan';
import {
  isLocalFailedReceiptJob,
  type LocalFailedReceiptJob,
  type ReceiptJobListItem,
  type ReceiptTrayItem,
} from '../types/receiptJob';
import { showAlert } from '../utils/alertMessage';
import { getApiErrorMessage, getApiErrorStatus } from '../utils/apiError';
import { showConfirmDialog } from '../utils/confirmDialog';
import { discardReceiptJob, fetchReceiptScanInitialData, retryReceiptJob } from '../utils/receiptJobActions';
import {
  countReceiptTrayItems,
  resolveReceiptTrayItemDisplay,
  sortReceiptTrayItems,
} from '../utils/receiptJobDisplay';

export type ReceiptTrayContextValue = {
  jobs: ReceiptJobListItem[];
  activeCount: number;
  refreshing: boolean;
  initialLoading: boolean;
  loadError: boolean;
  refresh: (options?: { userInitiated?: boolean; afterCurrent?: boolean }) => Promise<void>;
  trayItems: ReceiptTrayItem[];
  trayItemCount: number;
  localFailedJobs: LocalFailedReceiptJob[];
  addLocalFailedJob: (reason: string) => void;
  openTrayItem: (item: ReceiptTrayItem) => Promise<void>;
  discardTrayItem: (item: ReceiptTrayItem) => Promise<void>;
  retryTrayItem: (item: ReceiptTrayItem) => Promise<void>;
  canOpenTrayItem: (item: ReceiptTrayItem) => boolean;
  canDiscardTrayItem: (item: ReceiptTrayItem) => boolean;
  canRetryTrayItem: (item: ReceiptTrayItem) => boolean;
  retryingJobId: string | null;
};

type UseReceiptTrayControllerOptions = {
  enabled: boolean;
  onOpenScan: (data: ReceiptScanInitialData) => void;
  onRegisterRefresh?: (refresh: (options?: { userInitiated?: boolean }) => Promise<void>) => void;
};

export function useReceiptTrayController({
  enabled,
  onOpenScan,
  onRegisterRefresh,
}: UseReceiptTrayControllerOptions): ReceiptTrayContextValue {
  const { jobs, activeCount, refreshing, initialLoading, loadError, refresh } = useReceiptJobs(enabled);
  const [localFailedJobs, setLocalFailedJobs] = useState<LocalFailedReceiptJob[]>([]);
  const [retryingJobId, setRetryingJobId] = useState<string | null>(null);

  const addLocalFailedJob = useCallback((reason: string) => {
    setLocalFailedJobs((prev) => [
      {
        id: `local-failed-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        state: 'failed',
        createdAt: Date.now(),
        failedReason: reason,
        localOnly: true,
      },
      ...prev,
    ]);
  }, []);

  const trayItems = useMemo(
    () => sortReceiptTrayItems([...jobs, ...localFailedJobs]),
    [jobs, localFailedJobs]
  );

  const trayItemCount = countReceiptTrayItems(trayItems);

  useEffect(() => {
    onRegisterRefresh?.(refresh);
  }, [onRegisterRefresh, refresh]);

  const canOpenTrayItem = useCallback((item: ReceiptTrayItem): boolean => {
    if (isLocalFailedReceiptJob(item)) return false;
    const display = resolveReceiptTrayItemDisplay(item);
    return !display.isActive && display.kind !== 'failed';
  }, []);

  const canDiscardTrayItem = useCallback((_item: ReceiptTrayItem): boolean => true, []);
  const canRetryTrayItem = useCallback((item: ReceiptTrayItem): boolean =>
    !isLocalFailedReceiptJob(item) && item.state === 'failed' && item.retry?.eligible === true,
  []);

  const proceedOpenTrayItem = useCallback(
    async (item: ReceiptJobListItem) => {
      try {
        const scanData = await fetchReceiptScanInitialData(item.id);
        if (!scanData) {
          showAlert('利用できません', '解析結果を取得できませんでした。一覧を更新して再度お試しください。');
          await refresh({ afterCurrent: true });
          return;
        }

        onOpenScan({
          ...scanData,
          duplicateSuspected: scanData.duplicateSuspected ?? item.duplicateSuspected,
          existingReceiptId: scanData.existingReceiptId ?? item.existingReceiptId ?? null,
          warnedDuplicateFromTray: Boolean(scanData.duplicateSuspected ?? item.duplicateSuspected),
        });
      } catch (error) {
        showAlert('解析結果を開けません', getApiErrorMessage(error, '一覧を更新してもう一度お試しください。'));
      }
    },
    [onOpenScan, refresh]
  );

  const openTrayItem = useCallback(
    async (item: ReceiptTrayItem) => {
      if (isLocalFailedReceiptJob(item)) return;

      const display = resolveReceiptTrayItemDisplay(item);
      if (display.isActive) {
        showAlert('解析中', '解析が完了するまでお待ちください。');
        return;
      }

      if (display.kind === 'failed') {
        showAlert('解析失敗', item.failedReason || 'このレシートは確認できません。破棄して再度撮影してください。');
        return;
      }

      if (item.duplicateSuspected) {
        showConfirmDialog(
          '同じレシートかもしれません',
          '似た内容のレシートが登録されています。内容を確認しますか？',
          [
            { text: 'キャンセル', style: 'cancel' },
            {
              text: '確認する',
              onPress: () => proceedOpenTrayItem(item),
            },
          ]
        );
        return;
      }

      await proceedOpenTrayItem(item);
    },
    [proceedOpenTrayItem]
  );

  const discardTrayItem = useCallback(
    async (item: ReceiptTrayItem) => {
      const runDiscard = async () => {
        if (isLocalFailedReceiptJob(item)) {
          setLocalFailedJobs((prev) => prev.filter((job) => job.id !== item.id));
          return;
        }

        try {
          await discardReceiptJob(item.id);
          await refresh({ afterCurrent: true });
        } catch (error) {
          showAlert('破棄できません', getApiErrorMessage(error, '一覧を更新してもう一度お試しください。'));
        }
      };

      showConfirmDialog('破棄の確認', 'この受付項目を破棄しますか？', [
        { text: 'キャンセル', style: 'cancel' },
        { text: '破棄', style: 'destructive', onPress: runDiscard },
      ]);
    },
    [refresh]
  );

  const retryTrayItem = useCallback(async (item: ReceiptTrayItem) => {
    if (!canRetryTrayItem(item) || retryingJobId) return;
    setRetryingJobId(item.id);
    try {
      await retryReceiptJob(item.id);
      showAlert('再実行を開始しました', '同じレシート画像を解析キューへ再投入しました。');
      await refresh({ afterCurrent: true });
    } catch (error) {
      const maintenance = getApiErrorStatus(error) === 503;
      showAlert(
        maintenance ? '解析基盤を更新中' : '再実行できません',
        getApiErrorMessage(error, '元画像が見つからないか、再実行できない状態です。再撮影してください。')
      );
      await refresh({ afterCurrent: true });
    } finally {
      setRetryingJobId(null);
    }
  }, [canRetryTrayItem, refresh, retryingJobId]);

  return {
    jobs,
    activeCount,
    refreshing,
    initialLoading,
    loadError,
    refresh,
    trayItems,
    trayItemCount,
    localFailedJobs,
    addLocalFailedJob,
    openTrayItem,
    discardTrayItem,
    retryTrayItem,
    canOpenTrayItem,
    canDiscardTrayItem,
    canRetryTrayItem,
    retryingJobId,
  };
}
