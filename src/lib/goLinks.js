// Links for customer messages. Order, profile, wallet, review and shop links are
// the plain thebookx.in pages, so the customer sees where the link goes.
//
// Only the saved-bag link still uses tracking.thebookx.in/go, for its preview
// card. The other /go addresses must keep working: messages already sent have them.
//   /go/o/<Order ID>?p=<phone>   → the customer's order page (&pay=online keeps the pay sheet)
//   /go/w?a=<₹ added>            → wallet
//   /go/r                        → write a review
//   /go/p                        → profile (all orders)
//   /go/b?shared=<id:qty,…>&n=3&a=567 → their saved bag
//   /go/s                        → the shop

export const GO_SITE = "https://tracking.thebookx.in/go";
const STORE = "https://thebookx.in"; // www redirects here

const phone10 = (p) => String(p || "").replace(/\D/g, "").slice(-10);
// ORD… normal, MRG… merged, TBX… added by hand.
const cleanId = (id) => (/^[A-Z]{3}\d{6,}$/i.test(String(id || "").trim()) ? String(id).trim().toUpperCase() : "");

export function goOrder(orderId, phone, { pay = false } = {}) {
  const id = cleanId(orderId);
  const p = phone10(phone);
  if (!id || p.length !== 10) return GO_PROFILE;
  return `${STORE}/profile/${p}/orders/${id}${pay ? "?pay=online" : ""}`;
}
// Every order of one customer; the sign-in page when there's no number.
export function goOrders(phone) {
  const p = phone10(phone);
  return p.length === 10 ? `${STORE}/profile/${p}/orders` : GO_PROFILE;
}
export const goWallet = () => `${STORE}/wallet`;
export const GO_REVIEW = `${STORE}/review`;
export const GO_PROFILE = `${STORE}/profile`;
export const GO_STORE = STORE;
const cleanShared = (v) => (/^[\w-]+:\d+(,[\w-]+:\d+)*$/.test(String(v || "")) ? String(v) : "");
export function goBag(shared, { count = 0, total = 0 } = {}) {
  const q = new URLSearchParams();
  const sh = cleanShared(shared);
  if (sh) q.set("shared", sh);
  if (count > 0) q.set("n", String(Math.round(count)));
  if (total > 0) q.set("a", String(Math.round(total)));
  const s = q.toString().replace(/%3A/gi, ":").replace(/%2C/gi, ",");
  return `${GO_SITE}/b${s ? `?${s}` : ""}`;
}

// Where a /go link really goes. Only fixed store pages, so it can't be used to
// send people anywhere else.
export function goDestination(kind, { id, p, pay, shared } = {}) {
  if (kind === "o") {
    const oid = cleanId(id);
    const ph = phone10(p);
    if (oid && ph.length === 10) return `${STORE}/profile/${ph}/orders/${encodeURIComponent(oid)}${pay === "online" ? "?pay=online" : ""}`;
    return `${STORE}/profile`;
  }
  if (kind === "w") return `${STORE}/wallet`;
  if (kind === "r") return `${STORE}/review`;
  if (kind === "b") {
    const sh = cleanShared(shared);
    return sh ? `${STORE}/bag?shared=${sh}` : `${STORE}/bag`;
  }
  if (kind === "s") return STORE;
  return `${STORE}/profile`;
}
