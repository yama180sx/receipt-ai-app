import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { AppButton } from '../../../components/ui';
import { useThemeColors } from '../../../hooks/useThemeColors';
import { ReceiptTrayPanel } from '../../../components/ReceiptTrayPanel';
import type { ReceiptTrayItem } from '../../../types/receiptJob';
import { resolveReceiptTrayItemDisplay } from '../../../utils/receiptJobDisplay';
import { useHomeScreenStyles } from '../styles/homeScreenStyles';

type Props = {
  trayItems: ReceiptTrayItem[];
  trayItemCount: number;
  initialLoading: boolean;
  loadError: boolean;
  onRefresh: () => void;
  onGoToReceiptTray: () => void;
  onItemPress: (item: ReceiptTrayItem) => void;
  onItemDiscard: (item: ReceiptTrayItem) => void;
  onItemRetry: (item: ReceiptTrayItem) => void;
  canOpenItem: (item: ReceiptTrayItem) => boolean;
  canDiscardItem: (item: ReceiptTrayItem) => boolean;
  canRetryItem: (item: ReceiptTrayItem) => boolean;
  retryingJobId: string | null;
};

export const HomeTrayPreview: React.FC<Props> = ({
  trayItems,
  trayItemCount,
  initialLoading,
  loadError,
  onRefresh,
  onGoToReceiptTray,
  onItemPress,
  onItemDiscard,
  onItemRetry,
  canOpenItem,
  canDiscardItem,
  canRetryItem,
  retryingJobId,
}) => {
  const homeScreenStyles = useHomeScreenStyles();
  const colors = useThemeColors();
  if (!initialLoading && !loadError && trayItems.length === 0) {
    return (
      <View style={homeScreenStyles.traySection}>
        <Text style={homeScreenStyles.detailText}>確認が必要なレシートはありません。</Text>
      </View>
    );
  }

  const itemToReview = trayItems.find((item) => !resolveReceiptTrayItemDisplay(item).isActive);
  const previewItem = itemToReview ?? trayItems[0];

  return (
    <View style={homeScreenStyles.traySection}>
      <View style={homeScreenStyles.sectionHeader}>
        <Text style={homeScreenStyles.sectionTitle} accessibilityRole="header">
          {itemToReview ? 'あなたの確認が必要です' : 'レシートの状況'}
        </Text>
        {trayItemCount > 0 ? (
          <TouchableOpacity
            onPress={onGoToReceiptTray}
            accessibilityRole="button"
            accessibilityLabel={`確認トレイを開く、${trayItemCount}件`}
            style={homeScreenStyles.sectionAction}
          >
            <Text style={homeScreenStyles.sectionLink}>{trayItemCount}件を見る ›</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      {loadError ? (
        <View style={homeScreenStyles.trayError}>
          <Text style={homeScreenStyles.detailText}>受付状況を取得できませんでした。表示は最新でない可能性があります。</Text>
          <AppButton title="再読み込み" variant="outline" size="sm" onPress={onRefresh} />
        </View>
      ) : null}
      {initialLoading && trayItems.length === 0 ? <ActivityIndicator color={colors.link} /> : null}
      {previewItem ? (
        <ReceiptTrayPanel
          items={[previewItem]}
          showSectionHeaders={false}
          onItemPress={onItemPress}
          onItemDiscard={onItemDiscard}
          onItemRetry={onItemRetry}
          canOpenItem={canOpenItem}
          canDiscardItem={canDiscardItem}
          canRetryItem={canRetryItem}
          retryingJobId={retryingJobId}
        />
      ) : null}
    </View>
  );
};
