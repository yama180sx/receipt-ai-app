import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useThemeColors } from '../hooks/useThemeColors';
import { AppButton } from './ui';

type Props = { loading: boolean; message: string; onRetry: () => void; onBack: () => void };

/** 画面遷移時の取得中・取得失敗に共通の案内。 */
export function RouteLoadState({ loading, message, onRetry, onBack }: Props) {
  const colors = useThemeColors();
  return <View style={styles.container}>
    {loading ? <ActivityIndicator size="large" color={colors.link} accessibilityLabel="読み込み中" /> : <>
      <Text style={[styles.message, { color: colors.text.main }]}>{message}</Text>
      <AppButton title="再読み込み" variant="outline" onPress={onRetry} />
      <AppButton title="戻る" variant="ghost" onPress={onBack} />
    </>}
  </View>;
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  message: { textAlign: 'center' },
});
