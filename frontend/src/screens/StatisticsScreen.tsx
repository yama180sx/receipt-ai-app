import React from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackButton, AppButton, AppSelect } from '../components/ui';
import {
  StatsLoadError,
  StatsCategoryBreakdown,
  StatsPieChart,
  StatsParetoSection,
  ProductClassificationStatsSection,
  StatsSummaryCard,
  StatsTrendSection,
  useStatsScreenStyles,
  useStatistics,
} from '../features/stats';
import { useThemeColors } from '../hooks/useThemeColors';
import { cardStyles } from '../theme/cardStyles';
import { screenLayout } from '../theme/screenLayout';
import { useThemedLayout } from '../hooks/useThemedLayout';

const trendPeriods = [
  { value: 3, label: '3か月' },
  { value: 6, label: '6か月' },
  { value: 12, label: '1年' },
  { value: 24, label: '2年' },
  { value: 36, label: '3年' },
  { value: 60, label: '5年' },
];

interface StatisticsScreenProps {
  currentMemberId: number;
  onBack: () => void;
  onGoToHistory?: (month: string) => void;
  onGoToSettlement: () => void;
}

/**
 * [Issue #67 / #71 / #100-8] 家計統計画面 — step router 相当の薄型 Screen
 */
export const StatisticsScreen: React.FC<StatisticsScreenProps> = ({ currentMemberId, onBack, onGoToHistory, onGoToSettlement }) => {
  const stats = useStatistics(currentMemberId);
  const statsScreenStyles = useStatsScreenStyles();
  const { screen } = useThemedLayout();
  const colors = useThemeColors();
  const pickerStyle = [
    statsScreenStyles.monthPickerContainer,
    stats.isWide ? statsScreenStyles.monthPickerContainerWide : statsScreenStyles.monthPickerContainerMobile,
  ];

  return (
    <SafeAreaView style={screen.container} edges={['left', 'right', 'bottom']}>
      <View style={screen.header}>
        <AppBackButton onPress={onBack} />
        <Text style={screen.headerTitle}>家計</Text>
        <View style={statsScreenStyles.headerSpacer} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={screenLayout.scrollContent}>
        <View style={statsScreenStyles.topInfo}>
          <Text style={statsScreenStyles.headerSubtitle}>世帯の支出を確認できます</Text>
          <AppButton
            title="立て替えの精算"
            variant="outline"
            size="sm"
            onPress={onGoToSettlement}
          />
          <View style={pickerStyle}>
            <AppSelect<string>
              accessibilityLabel="家計を確認する月"
              selectedValue={stats.selectedMonth}
              onValueChange={stats.setSelectedMonth}
              options={stats.monthSelectOptions}
              includePlaceholder={false}
            />
          </View>
          <View style={pickerStyle}>
            <Text style={statsScreenStyles.headerSubtitle}>月次推移の期間（表示月を含む）</Text>
            <AppSelect<number>
              accessibilityLabel="月次推移の期間"
              selectedValue={stats.trendMonths}
              onValueChange={stats.setTrendMonths}
              options={trendPeriods}
              includePlaceholder={false}
            />
          </View>
        </View>

        {stats.loading || (stats.data && stats.data.month !== stats.selectedMonth) ? (
          <ActivityIndicator
            size="large"
            color={colors.link}
            style={statsScreenStyles.loadingIndicator}
          />
        ) : (
          <View style={stats.isWide ? statsScreenStyles.dashboardGrid : undefined}>
            <View style={stats.isWide ? statsScreenStyles.leftColumn : undefined}>
              {stats.data ? <StatsSummaryCard data={stats.data} previousTotal={stats.previousTotal} /> :
                <StatsLoadError message="月の支出を取得できませんでした。" onRetry={() => void stats.fetchData()} />}
              {stats.errors.previous && stats.data ? <StatsLoadError message="前月の支出を取得できませんでした。" onRetry={() => void stats.fetchData()} /> : null}

              {stats.errors.classification ? <StatsLoadError message="商品分類の内訳を取得できませんでした。" onRetry={() => void stats.fetchData()} /> :
                <ProductClassificationStatsSection data={stats.productClassificationData} />}

              <View style={cardStyles.section}>
                <Text style={statsScreenStyles.sectionTitle}>支出内訳</Text>
                {stats.errors.monthly ? <StatsLoadError message="支出内訳を取得できませんでした。" onRetry={() => void stats.fetchData()} /> :
                  <>
                    <StatsPieChart chartData={stats.chartData} chartWidth={stats.chartWidth} />
                    {stats.data ? <StatsCategoryBreakdown items={stats.data.stats} /> : null}
                  </>}
              </View>

              {onGoToHistory ? (
                <AppButton title="この月の履歴を見る" variant="outline" size="sm" onPress={() => onGoToHistory(stats.selectedMonth)} />
              ) : null}
            </View>

            <View style={stats.isWide ? statsScreenStyles.rightColumn : undefined}>
              {stats.errors.advanced ? <StatsLoadError message="推移と費目別分析を取得できませんでした。" onRetry={() => void stats.fetchData()} /> : <>
                <StatsTrendSection trend={stats.advancedData?.trend} months={stats.trendMonths} />
                <StatsParetoSection pareto={stats.advancedData?.pareto} />
              </>}
            </View>
          </View>
        )}
      </ScrollView>

    </SafeAreaView>
  );
};
