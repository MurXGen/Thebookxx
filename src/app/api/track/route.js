// Public order tracking for tracking.thebookx.in.
//
// GET /api/track?id=<Order ID> → a trimmed view of the order (first name,
// city, books, amounts, status) plus a simulated Mumbai → customer journey.
// No phone, email or street address is returned: an Order ID alone must not
// reveal personal details.

import { gvizQuery, tableToObjects, findColumn } from "@/lib/serverSheets";
import { rateLimit, clientIp, tooMany } from "@/lib/rateLimit";
import { ORIGIN, buildRealRoute, buildRoute, curve, findHub, stateFallback } from "@/lib/trackRoute";
import { orderBill, billLines } from "@/lib/orderBill";
import { readPlaceParams } from "@/lib/parcelPlace";
import { orderEtaWindow, isLateBy, lateWindow, addrFromOrder, placedFromOrderId, parseDeliveryDate, thunderBy, paceDays } from "@/lib/deliveryEta";
import { holdNoteOf } from "@/lib/holdReasons";

const geoCache = new Map(); // "pin|city|state" -> {lat,lng} | null
const CONTACT = process.env.NOMINATIM_CONTACT || "orders@thebookx.in";

async function geocode(q) {
  try {
    const res = await fetch(
      "https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&countrycodes=in&q=" + encodeURIComponent(q),
      { headers: { "User-Agent": `TheBookX/1.0 (${CONTACT})`, "Accept-Language": "en" }, cache: "no-store" },
    );
    if (!res.ok) return null;
    const a = await res.json();
    return a?.[0] ? { lat: parseFloat(a[0].lat), lng: parseFloat(a[0].lon) } : null;
  } catch {
    return null;
  }
}

const tidy = (s) =>
  String(s || "")
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());

async function destinationOf(o) {
  const city = tidy(o["City"]);
  const state = tidy(o["State"]);
  const pin = String(o["Pincode"] || "").replace(/\D/g, "").slice(0, 6);
  const name = city || state || "Your city";
  const hub = findHub(city);
  if (hub) return { name, state: state || hub.state, lat: hub.lat, lng: hub.lng };
  const key = `${pin}|${city}|${state}`.toLowerCase();
  let pt = geoCache.get(key);
  if (pt === undefined) {
    pt = (pin && (await geocode(`${pin}, India`))) || (city && (await geocode(`${city}, ${state}, India`))) || null;
    geoCache.set(key, pt);
    if (geoCache.size > 3000) geoCache.delete(geoCache.keys().next().value);
  }
  if (pt) return { name, state, ...pt };
  const fb = stateFallback(state);
  if (fb) return { name, state, lat: fb.lat, lng: fb.lng };
  return { name, state, lat: ORIGIN.lat - 0.5, lng: ORIGIN.lng + 0.5 };
}

function parseSheetDate(v) {
  if (!v) return null;
  const s = String(v);
  // Sheet times are India wall-clock; the server runs in UTC, so build the
  // instant explicitly (otherwise dates near midnight shift by a day).
  const ist = (y, mo, d, h = 0, mi = 0) => new Date(Date.UTC(y, mo, d, h, mi) - 330 * 60000);
  const m = s.match(/Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+),(\d+))?/);
  if (m) return ist(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0));
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (dmy) return ist(+dmy[3], +dmy[2] - 1, +dmy[1], +(dmy[4] || 0), +(dmy[5] || 0));
  const d = new Date(s);
  return isNaN(d) ? null : d;
}

function parseBooks(str) {
  return String(str || "")
    .split("\n")
    .map((line) => {
      const m = line.match(/\d+\.\s([^|]+)\s*\|\s*Qty:\s*(\d+)(?:\s*\|\s*₹(\d+)\s*each\s*\|\s*Total:\s*₹(\d+))?/);
      if (m) return { name: m[1].trim(), qty: +m[2] || 1, total: +(m[4] || 0) };
      const n = line.match(/\d+\.\s([^|]+)/);
      return n ? { name: n[1].trim(), qty: 1, total: 0 } : null;
    })
    .filter(Boolean);
}

const num = (v) => {
  const n = parseFloat(String(v ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

// stage: placed | packed | booked | transit | out | delivered | hold | cancelled
function stageOf(st) {
  const s = String(st || "").toLowerCase();
  if (/delivered|money received/.test(s)) return "delivered";
  if (/out for delivery/.test(s)) return "out";
  if (/in\s*transit/.test(s)) return "transit";
  if (/return|cancel|refund/.test(s)) return "cancelled";
  if (/hold/.test(s)) return "hold";
  if (/shipped/.test(s)) return "booked";
  if (/processing|confirmed|packed/.test(s)) return "packed";
  return "placed";
}

// A closed order: what the customer should see instead of the delivery route.
// returned = back with us; returning = cancelled after a parcel was made;
// cancelled = never posted; refunding / refunded = the money side.
function closedOf(o, status) {
  const refundAmount = Math.round(num(o["Refund Amount"]));
  const started = parseSheetDate(o["Refund Started At"]);
  const kind = /refund/i.test(status)
    ? /done|complete|refunded/i.test(status) ? "refunded" : "refunding"
    : /return/i.test(status) ? "returned"
    : String(o["Shipping ID"] || "").trim() ? "returning" : "cancelled";
  return {
    kind,
    refundAmount,
    refundAt: started ? started.getTime() : null,
    advance: /^\s*yes/i.test(String(o["Advance Paid"] || "")) ? Math.round(num(o["Advance Amount"])) : 0,
  };
}

export async function GET(request) {
  const rl = rateLimit(`track:${clientIp(request)}`, { limit: 30, windowMs: 60000 });
  if (!rl.allowed) return tooMany(rl.retryAfter);

  const { searchParams } = new URL(request.url);
  const id = String(searchParams.get("id") || searchParams.get("orderId") || "")
    .trim()
    .replace(/^#/, "");
  if (!/^[A-Za-z0-9_-]{3,40}$/.test(id)) return Response.json({ found: false, error: "Enter a valid order ID" }, { status: 400 });

  try {
    const meta = await gvizQuery({ tq: "select * limit 0" });
    const idCol = findColumn(meta, "Order ID");
    const table = await gvizQuery({ tq: idCol ? `select * where ${idCol.id} = '${id}'` : "select *" });
    const rows = tableToObjects(table).filter((o) => String(o["Order ID"] ?? "").trim().toLowerCase() === id.toLowerCase());
    const o = rows[rows.length - 1];
    if (!o) return Response.json({ found: false });

    const status = String(o["Order Status"] || "");
    if (/unconfirmed/i.test(status)) return Response.json({ found: false });
    let stage = stageOf(status);
    // The place India Post last scanned the parcel, when the link carries it
    // (?at=&ll=&ev=&t=, sent from Manage Orders → Parcel updates). It replaces
    // the simulated hubs. Once the order is delivered or closed it's old news.
    const told = ["delivered", "cancelled"].includes(stage) ? null : readPlaceParams((k) => searchParams.get(k));
    const real = told && told.lat != null && told.kind !== "delivered" ? told : null;
    // A scan proves it left us, even if the sheet hasn't been updated yet.
    if (real && ["placed", "packed", "booked"].includes(stage) && real.kind !== "hold") stage = real.kind === "out" ? "out" : "transit";
    const express = /^e/i.test(String(o["Shipping ID"] || "").trim()) || /faster|express/i.test(o["Delivery Type"] || "");
    // No sheet timestamp → the checkout time inside the Order ID.
    const idMs = placedFromOrderId(o["Order ID"]);
    const placed = parseSheetDate(o["Timestamp (D)"] || o["Timestamp"] || o["Timestamp(D)"]) || (idMs ? new Date(idMs) : null);

    const dest = await destinationOf(o);
    const [placeName, ...placeRest] = real ? real.at.split(",") : [];
    const { stops, totalKm } = real
      ? buildRealRoute(dest, { name: placeName.trim(), state: placeRest.join(",").trim(), lat: real.lat, lng: real.lng })
      : buildRoute(dest);
    const realStop = real ? stops.find((s) => s.real) : null;
    // Delivery window: the exact rule the customer's order page uses, so the
    // end date ("Reaches you … – Thu 3 Dec") is the same on both.
    // A date set in Manage Orders replaces the estimate.
    const placedMs = placed ? placed.getTime() : 0;
    const setDate = parseDeliveryDate(o);
    const win = orderEtaWindow({ placedMs: placedMs, addr: addrFromOrder(o), express, setMs: setDate.ms, thunder: /thunder/i.test(o["Delivery Type"] || ""), thunderMs: thunderBy(o, placedMs) });
    // New orders move along their own window; older ones keep the old pace.
    const cv = curve(express, paceDays(placedMs, win));
    const days = placed ? (Date.now() - placed.getTime()) / 86400000 : 0;
    const progress =
      real ? realStop?.t || 0 : stage === "delivered" ? 1 : stage === "out" ? 0.985 : stage === "transit" ? cv.at(days) : 0;
    const start = placed ? placed.getTime() : Date.now();
    const nowMs = Date.now();
    const DAY = 86400000;
    const HR = 3600000;
    const late = isLateBy(win.by, nowMs);
    const shown = late ? lateWindow(nowMs) : win; // late: 1–2 days from today
    const etaMs = shown.by;
    const eta = etaMs;
    // Stops already passed get their (past) time from the speed curve; the
    // rest are spread evenly from now to the window's end date, the last stop
    // landing exactly on it.
    const reachedOf = (s, i) =>
      real ? i === 0 || !!s.real : stage === "delivered" || (i === 0 ? ["transit", "out"].includes(stage) : progress >= s.t);
    // City-level points (rounded) for the approximate route map.
    const pt = (s) => ({ lat: Math.round(s.lat * 100) / 100, lng: Math.round(s.lng * 100) / 100 });
    let prevAt = start;
    const route = stops.map((s, i) => {
      const reached = reachedOf(s, i);
      if (!reached) return { name: s.name, state: s.state, km: s.km, t: s.t, reached, at: null, expect: null, kind: s.kind || "hub", real: !!s.real, ...pt(s) };
      let when =
        i === 0
          ? start + 18 * HR
          : s.kind === "dest"
            ? prevAt + DAY
            : Number.isFinite(cv.daysFor(s.t))
              ? start + cv.daysFor(s.t) * DAY
              : prevAt + 6 * HR;
      // We don't know when it was handed over, so no date for that stop.
      if (s.kind === "dest" && !real) return { name: s.name, state: s.state, km: s.km, t: s.t, reached, at: null, expect: null, kind: s.kind, real: false, ...pt(s) };
      if (when < prevAt) when = prevAt + HR;
      if (s.real && real.when) when = real.when;
      else if (real?.when) when = Math.min(when, real.when - HR);
      when = Math.min(when, nowMs);
      prevAt = when;
      return { name: s.name, state: s.state, km: s.km, t: s.t, reached, at: when, expect: null, kind: s.kind || "hub", real: !!s.real, ...pt(s) };
    });
    const pending = route.filter((r) => !r.reached);
    if (pending.length && etaMs) {
      let base = Math.max(nowMs, prevAt);
      if (!route[0].reached) {
        // Leaves Mumbai ~18h after the order (or soon, if that's past).
        route[0].expect = Math.min(Math.max(start + 18 * HR, base + 2 * HR), etaMs - DAY / 2);
        base = route[0].expect;
      }
      const rest = pending.filter((r) => r !== route[0]);
      rest.forEach((r, k) => {
        r.expect = r.kind === "dest" ? (stage === "out" ? null : etaMs) : base + ((etaMs - base) * (k + 1)) / rest.length;
      });
    }
    // Dates for the 5 steps (simulated from the order time, never in the future).
    const now = Date.now();
    const H = 3600000;
    const order5 = ["placed", "packed", "transit", "out", "delivered"];
    const idx = { placed: 0, packed: 1, booked: 1, transit: 2, out: 3, delivered: 4, hold: 2, cancelled: 0 }[stage] ?? 0;
    const stepAt = [
      placed ? start : null,
      placed ? start + 5 * H : null,
      placed ? start + 18 * H : null,
      null, // the sheet doesn't record these two days
      null,
    ];
    const steps = order5.map((k, i) => ({
      k,
      done: i <= idx && (i < idx || stage === "delivered" || i === 0),
      at: i <= idx && stepAt[i] && stepAt[i] <= now ? stepAt[i] : null,
    }));
    // Green fill ends at the last city actually reached.
    const achieved = stage === "delivered" ? 1 : Math.max(0, ...route.filter((s) => s.reached).map((s) => s.t));

    const books = parseBooks(o["Books List"]);
    const bill = orderBill(o, books);
    const { isCOD } = bill;
    const total = num(o["Total Amount"]);

    return Response.json(
      {
        found: true,
        order: {
          id: String(o["Order ID"]),
          firstName: String(o["Customer Name"] || "").replace(/\(unconfirmed\)/i, "").trim().split(/\s+/)[0] || "",
          city: dest.name,
          state: dest.state,
          pincode: String(o["Pincode"] || "").replace(/\D/g, "").slice(0, 6),
          status,
          stage,
          express,
          placedAt: placed ? placed.getTime() : null,
          eta,
          etaFrom: shown.from,
          // "range" → "Reaches you A – B"; "by" → "Reaches you by B" (window
          // started); "late" → past the end date, now 1–2 days from today. Same as the order page.
          etaPhase: !eta ? null : late ? "late" : nowMs >= win.from ? "by" : "range",
          etaPassed: late,
          // The shop moved the date: say so, with its note.
          etaUpdated: !!setDate.ms && !late,
          etaNote: setDate.note,
          holdNote: stage === "hold" && /post/i.test(status) ? holdNoteOf(o) : "",
          books,
          subtotal: bill.sub,
          // Every other line of the bill, as on the order page.
          lines: billLines(bill).filter((l) => !["mrp", "mrpoff", "sub"].includes(l.k)),
          total,
          payment: isCOD ? "COD" : "Prepaid",
          codDue: stage === "delivered" || stage === "cancelled" ? 0 : bill.payAtDoor,
          shippingId: String(o["Shipping ID"] || "").trim(),
          closed: stage === "cancelled" ? closedOf(o, status) : null,
        },
        route,
        steps,
        achieved,
        progress,
        totalKm,
        // Where India Post last scanned it (null = the simulated journey).
        real: real ? { place: real.at, kind: real.kind, at: real.when, lat: real.lat, lng: real.lng } : null,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ found: false, error: "Couldn't load the order. Try again." }, { status: 502 });
  }
}
