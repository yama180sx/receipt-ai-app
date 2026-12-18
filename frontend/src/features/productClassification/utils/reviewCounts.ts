import type { ProductClassificationReviewItem, ProductTypeStatus } from '../../../api/generated';

export function countReviewStatuses(items: ProductClassificationReviewItem[], statuses: ProductTypeStatus[]) {
  const counts: Partial<Record<ProductTypeStatus, number>> = {};
  for (const status of statuses) counts[status] = 0;
  for (const entry of items) {
    const status = entry.item.productTypeStatus;
    if (counts[status] !== undefined) counts[status] = (counts[status] ?? 0) + 1;
  }
  return counts;
}
