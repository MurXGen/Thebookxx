// utils/googleFormOrder.js

import { computeWalletLedger, fetchWalletEntries } from "./walletLedger";
import { encodeAddonsField } from "./addonsField";
import { getDeliveryCharge } from "./cartOffers";

const GOOGLE_FORM_ORDER_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLSc3dUHr_S01ODuvQpok_8n0tG0ezfUPD5NLK0M_tyms25I-eQ/formResponse";

// Order writes go through our server route (/api/order-write), which forwards
// to the Apps Script web app. The /exec URL lives server-side only.

// Internal orderData keys → the sheet's actual column headers. The Apps Script
// append maps each value into the matching header column.
const SHEET_HEADERS = {
  orderId: "Order ID",
  customerName: "Customer Name",
  phone: "Phone Number",
  altPhone: "Alternate number",
  recvPhone: "Receiver Number",
  email: "Email",
  locationUrl: "Location URL",
  addressType: "Address Type",
  dob: "Date of Birth",
  personAge: "Person Age",
  pincode: "Pincode",
  city: "City",
  state: "State",
  address: "Address",
  booksList: "Books List",
  totalAmount: "Total Amount",
  wallet: "Wallet",
  paymentType: "Payment Type",
  deliveryType: "Delivery Type",
  deliveryCharge: "Delivery Charge",
  giftWrap: "Gift Wrap",
  giftWrapCharge: "Gift Wrap Charge",
  offerApplied: "Offer Applied",
  tinyUrl: "TinyURL",
  orderStatus: "Order Status",
  advancePaid: "Advance Paid",
  orderComment: "Order Comment",
  timestamp: "Timestamp",
  userAgent: "User Agent",
  shippingId: "Shipping ID",
  coupon: "Coupon",
  // ── Itemised billing breakdown (one ₹ value per column) ──
  totalMrp: "Total MRP",
  itemDiscount: "Item Discount",
  subtotal: "Subtotal",
  offerDiscountAmt: "Offer Discount",
  couponDiscountAmt: "Coupon Discount",
  walletApplied: "Wallet Applied",
  bookmarkQtyCol: "Bookmark Qty",
  bookmarkChargeCol: "Bookmark Charge",
  walletTopUpCol: "Wallet Top-up",
  safePackagingCol: "Safe Packaging",
  resellerPriceCol: "Reseller Price",
  resellerPayoutCol: "Reseller Payout",
  quickReadsTotalCol: "QuickReads Total",
  codFeeCol: "COD Fee",
  handlingCareCol: "Handling & Care",
  advanceAmountCol: "Advance Amount",
  codCollectibleCol: "COD Collectible",
};

// Field IDs from your Google Form URL
const FORM_FIELD_IDS = {
  orderId: "entry.1840449230",
  customerName: "entry.669641354",
  phone: "entry.1941153221",
  pincode: "entry.778741327",
  city: "entry.1428299588",
  state: "entry.1558326929",
  address: "entry.733437133",
  booksList: "entry.473272273",
  totalAmount: "entry.1597483561",
  paymentType: "entry.1012308641",
  deliveryType: "entry.1881073537",
  deliveryCharge: "entry.979604882",
  giftWrap: "entry.10443444",
  giftWrapCharge: "entry.713637223",
  offerApplied: "entry.1246399200",
  tinyUrl: "entry.76337166",
  orderStatus: "entry.1458161030",
  advancePaid: "entry.392734436",
  timestamp: "entry.509242940",
  userAgent: "entry.2060171385",
  // "Wallet" column — a ledger entry: negative when wallet balance is spent on
  // this order, positive when a reward is credited (see creditWalletReward).
  wallet: "entry.1030338596",
};

// Fallback delivery-charge estimate (used only when the real customer-shown
// charge wasn't passed). Faster uses the shared flat tiers so it never drifts
// from checkout: ₹49 / ₹99 / ₹149 / ₹199.
const getDeliveryChargeValue = (totalDiscounted, isFasterDelivery) => {
  if (isFasterDelivery) return getDeliveryCharge(totalDiscounted, true);
  if (totalDiscounted < 399) return 100;
  if (totalDiscounted < 599) return 0;
  if (totalDiscounted < 799) return 49;
  return Math.min(Math.round(totalDiscounted * 0.1), 500);
};

// Helper function to get delivery label
// "Delivery Type" column text. A Thunder order (India Post 24/48 Speed Post)
// passes its own label, which still contains "Faster" for every faster check.
export const deliveryTypeValue = (totalDiscounted, isFaster, thunderType = "") => {
  if (isFaster && thunderType) return thunderType;
  const label = getDeliveryLabelValue(totalDiscounted, isFaster);
  return isFaster ? `Faster Delivery (${label})` : `Standard Delivery (${label})`;
};

const getDeliveryLabelValue = (totalDiscounted, isFasterDelivery) => {
  if (isFasterDelivery) {
    if (totalDiscounted >= 799) return "Priority Express";
    return "Express Delivery";
  }
  if (totalDiscounted >= 799) return "Bulk Order Handling";
  if (totalDiscounted >= 599) return "Small Handling Fee";
  if (totalDiscounted >= 399) return "Free Delivery";
  return "Standard Delivery";
};

// Update an existing order row in place, keyed by Order ID, via the Apps Script
// web app (action=update). `fields` is keyed by the sheet's column headers,
// e.g. { "Order Comment": "leave at door", "Delivery Type": "Faster" }.
export const updateOrderRow = async (orderId, fields) => {
  if (!orderId) return { success: false };
  try {
    // Server route forwards to the Apps Script; the /exec URL stays off-client.
    const res = await fetch("/api/order-write", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "update", orderId, data: fields || {} }),
    });
    const j = await res.json().catch(() => ({}));
    // A non-2xx (rate limit, server error) is a failure too.
    return !res.ok || j.success === false
      ? { success: false, limited: res.status === 429, error: j.error || `HTTP ${res.status}` }
      : { success: true };
  } catch (error) {
    console.error("updateOrderRow failed:", error);
    return { success: false, error };
  }
};

// updateOrderRow never throws, so check its answer before saying "saved":
//   if (!savedOk(await updateOrderRow(…))) return;
// Click limit hit → false (the "Too many tries" message is already showing);
// any other failure throws, so the caller's catch shows its own error.
export const savedOk = (r) => {
  if (r?.success !== false) return true;
  if (r.limited) return false;
  throw new Error(String(r.error || "save failed"));
};

// Update many order rows in ONE request. `updates` = [{ orderId, data }]. The
// server fans out the per-row writes to the Apps Script, so the browser makes a
// single call (no per-IP rate-limit issues, no N round-trips).
export const bulkUpdateOrderRows = async (updates) => {
  const list = (updates || []).filter((u) => u && u.orderId);
  if (!list.length) return { success: true, updated: 0 };
  try {
    const res = await fetch("/api/order-write", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "bulkUpdate", updates: list }),
    });
    const j = await res.json().catch(() => ({}));
    return { success: !!j.success, updated: j.updated || 0 };
  } catch (error) {
    console.error("bulkUpdateOrderRows failed:", error);
    return { success: false, updated: 0, error };
  }
};

// Submit a new order by APPENDING a row via the Apps Script web app. This
// replaces the Google Form POST, which rejects the whole submission whenever a
// form question is toggled Required (State, Wallet, etc.) and was silently
// dropping live COD/UPI orders. Falls back to the Google Form if the Apps
// Script endpoint isn't configured.
export const submitOrderToGoogleForm = async (orderData) => {
  // Build a payload keyed by the sheet's real column headers.
  const data = {};
  Object.keys(orderData).forEach((key) => {
    const header = SHEET_HEADERS[key];
    if (!header) return;
    const val = orderData[key];
    if (val === undefined || val === null) return;
    data[header] = String(val);
  });

  // Preferred path: append straight to the sheet via our server route (which
  // forwards to the Apps Script; the /exec URL stays off the client).
  try {
    const res = await fetch("/api/order-write", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "append", data }),
    });
    if (res.ok) {
      return { success: true };
    }
    // non-OK → fall through to the Form as a last resort
  } catch (error) {
    console.error("Append via server route failed, trying Google Form:", error);
    // fall through to the Form as a last resort
  }

  // Fallback: original Google Form submission.
  try {
    const params = new URLSearchParams();
    Object.keys(orderData).forEach((key) => {
      if (
        FORM_FIELD_IDS[key] &&
        orderData[key] !== undefined &&
        orderData[key] !== null &&
        orderData[key] !== ""
      ) {
        params.append(FORM_FIELD_IDS[key], String(orderData[key]));
      }
    });
    await fetch(GOOGLE_FORM_ORDER_URL, {
      method: "POST",
      mode: "no-cors",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });
    console.log("Submitted order to Google Form (fallback):", orderData);
    return { success: true };
  } catch (error) {
    console.error("Error submitting order:", error);
    return { success: false, error };
  }
};

// ── Wallet rewards ──────────────────────────────────────────────────────
// Same orders sheet holds the "Wallet" column; the profile reads a shopper's
// balance as the MAX Wallet value across their rows (by phone). To credit a
// scratch-card reward we read their current balance and write a fresh row with
// only phone + new cumulative wallet + timestamp, so the profile reflects it.
const fmtSheetTs = (date) => {
  const d = new Date(date);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(
    d.getHours(),
  )}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

// Read the current wallet balance = SUM of all Wallet ledger entries for the
// phone (rewards are positive, wallet spent on orders is negative).
export const fetchWalletBalance = async (phone) => {
  const digits = String(phone || "").replace(/\D/g, "").slice(-10);
  if (digits.length !== 10) return 0;
  try {
    // ONE source of truth for every balance on the site (checkout, profile,
    // wallet page, header, order page): the expiry-aware FIFO ledger. It
    // excludes coins older than 60 days, locked/orphan reward coins and
    // pending (not-yet-confirmed) spends. Previously this just summed the rows,
    // so expired coins stayed spendable at checkout.
    const entries = await fetchWalletEntries(digits);
    return computeWalletLedger(entries).balance;
  } catch (e) {
    console.error("Wallet balance read failed:", e);
    return 0;
  }
};

// Append one wallet transaction row to the dedicated Wallet tab
// (Timestamp | Phone Number | Amount | Type | Reason | Order ID). `amount` is
// signed: positive = credit, negative = debit. Written via the server route so
// no sheet/Apps Script URL is exposed to the browser.
export const appendWalletTx = async (
  phone,
  { amount, type, reason = "", orderId = "" },
) => {
  const digits = String(phone || "").replace(/\D/g, "").slice(-10);
  const amt = Math.round(Number(amount) || 0);
  if (digits.length !== 10 || !amt) return { success: false };
  try {
    const data = {
      Timestamp: fmtSheetTs(new Date()),
      "Phone Number": digits,
      Amount: String(amt),
      Type: type || (amt >= 0 ? "Credit" : "Debit"),
      Reason: reason,
      "Order ID": orderId ? String(orderId) : "",
    };
    const res = await fetch("/api/order-write", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "append", data, target: "wallet" }),
      // Critical: the debit is often fired right before the checkout redirect.
      // `keepalive` lets the browser finish the request even after the page
      // navigates away — otherwise the wallet spend can be silently dropped
      // while the order still goes through (the "wallet not deducted" bug).
      keepalive: true,
    });
    const j = await res.json().catch(() => ({}));
    return { success: res.ok && j.success !== false };
  } catch (e) {
    console.error("Wallet transaction write failed:", e);
    return { success: false };
  }
};

// Credit `reward` to the shopper's wallet (positive transaction). When earned
// by scratching a specific order, pass that order's id so the row is tagged —
// letting us remove the reward automatically if that order is later deleted.
export const creditWalletReward = async (
  phone,
  reward,
  orderId = "",
  reason = "Scratch card reward",
) => {
  const amt = Math.round(Number(reward) || 0);
  if (amt <= 0) return { success: false };
  const res = await appendWalletTx(phone, {
    amount: Math.abs(amt),
    type: "Credit",
    reason,
    orderId,
  });
  return res.success ? { success: true, reward: amt } : { success: false };
};

// Debit `amount` from the shopper's wallet (negative transaction) — used when
// wallet balance is spent on an order.
export const debitWallet = async (
  phone,
  amount,
  orderId = "",
  reason = "Used on order",
) => {
  const amt = Math.round(Number(amount) || 0);
  if (amt <= 0) return { success: false };
  return appendWalletTx(phone, {
    amount: -Math.abs(amt),
    type: "Debit",
    reason: orderId ? `${reason} ${orderId}` : reason,
    orderId,
  });
};

// A random scratch-card reward between ₹20 and ₹29 (inclusive).
export const randomWalletReward = () => 20 + Math.floor(Math.random() * 10);

// Order-value based reward tiers for the checkout scratch card.
//   ₹151–300  → ₹11–15
//   ₹300–500  → ₹15–30
//   ₹500–800  → ₹30–35
//   ₹800–1600 → ₹35–60
//   > ₹1600   → ₹60–100
export const orderWalletReward = (orderValue) => {
  const v = Number(orderValue) || 0;
  const rand = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
  if (v >= 1600) return rand(60, 100);
  if (v >= 800) return rand(35, 60);
  if (v >= 500) return rand(30, 35);
  if (v >= 300) return rand(15, 30);
  return rand(11, 15);
};

// Format books list for Google Form
const QUICKREAD_LINE_PRICE = 19;
const formatBooksList = (cartBooks, quickReadItems = []) => {
  const lines = [];
  (cartBooks || []).forEach((book) => {
    lines.push(
      `${lines.length + 1}. ${book.name} | Qty: ${book.qty} | ₹${book.discountedPrice} each | Total: ₹${book.discountedPrice * book.qty}`,
    );
  });
  // QuickReads ride on the same order — one copy each, ₹19, tagged so they can
  // be told apart from physical books when parsed back.
  (quickReadItems || []).forEach((qr) => {
    lines.push(
      `${lines.length + 1}. ${qr.name} (QuickRead) | Qty: 1 | ₹${QUICKREAD_LINE_PRICE} each | Total: ₹${QUICKREAD_LINE_PRICE}`,
    );
  });
  return lines.join("\n");
};

// Track order to Google Form
export const trackOrderToGoogleForm = async (orderDetails) => {
  const {
    addressData,
    paymentType,
    fasterDeliveryChoice,
    giftWrapSelected,
    giftMessage = "",
    shortLink,
    totalWithDelivery,
    finalPayable,
    totalDiscounted,
    offerDiscount,
    offerLabel,
    walletUsed = 0,
    walletPhone = "",
    cartBooks,
    // QuickReads riding on this same order — appended to the Books List so they
    // show up in the order detail / summaries / sheet (₹19 each).
    quickReadItems = [],
    // Accurate amounts computed at checkout — prefer these over recomputing.
    deliveryCharge: deliveryChargeIn,
    giftWrapCharge: giftWrapChargeIn,
    // Chargeable bookmark add-on (no dedicated sheet column — noted in offer field).
    bookmarkSelected = false,
    bookmarkCharge: bookmarkChargeIn = 0,
    walletTopUp: walletTopUpIn = 0,
    // Safe packaging add-on: "Yes · ₹19" / "Yes · Free" / "No".
    safePackaging = "",
    // Reselling: the reseller's price (on the label) and what we send them.
    resellerPrice = 0,
    resellerPayout = 0,
    // How many bookmarks the customer chose (free tier + paid extras).
    bookmarkQty = 0,
    // How many of those bookmarks fell inside the free tier (rest are charged).
    bookmarkFree = 0,
    // Optional caller-supplied order id so the client can poll this exact row.
    orderId: orderIdIn,
    // Optional exact payment-source label (e.g. "PhonePe", "Credit Card ·
    // Gift card: XXXX", "Amazon Gift Voucher · XXXX"). Overrides the default
    // COD/WhatsApp/UPI mapping so the sheet records the real method chosen.
    paymentLabel = "",
    // ₹99-advance COD: customer paid ₹99 online, rest collected at delivery.
    advancePaid = false,
    // Reseller margin note ("Reseller: preferred final ₹X · margin ₹Y").
    orderComment = "",
    // Applied coupon code + its discount (stacked on the cart offer).
    coupon = "",
    couponDiscount = 0,
    // ── Itemised billing inputs (from the checkout bill) ──
    // Discounted item total (before add-ons/delivery). Falls back to
    // totalDiscounted when not supplied explicitly.
    subtotal: subtotalIn,
    // Pre-discount MRP total. When absent we derive it from the cart lines.
    totalOriginal: totalOriginalIn,
    codHandlingFee = 0,
    // ₹ amounts for the ₹99-advance split (paid online now / collect at door).
    advanceAmount: advanceAmountIn = 0,
    codCollectible: codCollectibleIn,
    quickReadUnitPrice = 19,
    // When true the order is a completed checkout (→ "Processing"); when false
    // it is a draft / payment-pending write (→ "Unconfirmed", admin verifies).
    confirmed = false,
    // Thunder delivery label (only set on Thunder orders).
    thunderType = "",
  } = orderDetails;

  // Use the real charge the customer was shown; only fall back to the
  // estimate if it wasn't provided. Free delivery correctly records 0.
  const deliveryCharge = Number.isFinite(deliveryChargeIn)
    ? deliveryChargeIn
    : getDeliveryChargeValue(totalDiscounted, fasterDeliveryChoice);
  const deliveryLabel = getDeliveryLabelValue(
    totalDiscounted,
    fasterDeliveryChoice,
  );
  const formattedBooksList = formatBooksList(cartBooks, quickReadItems);

  const now = new Date();
  const formattedTimestamp = now.toLocaleString("en-IN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  // ── Itemised billing breakdown ──────────────────────────────────────────
  const n0 = (v) => {
    const x = Math.round(Number(v) || 0);
    return Number.isFinite(x) ? x : 0;
  };
  const subtotalVal = n0(
    subtotalIn != null ? subtotalIn : totalDiscounted,
  );
  // Total MRP: use the supplied value, else sum the cart lines' original price
  // (falling back to the discounted price when no MRP is known → 0 discount).
  const mrpFromCart = (cartBooks || []).reduce((s, b) => {
    const qty = Number(b?.qty ?? b?.quantity ?? 1) || 1;
    const unit = Number(
      b?.originalPrice ?? b?.mrp ?? b?.price ?? b?.discountedPrice ?? 0,
    );
    return s + unit * qty;
  }, 0);
  const totalMrpVal = n0(totalOriginalIn != null ? totalOriginalIn : mrpFromCart);
  const itemDiscountVal = Math.max(0, totalMrpVal - subtotalVal);
  const quickReadsTotalVal = n0(
    (quickReadItems || []).length * (Number(quickReadUnitPrice) || 19),
  );
  const codFeeVal = n0(codHandlingFee);
  // Handling & Care fee — the delivery charge on carts that cross into the
  // "Handling & Care" band (above ₹1000). Stored in its own column so it's
  // tracked and shown distinctly from a plain/flat delivery charge.
  const handlingCareVal = /handling/i.test(String(deliveryLabel || ""))
    ? n0(deliveryCharge)
    : 0;
  const advanceAmountVal = advancePaid ? n0(advanceAmountIn || 99) : 0;
  const grandTotalVal = n0(totalWithDelivery || finalPayable);
  // Amount collected at the door: supplied value, else for a COD/advance order
  // it's the grand total minus whatever was prepaid online (the ₹99 advance).
  const isCod = paymentType === "COD" || advancePaid;
  const codCollectibleVal =
    codCollectibleIn != null
      ? n0(codCollectibleIn)
      : isCod
        ? Math.max(0, grandTotalVal - advanceAmountVal)
        : 0;

  const orderId = orderIdIn || `ORD${Date.now()}`;
  // Store the customer's own order-detail link (their profile order page) rather
  // than the old invoice query link. Format:
  //   https://thebookx.in/profile/<phone>/orders/<orderId>
  const orderPhone10 = String(addressData.phone || "")
    .replace(/\D/g, "")
    .slice(-10);
  const orderLink =
    orderPhone10.length === 10
      ? `https://thebookx.in/profile/${orderPhone10}/orders/${encodeURIComponent(orderId)}`
      : `https://thebookx.in?orderID=${encodeURIComponent(orderId)}`;

  const formData = {
    orderId,
    customerName: addressData.name || "",
    phone: addressData.phone || "",
    // Optional alternate contact → its own "Alternate number" column.
    ...(addressData.altPhone ? { altPhone: addressData.altPhone } : {}),
    // Who the courier calls → "Receiver Number" column (login number when the
    // shopper ticked "Same as login number").
    ...(addressData.recvPhone ? { recvPhone: addressData.recvPhone } : {}),
    // Optional email → its own "Email" column (tracking & communications).
    ...(addressData.email ? { email: String(addressData.email).trim() } : {}),
    // Optional pinned current location (Google Maps link) → "Location URL".
    ...(addressData.locationUrl ? { locationUrl: String(addressData.locationUrl) } : {}),
    // Optional Home / Office / Other tag → "Address Type".
    ...(addressData.addressType ? { addressType: String(addressData.addressType) } : {}),
    // Optional birthday (YYYY-MM-DD) + age at order time → birthday offers.
    ...(addressData.dob ? { dob: String(addressData.dob) } : {}),
    ...(addressData.personAge ? { personAge: String(addressData.personAge) } : {}),
    pincode: addressData.pincode || "",
    city: addressData.city || "",
    state: addressData.state || "",
    address: addressData.address || "",
    booksList: formattedBooksList,
    totalAmount: totalWithDelivery || finalPayable,
    paymentType: (() => {
      let pt =
        paymentLabel ||
        (paymentType === "COD"
          ? "Cash on Delivery"
          : paymentType === "WhatsApp"
            ? "WhatsApp"
            : "UPI Payment");
      // Advance ("pay in two parts") orders always carry a ₹99-advance label so
      // they never look like a plain full-COD order in the sheet / on cards.
      if (advancePaid && !/advance/i.test(pt)) {
        pt = /cash on delivery/i.test(pt)
          ? "COD · ₹99 advance"
          : `${pt} · ₹99 advance`;
      }
      return pt;
    })(),
    deliveryType: deliveryTypeValue(totalDiscounted, fasterDeliveryChoice, thunderType),
    deliveryCharge: deliveryCharge || 0,
    // Gift-wrap column records gift wrap + the bookmark split, e.g.
    // "No", "No-Bookmark 4-2" (4 charged, 2 free), "Yes-Bookmark 0-1".
    giftWrap: encodeAddonsField({
      giftOn: !!giftWrapSelected,
      bookmarkQty: bookmarkQty || (bookmarkSelected ? 1 : 0),
      bookmarkFree,
      message: giftWrapSelected ? giftMessage : "",
    }),
    giftWrapCharge: giftWrapSelected
      ? Number.isFinite(giftWrapChargeIn)
        ? giftWrapChargeIn
        : 25
      : 0,
    offerApplied:
      (offerDiscount > 0 ? `${offerLabel} (₹${offerDiscount} OFF)` : "None") +
      (coupon
        ? ` · Coupon ${coupon}${couponDiscount > 0 ? ` (₹${couponDiscount} OFF)` : ""}`
        : "") +
      (confirmed && walletUsed > 0
        ? ` · Wallet used ₹${walletUsed}${walletPhone ? ` (${walletPhone})` : ""}`
        : ""),
    // Dedicated Coupon column (code only) for admin + per-order display.
    ...(coupon ? { coupon: String(coupon) } : {}),
    tinyUrl: orderLink,
    // "Yes" when the customer prepaid the ₹99 advance (rest collected at door).
    ...(advancePaid ? { advancePaid: "Yes" } : {}),
    // Reseller's preferred final price, printed on the invoice.
    ...(orderComment ? { orderComment } : {}),
    // Confirmation is tracked via status, NOT by tagging the name. A completed
    // checkout is "Processing"; a draft / payment-pending write is
    // "Unconfirmed" for the admin to verify and move to "Processing".
    orderStatus: confirmed ? "Processing" : "Unconfirmed",
    // Wallet spent is now recorded in the dedicated Wallet tab (see the debit
    // write below), not on the order row.
    wallet: "",
    // ── Itemised billing columns (₹) — power the order-page bill breakdown ──
    totalMrp: totalMrpVal,
    itemDiscount: itemDiscountVal,
    subtotal: subtotalVal,
    offerDiscountAmt: n0(offerDiscount),
    couponDiscountAmt: n0(coupon ? couponDiscount : 0),
    walletApplied: n0(walletUsed),
    bookmarkQtyCol: n0(bookmarkQty),
    bookmarkChargeCol: n0(bookmarkChargeIn),
    walletTopUpCol: n0(walletTopUpIn),
    ...(safePackaging ? { safePackagingCol: safePackaging } : {}),
    ...(resellerPrice > 0
      ? { resellerPriceCol: n0(resellerPrice), resellerPayoutCol: n0(resellerPayout) }
      : {}),
    quickReadsTotalCol: quickReadsTotalVal,
    codFeeCol: codFeeVal,
    handlingCareCol: handlingCareVal,
    advanceAmountCol: advanceAmountVal,
    codCollectibleCol: codCollectibleVal,
    timestamp: formattedTimestamp,
    userAgent:
      typeof navigator !== "undefined"
        ? navigator.userAgent.substring(0, 500)
        : "",
  };

  // Send to GA as well
  if (typeof window !== "undefined" && window.gtag) {
    window.gtag("event", "order_google_form", {
      event_category: "order",
      order_id: formData.orderId,
      total_amount: formData.totalAmount,
      payment_type: formData.paymentType,
    });
  }

  // Wallet spend is NO LONGER debited from the client here. It is recorded
  // server-side, idempotently, by /api/order-write once this order is written
  // (and, for UPI, once an admin confirms it) — see reconcileOrderWalletDebit
  // in serverSheets.js. The old client fire-and-forget debit was dropped on the
  // checkout navigation and never ran at all for admin-confirmed UPI orders,
  // which is exactly the "coin used but not deducted" bug. The order row carries
  // "Wallet Applied" (walletApplied below) so the server knows how much to debit.
  await submitOrderToGoogleForm(formData);
  // Hand the order id back so the caller can poll this exact row.
  return formData.orderId;
};

// ── Tracking tab ────────────────────────────────────────────────────────
// Poll helper — asks our server route whether the row for this Order ID has
// been CONFIRMED (i.e. the "(unconfirmed)" tag was removed by the admin after
// verifying the UPI payment). The sheet is read server-side.
export const fetchOrderStatusById = async (orderId) => {
  const id = String(orderId || "").trim();
  if (!id) return { found: false, confirmed: false };
  try {
    const res = await fetch(`/api/order?orderId=${encodeURIComponent(id)}`, {
      cache: "no-store",
    });
    const json = await res.json();
    return {
      found: !!json.found,
      confirmed: !!json.confirmed,
      failed: !!json.failed,
    };
  } catch (e) {
    console.error("Order status read failed:", e);
    return { found: false, confirmed: false, failed: false };
  }
};

// Fetch the full latest row for an Order ID (used by the merchant confirm page),
// via our server route so the sheet URL stays off the client.
export const fetchOrderById = async (orderId) => {
  const id = String(orderId || "").trim();
  if (!id) return null;
  try {
    const res = await fetch(`/api/order?orderId=${encodeURIComponent(id)}`, {
      cache: "no-store",
    });
    const json = await res.json();
    return json.order || null;
  } catch (e) {
    console.error("Order fetch failed:", e);
    return null;
  }
};

// Push a CONFIRMED order (merchant-confirmed) from a fetched row: strips the
// "(unconfirmed)" tag and records the wallet debit on the same row.
export const submitConfirmedOrder = async (
  row,
  { walletUsed = 0, overrides = {} } = {},
) => {
  if (!row) return { success: false };
  const cleanName = String(row["Customer Name"] || "")
    .replace(/\s*\(unconfirmed\)\s*/i, "")
    .trim();
  const num = (v) => {
    const n = parseFloat(v);
    return isNaN(n) ? 0 : n;
  };
  const confirmedId = String(row["Order ID"] || `ORD${Date.now()}`);
  const orderData = {
    orderId: confirmedId,
    customerName: cleanName,
    phone: String(row["Phone Number"] || ""),
    pincode: String(row["Pincode"] || ""),
    city: String(row["City"] || ""),
    state: String(row["State"] || ""),
    address: String(row["Address"] || ""),
    booksList: String(row["Books List"] || ""),
    totalAmount: String(row["Total Amount"] || ""),
    paymentType: String(row["Payment Type"] || "UPI Payment"),
    deliveryType: String(row["Delivery Type"] || ""),
    deliveryCharge: num(row["Delivery Charge"]),
    giftWrap: String(row["Gift Wrap"] || "No"),
    giftWrapCharge: num(row["Gift Wrap Charge"]),
    offerApplied:
      String(row["Offer Applied"] || "") +
      (walletUsed > 0 ? ` · Wallet used ₹${walletUsed}` : ""),
    tinyUrl:
      String(row["TinyURL"] || "") ||
      `https://thebookx.in?orderID=${encodeURIComponent(confirmedId)}`,
    orderStatus: "Processing",
    // Wallet spent is recorded in the dedicated Wallet tab server-side. The row
    // carries "Wallet Applied" so /api/order-write knows how much to debit
    // (idempotently) when this confirmed row is written.
    wallet: "",
    walletApplied: Math.round(Number(walletUsed) || 0) || "",
    timestamp: fmtSheetTs(new Date()),
  };

  // Merchant conversion (e.g. a WhatsApp order turned into COD or Online):
  // override the payment type + recomputed charges so the confirmed row bills
  // exactly like a normal checkout of that type.
  if (overrides.paymentType) orderData.paymentType = overrides.paymentType;
  if (overrides.deliveryType) orderData.deliveryType = overrides.deliveryType;
  if (overrides.deliveryCharge != null)
    orderData.deliveryCharge = num(overrides.deliveryCharge);
  if (overrides.totalAmount != null)
    orderData.totalAmount = String(overrides.totalAmount);
  if (overrides.offerApplied) {
    orderData.offerApplied = orderData.offerApplied
      ? `${orderData.offerApplied} · ${overrides.offerApplied}`
      : overrides.offerApplied;
  }

  const ok = await submitOrderToGoogleForm(orderData);
  // Wallet spend is debited server-side & idempotently by /api/order-write when
  // this confirmed row is written (see reconcileOrderWalletDebit). We no longer
  // fire a client-side debit here, so there's no double-deduction or dropped
  // request. For this to deduct, the confirmed row must carry "Wallet Applied".
  return { success: !!ok, orderData };
};
