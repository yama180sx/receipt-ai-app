import React from 'react';
import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';
import type { SplitEditorItemTableProps } from './SplitEditorItemTable';

const { renderToStaticMarkup } = createRequire(import.meta.url)('react-dom/server') as {
  renderToStaticMarkup: (element: React.ReactElement) => string;
};
vi.mock('react-native', () => ({
  View: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  ScrollView: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  Text: ({ children }: { children: React.ReactNode }) => React.createElement('span', null, children),
  useWindowDimensions: () => ({ width: 420, fontScale: 1 }),
}));
vi.mock('../../../components/ui', () => ({ AppButton: ({ title }: { title: string }) => React.createElement('button', null, title) }));
vi.mock('../styles/splitEditorItemTableStyles', () => ({ useSplitEditorItemTableStyles: () => ({}) }));
vi.mock('./SplitEditorMemberSplitInputs', () => ({ SplitEditorMemberSplitInputs: ({ label, disabled, isFirst, amountValue }: { label: string; disabled?: boolean; isFirst: boolean; amountValue: number }) => React.createElement('span', { 'data-label': label, 'data-disabled': !!disabled || isFirst }, amountValue) }));

import { SplitEditorMobileList } from './SplitEditorMobileList';

function propsFor(memberCount: number): SplitEditorItemTableProps {
  return {
    isWide: false,
    receipt: { id: 1, memberId: 1, items: [{ id: 10, name: 'パン', price: 300, quantity: 1 }, { id: 11, name: '値引き', price: -30, quantity: 1 }] },
    activeMembers: Array.from({ length: memberCount }, (_, index) => ({ id: index + 1, name: `メンバー${index + 1}` })),
    editSplits: { 10: { 1: 100 }, 11: { 1: -30 } },
    receiptTotalAmount: 270, hasNegativeItems: true,
    onAmountChange: vi.fn(), onPercentChange: vi.fn(), onSplitItemEqually: vi.fn(),
    onTotalAmountChange: vi.fn(), onTotalPercentChange: vi.fn(), onSplitWholeReceiptEqually: vi.fn(),
    getMemberTotalAmount: () => 0,
  };
}

describe('スマートフォンの按分表示', () => {
  it.each([3, 4, 5, 6])('%i人分の入力と合計を表示する', (count) => {
    const html = renderToStaticMarkup(React.createElement(SplitEditorMobileList, propsFor(count)));
    for (let i = 1; i <= count; i++) {
      expect(html).toContain(`data-label="パン、メンバー${i}"`);
      expect(html).toContain(`data-label="全体合計、メンバー${i}"`);
    }
    expect(html).toContain('買い物の負担額（全品合計）');
    expect(html).toContain('この明細の負担は維持します。');
    expect(html).toContain(`data-label="全体合計、メンバー${count}" data-disabled="true"`);
  });

  it('負額明細がなければ先頭以外の合計を調整できる', () => {
    const props = propsFor(3);
    props.receipt.items = props.receipt.items.filter((item) => item.id !== 11);
    props.hasNegativeItems = false;
    const html = renderToStaticMarkup(React.createElement(SplitEditorMobileList, props));
    expect(html).toContain('data-label="全体合計、メンバー1" data-disabled="true"');
    expect(html).toContain('data-label="全体合計、メンバー2" data-disabled="false"');
  });
});
