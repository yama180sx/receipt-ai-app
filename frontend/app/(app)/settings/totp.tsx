import React from 'react';

import { AppScreenShell } from '../../../src/features/app/components/AppScreenShell';
import { useAppNavigation } from '../../../src/features/app/hooks/useAppNavigation';
import { TotpSettingsScreen } from '../../../src/screens/TotpSettingsScreen';

export default function TotpSettingsRoute() {
  const { goBackOrHome } = useAppNavigation();

  return (
    <AppScreenShell fullWidth={false}>
      <TotpSettingsScreen
        onBack={goBackOrHome}
      />
    </AppScreenShell>
  );
}
