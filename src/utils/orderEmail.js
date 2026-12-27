// Client helpers for TheBookX order emails. They POST to our own
// /api/order-email proxy (which forwards to the journalx mail service). The
// email body carries the full order + bill breakdown; a PNG invoice is
// attached when `invoiceBase64` is supplied.

import { trackingUrl, isPostTrackingId } from "./trackingLink";
import { orderPhones, safePackOf } from "./orderPhones";
import { splitDelivery } from "@/lib/orderBill";
import { addrFromOrder, fmtEtaDate, fmtEtaRange, orderEtaWindow, parseDeliveryDate, placedFromOrderId, toIst } from "@/lib/deliveryEta";

const num = (v) => {
  const n = parseFloat(String(v ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

// Arrival for the email: the date the shop set (with its reason), else the
// Thunder promise written in the delivery type, else the usual estimate.
export function emailDelivery(row) {
  const set = parseDeliveryDate(row);
  if (set.ms)
    return {
      text: `By ${fmtEtaDate(toIst(set.ms))}`,
      changed: true,
      note: set.note || "Your parcel needs a little more time. Sorry for the wait.",
    };
  const type = String(row["Delivery Type"] || "");
  if (/thunder/i.test(type)) {
    const by = (type.match(/by\s+(\w{3}\s+\d{1,2}\s+[A-Za-z]{3})/i) || [])[1];
    return by ? { text: `By ${by}` } : null;
  }
  const w = orderEtaWindow({
    placedMs: placedFromOrderId(row["Order ID"]),
    addr: addrFromOrder(row),
    express: /fast|express|speed|air/i.test(type),
  });
  // An estimate that has already passed would only confuse.
  return w.by && w.by > Date.now() ? { text: fmtEtaRange(toIst(w.from), toIst(w.by)) } : null;
}

// Build the normalised `order` object the email templates expect from a sheet
// order row (used by manage-orders). Reads the itemised billing columns.
export function orderEmailFromRow(row, items) {
  const advancePaid = /^\s*yes/i.test(String(row["Advance Paid"] || ""));
  const grand = num(row["Total Amount"]);
  const advanceAmount = advancePaid ? num(row["Advance Amount"]) || 99 : 0;
  const isCOD =
    /cash on delivery|\bcod\b|advance/i.test(String(row["Payment Type"] || "")) ||
    advancePaid;
  const phone = String(row["Phone Number"] || "").replace(/\D/g, "").slice(-10);
  const oid = String(row["Order ID"] || "");
  return {
    orderId: oid,
    name: String(row["Customer Name"] || "").replace(/\(unconfirmed\)/i, "").trim(),
    items: items || [],
    isCOD,
    paymentType: String(row["Payment Type"] || ""),
    deliveryType: String(row["Delivery Type"] || ""),
    delivery: emailDelivery(row),
    phone,
    altPhone: orderPhones(row).alt,
    address: {
      line: String(row["Address"] || ""),
      city: String(row["City"] || ""),
      state: String(row["State"] || ""),
      pincode: String(row["Pincode"] || ""),
    },
    // Track91 opens straight on the parcel (India Post home if no real ID).
    trackUrl: trackingUrl(row.shippingId || row["Shipping ID"]),
    trackVia: isPostTrackingId(row.shippingId || row["Shipping ID"]) ? "Track91" : "India Post",
    orderUrl:
      phone.length === 10
        ? `https://thebookx.in/profile/${phone}/orders/${encodeURIComponent(oid)}`
        : "",
    bill: {
      mrp: num(row["Total MRP"]),
      itemDiscount: num(row["Item Discount"]),
      subtotal: num(row["Subtotal"]),
      delivery: num(row["Delivery Charge"]),
      // The part of `delivery` that is the Handling & Care fee; the email shows
      // it on its own line.
      care: splitDelivery(row, num(row["Subtotal"]), (items || []).some((it) => Number(it.price) === 1)).care,
      giftWrap: num(row["Gift Wrap Charge"]),
      bookmarks: num(row["Bookmark Charge"]),
      packaging: safePackOf(row).fee,
      quickReads: num(row["QuickReads Total"]),
      walletTopUp: num(row["Wallet Top-up"]),
      offerDiscount: num(row["Offer Discount"]),
      couponDiscount: num(row["Coupon Discount"]),
      wallet: num(row["Wallet Applied"]),
      codFee: num(row["COD Fee"]),
      grand,
      advanceAmount,
      payOnDelivery: num(row["COD Collectible"]) || Math.max(0, grand - advanceAmount),
    },
  };
}

async function post(payload) {
  try {
    const res = await fetch("/api/order-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify(payload),
    });
    const json = await res.json().catch(() => ({}));
    return !!json.success;
  } catch {
    return false;
  }
}

export function sendOrderConfirmationEmail({ to, order, invoiceBase64 }) {
  if (!to || !order) return Promise.resolve(false);
  return post({ type: "confirmation", to, order, invoiceBase64 });
}

export function sendOrderStatusEmail({
  to,
  order,
  status,
  tracking,
  invoiceBase64,
  heading,
  subheading,
  reviewBooks,
}) {
  if (!to || !order) return Promise.resolve(false);
  return post({
    type: "status",
    to,
    order,
    status,
    tracking,
    invoiceBase64,
    heading,
    subheading,
    reviewBooks,
  });
}

// Book-specific review links for the "review" templates.
export function slugify(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}
export function reviewBooksFor(items) {
  return (items || [])
    .filter((b) => b && b.name)
    .map((b) => ({
      name: b.name,
      url: `https://thebookx.in/books/${slugify(b.name)}`,
    }));
}
