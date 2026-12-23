import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Slot } from 'expo-router';
import { initialWindowMetrics, SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';

import { ResponsiveContainer } from '../src/components/ResponsiveContainer';
import { DisplayModeProvider } from '../src/contexts/DisplayModeContext';
import { ColorSchemeProvider, useColorSchemePreference } from '../src/contexts/ColorSchemeContext';
import { useThemeColors } from '../src/hooks/useThemeColors';
import { AppSessionProvider, useAppSessionContext } from '../src/features/app/contexts/AppSessionContext';
import { BiometricLockScreen } from '../src/screens/BiometricLockScreen';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootGate({ children }: { children: React.ReactNode }) {
  const colors = useThemeColors();
  const {
    isReady,
    biometricLockActive,
    pendingSession,
    handleBiometricUnlock,
    handleUsePasswordFromLock,
  } = useAppSessionContext();

  return (
    <SafeAreaView edges={['top']} style={[styles.frame, { backgroundColor: colors.background }]}>
      {!isReady ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.link} />
        </View>
      ) : biometricLockActive && pendingSession ? (
        <ResponsiveContainer fullWidth={false}>
          <BiometricLockScreen
            memberName={pendingSession.memberName}
            onUnlocked={() => void handleBiometricUnlock()}
            onUsePassword={() => void handleUsePasswordFromLock()}
          />
        </ResponsiveContainer>
      ) : children}
    </SafeAreaView>
  );
}

function AppStatusBar() {
  const { scheme } = useColorSchemePreference();
  return <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />;
}

export default function RootLayout() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <ColorSchemeProvider><DisplayModeProvider>
        <AppStatusBar />
        <AppSessionProvider>
          <RootGate>
            <Slot />
          </RootGate>
        </AppSessionProvider>
      </DisplayModeProvider></ColorSchemeProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
