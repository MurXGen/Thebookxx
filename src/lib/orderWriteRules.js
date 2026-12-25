// What a shopper (no admin sign-in) may write through /api/order-write.
// Admins skip all of this. Pure functions, no network: see the route for reads.

const FIELDS = new Set([
  "Order ID", "Customer Name", "Phone Number", "Alternate number", "Receiver Number", "Email",
  "Location URL", "Address Type", "Date of Birth", "Person Age", "Pincode", "City", "State", "Address",
  "Books List", "Total Amount", "Payment Type", "Delivery Type", "Delivery Charge", "Gift Wrap",
  "Gift Wrap Charge", "Offer Applied", "TinyURL", "Order Status", "Advance Paid", "Order Comment",
  "Timestamp", "User Agent", "Coupon", "Total MRP", "Item Discount", "Subtotal", "Offer Discount",
  "Coupon Discount", "Wallet Applied", "Bookmark Qty", "Bookmark Charge", "Wallet Top-up",
  "Safe Packaging", "Reseller Price", "Reseller Payout", "QuickReads Total", "COD Fee",
  "Handling & Care", "Advance Amount", "COD Collectible",
]);
const NEW_ONLY = new Set(["Order ID", "Timestamp", "TinyURL", "User Agent"]);
// Still fine to add once the parcel has left.
const ANYTIME = new Set(["Email", "Order Comment", "Alternate number"]);

// Checkout's own statuses, plus the two the team's Telegram Passed / Failed
// buttons write through this same route.
const STATUSES = new Set([
  "Processing",
  "Unconfirmed",
  "Unconfirmed (Payment Pending)",
  "Unconfirmed (Payment Failed)",
]);

const num = (v) => parseFloat(String(v ?? "").replace(/[^\d.-]/g, "")) || 0;
export const digits10 = (v) => String(v ?? "").replace(/\D/g, "").slice(-10);

const pick = (data, ok) => Object.fromEntries(Object.entries(data || {}).filter(([k]) => ok(k)));

/** New order: known columns only, and it can only start as placed / unpaid. */
export function shopperAppend(data) {
  if (!/^ORD\d{12,14}$/.test(String(data?.["Order ID"] ?? "").trim())) return null;
  const out = pick(data, (k) => FIELDS.has(k));
  if (!STATUSES.has(out["Order Status"])) out["Order Status"] = "Unconfirmed";
  return out;
}

/** Has this order left us (or ended)? Then its address, bill and status are fixed. */
export function orderClosed(row) {
  const s = String(row?.["Order Status"] ?? "").toLowerCase();
  if (/out\s*for|deliver|cancel|refund|return|reject|closed|\brto\b|\blost\b/.test(s)) return true;
  return /transit|shipped/.test(s) && !!String(row?.["Shipping ID"] ?? "").trim();
}

/** Change to an order → { data } to write, or { error }. `row` null = not readable yet. */
export function shopperUpdate(data, row) {
  const out = pick(data, (k) => FIELDS.has(k) && !NEW_ONLY.has(k));
  const st = out["Order Status"];
  if (st != null && !STATUSES.has(st)) return { error: "status not allowed" };
  if (!Object.keys(out).length) return { error: "nothing to change" };
  if (orderClosed(row) && Object.keys(out).some((k) => !ANYTIME.has(k)))
    return { error: "This order can't be changed any more" };
  return { data: out };
}

/** A top-up becomes wallet money on delivery, so it must be part of what's paid. */
export function topUpUncovered(data, row) {
  if (!("Wallet Top-up" in data) && !("Total Amount" in data)) return false;
  const v = (k) => num(data[k] ?? row?.[k]);
  return v("Wallet Top-up") > 0 && v("Wallet Top-up") > v("Total Amount");
}

// Highest scratch reward per order value (same tiers as orderWalletReward).
export const maxScratch = (v) => (v >= 1600 ? 100 : v >= 800 ? 60 : v >= 500 ? 35 : v >= 300 ? 30 : 15);

const orderIdOf = (r) => String(r?.["Order ID"] ?? r?.["Order Id"] ?? "").trim();

/** Which wallet entry is this? Only these four can come from a shopper. */
export function walletKind(data) {
  const reason = String(data?.Reason ?? "").trim();
  const type = String(data?.Type ?? "").trim();
  const oid = orderIdOf(data);
  const amount = Math.round(num(data?.Amount));
  if (digits10(data?.["Phone Number"]).length !== 10 || amount <= 0) return null;
  if (/^recharge/i.test(type))
    return /^RCG\d{12,14}$/.test(oid) && amount <= 10000 ? "recharge" : null;
  if (!/^credit$/i.test(type)) return null;
  if (/^review reward$/i.test(reason) && oid) return "review";
  if (/^scratch card reward/i.test(reason)) return oid ? "orderScratch" : "homeScratch";
  return null;
}

/**
 * The row to write, built here so its amount and wording never come from the
 * browser unchecked. → { row } | { already } | { error }
 * ledger = that phone's wallet rows · order = the order's sheet row (or null)
 */
export function shopperWalletRow(kind, data, { ledger = [], order = null, now = "" } = {}) {
  const phone = digits10(data["Phone Number"]);
  const oid = orderIdOf(data);
  const asked = Math.round(num(data.Amount));
  const base = { Timestamp: now, "Phone Number": phone, Type: "Credit", "Order ID": oid };
  const has = (re, id) => ledger.some((r) => re.test(String(r.Reason ?? "")) && orderIdOf(r) === id);

  if (kind === "recharge")
    // Not money yet: the team confirms it after checking the payment.
    return has(/^recharge/i, oid)
      ? { already: true }
      : { row: { ...base, Amount: String(asked), Type: "Recharge (unconfirmed)", Reason: "Recharge" } };

  if (kind === "homeScratch")
    return has(/^scratch card reward/i, "")
      ? { already: true }
      : { row: { ...base, Amount: String(Math.min(asked, 25)), Reason: "Scratch card reward" } };

  if (!order || digits10(order["Phone Number"]) !== phone) return { error: "order not found for this number" };
  const status = String(order["Order Status"] ?? "");
  if (/cancel|reject/i.test(status)) return { error: "order cancelled" };

  if (kind === "review") {
    if (!/\bdelivered\b/i.test(status) || /undeliver|not deliver/i.test(status)) return { error: "not delivered yet" };
    return has(/^review reward$/i, oid) ? { already: true } : { row: { ...base, Amount: "10", Reason: "Review reward" } };
  }
  if (has(/scratch/i, oid)) return { already: true };
  const top = maxScratch(Math.max(num(order["Total Amount"]), num(order.Subtotal)));
  return {
    row: { ...base, Amount: String(Math.min(asked, top)), Reason: `Scratch card reward · Order ${oid}` },
  };
}
