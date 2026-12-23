import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme } from '../../../theme';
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

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={[styles.mainToolbar, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
      <View style={styles.topActions}>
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
    justifyContent: 'flex-end',
    gap: 8,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
  },
  topActionButton: {
    backgroundColor: 'rgba(0,0,0,0.05)',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  topActionText: { color: theme.colors.text.muted, fontSize: 12, fontWeight: 'bold' },
  memberNameText: {
    color: theme.colors.text.main,
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
    minWidth: 0,
  },
});
