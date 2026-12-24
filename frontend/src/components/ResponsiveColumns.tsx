import React, { useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import { useDisplayMode } from '../contexts/DisplayModeContext';
import { spacing } from '../theme/spacing';

export function ResponsiveColumns({ left, right }: { left: React.ReactNode; right: React.ReactNode }) {
  const { mode } = useDisplayMode();
  const [width, setWidth] = useState(0);
  const twoColumns = Platform.OS === 'web' && mode !== 'mobile' && width >= 640;
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={twoColumns ? styles.row : undefined}>
      <View style={twoColumns ? styles.column : undefined}>{left}</View>
      <View style={twoColumns ? styles.column : undefined}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.lg },
  column: { flex: 1, minWidth: 0 },
});
