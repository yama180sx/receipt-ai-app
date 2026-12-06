/**
 * レシートに印字された日本国内の店舗電話番号を比較用に正規化する。
 * OCR値は推測せず、国内番号として妥当な10〜11桁以外は未取得扱いにする。
 */
export function normalizeReceiptStorePhoneNumber(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null;

  let digits = value.replace(/[^0-9０-９]/g, '').replace(/[０-９]/g, (digit) =>
    String.fromCharCode(digit.charCodeAt(0) - 0xFEE0));
  if (digits.startsWith('0081')) digits = `0${digits.slice(4)}`;
  else if (digits.startsWith('81') && digits.length >= 11) digits = `0${digits.slice(2)}`;

  return /^(?:0\d{9}|0\d{10})$/.test(digits) ? digits : null;
}
