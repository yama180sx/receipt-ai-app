import React from 'react';
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { formStyles } from '../../../theme';
import { useAuthScreenStyles } from '../styles/authScreenStyles';
import { useThemeColors } from '../../../hooks/useThemeColors';

type Props = {
  familyName?: string;
  totpCode: string;
  loading: boolean;
  accentColor: string;
  onTotpCodeChange: (value: string) => void;
  onSubmit: () => void;
  onInputFocus: () => void;
};

export const TotpVerifyStep: React.FC<Props> = ({
  familyName,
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
    <Text style={authScreenStyles.subtitle}>認証アプリを開き、表示されている6桁のコードを入力してください。</Text>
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
        <Text style={authScreenStyles.primaryButtonText}>確認</Text>
      )}
    </TouchableOpacity>
    <Text style={authScreenStyles.helper}>コードが合わない場合は、認証アプリに表示中の最新コードを確認してください。</Text>
  </>
  );
};
