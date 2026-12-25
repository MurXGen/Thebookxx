// Text for the shop's Telegram alerts. Telegram drops the whole message when a
// customer's own text has a stray * _ [ ] or `, so everything typed by a
// customer goes through one of these two.

// Inside *bold*: those characters can't be escaped there, so they're removed.
export const tgBold = (v) => String(v ?? "").replace(/[*_[\]`]/g, " ").replace(/\s+/g, " ").trim();
// Plain text: escaped, so an email like first_last@x.com stays right.
export const tgText = (v) => String(v ?? "").replace(/[*_[`]/g, "\\$&").replace(/\s+/g, " ").trim();

export const tgTime = (ms = Date.now()) =>
  new Date(ms)
    .toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })
    .replace(/\u202f/g, " ");

// "1. Name ×2 — ₹358 (₹179 each)". Paste order in Manage Orders reads this
// line back, so keep the "1. … ×2 — ₹358" start.
export const tgItem = (i, name, qty = 1, unit = 0) =>
  `${i + 1}. ${tgText(name)} ×${qty} — ₹${unit * qty}${qty > 1 ? ` (₹${unit} each)` : ""}`;

// Who and where: 👤 📞 ☎️ ✉️ 📍 lines (📞 and 📍 are read back by Paste order;
// the address has to be the last one, before a blank line).
export function tgCustomer(a = {}) {
  const has = String(a.address || "").toLowerCase();
  const place = [a.district || a.city, a.state, a.pincode]
    .map((x) => String(x || "").trim())
    .filter((x) => x && !has.includes(x.toLowerCase()));
  const addr = [a.address, ...place].filter(Boolean).join(", ");
  return [
    `👤 *${tgBold(a.name) || "Customer"}*`,
    `📞 ${tgText(a.phone) || "—"}`,
    a.receiver && a.receiver !== a.phone ? `📦 Receiver's number: ${tgText(a.receiver)}` : "",
    a.altPhone && a.altPhone !== a.phone ? `☎️ Alternate: ${tgText(a.altPhone)}` : "",
    a.email ? `✉️ ${tgText(a.email)}` : "",
    addr ? `📍 ${tgText(addr)}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
