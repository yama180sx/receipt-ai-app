import { getCleanText, normalizeStoreNames } from '../utils/normalizer';
import { normalizeReceiptStorePhoneNumber } from '../utils/receiptStorePhoneNumber';
import type { ReceiptDuplicateCheckInput } from '../types/receipt';
import { findDuplicateReceiptCandidates, findReceiptForDuplicate } from '../repositories/receiptRepository';

export type DuplicateCheckResult = {
  duplicateSuspected: boolean;
  existingReceiptId?: number;
};

/** 店舗マスタに未登録の場合も、確認済みのチェーン表記だけを統一する。支店名は残す。 */
export function comparableStoreName(value: string): string {
  return getCleanText(value).replace(/^ダイソー(?=\s|$)/, 'daiso');
}

const RECEIPT_TIME_ZONE_OFFSET = '+09:00';

function isValidCalendarDate(year: number, month: number, day: number): boolean {
  const value = new Date(Date.UTC(year, month - 1, day));
  return value.getUTCFullYear() === year && value.getUTCMonth() === month - 1 && value.getUTCDate() === day;
}

export function unreviewedDuplicateId(candidates: Array<{ id: number }>, reviewedIds: number[]): number | null {
  const reviewed = new Set(reviewedIds);
  return candidates.find((candidate) => !reviewed.has(candidate.id))?.id ?? null;
}

/** 同じ金額・日時に加え、電話番号または世帯別店舗マスタで正規化した店名が一致する候補を返す。 */
export async function findDuplicateCandidates(familyGroupId: number, parsedData: ReceiptDuplicateCheckInput, lookup = findDuplicateReceiptCandidates, normalize = normalizeStoreNames) {
  const rawDate = parsedData.purchaseDate || parsedData.date;
  const date = parseReceiptDate(rawDate);
  if (!date || !parsedData.storeName?.trim() || parsedData.totalAmount == null || !Number.isFinite(Number(parsedData.totalAmount))) return [];
  const dateOnlyMatch = rawDate!.trim().match(/^(\d{4})[-/.](\d{2})[-/.](\d{2})$/);
  let start: Date;
  let end: Date;
  if (dateOnlyMatch) {
    const [, year, month, day] = dateOnlyMatch;
    const datePrefix = `${year}-${month}-${day}`;
    start = new Date(`${datePrefix}T00:00:00.000${RECEIPT_TIME_ZONE_OFFSET}`);
    end = new Date(`${datePrefix}T23:59:59.999${RECEIPT_TIME_ZONE_OFFSET}`);
  } else {
    start = new Date(date.getTime() - 60_000);
    end = new Date(date.getTime() + 60_000);
  }
  const candidates = await lookup({ familyGroupId, totalAmount: Math.round(Number(parsedData.totalAmount)), date: { gte: start, lte: end } });
  if (candidates.length === 0) return [];
  const phoneNumber = normalizeReceiptStorePhoneNumber(parsedData.storePhoneNumber);
  const names = await normalize([parsedData.storeName, ...candidates.map((candidate) => candidate.storeName)], familyGroupId, true);
  const storeName = comparableStoreName(names[0]);
  const matches = candidates.map((candidate, index) => {
    const candidatePhone = normalizeReceiptStorePhoneNumber(candidate.storePhoneNumber);
    const phoneMatches = phoneNumber !== null && candidatePhone !== null && phoneNumber === candidatePhone;
    const candidateStoreName = comparableStoreName(names[index + 1]);
    const nameMatches = Boolean(storeName) && candidateStoreName === storeName;
    const matchReasons: Array<'store_name' | 'store_phone_number'> = [];
    if (nameMatches) matchReasons.push('store_name');
    if (phoneMatches) matchReasons.push('store_phone_number');
    return { candidate, matchReasons };
  });
  return matches.filter((item) => item.matchReasons.length > 0).slice(0, 51).map(({ candidate, matchReasons }) => ({ ...candidate, matchReasons }));
}

/** レシート日時は日本時間として解釈する。APIのISO日時も受け付け、実行環境のTZに依存させない。 */
export function parseReceiptDate(dateStr: string | null | undefined): Date | null {
  if (!dateStr) return null;

  const value = dateStr.trim();
  const zonedMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-](?:0\d|1\d|2[0-3]):[0-5]\d)$/i);
  if (zonedMatch) {
    const [, year, month, day, hour, minute, second = '0'] = zonedMatch;
    const y = Number(year);
    const m = Number(month);
    const d = Number(day);
    const hh = Number(hour);
    const mm = Number(minute);
    const ss = Number(second);
    if (!isValidCalendarDate(y, m, d) || hh > 23 || mm > 59 || ss > 59) return null;
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  const match = value.match(/^(\d{4})[-\/\.](\d{2})[-\/\.](\d{2})(?:[ T](\d{2}):(\d{2}))?$/);
  if (match) {
    const y = Number(match[1]);
    const m = Number(match[2]);
    const d = Number(match[3]);
    const hh = match[4] ? Number(match[4]) : 0;
    const mm = match[5] ? Number(match[5]) : 0;
    if (!isValidCalendarDate(y, m, d) || hh > 23 || mm > 59) return null;
    const date = new Date(`${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}T${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:00.000${RECEIPT_TIME_ZONE_OFFSET}`);
    if (!Number.isNaN(date.getTime())) return date;
  }

  return null;
}

/**
 * commit 前の read-only 重複候補判定（店名・日付・金額）。
 * saveParsedReceipt と同一ロジック。
 */
export async function checkDuplicateReceipt(
  familyGroupId: number,
  parsedData: ReceiptDuplicateCheckInput,
  imagePath?: string | null
): Promise<DuplicateCheckResult> {
  const normalizedImage = imagePath?.replace(/\\/g, '/');

  if (normalizedImage) {
    const existingByImage = await findReceiptForDuplicate(
      { familyGroupId, imagePath: normalizedImage },
      { id: true }
    );
    if (existingByImage) {
      return { duplicateSuspected: false, existingReceiptId: existingByImage.id };
    }
  }

  const [existing] = await findDuplicateCandidates(familyGroupId, parsedData);
  return existing ? { duplicateSuspected: true, existingReceiptId: existing.id } : { duplicateSuspected: false };
}
