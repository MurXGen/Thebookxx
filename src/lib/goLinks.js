// Short customer links on tracking.thebookx.in/go/… Each one shows a TheBookX
// preview card (same look as the tracking-link card) when it is shared on
// WhatsApp, then opens the real store page. Used by every Manage Orders message.
//
//   /go/o/<Order ID>?p=<phone>   → the customer's order page (&pay=online keeps the pay sheet)
//   /go/w?a=<₹ added>            → wallet
//   /go/r                        → write a review
//   /go/p                        → profile (all orders)
//   /go/b?shared=<id:qty,…>&n=3&a=567 → their saved bag
//   /go/s                        → the shop

export const GO_SITE = "https://tracking.thebookx.in/go";
const STORE = "https://www.thebookx.in";

const phone10 = (p) => String(p || "").replace(/\D/g, "").slice(-10);
const cleanId = (id) => (/^ORD\d{6,}$/i.test(String(id || "").trim()) ? String(id).trim().toUpperCase() : "");

export function goOrder(orderId, phone, { pay = false } = {}) {
  const id = cleanId(orderId);
  const p = phone10(phone);
  if (!id || p.length !== 10) return `${GO_SITE}/p`;
  return `${GO_SITE}/o/${id}?p=${p}${pay ? "&pay=online" : ""}`;
}
export const goWallet = (amount) => {
  const a = Math.round(Number(amount) || 0);
  return a > 0 ? `${GO_SITE}/w?a=${a}` : `${GO_SITE}/w`;
};
export const GO_REVIEW = `${GO_SITE}/r`;
export const GO_PROFILE = `${GO_SITE}/p`;
export const GO_STORE = `${GO_SITE}/s`;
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
  if (kind === "w") return "https://thebookx.in/wallet";
  if (kind === "r") return `${STORE}/review`;
  if (kind === "b") {
    const sh = cleanShared(shared);
    return sh ? `${STORE}/bag?shared=${sh}` : `${STORE}/bag`;
  }
  if (kind === "s") return STORE;
  return `${STORE}/profile`;
}
