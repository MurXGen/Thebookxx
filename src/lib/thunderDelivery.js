// Thunder delivery — India Post's 24 / 48 Speed Post, which only runs on
// selected pincodes. Shown as a third delivery option (after Standard and
// Faster) only when the delivery pincode is on that list.
//
//  • Booked before 12 noon (India time) → "Thunder 1-day delivery", arrives
//    tomorrow. From 12 noon → "Thunder 2-day delivery", arrives the day after.
//  • Price: India Post charged ₹224 for a 2,900 g parcel. Thunder costs
//    Standard + a fee of at least ₹69; heavier parcels pay
//    cart weight × ₹224 / 2,900 g, plus 1%, rounded UP to the next rupee
//    amount ending in 9 (e.g. 1.5 kg → ₹117.0 → ₹119).
//  • Online payment only (pay in full, or ₹99 now + rest at delivery). Full
//    Cash on Delivery ships by Standard.

const IST_OFFSET_MIN = 330; // UTC+5:30
const DAY = 86400000;

export const THUNDER_CUTOFF_HOUR = 12; // 12 noon IST

// Thunder is offered only on India Post's 24-hour Speed Post pincodes
// (lib/thunderPincodes.js, from the "24 NDD PINCODES" sheet).
import { THUNDER_PINCODES_BY_PREFIX } from "./thunderPincodes";

// City label shown next to the option, by pincode prefix.
const THUNDER_CITY_BY_PREFIX = {
  "110": "Delhi",
  "121": "Faridabad",
  "122": "Gurugram",
  "201": "Ghaziabad",
  "226": "Lucknow",
  "380": "Ahmedabad",
  "382": "Ahmedabad",
  "400": "Mumbai",
  "411": "Pune",
  "412": "Pune",
  "500": "Hyderabad",
  "502": "Hyderabad",
  "560": "Bengaluru",
  "600": "Chennai",
  "700": "Kolkata",
};

export const THUNDER_CITIES = [...new Set(Object.values(THUNDER_CITY_BY_PREFIX))];

let pinSet = null;
const thunderPinSet = () => {
  if (!pinSet) {
    pinSet = new Set();
    for (const [pre, rest] of Object.entries(THUNDER_PINCODES_BY_PREFIX)) {
      for (const tail of rest.split(" ")) pinSet.add(pre + tail);
    }
  }
  return pinSet;
};

// Reference parcel: ₹224 for 2,900 g.
export const THUNDER_REF_RUPEES = 224;
export const THUNDER_REF_GRAMS = 2900;
// Minimum Thunder fee, and the extra % added on top of the weight rate.
export const THUNDER_MIN_FEE = 69;
export const THUNDER_EXTRA_PCT = 1;
const FALLBACK_BOOK_GRAMS = 250;

export function thunderCity(pincode) {
  const pin = String(pincode || "").replace(/\D/g, "");
  if (pin.length !== 6) return "";
  if (!thunderPinSet().has(pin)) return "";
  // 2013xx is Noida; the rest of 201xxx is Ghaziabad.
  if (pin.startsWith("2013")) return "Noida";
  return THUNDER_CITY_BY_PREFIX[pin.slice(0, 3)] || "Thunder";
}

export const isThunderPincode = (pincode) => !!thunderCity(pincode);

// Smallest whole rupee amount ≥ n that ends in 9.
export function roundUpTo9(n) {
  const c = Math.ceil(Math.max(0, Number(n) || 0));
  return c + ((9 - (c % 10) + 10) % 10);
}

// Parcel weight (g) of the physical books in a cart.
export function cartWeightGrams(items = []) {
  return (items || []).reduce((g, b) => {
    const q = Number(b?.qty ?? b?.quantity ?? 1) || 1;
    return g + (Number(b?.weight) || FALLBACK_BOOK_GRAMS) * q;
  }, 0);
}

// The Thunder fee on top of Standard delivery.
export function thunderFee(grams) {
  if (!grams) return 0;
  const byWeight = ((grams * THUNDER_REF_RUPEES) / THUNDER_REF_GRAMS) * (1 + THUNDER_EXTRA_PCT / 100);
  return Math.max(THUNDER_MIN_FEE, roundUpTo9(byWeight));
}

// Full Thunder delivery charge (Standard charge + Thunder fee).
export const thunderCharge = (standardCharge, items) =>
  (Number(standardCharge) || 0) + thunderFee(cartWeightGrams(items));

const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MO = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// { days: 1 | 2, date (India-time Date, read with getUTC*), dateText "Tue 25 Nov",
//   name "Thunder 1-day delivery", short "1-day", msToCutoff (0 after 12 noon) }
export function thunderEta(now = Date.now()) {
  const ist = new Date(now + IST_OFFSET_MIN * 60000);
  const today = Date.UTC(ist.getUTCFullYear(), ist.getUTCMonth(), ist.getUTCDate());
  const cutoff = today + THUNDER_CUTOFF_HOUR * 3600000;
  const before = ist.getTime() < cutoff;
  const days = before ? 1 : 2;
  const date = new Date(today + days * DAY);
  return {
    days,
    date,
    dateText: `${WD[date.getUTCDay()]} ${date.getUTCDate()} ${MO[date.getUTCMonth()]}`,
    name: `Thunder ${days}-day delivery`,
    short: `${days}-day`,
    msToCutoff: before ? cutoff - ist.getTime() : 0,
  };
}

// Text saved in the order's "Delivery Type" column. Keeps the word "Faster"
// so manage-orders, shipping and order pages treat it as a priority order.
export const thunderDeliveryType = (eta = thunderEta()) =>
  `Thunder ${eta.short} · Faster Delivery (Speed Post · by ${eta.dateText})`;
