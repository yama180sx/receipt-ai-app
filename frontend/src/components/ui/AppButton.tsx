import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  ViewStyle,
  StyleProp,
  TextStyle,
} from 'react-native';
import { theme } from '../../theme';
import { useThemeColors } from '../../hooks/useThemeColors';
import { useIsWideLayout } from '../../hooks/useIsWideLayout';

export type AppButtonVariant =
  | 'primary'
  | 'secondary'
  | 'outline'
  | 'danger'
  | 'dangerFilled'
  | 'ghost'
  | 'success';

export type AppButtonSize = 'sm' | 'md' | 'lg';

export interface AppButtonProps {
  title: string;
  accessibilityLabel?: string;
  onPress: () => void;
  variant?: AppButtonVariant;
  size?: AppButtonSize;
  disabled?: boolean;
  loading?: boolean;
  selected?: boolean;
  fullWidth?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}

const SIZE_STYLES: Record<AppButtonSize, ViewStyle> = {
  sm: { paddingHorizontal: 12, paddingVertical: 6, minHeight: 32 },
  md: { paddingHorizontal: 16, paddingVertical: 10, minHeight: 40 },
  lg: { paddingHorizontal: 20, paddingVertical: 14, minHeight: 48 },
};

const FONT_SIZES: Record<AppButtonSize, number> = {
  sm: 12,
  md: 16,
  lg: 16,
};

function getVariantStyle(variant: AppButtonVariant, c: ReturnType<typeof useThemeColors>): { container: ViewStyle; text: TextStyle } {
  switch (variant) {
    case 'primary':
      return {
        container: { backgroundColor: c.primary, borderWidth: 0 },
        text: { color: c.text.inverse },
      };
    case 'success':
      return {
        container: { backgroundColor: c.successButton, borderWidth: 0 },
        text: { color: c.text.inverse },
      };
    case 'secondary':
      return {
        container: { backgroundColor: c.semantic.neutral.bg, borderWidth: 1, borderColor: c.border },
        text: { color: c.text.muted },
      };
    case 'outline':
      return {
        container: { backgroundColor: 'transparent', borderWidth: 1, borderColor: c.link },
        text: { color: c.link },
      };
    case 'danger':
      return {
        container: { backgroundColor: 'transparent', borderWidth: 1, borderColor: c.semantic.deficit.text },
        text: { color: c.semantic.deficit.text },
      };
    case 'dangerFilled':
      return {
        container: { backgroundColor: theme.colors.semantic.deficit.text, borderWidth: 0 },
        text: { color: c.text.inverse },
      };
    case 'ghost':
      return {
        container: { backgroundColor: c.semantic.neutral.bg, borderWidth: 0 },
        text: { color: c.text.muted, fontWeight: 'bold' },
      };
    default:
      return {
        container: { backgroundColor: c.primary, borderWidth: 0 },
        text: { color: c.text.inverse },
      };
  }
}

export const AppButton: React.FC<AppButtonProps> = ({
  title,
  accessibilityLabel = title,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  selected,
  fullWidth = false,
  style,
  textStyle,
}) => {
  const isDisabled = disabled || loading;
  const c = useThemeColors();
  const isWide = useIsWideLayout();
  const variantStyle = useMemo(() => getVariantStyle(variant, c), [variant, c]);

  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      aria-busy={loading}
      aria-selected={selected}
      accessibilityState={{ disabled: isDisabled, busy: loading, ...(selected === undefined ? {} : { selected }) }}
      activeOpacity={0.7}
      style={[
        styles.base,
        SIZE_STYLES[size],
        (Platform.OS !== 'web' || !isWide) && styles.touchTarget,
        variantStyle.container,
        fullWidth && styles.fullWidth,
        isDisabled && styles.disabled,
        style,
      ]}
    >
      <Text
        style={[
          styles.text,
          { fontSize: FONT_SIZES[size] },
          variantStyle.text,
          textStyle,
          loading && styles.hiddenLabel,
        ]}
      >
        {title}
      </Text>
      {loading ? (
        <ActivityIndicator
          style={styles.spinner}
          size="small"
          color={variantStyle.text.color as string}
        />
      ) : null}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: theme.borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  fullWidth: {
    alignSelf: 'stretch',
    width: '100%',
  },
  touchTarget: {
    minWidth: 44,
    minHeight: 44,
  },
  hiddenLabel: { opacity: 0 },
  spinner: { position: 'absolute' },
  disabled: {
    opacity: 0.5,
  },
  text: {
    ...theme.typography.button,
    textAlign: 'center',
  },
});
