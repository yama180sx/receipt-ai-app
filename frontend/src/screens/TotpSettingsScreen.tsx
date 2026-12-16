import { useMemo as useStyleMemo } from 'react';
import { useThemeColors } from '../hooks/useThemeColors';
import { useThemedLayout } from '../hooks/useThemedLayout';
import React from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { AppBackButton, AppButton } from '../components/ui';
import { useTotpSettings } from '../features/auth';
import { spacing } from '../theme/spacing';
import { screenLayout } from '../theme/screenLayout';

type Props = {
  totpEnabled: boolean;
  onBack: () => void;
  onChanged: (enabled: boolean) => void;
};

export function TotpSettingsScreen({ totpEnabled, onBack, onChanged }: Props) {
  const colors = useThemeColors();
  const styles = useStyleMemo(() => createStyles(colors), [colors]);
  const { screen, cards } = useThemedLayout();
  const totp = useTotpSettings({ onChanged });

  return (
    <View style={[screen.container, styles.content]}>
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
        <AppBackButton onPress={onBack} />
        <Text style={styles.title}>二要素認証</Text>
        <View style={styles.headerSpacer} />
      </View>
      <Text style={styles.title}>二要素認証</Text>

      {totpEnabled ? (
        <>
          <Text style={styles.subtitle}>現在: 有効</Text>
          <Text style={styles.subtitle}>
            二要素認証は全メンバー必須のため、無効にできません。
          </Text>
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
    </View>
  );
}

const createStyles = (colors: ReturnType<typeof useThemeColors>) => {
  const adm = colors.semantic.admin;
  return StyleSheet.create({
  content: { padding: spacing.lg },
  header: { ...screenLayout.header, marginHorizontal: -spacing.lg, marginTop: -spacing.lg, marginBottom: spacing.lg },
  headerSpacer: { width: 44 },
  title: { fontSize: 24, fontWeight: 'bold', marginBottom: spacing.sm, color: colors.text.main },
  subtitle: { fontSize: 15, color: colors.text.muted, marginBottom: spacing.lg },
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
  },
});
};
