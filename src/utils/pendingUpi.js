// A UPI checkout payment in progress on this device. Saved while the checkout
// UPI screen is open so that, if Chrome reloads the bag while the shopper is
// in their UPI app, the bag can reopen "Verifying payment" (UpiResume).
const KEY = "tbx_upi_pending";
export const PENDING_UPI_MAX_AGE = 15 * 60 * 1000; // 15 minutes

export function savePendingUpi(p) {
  try {
    const prev = readPendingUpi();
    // Keep the first start time for the same order (re-saves on re-render).
    const ts = prev && prev.oid === p.oid ? prev.ts : Date.now();
    localStorage.setItem(KEY, JSON.stringify({ ...p, ts }));
  } catch {}
}

export function readPendingUpi() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!p || !p.oid || !p.phone) return null;
    if (Date.now() - Number(p.ts || 0) > PENDING_UPI_MAX_AGE) {
      localStorage.removeItem(KEY);
      return null;
    }
    return p;
  } catch {
    return null;
  }
}

export function clearPendingUpi() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}
