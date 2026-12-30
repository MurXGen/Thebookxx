// India Post "Bulk Booking" (Domestic Mail) upload builder.
import { orderPhones } from "./orderPhones";
// Produces an .xlsx that matches the official template exactly:
//   Sheets: ArticleDetails (data) · PickupAddress · AltAddress · Information
// The portal reads sheet names + the header row (row 1) verbatim — DO NOT change
// header text or order. Booleans are written as real TRUE/FALSE, and weight /
// dimensions / COD value must be absolute integers (no decimals).
//
// Two product buckets, decided by classifyOrderProduct():
//   • speed        → a single loose book (1 unit, not a set/collection)
//   • contractual  → 2+ books, or any set / collection / combo
//
// COD rule (per business):
//   • COD orders  → collect the order-page amount (COD Collectible, else
//                   total − online advance). No 1.5% taken off.
//   • Prepaid     → nothing to collect; VALUE FOR CODR/COD defaults to 10 as a
//                   placeholder, but CODR/COD code is left blank so India Post
//                   does NOT collect anything. Editable in the preview.

import { books as ALL_BOOKS } from "./book";

// ── Exact template structure (captured from bulkdomesticone_28042026.xlsx) ──
export const ARTICLE_HEADERS = [
  "SERIAL NUMBER",
  "BARCODE NO",
  "PHYSICAL WEIGHT",
  "SHAPE OF ARTICLE",
  "LENGTH ", // NOTE: trailing space is intentional — matches the template
  "BREADTH/DIAMETER",
  "HEIGHT",
  "PRIORITY FLAG",
  "DELIVERY INSTRUCTION",
  "INSTRUCTION RTS",
  "SENDER NAME",
  "SENDER COMPANY",
  "SENDER ADD LINE 1",
  "SENDER ADD LINE 2",
  "SENDER CITY",
  "SENDER STATE",
  "SENDER PINCODE",
  "SENDER EMAILID",
  "SENDER ALT CONTACT",
  "SENDER KYC",
  "SENDER TAX REFERENCE",
  "RECEIVER NAME",
  "RECEIVER COMPANY",
  "RECEIVER ADD LINE 1",
  "RECEIVER ADD LINE 2",
  "RECEIVER CITY",
  "RECEIVER STATE",
  "RECEIVER PINCODE",
  "RECEIVER EMAILID",
  "RECEIVER ALT CONTACT",
  "RECEIVER KYC",
  "RECEIVER TAX REFERENCE",
  "ALT ADDRESS FLAG",
  "PICKUP ADDRESS FLAG",
  "DROP OFF PINCODE",
  "DROPOFF/PICKUP OFFICE ID",
  "SENDER MOBILE NO",
  "RECEIVER MOBILE NO",
  "PREPAYMENT CODE",
  "VALUE OF PREPAYMENT",
  "CODR/COD",
  "VALUE FOR CODR/COD",
  "INSURANCE TYPE",
  "VALUE OF INSURANCE",
  "ACK",
  "REGISTRATION",
  "OTP BASED DELIVERY",
  "BULK REFERENCE",
];

export const PICKUP_HEADERS = [
  "serial_no",
  "addressee_name",
  "company_name",
  "address_line1",
  "address_line2",
  "address_line3",
  "city",
  "state",
  "pincode",
  "email_id",
  "alt_contact_no",
  "mobile_no",
  "pickup_schedule_slot",
  "pickup_schedule_date",
];

export const ALT_HEADERS = [
  "SERIAL NO",
  "ADDRESSEE NAME",
  "COMPANY NAME",
  "ADDRESS LINE 1",
  "ADDRESS LINE 2",
  "ADDRESS LINE 3",
  "CITY",
  "STATE",
  "PINCODE",
  "EMAIL ID",
  "ALT CONTACT NO",
  "MOBILE NO",
];

// The reference "Information" tab, reproduced verbatim so uploaded files look
// identical to a freshly downloaded template.
export const INFORMATION_AOA = [
  ["SHAPE OF ARTICLE", "", "PRIORITY FLAG", "DELIVERY INSTRUCTION", "", "", "INSTRUCTION RTS", "", "CODR/COD", "", "INSURANCE TYPE", "PREPAYMENT", "", "PICKUP SCHEDULE SLOT"],
  ["Code", "Description", true, "Code", "Description", "", "Code", "Description", "Code", "Description", "DOP", "Code", "Description", "10:00-13:00"],
  ["ROLL", "Roll form", false, "ND", "Normal Delivery", "", "RTS", "Returned to Sender", "codr", "Cash On Delivery Retail(VP)", "", "PS", "Postage Stamps", "13:00-16:00"],
  ["NROL", "Non Roll Form", "", "OD", "Open Delivery", "", "RTA", "Returned to Alternate Address", "cod", "Cash on Delivery", "", "FM", "Franking Machine", ""],
  ["DOC", "Document", "", "", "", "", "", "", "", "", "", "SS", "Service Stamps", ""],
  ["", "BOOLEAN(TRUE or FALSE)", "", "", "", "", "", "", "", "", "", "", "", ""],
  ["", "PRIORITY FLAG", "", "", "", "", "", "", "", "", "", "", "", ""],
  ["", "ALT ADDRESS FLAG", "", "", "", "", "", "", "", "", "", "", "", ""],
  ["", "PICKUP ADDRESS FLAG", "", "", "", "", "", "", "", "", "", "", "", ""],
  ["", "ACK", "", "", "", "", "", "", "", "", "", "", "", ""],
  ["", "OTP BASED DELIVERY", "", "", "", "", "", "", "", "", "", "", "", ""],
  ["", "REGISTRATION", "", "", "", "", "", "", "", "", "", "", "", ""],
  ["INSTRUCTIONS", "", "", "", "", "", "", "", "", "", "", "", "", ""],
  [1, "If ALT ADDRESS FLAG is True, provide the address details in the AltAddress tab", "", "", "", "", "", "", "", "", "", "", "", ""],
  [2, "If PICK UP ADDRESS FLAG is True, provide the pickup details in the PickupAddress tab", "", "", "", "", "", "", "", "", "", "", "", ""],
  [3, "IF PICK UP ADDRESS FLAG is False,DropOff Pincode is mandatory in ArticleDetails tab", "", "", "", "", "", "", "", "", "", "", "", ""],
  [3, "Do not change the field names or their positions in the first row", "", "", "", "", "", "", "", "", "", "", "", ""],
  [4, "Please provide absolute values for physical weight, insurance amount, cod amount etc. Decimal values are not permitted", "", "", "", "", "", "", "", "", "", "", "", ""],
  [5, "Date format should be in DD-MM-YYYY and format in date", "", "", "", "", "", "", "", "", "", "", "", ""],
  [6, "Please use the specified codes as mentioned", "", "", "", "", "", "", "", "", "", "", "", ""],
];

// ── Our posting (sender) defaults. Editable in the preview and persisted to
// localStorage so the mobile number etc. only has to be entered once. ──
export const SENDER_STORAGE_KEY = "ip_bulk_sender_v4";
export const DEFAULT_SENDER = {
  name: "TheBookX",
  company: "",
  add1: "Near Shilpa Sarees, Opp Apollo Pharmacy",
  add2: "Maheshwari Udyan",
  city: "Matunga",
  state: "Maharashtra",
  pincode: "400019",
  email: "",
  mobile: "7977960242",
  dropPincode: "400017", // where we hand parcels over (drop-off PO)
};

// India Post field limits (validated before download). The portal rejected
// ReceiverAddrline2 > 50 chars; other caps are the portal's documented maxima.
export const IP_LIMITS = {
  receiverName: 50,
  add1: 50,
  add2: 50,
  city: 30,
  state: 30,
  pincode: 6,
  mobile: 10,
  barcode: 20,
  weightMax: 35000,
};

export function loadSender() {
  if (typeof window === "undefined") return { ...DEFAULT_SENDER };
  try {
    const saved = JSON.parse(localStorage.getItem(SENDER_STORAGE_KEY) || "{}");
    return { ...DEFAULT_SENDER, ...(saved || {}) };
  } catch {
    return { ...DEFAULT_SENDER };
  }
}
export function saveSender(sender) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SENDER_STORAGE_KEY, JSON.stringify(sender || {}));
  } catch {}
}

// ── Small text helpers (mirror the India Post autofill sanitiser) ──
const clean = (s) =>
  String(s || "")
    .replace(/,?\s*Pinned location:\s*https?:\/\/\S+/gi, "")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,·-]+|[\s,·-]+$/g, "")
    .trim();

// Split an address into two lines, each capped at India Post's 50-char limit.
// Line 1 fills up to 50 chars at a word boundary, line 2 gets the next 50,
// and anything beyond is dropped (the admin can tidy it in the preview).
function splitAddress(address, size = IP_LIMITS.add1) {
  const words = clean(address).split(/\s+/).filter(Boolean);
  const line1 = [];
  const line2 = [];
  let l1 = "";
  let l2 = "";
  let i = 0;
  for (; i < words.length; i++) {
    const next = l1 ? l1 + " " + words[i] : words[i];
    if (next.length <= size) {
      l1 = next;
      line1.push(words[i]);
    } else break;
  }
  for (; i < words.length; i++) {
    const next = l2 ? l2 + " " + words[i] : words[i];
    if (next.length <= size) {
      l2 = next;
      line2.push(words[i]);
    } else break;
  }
  return [l1.slice(0, size), l2.slice(0, size)];
}

// Fast catalogue lookup by (lowercased) name for weight/set detection.
const BY_NAME = {};
(ALL_BOOKS || []).forEach((b) => {
  if (b?.name) BY_NAME[b.name.toLowerCase().trim()] = b;
});

const SET_RE =
  /\b(set|sets|collection|combo|bundle|box[\s-]?set|pack|duology|trilogy|quartet|volumes?|vol\.?|series)\b|set of|\d+\s*books?/i;

// QuickReads are ₹19 digital-only titles — they never ship physically, so they
// must be excluded from parcel counts, covers, weight and dimensions.
const isQuickReadLine = (l) =>
  /\bquick\s*reads?\b/i.test(String(l?.name || "")) || Number(l?.price) === 19;

// Physical (shippable) book lines only — QuickReads stripped out.
const physicalLines = (order) =>
  (order?.parsedBooks || []).filter((l) => !isQuickReadLine(l));

// Total number of physical books in an order + whether it's a set/collection.
// QuickReads (₹19 digital) are ignored.
export function orderBookMeta(order) {
  const all = order?.parsedBooks || [];
  const lines = physicalLines(order);
  let qty = 0;
  let isSet = false;
  lines.forEach((l) => {
    const q = Number(l.quantity) || 1;
    qty += q;
    if (SET_RE.test(String(l.name || ""))) isSet = true;
  });
  // Only assume 1 when the order has no parsed lines at all (unknown data).
  if (qty === 0 && all.length === 0) qty = 1;
  return { qty, lines: lines.length, isSet };
}

// Parcels lighter than this go Speed Post; this weight and heavier go
// Contractual (normal parcel) unless the customer opted for Speed.
export const SPEED_MAX_GRAMS = 500;

// Product bucket for the India Post bulk file:
//   • Faster-delivery orders  → SPEED (customer opted, any weight)
//   • Parcels UNDER 500 g     → SPEED
//   • Parcels 500 g and OVER  → CONTRACTUAL (normal parcel)
// Weight comes from the operator-entered "Weight(gm)" saved on the order; if
// that's blank we fall back to the catalogue estimate.
// Product from the India Post tracking ID itself: "E…" articles are Speed
// Post, "C…" are Contractual. When a tracking ID exists it is the source of
// truth (the parcel was actually booked that way), even if the weight says
// otherwise. Returns "speed" | "contractual" | null.
export function productFromTracking(id) {
  const t = String(id || "").trim().toUpperCase();
  if (/^E[A-Z]/.test(t)) return "speed";
  if (/^C[A-Z]/.test(t)) return "contractual";
  return null;
}

export function classifyOrderProduct(order) {
  // 0) A booked tracking ID decides: E… = Speed, C… = Contractual.
  const byTrk = productFromTracking(order?.shippingId || order?.["Shipping ID"]);
  if (byTrk) return byTrk;
  // 1) Faster / express delivery always goes Speed.
  const deliv = String(order?.["Delivery Type"] || "");
  if (/faster|express/i.test(deliv)) return "speed";
  // 2) Weight-based split (< 500 g = Speed, >= 500 g = Contractual).
  const saved = parseInt(
    String(order?.["Weight(gm)"] ?? order?.["Weight (gm)"] ?? "").replace(
      /[^\d]/g,
      "",
    ),
    10,
  );
  const grams =
    Number.isFinite(saved) && saved > 0 ? saved : estimateWeight(order);
  return grams < SPEED_MAX_GRAMS ? "speed" : "contractual";
}

// True when the order ships WITHIN Maharashtra. Resolves the destination state
// from the pincode first (India Post routes by it, so it overrides stale stored
// values), then falls back to the stored "State" field.
export function isMaharashtraOrder(order) {
  const byPin = stateFromPincode(order?.["Pincode"] ?? order?.["pincode"]);
  const resolved = byPin || String(order?.["State"] ?? order?.state ?? "");
  return /maharashtra/i.test(resolved.trim());
}

// Best-guess parcel weight (g) from the catalogue. Weight is REQUIRED by the
// portal and can't be blank, so unmatched books fall back to ~250 g each.
export function estimateWeight(order) {
  const lines = physicalLines(order); // QuickReads carry no shipping weight
  let w = 0;
  let qty = 0;
  lines.forEach((l) => {
    const q = Number(l.quantity) || 1;
    qty += q;
    const b = BY_NAME[String(l.name || "").toLowerCase().trim()];
    w += (Number(b?.weight) || 250) * q; // fallback per-book weight
  });
  if (qty === 0) return 250; // no physical items → sensible floor
  return Math.round(w) || 250;
}

// COD amount India Post collects — the same figure as the order card, the
// customer's order page and the address label: the "COD Collectible" column,
// else the total minus any advance paid online. No 1.5% taken off.
export function codNetFor(order) {
  const isCOD = /cash|cod/i.test(order?.["Payment Type"] || "");
  const num = (v) => parseFloat(String(v ?? "").replace(/[^\d.]/g, "")) || 0;
  const gross = num(order?.["Total Amount"]) || num(order?.revenue);
  const advancePaid = /^\s*yes/i.test(String(order?.["Advance Paid"] || ""));
  const advanceAmt = advancePaid ? num(order?.["Advance Amount"]) || 99 : 0;
  const byTotal = Math.round(Math.max(0, gross - advanceAmt));
  const net = isCOD
    ? Math.round(num(order?.["COD Collectible"]) || byTotal)
    : gross;
  // The saved COD Collectible can go stale when an order is edited. Flag it
  // (the preview shows "total says ₹X") instead of silently changing it —
  // a prepaid order with an added book legitimately collects only the balance.
  // Resold COD orders collect the reseller's price on purpose — not stale.
  const resold = num(order?.["Reseller Price"]) > 0;
  const mismatch = isCOD && !resold && net !== byTotal ? byTotal : null;
  return { isCOD, gross, net, byTotal, mismatch };
}

const cap = (s, n) => String(s ?? "").slice(0, n);

// Pincode → State, derived from India Post postal-circle prefixes. The pincode
// is authoritative (India Post routes by it), so this is used to override stale
// or wrong stored State values (e.g. legacy orders defaulted to "Maharashtra").
// 3-digit overrides take priority over the 2-digit zone map.
const PIN3_STATE = {
  160: "Chandigarh",
  194: "Ladakh",
  403: "Goa",
  490: "Chhattisgarh", 491: "Chhattisgarh", 492: "Chhattisgarh",
  493: "Chhattisgarh", 494: "Chhattisgarh", 495: "Chhattisgarh",
  496: "Chhattisgarh", 497: "Chhattisgarh",
  605: "Puducherry",
  737: "Sikkim",
  744: "Andaman and Nicobar Islands",
  790: "Arunachal Pradesh", 791: "Arunachal Pradesh", 792: "Arunachal Pradesh",
  793: "Meghalaya", 794: "Meghalaya",
  795: "Manipur", 796: "Mizoram",
  797: "Nagaland", 798: "Nagaland",
  799: "Tripura",
  // Uttarakhand (carved out of UP's 24x/26x zones)
  246: "Uttarakhand", 247: "Uttarakhand", 248: "Uttarakhand",
  249: "Uttarakhand", 262: "Uttarakhand", 263: "Uttarakhand",
  // Jharkhand (carved out of Bihar's 81x/82x/83x zones)
  813: "Jharkhand", 814: "Jharkhand", 815: "Jharkhand", 816: "Jharkhand",
  825: "Jharkhand", 826: "Jharkhand", 827: "Jharkhand", 828: "Jharkhand",
  829: "Jharkhand", 831: "Jharkhand", 832: "Jharkhand", 833: "Jharkhand",
  834: "Jharkhand", 835: "Jharkhand",
};
const PIN2_STATE = {
  11: "Delhi",
  12: "Haryana", 13: "Haryana",
  14: "Punjab", 15: "Punjab", 16: "Punjab",
  17: "Himachal Pradesh",
  18: "Jammu and Kashmir", 19: "Jammu and Kashmir",
  20: "Uttar Pradesh", 21: "Uttar Pradesh", 22: "Uttar Pradesh",
  23: "Uttar Pradesh", 24: "Uttar Pradesh", 25: "Uttar Pradesh",
  26: "Uttar Pradesh", 27: "Uttar Pradesh", 28: "Uttar Pradesh",
  30: "Rajasthan", 31: "Rajasthan", 32: "Rajasthan", 33: "Rajasthan", 34: "Rajasthan",
  36: "Gujarat", 37: "Gujarat", 38: "Gujarat", 39: "Gujarat",
  40: "Maharashtra", 41: "Maharashtra", 42: "Maharashtra",
  43: "Maharashtra", 44: "Maharashtra",
  45: "Madhya Pradesh", 46: "Madhya Pradesh", 47: "Madhya Pradesh", 48: "Madhya Pradesh",
  49: "Chhattisgarh",
  50: "Telangana",
  51: "Andhra Pradesh", 52: "Andhra Pradesh", 53: "Andhra Pradesh",
  56: "Karnataka", 57: "Karnataka", 58: "Karnataka", 59: "Karnataka",
  60: "Tamil Nadu", 61: "Tamil Nadu", 62: "Tamil Nadu", 63: "Tamil Nadu", 64: "Tamil Nadu",
  67: "Kerala", 68: "Kerala", 69: "Kerala",
  70: "West Bengal", 71: "West Bengal", 72: "West Bengal", 73: "West Bengal", 74: "West Bengal",
  75: "Odisha", 76: "Odisha", 77: "Odisha",
  78: "Assam",
  80: "Bihar", 81: "Bihar", 84: "Bihar", 85: "Bihar",
  82: "Jharkhand", 83: "Jharkhand",
};
export function stateFromPincode(pincode) {
  const pin = String(pincode || "").replace(/\D/g, "");
  if (pin.length < 6) return "";
  return PIN3_STATE[pin.slice(0, 3)] || PIN2_STATE[pin.slice(0, 2)] || "";
}

// Build the lightweight, editable preview row for one order.
export function buildPreviewRow(order, serial) {
  const { isCOD, net, mismatch } = codNetFor(order);
  const { qty } = orderBookMeta(order);
  // Reference-only: per-title cover + qty (resolved from the catalogue) so the
  // admin can eyeball what's in each parcel while filling weights. QuickReads
  // (₹19 digital) are excluded — they don't ship.
  const covers = physicalLines(order).map((l) => {
    const b = BY_NAME[String(l.name || "").toLowerCase().trim()];
    return {
      name: l.name || "",
      image: b?.image || "",
      qty: Number(l.quantity) || 1,
    };
  });
  const [add1, add2] = splitAddress(order?.["Address"]);
  // Receiver (when different from login) + alternate, else login + alternate.
  const { labelMain: mobile, labelAlt: altMobile } = orderPhones(order);
  // Operator-entered weight (g) + sizes ("LxBxH") saved on the order row take
  // priority over the catalogue estimate / default dimensions.
  const savedWeight = parseInt(
    String(order?.["Weight(gm)"] ?? order?.["Weight (gm)"] ?? "").replace(
      /[^\d]/g,
      "",
    ),
    10,
  );
  const savedSizes = String(
    order?.["Sizes(Lxbxh)"] ?? order?.["Sizes (Lxbxh)"] ?? "",
  ).trim();
  const [sL, sB, sH] = savedSizes
    ? savedSizes
        .split(/[xX×*]/)
        .map((n) => parseInt(String(n).replace(/[^\d]/g, ""), 10))
    : [];
  return {
    serial,
    orderId: order?.["Order ID"] || "",
    // Prefill the barcode/article number from the tracking ID already saved on
    // the order (Shipping ID). Blank when none is set yet.
    barcode: cap(
      String(order?.["Shipping ID"] ?? order?.shippingId ?? "").trim(),
      IP_LIMITS.barcode,
    ),
    receiverName: cap(clean(order?.["Customer Name"]), IP_LIMITS.receiverName),
    mobile,
    add1: cap(add1, IP_LIMITS.add1),
    add2: cap(add2, IP_LIMITS.add2),
    city: cap(order?.["City"], IP_LIMITS.city),
    // Trust the pincode for State (India Post routes by it) — this overrides
    // stale/wrong stored values (legacy orders defaulted to "Maharashtra").
    // Fall back to the stored State only when the pincode can't be resolved.
    state: cap(
      stateFromPincode(order?.["Pincode"]) || order?.["State"],
      IP_LIMITS.state,
    ),
    pincode: String(order?.["Pincode"] || "").replace(/\D/g, "").slice(0, 6),
    altMobile,
    // Weight + dimensions — use the saved values when present, else fall back to
    // the catalogue estimate and the default 22 × 13 × (book count).
    weight:
      Number.isFinite(savedWeight) && savedWeight > 0
        ? savedWeight
        : estimateWeight(order),
    length: sL > 0 ? sL : 22,
    breadth: sB > 0 ? sB : 13,
    height: sH > 0 ? sH : Math.max(1, qty),
    shape: "NROL",
    delivery: "ND",
    books: qty,
    covers,
    isCOD,
    // COD orders collect the net; PREPAID orders carry NO COD — the COD TYPE
    // dropdown's "None" option has an empty value, so use "" here (not "None")
    // so the select shows None with a blank amount. Editable in preview.
    codCode: isCOD ? "COD" : "",
    codValue: isCOD ? net : "",
    // Total − advance, when it differs from the saved COD amount (else null).
    codByTotal: mismatch,
  };
}

// Validate one preview row against India Post's field rules. Returns an object
// { field: "message" } of problems (empty object = valid).
export function validateRow(row, sender) {
  const e = {};
  const s = sender || DEFAULT_SENDER;
  const req = (v) => !String(v ?? "").trim();
  const digits = (v) => String(v ?? "").replace(/\D/g, "");
  if (req(row.barcode)) e.barcode = "Barcode / Article No is required";
  else if (String(row.barcode).length > IP_LIMITS.barcode)
    e.barcode = `Max ${IP_LIMITS.barcode} chars`;
  if (req(row.receiverName)) e.receiverName = "Required";
  else if (row.receiverName.length > IP_LIMITS.receiverName)
    e.receiverName = `Max ${IP_LIMITS.receiverName} chars`;
  if (req(row.add1)) e.add1 = "Required";
  else if (row.add1.length > IP_LIMITS.add1) e.add1 = `Max ${IP_LIMITS.add1} chars`;
  if (String(row.add2 || "").length > IP_LIMITS.add2)
    e.add2 = `Max ${IP_LIMITS.add2} chars`;
  if (req(row.city)) e.city = "Required";
  else if (row.city.length > IP_LIMITS.city) e.city = `Max ${IP_LIMITS.city} chars`;
  if (req(row.state)) e.state = "State is required";
  else if (row.state.length > IP_LIMITS.state)
    e.state = `Max ${IP_LIMITS.state} chars`;
  if (digits(row.pincode).length !== 6) e.pincode = "6-digit pincode";
  if (digits(row.mobile).length !== 10) e.mobile = "10-digit mobile";
  const w = Math.round(Number(row.weight) || 0);
  if (!w || w <= 0) e.weight = "Weight (g) required";
  else if (w > IP_LIMITS.weightMax) e.weight = "Too heavy";
  ["length", "breadth", "height"].forEach((k) => {
    if (!(Math.round(Number(row[k]) || 0) > 0)) e[k] = "> 0";
  });
  const code = String(row.codCode || "").toUpperCase();
  if (code && code !== "COD" && code !== "CODR")
    e.codCode = "Must be COD or CODR";
  if (code && !(Math.round(Number(row.codValue) || 0) > 0))
    e.codValue = "COD value > 0";
  if (req(s.mobile) || digits(s.mobile).length !== 10)
    e.senderMobile = "Set a 10-digit sender mobile (top)";
  return e;
}

const toInt = (v) => {
  const n = Math.round(Number(String(v).replace(/[^\d.-]/g, "")) || 0);
  return Number.isFinite(n) ? n : 0;
};

// Map an (edited) preview row → the full 48-column ArticleDetails object.
export function previewRowToArticle(row, sender) {
  const s = sender || DEFAULT_SENDER;
  const codCodeRaw = String(row.codCode || "").trim().toUpperCase();
  // "None" (or blank) = no COD: leave both the code and value blank in the file.
  const codCode =
    codCodeRaw && codCodeRaw !== "NONE" && codCodeRaw !== "PP" ? codCodeRaw : "";
  return {
    "SERIAL NUMBER": row.serial,
    "BARCODE NO": String(row.barcode || "").trim(),
    "PHYSICAL WEIGHT": row.weight === "" ? "" : toInt(row.weight),
    "SHAPE OF ARTICLE": row.shape || "NROL",
    "LENGTH ": toInt(row.length),
    "BREADTH/DIAMETER": toInt(row.breadth),
    HEIGHT: toInt(row.height),
    "PRIORITY FLAG": true,
    "DELIVERY INSTRUCTION": row.delivery || "ND",
    "INSTRUCTION RTS": "RTS",
    "SENDER NAME": s.name || "",
    "SENDER COMPANY": s.company || "",
    "SENDER ADD LINE 1": s.add1 || "",
    "SENDER ADD LINE 2": s.add2 || "",
    "SENDER CITY": s.city || "",
    "SENDER STATE": s.state || "",
    "SENDER PINCODE": s.pincode || "",
    "SENDER EMAILID": s.email || "",
    "SENDER ALT CONTACT": "",
    "SENDER KYC": "",
    "SENDER TAX REFERENCE": "",
    "RECEIVER NAME": cap(row.receiverName, IP_LIMITS.receiverName),
    "RECEIVER COMPANY": "",
    "RECEIVER ADD LINE 1": cap(row.add1, IP_LIMITS.add1),
    "RECEIVER ADD LINE 2": cap(row.add2, IP_LIMITS.add2),
    "RECEIVER CITY": cap(row.city, IP_LIMITS.city),
    "RECEIVER STATE": cap(row.state, IP_LIMITS.state),
    "RECEIVER PINCODE": String(row.pincode || "").replace(/\D/g, "").slice(0, 6),
    "RECEIVER EMAILID": "",
    "RECEIVER ALT CONTACT": row.altMobile || "",
    "RECEIVER KYC": "",
    "RECEIVER TAX REFERENCE": "",
    "ALT ADDRESS FLAG": false,
    "PICKUP ADDRESS FLAG": false,
    "DROP OFF PINCODE": s.dropPincode || "400017",
    "DROPOFF/PICKUP OFFICE ID": "",
    "SENDER MOBILE NO": s.mobile || "",
    "RECEIVER MOBILE NO": row.mobile || "",
    "PREPAYMENT CODE": "",
    "VALUE OF PREPAYMENT": "",
    "CODR/COD": codCode,
    // Only emit a COD value when a code is present (blank code = no collection).
    "VALUE FOR CODR/COD": codCode ? toInt(row.codValue) : "",
    "INSURANCE TYPE": "",
    "VALUE OF INSURANCE": "",
    ACK: false,
    REGISTRATION: true,
    "OTP BASED DELIVERY": false,
    "BULK REFERENCE": row.orderId || "",
  };
}

// Assemble the multi-sheet India Post workbook (SheetJS book object).
async function buildIpWorkbook(previewRows, sender) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  const articleObjs = (previewRows || []).map((r, i) =>
    previewRowToArticle({ ...r, serial: i + 1 }, sender),
  );
  const articleAoa = [
    ARTICLE_HEADERS,
    ...articleObjs.map((o) => ARTICLE_HEADERS.map((h) => o[h] ?? "")),
  ];
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet(articleAoa),
    "ArticleDetails",
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([PICKUP_HEADERS]),
    "PickupAddress",
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([ALT_HEADERS]),
    "AltAddress",
  );
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet(INFORMATION_AOA),
    "Information",
  );
  return { XLSX, wb };
}

// ── New India Post bulk format (one "ArticleDetails" sheet, 49 columns) ──
// Header text and order copied from the portal's newer upload file. Only the
// first tab — no PickupAddress / AltAddress / Information sheets.
export const ARTICLE_HEADERS_V2 = [
  "SERIAL NUMBER",
  "BARCODE NO",
  "PHYSICAL WEIGHT",
  "REG",
  "OTP",
  "RECEIVER CITY",
  "RECEIVER PINCODE",
  "RECEIVER NAME",
  "RECEIVER ADD LINE 1",
  "RECEIVER ADD LINE 2",
  "RECEIVER ADD LINE 3",
  "ACK",
  "SENDER MOBILE NO",
  "RECEIVER MOBILE NO",
  "PREPAYMENT CODE",
  "VALUE OF PREPAYMENT",
  "CODR/COD",
  "VALUE FOR CODR/COD",
  "DECLARED VALUE",
  "INSURANCE TYPE",
  "VALUE OF INSURANCE",
  "SHAPE OF ARTICLE",
  "LENGTH ", // trailing space matches the template
  "BREADTH/DIAMETER",
  "HEIGHT",
  "PRIORITY FLAG",
  "DELIVERY INSTRUCTION",
  "DELIVERY SLOT",
  "INSTRUCTION RTS",
  "SENDER NAME",
  "SENDER COMPANY NAME",
  "SENDER CITY",
  "SENDER STATE/UT",
  "SENDER PINCODE",
  "SENDER EMAILID",
  "SENDER ALT CONTACT",
  "SENDER KYC",
  "SENDER TAX",
  "RECEIVER COMPANY NAME",
  "RECEIVER STATE/UT",
  "RECEIVER EMAILID",
  "RECEIVER ALT CONTACT",
  "RECEIVER KYC",
  "RECEIVER TAX REF",
  "ALT ADDRESS FLAG",
  "BULK REFERENCE",
  "SENDER ADD LINE 1",
  "SENDER ADD LINE 2",
  "SENDER ADD LINE 3",
];

// Pincodes / mobiles as plain numbers (the template stores them as numbers).
const numIf = (v) => {
  const d = String(v ?? "").replace(/\D/g, "");
  return d ? Number(d) : "";
};

// Same row data as the classic file, renamed / reordered for the new format.
export function previewRowToArticleV2(row, sender) {
  const a = previewRowToArticle(row, sender);
  return {
    "SERIAL NUMBER": a["SERIAL NUMBER"],
    "BARCODE NO": a["BARCODE NO"],
    "PHYSICAL WEIGHT": a["PHYSICAL WEIGHT"],
    REG: a.REGISTRATION,
    OTP: a["OTP BASED DELIVERY"],
    "RECEIVER CITY": a["RECEIVER CITY"],
    "RECEIVER PINCODE": numIf(a["RECEIVER PINCODE"]),
    "RECEIVER NAME": a["RECEIVER NAME"],
    "RECEIVER ADD LINE 1": a["RECEIVER ADD LINE 1"],
    "RECEIVER ADD LINE 2": a["RECEIVER ADD LINE 2"],
    "RECEIVER ADD LINE 3": "",
    ACK: a.ACK,
    "SENDER MOBILE NO": numIf(a["SENDER MOBILE NO"]),
    "RECEIVER MOBILE NO": numIf(a["RECEIVER MOBILE NO"]),
    "PREPAYMENT CODE": a["PREPAYMENT CODE"],
    "VALUE OF PREPAYMENT": a["VALUE OF PREPAYMENT"],
    "CODR/COD": a["CODR/COD"],
    "VALUE FOR CODR/COD": a["VALUE FOR CODR/COD"],
    "DECLARED VALUE": "",
    "INSURANCE TYPE": a["INSURANCE TYPE"],
    "VALUE OF INSURANCE": a["VALUE OF INSURANCE"],
    "SHAPE OF ARTICLE": a["SHAPE OF ARTICLE"],
    "LENGTH ": a["LENGTH "],
    "BREADTH/DIAMETER": a["BREADTH/DIAMETER"],
    HEIGHT: a.HEIGHT,
    "PRIORITY FLAG": a["PRIORITY FLAG"],
    "DELIVERY INSTRUCTION": a["DELIVERY INSTRUCTION"],
    "DELIVERY SLOT": "",
    "INSTRUCTION RTS": a["INSTRUCTION RTS"],
    "SENDER NAME": a["SENDER NAME"],
    "SENDER COMPANY NAME": a["SENDER COMPANY"],
    "SENDER CITY": a["SENDER CITY"],
    "SENDER STATE/UT": a["SENDER STATE"],
    "SENDER PINCODE": numIf(a["SENDER PINCODE"]),
    "SENDER EMAILID": a["SENDER EMAILID"],
    "SENDER ALT CONTACT": a["SENDER ALT CONTACT"],
    "SENDER KYC": a["SENDER KYC"],
    "SENDER TAX": a["SENDER TAX REFERENCE"],
    "RECEIVER COMPANY NAME": a["RECEIVER COMPANY"],
    "RECEIVER STATE/UT": a["RECEIVER STATE"],
    "RECEIVER EMAILID": a["RECEIVER EMAILID"],
    "RECEIVER ALT CONTACT": numIf(a["RECEIVER ALT CONTACT"]),
    "RECEIVER KYC": a["RECEIVER KYC"],
    "RECEIVER TAX REF": a["RECEIVER TAX REFERENCE"],
    "ALT ADDRESS FLAG": a["ALT ADDRESS FLAG"],
    "BULK REFERENCE": a["BULK REFERENCE"],
    "SENDER ADD LINE 1": a["SENDER ADD LINE 1"],
    "SENDER ADD LINE 2": a["SENDER ADD LINE 2"],
    "SENDER ADD LINE 3": "",
  };
}

// Download the new-format file: one ArticleDetails sheet only.
export async function downloadIpWorkbookV2(filename, previewRows, sender) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();
  const rows = (previewRows || []).map((r, i) =>
    previewRowToArticleV2({ ...r, serial: i + 1 }, sender),
  );
  const aoa = [ARTICLE_HEADERS_V2, ...rows.map((o) => ARTICLE_HEADERS_V2.map((h) => o[h] ?? ""))];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(aoa), "ArticleDetails");
  XLSX.writeFile(wb, filename);
}

// Build + trigger a browser download of the .xlsx.
export async function downloadIpWorkbook(filename, previewRows, sender) {
  const { XLSX, wb } = await buildIpWorkbook(previewRows, sender);
  XLSX.writeFile(wb, filename);
}

// Parse an uploaded India Post .xlsx back into editable preview rows (reverse of
// previewRowToArticle). Reads the ArticleDetails sheet, matches columns by
// header name (robust to reordering), and also returns any sender details found
// on the first row so the "From" block can be prefilled too.
export async function parseIpWorkbookFile(file) {
  const XLSX = await import("xlsx");
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array" });
  const sheetName =
    wb.SheetNames.find((n) => n.toLowerCase() === "articledetails") ||
    wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  if (!ws) throw new Error("No ArticleDetails sheet found in the file.");
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
  if (!aoa.length) throw new Error("The sheet is empty.");

  const header = (aoa[0] || []).map((h) => String(h).trim());
  const idx = (name) => header.indexOf(String(name).trim());
  const get = (row, name) => {
    const i = idx(name);
    return i >= 0 ? row[i] : "";
  };
  const str = (v) => (v === undefined || v === null ? "" : String(v).trim());

  const rows = [];
  for (let r = 1; r < aoa.length; r++) {
    const row = aoa[r] || [];
    // Skip fully empty rows.
    if (!row.some((c) => str(c) !== "")) continue;
    const name = str(get(row, "RECEIVER NAME"));
    const pin = str(get(row, "RECEIVER PINCODE"));
    const mob = str(get(row, "RECEIVER MOBILE NO"));
    // Ignore rows with nothing useful.
    if (!name && !pin && !mob) continue;
    const codCode = str(get(row, "CODR/COD")).toUpperCase();
    const height = Number(str(get(row, "HEIGHT"))) || 1;
    rows.push({
      serial: rows.length + 1,
      orderId: str(get(row, "BULK REFERENCE")),
      barcode: str(get(row, "BARCODE NO")),
      receiverName: name,
      mobile: mob.replace(/\D/g, "").slice(-10),
      add1: str(get(row, "RECEIVER ADD LINE 1")),
      add2: str(get(row, "RECEIVER ADD LINE 2")),
      city: str(get(row, "RECEIVER CITY")),
      state: str(get(row, "RECEIVER STATE")),
      pincode: pin.replace(/\D/g, "").slice(0, 6),
      weight: str(get(row, "PHYSICAL WEIGHT")),
      length: Number(str(get(row, "LENGTH "))) || Number(str(get(row, "LENGTH"))) || 22,
      breadth: Number(str(get(row, "BREADTH/DIAMETER"))) || 13,
      height,
      shape: str(get(row, "SHAPE OF ARTICLE")) || "NROL",
      delivery: str(get(row, "DELIVERY INSTRUCTION")) || "ND",
      books: height,
      covers: [],
      isCOD: codCode === "COD" || codCode === "CODR",
      codCode: codCode === "COD" || codCode === "CODR" ? codCode : "",
      codValue: str(get(row, "VALUE FOR CODR/COD")) || (codCode ? 0 : 10),
    });
  }
  if (!rows.length) throw new Error("No usable article rows found in the file.");

  // Sender details (from the first data row's SENDER * columns), if present.
  const first = aoa[1] || [];
  const senderMobile = str(get(first, "SENDER MOBILE NO"));
  const sender = senderMobile
    ? {
        name: str(get(first, "SENDER NAME")),
        add1: str(get(first, "SENDER ADD LINE 1")),
        add2: str(get(first, "SENDER ADD LINE 2")),
        city: str(get(first, "SENDER CITY")),
        state: str(get(first, "SENDER STATE")),
        pincode: str(get(first, "SENDER PINCODE")),
        email: str(get(first, "SENDER EMAILID")),
        mobile: senderMobile.replace(/\D/g, "").slice(-10),
        dropPincode: str(get(first, "DROP OFF PINCODE")),
      }
    : null;

  return { rows, sender };
}

// Parse an uploaded India Post sheet into an { orderId: weightGrams } map,
// reading BULK REFERENCE (order id) + PHYSICAL WEIGHT. Used to bulk-assign
// weights back onto orders before booking.
export async function parseWeightsFile(file) {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheetName =
    wb.SheetNames.find((n) => n.toLowerCase() === "articledetails") ||
    wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  if (!ws) throw new Error("No ArticleDetails sheet in the file.");
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
  const header = (aoa[0] || []).map((h) => String(h).trim());
  const idx = (name) =>
    header.findIndex((h) => h.toLowerCase() === String(name).toLowerCase());
  const iRef = idx("BULK REFERENCE");
  const iWt = idx("PHYSICAL WEIGHT");
  if (iRef < 0 || iWt < 0)
    throw new Error(
      "Sheet needs 'BULK REFERENCE' (order id) and 'PHYSICAL WEIGHT' columns.",
    );
  const map = {};
  for (let r = 1; r < aoa.length; r++) {
    const row = aoa[r] || [];
    const id = String(row[iRef] ?? "").trim();
    const wt = Math.round(
      Number(String(row[iWt] ?? "").replace(/[^\d.]/g, "")) || 0,
    );
    if (id && wt > 0) map[id] = wt;
  }
  return map;
}

// Parse an India Post "Bulk Articles Tracking" export into a list of
// { article, status, lastEvent } rows. Reads the "Article Number" + "Status"
// columns (the file the customer downloads from the bulk-tracking portal).
export async function parseTrackingStatusFile(file) {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  // Prefer an "Articles" / "Data" sheet, else the first sheet.
  const sheetName =
    wb.SheetNames.find((n) => /article|data/i.test(n)) || wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  if (!ws) throw new Error("No sheet found in the file.");
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
  // Normalise headers (spaces / underscores → hyphen) so the same lookup works
  // for BOTH the "Bulk Articles Tracking" export ("Article Number" / "Status")
  // AND the "Customer Self-service → Booking report" export ("article-number" /
  // "event-description" / "customer-bulk-reference").
  const header = (aoa[0] || []).map((h) =>
    String(h).trim().toLowerCase().replace(/[\s_]+/g, "-"),
  );
  const idx = (...names) =>
    header.findIndex((h) => names.some((n) => h === n));
  const iArt = idx(
    "article-number",
    "article-no",
    "tracking-id",
    "article",
  );
  const iStat = idx(
    "status",
    "current-status",
    "event-description",
  );
  // "Latest Event" / "Latest Event On" / "Booked On": the export since Dec 2026.
  const iEvent = idx(
    "last-event",
    "latest-event",
    "event",
    "remarks",
    "event-description",
  );
  const iOrder = idx(
    "customer-bulk-reference",
    "bulk-reference",
    "reference",
    "order-id",
  );
  // Dates (optional): the latest event / delivery date, and the booking date.
  const findH = (test) => header.findIndex(test);
  const iEventAt = findH(
    (h) =>
      /(event|status|deliver|update|scan).*(date|time)|^(date|date-time|event-date|(last|latest)-event-(on|at))$/.test(h) &&
      !/book/.test(h),
  );
  const iBookedAt = findH((h) => /book.*(date|time)|^booked-(on|at)$/.test(h));
  if (iArt < 0 || iStat < 0)
    throw new Error(
      "File needs an article number + status column — either the India Post bulk tracking export ('Article Number' / 'Status') or the booking report export ('article-number' / 'event-description').",
    );
  const out = [];
  for (let r = 1; r < aoa.length; r++) {
    const row = aoa[r] || [];
    const article = String(row[iArt] ?? "")
      .trim()
      .toUpperCase();
    const status = String(row[iStat] ?? "").trim();
    const orderId = iOrder >= 0 ? String(row[iOrder] ?? "").trim() : "";
    if (!article && !orderId) continue;
    out.push({
      article,
      status,
      orderId,
      lastEvent: iEvent >= 0 ? String(row[iEvent] ?? "").trim() : "",
      eventAt: iEventAt >= 0 ? cellDateMs(row[iEventAt]) : 0,
      bookedAt: iBookedAt >= 0 ? cellDateMs(row[iBookedAt]) : 0,
    });
  }
  return out;
}

// A spreadsheet cell → epoch ms (0 when unreadable). Handles Excel serial
// numbers and India Post's "dd/mm/yyyy[, ]hh:mm[:ss]" text.
function cellDateMs(v) {
  if (v == null || v === "") return 0;
  if (typeof v === "number" && v > 20000 && v < 80000) {
    return Math.round((v - 25569) * 86400000) + new Date().getTimezoneOffset() * 60000;
  }
  const t = String(v).trim();
  let m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})(?:[ ,T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
  m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
  const d = Date.parse(t);
  return Number.isFinite(d) ? d : 0;
}

// Parse the India Post "Customer Self-service → Booking report" export
// (exported_data*.xlsx). Returns one row per article with our order id (from
// "customer-bulk-reference"), the article number, and the live status (from
// "event-description"). Used to push the live tracking status onto each order.
export async function parseBookingReportFile(file) {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const ws = wb.Sheets[wb.SheetNames[0]];
  if (!ws) throw new Error("No sheet found in the file.");
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
  const header = (aoa[0] || []).map((h) =>
    String(h).trim().toLowerCase().replace(/[\s_]+/g, "-"),
  );
  const idx = (...names) =>
    header.findIndex((h) => names.some((n) => h === n));
  const iOrder = idx(
    "customer-bulk-reference",
    "bulk-reference",
    "reference",
  );
  const iArt = idx("article-number", "article-no", "article", "tracking-id");
  const iStat = idx("event-description", "status", "current-status");
  const iRcv = idx("receiver-name", "receiver");
  const iBooked = idx("booking-date-time", "booking-date");
  const iType = idx("article-type");
  const iOffice = idx("event-office-name", "event-office");
  const iAt = idx("event-date-time", "event-date");
  const iReason = idx("non-delivery-reason-description", "non-delivery-reason");
  const iDestPin = idx("destination-pin");
  const iDestOffice = idx("destination-office-name");
  const cellText = (row, i) => (i >= 0 ? String(row[i] ?? "").trim() : "");
  if (iArt < 0 && iOrder < 0)
    throw new Error(
      "File needs an 'article-number' or 'customer-bulk-reference' column (India Post booking report export).",
    );
  if (iStat < 0)
    throw new Error(
      "File needs an 'event-description' column (India Post booking report export).",
    );
  const out = [];
  for (let r = 1; r < aoa.length; r++) {
    const row = aoa[r] || [];
    const orderId = iOrder >= 0 ? String(row[iOrder] ?? "").trim() : "";
    const article =
      iArt >= 0 ? String(row[iArt] ?? "").trim().toUpperCase() : "";
    const status = String(row[iStat] ?? "").trim();
    if ((!orderId && !article) || !status) continue;
    out.push({
      orderId,
      article,
      status,
      receiver: iRcv >= 0 ? String(row[iRcv] ?? "").trim() : "",
      bookedAt: iBooked >= 0 ? cellDateMs(row[iBooked]) : 0,
      service: cellText(row, iType),
      office: cellText(row, iOffice),
      at: iAt >= 0 ? cellDateMs(row[iAt]) : 0,
      reason: cellText(row, iReason),
      destPin: cellText(row, iDestPin),
      destOffice: cellText(row, iDestOffice),
    });
  }
  return out;
}

// Parse a BOOKED India Post bulk file (the one you download after allocating
// barcodes on the portal) into { orderId: trackingId } pairs. Reads the
// ArticleDetails sheet's "BULK REFERENCE" (our Order ID) + "BARCODE NO"
// (the allocated India Post article / tracking number).
export async function parseBookedTrackingFile(file) {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheetName =
    wb.SheetNames.find((n) => n.toLowerCase() === "articledetails") ||
    wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  if (!ws) throw new Error("No ArticleDetails sheet in the file.");
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
  const header = (aoa[0] || []).map((h) => String(h).trim());
  const idx = (...names) =>
    header.findIndex((h) =>
      names.some((n) => h.toLowerCase() === String(n).toLowerCase()),
    );
  const iRef = idx("BULK REFERENCE", "Order ID");
  const iBar = idx("BARCODE NO", "Barcode No", "Article Number");
  if (iRef < 0 || iBar < 0)
    throw new Error(
      "Sheet needs 'BULK REFERENCE' (order id) and 'BARCODE NO' (tracking) columns.",
    );
  const map = {};
  for (let r = 1; r < aoa.length; r++) {
    const row = aoa[r] || [];
    const oid = String(row[iRef] ?? "").trim();
    const tracking = String(row[iBar] ?? "")
      .trim()
      .toUpperCase();
    // Only real, allocated tracking numbers (e.g. CX…IN) — skip blank barcodes.
    if (oid && /^[A-Z]{2}\d{9}IN$/.test(tracking)) map[oid] = tracking;
  }
  return map;
}

// Parse an India Post "Paid COD Articles" bill export (Articles_Bill_COD…xlsx)
// into { article, codValue, deliveredDate } rows. Reads the "article_number"
// column (these parcels have had their COD collected & remitted → delivered).
export async function parseCodBillFile(file) {
  const XLSX = await import("xlsx");
  const wb = XLSX.read(await file.arrayBuffer(), { type: "array" });
  const sheetName =
    wb.SheetNames.find((n) => /article/i.test(n)) || wb.SheetNames[0];
  const ws = wb.Sheets[sheetName];
  if (!ws) throw new Error("No article sheet in the file.");
  const aoa = XLSX.utils.sheet_to_json(ws, { header: 1, defval: "" });
  const header = (aoa[0] || []).map((h) => String(h).trim().toLowerCase());
  const idx = (...names) =>
    header.findIndex((h) => names.some((n) => h === n));
  const iArt = idx("article_number", "article number", "barcode no", "article");
  const iVal = idx("cod_value", "cod value");
  const iDate = idx("delivered_date", "delivered date");
  const iBill = idx("cod_invoice_number", "cod invoice number");
  const iBillDate = idx("bill_date", "bill date");
  if (iArt < 0)
    throw new Error(
      "File needs an 'article_number' column (India Post COD bill export).",
    );
  const out = [];
  for (let r = 1; r < aoa.length; r++) {
    const row = aoa[r] || [];
    const article = String(row[iArt] ?? "")
      .trim()
      .toUpperCase();
    if (!/^[A-Z]{2}\d{9}IN$/.test(article)) continue;
    out.push({
      article,
      codValue: iVal >= 0 ? Number(row[iVal]) || 0 : 0,
      deliveredDate: iDate >= 0 ? String(row[iDate] ?? "").trim() : "",
      bill: iBill >= 0 ? String(row[iBill] ?? "").trim() : "",
      billDate: iBillDate >= 0 ? String(row[iBillDate] ?? "").trim() : "",
    });
  }
  return out;
}

// Build the same workbook as an in-memory Blob (for API upload to India Post).
export async function buildIpWorkbookBlob(previewRows, sender) {
  const { XLSX, wb } = await buildIpWorkbook(previewRows, sender);
  const out = XLSX.write(wb, { bookType: "xlsx", type: "array" });
  return new Blob([out], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
}
