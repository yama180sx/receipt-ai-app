import React from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { AppBackButton, AppButton } from '../components/ui';
import { RouteLoadState } from '../components/RouteLoadState';
import { useTotpSettings } from '../features/auth';
import { useIsWideLayout } from '../hooks/useIsWideLayout';
import { useThemeColors } from '../hooks/useThemeColors';
import { useThemedLayout } from '../hooks/useThemedLayout';
import { useThemedStyles } from '../hooks/useThemedStyles';
import { spacing } from '../theme/spacing';

type Props = {
  onBack: () => void;
  memberName?: string | null;
  familyName?: string | null;
};

export function TotpSettingsScreen({ onBack, memberName, familyName }: Props) {
  const { colors, styles } = useThemedStyles(createStyles);
  const { screen } = useThemedLayout();
  const totp = useTotpSettings();
  const isWide = useIsWideLayout({ breakpoint: 980 });

  return (
    <View style={screen.container}>
      <View style={screen.header}>
        <AppBackButton onPress={onBack} />
        <Text style={screen.headerTitle}>セキュリティ設定</Text>
        <View style={styles.headerSpacer} />
      </View>
      {totp.status.loading || totp.status.failed ? (
        <RouteLoadState loading={totp.status.loading} message="二要素認証の状態を取得できませんでした。" onRetry={totp.status.retry} onBack={onBack} />
      ) : (
        <ScrollView contentContainerStyle={screen.scrollContent} keyboardShouldPersistTaps="handled">
          <Text style={styles.description}>ログインを守る設定を確認できます。</Text>
          <View style={[styles.sections, isWide && styles.columns]}>
            <View style={styles.column}>
              <View style={styles.card}>
                <Text style={styles.title}>ログイン保護</Text>
                <View style={styles.statusRow}>
                  <Text style={styles.label}>二要素認証</Text>
                  <Text style={[styles.badge, totp.status.data && styles.badgeEnabled]}>{totp.status.data ? '有効' : '未設定'}</Text>
                </View>
                {!totp.status.data && (totp.secret ? (
                  <>
                    <Text style={styles.detail}>認証アプリに以下のキーを登録してください。</Text>
                    <Text style={styles.secret} selectable>{totp.secret}</Text>
                    <TextInput
                      style={styles.input}
                      placeholderTextColor={colors.text.muted}
                      placeholder="6桁コード"
                      keyboardType="number-pad"
                      maxLength={6}
                      value={totp.code}
                      onChangeText={totp.setCode}
                      accessibilityLabel="6桁の認証コード"
                      textContentType="oneTimeCode"
                      autoComplete="one-time-code"
                    />
                    <AppButton title="有効化" onPress={totp.handleConfirmEnable} loading={totp.loading} fullWidth />
                  </>
                ) : (
                  <AppButton title="セットアップを開始" onPress={totp.handleStartEnable} loading={totp.loading} fullWidth />
                ))}
              </View>
              <View style={styles.card}>
                <Text style={styles.title}>ログイン時の確認</Text>
                <Text style={styles.label}>認証アプリのコード</Text>
                <Text style={styles.detail}>パスワードに加えて、認証アプリの6桁コードを確認します。</Text>
                <Text style={styles.notice}>二要素認証は世帯の全メンバーに必要です。この設定をオフにはできません。</Text>
              </View>
            </View>
            {familyName || memberName ? (
              <View style={[styles.card, styles.column]}>
                <Text style={styles.title}>アカウントの確認</Text>
                {familyName ? <View style={styles.accountRow}><Text style={styles.detail}>ログインする世帯</Text><Text style={styles.label}>{familyName}</Text></View> : null}
                {memberName ? <View style={styles.accountRow}><Text style={styles.detail}>ログインメンバー</Text><Text style={styles.label}>{memberName}</Text></View> : null}
              </View>
            ) : null}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const createStyles = (colors: ReturnType<typeof useThemeColors>) => StyleSheet.create({
  headerSpacer: { width: 44 },
  description: { color: colors.text.muted, marginBottom: spacing.md },
  sections: { gap: spacing.md },
  columns: { flexDirection: 'row', alignItems: 'flex-start' },
  column: { flex: 1, minWidth: 0, gap: spacing.md },
  card: { gap: spacing.sm, padding: spacing.md, borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface },
  title: { fontSize: 18, fontWeight: '700', color: colors.text.main },
  label: { fontWeight: '600', color: colors.text.main, flexShrink: 1 },
  detail: { color: colors.text.muted, flexShrink: 1 },
  statusRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  badge: { paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: 8, color: colors.text.muted, backgroundColor: colors.semantic.neutral.bg },
  badgeEnabled: { color: colors.semantic.surplus.text, backgroundColor: colors.semantic.surplus.bg },
  notice: { color: colors.text.main, backgroundColor: colors.semantic.neutral.bg, padding: spacing.sm, borderRadius: 8 },
  accountRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.sm },
  secret: { color: colors.text.main, fontFamily: 'monospace' },
  input: { minHeight: 48, borderWidth: 1, borderColor: colors.border, borderRadius: 8, padding: spacing.sm, fontSize: 16, color: colors.text.main },
});
