// A Cash on Delivery request (order above the COD limit) waiting for the team's
// yes / no. Kept on this device so the answer still shows after a reload or on
// a later visit (CodResume).
const KEY = "tbx_cod_ask";
const MAX_AGE = 3 * 24 * 60 * 60 * 1000;

// Checkout's own waiting screen is open: CodResume stays quiet.
export const codScreen = { open: false };

export function readCodPending() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || "null");
    if (!p?.oid || !p.phone) return null;
    if (Date.now() - Number(p.ts || 0) > MAX_AGE) {
      localStorage.removeItem(KEY);
      return null;
    }
    return p;
  } catch {
    return null;
  }
}
export function saveCodPending(p) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...p, ts: p.ts || Date.now() }));
  } catch {}
}
export function clearCodPending() {
  try {
    localStorage.removeItem(KEY);
  } catch {}
}

// Same books going to the same place = the same order.
export const codSignature = (books, address, pincode) =>
  [
    (books || []).map((b) => `${b.id}x${b.qty || 1}`).sort().join(","),
    String(address || "").trim().toLowerCase(),
    pincode || "",
  ].join("|");

// What the team decided, from the order's status: Telegram Passed / Failed or
// Accept / Reject in Manage Orders. → "yes" | "no" | "wait"
export function codAnswer(status) {
  const s = String(status || "");
  if (/fail|cancel|reject|refund/i.test(s)) return "no";
  if (!s.trim() || /unconfirmed|pending|hold/i.test(s)) return "wait";
  return "yes";
}
export async function askCodAnswer(oid, phone) {
  try {
    const r = await fetch(`/api/order?orderId=${encodeURIComponent(oid)}&phone=${phone}`, { cache: "no-store" });
    const j = await r.json();
    return j.order ? codAnswer(j.order["Order Status"]) : "wait";
  } catch {
    return "wait";
  }
}
