import React from 'react';
import { Platform, ScrollView, Text, View } from 'react-native';
import { AppBackButton } from '../../../src/components/ui';
import { ColorSchemeSettings } from '../../../src/components/ColorSchemeSettings';
import { DisplayModeSettings } from '../../../src/components/DisplayModeSettings';
import { AppScreenShell } from '../../../src/features/app/components/AppScreenShell';
import { useAppNavigation } from '../../../src/features/app/hooks/useAppNavigation';
import { useThemedLayout } from '../../../src/hooks/useThemedLayout';
import { cardStyles } from '../../../src/theme/cardStyles';

export default function DisplaySettingsRoute() {
  const { router } = useAppNavigation();
  const { screen } = useThemedLayout();
  return <AppScreenShell fullWidth><View style={screen.container}>
    <View style={screen.header}><AppBackButton onPress={() => router.replace('/other')} /><Text style={screen.headerTitle}>表示設定</Text><View style={{ width: 40 }} /></View>
    <ScrollView contentContainerStyle={screen.scrollContent}>
      <View style={cardStyles.section}><ColorSchemeSettings /></View>
      {Platform.OS === 'web' ? <View style={cardStyles.section}><DisplayModeSettings /></View> : null}
    </ScrollView>
  </View></AppScreenShell>;
}
