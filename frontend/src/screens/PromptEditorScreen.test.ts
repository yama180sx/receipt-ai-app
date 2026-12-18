import React from 'react';
import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';

const { renderToStaticMarkup } = createRequire(import.meta.url)('react-dom/server') as { renderToStaticMarkup: (element: React.ReactElement) => string };
vi.mock('react-native', () => ({
  View: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  ScrollView: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  Text: ({ children }: { children: React.ReactNode }) => React.createElement('span', null, children),
  ActivityIndicator: () => React.createElement('span', null, '読み込み中'),
}));
vi.mock('../components/ui', () => ({ AppBackButton: () => null, AppButton: ({ title }: { title: string }) => React.createElement('button', null, title) }));
vi.mock('../features/admin', () => ({
  usePromptEditor: () => ({ templates: [], isLoading: false, isSaving: false, isMutating: false, isFormVisible: false, isDirty: false, selectedKey: 'RECEIPT_ANALYSIS', error: null, loadError: '取得失敗', fetchPrompts: vi.fn() }),
  PromptEditorForm: () => React.createElement('span', null, 'フォーム'),
  PromptEditorList: () => React.createElement('span', null, '空の一覧'),
}));
vi.mock('../features/admin/styles/promptEditorStyles', () => ({ usePromptEditorStyles: () => ({}) }));
vi.mock('../hooks/useThemeColors', () => ({ useThemeColors: () => ({ link: '#000' }) }));
vi.mock('../hooks/useThemedLayout', () => ({ useThemedLayout: () => ({ screen: {} }) }));
vi.mock('../hooks/useUnsavedChangesGuard', () => ({ useUnsavedChangesGuard: () => ({ guard: vi.fn(), guardNavigation: vi.fn(), onEditStateChange: vi.fn() }) }));
vi.mock('../theme/screenLayout', () => ({ screenLayout: {} }));
import { PromptEditorScreen } from './PromptEditorScreen';

describe('プロンプト一覧の取得失敗', () => {
  it('失敗と再読み込みを表示し、0件の一覧を表示しない', () => {
    const html = renderToStaticMarkup(React.createElement(PromptEditorScreen, { onBack: vi.fn() }));
    expect(html).toContain('取得失敗');
    expect(html).toContain('再読み込み');
    expect(html).not.toContain('空の一覧');
  });
});
