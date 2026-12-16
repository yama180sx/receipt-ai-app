import React from 'react';
import { Text, View } from 'react-native';
import type { MonthlyStatItem } from '../../../types/stats';
import { useThemeColors } from '../../../hooks/useThemeColors';
import { useStatsScreenStyles } from '../styles/statsScreenStyles';

export function StatsCategoryBreakdown({ items }: { items: MonthlyStatItem[] }) {
  const styles = useStatsScreenStyles();
  const colors = useThemeColors();
  if (!items.length) return null;
  const positiveTotal = items.reduce((sum, item) => sum + Math.max(item.totalAmount, 0), 0);
  return (
    <View style={styles.statsCard}>
      <Text style={styles.breakdownHint}>割合は正額のカテゴリ合計を基準にしています</Text>
      {items.map((item, index) => {
        const ratio = positiveTotal > 0 && item.totalAmount > 0 ? item.totalAmount / positiveTotal * 100 : 0;
        return (
          <View key={`${item.categoryId ?? 'none'}-${index}`} style={styles.breakdownRow}>
            <View style={styles.paretoTextRow}>
              <Text style={styles.breakdownName}>{item.categoryName}</Text>
              <Text style={styles.breakdownAmount}>¥{Math.round(item.totalAmount).toLocaleString()}</Text>
            </View>
            <View style={styles.breakdownTrack}>
              <View style={[styles.breakdownBar, { width: `${ratio}%`, backgroundColor: item.color || colors.primary }]} />
            </View>
            <Text style={styles.breakdownHint}>{item.totalAmount > 0 ? `${ratio.toFixed(1)}%` : '割合の対象外'}</Text>
          </View>
        );
      })}
    </View>
  );
}
