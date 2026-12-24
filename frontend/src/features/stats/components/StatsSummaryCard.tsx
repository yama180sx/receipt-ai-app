import React from 'react';
import { Text, View } from 'react-native';
import { useThemeColors } from '../../../hooks/useThemeColors';
import { useThemedLayout } from '../../../hooks/useThemedLayout';
import type { MonthlyStatsViewModel } from '../../../types/stats';
import { useStatsScreenStyles } from '../styles/statsScreenStyles';
import { compareMonthlyTotals } from '../utils/monthComparison';

type Props = {
  data: MonthlyStatsViewModel;
  previousTotal: number | null;
};

export const StatsSummaryCard: React.FC<Props> = ({ data, previousTotal }) => {
  const statsScreenStyles = useStatsScreenStyles();
  const colors = useThemeColors();
  const { cards } = useThemedLayout();
  const comparison = previousTotal === null ? null : compareMonthlyTotals(data.totalAmount, previousTotal);
  return (
  <View style={[cards.summaryCard, statsScreenStyles.summaryCard]}>
    <Text style={statsScreenStyles.summaryLabel}>選択した月の支出（税込）</Text>
    <Text style={statsScreenStyles.totalValue}>
      ¥{Math.round(data.totalAmount).toLocaleString()}
    </Text>
    {data.receiptCount !== null ? <Text style={statsScreenStyles.comparisonLabel}>レシート {data.receiptCount.toLocaleString()}件</Text> : null}
    <View style={statsScreenStyles.comparisonRow}>
      <Text style={statsScreenStyles.comparisonLabel}>前月比:</Text>
      {comparison ? <Text
        style={[
          statsScreenStyles.diffValue,
          { color: comparison.difference > 0 ? colors.semantic.deficit.text : comparison.difference < 0 ? colors.semantic.surplus.text : colors.text.muted },
        ]}
      >
        {comparison.difference > 0 ? '+' : comparison.difference < 0 ? '−' : ''}¥
        {Math.abs(Math.round(comparison.difference)).toLocaleString()}
        {comparison.percentage === null ? '（前月が0円以下のため割合なし）' : `（${comparison.percentage > 0 ? '+' : ''}${comparison.percentage}%）`}
      </Text> : <Text style={statsScreenStyles.noDataText}>前月の支出を取得できませんでした</Text>}
    </View>
  </View>
  );
};
