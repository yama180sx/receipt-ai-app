import React, { useState } from 'react';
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
  const [focused, setFocused] = useState(false);
  const authScreenStyles = useAuthScreenStyles();
  const colors = useThemeColors();
  return (
  <>
    {familyName ? <Text style={authScreenStyles.helper}>ログインする世帯　{familyName}</Text> : null}
    <Text style={authScreenStyles.familyLabel}>認証コードを入力</Text>
    <Text style={authScreenStyles.subtitle}>認証アプリを開き、表示されている6桁のコードを入力してください。</Text>
    <View style={[formStyles.field, authScreenStyles.inputWrapper]}>
      <Text style={authScreenStyles.helper}>6桁の認証コード</Text>
      <View style={authScreenStyles.codeGroup}>
        {Array.from({ length: 6 }, (_, index) => (
          <View key={index} style={[authScreenStyles.codeCell, focused && index === Math.min(totpCode.length, 5) && authScreenStyles.codeCellActive]} aria-hidden>
            <Text style={authScreenStyles.codeDigit}>{totpCode[index] ?? ''}</Text>
          </View>
        ))}
        <TextInput
          style={authScreenStyles.codeInput}
          value={totpCode}
          onChangeText={(value) => onTotpCodeChange(value.replace(/[^0-9]/g, '').slice(0, 6))}
          onFocus={() => { setFocused(true); onInputFocus(); }}
          onBlur={() => setFocused(false)}
          keyboardType="number-pad"
          caretHidden
          editable={!loading}
          accessibilityLabel="認証アプリの6桁コード"
          textContentType="oneTimeCode"
          autoComplete="one-time-code"
        />
      </View>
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
        <Text style={authScreenStyles.primaryButtonText}>確認してログイン</Text>
      )}
    </TouchableOpacity>
    <Text style={authScreenStyles.helper}>コードが合わない場合は、認証アプリに表示中の最新コードを確認してください。</Text>
  </>
  );
};
