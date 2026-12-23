import React from 'react';
import { Text, View } from 'react-native';
import { useThemeColors } from '../../../hooks/useThemeColors';
import { cardStyles } from '../../../theme/cardStyles';
import type { ParetoStatItem, TrendStatItem } from '../../../types/stats';
import { useStatsScreenStyles } from '../styles/statsScreenStyles';
import { MonthlyAmountBars } from '../../../components/MonthlyAmountBars';

type TrendProps = {
  trend: TrendStatItem[] | undefined;
  months: number;
};

export const StatsTrendSection: React.FC<TrendProps> = ({ trend, months }) => {
  const statsScreenStyles = useStatsScreenStyles();
  const colors = useThemeColors();
  return (
  <View style={cardStyles.section}>
    <Text style={statsScreenStyles.sectionTitle}>月次推移（表示月までの{months}か月）</Text>
    <View style={statsScreenStyles.statsCard}>
      {!trend?.length ? <Text style={statsScreenStyles.noDataText}>月次推移のデータがありません</Text> : null}
      {trend?.length ? <MonthlyAmountBars entries={trend.map((item) => ({ month: item.period, amount: item.total }))} /> : null}
      {trend?.map((t) => {
        const diff = t.prevTotal != null ? t.total - t.prevTotal : 0;
        return (
          <View key={t.period} style={statsScreenStyles.trendRow}>
            <Text style={statsScreenStyles.trendPeriod}>{t.period}</Text>
            <Text style={statsScreenStyles.trendAmount}>
              ¥{Math.round(Number(t.total) || 0).toLocaleString()}
            </Text>
            <Text
              style={[
                statsScreenStyles.trendDiff,
                { color: diff > 0 ? colors.semantic.deficit.text : colors.semantic.surplus.text },
              ]}
            >
              {t.prevTotal !== null ? `${diff > 0 ? '+' : ''}${Math.round(diff).toLocaleString()}` : '-'}
            </Text>
          </View>
        );
      })}
    </View>
  </View>
  );
};

type ParetoProps = {
  pareto: ParetoStatItem[] | undefined;
};

export const StatsParetoSection: React.FC<ParetoProps> = ({ pareto }) => {
  const statsScreenStyles = useStatsScreenStyles();
  const colors = useThemeColors();
  return (
  <View style={cardStyles.section}>
    <Text style={statsScreenStyles.sectionTitle}>費目別分析（表示月）</Text>
    <View style={statsScreenStyles.statsCard}>
      {!pareto?.length ? <Text style={statsScreenStyles.noDataText}>費目別分析のデータがありません</Text> : null}
      {pareto?.map((p, i) => (
        <View key={i} style={statsScreenStyles.paretoWrapper}>
          <View style={statsScreenStyles.paretoTextRow}>
            <Text style={statsScreenStyles.paretoName}>{p.name}</Text>
            <Text style={statsScreenStyles.paretoValue}>
              ¥{Math.round(Number(p.amount) || 0).toLocaleString()} ({p.ratio}%)
            </Text>
          </View>
          <View style={statsScreenStyles.paretoBarContainer}>
            <View
              style={[
                statsScreenStyles.paretoBar,
                {
                  width: `${p.ratio}%`,
                  backgroundColor:
                    p.cumulativeRatio <= 80
                      ? colors.primary
                      : colors.semantic.chart.barInactive,
                },
              ]}
            />
            <Text style={statsScreenStyles.cumText}>{p.cumulativeRatio}%</Text>
          </View>
        </View>
      ))}
    </View>
  </View>
  );
};
