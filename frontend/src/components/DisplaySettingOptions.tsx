import React from 'react';
import { Text, View } from 'react-native';
import { useThemeColors } from '../hooks/useThemeColors';
import { spacing } from '../theme/spacing';
import { AppButton } from './ui';

type Props<Value extends string> = {
  title: string;
  description: string;
  options: readonly { value: Value; label: string }[];
  selectedValue: Value | null;
  disabled: boolean;
  onSelect: (value: Value) => void;
  children?: React.ReactNode;
};

export function DisplaySettingOptions<Value extends string>({
  title,
  description,
  options,
  selectedValue,
  disabled,
  onSelect,
  children,
}: Props<Value>) {
  const colors = useThemeColors();
  return (
    <View style={{ gap: spacing.sm }}>
      <Text accessibilityRole="header" style={{ color: colors.text.main, fontWeight: '600' }}>{title}</Text>
      <Text style={{ color: colors.text.muted }}>{description}</Text>
      {children}
      {options.map(({ value, label }) => {
        const selected = selectedValue === value;
        return (
          <AppButton
            key={value}
            title={selected ? `✓ ${label}` : label}
            selected={selected}
            variant={selected ? 'primary' : 'outline'}
            disabled={disabled}
            onPress={() => onSelect(value)}
          />
        );
      })}
    </View>
  );
}
