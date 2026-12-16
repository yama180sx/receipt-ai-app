import { useCallback, useEffect, useRef, useState } from 'react';
import { receiptApi } from '../api/receiptApi';
import { countActiveReceiptJobs } from '../utils/receiptJobDisplay';
import type { ReceiptJobListItem } from '../types/receiptJob';

type RefreshOptions = {
  userInitiated?: boolean;
  afterCurrent?: boolean;
};

/**
 * 確認トレイ用ジョブ一覧。
 * 自動ポーリングは行わず、呼び出し元が refresh のタイミングを制御する（Issue #106-0）。
 */
export function useReceiptJobs(enabled: boolean) {
  const [jobs, setJobs] = useState<ReceiptJobListItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [initialLoading, setInitialLoading] = useState(enabled);
  const [loadError, setLoadError] = useState(false);
  const inFlight = useRef<Promise<void> | null>(null);
  const generation = useRef(0);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const refresh = useCallback(
    async (options?: RefreshOptions) => {
      if (!enabledRef.current) return;
      if (inFlight.current) {
        if (!options?.afterCurrent) return;
        await inFlight.current;
        if (!enabledRef.current) return;
        return refresh(options);
      }
      const userInitiated = options?.userInitiated ?? false;
      const currentGeneration = generation.current;
      if (userInitiated) setRefreshing(true);
      const request = (async () => {
        try {
          const res = await receiptApi.listJobs();
          if (currentGeneration !== generation.current || !enabledRef.current) return;
          if (!res.success || !Array.isArray(res.data)) throw new Error('Invalid receipt job response');
          setJobs(res.data as ReceiptJobListItem[]);
          setLoadError(false);
        } catch {
          if (currentGeneration === generation.current && enabledRef.current) setLoadError(true);
        } finally {
          if (currentGeneration === generation.current && enabledRef.current) {
            setInitialLoading(false);
            if (userInitiated) setRefreshing(false);
          }
        }
      })();
      inFlight.current = request;
      await request;
      if (inFlight.current === request) inFlight.current = null;
    },
    [enabled]
  );

  /** アプリ起動（Provider 有効化）時に 1 回取得 */
  useEffect(() => {
    if (!enabled) {
      setJobs([]);
      setInitialLoading(false);
      setRefreshing(false);
      setLoadError(false);
      return;
    }
    setInitialLoading(true);
    void refresh({ afterCurrent: true });
    return () => { generation.current++; };
  }, [enabled, refresh]);

  const activeCount = countActiveReceiptJobs(jobs);

  return {
    jobs,
    activeCount,
    refreshing,
    initialLoading,
    loadError,
    refresh,
  };
}
