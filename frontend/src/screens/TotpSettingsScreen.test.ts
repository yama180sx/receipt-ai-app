import React from 'react';
import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';

const { renderToStaticMarkup } = createRequire(import.meta.url)('react-dom/server') as {
  renderToStaticMarkup: (element: React.ReactElement) => string;
};
vi.mock('react-native', () => ({
  StyleSheet: { create: (styles: object) => styles },
  ScrollView: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  View: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  Text: ({ children }: { children: React.ReactNode }) => React.createElement('span', null, children),
  TextInput: () => React.createElement('input'),
}));
vi.mock('../components/ui', () => ({ AppBackButton: () => null, AppButton: () => null }));
vi.mock('../features/auth', () => ({ useTotpSettings: () => ({ status: { loading: false, failed: false, data: true } }) }));
vi.mock('../hooks/useIsWideLayout', () => ({ useIsWideLayout: () => true }));
vi.mock('../hooks/useThemedLayout', () => ({ useThemedLayout: () => ({ screen: {}, cards: {} }) }));
vi.mock('../hooks/useThemedStyles', () => ({ useThemedStyles: () => ({ colors: { surface: '#fff', border: '#ddd', text: { main: '#000' } }, styles: {} }) }));
vi.mock('../components/RouteLoadState', () => ({ RouteLoadState: () => null }));
vi.mock('../theme/screenLayout', () => ({ screenLayout: {} }));
import { TotpSettingsScreen } from './TotpSettingsScreen';

describe('セキュリティ画面', () => {
  it('有効状態とログイン中の世帯・メンバーを表示する', () => {
    const html = renderToStaticMarkup(React.createElement(TotpSettingsScreen, { onBack: vi.fn(), memberName: '利用者', familyName: '確認世帯' }));
    expect(html).toContain('ログイン保護');
    expect(html).toContain('>有効</span>');
    expect(html).toContain('ログイン時の確認');
    expect(html).toContain('ログインする世帯');
    expect(html).toContain('確認世帯');
    expect(html).toContain('ログインメンバー');
    expect(html).toContain('利用者');
  });
});
