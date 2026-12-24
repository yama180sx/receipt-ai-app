import React from 'react';

import { AppScreenShell } from '../../../src/features/app/components/AppScreenShell';
import { useAppNavigation } from '../../../src/features/app/hooks/useAppNavigation';
import { AdminMenuScreen } from '../../../src/screens/AdminMenuScreen';

export default function AdminMenuRoute() {
  const { router, goBackOrReplace } = useAppNavigation();

  return (
    <AppScreenShell fullWidth>
      <AdminMenuScreen
        onBack={() => goBackOrReplace('/other')}
        onGoToPromptEditor={() => router.push('/admin/prompts')}
        onGoToAdminStats={() => router.push('/admin/stats')}
        onGoToAiBudget={() => router.push('/admin/ai-budget')}
        onGoToManualReceipt={() => router.push('/admin/manual-receipt')}
        onGoToStandardProductClassificationRules={() => router.push('/admin/product-classification-rules')}
        onGoToProductClassificationReclassification={() => router.push('/admin/product-classification-reclassification')}
      />
    </AppScreenShell>
  );
}
