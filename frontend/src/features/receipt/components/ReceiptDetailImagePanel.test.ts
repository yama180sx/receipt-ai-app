import React from 'react';
import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';
import type { ReceiptDetail } from '../../../types/receipt';

const { renderToStaticMarkup } = createRequire(import.meta.url)('react-dom/server') as {
  renderToStaticMarkup: (element: React.ReactElement) => string;
};
vi.mock('react-native', () => ({
  View: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  Text: ({ children }: { children: React.ReactNode }) => React.createElement('span', null, children),
}));
vi.mock('../../../components/ui', () => ({ AppButton: ({ title }: { title: string }) => React.createElement('button', null, title) }));
vi.mock('./ReceiptImageViewer', () => ({ ReceiptImageViewer: () => React.createElement('span', null, '画像プレビュー') }));
vi.mock('../styles/receiptDetailStyles', () => ({ useReceiptDetailStyles: () => ({}) }));
import { ReceiptDetailImagePanel } from './ReceiptDetailImagePanel';

describe('レシート詳細の画像', () => {
  const receipt = { id: 1, imagePath: 'receipt.webp' } as ReceiptDetail;
  it('通常表示では画像を閉じた状態から開ける', () => {
    const html = renderToStaticMarkup(React.createElement(ReceiptDetailImagePanel, { receipt, imageSource: { uri: 'blob:test' }, isWide: false, loading: false, onRetry: vi.fn() }));
    expect(html).toContain('レシート画像を見る');
    expect(html).not.toContain('画像プレビュー');
  });
  it('スマートフォンの比較表示では画像を開いた状態で表示する', () => {
    const html = renderToStaticMarkup(React.createElement(ReceiptDetailImagePanel, { receipt, imageSource: { uri: 'blob:test' }, isWide: false, loading: false, onRetry: vi.fn(), initiallyVisible: true }));
    expect(html).toContain('レシート画像を閉じる');
    expect(html).toContain('画像プレビュー');
  });
  it('広い編集画面では画像を表示し、取得失敗時は再読み込みできる', () => {
    const base = { receipt, isWide: true, loading: false, onRetry: vi.fn() };
    expect(renderToStaticMarkup(React.createElement(ReceiptDetailImagePanel, { ...base, imageSource: { uri: 'blob:test' } }))).toContain('画像プレビュー');
    const failed = renderToStaticMarkup(React.createElement(ReceiptDetailImagePanel, { ...base, imageSource: null }));
    expect(failed).toContain('画像を取得できませんでした');
    expect(failed).toContain('再読み込み');
  });
});
