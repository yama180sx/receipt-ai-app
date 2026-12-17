import { useThemeColors } from '../hooks/useThemeColors';
import { useThemedStyles } from '../hooks/useThemedStyles';
import { useThemedLayout } from '../hooks/useThemedLayout';
import React from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  ScrollView,
} from 'react-native';
import { AppBackButton, AppButton } from '../components/ui';
import { useTotpSettings } from '../features/auth';
import { spacing } from '../theme/spacing';
import { screenLayout } from '../theme/screenLayout';
import { RouteLoadState } from '../components/RouteLoadState';

type Props = {
  onBack: () => void;
  memberName?: string | null;
  familyName?: string | null;
};

export function TotpSettingsScreen({ onBack, memberName, familyName }: Props) {
  const { colors, styles } = useThemedStyles(createStyles);
  const { screen, cards } = useThemedLayout();
  const totp = useTotpSettings();

  return (
    <View style={[screen.container, styles.content]}>
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <AppBackButton onPress={onBack} />
        <Text style={styles.title}>二要素認証</Text>
        <View style={styles.headerSpacer} />
      </View>
      {totp.status.loading || totp.status.failed ? <RouteLoadState loading={totp.status.loading} message="二要素認証の状態を取得できませんでした。" onRetry={totp.status.retry} onBack={onBack} /> : <ScrollView keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>セキュリティ設定</Text>
      <Text style={styles.subtitle}>ログインを守る設定を確認できます。</Text>
      {totp.status.data ? (
        <>
          <View style={[cards.listCard, styles.statusCard]}>
            <Text style={styles.statusTitle}>二要素認証　有効</Text>
            <Text style={styles.subtitle}>ログインのたびに、パスワードに加えて認証アプリの6桁コードを確認します。</Text>
            <Text style={styles.subtitle}>二要素認証は全メンバー必須のため、無効にできません。</Text>
          </View>
        </>
      ) : totp.secret ? (
        <>
          <Text style={styles.subtitle}>認証アプリに以下のキーを登録してください</Text>
          <View style={[cards.listCard, styles.secretBox]}>
            <Text style={[styles.secret, { color: colors.text.main }]} selectable>
              {totp.secret}
            </Text>
          </View>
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
          <AppButton title="有効化" onPress={totp.handleConfirmEnable} loading={totp.loading} disabled={totp.loading} fullWidth />
        </>
      ) : (
        <>
          <Text style={styles.subtitle}>ログイン時に認証コードの入力が必要になります。</Text>
          <AppButton title="セットアップを開始" onPress={totp.handleStartEnable} loading={totp.loading} disabled={totp.loading} fullWidth />
        </>
      )}
      {memberName || familyName ? <View style={styles.accountSection}>
        <Text style={styles.statusTitle}>アカウントの確認</Text>
        <View style={[cards.listCard, styles.statusCard]}>
          {familyName ? <Text style={styles.accountText}>ログインする世帯　{familyName}</Text> : null}
          {memberName ? <Text style={styles.accountText}>ログインメンバー　{memberName}</Text> : null}
        </View>
      </View> : null}
      </ScrollView>}
    </View>
  );
}

const createStyles = (colors: ReturnType<typeof useThemeColors>) => {
  return StyleSheet.create({
  content: { padding: spacing.lg },
  header: { ...screenLayout.header, marginHorizontal: -spacing.lg, marginTop: -spacing.lg, marginBottom: spacing.lg },
  headerSpacer: { width: 44 },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: spacing.sm, color: colors.text.main },
  subtitle: { fontSize: 15, color: colors.text.muted, marginBottom: spacing.lg },
  statusCard: { gap: spacing.sm },
  statusTitle: { fontSize: 17, fontWeight: '700', color: colors.text.main },
  accountSection: { gap: spacing.sm, marginTop: spacing.lg },
  accountText: { color: colors.text.main, lineHeight: 22 },
  secretBox: { marginBottom: spacing.md },
  secret: {
    fontFamily: 'monospace',
    fontSize: 14,
  },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    padding: 14,
    marginBottom: spacing.md - 4,
    fontSize: 16,
    backgroundColor: colors.surface,
    color: colors.text.main,
  },
});
};
