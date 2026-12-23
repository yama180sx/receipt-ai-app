import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { AppListItem } from '../../../components/ui';
import { useThemeColors } from '../../../hooks/useThemeColors';
import { formatReceiptDateDisplay } from '../../receipt/utils/receiptDateInput';
import { useHomeScreenStyles } from '../styles/homeScreenStyles';

type LatestReceipt = {
  id: number;
  storeName?: string;
  date?: string;
  totalAmount?: number;
  items?: { id: number }[];
};

type Props = {
  loading: boolean;
  latestError: boolean;
  onRetry: () => void;
  latestReceipt: LatestReceipt | null;
  onGoToHistory: () => void;
  onGoToReceipt: (receiptId: number) => void;
};

export function HomeRecentPurchase({ loading, latestError, onRetry, latestReceipt, onGoToHistory, onGoToReceipt }: Props) {
  const styles = useHomeScreenStyles();
  const colors = useThemeColors();
  const date = latestReceipt?.date ? formatReceiptDateDisplay(latestReceipt.date) : '日付不明';
  const itemCount = latestReceipt?.items ? ` · ${latestReceipt.items.length}点` : '';

  return (
    <View style={styles.recentSection}>
      <View style={styles.sectionHeader}>
        <Text style={styles.sectionTitle} accessibilityRole="header">最近の買い物</Text>
        <TouchableOpacity onPress={onGoToHistory} accessibilityRole="button" style={styles.sectionAction}>
          <Text style={styles.sectionLink}>履歴を見る ›</Text>
        </TouchableOpacity>
      </View>
      {loading ? (
        <ActivityIndicator color={colors.link} />
      ) : latestError ? (
        <View>
          <Text style={styles.detailText}>最近の買い物を取得できませんでした。</Text>
          <AppListItem variant="nav" title="再読み込み" onPress={onRetry} style={styles.retryButton} />
        </View>
      ) : latestReceipt ? (
        <AppListItem
          variant="nav"
          onPress={() => onGoToReceipt(latestReceipt.id)}
          title={latestReceipt.storeName || '店名不明'}
          subtitle={date + itemCount}
          right={<Text style={styles.amountText}>¥{Math.round(latestReceipt.totalAmount ?? 0).toLocaleString()}</Text>}
        />
      ) : (
        <Text style={styles.detailText}>最近の買い物はありません。</Text>
      )}
    </View>
  );
}
