import React from 'react';
import { Text, View } from 'react-native';
import { AppButton } from '../../../components/ui';
import { useStatsScreenStyles } from '../styles/statsScreenStyles';

export function StatsLoadError({ message, onRetry }: { message: string; onRetry: () => void }) {
  const styles = useStatsScreenStyles();
  return (
    <View style={styles.errorCard}>
      <Text style={styles.errorText}>{message}</Text>
      <AppButton title="再読み込み" size="sm" variant="outline" onPress={onRetry} />
    </View>
  );
}
