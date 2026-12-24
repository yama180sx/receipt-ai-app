import React from 'react';
import { View, StyleSheet } from 'react-native';

import { ResponsiveContainer } from '../../../components/ResponsiveContainer';
import { theme } from '../../../theme';
import { useThemeColors } from '../../../hooks/useThemeColors';

type AppScreenShellProps = {
  children: React.ReactNode;
  fullWidth?: boolean;
};

export function AppScreenShell({
  children,
  fullWidth = true,
}: AppScreenShellProps) {
  const c = useThemeColors();
  return (
    <ResponsiveContainer fullWidth={fullWidth}>
      <View style={[styles.container, { backgroundColor: c.background }]}>
        {children}
      </View>
    </ResponsiveContainer>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
});
