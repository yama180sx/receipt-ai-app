/** An existing pending request may have reached the server even if a retry is rejected. */
export function canDiscardRejectedReclassification(hadPendingRequest: boolean, status: number | undefined): boolean {
  return !hadPendingRequest && (status === 400 || status === 409);
}
