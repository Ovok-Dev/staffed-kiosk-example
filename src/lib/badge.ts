const BADGE_PATTERN = /^[A-Za-z0-9_-]{43}$/;

/** Whether a scanned text can be a caregiver's badge. Any other QR code stays on the tablet. */
export function isBadge(scannedText: string): boolean {
  return BADGE_PATTERN.test(scannedText);
}
