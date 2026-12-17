import React, { useEffect, useRef } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppButton, AppModal } from '../components/ui';
import { ReceiptImageCropModal } from '../components/ReceiptImageCropModal';
import { useReceiptTray } from '../contexts/ReceiptTrayContext';
import {
  HomeCaptureButton,
  HomeDashboardCard,
  HomeMenuGrid,
  HomeTrayPreview,
  useHomeScreenStyles,
  useHomeDashboard,
  useReceiptUpload,
} from '../features/home';
import type { ReceiptScanInitialData } from '../types/receiptScan';
import { useIsWideLayout } from '../hooks/useIsWideLayout';

interface HomeScreenProps {
  onAnalysisReady: (data: ReceiptScanInitialData) => void;
  onGoToHistory: () => void;
  onGoToReceipt: (receiptId: number) => void;
  onGoToStats: () => void;
  onGoToReceiptTray: () => void;
  onGoToSettlement?: () => void;
  onGoToAdminMenu?: () => void;
  onGoToProductClassificationReview: () => void;
  onGoToProductClassificationLearningData: () => void;
  currentMemberId: number;
  userRole?: string | null;
  captureRequest?: string;
}

/** [Issue #100-9] ホーム画面 — View は features/home/components へ分離 */
export const HomeScreen: React.FC<HomeScreenProps> = ({
  onAnalysisReady: _onAnalysisReady,
  onGoToHistory,
  onGoToReceipt,
  onGoToStats,
  onGoToReceiptTray,
  onGoToSettlement,
  onGoToAdminMenu,
  onGoToProductClassificationReview,
  onGoToProductClassificationLearningData,
  currentMemberId,
  userRole,
  captureRequest,
}) => {
  const homeScreenStyles = useHomeScreenStyles();
  const isWide = useIsWideLayout({ breakpoint: 1050 });
  const tray = useReceiptTray();
  const { latestReceipts, monthlyTotal, previousTotal, loading, latestError, monthlyError, refresh } = useHomeDashboard();
  const upload = useReceiptUpload({
    currentMemberId,
    onUploadAccepted: () => tray.refresh({ afterCurrent: true }),
    registerLocalUploadFailure: tray.addLocalFailedJob,
  });

  const pendingBadgeCount = tray.activeCount + upload.uploadingCount;
  const isAdmin = userRole === 'ADMIN';
  const lastCaptureRequest = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (captureRequest && captureRequest !== lastCaptureRequest.current) {
      lastCaptureRequest.current = captureRequest;
      void upload.handleScan();
    }
  }, [captureRequest, upload.handleScan]);

  const menu = <HomeMenuGrid
    isAdmin={isAdmin}
    trayItemCount={tray.trayItemCount}
    loading={loading}
    latestError={latestError}
    onRetry={() => void refresh()}
    latestReceipts={latestReceipts}
    onGoToReceiptTray={onGoToReceiptTray}
    onGoToHistory={onGoToHistory}
    onGoToReceipt={onGoToReceipt}
    onGoToStats={onGoToStats}
    onGoToSettlement={onGoToSettlement}
    onGoToAdminMenu={onGoToAdminMenu}
    onGoToProductClassificationReview={onGoToProductClassificationReview}
    onGoToProductClassificationLearningData={onGoToProductClassificationLearningData}
  />;

  return (
    <>
      <SafeAreaView style={homeScreenStyles.container} edges={['left', 'right']}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={homeScreenStyles.scrollContent}>
          <View style={isWide ? homeScreenStyles.dashboardColumns : undefined}>
          <View style={isWide ? homeScreenStyles.dashboardMain : undefined}>
          <HomeDashboardCard
            monthlyTotal={monthlyTotal}
            previousTotal={previousTotal}
            loading={loading}
            error={monthlyError}
            onRetry={() => void refresh()}
            onGoToStats={onGoToStats}
          />

          <HomeCaptureButton
            acceptanceMessage={upload.acceptanceMessage}
            uploadingCount={upload.uploadingCount}
            pendingBadgeCount={pendingBadgeCount}
            trayItemCount={tray.trayItemCount}
            onPress={() => void upload.handleScan()}
          />

          {isWide ? menu : null}
          </View>
          <View style={isWide ? homeScreenStyles.dashboardAside : undefined}>

          <HomeTrayPreview
            trayItems={tray.trayItems}
            trayItemCount={tray.trayItemCount}
            initialLoading={tray.initialLoading}
            loadError={tray.loadError}
            onRefresh={() => void tray.refresh({ userInitiated: true, afterCurrent: true })}
            onGoToReceiptTray={onGoToReceiptTray}
            onItemPress={(item) => void tray.openTrayItem(item)}
            onItemDiscard={(item) => void tray.discardTrayItem(item)}
            onItemRetry={(item) => void tray.retryTrayItem(item)}
            canOpenItem={tray.canOpenTrayItem}
            canDiscardItem={tray.canDiscardTrayItem}
            canRetryItem={tray.canRetryTrayItem}
            retryingJobId={tray.retryingJobId}
          />
          {!isWide ? menu : null}
          </View>
          </View>
        </ScrollView>

        <AppModal
          visible={upload.showImageSourcePicker}
          onRequestClose={() => upload.setShowImageSourcePicker(false)}
          title="レシート画像"
          description="取得方法を選んでください"
          footer={
            <View style={homeScreenStyles.sourcePickerActions}>
              <AppButton
                title="カメラ"
                onPress={() => {
                  upload.setShowImageSourcePicker(false);
                  void upload.pickImageForWeb('camera');
                }}
              />
              <AppButton
                title="ギャラリー"
                variant="secondary"
                onPress={() => {
                  upload.setShowImageSourcePicker(false);
                  void upload.pickImageForWeb('library');
                }}
              />
              <AppButton
                title="キャンセル"
                variant="outline"
                onPress={() => upload.setShowImageSourcePicker(false)}
              />
            </View>
          }
        />
      </SafeAreaView>

      {upload.pendingCropUri ? (
        <ReceiptImageCropModal
          visible
          imageUri={upload.pendingCropUri}
          onConfirm={(uri) => void upload.handleCropConfirm(uri)}
          onCancel={upload.handleCropCancel}
        />
      ) : null}
    </>
  );
};
