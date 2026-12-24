import React, { useCallback, useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { AppScreenShell } from '../../../../src/features/app/components/AppScreenShell';
import { useAppNavigation } from '../../../../src/features/app/hooks/useAppNavigation';
import {
  clearPendingSplitReceipt,
  consumePendingSplitReceipt,
} from '../../../../src/features/app/navigation/splitEditorNavigation';
import { loadReceiptForSplitEditor } from '../../../../src/features/app/utils/receiptForSplitEditor';
import { SplitEditorScreen } from '../../../../src/screens/SplitEditorScreen';
import { useRouteData } from '../../../../src/hooks/useRouteData';
import { RouteLoadState } from '../../../../src/components/RouteLoadState';

export default function SplitEditorRoute() {
  const router = useRouter();
  const { goBackOrReplace } = useAppNavigation();
  const { receiptId: receiptIdParam } = useLocalSearchParams<{ receiptId: string }>();
  const receiptId = Number(receiptIdParam);
  const loadReceipt = useCallback(async () => Number.isFinite(receiptId)
    ? consumePendingSplitReceipt(receiptId) ?? await loadReceiptForSplitEditor(receiptId)
    : null, [receiptId]);
  const { data: receipt, loading, retry } = useRouteData(loadReceipt);

  useEffect(() => {
    return () => {
      clearPendingSplitReceipt();
    };
  }, []);

  if (!Number.isFinite(receiptId)) {
    router.replace('/history');
    return null;
  }

  if (loading || !receipt) {
    return (
      <AppScreenShell fullWidth>
        <RouteLoadState loading={loading} message="レシートを取得できませんでした。" onRetry={retry} onBack={() => goBackOrReplace('/history')} />
      </AppScreenShell>
    );
  }

  return (
    <AppScreenShell fullWidth>
      <SplitEditorScreen
        receipt={receipt}
        onBack={() => {
          clearPendingSplitReceipt();
          goBackOrReplace('/history');
        }}
      />
    </AppScreenShell>
  );
}
