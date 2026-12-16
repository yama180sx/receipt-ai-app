import { useFocusEffect } from 'expo-router';
import React, { useCallback } from 'react';
import { ActivityIndicator, AppState, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBackButton, AppButton } from '../components/ui';
import { ReceiptTrayPanel } from '../components/ReceiptTrayPanel';
import { useReceiptTray } from '../contexts/ReceiptTrayContext';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { typography } from '../theme/typography';
import { screenLayout } from '../theme/screenLayout';
import { useThemedLayout } from '../hooks/useThemedLayout';
import { useThemeColors } from '../hooks/useThemeColors';

type Props = {
  onBack: () => void;
};

export function ReceiptTrayScreen({ onBack }: Props) {
  const { screen } = useThemedLayout();
  const c = useThemeColors();
  const {
    trayItems,
    trayItemCount,
    activeCount,
    refreshing,
    initialLoading,
    loadError,
    refresh,
    openTrayItem,
    discardTrayItem,
    retryTrayItem,
    canOpenTrayItem,
    canDiscardTrayItem,
    canRetryTrayItem,
    retryingJobId,
  } = useReceiptTray();

  /** 画面表示中、解析が進行している間だけ状態を更新する。 */
  useFocusEffect(
    useCallback(() => {
      void refresh();
      if (!activeCount) return undefined;
      const timer = setInterval(() => {
        if (AppState.currentState === 'active') void refresh();
      }, 5000);
      return () => clearInterval(timer);
    }, [refresh, activeCount])
  );

  return (
    <SafeAreaView style={screen.container} edges={['left', 'right', 'bottom']}>
      <View style={[screen.header, styles.headerTray, { backgroundColor: c.surface }]}>
        <AppBackButton onPress={onBack} />
        <View style={styles.headerText}>
          <Text style={[styles.title, { color: c.text.main }]}>確認トレイ</Text>
          <Text style={[styles.subtitle, { color: c.text.muted }]}>
            {initialLoading ? '受付状況を確認中' : loadError ? '受付状況を取得できませんでした' : trayItemCount > 0 ? `${trayItemCount} 件の受付` : '受付中のレシートはありません'}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <AppButton
            title="状態を更新"
            variant="outline"
            size="sm"
            loading={refreshing}
            disabled={initialLoading}
            onPress={() => void refresh({ userInitiated: true, afterCurrent: true })}
          />
          {trayItemCount > 0 ? (
            <View style={styles.countBadge}>
              <Text style={styles.countBadgeText}>{trayItemCount}</Text>
            </View>
          ) : null}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={[screenLayout.scrollContent, styles.scrollContentTray]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void refresh({ userInitiated: true, afterCurrent: true })}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {loadError ? <View style={[styles.errorCard, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Text style={[styles.errorText, { color: c.semantic.deficit.text }]}>受付状況を取得できませんでした。表示中の内容は最新でない可能性があります。</Text>
          <AppButton title="再読み込み" variant="outline" size="sm" loading={refreshing} onPress={() => void refresh({ userInitiated: true, afterCurrent: true })} />
        </View> : null}
        {initialLoading && trayItems.length === 0 ? <ActivityIndicator color={colors.primary} /> : loadError && trayItems.length === 0 ? null : <ReceiptTrayPanel
          items={trayItems}
          showSectionHeaders
          onItemPress={(item) => void openTrayItem(item)}
          onItemDiscard={(item) => void discardTrayItem(item)}
          onItemRetry={(item) => void retryTrayItem(item)}
          canOpenItem={canOpenTrayItem}
          canDiscardItem={canDiscardTrayItem}
          canRetryItem={canRetryTrayItem}
          retryingJobId={retryingJobId}
          emptyTitle="確認待ちのレシートはありません"
          emptyDescription="ホームからレシートを撮影すると、解析状況がここに表示されます。"
        />}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  headerTray: {
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
  },
  headerText: { flex: 1 },
  title: { ...typography.h1, color: colors.text.main, fontSize: 22 },
  subtitle: { ...typography.caption, color: colors.text.muted, marginTop: 2 },
  countBadge: {
    minWidth: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  countBadgeText: { color: colors.text.inverse, fontWeight: '700' },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  scrollContentTray: { paddingBottom: spacing.xl },
  errorCard: { backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 12, padding: spacing.md, marginBottom: spacing.md, gap: spacing.sm, alignItems: 'flex-start' },
  errorText: { color: colors.semantic.deficit.text },
});
