import React from 'react';
import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';

const { renderToStaticMarkup } = createRequire(import.meta.url)('react-dom/server') as {
  renderToStaticMarkup: (element: React.ReactElement) => string;
};

vi.mock('react-native', () => ({
  View: 'div', Text: 'span', ActivityIndicator: 'span',
  ScrollView: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  TouchableOpacity: ({ children, disabled }: { children: React.ReactNode; disabled?: boolean }) => React.createElement('button', { disabled }, children),
  TextInput: ({ accessibilityLabel, autoComplete, editable }: { accessibilityLabel?: string; autoComplete?: string; editable?: boolean }) => React.createElement('input', { 'aria-label': accessibilityLabel, autoComplete, disabled: editable === false }),
}));
vi.mock('../../../theme', () => ({ formStyles: { field: {} } }));
vi.mock('../styles/authScreenStyles', () => ({ useAuthScreenStyles: () => ({}) }));
vi.mock('../../../hooks/useThemeColors', () => ({ useThemeColors: () => ({ text: { muted: '#526274', inverse: '#fff' } }) }));

import { InviteCodeStep } from './InviteCodeStep';
import { MemberSelectStep } from './MemberSelectStep';
import { PasswordStep } from './PasswordStep';
import { TotpSetupStep } from './TotpSetupStep';
import { TotpVerifyStep } from './TotpVerifyStep';

describe('ログイン画面の案内', () => {
  it('招待コードの入力先と世帯確認を表示する', () => {
    const html = renderToStaticMarkup(React.createElement(InviteCodeStep, { inviteCode: '', loading: false, accentColor: '#245ce5', onInviteCodeChange: vi.fn(), onSubmit: vi.fn() }));
    expect(html).toContain('aria-label="招待コード"');
    expect(html).toContain('世帯を確認して次へ');
  });

  it('メンバーがいないときの案内を表示する', () => {
    const html = renderToStaticMarkup(React.createElement(MemberSelectStep, { familyName: '世帯', members: [], loading: false, accentColor: '#245ce5', onSelectMember: vi.fn(), onResetToInvite: vi.fn() }));
    expect(html).toContain('メンバーが見つかりません');
  });

  it('パスワード入力を認証中は操作できないようにする', () => {
    const html = renderToStaticMarkup(React.createElement(PasswordStep, { familyName: '世帯', memberName: 'メンバー', password: '', loading: true, accentColor: '#245ce5', onPasswordChange: vi.fn(), onSubmit: vi.fn(), onBackToMember: vi.fn(), onResetToInvite: vi.fn() }));
    expect(html).toContain('aria-label="パスワード"');
    expect(html).toContain('autoComplete="current-password"');
    expect(html).toContain('disabled=""');
  });

  it.each([TotpSetupStep, TotpVerifyStep])('認証コードの入力に自動入力とラベルを付ける', (Component) => {
    const html = renderToStaticMarkup(React.createElement(Component, { familyName: '世帯', totpSecret: null, totpCode: '', loading: false, accentColor: '#245ce5', onTotpCodeChange: vi.fn(), onSubmit: vi.fn(), onInputFocus: vi.fn() }));
    expect(html).toContain('aria-label="認証アプリの6桁コード"');
    expect(html).toContain('autoComplete="one-time-code"');
  });
});
