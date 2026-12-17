import { useThemeColors } from '../hooks/useThemeColors';
import { useThemedStyles } from '../hooks/useThemedStyles';
import { useThemedLayout } from '../hooks/useThemedLayout';
import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { AppBackButton, AppButton } from '../components/ui';
import { useAdminStats } from '../features/admin';
import { spacing } from '../theme/spacing';
import { borderRadius } from '../theme/radii';
import { shadows } from '../theme/shadows';
import { cardStyles } from '../theme/cardStyles';
import { screenLayout } from '../theme/screenLayout';
import { MonthlyAmountBars } from '../components/MonthlyAmountBars';

interface AdminStatsScreenProps {
  onBack: () => void;
}

export const AdminStatsScreen: React.FC<AdminStatsScreenProps> = ({ onBack }) => {
  const { colors, styles } = useThemedStyles(createStyles);
  const { screen, table: tableStyles } = useThemedLayout();
  const stats = useAdminStats();

  if (stats.loading) {
    return (
      <View style={[screen.container, styles.loadingContainer]}>
        <ActivityIndicator size="large" color={colors.link} />
      </View>
    );
  }

  return (
    <View style={[screen.container, styles.containerAdmin]}>
      <View style={[screen.header, styles.headerAdmin]}>
        <AppBackButton onPress={onBack} />
        <Text style={screen.headerTitle}>AIコスト統計</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={[screenLayout.scrollContent, styles.content]}>
        {stats.errorMessage ? (
          <View style={styles.errorContainer}>
            <Text style={styles.errorTitle}>AIコスト統計を取得できませんでした</Text>
            <Text style={styles.errorSubText}>{stats.errorMessage}</Text>
            <AppButton title="再読み込み" variant="outline" onPress={() => void stats.fetchStats()} style={styles.retry} />
          </View>
        ) : (
          <>
            <View style={[cardStyles.summaryCard, styles.primarySummaryCard]}>
              <Text style={styles.summaryLabel}>累計利用コスト (概算)</Text>
              <Text style={styles.summaryAmount}>¥{stats.totalCost.toFixed(2)}</Text>
              <Text style={styles.summaryNote}>※サーバーで計算した概算額です。</Text>
            </View>

            {stats.monthlyCosts.length ? <View style={[cardStyles.section, { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 12, padding: spacing.md }]}>
              <Text style={[styles.errorTitle, { color: colors.text.main }]}>月ごとの利用額（概算）</Text>
              <MonthlyAmountBars entries={stats.monthlyCosts} decimals={2} />
            </View> : null}

            <View style={cardStyles.section}>
              <View style={tableStyles.wrapper}>
                <View style={[tableStyles.row, tableStyles.headerRow]}>
                  <Text style={[tableStyles.cell, styles.colMonth, tableStyles.headerText]}>年月</Text>
                  <Text style={[tableStyles.cell, styles.colTokens, tableStyles.headerText]}>In / Out (Tokens)</Text>
                  <Text style={[tableStyles.cell, styles.colCost, tableStyles.headerText]}>概算(円)</Text>
                </View>

                {stats.stats.length === 0 ? (
                  <View style={[tableStyles.row, styles.emptyRow]}>
                    <Text style={[tableStyles.cell, tableStyles.bodyText]}>データがありません</Text>
                  </View>
                ) : (
                  stats.stats.map((item, index) => (
                    <View key={`${item.month}-${item.modelId}-${index}`} style={tableStyles.row}>
                      <View style={[tableStyles.cell, styles.colMonth]}>
                        <Text style={tableStyles.bodyText}>{item.month}</Text>
                        <Text style={styles.cellSubText} numberOfLines={1}>{item.modelId}</Text>
                      </View>
                      <View style={[tableStyles.cell, styles.colTokens]}>
                        <Text style={tableStyles.bodyText}>{item.totalPromptTokens.toLocaleString()}</Text>
                        <Text style={styles.cellSubText}>{item.totalCandidatesTokens.toLocaleString()}</Text>
                      </View>
                      <Text style={[tableStyles.cell, styles.colCost, tableStyles.bodyText, tableStyles.boldText]}>
                        ¥{item.estimatedCostJpy.toFixed(2)}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            </View>
          </>
        )}
      </ScrollView>
    </View>
  );
};

const createStyles = (colors: ReturnType<typeof useThemeColors>) => {
  const adm = colors.semantic.admin;
  return StyleSheet.create({
  containerAdmin: { backgroundColor: adm.background },
  loadingContainer: { justifyContent: 'center', alignItems: 'center' },
  headerAdmin: { backgroundColor: adm.surface, borderBottomColor: adm.border },
  content: { paddingBottom: 40 },
  errorContainer: {
    backgroundColor: adm.errorBg,
    padding: spacing.md,
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: adm.errorBorder,
    marginTop: spacing.sm,
  },
  errorTitle: {
    color: adm.errorText,
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 6,
  },
  errorSubText: {
    color: adm.errorText,
    fontSize: 14,
  },
  retry: { alignSelf: 'flex-start', marginTop: spacing.sm },
  primarySummaryCard: {
    backgroundColor: colors.primary,
    alignItems: 'flex-start',
    ...shadows.md,
  },
  summaryLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 14, marginBottom: spacing.sm },
  summaryAmount: { color: colors.text.inverse, fontSize: 36, fontWeight: 'bold' },
  summaryNote: { color: 'rgba(255,255,255,0.6)', fontSize: 12, marginTop: spacing.sm },
  colMonth: { flex: 1.5 },
  colTokens: { flex: 2 },
  colCost: { flex: 1.5, textAlign: 'right' },
  cellSubText: { fontSize: 12, color: colors.text.muted, marginTop: 4 },
  emptyRow: { justifyContent: 'center', paddingVertical: spacing.lg },
});
};
