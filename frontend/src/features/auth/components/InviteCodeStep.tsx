import React from 'react';
import { ActivityIndicator, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { formStyles } from '../../../theme';
import { useAuthScreenStyles } from '../styles/authScreenStyles';
import { useThemeColors } from '../../../hooks/useThemeColors';

type Props = {
  inviteCode: string;
  loading: boolean;
  accentColor: string;
  onInviteCodeChange: (value: string) => void;
  onSubmit: () => void;
};

export const InviteCodeStep: React.FC<Props> = ({
  inviteCode,
  loading,
  accentColor,
  onInviteCodeChange,
  onSubmit,
}) => {
  const authScreenStyles = useAuthScreenStyles();
  const colors = useThemeColors();
  return (
  <>
    <Text style={authScreenStyles.familyLabel}>おかえりなさい</Text>
    <Text style={authScreenStyles.subtitle}>まず招待コードで、ログインする世帯を確認します。</Text>
    <View style={[formStyles.field, authScreenStyles.inputWrapper]}>
      <TextInput
        style={authScreenStyles.input}
        placeholder="管理者から受け取った招待コード"
        placeholderTextColor={colors.text.muted}
        value={inviteCode}
        onChangeText={onInviteCodeChange}
        autoCapitalize="characters"
        autoCorrect={false}
        editable={!loading}
        accessibilityLabel="招待コード"
        onSubmitEditing={onSubmit}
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
        <Text style={authScreenStyles.primaryButtonText}>世帯を確認して次へ</Text>
      )}
    </TouchableOpacity>
    <Text style={authScreenStyles.helper}>招待コードが分からない場合は、世帯の管理者に確認してください。</Text>
  </>
  );
};
