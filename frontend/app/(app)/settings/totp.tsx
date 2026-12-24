import React from 'react';

import { AppScreenShell } from '../../../src/features/app/components/AppScreenShell';
import { useAppNavigation } from '../../../src/features/app/hooks/useAppNavigation';
import { TotpSettingsScreen } from '../../../src/screens/TotpSettingsScreen';

export default function TotpSettingsRoute() {
  const { goBackOrReplace, session } = useAppNavigation();

  return (
    <AppScreenShell>
      <TotpSettingsScreen
        onBack={() => goBackOrReplace('/other')}
        memberName={session.currentMemberName}
        familyName={session.currentFamilyGroupName}
      />
    </AppScreenShell>
  );
}
