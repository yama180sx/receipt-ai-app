import { useMemo } from 'react';
import { receiptApi } from '../api/receiptApi';
import { getRecentYearMonths } from '../utils/monthSelectOptions';
import { useRouteData } from './useRouteData';

async function loadReceiptMonths() {
  return (await receiptApi.listReceiptMonths()).data;
}

export function useAvailableReceiptMonths(recentCount: number, selectedMonth: string) {
  const { data } = useRouteData(loadReceiptMonths);
  return useMemo(() => {
    const months = new Set([...getRecentYearMonths(recentCount), ...(data ?? [])]);
    if (selectedMonth) months.add(selectedMonth);
    return [...months].sort().reverse();
  }, [data, recentCount, selectedMonth]);
}
