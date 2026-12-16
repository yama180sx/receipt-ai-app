import React from 'react';
import { StyleProp, Text, View, ViewStyle } from 'react-native';
import { formStyles } from '../../theme/formStyles';
import { useThemeColors } from '../../hooks/useThemeColors';

export interface AppFormFieldProps {
  label?: string;
  /** 表示すると入力にエラー枠を連動（子が AppTextInput のとき error prop も渡す） */
  error?: string;
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}

export const AppFormField: React.FC<AppFormFieldProps> = ({
  label,
  error,
  children,
  style,
}) => {
  const c = useThemeColors();
  return (
  <View style={[formStyles.field, style]}>
    {label ? <Text style={[formStyles.label, { color: c.text.main }]}>{label}</Text> : null}
    {children}
    {error ? <Text style={[formStyles.errorText, { color: c.semantic.deficit.text }]}>{error}</Text> : null}
  </View>
  );
};
