import React from 'react';
import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';

const { renderToStaticMarkup } = createRequire(import.meta.url)('react-dom/server') as {
  renderToStaticMarkup: (element: React.ReactElement) => string;
};
vi.mock('react-native', () => ({
  Platform: { OS: 'web' },
  StyleSheet: { create: (styles: object) => styles },
  ScrollView: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  View: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  Text: ({ children }: { children: React.ReactNode }) => React.createElement('span', null, children),
}));
vi.mock('../components/ui', () => ({
  AppBackButton: () => React.createElement('button', null, '戻る'),
  AppListItem: ({ title, subtitle }: { title: string; subtitle?: string }) => React.createElement('button', null, title, subtitle),
}));
vi.mock('../contexts/DisplayModeContext', () => ({ useDisplayMode: () => ({ mode: 'auto' }) }));
vi.mock('../hooks/useThemeColors', () => ({ useThemeColors: () => ({ text: { main: '#000', muted: '#555' } }) }));
vi.mock('../hooks/useThemedLayout', () => ({ useThemedLayout: () => ({ screen: {} }) }));
import { OtherScreen } from './OtherScreen';

describe('その他画面', () => {
  const actions = { onBack: vi.fn(), onTray: vi.fn(), onReview: vi.fn(), onLearning: vi.fn(), onSecurity: vi.fn(), onDisplay: vi.fn(), onAdmin: vi.fn() };
  it.each([false, true])('共通の確認・設定項目を表示する（管理者: %s）', (isAdmin) => {
    const html = renderToStaticMarkup(React.createElement(OtherScreen, { ...actions, memberName: '確認ユーザー', isAdmin }));
    for (const label of ['確認トレイ', '商品分類を確認', '分類学習データ', 'セキュリティ設定', '表示設定']) expect(html).toContain(label);
    expect(html.includes('管理者メニュー')).toBe(isAdmin);
    expect(html).toContain('確認ユーザー');
    expect(html).toContain('画面の色・表示幅');
  });
});
