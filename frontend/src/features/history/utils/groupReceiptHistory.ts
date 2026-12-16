import type { ReceiptDetail } from '../../../types/receipt';
import { formatReceiptDateDisplay } from '../../receipt/utils/receiptDateInput';

/** APIの並び順を維持し、連続する同じ購入日をまとめる。 */
export function groupReceiptHistory(receipts: ReceiptDetail[]) {
  const sections: Array<{ title: string; data: ReceiptDetail[] }> = [];
  for (const receipt of receipts) {
    const title = formatReceiptDateDisplay(receipt.date) || '日付不明';
    const last = sections[sections.length - 1];
    if (last?.title === title) last.data.push(receipt);
    else sections.push({ title, data: [receipt] });
  }
  return sections;
}
