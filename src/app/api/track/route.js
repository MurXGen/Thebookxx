// Public order tracking for tracking.thebookx.in.
//
// GET /api/track?id=<Order ID> → a trimmed view of the order (first name,
// city, books, amounts, status) plus a simulated Mumbai → customer journey.
// No phone, email or street address is returned: an Order ID alone must not
// reveal personal details.

import { gvizQuery, tableToObjects, findColumn } from "@/lib/serverSheets";
import { rateLimit, clientIp, tooMany } from "@/lib/rateLimit";
import { ORIGIN, buildRoute, curve, findHub, stateFallback } from "@/lib/trackRoute";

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
  const m = s.match(/Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+),(\d+))?/);
  if (m) return new Date(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), 0);
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (dmy) return new Date(+dmy[3], +dmy[2] - 1, +dmy[1], +(dmy[4] || 0), +(dmy[5] || 0));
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
    const stage = stageOf(status);
    const express = /^e/i.test(String(o["Shipping ID"] || "").trim()) || /faster|express/i.test(o["Delivery Type"] || "");
    // Order IDs are "ORD" + the checkout time in ms: a reliable fallback when
    // the sheet's timestamp cell is empty or unreadable.
    const idMs = Number((String(o["Order ID"]).match(/(\d{13})/) || [])[1]);
    const placed =
      parseSheetDate(o["Timestamp (D)"] || o["Timestamp"] || o["Timestamp(D)"]) ||
      (idMs > 1.6e12 && idMs < Date.now() + 864e5 ? new Date(idMs) : null);

    const dest = await destinationOf(o);
    const { stops, totalKm } = buildRoute(dest);
    const cv = curve(express);
    const days = placed ? (Date.now() - placed.getTime()) / 86400000 : 0;
    const progress =
      stage === "delivered" ? 1 : stage === "out" ? 0.985 : stage === "transit" ? cv.at(days) : 0;
    const start = placed ? placed.getTime() : Date.now();
    const nowMs = Date.now();
    const etaMs = placed ? start + (express ? 4 : 8) * 86400000 : null;
    let prevAt = start;
    const route = stops.map((s, i) => {
      const reached = stage === "delivered" || (i === 0 ? ["transit", "out"].includes(stage) : progress >= s.t);
      // When the parcel is (or will be) at this stop: origin leaves ~18h after
      // the order, hubs follow the speed curve, the last stop is the ETA.
      let when = i === 0 ? start + 18 * 3600000 : Number.isFinite(cv.daysFor(s.t)) ? start + cv.daysFor(s.t) * 86400000 : null;
      if (s.kind === "dest") when = reached ? Math.min(nowMs, prevAt + 86400000) : etaMs;
      if (when && when < prevAt) when = prevAt + 3600000;
      if (when) prevAt = when;
      const at = reached && when && when <= nowMs ? when : null;
      const expect = !reached && when && when > nowMs ? when : null;
      return { name: s.name, state: s.state, km: s.km, t: s.t, reached, at, expect, kind: s.kind || "hub" };
    });
    const eta = placed ? start + (express ? 4 : 8) * 86400000 : null;
    // Dates for the 5 steps (simulated from the order time, never in the future).
    const now = Date.now();
    const H = 3600000;
    const firstHub = route.find((s, i) => i > 0 && s.at);
    const lastAt = [...route].reverse().find((s) => s.at)?.at || null;
    const order5 = ["placed", "packed", "transit", "out", "delivered"];
    const idx = { placed: 0, packed: 1, booked: 1, transit: 2, out: 3, delivered: 4, hold: 2, cancelled: 0 }[stage] ?? 0;
    const stepAt = [
      placed ? start : null,
      placed ? start + 5 * H : null,
      placed ? start + 18 * H : null,
      stage === "out" || stage === "delivered" ? lastAt || (firstHub ? firstHub.at : null) : null,
      stage === "delivered" ? lastAt : null,
    ];
    const steps = order5.map((k, i) => ({
      k,
      done: i <= idx && (i < idx || stage === "delivered" || i === 0),
      at: i <= idx && stepAt[i] && stepAt[i] <= now ? stepAt[i] : null,
    }));
    // Green fill ends at the last city actually reached.
    const achieved = stage === "delivered" ? 1 : Math.max(0, ...route.filter((s) => s.reached).map((s) => s.t));

    const isCOD = /cash|cod/i.test(o["Payment Type"] || "");
    const total = num(o["Total Amount"]);
    const cod = isCOD ? num(o["COD Collectible"]) || Math.max(0, total - (/^\s*yes/i.test(String(o["Advance Paid"] || "")) ? num(o["Advance Amount"]) : 0)) : 0;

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
          etaPassed: !!eta && eta < Date.now(),
          books: parseBooks(o["Books List"]),
          subtotal: num(o["Subtotal"]),
          delivery: num(o["Delivery Charge"]),
          total,
          payment: isCOD ? "COD" : "Prepaid",
          codDue: Math.round(cod),
          shippingId: String(o["Shipping ID"] || "").trim(),
        },
        route,
        steps,
        achieved,
        progress,
        totalKm,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ found: false, error: "Couldn't load the order. Try again." }, { status: 502 });
  }
}
