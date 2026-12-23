import React from 'react';
import { createRequire } from 'node:module';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { renderToStaticMarkup } = createRequire(import.meta.url)('react-dom/server') as {
  renderToStaticMarkup: (element: React.ReactElement) => string;
};

const context = vi.hoisted(() => ({
  preference: 'system' as 'system' | 'light' | 'dark',
  ready: true,
  loadFailed: false,
  retryLoad: vi.fn(),
  setPreference: vi.fn(),
}));

vi.mock('react-native', () => ({
  Text: ({ children }: { children: React.ReactNode }) => React.createElement('span', null, children),
  View: 'div',
}));
vi.mock('./ui', () => ({
  AppButton: ({ title, selected, disabled }: { title: string; selected?: boolean; disabled?: boolean }) =>
    React.createElement('button', { disabled, 'aria-pressed': selected }, title),
}));
vi.mock('../contexts/ColorSchemeContext', () => ({ useColorSchemePreference: () => context }));
vi.mock('../hooks/useThemeColors', () => ({
  useThemeColors: () => ({ text: { main: '#17202d', muted: '#526274' }, semantic: { deficit: { text: '#b91c1c' } } }),
}));
vi.mock('../utils/alertMessage', () => ({ showAlert: vi.fn() }));

import { ColorSchemeSettings } from './ColorSchemeSettings';

describe('色設定画面', () => {
  beforeEach(() => {
    context.preference = 'system';
    context.ready = true;
    context.loadFailed = false;
  });

  it('保存された選択肢を選択済みとして表示する', () => {
    context.preference = 'dark';
    const html = renderToStaticMarkup(React.createElement(ColorSchemeSettings));
    expect(html).toContain('aria-pressed="true">✓ 暗い');
    expect(html).toContain('aria-pressed="false">明るい');
  });

  it('取得失敗時は再読み込みを案内し、設定変更を無効にする', () => {
    context.loadFailed = true;
    const html = renderToStaticMarkup(React.createElement(ColorSchemeSettings));
    expect(html).toContain('保存済みの設定を読み込めませんでした');
    expect(html).toContain('再読み込み');
    expect((html.match(/disabled=""/g) ?? []).length).toBe(3);
    expect(html).not.toContain('aria-pressed="true"');
  });

  it('読み込み中は設定変更を無効にする', () => {
    context.ready = false;
    const html = renderToStaticMarkup(React.createElement(ColorSchemeSettings));
    expect((html.match(/disabled=""/g) ?? []).length).toBe(3);
    expect(html).not.toContain('aria-pressed="true"');
  });
});
