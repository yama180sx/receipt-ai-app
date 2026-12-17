import React from 'react';
import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';
import type { ReceiptDetail } from '../../../api/generated';

const { renderToStaticMarkup } = createRequire(import.meta.url)('react-dom/server') as { renderToStaticMarkup: (node: React.ReactElement) => string };
vi.mock('react-native', () => ({
  View: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  Text: ({ children }: { children: React.ReactNode }) => React.createElement('span', null, children),
  TouchableOpacity: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  Image: () => React.createElement('img'),
}));
vi.mock('../../../components/ui', () => ({ AppButton: ({ title }: { title: string }) => React.createElement('button', null, title) }));
vi.mock('../styles/statsScreenStyles', () => ({ useStatsScreenStyles: () => ({}) }));
import { StatsLatestReceiptPreview } from './StatsLatestReceiptPreview';

describe('家計のレシート画像', () => {
  const receipt = { id: 1, storeName: 'お店', totalAmount: 100, imagePath: 'receipt.webp', items: [] } as ReceiptDetail;
  it('取得中と取得失敗を区別し、失敗時は再読み込みを表示する', () => {
    const base = { receipt, imageSource: null, onPress: vi.fn(), onRetryImage: vi.fn() };
    const loading = renderToStaticMarkup(React.createElement(StatsLatestReceiptPreview, { ...base, imageLoading: true }));
    expect(loading).toContain('画像を読み込み中');
    expect(loading).not.toContain('画像を再読み込み');
    const failed = renderToStaticMarkup(React.createElement(StatsLatestReceiptPreview, { ...base, imageLoading: false }));
    expect(failed).toContain('画像を取得できませんでした');
    expect(failed).toContain('画像を再読み込み');
    expect(failed).not.toContain('画像なし');
  });
});
