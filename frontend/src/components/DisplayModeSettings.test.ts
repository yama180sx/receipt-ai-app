import React from 'react';
import { createRequire } from 'node:module';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { renderToStaticMarkup } = createRequire(import.meta.url)('react-dom/server') as {
  renderToStaticMarkup: (element: React.ReactElement) => string;
};

const context = vi.hoisted(() => ({
  mode: 'auto' as 'auto' | 'mobile' | 'web',
  isReady: true,
  setMode: vi.fn(),
}));

vi.mock('react-native', () => ({
  Text: ({ children }: { children: React.ReactNode }) => React.createElement('span', null, children),
  View: 'div',
}));
vi.mock('./ui', () => ({
  AppButton: ({ title, selected, disabled, variant }: {
    title: string;
    selected: boolean;
    disabled: boolean;
    variant: string;
  }) => React.createElement('button', { disabled, 'aria-pressed': selected, 'data-variant': variant }, title),
}));
vi.mock('../contexts/DisplayModeContext', () => ({ useDisplayMode: () => context }));
vi.mock('../hooks/useThemeColors', () => ({ useThemeColors: () => ({ text: { main: '#17202d', muted: '#526274' } }) }));
vi.mock('../utils/alertMessage', () => ({ showAlert: vi.fn() }));

import { DisplayModeSettings } from './DisplayModeSettings';

describe('表示幅設定', () => {
  beforeEach(() => {
    context.mode = 'auto';
    context.isReady = true;
  });

  it('選択済みを塗りつぶし、他の選択肢を枠線付きのボタンで表示する', () => {
    context.mode = 'mobile';
    const html = renderToStaticMarkup(React.createElement(DisplayModeSettings));
    expect(html).toContain('aria-pressed="true" data-variant="primary">✓ スマホ');
    expect(html).toContain('aria-pressed="false" data-variant="outline">自動');
    expect(html).toContain('aria-pressed="false" data-variant="outline">Web');
  });

  it('読み込み中は現在の選択を表示せず、変更を無効にする', () => {
    context.isReady = false;
    const html = renderToStaticMarkup(React.createElement(DisplayModeSettings));
    expect((html.match(/disabled=""/g) ?? []).length).toBe(3);
    expect(html).not.toContain('aria-pressed="true"');
  });
});
