import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useAvailableReceiptMonths } from '../../../hooks/useAvailableReceiptMonths';
import { useWindowDimensions } from 'react-native';
import { statsApi } from '../../../api';
import { useIsWideLayout } from '../../../hooks/useIsWideLayout';
import {
  mapAdvancedStatsResponse,
  mapMonthlyStatsResponse,
} from '../../../mappers/statsMapper';
import { useThemeColors } from '../../../hooks/useThemeColors';
import type {
  AdvancedStatsViewModel,
  MonthlyStatsViewModel,
} from '../../../types/stats';
import type { ProductClassificationStatsData } from '../../../api/generated';
import { getCurrentYearMonth, useMonthSelectOptions } from '../../../utils/monthSelectOptions';
import { previousYearMonth } from '../utils/monthComparison';

export type StatsChartSlice = {
  name: string;
  population: number;
  color: string;
  legendFontColor: string;
  legendFontSize: number;
};

export function useStatistics(currentMemberId: number) {
  const colors = useThemeColors();
  const { width: windowWidth } = useWindowDimensions();
  const isWide = useIsWideLayout();

  const [loading, setLoading] = useState(true);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentYearMonth);
  const [trendMonths, setTrendMonths] = useState(6);
  const [data, setData] = useState<MonthlyStatsViewModel | null>(null);
  const [previousTotal, setPreviousTotal] = useState<number | null>(null);
  const [errors, setErrors] = useState({ monthly: false, previous: false, advanced: false, classification: false });
  const requestId = useRef(0);
  const [advancedData, setAdvancedData] = useState<AdvancedStatsViewModel | null>(null);
  const [productClassificationData, setProductClassificationData] = useState<ProductClassificationStatsData | null>(null);


  const monthOptions = useAvailableReceiptMonths(12, selectedMonth);
  const monthSelectOptions = useMonthSelectOptions(monthOptions, isWide);

  const fetchData = useCallback(async () => {
    if (!currentMemberId) return;
    const id = ++requestId.current;
    setLoading(true);
    const [statsRes, previousRes, advRes, classificationRes] = await Promise.allSettled([
        statsApi.getMonthlyStats(selectedMonth),
        statsApi.getMonthlyStats(previousYearMonth(selectedMonth)),
        statsApi.getAdvancedStats({ month: selectedMonth, months: trendMonths }),
        statsApi.getProductClassificationStats(selectedMonth),
    ]);
    if (id !== requestId.current) return;
    const monthly = statsRes.status === 'fulfilled' && statsRes.value.success ? mapMonthlyStatsResponse(statsRes.value.data, selectedMonth) : null;
    const previous = previousRes.status === 'fulfilled' && previousRes.value.success ? mapMonthlyStatsResponse(previousRes.value.data, previousYearMonth(selectedMonth)) : null;
    const advanced = advRes.status === 'fulfilled' && advRes.value.success ? mapAdvancedStatsResponse(advRes.value.data) : null;
    const classification = classificationRes.status === 'fulfilled' && classificationRes.value.success ? classificationRes.value.data : null;
    setData(monthly);
    setPreviousTotal(previous?.totalAmount ?? null);
    setAdvancedData(advanced);
    setProductClassificationData(classification);
    setErrors({ monthly: monthly === null, previous: previous === null, advanced: advanced === null, classification: classification === null });
    setLoading(false);
  }, [selectedMonth, trendMonths, currentMemberId]);

  useEffect(() => {
    void fetchData();
    return () => { requestId.current++; };
  }, [fetchData]);

  const chartData = useMemo((): StatsChartSlice[] => {
    if (!data?.stats || !Array.isArray(data.stats)) return [];
    return data.stats
      .map((s) => {
        const val = Math.round(Number(s.totalAmount) || 0);
        return {
          name: s.categoryName || '未分類',
          population: val,
          color: s.color || colors.secondary,
          legendFontColor: colors.text.main,
          legendFontSize: 12,
        };
      })
      .filter((s) => s.population > 0);
  }, [data?.stats, colors]);

  const chartWidth = isWide ? 400 : windowWidth - 60;

  return {
    loading,
    data,
    previousTotal,
    errors,
    advancedData,
    productClassificationData,
    selectedMonth,
    setSelectedMonth,
    monthSelectOptions,
    trendMonths,
    setTrendMonths,
    chartData,
    chartWidth,
    isWide,
    fetchData,
  };
}

export type StatisticsFlow = ReturnType<typeof useStatistics>;
