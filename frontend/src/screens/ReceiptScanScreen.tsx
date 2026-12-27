import React, { useEffect, useState } from 'react';
import { StyleSheet, ScrollView, KeyboardAvoidingView, Platform, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  ReceiptScanForm,
  ReceiptScanHeader,
  ReceiptScanItemList,
  ReceiptScanPreview,
  useReceiptScan,
} from '../features/receipt';
import { colors } from '../theme/colors';
import type { ReceiptScanInitialData } from '../types/receiptScan';
import { DuplicateReceiptReview } from '../features/receipt/components/DuplicateReceiptReview';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { useThemedLayout } from '../hooks/useThemedLayout';
import { useThemeColors } from '../hooks/useThemeColors';
import { useIsWideLayout } from '../hooks/useIsWideLayout';

const s = colors.semantic.scan;

interface ReceiptScanScreenProps {
  initialData: ReceiptScanInitialData;
  categories: Array<{ id: number; name: string }>;
  onSuccess: () => void;
  onCancel: () => void;
}

/**
 * [Issue #67 / #71 / #100-14 / #104-2] レシート解析結果の確認・編集画面 — Hook + UI
 */
export const ReceiptScanScreen: React.FC<ReceiptScanScreenProps> = ({
  initialData,
  categories,
  onSuccess,
  onCancel,
}) => {
  const { guardNavigation, allowNavigationAfterSave, onEditStateChange } = useUnsavedChangesGuard('解析結果の確認');
  const scan = useReceiptScan({ initialData, categories, onSuccess: () => allowNavigationAfterSave(onSuccess), onCancel });
  const { screen } = useThemedLayout();
  const c = useThemeColors();
  const [contentWidth, setContentWidth] = useState(0);
  const isWide = useIsWideLayout({ width: contentWidth });
  useEffect(() => onEditStateChange(scan.isDirty, scan.loading), [onEditStateChange, scan.isDirty, scan.loading]);

  return (
    <SafeAreaView
      style={[screen.container, styles.containerScan, { backgroundColor: c.semantic.scan.background }]}
      edges={['left', 'right', 'bottom']}
      onLayout={({ nativeEvent }) => setContentWidth(nativeEvent.layout.width)}
    >
      {scan.candidates && <DuplicateReceiptReview candidates={scan.candidates} currentImage={scan.imageSource} currentStore={scan.receiptData.storeName} currentPhone={scan.receiptData.storePhoneNumber ?? null} currentDate={scan.receiptData.purchaseDate} currentTotal={scan.totalOverride.trim() === '' ? scan.calculatedTotal : Number(scan.totalOverride)} onClose={scan.closeCandidates} onConfirm={scan.confirmCandidates} />}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ReceiptScanHeader onCancel={() => guardNavigation(onCancel)} scan={scan} />
        {isWide ? <View style={[styles.content, styles.contentWide]}>
        <ScrollView style={styles.previewWide} showsVerticalScrollIndicator={false}>
          <ReceiptScanPreview showDuplicate={scan.showDuplicate} imageSource={scan.imageSource} imageLoading={scan.imageLoading} imageAvailable={scan.imageAvailable} onRetryImage={scan.retryImage} />
        </ScrollView>
        <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <ReceiptScanForm scan={scan} />
          <ReceiptScanItemList scan={scan} />
        </ScrollView>
        </View> : <ScrollView style={styles.scrollView} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <ReceiptScanPreview showDuplicate={scan.showDuplicate} imageSource={scan.imageSource} imageLoading={scan.imageLoading} imageAvailable={scan.imageAvailable} onRetryImage={scan.retryImage} />
          <ReceiptScanForm scan={scan} />
          <ReceiptScanItemList scan={scan} />
        </ScrollView>}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  containerScan: { backgroundColor: s.background },
  scrollView: { flex: 1 },
  content: { flex: 1 },
  contentWide: { flexDirection: 'row' },
  previewWide: { flex: 1, maxWidth: 500 },
});
