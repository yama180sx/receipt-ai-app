import type { ReceiptDetail } from '../../../types/receipt';

/** 一覧の取得と、指定されたレシートの取得失敗を区別する。 */
export async function resolveReceiptTarget(
  items: ReceiptDetail[],
  targetId: number | undefined,
  fetchReceipt: (id: number) => Promise<ReceiptDetail>,
): Promise<{ target: ReceiptDetail | null; failed: boolean }> {
  if (!targetId) return { target: null, failed: false };
  const existing = items.find((item) => item.id === targetId);
  if (existing) return { target: existing, failed: false };
  try {
    return { target: await fetchReceipt(targetId), failed: false };
  } catch {
    return { target: null, failed: true };
  }
}
