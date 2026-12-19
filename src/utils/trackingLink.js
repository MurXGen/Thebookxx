// One place for the parcel-tracking link. India Post has no deep link to a
// single consignment, and its tracking box is on the home page — so every
// Track button copies the ID and opens indiapost.gov.in for the customer to
// paste it in.

export const INDIA_POST_HOME = "https://www.indiapost.gov.in/";

export function cleanTrackingId(id) {
  return String(id || "").trim().replace(/\s+/g, "").toUpperCase();
}

export function isPostTrackingId(id) {
  return /^[A-Z]{2}\d{9}[A-Z]{2}$/.test(cleanTrackingId(id));
}

// eslint-disable-next-line no-unused-vars
export function trackingUrl(id) {
  return INDIA_POST_HOME;
}
