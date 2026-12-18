// India Post booking-report rows ("exported_data…xlsx") → what happened, where,
// and what to tell the customer. Also the tracking link's place parameters,
// shared by the admin page, tracking.thebookx.in and its share image.

import { ORIGIN, findHub, hubInside, km, stateFallback } from "./trackRoute";

export const TRACK_SITE = "https://tracking.thebookx.in";

const titleCase = (s) =>
  s
    .toLowerCase()
    .replace(/(^|[\s.(-])([a-z])/g, (_, a, b) => a + b.toUpperCase())
    .replace(/\b(Hsr|Btm|Nsg|Imt|Lbs)\b/g, (m) => m.toUpperCase());

// Post office jargon around the place name: "Mail Agent PH Muzaffarpur",
// "Guntur RS TMO", "IDC Kukatpally", "MA JHANSI RSTMO", "Ahmedpur S.O".
const JARGON = [
  /\([^)]*\)/g,
  /\b(mail agen(t|cy)|transs?hipment cent(re|er)|nodal delivery cent(re|er)|national sorting hub|delivery cent(re|er)|sorting( hub)?)\b/gi,
  /\bN\s*T\s*C\b/g,
  /\b(B\.?\s?S|R\.?\s?S)\.?\s+(?=TMO)/gi,
  /\b(RSTMO|TMO|RMS|IDC|NDC|BPC|ICH|NSH|CRC|RTN|PH|MA|DC|PPC|SPCC?)\b/g,
  /\b[SHB]\.?\s?O\.?(?=\s|$)/g,
];
export function cleanOffice(raw) {
  let s = String(raw || "").replace(/\s+/g, " ").trim();
  JARGON.forEach((re) => {
    s = s.replace(re, " ");
  });
  s = s.replace(/\s+/g, " ").replace(/^[\s,.-]+|[\s,-]+$/g, "").trim();
  return s ? titleCase(s) : "";
}
// Sorting hubs name a city; delivery offices (S.O, B.O, H.O, IDC…) name a locality.
export const isSortingOffice = (raw) => /\b(PH|TMO|RSTMO|RMS|RTN|NTC|N T C|NSH|ICH)\b|shipment|sorting|mail agen/i.test(String(raw || ""));

// kind: booked | transit | out | hold | delivered | returned
export function eventKind(event) {
  const e = String(event || "").toLowerCase();
  if (/return/.test(e) || /delivered\s*\(\s*sender\s*\)/.test(e)) return "returned";
  if (/not\s*deliver|undeliver|hold|intimation/.test(e)) return "hold";
  if (/out for delivery/.test(e)) return "out";
  if (/deliver/.test(e)) return "delivered";
  if (/book/.test(e)) return "booked";
  return "transit";
}
// A failed delivery that usually sends the parcel back to us.
export const isComingBack = (kind, reason) =>
  kind === "returned" || (kind === "transit" && /refus|no such person|insufficient|unclaimed|left without|moved|deceased|address/i.test(String(reason || "")));

// The order status that the file's event stands for.
export const excelStatus = (kind, holdStatus) =>
  ({ booked: "In Transit", transit: "In Transit", out: "Out for Delivery", hold: holdStatus, delivered: "Delivered", returned: "Cancelled" })[kind] || "";
export const isClosedStatus = (s) => /cancel|return|refund|money received/i.test(String(s || ""));

// The change to suggest by itself. null = leave it for a person to decide.
export function nextStatus(kind, back, current, holdStatus) {
  const cur = String(current || "").trim();
  if (back || isClosedStatus(cur)) return null;
  const to = excelStatus(kind, holdStatus);
  // The sheet already says it arrived: never pull it back from here.
  if (!to || /^delivered/i.test(cur) || cur.toLowerCase() === to.toLowerCase()) return null;
  return to;
}

/* ── Finding the place ── */
// One India Post export has no scan office, time or reason. Then the only place
// we know is the destination post office, once the parcel has got there.
export const lacksScans = (rows) => rows.length > 0 && rows.every((r) => !r.office && !r.at);
export function fillOffice(row) {
  const kind = eventKind(row.status);
  const there = kind === "out" || kind === "hold" || /at destination/i.test(row.status);
  return { ...row, noScan: true, office: there ? row.destOffice || "" : "" };
}
export const placeUnknown = (row, kind) => !!row.noScan && !row.office && kind !== "booked";

// Straight to a point when the office is in a city we know; otherwise the
// search to run. Returns { name, state, lat, lng } or { name, search: [...] }.
export function knownPlace(row, order) {
  if (!row.office) return { name: ORIGIN.name, state: ORIGIN.state, lat: ORIGIN.lat, lng: ORIGIN.lng };
  const name = cleanOffice(row.office) || row.office;
  const state = String(order?.["State"] || "").trim();
  if (isSortingOffice(row.office)) {
    const hub = hubInside(name);
    if (hub) return { name, state: hub.state, lat: hub.lat, lng: hub.lng };
    return { name, search: [`${name}, India`] };
  }
  const pin = String(row.destPin || order?.["Pincode"] || "").replace(/\D/g, "").slice(0, 6);
  return { name, near: pin ? `${pin}, India` : "", search: [state && `${name}, ${state}, India`, `${name}, India`].filter(Boolean) };
}
// Is this point believable for a parcel going Mumbai → dest?
export function onTheWay(pt, dest) {
  if (!dest) return true;
  const direct = km(ORIGIN, dest);
  return km(ORIGIN, pt) + km(pt, dest) <= direct * 1.45 + 250;
}
export const roughDest = (order) => findHub(order?.["City"]) || stateFallback(order?.["State"]);

// What to say: a parcel sent out of Mumbai has "left", it hasn't "reached".
export const saidKind = (kind, row, place) =>
  kind === "transit" && /dispatch/i.test(row?.status || "") && Number.isFinite(place?.lat) && km(ORIGIN, place) < 25 ? "left" : kind;

// Old and new names of the same city.
const ALIAS = {
  gulbarga: "kalaburagi", bangalore: "bengaluru", mysore: "mysuru", belgaum: "belagavi", hubli: "hubballi", mangalore: "mangaluru",
  bellary: "ballari", shimoga: "shivamogga", allahabad: "prayagraj", trivandrum: "thiruvananthapuram", calicut: "kozhikode",
  cochin: "kochi", baroda: "vadodara", pondicherry: "puducherry", gurgaon: "gurugram", calcutta: "kolkata", madras: "chennai",
};
const oneName = (s) => {
  const t = String(s || "").trim().toLowerCase();
  return ALIAS[t] || t;
};

// Rough share of the trip done (0..1), for the progress bar on the cards.
export function tripShare(said, place, order) {
  if (said === "delivered") return 1;
  if (said === "booked") return 0.03;
  if (said === "left") return 0.12;
  if (said === "out" || said === "hold") return 0.93;
  if (!Number.isFinite(place?.lat)) return 0;
  const same = (a, b) => oneName(a) && oneName(a) === oneName(b);
  if (same(place.name, order["City"])) return 0.88;
  const dest = findHub(order["City"]) || stateFallback(order["State"]);
  const a = km(ORIGIN, place);
  const share = dest ? a / (a + km(place, dest) || 1) : 0.6;
  return Math.max(same(place.state, order["State"]) ? 0.62 : 0.15, Math.min(0.85, share));
}

/* ── Link parameters ── */
const KINDS = ["booked", "left", "transit", "out", "hold", "delivered"];
export function trackingLink(orderId, { kind, place, at }) {
  const q = new URLSearchParams({ id: orderId });
  const label = place ? placeLabel(place) : "";
  if (label) q.set("at", label);
  if (place && Number.isFinite(place.lat)) q.set("ll", `${place.lat.toFixed(3)},${place.lng.toFixed(3)}`);
  if (KINDS.includes(kind)) q.set("ev", kind);
  if (at) q.set("t", String(Math.round(at / 60000)));
  return `${TRACK_SITE}/?${q.toString().replace(/%2C/g, ",")}`;
}
export const placeLabel = (p) =>
  [p?.name, p?.state && p.state.toLowerCase() !== String(p.name || "").toLowerCase() ? p.state : ""].filter(Boolean).join(", ");

// Anyone can edit a link, so every value is checked. get = (key) => string.
export function readPlaceParams(get) {
  const at = String(get("at") || "")
    .replace(/[^\p{L}\p{M}\p{N} ,.'&()-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
  const kind = KINDS.includes(get("ev")) ? get("ev") : "transit";
  const mins = Number(get("t"));
  const ms = mins * 60000;
  const when = Number.isFinite(ms) && ms > Date.UTC(2024, 0, 1) && ms <= Date.now() + 3600000 ? ms : null;
  const m = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(String(get("ll") || ""));
  const lat = m ? Number(m[1]) : NaN;
  const lng = m ? Number(m[2]) : NaN;
  const inIndia = lat > 6 && lat < 37.5 && lng > 68 && lng < 97.6;
  if (!at) return null;
  return { at, kind, when, lat: inIndia ? lat : null, lng: inIndia ? lng : null };
}

/* ── WhatsApp message ── */
export function parcelMessage({ order, row, kind, back, place, link }) {
  const first = String(order["Customer Name"] || "").replace(/\(unconfirmed\)/i, "").trim().split(/\s+/)[0] || "there";
  const where = `*${placeLabel(place)}*`;
  const office = `*${place?.name || "your local"}* post office`;
  const city = String(order["City"] || "").trim();
  const id = order["Order ID"];
  const today = row.at && new Date(row.at).toDateString() === new Date().toDateString();
  const r = String(row.reason || "");
  let body;
  if (back) body = /refus/i.test(r)
      ? `India Post says your TheBookX order ${id} was refused at delivery, so it's on its way back to us. If you'd still like it, reply here and we'll sort it out.`
      : `India Post couldn't deliver your TheBookX order ${id}${r ? ` (${r.toLowerCase()})` : ""}. Please reply with your full address and a landmark, and we'll sort it out.`;
  else if (kind === "delivered") body = `your TheBookX order ${id} has been delivered 🎉 Happy reading!`;
  else if (kind === "out") body = `your TheBookX order ${id} is out for delivery from ${office}${today ? " today" : ""} 🚚 Please keep your phone handy.`;
  else if (kind === "hold")
    body = /door locked/i.test(r)
      ? `the postman came with your TheBookX order ${id}, but the door was locked. It's waiting at ${office}. Reply here if you need help getting it.`
      : /intimation/i.test(r)
        ? `the postman left a delivery notice for your TheBookX order ${id}. It's waiting at ${office}. Reply here if you need help getting it.`
        : `your TheBookX order ${id} is waiting at ${office}. Reply here if you need help getting it.`;
  else if (kind === "booked") body = `your TheBookX order ${id} has been handed to India Post in ${where} 📦`;
  else if (place?.unknown) body = `your TheBookX order ${id} is on its way${city ? ` to ${city}` : ""} 🚚`;
  else if (saidKind(kind, row, place) === "left")
    body = `your TheBookX order ${id} has left ${where} 🚚${city ? ` It's on its way to ${city}.` : ""}`;
  else {
    const sameCity = city && oneName(place?.name).includes(oneName(city));
    body = `your TheBookX order ${id} has reached ${where} 📍${sameCity || !city ? " It will be with you soon." : ` Next stop: ${city}.`}`;
  }
  return `Hi ${first}, ${body}\n\n${back || kind === "delivered" || place?.unknown ? "Order details" : "See it on the map"}: ${link}`;
}
