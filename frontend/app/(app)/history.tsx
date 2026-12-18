import React from 'react';
import { useLocalSearchParams } from 'expo-router';

import { AppScreenShell } from '../../src/features/app/components/AppScreenShell';
import { useAppNavigation } from '../../src/features/app/hooks/useAppNavigation';
import {
  setPendingSplitReceipt,
  splitEditorPath,
} from '../../src/features/app/navigation/splitEditorNavigation';
import HistoryScreen from '../../src/screens/HistoryScreen';
import type { ReceiptForSplitEditor } from '../../src/types/settlement';

export default function HistoryRoute() {
  const { router, goBackOrHome, session } = useAppNavigation();
  const { currentMemberId } = session;
  const { receiptId, month } = useLocalSearchParams<{ receiptId?: string; month?: string }>();
  const initialReceiptId = receiptId && /^\d+$/.test(receiptId) && Number.isSafeInteger(Number(receiptId)) && Number(receiptId) > 0 ? Number(receiptId) : undefined;

  if (!currentMemberId) {
    return null;
  }

  const handleGoToSplitEditor = (receipt: ReceiptForSplitEditor) => {
    setPendingSplitReceipt(receipt);
    router.push(splitEditorPath(receipt.id));
  };

  return (
    <AppScreenShell fullWidth>
      <HistoryScreen
        currentMemberId={currentMemberId}
        initialReceiptId={initialReceiptId}
        initialMonth={month && /^\d{4}-(0[1-9]|1[0-2])$/.test(month) ? month : undefined}
        onCapture={() => router.push({ pathname: '/', params: { capture: String(Date.now()) } })}
        onBack={goBackOrHome}
        onGoToSplitEditor={handleGoToSplitEditor}
      />
    </AppScreenShell>
  );
}
