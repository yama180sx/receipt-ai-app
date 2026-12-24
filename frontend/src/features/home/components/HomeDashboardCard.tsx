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

export function HomeDashboardCard({ monthlyTotal, previousTotal, loading, error, onRetry, onGoToStats }: Props) {
  const styles = useHomeScreenStyles();
  const comparison = monthlyTotal !== null && previousTotal !== null ? compareMonthlyTotals(monthlyTotal, previousTotal) : null;

  return (
    <>
      <View style={[styles.header, isDevAppEnv() && styles.headerDev]}>
        <Text style={styles.headerSubtitle}>{getAppDisplayName()}</Text>
        <Text style={styles.headerTitle} accessibilityRole="header">今月の買い物</Text>
        <Text style={styles.headerSubtitle}>家族みんなの記録がまとまっています</Text>
      </View>

      <View style={styles.summaryCard}>
        <Text style={styles.summaryLabel}>今月の支出</Text>
        {loading ? (
          <Text style={styles.detailText}>読み込み中…</Text>
        ) : error ? (
          <View>
            <Text style={styles.detailText}>今月の支出を取得できませんでした。</Text>
            <AppButton title="再読み込み" onPress={onRetry} variant="outline" size="sm" style={styles.retryButton} />
          </View>
        ) : (
          <View style={styles.summaryAmountRow}>
            <Text style={styles.summarySymbol}>¥</Text>
            <Text style={styles.summaryAmount}>{(monthlyTotal ?? 0).toLocaleString()}</Text>
          </View>
        )}
        <View style={styles.summaryFooter}>
          {!loading && !error && monthlyTotal !== null ? comparison ? (
            <Text style={styles.detailText}>
              前月比 {comparison.difference > 0 ? '+' : comparison.difference < 0 ? '−' : ''}¥{Math.abs(comparison.difference).toLocaleString()}
              {comparison.percentage === null ? '（前月が0円以下のため割合なし）' : `（${comparison.percentage > 0 ? '+' : ''}${comparison.percentage}%）`}
            </Text>
          ) : (
            <View>
              <Text style={styles.detailText}>前月の支出を取得できませんでした。</Text>
              <AppButton title="再読み込み" onPress={onRetry} variant="outline" size="sm" style={styles.retryButton} />
            </View>
          ) : null}
          <AppButton
            title="家計を見る ›"
            onPress={onGoToStats}
            variant="outline"
            size="sm"
            style={styles.summaryLinkButton}
            textStyle={styles.sectionLink}
          />
        </View>
      </View>
    </>
  );
}
