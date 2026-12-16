const NEGATIVE_AMOUNT_PATTERN = /[-－−]/;

/** 入力にマイナス記号（半角・全角・数学記号）が含まれるか */
export function hasNegativeAmountSign(raw: string): boolean {
  return NEGATIVE_AMOUNT_PATTERN.test(raw.trim());
}

/**
 * 送金額など、正の整数円のみ受け付けるパース。
 * 「-5000」のようにマイナスを含む場合は null（数字だけ抜いて正にしない）。
 */
export function parsePositiveYenAmount(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed || hasNegativeAmountSign(trimmed)) {
    return null;
  }
  const numeric = trimmed.replace(/円$/, '').trim();
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(numeric)) {
    return null;
  }
  const digitsOnly = numeric.replace(/,/g, '');
  const amount = parseInt(digitsOnly, 10);
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return null;
  }
  return amount;
}
