import React from 'react';

import { AppScreenShell } from '../../../src/features/app/components/AppScreenShell';
import { useAppNavigation } from '../../../src/features/app/hooks/useAppNavigation';
import { TotpSettingsScreen } from '../../../src/screens/TotpSettingsScreen';

export default function TotpSettingsRoute() {
  const { router, session } = useAppNavigation();

  return (
    <AppScreenShell fullWidth={false}>
      <TotpSettingsScreen
        onBack={() => router.replace('/other')}
        memberName={session.currentMemberName}
        familyName={session.currentFamilyGroupName}
      />
    </AppScreenShell>
  );
}
