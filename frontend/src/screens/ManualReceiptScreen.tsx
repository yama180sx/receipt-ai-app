import React, { useEffect } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { AppBackButton, AppButton } from '../components/ui';
import { useAppSessionContext } from '../features/app/contexts/AppSessionContext';
import { ManualReceiptForm, useManualReceipt } from '../features/manualReceipt';
import { colors } from '../theme/colors';
import { screenLayout } from '../theme/screenLayout';
import { showAlert } from '../utils/alertMessage';
import { useUnsavedChangesGuard } from '../hooks/useUnsavedChangesGuard';
import { useThemedLayout } from '../hooks/useThemedLayout';
import { useThemeColors } from '../hooks/useThemeColors';

type Props = { onBack: () => void; onDenied: () => void };

export function ManualReceiptScreen({ onBack, onDenied }: Props) {
  const { currentUserRole } = useAppSessionContext();
  const { guardNavigation, allowNavigationAfterSave, onEditStateChange } = useUnsavedChangesGuard('手動レシート登録');
  const form = useManualReceipt(() => allowNavigationAfterSave(onBack));
  const { screen } = useThemedLayout();
  const c = useThemeColors();
  const isAdmin = currentUserRole === 'ADMIN';

  useEffect(() => onEditStateChange(form.isDirty, form.isSaving), [form.isDirty, form.isSaving, onEditStateChange]);

  useEffect(() => {
    if (!isAdmin) {
      showAlert('管理者限定', '手入力レシート登録は管理者のみ利用できます。');
      onDenied();
    }
  }, [isAdmin, onDenied]);

  if (!isAdmin || form.isLoading) {
    return <View style={styles.center}><ActivityIndicator size="large" color={c.link} /></View>;
  }

  return (
    <View style={screen.container}>
      <View style={screen.header}>
        <AppBackButton onPress={() => guardNavigation(onBack)} />
        <Text style={screen.headerTitle}>手動レシート登録</Text>
        <View style={styles.headerSpacer} />
      </View>
      <ScrollView contentContainerStyle={screenLayout.scrollContent} keyboardShouldPersistTaps="handled">
        <Text style={[styles.description, { color: c.text.muted }]}>AI解析を使わず、選択した世帯メンバーのレシートを手入力で登録します。</Text>
        {form.memberLoadError ? <View style={screenLayout.scrollContent}><Text style={{ color: c.text.main }}>メンバーを取得できませんでした。入力内容は保持されています。</Text><AppButton title="再読み込み" variant="outline" onPress={() => void form.loadMembers()} /></View> : null}
        <ManualReceiptForm form={form} />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  headerSpacer: { width: 60 },
  description: { color: colors.text.muted, lineHeight: 20, marginHorizontal: 16, marginVertical: 16 },
});
