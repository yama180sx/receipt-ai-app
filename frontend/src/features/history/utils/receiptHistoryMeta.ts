import { formatReceiptDateTimeDisplay } from '../../receipt/utils/receiptDateInput';
import type { FamilyMemberSummary } from '../../../types/settlement';

export function receiptHistoryMeta(date: string | undefined, memberId: number | undefined, members: FamilyMemberSummary[], itemCount: number): string {
  const dateTime = formatReceiptDateTimeDisplay(date);
  const time = dateTime ? dateTime.slice(-5) : '';
  const member = members.find((item) => item.id === memberId)?.name;
  return [time, member, `${itemCount}点`].filter(Boolean).join(' · ');
}
