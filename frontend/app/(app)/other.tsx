import React from 'react';
import { Platform } from 'react-native';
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
    onDisableBiometric={Platform.OS !== 'web' && session.biometricEnabled ? () => void session.handleDisableBiometric() : undefined}
    onAdmin={() => router.push('/admin')}
  /></AppScreenShell>;
}
