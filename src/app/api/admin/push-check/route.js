// Alerts admin devices about new orders and team notes even when the console
// is closed. Called every few minutes by .github/workflows/admin-alerts.yml
// with the x-cron-secret header (PUSH_CRON_SECRET).
//
// Sends everything that arrived since the last run. The last-run time lives in
// a "Web Push" row with Device ID "adm__cursor" (Status "cursor", so it is
// never sent to). Open team notes also get a reminder at 10:00, 14:00 and
// 18:00 IST. Add ?dry=1 to see what would be sent without sending or saving.

import { gvizQuery, tableToObjects, ORDERS_SHEET_NAME, notesAllRows } from "@/lib/serverSheets";
import { pushAllRows, pushRowAppend, pushRowUpdate, sendPush, pool, rowActive, checkCronSecret, pushConfigured } from "@/lib/webPushServer";
import { parseSheetTime } from "@/lib/sheetTime";

export const dynamic = "force-dynamic";
export const maxDuration = 26;

const CURSOR_ID = "adm__cursor";
const MAX_LOOKBACK = 6 * 3600 * 1000; // never replay more than 6 hours
const FIRST_LOOKBACK = 10 * 60 * 1000;
const REMIND_HOURS_IST = [10, 14, 18];
const str = (v) => String(v ?? "").trim();
const inr = (v) => `₹${Math.round(Number(String(v ?? "").replace(/[^\d.]/g, "")) || 0).toLocaleString("en-IN")}`;
const istHour = (t) => new Date(t + 330 * 60000).getUTCHours();

// Order IDs are "ORD" + the epoch ms they were placed; else the Timestamp.
const orderTime = (o) => {
  const m = str(o["Order ID"]).match(/^ORD(\d{13})/);
  return m ? Number(m[1]) : parseSheetTime(o["Timestamp"]);
};

function orderMessages(orders) {
  if (orders.length > 3) {
    return [
      {
        title: `${orders.length} new orders`,
        body: orders.slice(-4).reverse().map((o) => `${str(o["Customer Name"]) || "Customer"} · ${inr(o["Total Amount"])}`).join("\n"),
        url: "/manage-orders?view=confirm",
        tag: "mo-new-orders",
      },
    ];
  }
  return orders.map((o) => {
    const oid = str(o["Order ID"]);
    const toConfirm = /unconfirmed|pending\s*payment/i.test(str(o["Order Status"]));
    const cod = /cash|cod/i.test(str(o["Payment Type"]));
    return {
      title: toConfirm ? "New order to confirm" : "New order",
      body: [
        `${str(o["Customer Name"]).replace(/\s*\(unconfirmed\)\s*/i, "") || "Customer"} · ${inr(o["Total Amount"])} ${cod ? "COD" : "Prepaid"}`,
        [str(o["City"]), str(o["State"])].filter(Boolean).join(", "),
        oid,
      ]
        .filter(Boolean)
        .join("\n"),
      url: `/manage-orders?order=${encodeURIComponent(oid)}`,
      tag: `mo-order-${oid}`,
    };
  });
}

async function run(request) {
  if (!checkCronSecret(request)) return Response.json({ ok: false }, { status: 401 });
  const dry = new URL(request.url).searchParams.get("dry") === "1";
  if (!pushConfigured()) return Response.json({ ok: false, error: "VAPID keys missing on the server" }, { status: 500 });

  const rows = await pushAllRows();
  const admins = rows.filter((r) => str(r["Device ID"]).startsWith("adm_") && rowActive(r));
  const cursorRow = rows.find((r) => str(r["Device ID"]) === CURSOR_ID);
  const now = Date.now();
  const last = Date.parse(str(cursorRow?.["Updated At"])) || now - FIRST_LOOKBACK;
  // Dry runs may pass ?since=<ISO> to preview a longer window.
  const sinceQ = dry ? Date.parse(new URL(request.url).searchParams.get("since") || "") : NaN;
  const since = Number.isFinite(sinceQ) ? sinceQ : Math.max(last, now - MAX_LOOKBACK);

  const msgs = [];
  let readOk = true; // a failed sheet read keeps the cursor, so nothing is lost
  if (admins.length || dry) {
    // New orders since the last run.
    try {
      const orders = tableToObjects(await gvizQuery({ sheet: ORDERS_SHEET_NAME }))
        .filter((o) => {
          const t = orderTime(o);
          return str(o["Order ID"]) && t && t > since && t <= now;
        })
        .sort((a, b) => orderTime(a) - orderTime(b));
      msgs.push(...orderMessages(orders));
    } catch {
      readOk = false;
    }

    // Team notes: new open notes, and the open-notes reminder.
    try {
      const notes = (await notesAllRows())
        .map((r) => ({
          title: str(r["Title"]),
          note: str(r["Note"]),
          orderId: str(r["Related Order ID"]),
          status: str(r["Status"]) || "Open",
          at: parseSheetTime(r["Timestamp"]),
        }))
        .filter((n) => (n.title || n.note) && !/done/i.test(n.status));
      const fresh = notes.filter((n) => n.at && n.at > since && n.at <= now);
      if (fresh.length) {
        const n = fresh[0];
        msgs.push({
          title: fresh.length > 1 ? `${fresh.length} new team notes` : "New team note",
          body:
            fresh.length > 1
              ? fresh.slice(0, 4).map((x) => x.title || x.note).join("\n")
              : [n.title, n.note].filter(Boolean).join(" — ").slice(0, 180),
          url: fresh.length === 1 && n.orderId ? `/manage-orders?order=${encodeURIComponent(n.orderId)}` : "/manage-orders?view=notes",
          tag: "mo-notes-new",
        });
      } else if (notes.length && istHour(since) !== istHour(now) && REMIND_HOURS_IST.includes(istHour(now))) {
        msgs.push({
          title: `${notes.length} open note${notes.length > 1 ? "s" : ""} to review`,
          body: notes.slice(-4).reverse().map((x) => `• ${x.title || x.note}`).join("\n"),
          url: "/manage-orders?view=notes",
          tag: "mo-notes-remind",
        });
      }
    } catch {}
  }

  if (dry) {
    return Response.json({ ok: true, dry: true, admins: admins.length, since: new Date(since).toISOString(), messages: msgs });
  }

  const stats = { admins: admins.length, messages: msgs.length, sent: 0, failed: 0, gone: 0 };
  const jobs = admins.flatMap((row) => msgs.map((msg) => ({ row, msg })));
  const goneIds = new Set();
  await pool(jobs, 8, async ({ row, msg }) => {
    const r = await sendPush(row, msg);
    stats[r] += 1;
    if (r === "gone") goneIds.add(str(row["Device ID"]));
  });
  for (const id of goneIds) await pushRowUpdate(id, { Status: "gone", "Updated At": new Date().toISOString() });

  // Move the cursor forward (create it on the first run).
  if (!readOk) return Response.json({ ok: false, error: "orders sheet unreadable", ...stats }, { status: 502 });
  const at = new Date(now).toISOString();
  if (cursorRow) await pushRowUpdate(CURSOR_ID, { "Updated At": at });
  else await pushRowAppend({ "Device ID": CURSOR_ID, Name: "Admin alerts cursor", Status: "cursor", "Created At": at, "Updated At": at });

  return Response.json({ ok: true, since: new Date(since).toISOString(), ...stats });
}

export const GET = run;
export const POST = run;
