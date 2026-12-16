import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { PieChart } from 'react-native-chart-kit';
import { useThemedLayout } from '../../../hooks/useThemedLayout';
import type { StatsChartSlice } from '../hooks/useStatistics';
import { useStatsScreenStyles } from '../styles/statsScreenStyles';

type Props = {
  chartData: StatsChartSlice[];
  chartWidth: number;
};

export const StatsPieChart: React.FC<Props> = ({ chartData, chartWidth }) => {
  const statsScreenStyles = useStatsScreenStyles();
  const { cards } = useThemedLayout();
  const [availableWidth, setAvailableWidth] = useState(0);
  return (
  <View style={cards.chartCard} onLayout={(event) => setAvailableWidth(event.nativeEvent.layout.width)}>
    {chartData.length > 0 ? (
      <PieChart
        data={chartData}
        width={Math.max(1, Math.min(chartWidth, availableWidth > 0 ? availableWidth - 32 : chartWidth))}
        height={220}
        chartConfig={{ color: (opacity = 1) => `rgba(0, 0, 0, ${opacity})` }}
        accessor="population"
        backgroundColor="transparent"
        paddingLeft="15"
        absolute
      />
    ) : (
      <Text style={statsScreenStyles.noDataText}>カテゴリー別データがありません</Text>
    )}
  </View>
  );
};
