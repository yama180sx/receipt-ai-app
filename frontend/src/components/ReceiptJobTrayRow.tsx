import { useThemeColors } from '../hooks/useThemeColors';
import { useThemedStyles } from '../hooks/useThemedStyles';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { ReceiptJobThumbnail } from './ReceiptJobThumbnail';
import { AppButton } from './ui';
import { theme } from '../theme';
import { isLocalFailedReceiptJob, type ReceiptTrayItem } from '../types/receiptJob';
import { ReceiptImageModal } from '../features/receipt/components/ReceiptImageViewer';
import { useReceiptImageSourceState } from '../utils/receiptImageSource';
import {
  getReceiptTrayItemSubtitle,
  getReceiptTrayItemTitle,
  resolveReceiptTrayItemDisplay,
  type ReceiptJobDisplayKind,
} from '../utils/receiptJobDisplay';

type Props = {
  item: ReceiptTrayItem;
  onPress?: () => void;
  onDiscard?: () => void;
  onRetry?: () => void;
  canOpen?: boolean;
  canDiscard?: boolean;
  canRetry?: boolean;
  retrying?: boolean;
  retryDisabled?: boolean;
};

function badgeStyle(kind: ReceiptJobDisplayKind, styles: ReturnType<typeof createStyles>) {
  switch (kind) {
    case 'failed':
      return styles.badgeFailed;
    case 'duplicate_suspected':
      return styles.badgeDuplicate;
    case 'ready':
      return styles.badgeReady;
    case 'processing':
      return styles.badgeProcessing;
    default:
      return styles.badgeQueued;
  }
}

export function ReceiptJobTrayRow({
  item,
  onPress,
  onDiscard,
  onRetry,
  canOpen = false,
  canDiscard = false,
  canRetry = false,
  retrying = false,
  retryDisabled = false,
}: Props) {
  const { colors, styles } = useThemedStyles(createStyles);
  const display = resolveReceiptTrayItemDisplay(item);
  const isDuplicate = display.kind === 'duplicate_suspected';
  const imagePath = 'imagePath' in item ? item.imagePath : null;
  const image = useReceiptImageSourceState(imagePath);
  const [imageOpen, setImageOpen] = useState(false);
  const canViewImage = display.kind === 'failed' && Boolean(imagePath);
  const retryAvailableAt = 'retry' in item ? item.retry?.availableAt : undefined;

  const content = (
    <>
      <ReceiptJobThumbnail imagePath={imagePath} source={image.source} loading={image.loading} />
      <View style={styles.main}>
        <Text style={styles.title} numberOfLines={1}>
          {getReceiptTrayItemTitle(item)}
        </Text>
        <Text style={styles.subtitle} numberOfLines={2}>
          {getReceiptTrayItemSubtitle(item)}
        </Text>
        <View style={[styles.badge, badgeStyle(display.kind, styles)]}>
          {display.isActive ? <ActivityIndicator size="small" color={colors.text.inverse} /> : null}
          <Text style={styles.badgeText}>{display.label}</Text>
        </View>
        {isDuplicate ? (
          <Text style={styles.duplicateHint}>
            同じ店名・日付・金額のレシートが登録済みの可能性があります
          </Text>
        ) : null}
        {canOpen ? <Text style={styles.openHint}>タップして内容を確認</Text> : null}
        {display.kind === 'failed' && !imagePath ? (
          <Text style={styles.retryHint}>
            {isLocalFailedReceiptJob(item) ? 'アップロード前の失敗のため、画像を確認できません。' : '元画像がありません。'}
          </Text>
        ) : null}
        {retryAvailableAt ? (
          <Text style={styles.retryHint}>
            Geminiの無料枠が回復後に再実行できます（{new Date(retryAvailableAt).toLocaleString('ja-JP')}）
          </Text>
        ) : null}
      </View>
    </>
  );

  return (
    <View
      style={[
        styles.wrapper,
        isDuplicate && styles.wrapperDuplicate,
        display.kind === 'failed' && styles.wrapperFailed,
      ]}
    >
      {canOpen && onPress ? (
        <Pressable
          style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${getReceiptTrayItemTitle(item)}、${display.label}。内容を確認`}
        >
          {content}
        </Pressable>
      ) : (
        <View style={styles.row}>{content}</View>
      )}

      {canViewImage || (canDiscard && onDiscard) || (canRetry && onRetry) ? (
        <View style={styles.actions}>
          {canViewImage ? <AppButton title="レシート画像を見る" variant="outline" size="sm" onPress={() => setImageOpen(true)} /> : null}
          {canRetry && onRetry ? <AppButton title="再実行" variant="outline" size="sm" onPress={onRetry} loading={retrying} disabled={retrying || retryDisabled} /> : null}
          {canDiscard && onDiscard ? <AppButton title="破棄" variant="danger" size="sm" onPress={onDiscard} disabled={retrying} /> : null}
        </View>
      ) : null}
      {canViewImage && imageOpen ? (
        <ReceiptImageModal
          visible
          source={image.source}
          loading={image.loading}
          onRetry={image.retry}
          onClose={() => setImageOpen(false)}
        />
      ) : null}
    </View>
  );
}

const createStyles = (colors: ReturnType<typeof useThemeColors>) => {
  return StyleSheet.create({
  wrapper: {
    borderRadius: theme.borderRadius.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  wrapperDuplicate: {
    backgroundColor: colors.semantic.warning.bg,
    borderColor: colors.semantic.warning.border,
  },
  wrapperFailed: {
    backgroundColor: colors.semantic.deficit.bg,
    borderColor: colors.semantic.deficit.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.sm,
    paddingVertical: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
  },
  rowPressed: { opacity: 0.85 },
  main: { flex: 1, minWidth: 0 },
  retryHint: { ...theme.typography.caption, color: colors.text.muted, marginTop: theme.spacing.xs },
  title: {
    ...theme.typography.body,
    color: colors.text.main,
    fontWeight: '700',
  },
  subtitle: {
    ...theme.typography.caption,
    color: colors.text.muted,
    marginTop: 2,
  },
  duplicateHint: {
    fontSize: 11,
    color: colors.semantic.warning.text,
    marginTop: 4,
  },
  openHint: {
    fontSize: 11,
    color: colors.link,
    marginTop: 4,
    fontWeight: '600',
  },
  badge: {
    flexDirection: 'row',
    gap: 4,
    minWidth: 72,
    maxWidth: '100%',
    alignSelf: 'flex-start',
    marginTop: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: theme.borderRadius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: colors.text.inverse, fontSize: 11, fontWeight: '700' },
  badgeQueued: { backgroundColor: colors.queuedBadge },
  badgeProcessing: { backgroundColor: colors.primary },
  badgeReady: { backgroundColor: colors.readyBadge },
  badgeDuplicate: { backgroundColor: colors.duplicateBadge },
  badgeFailed: { backgroundColor: colors.failureBadge },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.sm,
    paddingBottom: theme.spacing.sm,
    alignItems: 'flex-end',
  },
});
};
