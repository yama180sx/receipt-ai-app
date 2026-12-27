import React, { useCallback, useEffect } from 'react';
import { BackHandler, Platform, View, StyleSheet } from 'react-native';
import { Redirect, Stack, usePathname, useRouter } from 'expo-router';

import { ReceiptTrayProvider } from '../../src/contexts/ReceiptTrayContext';
import { useAppSessionContext } from '../../src/features/app/contexts/AppSessionContext';
import { scanPath } from '../../src/features/app/navigation/scanRoutes';
import type { ReceiptScanInitialData } from '../../src/types/receiptScan';
import { PrimaryNavigation } from '../../src/features/app/components/PrimaryNavigation';
import { UnsavedChangesDialog } from '../../src/features/app/components/UnsavedChangesDialog';
import { guardUnsavedNavigation, hasFocusedUnsavedChanges } from '../../src/utils/unsavedChangesRegistry';
import { useIsWideLayout } from '../../src/hooks/useIsWideLayout';

export default function AppGroupLayout() {
  const router = useRouter();
  const pathname = usePathname();
  const { userToken, currentMemberId } = useAppSessionContext();
  const isWide = useIsWideLayout();
  const sidebar = Platform.OS === 'web' && isWide;

  useEffect(() => {
    if (Platform.OS !== 'android') return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!hasFocusedUnsavedChanges()) return false;
      guardUnsavedNavigation(() => router.back());
      return true;
    });
    return () => subscription.remove();
  }, [router]);

  const handleOpenScan = useCallback(
    (data: ReceiptScanInitialData) => {
      const jobId = data.jobId;
      if (!jobId) {
        return;
      }
      const returnTo = pathname.startsWith('/tray') ? 'tray' : 'home';
      router.push(scanPath(jobId, returnTo));
    },
    [pathname, router]
  );

  if (!userToken) {
    return <Redirect href="/login" />;
  }

  return (
    <ReceiptTrayProvider
      enabled={Boolean(currentMemberId)}
      onOpenScan={handleOpenScan}
    >
      <View style={[styles.layout, sidebar && styles.wide]}>
        {sidebar ? <PrimaryNavigation sidebar /> : null}
        <View style={styles.content}><Stack screenOptions={{ headerShown: false }} /></View>
        {!sidebar ? <PrimaryNavigation /> : null}
        {Platform.OS === 'web' ? <UnsavedChangesDialog /> : null}
      </View>
    </ReceiptTrayProvider>
  );
}

const styles = StyleSheet.create({ layout: { flex: 1 }, wide: { flexDirection: 'row' }, content: { flex: 1, minWidth: 0 } });
