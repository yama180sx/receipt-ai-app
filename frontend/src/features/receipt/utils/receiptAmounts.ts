type Item = { price: number | string; quantity: number | string };

/** 入力途中の空欄を0と見なさず、保存時と同じ端数処理で集計する。 */
export function calculateReceiptAmounts(items: Item[], tax: number | string | null | undefined) {
  const number = (value: number | string | null | undefined) => value == null || String(value).trim() === '' ? NaN : Number(value);
  const taxValue = number(tax ?? 0);
  const values = items.map((item) => ({ price: number(item.price), quantity: number(item.quantity) }));
  if (!items.length || !Number.isFinite(taxValue) || taxValue < 0 || values.some((item) => !Number.isFinite(item.price) || !Number.isFinite(item.quantity) || item.quantity <= 0)) return null;
  const subtotal = values.reduce((sum, item) => sum + item.price * item.quantity, 0);
  return { subtotal: Math.round(subtotal), total: Math.round(subtotal + taxValue) };
}
