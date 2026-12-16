import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { AppBackButton, AppListItem } from '../../src/components/ui';
import { DisplayModeSettings } from '../../src/components/DisplayModeSettings';
import { AppScreenShell } from '../../src/features/app/components/AppScreenShell';
import { useAppNavigation } from '../../src/features/app/hooks/useAppNavigation';
import { cardStyles } from '../../src/theme/cardStyles';
import { useThemedLayout } from '../../src/hooks/useThemedLayout';
import { ColorSchemeSettings } from '../../src/components/ColorSchemeSettings';
import { DARK_THEME_PREVIEW } from '../../src/hooks/useThemeColors';

export default function OtherRoute() {
  const { router, goHome, session } = useAppNavigation();
  const { screen } = useThemedLayout();
  return <AppScreenShell fullWidth>
    <View style={screen.container}>
      <View style={screen.header}><AppBackButton onPress={goHome} /><Text style={screen.headerTitle}>その他</Text><View style={{ width: 40 }} /></View>
      <ScrollView contentContainerStyle={screen.scrollContent}>
        <View style={cardStyles.section}>
          <AppListItem variant="nav" title="商品分類の確認" onPress={() => router.push('/product-classification-review')} />
          <AppListItem variant="nav" title="分類学習データ" onPress={() => router.push('/product-classification-learning-data')} />
          <AppListItem variant="nav" title="二要素認証" onPress={() => router.push('/settings/totp')} />
          {session.currentUserRole === 'ADMIN' ? <AppListItem variant="nav" title="管理者メニュー" onPress={() => router.push('/admin')} /> : null}
        </View>
        <View style={cardStyles.section}><DisplayModeSettings /></View>
        {DARK_THEME_PREVIEW ? <View style={cardStyles.section}><ColorSchemeSettings /></View> : null}
      </ScrollView>
    </View>
  </AppScreenShell>;
}
