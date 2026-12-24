import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useAuthScreenStyles } from '../features/auth';
import { useThemeColors } from '../hooks/useThemeColors';
import { authenticateWithBiometric } from '../services/biometricService';
import { spacing } from '../theme/spacing';

type Props = {
  memberName?: string;
  onUnlocked: () => void;
  onUsePassword: () => void;
};

export function BiometricLockScreen({ memberName, onUnlocked, onUsePassword }: Props) {
  const authScreenStyles = useAuthScreenStyles();
  const colors = useThemeColors();
  const [isAuthenticating, setIsAuthenticating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const tryUnlock = useCallback(async () => {
    setIsAuthenticating(true);
    setErrorMessage(null);
    try {
      const success = await authenticateWithBiometric();
      if (success) {
        onUnlocked();
      } else {
        setErrorMessage('生体認証に失敗しました。もう一度お試しください。');
      }
    } catch {
      setErrorMessage('生体認証を利用できませんでした。');
    } finally {
      setIsAuthenticating(false);
    }
  }, [onUnlocked]);

  useEffect(() => {
    void tryUnlock();
  }, [tryUnlock]);

  return (
    <View style={[authScreenStyles.container, styles.container]}>
      <View style={authScreenStyles.content}>
      <Text style={authScreenStyles.title}>おかえりなさい</Text>
      <View style={authScreenStyles.panel}>
      {memberName ? (
        <Text style={authScreenStyles.subtitle}>{memberName} としてログイン済み</Text>
      ) : (
        <Text style={authScreenStyles.subtitle}>生体認証でロックを解除してください</Text>
      )}

      {isAuthenticating ? (
        <ActivityIndicator size="large" color={colors.link} style={styles.spinner} />
      ) : (
        <TouchableOpacity style={authScreenStyles.primaryButton} onPress={tryUnlock} accessibilityRole="button">
          <Text style={authScreenStyles.primaryButtonText}>顔・指紋でロック解除</Text>
        </TouchableOpacity>
      )}

      {errorMessage ? <Text style={[styles.error, { color: colors.semantic.deficit.text }]}>{errorMessage}</Text> : null}

      <TouchableOpacity style={authScreenStyles.linkButton} onPress={onUsePassword} disabled={isAuthenticating} accessibilityRole="button">
        <Text style={authScreenStyles.linkButtonText}>パスワードでログイン</Text>
      </TouchableOpacity>
      <Text style={authScreenStyles.helper}>認証情報は端末のOSで確認されます。</Text>
      </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl + spacing.sm,
  },
  spinner: {
    marginVertical: spacing.lg,
  },
  error: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: spacing.md - 4,
  },
});
