import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { AppListItem } from '../../../components/ui';
import { useThemeColors } from '../../../hooks/useThemeColors';
import { useHomeScreenStyles } from '../styles/homeScreenStyles';
import { formatReceiptDateDisplay } from '../../receipt/utils/receiptDateInput';

type LatestReceipt = {
  id: number;
  storeName?: string;
  date?: string;
  totalAmount?: number;
  items?: { id: number }[];
};

type Props = {
  isAdmin: boolean;
  trayItemCount: number;
  loading: boolean;
  latestError: boolean;
  onRetry: () => void;
  latestReceipts: LatestReceipt[];
  onGoToReceiptTray: () => void;
  onGoToHistory: () => void;
  onGoToReceipt: (receiptId: number) => void;
  onGoToStats: () => void;
  onGoToSettlement?: () => void;
  onGoToAdminMenu?: () => void;
  onGoToProductClassificationReview: () => void;
  onGoToProductClassificationLearningData: () => void;
};

export const HomeMenuGrid: React.FC<Props> = ({
  isAdmin,
  trayItemCount,
  loading,
  latestError,
  onRetry,
  latestReceipts,
  onGoToReceiptTray,
  onGoToHistory,
  onGoToReceipt,
  onGoToStats,
  onGoToSettlement,
  onGoToAdminMenu,
  onGoToProductClassificationReview,
  onGoToProductClassificationLearningData,
}) => {
  const homeScreenStyles = useHomeScreenStyles();
  const colors = useThemeColors();
  return (
  <>
    <View style={homeScreenStyles.section}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Text style={homeScreenStyles.sectionTitle}>最近の買い物</Text><TouchableOpacity onPress={onGoToHistory} accessibilityRole="button"><Text style={{ color: colors.link }}>履歴を見る ›</Text></TouchableOpacity></View>
      {loading ? (
        <ActivityIndicator color={colors.link} style={homeScreenStyles.loadingIndicator} />
      ) : latestError ? (
        <View style={homeScreenStyles.latestCardEmpty}>
          <Text style={homeScreenStyles.dateText}>最近の買い物を取得できませんでした。</Text>
          <AppListItem variant="nav" title="再読み込み" onPress={onRetry} style={homeScreenStyles.retryButton} />
        </View>
      ) : latestReceipts.length > 0 ? latestReceipts.map((latestReceipt) => (
        <AppListItem
          key={latestReceipt.id}
          variant="nav"
          onPress={() => onGoToReceipt(latestReceipt.id)}
          title={latestReceipt.storeName || '店名不明'}
          subtitle={
            `${latestReceipt.date ? formatReceiptDateDisplay(latestReceipt.date) : '日付不明'}${latestReceipt.items ? ` · ${latestReceipt.items.length}点` : ''}`
          }
          right={
            <Text style={homeScreenStyles.amountText}>
              ¥{Math.round(latestReceipt.totalAmount || 0).toLocaleString()}
            </Text>
          }
          style={homeScreenStyles.latestCard}
        />
      )) : (
        <View style={homeScreenStyles.latestCardEmpty}>
          <Text style={homeScreenStyles.dateText}>表示できるデータがありません</Text>
        </View>
      )}
    </View>

    <Text style={homeScreenStyles.sectionTitle}>便利な機能</Text>
    <View style={homeScreenStyles.gridContainer}>
      <AppListItem
        variant="nav"
        onPress={onGoToProductClassificationReview}
        title="商品分類を確認"
        subtitle="要確認・未分類の明細を修正"
        left={<Text style={homeScreenStyles.gridEmoji}>🏷️</Text>}
        right={<View />}
        style={homeScreenStyles.gridCard}
      />
      <AppListItem
        variant="nav"
        onPress={onGoToProductClassificationLearningData}
        title="分類学習データを管理"
        subtitle="世帯辞書・確定履歴を確認"
        left={<Text style={homeScreenStyles.gridEmoji}>🗂️</Text>}
        right={<View />}
        style={homeScreenStyles.gridCard}
      />
      <AppListItem
        variant="nav"
        onPress={onGoToReceiptTray}
        title="確認トレイ"
        subtitle={trayItemCount > 0 ? `${trayItemCount} 件の受付` : '解析状況を確認'}
        left={<Text style={homeScreenStyles.gridEmoji}>📥</Text>}
        right={
          trayItemCount > 0 ? (
            <View style={homeScreenStyles.gridCountBadge}>
              <Text style={homeScreenStyles.gridCountBadgeText}>{trayItemCount}</Text>
            </View>
          ) : (
            <View />
          )
        }
        style={homeScreenStyles.gridCard}
      />
      <AppListItem
        variant="nav"
        onPress={onGoToHistory}
        title="履歴一覧"
        left={<Text style={homeScreenStyles.gridEmoji}>📋</Text>}
        right={<View />}
        style={homeScreenStyles.gridCard}
      />
      <AppListItem
        variant="nav"
        onPress={onGoToStats}
        title="支出統計"
        left={<Text style={homeScreenStyles.gridEmoji}>📊</Text>}
        right={<View />}
        style={homeScreenStyles.gridCard}
      />
      {onGoToSettlement ? (
        <AppListItem
          variant="nav"
          onPress={onGoToSettlement}
          title="精算サマリー"
          left={<Text style={homeScreenStyles.gridEmoji}>🤝</Text>}
          right={<View />}
          style={homeScreenStyles.gridCard}
        />
      ) : null}
    </View>

    {isAdmin ? (
      <View style={homeScreenStyles.section}>
        <AppListItem
          variant="nav"
          onPress={onGoToAdminMenu}
          title="管理者メニュー"
          subtitle="マスタ管理・システム設定"
          style={homeScreenStyles.adminListItem}
          left={
            <View
              style={[
                homeScreenStyles.settingsIconWrapper,
                { backgroundColor: colors.semantic.icon.adminCard },
              ]}
            >
              <Text>🛡️</Text>
            </View>
          }
        />
      </View>
    ) : null}


  </>
  );
};
