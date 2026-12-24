import { describe, expect, it } from 'vitest';
import type { ProductClassificationReviewItem } from '../../../api/generated';
import { countReviewStatuses } from './reviewCounts';

describe('商品分類の状態別件数', () => {
  it('選択中の状態に関係なく取得済みの各状態を集計する', () => {
    const items = [
      { item: { productTypeStatus: 'needs_review' } },
      { item: { productTypeStatus: 'needs_review' } },
      { item: { productTypeStatus: 'unclassified' } },
    ] as ProductClassificationReviewItem[];
    expect(countReviewStatuses(items, ['needs_review', 'unclassified', 'outside_initial_scope'])).toEqual({ needs_review: 2, unclassified: 1, outside_initial_scope: 0 });
  });
});
