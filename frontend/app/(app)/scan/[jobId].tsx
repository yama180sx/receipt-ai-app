import React, { useCallback } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { AppScreenShell } from '../../../src/features/app/components/AppScreenShell';
import {
  parseScanReturnTo,
  returnPathForScan,
} from '../../../src/features/app/navigation/scanRoutes';
import { useAppSessionContext } from '../../../src/features/app/contexts/AppSessionContext';
import { useReceiptTray } from '../../../src/contexts/ReceiptTrayContext';
import { ReceiptScanScreen } from '../../../src/screens/ReceiptScanScreen';
import { RouteLoadState } from '../../../src/components/RouteLoadState';
import { useRouteData } from '../../../src/hooks/useRouteData';
import { fetchReceiptScanInitialData } from '../../../src/utils/receiptJobActions';

export default function ScanRoute() {
  const router = useRouter();
  const { jobId, returnTo: returnToParam } = useLocalSearchParams<{
    jobId: string;
    returnTo?: string;
  }>();
  const { categories } = useAppSessionContext();
  const { refresh } = useReceiptTray();
  const loadScan = useCallback(() => jobId ? fetchReceiptScanInitialData(jobId) : Promise.resolve(null), [jobId]);
  const { data: initialData, loading, retry } = useRouteData(loadScan);

  const returnTo = parseScanReturnTo(returnToParam);
  const returnPath = returnPathForScan(returnTo);

  if (!jobId) {
    router.replace(returnPath);
    return null;
  }

  if (loading || !initialData) {
    return (
      <AppScreenShell fullWidth>
        <RouteLoadState loading={loading} message="解析結果を取得できませんでした。" onRetry={retry} onBack={() => router.replace(returnPath)} />
      </AppScreenShell>
    );
  }

  return (
    <AppScreenShell fullWidth>
      <ReceiptScanScreen
        initialData={initialData}
        categories={categories}
        onSuccess={() => {
          void refresh({ userInitiated: true });
          router.replace(returnPath);
        }}
        onCancel={() => {
          if (router.canGoBack()) {
            router.back();
          } else {
            router.replace(returnPath);
          }
        }}
      />
    </AppScreenShell>
  );
}
