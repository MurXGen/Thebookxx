// Manage-orders → Home: store visitors by the hour they first landed, split
// into converted (placed an order) and not. One "Timers" row per device:
// "Started At" is the landing time, "Converted" = Yes once they order.
// Also carts by the hour they were started ("Abandoned Cart" tab, "First
// Added"), split into converted vs still sitting in the bag.
// GET ?days=1|7|14|30 (IST days, today included). Admin only (admin sign-in cookie).
// Read-only.

import { isAdmin } from "@/lib/adminAuth";
import { gvizQuery, tableToObjects, TIMERS_SHEET_NAME, ABANDONED_CART_SHEET_NAME } from "@/lib/serverSheets";
import { withMissedOrders } from "@/lib/cartMatch";
import { parseSheetTime } from "@/lib/sheetTime";

export const dynamic = "force-dynamic";

const IST = 330 * 60000;

export async function GET(request) {
  if (!isAdmin(request))
    return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const days = Math.min(30, Math.max(1, parseInt(new URL(request.url).searchParams.get("days") || "1", 10) || 1));

  const read = (sheet) => gvizQuery({ sheet }).then(tableToObjects).catch(() => null);
  const [rows, cartRows] = await Promise.all([
    read(TIMERS_SHEET_NAME),
    read(ABANDONED_CART_SHEET_NAME).then((c) => c && withMissedOrders(c)),
  ]);
  if (!rows) return Response.json({ ok: false, error: "Timers tab unreadable" }, { status: 502 });

  // Start of today in IST, then back (days − 1) days.
  const now = Date.now();
  const istMidnight = Math.floor((now + IST) / 86400000) * 86400000 - IST;
  const from = istMidnight - (days - 1) * 86400000;

  // Devices whose cart became an order, for visits the browser never marked.
  const orderedDevices = new Set(
    (cartRows || [])
      .filter((c) => /convert/i.test(String(c["Status"] ?? "")))
      .map((c) => String(c["Device ID"] ?? "").trim())
      .filter(Boolean),
  );

  const hours = Array.from({ length: 24 }, () => ({ visits: 0, converted: 0 }));
  // Today only: yesterday by hour as well, for the start of the rolling chart.
  // Kept apart so it never counts towards today's totals.
  const prevFrom = days === 1 ? from - 86400000 : from;
  const prev = days === 1 ? Array.from({ length: 24 }, () => ({ visits: 0, converted: 0 })) : null;
  let visits = 0;
  let converted = 0;
  rows.forEach((r) => {
    const device = String(r["Device ID"] ?? "").trim();
    if (!device) return;
    const t = parseSheetTime(r["Started At"]);
    if (!t || t < prevFrom || t > now) return;
    const h = new Date(t + IST).getUTCHours();
    const conv = /^\s*yes/i.test(String(r["Converted"] ?? "")) || !!String(r["Order ID"] ?? "").trim() || orderedDevices.has(device);
    if (t < from) {
      prev[h].visits += 1;
      if (conv) prev[h].converted += 1;
      return;
    }
    hours[h].visits += 1;
    visits += 1;
    if (conv) {
      hours[h].converted += 1;
      converted += 1;
    }
  });

  // Carts: one row per shopper; "First Added" = when the bag was started.
  let carts = null;
  if (cartRows) {
    const num = (v) => parseFloat(String(v ?? "").replace(/[^\d.]/g, "")) || 0;
    const only10 = (v) => String(v ?? "").replace(/\D/g, "").slice(-10);
    carts = { total: 0, converted: 0, openValue: 0, hours: Array.from({ length: 24 }, () => ({ carts: 0, converted: 0 })), list: [] };
    if (days === 1) carts.prev = Array.from({ length: 24 }, () => ({ carts: 0, converted: 0 }));
    cartRows.forEach((r) => {
      if (!String(r["Cart Key"] ?? "").trim()) return;
      const t = parseSheetTime(r["First Added"]);
      if (!t || t < prevFrom || t > now) return;
      const conv = /convert/i.test(String(r["Status"] ?? "")) || !!String(r["Order ID"] ?? "").trim();
      if (!conv && num(r["Item Count"]) <= 0) return; // emptied bag
      const h = new Date(t + IST).getUTCHours();
      if (t < from) {
        carts.prev[h].carts += 1;
        if (conv) carts.prev[h].converted += 1;
        return;
      }
      carts.hours[h].carts += 1;
      carts.total += 1;
      if (conv) {
        carts.hours[h].converted += 1;
        carts.converted += 1;
      } else carts.openValue += num(r["Cart Value"]);
      // Per-cart detail for the tapped hour bar.
      const phone = only10(r["Phone"]);
      carts.list.push({
        h,
        at: t,
        name: String(r["Name"] ?? "").trim(),
        phone: phone.length === 10 ? phone : "",
        device: String(r["Device ID"] ?? "").trim().slice(-4),
        books: String(r["Books"] ?? "").trim(),
        items: num(r["Item Count"]),
        value: Math.round(num(r["Cart Value"])),
        offers: String(r["Offer Claimed"] ?? "").trim(),
        ordered: conv,
        orderId: String(r["Order ID"] ?? "").trim(),
        source: String(r["Source"] ?? "").trim(),
      });
    });
    carts.list.sort((a, b) => b.at - a.at);
    carts.openValue = Math.round(carts.openValue);
  }

  return Response.json(
    { ok: true, days, visits, converted, hours, prev, carts },
    { headers: { "Cache-Control": "no-store" } },
  );
}
