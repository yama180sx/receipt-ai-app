import React from 'react';
import { ActivityIndicator, Image, StyleSheet, Text, View } from 'react-native';
import { theme } from '../theme';
import { useReceiptImageSourceState } from '../utils/receiptImageSource';
import { useThemeColors } from '../hooks/useThemeColors';

type Props = {
  imagePath: string | null | undefined;
  size?: number;
};

export function ReceiptJobThumbnail({ imagePath, size = 56 }: Props) {
  const image = useReceiptImageSourceState(imagePath);
  const colors = useThemeColors();

  if (!imagePath) {
    return (
      <View style={[styles.placeholder, { width: size, height: size, backgroundColor: colors.semantic.neutral.bg, borderColor: colors.border }]}>
        <Text style={styles.placeholderEmoji}>📄</Text>
      </View>
    );
  }

  if (!image.source) {
    return (
      <View style={[styles.placeholder, { width: size, height: size, backgroundColor: colors.semantic.neutral.bg, borderColor: colors.border }]}>
        {image.loading ? <ActivityIndicator size="small" color={colors.link} /> : <Text accessibilityLabel="画像を取得できませんでした">📄</Text>}
      </View>
    );
  }

  return (
    <Image
      source={image.source}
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
