// Manage-orders → Collections → cheques received (COD remittances).
// Admin only (x-admin-code header).
//
// GET                         → every row of the "Cheques" tab
// POST { cheque: {...} }      → add one cheque
//
// Tab "Cheques": Cheque ID | Received On | Amount | Cheque No | Bank | From |
// Note | Added At | Covers From | Covers To. Dates are stored as YYYY-MM-DD.

import { isValidAdminCode } from "@/lib/adminCode";
import { gvizQuery, tableToObjects, chequeAppend, CHEQUES_SHEET_NAME } from "@/lib/serverSheets";
import { fmtTs } from "@/lib/sheetTime";

export const runtime = "nodejs";
export const maxDuration = 60;

// "Covers From" / "Covers To": the order dates this cheque pays for (optional).
const HEADERS = ["Cheque ID", "Received On", "Amount", "Cheque No", "Bank", "From", "Note", "Added At", "Covers From", "Covers To"];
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

// POST { cheque: {...} } or { cheques: [{...}, ...] } (bulk, up to 100).
export async function POST(request) {
  if (!authed(request)) return deny();
  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ success: false, error: "bad json" }, { status: 400 });
  }
  const list = Array.isArray(body?.cheques) ? body.cheques.slice(0, 100) : body?.cheque ? [body.cheque] : [];
  if (!list.length) return Response.json({ success: false, error: "Nothing to save" }, { status: 400 });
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
  const seenNo = new Set(existing.rows.map((r) => r["Cheque No"]).filter(Boolean));
  const saved = [];
  const problems = [];
  let skipped = 0;
  for (let i = 0; i < list.length; i += 1) {
    const c = list[i] || {};
    const amount = Number(String(c.amount ?? "").replace(/[^\d.]/g, ""));
    const date = String(c.date || "").trim();
    const no = String(c.number || "").trim().slice(0, 40);
    const cf = /^\d{4}-\d{2}-\d{2}$/.test(String(c.coversFrom || "")) ? c.coversFrom : "";
    const ct = /^\d{4}-\d{2}-\d{2}$/.test(String(c.coversTo || "")) ? c.coversTo : "";
    if (!(amount > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      problems.push(`Row ${i + 1}: ${!(amount > 0) ? "amount" : "date"} missing`);
      continue;
    }
    if (no && seenNo.has(no)) {
      skipped += 1;
      continue;
    }
    if (no) seenNo.add(no);
    const row = {
      "Cheque ID": `CHQ${Date.now()}${i}`,
      // Leading apostrophe keeps it as text, so the sheet can't flip day / month.
      "Received On": `'${date}`,
      Amount: String(Math.round(amount * 100) / 100),
      "Cheque No": no,
      Bank: String(c.bank || "").trim().slice(0, 80),
      From: String(c.from || "India Post").trim().slice(0, 80),
      Note: String(c.note || "").trim().slice(0, 300),
      "Added At": fmtTs(new Date()),
      "Covers From": cf ? `'${cf}` : "",
      "Covers To": ct ? `'${ct}` : "",
    };
    // eslint-disable-next-line no-await-in-loop
    const res = await chequeAppend(row);
    if (res?.success) saved.push({ ...row, "Received On": date, "Covers From": cf, "Covers To": ct });
    else problems.push(`Row ${i + 1}: ${res?.error || "couldn't save"}`);
  }
  const one = list.length === 1;
  return Response.json({
    success: problems.length === 0 && (saved.length > 0 || skipped > 0),
    cheque: saved[0],
    cheques: saved,
    added: saved.length,
    skipped,
    problems,
    error: one
      ? skipped
        ? "That cheque number is already saved"
        : problems[0] || ""
      : problems.length
        ? `${problems.length} not saved`
        : "",
  });
}
