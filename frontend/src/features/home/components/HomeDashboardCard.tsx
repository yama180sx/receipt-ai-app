import React from 'react';
import { Text, View } from 'react-native';
import { AppButton } from '../../../components/ui';
import { getAppDisplayName, isDevAppEnv } from '../../../config/appEnv';
import { useHomeScreenStyles } from '../styles/homeScreenStyles';
import { compareMonthlyTotals } from '../../stats/utils/monthComparison';

type Props = {
  monthlyTotal: number | null;
  previousTotal: number | null;
  loading: boolean;
  error: boolean;
  onRetry: () => void;
  onGoToStats: () => void;
};

export const HomeDashboardCard: React.FC<Props> = ({ monthlyTotal, previousTotal, loading, error, onRetry, onGoToStats }) => {
  const homeScreenStyles = useHomeScreenStyles();
  const comparison = monthlyTotal !== null && previousTotal !== null ? compareMonthlyTotals(monthlyTotal, previousTotal) : null;
  return (
  <>
    <View style={[homeScreenStyles.header, isDevAppEnv() && homeScreenStyles.headerDev]}>
      <Text style={homeScreenStyles.headerSubtitle}>{getAppDisplayName()}</Text>
      <Text style={homeScreenStyles.headerTitle}>今月の買い物</Text>
      <Text style={homeScreenStyles.headerSubtitle}>家族みんなの記録がまとまっています</Text>
    </View>

    <View style={homeScreenStyles.summaryCard}>
      <Text style={homeScreenStyles.summaryLabel}>今月の支出</Text>
      {loading ? <Text style={homeScreenStyles.summaryStatus}>読み込み中…</Text> : error ? (
        <View>
          <Text style={homeScreenStyles.summaryStatus}>今月の支出を取得できませんでした。</Text>
          <AppButton title="再読み込み" onPress={onRetry} variant="outline" size="sm" style={homeScreenStyles.retryButton} />
        </View>
      ) : (
        <View style={homeScreenStyles.summaryAmountRow}>
          <Text style={homeScreenStyles.summarySymbol}>¥</Text>
          <Text style={homeScreenStyles.summaryAmount}>{(monthlyTotal ?? 0).toLocaleString()}</Text>
        </View>
      )}
      {!loading && !error && monthlyTotal !== null ? comparison ? <Text style={homeScreenStyles.summaryStatus}>前月比 {comparison.difference > 0 ? '+' : comparison.difference < 0 ? '−' : ''}¥{Math.abs(comparison.difference).toLocaleString()}{comparison.percentage === null ? '（前月が0円以下のため割合なし）' : `（${comparison.percentage > 0 ? '+' : ''}${comparison.percentage}%）`}</Text> : <View><Text style={homeScreenStyles.summaryStatus}>前月の支出を取得できませんでした。</Text><AppButton title="再読み込み" onPress={onRetry} variant="outline" size="sm" style={homeScreenStyles.retryButton} /></View> : null}
      <View style={homeScreenStyles.summaryDivider} />
      <AppButton
        title="家計を見る ›"
        onPress={onGoToStats}
        variant="outline"
        size="sm"
        style={homeScreenStyles.summaryLinkButton}
        textStyle={homeScreenStyles.summaryLinkText}
      />
    </View>
  </>
  );
};
