import React from 'react';
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { formStyles } from '../../../theme';
import { useAuthScreenStyles } from '../styles/authScreenStyles';
import { useThemeColors } from '../../../hooks/useThemeColors';

type Props = {
  familyName?: string;
  memberName?: string;
  password: string;
  loading: boolean;
  accentColor: string;
  onPasswordChange: (value: string) => void;
  onSubmit: () => void;
  onBackToMember: () => void;
  onResetToInvite: () => void;
};

export const PasswordStep: React.FC<Props> = ({
  familyName,
  memberName,
  password,
  loading,
  accentColor,
  onPasswordChange,
  onSubmit,
  onBackToMember,
  onResetToInvite,
}) => {
  const authScreenStyles = useAuthScreenStyles();
  const colors = useThemeColors();
  return (
  <>
    <Text style={authScreenStyles.familyLabel}>{familyName}</Text>
    <Text style={authScreenStyles.subtitle}>{memberName} としてログイン。ご本人のパスワードを入力してください。</Text>
    <View style={[formStyles.field, authScreenStyles.inputWrapper]}>
      <TextInput
        style={authScreenStyles.input}
        placeholder="パスワードを入力"
        placeholderTextColor={colors.text.muted}
        secureTextEntry
        value={password}
        onChangeText={onPasswordChange}
        autoCapitalize="none"
        autoCorrect={false}
        editable={!loading}
        onSubmitEditing={onSubmit}
        accessibilityLabel="パスワード"
        autoComplete="current-password"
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
        <Text style={authScreenStyles.primaryButtonText}>ログインして次へ</Text>
      )}
    </TouchableOpacity>
    <Text style={authScreenStyles.helper}>次に二要素認証を行います。初回は設定画面が表示されます。</Text>
    <TouchableOpacity style={authScreenStyles.secondaryButton} onPress={onBackToMember} disabled={loading} accessibilityRole="button">
      <Text style={authScreenStyles.secondaryButtonText}>メンバー選択に戻る</Text>
    </TouchableOpacity>
    <TouchableOpacity style={authScreenStyles.linkButton} onPress={onResetToInvite} disabled={loading} accessibilityRole="button">
      <Text style={authScreenStyles.linkButtonText}>別の世帯でログイン</Text>
    </TouchableOpacity>
  </>
  );
};
