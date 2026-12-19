// The phone numbers on an order row, sorted out once for labels, admin cards
// and the order page.
//   login    — "Phone Number": the shopper's login (order updates go here)
//   receiver — "Receiver Number": who the courier calls (blank on old orders,
//              or the same as login when "Same as login number" was ticked)
//   alt      — "Alternate number"
// For the parcel label: the receiver (when different from login) + alternate,
// else login + alternate. With a separate receiver and no alternate, the login
// number is the backup.
const ten = (v) => String(v ?? "").replace(/\D/g, "").slice(-10);
const valid = (v) => /^[6-9]\d{9}$/.test(v);

export function orderPhones(order) {
  const login = ten(order?.["Phone Number"]);
  const r = ten(order?.["Receiver Number"]);
  const receiver = valid(r) && r !== login ? r : "";
  const a = ten(order?.["Alternate number"]);
  const alt = valid(a) && a !== login && a !== receiver ? a : "";
  const labelMain = receiver || login;
  const labelAlt = receiver ? alt || login : alt;
  return { login, receiver, alt, labelMain, labelAlt };
}

// Safe packaging add-on from the "Safe Packaging" column ("Yes · ₹19",
// "Yes · Free" or "No"). Old orders have no value → not opted.
export function safePackOf(order) {
  const v = String(order?.["Safe Packaging"] ?? "").trim();
  const on = /^yes/i.test(v);
  const fee = on ? Number((v.match(/₹\s*(\d+)/) || [])[1] || 0) : 0;
  return { on, fee, label: on ? (fee > 0 ? `Safe packaging · ₹${fee}` : "Safe packaging · free") : "" };
}

// Reselling on an order: the reseller's price and payout columns, else the
// older "Reseller: preferred final ₹X · margin ₹Y" line in the Order Comment.
export function resellOf(order) {
  const n = (v) => Number(String(v ?? "").replace(/[^\d.]/g, "")) || 0;
  let price = n(order?.["Reseller Price"]);
  let payout = n(order?.["Reseller Payout"]);
  let margin = 0;
  const m = String(order?.["Order Comment"] || order?.["Comment"] || "").match(
    /preferred final ₹\s*(\d+)(?:\s*·\s*margin ₹\s*(\d+))?/i,
  );
  if (m) {
    if (!price) price = Number(m[1]) || 0;
    margin = Number(m[2]) || 0;
  }
  const isCOD = /cash|cod|advance/i.test(String(order?.["Payment Type"] || "")) ||
    /^\s*yes/i.test(String(order?.["Advance Paid"] || ""));
  return { on: price > 0, price, payout, margin, isCOD };
}
