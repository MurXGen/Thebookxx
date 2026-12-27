// One reading of an order's bill, from its sheet row, for every page that shows
// it (order page and its PNG bill, tracking, merchant page). The lines always
// add up to the order's total.
import { parseAddonsField } from "@/utils/addonsField";
import { safePackOf } from "@/utils/orderPhones";
import { getDeliveryCharge, isCareFeeBand } from "@/utils/cartOffers";

const col = (order, name) => {
  const v = order?.[name];
  if (v === undefined || v === null || String(v).trim() === "") return null;
  const n = parseFloat(String(v).replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : null;
};

export const isAdvanceOrder = (order) => {
  const flag = String(order?.["Advance Paid"] || "");
  return /^\s*yes/i.test(flag) || (!/^\s*no/i.test(flag) && /advance/i.test(String(order?.["Payment Type"] || "")));
};

// "Delivery Charge" holds up to three things: the delivery fee, the Handling &
// Care fee (big orders, and ₹1-book orders from ₹409) and the extra for Faster /
// Thunder. The "Delivery Type" text can still say "Free Delivery" with a care
// fee on it, so the amount decides, not the words.
export function splitDelivery(order, sub, hasOneRupee) {
  const fee = Math.max(0, col(order, "Delivery Charge") || 0);
  const type = String(order?.["Delivery Type"] || "");
  const thunder = /thunder/i.test(type);
  const faster = thunder || /faster|express/i.test(type);
  const label = thunder ? "Thunder delivery" : faster ? "Faster delivery" : "Delivery";
  if (!fee) return { care: 0, delivery: 0, label };
  const saved = Math.max(0, col(order, "Handling & Care") || 0);
  let care = 0;
  if (faster) {
    if (saved > 0 && saved < fee) care = saved;
    else if (isCareFeeBand(sub, hasOneRupee)) {
      const std = getDeliveryCharge(sub, false, hasOneRupee);
      care = std < fee ? std : 0;
    }
  } else if (/free|handling/i.test(type) || isCareFeeBand(sub, hasOneRupee)) care = fee;
  else care = Math.min(saved, fee);
  return { care, delivery: fee - care, label };
}

// books: [{ name, qty, price, total }] · mrpOf(book) → its MRP, when known
export function orderBill(order, books = [], mrpOf = () => 0) {
  const booksSum = books.reduce((s, b) => s + (b.total || (b.price || 0) * (b.qty || 1) || 0), 0);
  const cSub = col(order, "Subtotal");
  const itemised = cSub != null; // older orders only have the total
  const total = col(order, "Total Amount");
  let sub = itemised ? cSub : booksSum;
  const grand = total != null ? total : sub;
  const hasOneRupee = books.some((b) => Number(b.price) === 1 || Number(b.total) === 1);

  const addons = parseAddonsField(order?.["Gift Wrap"]);
  const giftFee = addons.giftOn ? col(order, "Gift Wrap Charge") || 0 : 0;
  const bookmarkFee = col(order, "Bookmark Charge") ?? addons.bookmarkCharge;
  const pack = safePackOf(order);
  const quickReadsTotal = col(order, "QuickReads Total") || 0;
  let topUp = col(order, "Wallet Top-up") || 0;

  // Discounts: their own columns, or the note on older orders:
  // "₹50 OFF (₹50 OFF) · Coupon FLAT20 (₹96 OFF) · Wallet used ₹19 (…)"
  const note = String(order?.["Offer Applied"] || "");
  const noted = (re) => Number((note.match(re) || [])[1] || 0);
  let offer = col(order, "Offer Discount") ?? noted(/^(?!\s*(?:none|coupon|wallet))[^·]*\(₹(\d+)\s*OFF\)/i);
  const coupon = col(order, "Coupon Discount") ?? noted(/Coupon\s+\S+\s*\(₹(\d+)\s*OFF\)/i);
  const wallet = col(order, "Wallet Applied") ?? noted(/Wallet used ₹(\d+)/i);
  const couponCode =
    String(order?.["Coupon"] || order?.["Coupons"] || "").trim() || (note.match(/Coupon\s+([A-Z0-9_-]+)/i) || [])[1] || "";

  const payType = String(order?.["Payment Type"] || "");
  const advancePaid = isAdvanceOrder(order);
  const isCOD = /cash on delivery|\bcod\b/i.test(payType) || advancePaid;
  let codFee = col(order, "COD Fee") || 0;

  const split = splitDelivery(order, sub, hasOneRupee);
  let { delivery } = split;

  // Whatever the saved lines don't explain goes on a line of its own.
  const sum = () =>
    sub + quickReadsTotal + giftFee + bookmarkFee + pack.fee + topUp + codFee + delivery + split.care - offer - coupon - wallet;
  let other = 0;
  let gap = Math.round(grand - sum());
  // The book list has no prices: what's left after the fees is the books.
  if (!sub && gap > 0) {
    sub = gap;
    gap = 0;
  }
  if (gap > 0) {
    if (!itemised && isCOD && !advancePaid && gap <= Math.max(69, grand * 0.07)) codFee += gap;
    // A small top-up to reach ₹149 / ₹179 / ₹199 / ₹249 (its column is missing on these rows).
    else if (itemised && !topUp && gap <= 50 && [149, 179, 199, 249, 399].includes(Math.round(sub + gap))) topUp = gap;
    else if (!delivery && !split.care && gap <= 150) delivery = gap;
    else other = gap;
  } else if (gap < 0) {
    if (!itemised && !offer && !coupon && !wallet) offer = -gap;
    else other = gap;
  }

  let mrp = col(order, "Total MRP");
  if (mrp == null) mrp = books.reduce((s, b) => s + (mrpOf(b) || Math.round((b.price || b.total || 0) * 1.5)) * (b.qty || 1), 0);
  mrp = Math.max(mrp, sub);

  // What the courier collects: the saved amount (the parcel label uses the
  // same), else the total minus the advance.
  const advanceAmount = advancePaid ? col(order, "Advance Amount") || 99 : 0;
  const payAtDoor = isCOD ? Math.max(0, Math.round(col(order, "COD Collectible") || grand - advanceAmount)) : 0;
  const resold = (col(order, "Reseller Price") || 0) > 0;
  const doorGap = isCOD && !resold ? Math.round(payAtDoor - Math.max(0, grand - advanceAmount)) : 0;

  return {
    sub,
    grand,
    listing: mrp,
    itemDiscount: mrp - sub,
    quickReadsTotal,
    discount: offer,
    couponCode,
    couponDiscount: coupon,
    careFee: split.care,
    deliveryFee: delivery,
    deliveryLabel: split.label,
    freeDelivery: delivery === 0,
    giftOn: addons.giftOn,
    giftMessage: addons.message,
    giftFee,
    bookmarkFee,
    bookmarkCharged: addons.bookmarkCharged,
    bookmarkFree: addons.bookmarkFree,
    bookmarkQty: addons.bookmarkQty,
    packOn: pack.on,
    packFee: pack.fee,
    topUp,
    codFee,
    walletApplied: wallet,
    other,
    isCOD,
    advancePaid,
    advanceAmount,
    payOnDelivery: payAtDoor,
    payAtDoor,
    doorGap,
  };
}

// The bill, line by line: { k, label, text, tone } · tone: strike | save | sub | free
export function billLines(b, itemCount = 0) {
  const out = [];
  const add = (k, label, amount, tone = "") => out.push({ k, label, text: `+₹${amount}`, tone });
  const less = (k, label, amount) => out.push({ k, label, text: `−₹${amount}`, tone: "save" });
  const free = (k, label) => out.push({ k, label, text: "FREE", tone: "free" });
  const books = itemCount ? ` (${itemCount} ${itemCount === 1 ? "book" : "books"})` : "";
  if (b.itemDiscount > 0) {
    out.push({ k: "mrp", label: `Total MRP${books}`, text: `₹${b.listing}`, tone: "strike" });
    less("mrpoff", "Discount on MRP", b.itemDiscount);
    if (b.sub !== b.grand) out.push({ k: "sub", label: "Total after discount", text: `₹${b.sub}`, tone: "sub" });
  } else out.push({ k: "mrp", label: `Books total${books}`, text: `₹${b.sub}`, tone: "" });
  if (b.quickReadsTotal > 0) add("qr", "QuickReads", b.quickReadsTotal);
  if (b.discount > 0) less("offer", "Offer discount", b.discount);
  if (b.couponDiscount > 0) less("coupon", `Coupon${b.couponCode ? ` (${b.couponCode})` : ""}`, b.couponDiscount);
  if (b.deliveryFee > 0) add("delivery", b.deliveryLabel, b.deliveryFee);
  else free("delivery", b.deliveryLabel);
  if (b.careFee > 0) add("care", "Handling & Care", b.careFee);
  if (b.giftFee > 0) add("gift", "Gift wrapping", b.giftFee);
  else if (b.giftOn) free("gift", "Gift wrapping");
  const qty = b.bookmarkQty || 0;
  if (b.bookmarkFee > 0) {
    // The unit comes from the saved charge, so older ₹9 bookmarks still read right.
    const n = b.bookmarkCharged;
    const split = n > 0 ? ` (${b.bookmarkFree > 0 ? "free + " : ""}${n} × ₹${Math.round(b.bookmarkFee / n)})` : "";
    add("bookmark", `Bookmarks${qty ? ` ×${qty}` : ""}${split}`, b.bookmarkFee);
  } else if (qty > 0) free("bookmark", `Bookmarks ×${qty}`);
  if (b.packFee > 0) add("pack", "Safe packaging", b.packFee);
  else if (b.packOn) free("pack", "Safe packaging");
  if (b.topUp > 0) add("topup", "Wallet top-up", b.topUp);
  if (b.codFee > 0) add("cod", "Cash on Delivery fee", b.codFee);
  if (b.walletApplied > 0) less("wallet", "Wallet applied", b.walletApplied);
  if (b.other > 0) add("other", "Other charges", b.other);
  else if (b.other < 0) less("other", "Adjustment", -b.other);
  return out;
}
