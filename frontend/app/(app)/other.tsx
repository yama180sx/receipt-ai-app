import React from 'react';
import { useAppNavigation } from '../../src/features/app/hooks/useAppNavigation';
import { AppScreenShell } from '../../src/features/app/components/AppScreenShell';
import { OtherScreen } from '../../src/screens/OtherScreen';

export default function OtherRoute() {
  const { router, goHome, session } = useAppNavigation();
  return <AppScreenShell fullWidth><OtherScreen
    memberName={session.currentMemberName}
    isAdmin={session.currentUserRole === 'ADMIN'}
    onBack={goHome}
    onTray={() => router.push('/tray')}
    onReview={() => router.push('/product-classification-review')}
    onLearning={() => router.push('/product-classification-learning-data')}
    onSecurity={() => router.push('/settings/totp')}
    onDisplay={() => router.push('/settings/display')}
    onAdmin={() => router.push('/admin')}
  /></AppScreenShell>;
}
