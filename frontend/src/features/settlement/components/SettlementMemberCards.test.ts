import React from 'react';
import { createRequire } from 'node:module';
import { describe, expect, it, vi } from 'vitest';
import type { SettlementMemberSummary } from '../../../types/settlement';

const { renderToStaticMarkup } = createRequire(import.meta.url)('react-dom/server') as {
  renderToStaticMarkup: (element: React.ReactElement) => string;
};
vi.mock('react-native', () => ({
  StyleSheet: { create: (styles: object) => styles },
  View: ({ children }: { children: React.ReactNode }) => React.createElement('div', null, children),
  Text: ({ children }: { children: React.ReactNode }) => React.createElement('span', null, children),
}));
vi.mock('../../../hooks/useThemedStyles', () => ({ useThemedStyles: () => ({ styles: {}, colors: { text: { muted: '#555' } } }) }));
vi.mock('../../../theme', () => ({ theme: {} }));
import { SettlementMemberCards } from './SettlementMemberCards';

const member = (balance: number, baseBalance: number): SettlementMemberSummary => ({
  memberId: 1, name: '利用者', totalPaid: 5000, totalOwed: 3000,
  baseBalance, transferredOut: 0, transferredIn: 0, balance,
});

describe('精算のメンバーカード', () => {
  it.each([[1000, '受け取る'], [-1000, '支払う']])('残額 %i の方向を先に表示する', (balance, label) => {
    const html = renderToStaticMarkup(React.createElement(SettlementMemberCards, { summaryData: [member(balance, balance)], isWide: false }));
    expect(html).toContain(label);
    expect(html.indexOf(label)).toBeLessThan(html.indexOf('実際の立替支払額'));
    expect(html).toContain('¥1,000');
  });
  it('送金で残額がゼロになった場合は精算完了と表示する', () => {
    const html = renderToStaticMarkup(React.createElement(SettlementMemberCards, { summaryData: [member(0, 1000)], isWide: false }));
    expect(html).toContain('精算完了');
    expect(html).toContain('精算済');
  });
});
