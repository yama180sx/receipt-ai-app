import React from 'react';
import { StyleSheet, Text, TouchableOpacity, ViewStyle, StyleProp } from 'react-native';
import { BUTTON_LABELS } from '../../constants/buttonLabels';
import { theme } from '../../theme';
import { useThemeColors } from '../../hooks/useThemeColors';

export interface AppBackButtonProps {
  onPress: () => void;
  label?: string;
  style?: StyleProp<ViewStyle>;
}

export const AppBackButton: React.FC<AppBackButtonProps> = ({
  onPress,
  label = BUTTON_LABELS.back,
  style,
}) => {
  const colors = useThemeColors();
  return (
  <TouchableOpacity
    onPress={onPress}
    style={[styles.wrap, style]}
    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
    accessibilityRole="button"
  >
    <Text style={[styles.text, { color: colors.link }]}>{label}</Text>
  </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  wrap: {
    minWidth: 60,
    minHeight: 44,
    justifyContent: 'center',
    paddingVertical: 8,
  },
  text: {
    color: theme.colors.primary,
    fontWeight: '700',
    fontSize: 16,
  },
});
