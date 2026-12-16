import React from 'react';
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { formStyles } from '../../../theme';
import { useAuthScreenStyles } from '../styles/authScreenStyles';
import { useThemeColors } from '../../../hooks/useThemeColors';

type Props = {
  familyName?: string;
  totpSecret: string | null;
  totpCode: string;
  loading: boolean;
  accentColor: string;
  onTotpCodeChange: (value: string) => void;
  onSubmit: () => void;
  onInputFocus: () => void;
};

export const TotpSetupStep: React.FC<Props> = ({
  familyName,
  totpSecret,
  totpCode,
  loading,
  accentColor,
  onTotpCodeChange,
  onSubmit,
  onInputFocus,
}) => {
  const authScreenStyles = useAuthScreenStyles();
  const colors = useThemeColors();
  return (
  <>
    <Text style={authScreenStyles.familyLabel}>{familyName}</Text>
    <Text style={authScreenStyles.subtitle}>二要素認証の設定（初回ログイン）</Text>
    <Text style={authScreenStyles.helper}>1. 認証アプリでアカウントを追加します。{'\n'}2. 以下のキーを登録します。{'\n'}3. アプリに表示された6桁のコードを入力します。</Text>
    {totpSecret ? (
      <View style={authScreenStyles.secretBox}>
        <Text style={authScreenStyles.secretLabel}>認証アプリに登録するキー</Text>
        <Text style={authScreenStyles.secretText} selectable>
          {totpSecret}
        </Text>
      </View>
    ) : null}
    <View style={[formStyles.field, authScreenStyles.inputWrapper]}>
      <TextInput
        style={authScreenStyles.input}
        placeholder="6桁コード"
        placeholderTextColor={colors.text.muted}
        value={totpCode}
        onChangeText={onTotpCodeChange}
        onFocus={onInputFocus}
        keyboardType="number-pad"
        maxLength={6}
        editable={!loading}
        accessibilityLabel="認証アプリの6桁コード"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
      />
    </View>
    <TouchableOpacity
      style={[authScreenStyles.primaryButton, { backgroundColor: accentColor }, loading && authScreenStyles.buttonDisabled]}
      onPress={onSubmit}
      disabled={loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: loading, busy: loading }}
    >
      {loading ? (
        <ActivityIndicator color={colors.text.inverse} />
      ) : (
        <Text style={authScreenStyles.primaryButtonText}>設定を完了</Text>
      )}
    </TouchableOpacity>
  </>
  );
};
