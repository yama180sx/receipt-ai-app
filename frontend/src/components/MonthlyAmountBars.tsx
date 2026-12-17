import React from 'react';
import { Text, View } from 'react-native';
import { useThemeColors } from '../hooks/useThemeColors';

type Entry = { month: string; amount: number };

/** 値を文字でも示し、負額は棒の代わりに数値で表す。 */
export function MonthlyAmountBars({ entries, decimals = 0 }: { entries: Entry[]; decimals?: number }) {
  const colors = useThemeColors();
  const max = Math.max(0, ...entries.map((entry) => entry.amount));
  return <View style={{ gap: 8 }}>
    {entries.map((entry) => <View key={entry.month} accessibilityLabel={`${entry.month}、${entry.amount.toFixed(decimals)}円`}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ color: colors.text.main }}>{entry.month}</Text>
        <Text style={{ color: colors.text.main }}>¥{entry.amount.toLocaleString('ja-JP', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</Text>
      </View>
      <View style={{ height: 8, backgroundColor: colors.semantic.neutral.bg, borderRadius: 4, overflow: 'hidden' }}>
        <View style={{ height: 8, width: `${max > 0 ? Math.max(0, entry.amount) / max * 100 : 0}%`, backgroundColor: colors.primary }} />
      </View>
    </View>)}
  </View>;
}
