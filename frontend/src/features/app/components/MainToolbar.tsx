import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { DisplayModeSettings } from '../../../components/DisplayModeSettings';
import { theme } from '../../../theme';
import { devUiColors, isDevAppEnv } from '../../../config/appEnv';
import { useThemeColors } from '../../../hooks/useThemeColors';

export interface MainToolbarProps {
  memberName: string | null;
  biometricEnabled: boolean;
  onDisableBiometric: () => void;
  onLogout: () => void;
}

export function MainToolbar({
  memberName,
  biometricEnabled,
  onDisableBiometric,
  onLogout,
}: MainToolbarProps) {
  const colors = useThemeColors();
  const devToolbarStyle = isDevAppEnv()
    ? { backgroundColor: devUiColors.toolbarBg, borderBottomColor: devUiColors.toolbarBorder }
    : null;

  return (
    <SafeAreaView edges={['top']} style={[styles.mainToolbar, { backgroundColor: colors.background, borderBottomColor: colors.border }, devToolbarStyle]}>
      <View style={styles.topActions}>
        <DisplayModeSettings />
        <View style={styles.topActionButtons}>
          {memberName ? (
            <Text style={[styles.memberNameText, { color: colors.text.main }]} numberOfLines={1}>
              {memberName}
            </Text>
          ) : null}
          {biometricEnabled && Platform.OS !== 'web' ? (
            <TouchableOpacity style={[styles.topActionButton, { backgroundColor: colors.semantic.neutral.bg }]} onPress={onDisableBiometric} accessibilityRole="button">
              <Text style={[styles.topActionText, { color: colors.text.muted }]}>生体認証オフ</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity style={[styles.topActionButton, { backgroundColor: colors.semantic.neutral.bg }]} onPress={onLogout} accessibilityRole="button">
            <Text style={[styles.topActionText, { color: colors.text.muted }]}>ログアウト</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  mainToolbar: {
    backgroundColor: theme.colors.background,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  topActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  topActionButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 8,
  },
  topActionButton: {
    backgroundColor: 'rgba(0,0,0,0.05)',
    padding: 8,
    borderRadius: 10,
  },
  topActionText: { color: theme.colors.text.muted, fontSize: 12, fontWeight: 'bold' },
  memberNameText: {
    color: theme.colors.text.main,
    fontSize: 13,
    fontWeight: '600',
    maxWidth: 120,
  },
});
