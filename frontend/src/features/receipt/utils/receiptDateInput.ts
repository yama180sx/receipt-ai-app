const RECEIPT_TIME_ZONE = 'Asia/Tokyo';

function getReceiptDateParts(value: string | null | undefined) {
  if (!value) return null;
  const date = new Date(value.trim());
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: RECEIPT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? '';
  return { year: part('year'), month: part('month'), day: part('day'), hour: part('hour'), minute: part('minute') };
}

/** Receipt API timestamps are UTC instants; the edit field represents Japan local receipt time. */
export function formatReceiptDateInput(value: string | null | undefined): string {
  if (!value) return '';

  const input = value.trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(input)) return input;
  const parts = getReceiptDateParts(input);
  return parts ? `${parts.year}-${parts.month}-${parts.day} ${parts.hour}:${parts.minute}` : '';
}

export function formatReceiptDateTimeDisplay(value: string | null | undefined): string {
  const parts = getReceiptDateParts(value);
  return parts ? `${parts.year}/${parts.month}/${parts.day} ${parts.hour}:${parts.minute}` : '';
}

export function formatReceiptDateDisplay(value: string | null | undefined): string {
  const parts = getReceiptDateParts(value);
  return parts ? `${parts.year}/${parts.month}/${parts.day}` : '';
}
