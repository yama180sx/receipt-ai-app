import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { AppBackButton, AppButton } from '../../../src/components/ui';
import { ColorSchemeSettings } from '../../../src/components/ColorSchemeSettings';
import { DisplayModeSettings } from '../../../src/components/DisplayModeSettings';
import { AppScreenShell } from '../../../src/features/app/components/AppScreenShell';
import { useAppNavigation } from '../../../src/features/app/hooks/useAppNavigation';
import { useThemedLayout } from '../../../src/hooks/useThemedLayout';
import { isBiometricPlatform } from '../../../src/services/biometricService';
import { cardStyles } from '../../../src/theme/cardStyles';

export default function DisplaySettingsRoute() {
  const { goBackOrReplace, session } = useAppNavigation();
  const { screen } = useThemedLayout();
  return <AppScreenShell fullWidth><View style={screen.container}>
    <View style={screen.header}><AppBackButton onPress={() => goBackOrReplace('/other')} /><Text style={screen.headerTitle}>表示設定</Text><View style={{ width: 40 }} /></View>
    <ScrollView contentContainerStyle={screen.scrollContent}>
      <View style={cardStyles.section}><ColorSchemeSettings /></View>
      <View style={cardStyles.section}><DisplayModeSettings /></View>
      {isBiometricPlatform() ? (
        <View style={cardStyles.section}>
          <Text style={screen.headerTitle}>生体認証によるロック解除</Text>
          <AppButton
            title={session.biometricEnabled ? '生体認証をオフにする' : '生体認証をオンにする'}
            variant="outline"
            loading={session.biometricUpdating}
            onPress={() => void session.updateBiometric(!session.biometricEnabled)}
          />
        </View>
      ) : null}
    </ScrollView>
  </View></AppScreenShell>;
}
