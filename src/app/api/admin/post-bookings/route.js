// Manage-orders → Post bookings. Admin only (x-admin-code header).
//
// GET                    → every row of the "Post Bookings" tab
// POST { rows: [...] }   → append new rows; tracking IDs already saved are skipped
//
// One row per India Post article. The admin page uploads the India Post
// "exported data" xlsx / CSV (or adds one by hand).

import { isValidAdminCode } from "@/lib/adminCode";
import {
  gvizQuery,
  tableToObjects,
  postBookingAppend,
  POST_BOOKINGS_SHEET_NAME,
} from "@/lib/serverSheets";

export const runtime = "nodejs";
// The page sends ~10 rows per request; each row is one sheet write.
export const maxDuration = 60;

const HEADERS = [
  "Article Number",
  "Booked At",
  "Service",
  "Order ID",
  "Customer",
  "PIN",
  "Post Office",
  "City",
  "State",
  "Weight (g)",
  "Tariff",
  "Base",
  "COD Value",
  "TD/NTD",
  "Source",
  "Added At",
];

const deny = () => Response.json({ success: false, error: "unauthorized" }, { status: 401 });
const authed = (req) => isValidAdminCode(req.headers.get("x-admin-code"));
const ART = /^[A-Z]{2}\d{9}[A-Z]{2}$/;

// gviz falls back to the FIRST tab when the named one doesn't exist, so a
// table without our "Article Number" column means the tab is missing.
async function readRows() {
  const table = await gvizQuery({ sheet: POST_BOOKINGS_SHEET_NAME, headers: 1 });
  const labels = (table.cols || []).map((c) => String(c?.label || "").trim());
  if (!labels.includes("Article Number")) return { missing: true, rows: [] };
  const rows = tableToObjects(table)
    .map((r) => {
      const o = {};
      HEADERS.forEach((h) => {
        o[h] = r[h] == null ? "" : String(r[h]).trim();
      });
      return o;
    })
    .filter((r) => ART.test(r["Article Number"].toUpperCase()));
  return { missing: false, rows };
}

export async function GET(request) {
  if (!authed(request)) return deny();
  try {
    const { missing, rows } = await readRows();
    return Response.json(
      { success: true, missing, tab: POST_BOOKINGS_SHEET_NAME, headers: HEADERS, rows },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json({ success: false, error: "Could not read the sheet", rows: [] });
  }
}

export async function POST(request) {
  if (!authed(request)) return deny();
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ success: false, error: "bad json" }, { status: 400 });
  }
  const incoming = Array.isArray(body?.rows) ? body.rows.slice(0, 500) : [];
  let existing;
  try {
    existing = await readRows();
  } catch {
    return Response.json({ success: false, error: "Could not read the sheet" });
  }
  if (existing.missing) {
    return Response.json({
      success: false,
      missing: true,
      error: `Add a tab named "${POST_BOOKINGS_SHEET_NAME}" to the orders sheet first`,
    });
  }
  const seen = new Set(existing.rows.map((r) => r["Article Number"].toUpperCase()));
  const toAdd = [];
  let skipped = 0;
  for (const r of incoming) {
    const id = String(r?.["Article Number"] || "").trim().toUpperCase();
    if (!ART.test(id) || seen.has(id)) {
      skipped += 1;
      continue;
    }
    seen.add(id);
    const row = {};
    HEADERS.forEach((h) => {
      row[h] = String(r?.[h] ?? "").slice(0, 300);
    });
    row["Article Number"] = id;
    toAdd.push(row);
  }
  // The sheet script takes one write at a time; a few in flight is fine.
  const failed = [];
  for (let i = 0; i < toAdd.length; i += 4) {
    const res = await Promise.all(toAdd.slice(i, i + 4).map((row) => postBookingAppend(row)));
    res.forEach((x, k) => {
      if (!x?.success) failed.push(toAdd[i + k]["Article Number"]);
    });
  }
  return Response.json({
    success: failed.length === 0,
    added: toAdd.length - failed.length,
    addedIds: toAdd.map((r) => r["Article Number"]).filter((id) => !failed.includes(id)),
    skipped,
    failed,
    error: failed.length ? `${failed.length} could not be saved` : "",
  });
}
