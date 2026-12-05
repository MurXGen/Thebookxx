// Manage-orders → Collections → cheques received (COD remittances).
// Admin only (x-admin-code header).
//
// GET                         → every row of the "Cheques" tab
// POST { cheque: {...} }      → add one cheque
//
// Tab "Cheques": Cheque ID | Received On | Amount | Cheque No | Bank | From |
// Note | Added At. "Received On" is stored as YYYY-MM-DD.

import { isValidAdminCode } from "@/lib/adminCode";
import { gvizQuery, tableToObjects, chequeAppend, CHEQUES_SHEET_NAME } from "@/lib/serverSheets";
import { fmtTs } from "@/lib/sheetTime";

export const runtime = "nodejs";

const HEADERS = ["Cheque ID", "Received On", "Amount", "Cheque No", "Bank", "From", "Note", "Added At"];
const deny = () => Response.json({ success: false, error: "unauthorized" }, { status: 401 });
const authed = (req) => isValidAdminCode(req.headers.get("x-admin-code"));

// gviz returns the FIRST tab when the named one is missing.
async function readRows() {
  const table = await gvizQuery({ sheet: CHEQUES_SHEET_NAME, headers: 1 });
  const labels = (table.cols || []).map((c) => String(c?.label || "").trim());
  if (!labels.includes("Cheque ID")) return { missing: true, rows: [] };
  const rows = tableToObjects(table)
    .map((r) => {
      const o = {};
      HEADERS.forEach((h) => {
        o[h] = r[h] == null ? "" : String(r[h]).trim();
      });
      return o;
    })
    .filter((r) => r["Cheque ID"] && Number(String(r["Amount"]).replace(/[^\d.]/g, "")) > 0);
  return { missing: false, rows };
}

export async function GET(request) {
  if (!authed(request)) return deny();
  try {
    const { missing, rows } = await readRows();
    return Response.json(
      { success: true, missing, tab: CHEQUES_SHEET_NAME, headers: HEADERS, rows },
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
  const c = body?.cheque || {};
  const amount = Number(String(c.amount ?? "").replace(/[^\d.]/g, ""));
  const date = String(c.date || "").trim();
  if (!(amount > 0)) return Response.json({ success: false, error: "Enter the amount" }, { status: 400 });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return Response.json({ success: false, error: "Pick the date" }, { status: 400 });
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
      error: `Add a tab named "${CHEQUES_SHEET_NAME}" to the orders sheet first`,
    });
  }
  const no = String(c.number || "").trim().slice(0, 40);
  if (no && existing.rows.some((r) => r["Cheque No"] === no)) {
    return Response.json({ success: false, error: `Cheque ${no} is already saved` });
  }
  const row = {
    "Cheque ID": `CHQ${Date.now()}`,
    // Leading apostrophe keeps it as text, so the sheet can't flip day / month.
    "Received On": `'${date}`,
    Amount: String(Math.round(amount * 100) / 100),
    "Cheque No": no,
    Bank: String(c.bank || "").trim().slice(0, 80),
    From: String(c.from || "India Post").trim().slice(0, 80),
    Note: String(c.note || "").trim().slice(0, 300),
    "Added At": fmtTs(new Date()),
  };
  const res = await chequeAppend(row);
  if (!res?.success) return Response.json({ success: false, error: res?.error || "Couldn't save" });
  return Response.json({ success: true, cheque: { ...row, "Received On": date } });
}
