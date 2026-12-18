import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useThemeColors } from '../hooks/useThemeColors';

type Entry = { month: string; amount: number };

/** 値を文字でも示し、負額は棒の代わりに数値で表す。 */
export function MonthlyAmountBars({ entries, decimals = 0 }: { entries: Entry[]; decimals?: number }) {
  const colors = useThemeColors();
  const max = Math.max(0, ...entries.map((entry) => entry.amount));
  return <ScrollView horizontal showsHorizontalScrollIndicator>
    <View style={{ flexDirection: 'row', gap: 8, paddingVertical: 8 }}>
      {entries.map((entry) => <View key={entry.month} style={{ width: 88, alignItems: 'center', gap: 4 }} accessible accessibilityLabel={`${entry.month}、${entry.amount.toFixed(decimals)}円`}>
        <Text style={{ color: colors.text.main }} numberOfLines={1} adjustsFontSizeToFit>¥{entry.amount.toLocaleString('ja-JP', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}</Text>
        <View style={{ height: 100, width: 30, justifyContent: 'flex-end', backgroundColor: colors.semantic.neutral.bg, borderRadius: 4, overflow: 'hidden' }}>
          <View style={{ width: '100%', height: `${max > 0 ? Math.max(0, entry.amount) / max * 100 : 0}%`, backgroundColor: colors.primary }} />
        </View>
        <Text style={{ color: colors.text.main }}>{entry.month}</Text>
      </View>)}
    </View>
  </ScrollView>;
}
