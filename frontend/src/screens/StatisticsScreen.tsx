import React from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackButton, AppButton, AppModal, AppSelect } from '../components/ui';
import { ReceiptDetailComponent } from '../components/ReceiptDetailComponent';
import {
  StatsLatestReceiptPreview,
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
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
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
  const { guard, guardNavigation, onEditStateChange } = useUnsavedChangesGuard();
  const { screen } = useThemedLayout();
  const colors = useThemeColors();

  return (
    <SafeAreaView style={screen.container} edges={['left', 'right', 'bottom']}>
      <View style={screen.header}>
        <AppBackButton onPress={() => guardNavigation(onBack)} />
        <Text style={screen.headerTitle}>家計</Text>
        <View style={statsScreenStyles.headerSpacer} />
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={screenLayout.scrollContent}>
        <View style={statsScreenStyles.topInfo}>
          <Text style={statsScreenStyles.headerSubtitle}>世帯の支出を確認できます</Text>
          <AppButton
            title="精算サマリー"
            variant="outline"
            size="sm"
            onPress={() => guardNavigation(onGoToSettlement)}
          />
          <View
            style={[
              statsScreenStyles.monthPickerContainer,
              stats.isWide
                ? statsScreenStyles.monthPickerContainerWide
                : statsScreenStyles.monthPickerContainerMobile,
            ]}
          >
            <AppSelect<string>
              accessibilityLabel="家計を確認する月"
              selectedValue={stats.selectedMonth}
              onValueChange={(value) => { if (value !== stats.selectedMonth) guard(() => { stats.setMainModalVisible(false); stats.setSelectedMonth(value); }); }}
              options={stats.monthSelectOptions}
              includePlaceholder={false}
            />
          </View>
          <View style={statsScreenStyles.monthPickerContainer}>
            <Text style={statsScreenStyles.headerSubtitle}>月次推移の期間（表示月を含む）</Text>
            <AppSelect<number>
              accessibilityLabel="月次推移の期間"
              selectedValue={stats.trendMonths}
              onValueChange={(value) => { if (value !== stats.trendMonths) guard(() => stats.setTrendMonths(value)); }}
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

              <View style={cardStyles.section}>
                <Text style={statsScreenStyles.sectionTitle}>最近の買い物</Text>
                {onGoToHistory ? <AppButton title="この月の履歴を見る" variant="outline" size="sm" onPress={() => guardNavigation(() => onGoToHistory(stats.selectedMonth))} /> : null}
                {stats.errors.monthly ? <StatsLoadError message="最近の買い物を取得できませんでした。" onRetry={() => void stats.fetchData()} /> : <StatsLatestReceiptPreview
                  receipt={stats.data?.latestReceipt}
                  imageSource={stats.latestReceiptImage.source}
                  imageLoading={stats.latestReceiptImage.loading}
                  onRetryImage={stats.latestReceiptImage.retry}
                  onPress={() => stats.setMainModalVisible(true)}
                />}
                {stats.errors.categories ? <StatsLoadError message="カテゴリ一覧を取得できませんでした。" onRetry={() => void stats.fetchData()} /> : null}
              </View>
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

      <AppModal
        visible={stats.isMainModalVisible}
        onRequestClose={() => guard(() => stats.setMainModalVisible(false))}
        variant="sheet"
        sheetPresentation={stats.isWide ? 'wide' : 'fullscreen'}
        title="解析レシート詳細"
      >
        {stats.isMainModalVisible && (
          <ReceiptDetailComponent
            receipt={stats.data?.latestReceipt}
            categories={stats.allCategories}
            onCategoryChange={stats.handleCategoryChange}
            baseUrl={stats.BASE_URL}
            fullWidth={true}
            onSaveSuccess={stats.fetchData}
            onEditStateChange={onEditStateChange}
          />
        )}
      </AppModal>
    </SafeAreaView>
  );
};
