// THE delivery days, by place. Every page, message and email reads them from
// here, so change them only in this file. Days count from the order; an order
// after 12 noon, on a Saturday, a Sunday or a holiday counts from the next day
// (see getDeliveryEta). The pincode decides, or the state/city text without one.
//
//   Place                                           Faster   Standard
//   Maharashtra                                     1–3      1–5
//   Gujarat, Goa, Delhi, Hyderabad, Bengaluru       1–6      4–9
//   Everywhere else                                 3–9      4–12
//   (Thunder pincodes: 24–48 hours, see thunderWindow)

// Faster must always end sooner than Standard in the same region.
export const LOCAL_WINDOWS = { faster: [1, 3], standard: [1, 5] };
export const FAST_WINDOWS = { faster: [1, 6], standard: [4, 9] };
export const SLOW_WINDOWS = { faster: [3, 9], standard: [4, 12] };

const STATE_RE = /gujarat|maharashtra|\bgoa\b|delhi/i;
const CITY_RE = /hyderabad|secunderabad|bengaluru|bangalore|delhi/i;
// 36–39 Gujarat · 40–44 Maharashtra (403 = Goa) · 110 Delhi ·
// 500 Hyderabad · 560 Bengaluru
const PIN_RE = /^(3[6-9]|4[0-4]|110|500|560)\d+$/;

export function isFastRegion({ state, city, district, pincode } = {}) {
  if (STATE_RE.test(String(state || ""))) return true;
  if (CITY_RE.test(`${city || ""} ${district || ""}`)) return true;
  const pin = String(pincode || "").replace(/\D/g, "");
  if (pin.length === 6 && PIN_RE.test(pin)) return true;
  return false;
}

// Maharashtra pincodes: 40–44, except 403 (Goa).
const isLocalPin = (pin) => /^4[0-4]\d{4}$/.test(pin) && !pin.startsWith("403");

export function deliveryWindows(addr = {}) {
  const { state, city, district, pincode } = addr || {};
  const pin = String(pincode || "").replace(/\D/g, "");
  // No address yet → the site-wide promise.
  if (pin.length !== 6 && !state && !city && !district) return FAST_WINDOWS;
  if (isLocalPin(pin) || (pin.length !== 6 && /maharashtra/i.test(String(state || "")))) return LOCAL_WINDOWS;
  return isFastRegion(addr) ? FAST_WINDOWS : SLOW_WINDOWS;
}

// Orders placed before this keep the window they were given back then.
const NEW_WINDOWS_FROM = Date.UTC(2026, 11, 27, 18, 30); // 28 Dec 2026, India
const isOldOrder = (placedMs) => placedMs > 0 && placedMs < NEW_WINDOWS_FROM;

// Orders placed from 30 Dec 2026 (India): Thunder counts in hours, and the parcel
// on the tracking map keeps pace with the order's own dates.
const PACED_FROM = Date.UTC(2026, 11, 29, 18, 30);
const isPaced = (placedMs) => placedMs >= PACED_FROM;

// Thunder: 24 to 48 hours from the order, and never later than the evening of
// the day checkout promised (promisedMs).
export function thunderWindow(placedMs, promisedMs = 0) {
  const end = placedMs + 2 * 86400000;
  return { from: placedMs + 86400000, by: promisedMs ? Math.min(end, promisedMs + 8 * 3600000) : end };
}

// The windows that apply to an order placed at placedMs.
export function orderWindows(addr, placedMs = 0) {
  if (!isOldOrder(placedMs)) return deliveryWindows(addr);
  return isFastRegion(addr) ? { faster: [1, 6], standard: [5, 9] } : SLOW_WINDOWS;
}

export const windowText = ([a, b]) => `${a}–${b} days`;

// The same days in words, for policy pages, FAQs and messages.
export const ETA_WORDS = {
  standard: "1–5 days in Maharashtra, 4–9 days in Gujarat, Goa, Delhi, Hyderabad and Bengaluru, and 4–12 days in the rest of India",
  faster: "1–3 days in Maharashtra, 1–6 days in Gujarat, Goa, Delhi, Hyderabad and Bengaluru, and 3–9 days in the rest of India",
  short: "Maharashtra 1–5 days, Gujarat, Goa, Delhi, Hyderabad and Bengaluru 4–9 days, rest of India 4–12 days. With Faster delivery: 1–3, 1–6 and 3–9 days",
};

// Read the order's address fields (sheet row) into the shape above.
export function addrFromOrder(order = {}) {
  const addr = String(order["Address"] || order["Full Address"] || "");
  const pinMatch = addr.match(/\b\d{6}\b/);
  return {
    state: order["State"] || addr,
    city: order["City"] || addr,
    district: order["District"] || "",
    pincode: order["Pincode"] || order["Pin Code"] || (pinMatch ? pinMatch[0] : ""),
  };
}

// The range a shopper is shown for a pincode: [min, max] days.
export function etaRangeFor({ pincode = "", state = "", city = "", faster = false } = {}) {
  const win = deliveryWindows({ pincode, state, city });
  return faster ? win.faster : win.standard;
}

// ── Delivery DATES ("Get it Wed 26 – Mon 1 Dec") ─────────────────────────────
// Shared by the book page, bag and checkout stripes. India time
// (Asia/Kolkata), not the device clock. `range` is calendar days from today.
//  • Mon–Fri before 12:00 → the range as is (e.g. 4–9 days).
//  • After 12:00, any time on Saturday, on Sunday or a holiday → one day more
//    (e.g. 5–10 days), as Sunday isn't a working day.
//  • A date landing on a Sunday or holiday moves to the next working day.
export const CUTOFF_HOUR = 12;


// Non-working days besides Sundays, as "YYYY-MM-DD" (India dates).
export const HOLIDAYS = new Set([
  // "2026-11-08", // e.g. Diwali
]);

const IST_OFFSET_MIN = 330; // UTC+5:30, no daylight saving
const DAY = 86400000;

// A Date whose UTC fields read as India wall-clock time.
export const toIst = (ms) => new Date(ms + IST_OFFSET_MIN * 60000);
const key = (d) => d.toISOString().slice(0, 10);
const isWorkingDay = (d) => d.getUTCDay() !== 0 && !HOLIDAYS.has(key(d));

// Midnight (India) of the given India-time day.
const startOfDay = (d) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));

const nextWorking = (d) => {
  let x = d;
  while (!isWorkingDay(x)) x = new Date(x.getTime() + DAY);
  return x;
};

// { from, to } — India-time Dates (read with getUTC*); shipsToday (ordered
// now, it leaves today); msToCutoff (time left for the faster window, 0 when
// past it); days [min, max] counted from today.
export function getDeliveryEta({ range = [4, 9], now = Date.now() } = {}) {
  const ist = toIst(now);
  const today = startOfDay(ist);
  const cutoff = today.getTime() + CUTOFF_HOUR * 3600000; // India wall-clock ms
  const beforeCutoff = ist.getTime() < cutoff;
  const working = isWorkingDay(today);
  const saturday = today.getUTCDay() === 6;
  const shipsToday = working && beforeCutoff;
  // The quick window: a working weekday before noon.
  const fastWindow = shipsToday && !saturday;
  const extra = fastWindow ? 0 : 1;
  const days = [range[0] + extra, range[1] + extra];
  return {
    range,
    days,
    shipsToday,
    msToCutoff: shipsToday ? cutoff - ist.getTime() : 0,
    from: nextWorking(new Date(today.getTime() + days[0] * DAY)),
    to: nextWorking(new Date(today.getTime() + days[1] * DAY)),
  };
}

const WD = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MO = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

// "Wed 26 Nov"
export const fmtEtaDate = (d) => `${WD[d.getUTCDay()]} ${d.getUTCDate()} ${MO[d.getUTCMonth()]}`;

// "Wed 26 – Mon 1 Dec" (month shown once when both dates share it)
export function fmtEtaRange(from, to) {
  if (from.getUTCMonth() === to.getUTCMonth()) {
    return `${WD[from.getUTCDay()]} ${from.getUTCDate()} – ${fmtEtaDate(to)}`;
  }
  return `${fmtEtaDate(from)} – ${fmtEtaDate(to)}`;
}

// "2h 14m" / "38m"
export function fmtCountdown(ms) {
  const mins = Math.max(1, Math.ceil(ms / 60000));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `${h}h ${String(m).padStart(2, "0")}m` : `${m}m`;
}

// Calendar days from today (India) to a date — for "in 4–9 days" text.
export function daysFromToday(d, now = Date.now()) {
  return Math.round((d.getTime() - startOfDay(toIst(now)).getTime()) / DAY);
}

// ── A placed order's window ("Reaches you Fri 27 Nov – Thu 3 Dec") ───────────
// One rule for the customer order page AND tracking.thebookx.in, so both show
// the same end date: placed time + the region's min/max days (Faster uses the
// faster window); a date landing on a Sunday (India time) moves to Monday.
// Returns epoch ms (from / by), or nulls when the order time is unknown.
// setMs (a date the shop set for this order, see parseDeliveryDate) replaces
// the estimate: no "from", just "by" that day. Thunder is 24–48 hours from the
// order (see thunderWindow); older ones keep the day saved with them (thunderMs).
export function orderEtaWindow({ placedMs = 0, addr = {}, express = false, setMs = 0, thunder = false, thunderMs = 0 } = {}) {
  const win = orderWindows(addr, placedMs);
  const [min, max] = express ? win.faster : win.standard;
  if (setMs) return { min, max, from: null, by: setMs };
  if (thunder && isPaced(placedMs)) return { min: 1, max: 2, hours: true, ...thunderWindow(placedMs, thunderMs) };
  if (thunderMs) return { min, max, from: null, by: thunderMs };
  if (!placedMs) return { min, max, from: null, by: null };
  if (!isOldOrder(placedMs)) {
    // The dates checkout showed when the order was placed (noon, India).
    const eta = getDeliveryEta({ range: [min, max], now: placedMs });
    const noon = (d) => d.getTime() - IST_OFFSET_MIN * 60000 + DAY / 2;
    return { min, max, from: noon(eta.from), by: noon(eta.to) };
  }
  const at = (n) => {
    let ms = placedMs + n * DAY;
    if (toIst(ms).getUTCDay() === 0) ms += DAY;
    return ms;
  };
  return { min, max, from: at(min), by: at(max) };
}

// How many days a parcel takes on the map (0 = an older order: the usual pace).
export const paceDays = (placedMs, win) => (isPaced(placedMs) && win.by ? Math.max(1, (win.by - placedMs) / DAY) : 0);

// Order IDs are "ORD" + the checkout time in ms: the fallback when the sheet's
// timestamp cell is empty.
export function placedFromOrderId(id) {
  const ms = Number((String(id || "").match(/(\d{13})/) || [])[1]);
  return ms > 1.6e12 && ms < Date.now() + DAY ? ms : 0;
}

// Thunder's promised day, saved in the Delivery Type ("… by Fri 5 Dec"), as
// India-time noon. 0 for any other order.
export function thunderBy(order, placedMs = 0) {
  const type = String(order?.["Delivery Type"] || "");
  const m = /thunder/i.test(type) && type.match(/by\s+\w{3}\s+(\d{1,2})\s+([A-Za-z]{3})/i);
  const mo = m ? MO.findIndex((x) => x.toLowerCase() === m[2].toLowerCase()) : -1;
  if (mo < 0) return 0;
  const from = placedMs || Date.now();
  const y = toIst(from).getUTCFullYear();
  const ms = istNoon(y, mo, +m[1]);
  return ms < from - DAY ? istNoon(y + 1, mo, +m[1]) : ms;
}

// ── A delivery date set by hand (Manage Orders → Delivery date) ─────────────
// Sheet column "Delivery Date", one cell: "30 Dec 2026 | Heavy rain in Assam".
// Blank = use the estimate above. The part after "|" is shown to the customer.
export const DELIVERY_DATE_COL = "Delivery Date";

// India-time noon of a calendar day, so it reads as that day in any timezone
// a customer is likely to be in.
const istNoon = (y, m, d) => {
  const ms = Date.UTC(y, m, d, 12) - IST_OFFSET_MIN * 60000;
  const back = new Date(ms + IST_OFFSET_MIN * 60000);
  return back.getUTCMonth() === m && back.getUTCDate() === d ? ms : 0; // 31 Feb → 0
};

// order row (or the cell's text) → { ms, note }; ms is 0 when nothing is set.
// Also reads a plain date typed straight into the sheet.
export function parseDeliveryDate(orderOrCell) {
  const raw = orderOrCell && typeof orderOrCell === "object" ? orderOrCell[DELIVERY_DATE_COL] : orderOrCell;
  const cell = String(raw ?? "").trim();
  if (!cell) return { ms: 0, note: "" };
  const cut = cell.indexOf("|");
  const date = (cut < 0 ? cell : cell.slice(0, cut)).trim();
  const note = cut < 0 ? "" : cell.slice(cut + 1).trim();
  let ms = 0;
  let m;
  if ((m = date.match(/^Date\((\d+),(\d+),(\d+)/))) ms = istNoon(+m[1], +m[2], +m[3]);
  else if ((m = date.match(/^(\d{1,2})[ -]([A-Za-z]{3})[a-z]*[ -](\d{4})$/))) {
    const mo = MO.findIndex((x) => x.toLowerCase() === m[2].toLowerCase());
    if (mo >= 0) ms = istNoon(+m[3], mo, +m[1]);
  } else if ((m = date.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/))) ms = istNoon(+m[1], +m[2] - 1, +m[3]);
  else if ((m = date.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) ms = istNoon(+m[3], +m[2] - 1, +m[1]);
  return ms ? { ms, note } : { ms: 0, note: "" };
}

// ("2026-12-30", "Heavy rain") → "30 Dec 2026 | Heavy rain". The bar stays even
// without a note, so Sheets keeps the cell as text and never reformats it.
export function deliveryDateCell(ymd, note = "") {
  const m = String(ymd || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m || !istNoon(+m[1], +m[2] - 1, +m[3])) return "";
  const clean = String(note || "").replace(/\s+/g, " ").replace(/\|/g, "/").trim();
  return `${+m[3]} ${MO[+m[2] - 1]} ${m[1]} | ${clean}`.trim();
}

// Epoch ms → "2026-12-30" (India date), for a date input.
export const istYmd = (ms) => key(toIst(ms));

// A sheet order's arrival for messages: { by: "by Fri 8 Jan", days: "4–9 days",
// ms }. The same date as the customer's order page; "" and 0 when the order time
// is unknown or the date has passed.
// The last promised day (India) has gone by and the parcel isn't there yet.
const istDay = (ms) => Math.floor((ms + IST_OFFSET_MIN * 60000) / DAY);
export const isLateBy = (by, now = Date.now()) => !!by && istDay(now) > istDay(by);
// Late orders: 1–2 days counted from today, on every page.
export function lateWindow(now = Date.now()) {
  const today = startOfDay(toIst(now)).getTime();
  const noon = (n) => nextWorking(new Date(today + n * DAY)).getTime() - IST_OFFSET_MIN * 60000 + DAY / 2;
  return { min: 1, max: 2, from: noon(1), by: noon(2), late: true };
}

export function orderArrival(order = {}, { express = false, placedMs = placedFromOrderId(order["Order ID"]) } = {}) {
  const set = parseDeliveryDate(order);
  const thunder = /thunder/i.test(String(order["Delivery Type"] || ""));
  const w = orderEtaWindow({ placedMs, addr: addrFromOrder(order), express, setMs: set.ms, thunder, thunderMs: thunderBy(order, placedMs) });
  if (isLateBy(w.by)) {
    const l = lateWindow();
    return { ms: l.by, by: `by ${fmtEtaDate(toIst(l.by))}`, days: "1–2 days" };
  }
  const ok = !!w.by;
  return { ms: ok ? w.by : 0, by: ok ? `by ${fmtEtaDate(toIst(w.by))}` : "", days: thunder ? "1–2 days" : windowText([w.min, w.max]) };
}
