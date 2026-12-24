import { useState, useEffect, useCallback, useRef } from 'react';
import { receiptApi, statsApi } from '../../../api';
import { getCurrentYearMonth } from '../../../utils/monthSelectOptions';
import { previousYearMonth } from '../../stats/utils/monthComparison';

export function useHomeDashboard() {
  const [latestReceipt, setLatestReceipt] = useState<{
    id: number;
    storeName?: string;
    date?: string;
    totalAmount?: number;
    items?: { id: number }[];
  } | null>(null);
  const [monthlyTotal, setMonthlyTotal] = useState<number | null>(null);
  const [previousTotal, setPreviousTotal] = useState<number | null>(null);
  const [latestError, setLatestError] = useState(false);
  const [monthlyError, setMonthlyError] = useState(false);
  const [loading, setLoading] = useState(true);
  const requestId = useRef(0);

  const fetchData = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true);
    setLatestError(false);
    setMonthlyError(false);
    const month = getCurrentYearMonth();
    const [latestRes, statsRes, previousRes] = await Promise.allSettled([
      receiptApi.listReceipts({ limit: 1 }),
      statsApi.getMonthlyStats(month),
      statsApi.getMonthlyStats(previousYearMonth(month)),
    ]);
    if (id !== requestId.current) return;
    if (latestRes.status === 'fulfilled' && latestRes.value.success) {
      setLatestReceipt(latestRes.value.data.items[0] ?? null);
    } else setLatestError(true);
    if (statsRes.status === 'fulfilled' && statsRes.value.success) {
      setMonthlyTotal(Math.round(statsRes.value.data.totalAmount ?? 0));
    } else setMonthlyError(true);
    setPreviousTotal(previousRes.status === 'fulfilled' && previousRes.value.success ? Math.round(previousRes.value.data.totalAmount ?? 0) : null);
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchData();
    return () => { requestId.current++; };
  }, [fetchData]);

  return { latestReceipt, monthlyTotal, previousTotal, loading, latestError, monthlyError, refresh: fetchData };
}
