import React from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { theme } from '../theme';
import type { ReceiptImageSource } from '../utils/receiptImageSource';
import { useThemeColors } from '../hooks/useThemeColors';

type Props = {
  imagePath: string | null | undefined;
  source: ReceiptImageSource | null;
  loading: boolean;
  size?: number;
};

export function ReceiptJobThumbnail({ imagePath, source, loading, size = 56 }: Props) {
  const colors = useThemeColors();

  if (!imagePath) {
    return (
      <View style={[styles.placeholder, { width: size, height: size, backgroundColor: colors.semantic.neutral.bg, borderColor: colors.border }]}>
        <Text style={styles.placeholderEmoji}>📄</Text>
      </View>
    );
  }

  if (!source) {
    return (
      <View style={[styles.placeholder, { width: size, height: size, backgroundColor: colors.semantic.neutral.bg, borderColor: colors.border }]}>
        {loading ? <ActivityIndicator size="small" color={colors.link} /> : <Text accessibilityLabel="画像を取得できませんでした">📄</Text>}
      </View>
    );
  }

  return (
    <Image
      source={source}
      style={[styles.image, { width: size, height: size, backgroundColor: colors.semantic.neutral.bg, borderColor: colors.border }]}
      resizeMode="cover"
    />
  );
}

const styles = StyleSheet.create({
  placeholder: {
    borderRadius: theme.borderRadius.sm,
    backgroundColor: theme.colors.semantic.neutral.bg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderEmoji: { fontSize: 22 },
  image: {
    borderRadius: theme.borderRadius.sm,
    backgroundColor: theme.colors.semantic.neutral.bg,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
});
