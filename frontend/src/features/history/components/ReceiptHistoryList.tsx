import React from 'react';
import { ActivityIndicator, SectionList, Text, TouchableOpacity, View } from 'react-native';
import { AppButton } from '../../../components/ui';
import { useThemeColors } from '../../../hooks/useThemeColors';
import type { ReceiptDetail } from '../../../types/receipt';
import { groupReceiptHistory } from '../utils/groupReceiptHistory';
import { useReceiptHistoryStyles } from '../styles/receiptHistoryStyles';
import type { FamilyMemberSummary } from '../../../types/settlement';
import { receiptHistoryMeta } from '../utils/receiptHistoryMeta';

type ReceiptHistoryListProps = {
  receipts: ReceiptDetail[];
  members: FamilyMemberSummary[];
  summary?: { receiptCount: number; totalAmount: number };
  selectedReceiptId?: number;
  isWide: boolean;
  loading: boolean;
  loadingMore: boolean;
  hasNext: boolean;
  listError: boolean;
  loadMoreError: boolean;
  onSelectReceipt: (receipt: ReceiptDetail) => void;
  onLoadMore: () => void;
  onRetry: () => void;
  onCapture?: () => void;
};

export function ReceiptHistoryList({
  receipts,
  members,
  summary,
  selectedReceiptId,
  isWide,
  loading,
  loadingMore,
  hasNext,
  listError,
  loadMoreError,
  onSelectReceipt,
  onLoadMore,
  onRetry,
  onCapture,
}: ReceiptHistoryListProps) {
  const styles = useReceiptHistoryStyles();
  const themeColors = useThemeColors();
  if (loading) {
    return (
      <View style={styles.centerLoading}>
        <ActivityIndicator size="large" color={themeColors.link} />
      </View>
    );
  }

  return (
    <SectionList
      sections={groupReceiptHistory(receipts)}
      keyExtractor={(item) => item.id.toString()}
      stickySectionHeadersEnabled={false}
      renderSectionHeader={({ section }) => <Text style={styles.dayHeading}>{section.title}（表示中 {section.data.length}件）</Text>}
      renderItem={({ item }) => {
        const isSelected = selectedReceiptId === item.id;
        const displayAmount = Math.round(item.totalAmount || 0);

        return (
          <TouchableOpacity
            style={[styles.listCardExtra, isSelected && isWide && styles.activeCard]}
            onPress={() => onSelectReceipt(item)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityState={{ selected: isSelected && isWide }}
          >
            <View style={styles.cardHeader}>
              <View style={styles.storeInfo}>
                <Text style={[styles.store, isSelected && isWide && { color: themeColors.link }]} numberOfLines={1}>
                  {item.storeName || '店名不明'}
                </Text>
                <Text style={styles.itemCountText}>{receiptHistoryMeta(item.date, item.memberId, members, item.items?.length ?? 0)}</Text>
              </View>
              <Text style={styles.amount}>¥{displayAmount.toLocaleString()}</Text>
            </View>
          </TouchableOpacity>
        );
      }}
      contentContainerStyle={styles.list}
      ListHeaderComponent={listError ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>履歴を取得できませんでした。</Text>
          <AppButton title="再読み込み" variant="outline" size="sm" onPress={onRetry} />
        </View>
      ) : summary ? (
        <View style={styles.summary}>
          <Text style={styles.summaryLabel}>絞り込み結果</Text>
          <Text style={styles.summaryAmount}>¥{Math.round(summary.totalAmount).toLocaleString()}</Text>
          <Text style={styles.summaryLabel}>レシート {summary.receiptCount.toLocaleString()}件</Text>
        </View>
      ) : undefined}
      ListEmptyComponent={!listError ? <View><Text style={styles.empty}>条件に該当する履歴がありません</Text>{onCapture ? <AppButton title="レシートを撮影" variant="outline" onPress={onCapture} /> : null}</View> : undefined}
      ListFooterComponent={hasNext ? (
        <View style={styles.loadMoreContainer}>
          {loadMoreError ? <Text style={styles.errorText}>続きを取得できませんでした。</Text> : null}
          <TouchableOpacity
            style={[styles.loadMoreButton, loadingMore && styles.loadMoreButtonDisabled]}
            onPress={onLoadMore}
            disabled={loadingMore}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            {loadingMore ? (
              <ActivityIndicator size="small" color={themeColors.link} />
            ) : (
              <Text style={styles.loadMoreText}>{loadMoreError ? 'もう一度読み込む' : 'さらに読み込む'}</Text>
            )}
          </TouchableOpacity>
        </View>
      ) : undefined}
      initialNumToRender={15}
    />
  );
}
