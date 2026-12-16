import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { DevEnvironmentBanner } from '../components/DevEnvironmentBanner';
import { getAppDisplayName } from '../config/appEnv';
import {
  useAuthScreenStyles,
  InviteCodeStep,
  MemberSelectStep,
  PasswordStep,
  TotpSetupStep,
  TotpVerifyStep,
  useLoginFlow,
} from '../features/auth';
import type { LoginResult } from '../types/auth';
import { useIsWideLayout } from '../hooks/useIsWideLayout';

type Props = {
  onLoginSuccess: (result: LoginResult, context: { familyName: string; inviteCode: string }) => void;
};

/** Issue #100-7 (#431): step router のみ — 認証ロジックは features/auth/useLoginFlow */
export function LoginScreen({ onLoginSuccess }: Props) {
  const flow = useLoginFlow({ onLoginSuccess });
  const authScreenStyles = useAuthScreenStyles();
  const wideLayout = useIsWideLayout();
  const isWide = Platform.OS === 'web' && wideLayout;
  const stepLabel = { invite: '1 / 4 · 世帯の確認', member: '2 / 4 · メンバーを選択', password: '3 / 4 · パスワード', totp_setup: '4 / 4 · 初回設定', totp_verify: '4 / 4 · 二要素認証' }[flow.step];
  const stepIndex = { invite: 0, member: 1, password: 2, totp_setup: 3, totp_verify: 3 }[flow.step];

  return (
    <KeyboardAvoidingView
      style={authScreenStyles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        ref={flow.scrollRef}
        contentContainerStyle={[
          authScreenStyles.scrollContent,
          flow.isTotpStep ? authScreenStyles.scrollContentTotp : authScreenStyles.scrollContentCentered,
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[authScreenStyles.content, isWide && authScreenStyles.wideContent]}>
        <DevEnvironmentBanner />
        <Text style={authScreenStyles.title}>{getAppDisplayName()}</Text>
        <Text style={authScreenStyles.tagline}>レシートで家計を管理</Text>
        <View style={isWide ? authScreenStyles.columns : undefined}>
        {isWide ? <View style={authScreenStyles.introduction}>
          <Text style={authScreenStyles.introTitle}>家族の買い物を、ひとつの家計に。</Text>
          <Text style={authScreenStyles.introText}>レシートを撮るだけで、買い物の記録がまとまります。世帯を確認してログインしましょう。</Text>
          {['世帯を確認', 'メンバーを選択', 'パスワード', '二要素認証'].map((label, index) => <Text key={label} style={[authScreenStyles.introStep, index === stepIndex && authScreenStyles.introStepActive]}>{index + 1}　{label}</Text>)}
        </View> : null}
        <View style={isWide ? authScreenStyles.formColumn : undefined}>
        <Text style={authScreenStyles.step}>STEP {stepLabel}</Text>
        <View style={authScreenStyles.panel}>
        {flow.step === 'invite' && (
          <InviteCodeStep
            inviteCode={flow.inviteCode}
            loading={flow.loading}
            accentColor={flow.accentColor}
            onInviteCodeChange={flow.setInviteCode}
            onSubmit={flow.handleResolveFamily}
          />
        )}
        {flow.step === 'member' && (
          <MemberSelectStep
            familyName={flow.family?.name}
            members={flow.members}
            loading={flow.loading}
            accentColor={flow.accentColor}
            onSelectMember={flow.handleSelectMember}
            onResetToInvite={flow.resetToInvite}
          />
        )}
        {flow.step === 'password' && (
          <PasswordStep
            familyName={flow.family?.name}
            memberName={flow.selectedMember?.name}
            password={flow.password}
            loading={flow.loading}
            accentColor={flow.accentColor}
            onPasswordChange={flow.setPassword}
            onSubmit={flow.handleLogin}
            onBackToMember={flow.goBackToMember}
            onResetToInvite={flow.resetToInvite}
          />
        )}
        {flow.step === 'totp_setup' && (
          <TotpSetupStep
            familyName={flow.family?.name}
            totpSecret={flow.totpSecret}
            totpCode={flow.totpCode}
            loading={flow.loading}
            accentColor={flow.accentColor}
            onTotpCodeChange={flow.setTotpCode}
            onSubmit={flow.handleConfirmTotpSetup}
            onInputFocus={flow.scrollToFormBottom}
          />
        )}
        {flow.step === 'totp_verify' && (
          <TotpVerifyStep
            familyName={flow.family?.name}
            totpCode={flow.totpCode}
            loading={flow.loading}
            accentColor={flow.accentColor}
            onTotpCodeChange={flow.setTotpCode}
            onSubmit={flow.handleVerifyTotp}
            onInputFocus={flow.scrollToFormBottom}
          />
        )}
        </View>
        </View>
        </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
