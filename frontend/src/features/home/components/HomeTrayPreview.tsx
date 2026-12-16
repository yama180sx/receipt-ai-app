import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { AppButton } from '../../../components/ui';
import { useThemeColors } from '../../../hooks/useThemeColors';
import { ReceiptTrayPanel } from '../../../components/ReceiptTrayPanel';
import type { ReceiptTrayItem } from '../../../types/receiptJob';
import { useHomeScreenStyles } from '../styles/homeScreenStyles';

const HOME_TRAY_PREVIEW_LIMIT = 2;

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
  return (
  <View style={homeScreenStyles.traySection}>
    <View style={homeScreenStyles.traySectionHeader}>
      <Text style={homeScreenStyles.sectionTitle}>確認トレイ</Text>
      {trayItemCount > 0 ? (
        <TouchableOpacity onPress={onGoToReceiptTray} accessibilityRole="button" accessibilityLabel="確認トレイをすべて見る">
          <Text style={homeScreenStyles.trayOpenLink}>すべて見る</Text>
        </TouchableOpacity>
      ) : null}
    </View>
    {loadError ? <View style={homeScreenStyles.trayError}>
      <Text style={homeScreenStyles.dateText}>受付状況を取得できませんでした。表示は最新でない可能性があります。</Text>
      <AppButton title="再読み込み" variant="outline" size="sm" onPress={onRefresh} />
    </View> : null}
    {initialLoading && trayItems.length === 0 ? <ActivityIndicator color={colors.link} /> : loadError && trayItems.length === 0 ? null : <ReceiptTrayPanel
      items={trayItems}
      maxItems={HOME_TRAY_PREVIEW_LIMIT}
      showSectionHeaders={trayItemCount > 0}
      onOpenFullTray={onGoToReceiptTray}
      onItemPress={onItemPress}
      onItemDiscard={onItemDiscard}
      onItemRetry={onItemRetry}
      canOpenItem={canOpenItem}
      canDiscardItem={canDiscardItem}
      canRetryItem={canRetryItem}
      retryingJobId={retryingJobId}
      emptyTitle="確認待ちのレシートはありません"
      emptyDescription="撮影したレシートの解析状況がここに表示されます。"
    />}
  </View>
  );
};
