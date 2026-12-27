// SERVER-ONLY configuration for Google Sheets / Apps Script.
//
// Import this ONLY from route handlers under src/app/api/** (server code).
// Never import it from a client component ("use client") or it will be bundled
// into the browser and defeat the purpose.
//
// Sheet IDs and Apps Script URLs come only from environment variables (Netlify
// for the store, Vercel for admin.thebookx.in, .env.local locally). Tab names
// below keep their defaults.

// Sheet IDs and Apps Script URLs come ONLY from env vars (no copies in the
// source). Set them on Netlify (store), Vercel (admin) and .env.local.
const requireEnv = (name) => {
  const v = process.env[name] || "";
  if (!v && typeof window === "undefined")
    console.error(`[serverSheets] Missing env var ${name} — set it on the host (Netlify / Vercel / .env.local).`);
  return v;
};

export const ORDERS_SHEET_ID = requireEnv("ORDERS_SHEET_ID");

export const ORDERS_SHEET_NAME =
  process.env.ORDERS_SHEET_NAME || "Form responses 1";

// Dedicated wallet ledger tab (Timestamp | Phone Number | Amount | Type |
// Reason | Order ID). One row per transaction.
export const WALLET_SHEET_NAME =
  process.env.WALLET_SHEET_NAME || "Wallet";

// Refer & Earn tabs.
//  ReferralCodes: Phone Number | Code | Created At | Total Referred | Total Earned
//  Referrals:     Referrer Phone | Code | Referred Phone | Applied At | Status
//                 | Reason | Reward | Qualifying Order ID | Rewarded At
export const REFERRAL_CODES_SHEET_NAME =
  process.env.REFERRAL_CODES_SHEET_NAME || "ReferralCodes";
export const REFERRALS_SHEET_NAME =
  process.env.REFERRALS_SHEET_NAME || "Referrals";

// Reward amounts (credited to wallets only when the referred friend's first
// order is DELIVERED). Two-sided: referrer earns, friend gets a welcome perk.
// TheBookX Exclusive (Pro) membership tab. One row per ₹99 monthly payment:
// Phone Number | Amount | Status (Unconfirmed→Paid) | Timestamp | Plan | Expiry.
export const PRO_PLAN_SHEET_NAME =
  process.env.PRO_PLAN_SHEET_NAME || "Pro Plan";

// Physical-copy tracking-ID pool tab. Columns: ids | status ("Not Used"/"Used").
// Scanned barcodes from label sheets land here; the India Post bulk file pulls
// the next unused ID by prefix (E… = Speed, C… = Contractual) and marks it Used.
export const TRACKING_IDS_SHEET_NAME =
  process.env.TRACKING_IDS_SHEET_NAME || "tracking_ids";

// Coupons tab. Columns: Code | Title | Type (percent/flat) | Value |
// Max Discount | Min Order | Usage Limit | Used Count | Per User Limit |
// Status (Active/Expired/Deactivated) | Expiry | Visibility.
export const COUPONS_SHEET_NAME =
  process.env.COUPONS_SHEET_NAME || "Coupons";

// UTM attribution tab (influencer / campaign tracking). Columns:
// Key | Source | Medium | Campaign | Content | Term | Count | First Seen |
// Last Activity. One row per unique source/medium/campaign combination.
export const UTM_SHEET_NAME = process.env.UTM_SHEET_NAME || "utm";

// Share-&-earn review rewards tab. Columns:
// Sub ID | Timestamp | Phone Number | Order ID | Platform | Post Link |
// Status (Pending/Approved/Rejected) | Amount | Note | Reviewed At.
// Admin sets Amount + Status (+ Note) on review; wallet is credited manually.
export const REVIEWS_SHEET_NAME =
  process.env.REVIEWS_SHEET_NAME || "Reviews";

export const REFERRER_REWARD = Number(process.env.REFERRER_REWARD || 50);
export const REFEREE_REWARD = Number(process.env.REFEREE_REWARD || 30);

// Return / exchange pickup requests tab. One row per request. Columns:
// Request ID | Timestamp | Order ID | Phone Number | Customer Name |
// Return Books | Extra Books | Estimated Refund | Approved Refund Amount |
// Status (Requested/Received/Refunded/Rejected) | Money Released (No/Yes) |
// Pickup From | Pickup To | Notes | Updated At.
export const EXCHANGE_SHEET_NAME =
  process.env.EXCHANGE_SHEET_NAME || "Exchange Books";

// ── Operator Notes ─────────────────────────────────────────────────────────
// A free-form notes board for the team. Create a tab named "Notes" in the
// orders spreadsheet with this header row (columns are matched by name):
//   Note ID | Timestamp | Title | Note | Category | Related Order ID |
//   Status | Author
export const NOTES_SHEET_NAME = process.env.NOTES_SHEET_NAME || "Notes";

// ── Book Visibility ────────────────────────────────────────────────────────
// Show/hide books without a deploy. Tab "Book Visibility" with header row:
//   Book ID | Show
// Show is TRUE/FALSE (or a checkbox, Yes/No, On/Off). FALSE = the book is
// hidden everywhere on the site. Books not listed stay visible.
export const BOOK_VISIBILITY_SHEET_NAME =
  process.env.BOOK_VISIBILITY_SHEET_NAME || "Book Visibility";

export const ABANDONED_CART_SHEET_NAME =
  process.env.ABANDONED_CART_SHEET_NAME || "Abandoned Cart";
// Pincodes entered in the delivery stripe (one row per device).
export const PINCODES_SHEET_NAME =
  process.env.PINCODES_SHEET_NAME || "Pincodes";
export const TIMERS_SHEET_NAME = process.env.TIMERS_SHEET_NAME || "Timers";
// ── Post bookings (India Post charges per parcel) ─────────────────────────
// Tab "Post Bookings" in the orders spreadsheet, header row:
//   Article Number | Booked At | Service | Order ID | Customer | PIN |
//   Post Office | City | State | Weight (g) | Tariff | Base | COD Value |
//   TD/NTD | Source | Added At
// ── Cheques (COD remittances from India Post) ─────────────────────────────
// Tab "Cheques", header row:
//   Cheque ID | Received On | Amount | Cheque No | Bank | From | Note | Added At
export const CHEQUES_SHEET_NAME = process.env.CHEQUES_SHEET_NAME || "Cheques";
export const POST_BOOKINGS_SHEET_NAME =
  process.env.POST_BOOKINGS_SHEET_NAME || "Post Bookings";

// Our return pickup destination (printed as the "to" address on the request).
export const RETURN_TO_ADDRESS =
  process.env.RETURN_TO_ADDRESS ||
  "TheBookX Returns, Rajkot, Gujarat 360001";

// Apps Script web apps (writes/edits). Keep these on the server so nobody can
// call them directly to forge/modify sheet rows.
export const APPSCRIPT_ORDER_URL = requireEnv("APPSCRIPT_ORDER_URL");

export const APPSCRIPT_EDIT_URL = requireEnv("APPSCRIPT_EDIT_URL");

// Dedicated Apps Script Web App that appends ONLY to the Wallet tab. Deploy the
// standalone script in docs/wallet-apps-script-standalone.gs and paste its /exec
// URL here (or set APPSCRIPT_WALLET_URL). When empty, wallet writes fall back to
// the order web app with a `sheet=Wallet` parameter.
export const APPSCRIPT_WALLET_URL = process.env.APPSCRIPT_WALLET_URL || "";

// Apps Script Web App for Refer & Earn (append + update to the ReferralCodes /
// Referrals tabs). Defaults to the orders-editor web app (APPSCRIPT_ORDER_URL),
// which now handles referral tabs too — so no extra deployment is needed once
// that script is redeployed. Override with APPSCRIPT_REFERRAL_URL if you host it
// separately. Reads use gviz directly.
export const APPSCRIPT_REFERRAL_URL =
  process.env.APPSCRIPT_REFERRAL_URL || APPSCRIPT_ORDER_URL;

// Shared secret sent (server-side only) with wallet writes so the wallet Apps
// Script can reject any request that doesn't carry it. Set the SAME value here
// (or via env) and in the wallet script's SHARED_SECRET constant.
export const APPSCRIPT_SHARED_SECRET = process.env.APPSCRIPT_SHARED_SECRET || "";

const gvizBase = (sheetName) =>
  `https://docs.google.com/spreadsheets/d/${ORDERS_SHEET_ID}/gviz/tq?tqx=out:json${
    sheetName ? `&sheet=${encodeURIComponent(sheetName)}` : ""
  }`;

// Parse a gviz JSON-with-prefix response body into an object.
export const parseGviz = (t) =>
  JSON.parse(t.substring(t.indexOf("{"), t.lastIndexOf("}") + 1));

// Run a gviz query (optionally a `tq` SQL string) against the orders sheet on
// the server and return the raw table. `tq` runs on Google's side so we can
// scope by phone without ever pulling the whole sheet.
// headers: force how many top rows are column labels. Google guesses this, and
// guesses 0 for a tab whose rows are all text (e.g. only the header row yet).
export async function gvizQuery({ tq = "", sheet = "", headers } = {}) {
  const url = `${gvizBase(sheet)}${headers != null ? `&headers=${headers}` : ""}${tq ? `&tq=${encodeURIComponent(tq)}` : ""}`;
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`gviz HTTP ${res.status}`);
  const data = parseGviz(await res.text());
  return data.table || { cols: [], rows: [] };
}

// Map a gviz table into an array of {header: value} row objects.
export function tableToObjects(table) {
  const headers = (table.cols || []).map((c) => c.label);
  return (table.rows || []).map((row) => {
    const obj = {};
    (row.c || []).forEach((cell, idx) => {
      const header = headers[idx];
      let value = cell?.v;
      const formatted = cell?.f;
      if (
        value &&
        typeof value === "object" &&
        Object.prototype.hasOwnProperty.call(value, "value")
      ) {
        value = value.value;
      }
      if (formatted && typeof value === "string" && value.startsWith("Date(")) {
        value = formatted;
      }
      // Two columns can share a header ("Timestamp"): a blank one never wipes
      // the value of a filled one.
      if (header in obj && (value === undefined || value === null || value === "")) return;
      obj[header] = value;
    });
    return obj;
  });
}

// Resolve a column's gviz id/type by its header label (for building `tq`
// filters like `where B = '<phone>'` regardless of column order).
export function findColumn(table, label) {
  return (table.cols || []).find((c) => c.label === label) || null;
}

// ---------------------------------------------------------------------------
// Server-only Apps Script writers (never import from client components).
// ---------------------------------------------------------------------------

// Low-level POST to an Apps Script /exec endpoint (form-encoded, secret added).
async function appscriptPost(url, params) {
  if (!url) return { success: false, error: "not configured" };
  const body = new URLSearchParams();
  Object.entries(params || {}).forEach(([k, v]) => {
    body.set(k, typeof v === "object" ? JSON.stringify(v) : String(v ?? ""));
  });
  if (APPSCRIPT_SHARED_SECRET) body.set("secret", APPSCRIPT_SHARED_SECRET);
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    let json = null;
    try {
      json = JSON.parse(await res.text());
    } catch {
      /* Apps Script may return non-JSON on redirect; treat as success */
    }
    if (!json) return { success: true };
    // Normalise: the orders-editor script returns { ok: true }, the standalone
    // scripts return { success: true } — accept either as success.
    return { ...json, success: json.success ?? json.ok ?? true };
  } catch (e) {
    return { success: false, error: String(e) };
  }
}

// Append one wallet ledger row (server-side; used by the referral payout).
export function walletAppend(data) {
  const url = APPSCRIPT_WALLET_URL || APPSCRIPT_ORDER_URL;
  return appscriptPost(url, {
    action: "append",
    sheet: WALLET_SHEET_NAME,
    data,
  });
}

// ── Order-driven wallet reconciliation (server-side, idempotent) ───────────
// Why this exists: wallet spend used to be recorded by a client-side
// fire-and-forget `keepalive` request sent right before the checkout redirect.
// That request was silently dropped on navigation, and UPI orders confirmed
// LATER by an admin had no client at all — so the spend vanished (coin shown
// as "used" but never deducted). We now record the debit on the SERVER whenever
// an order is written/confirmed, keyed by Order ID so it can never double-count.

const fmtWalletTs = (date) => {
  const d = new Date(date);
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()} ${p(
    d.getHours(),
  )}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};

// Read the Wallet ledger rows for one phone (scoped server-side via gviz).
export async function walletRowsForPhone(phone) {
  const digits = String(phone || "").replace(/\D/g, "").slice(-10);
  if (digits.length !== 10) return [];
  try {
    const meta = await gvizQuery({
      sheet: WALLET_SHEET_NAME,
      tq: "select * limit 0",
    });
    const phoneCol = findColumn(meta, "Phone Number");
    let where = "";
    if (phoneCol) {
      where =
        phoneCol.type === "number"
          ? `where ${phoneCol.id} = ${digits}`
          : `where ${phoneCol.id} = '${digits}'`;
    }
    const table = await gvizQuery({
      sheet: WALLET_SHEET_NAME,
      tq: `select * ${where}`.trim(),
    });
    const rows = tableToObjects(table);
    return phoneCol
      ? rows
      : rows.filter(
          (r) =>
            String(r["Phone Number"] ?? "").replace(/\D/g, "").slice(-10) ===
            digits,
        );
  } catch {
    return [];
  }
}

// Does a wallet ledger row of the given kind ("debit" | "credit") already
// exist for this Order ID? Powers idempotency for order-driven wallet writes.
export async function walletHasOrderTx(phone, orderId, kind = "debit") {
  const oid = String(orderId || "").trim();
  if (!oid) return false;
  const wantCredit = kind === "credit";
  const rows = await walletRowsForPhone(phone);
  return rows.some((r) => {
    const rid = String(r["Order ID"] ?? r["Order Id"] ?? "").trim();
    if (rid !== oid) return false;
    let amt = parseFloat(r["Amount"] ?? r["amount"] ?? 0);
    const t = String(r["Type"] ?? r["type"] ?? "").toLowerCase();
    if (!isNaN(amt) && amt > 0 && t.startsWith("deb")) amt = -amt;
    const isCredit = t.startsWith("cred") || (!t.startsWith("deb") && amt > 0);
    return wantCredit ? isCredit : !isCredit;
  });
}

// Process-local short-TTL guard so two near-simultaneous reconciles on a warm
// serverless instance (e.g. append + an immediate status update, before the
// gviz read reflects the first write) can't both append a debit.
const _walletDebitInFlight = new Map(); // key -> expiry ms
const _DEBIT_GUARD_MS = 30000;
function _claimDebit(key) {
  const now = Date.now();
  for (const [k, exp] of _walletDebitInFlight)
    if (exp < now) _walletDebitInFlight.delete(k);
  if (_walletDebitInFlight.has(key)) return false;
  _walletDebitInFlight.set(key, now + _DEBIT_GUARD_MS);
  return true;
}

// Idempotently record a wallet DEBIT for an order's "Wallet Applied" spend.
// Safe to call on every write/confirm of the order: it checks the ledger first
// (by Order ID) and a process-local guard, and only appends when missing.
export async function reconcileOrderWalletDebit({
  phone,
  orderId,
  amount,
  reason,
} = {}) {
  const digits = String(phone || "").replace(/\D/g, "").slice(-10);
  const amt = Math.round(Number(amount) || 0);
  const oid = String(orderId || "").trim();
  if (digits.length !== 10 || amt <= 0 || !oid) return { ok: false, skipped: true };

  const guardKey = `${digits}:${oid}:debit`;
  if (!_claimDebit(guardKey)) return { ok: true, inflight: true };
  try {
    if (await walletHasOrderTx(digits, oid, "debit"))
      return { ok: true, already: true };
    const res = await walletAppend({
      Timestamp: fmtWalletTs(new Date()),
      "Phone Number": digits,
      Amount: String(-Math.abs(amt)),
      Type: "Debit",
      Reason: reason || `Used on order ${oid}`,
      "Order ID": oid,
    });
    return { ok: res?.success !== false, wrote: true };
  } catch (e) {
    return { ok: false, error: String(e) };
  } finally {
    // Release the guard shortly after; keep it long enough to cover the gviz
    // read lag of a racing reconcile, but not so long it blocks legit retries.
    setTimeout(() => _walletDebitInFlight.delete(guardKey), 5000).unref?.();
  }
}

// Idempotently CREDIT the wallet for an approved return/refund. Keyed by the
// return's Request ID (stored in the row's "Order ID" column) so marking a
// request "received" twice can never double-credit.
export async function creditWalletForReturn({
  phone,
  requestId,
  amount,
  reason,
} = {}) {
  const digits = String(phone || "").replace(/\D/g, "").slice(-10);
  const amt = Math.round(Number(amount) || 0);
  const rid = String(requestId || "").trim();
  if (digits.length !== 10 || amt <= 0 || !rid)
    return { ok: false, skipped: true };
  if (await walletHasOrderTx(digits, rid, "credit"))
    return { ok: true, already: true };
  const res = await walletAppend({
    Timestamp: fmtWalletTs(new Date()),
    "Phone Number": digits,
    Amount: String(Math.abs(amt)),
    Type: "Credit",
    Reason: reason || `Return refund ${rid}`,
    "Order ID": rid,
  });
  return { ok: res?.success !== false, wrote: true };
}

// Read a single order row by Order ID (server-side). Returns the row object or
// null. Used by the order-write reconcile to learn the authoritative phone /
// Wallet Applied / status for status-only updates.
export async function readOrderRowById(orderId) {
  const oid = String(orderId || "").trim();
  if (!oid) return null;
  try {
    const meta = await gvizQuery({
      sheet: ORDERS_SHEET_NAME,
      tq: "select * limit 0",
    });
    const idCol = findColumn(meta, "Order ID") || findColumn(meta, "Order Id");
    const where = idCol ? `where ${idCol.id} = '${oid.replace(/'/g, "")}'` : "";
    const table = await gvizQuery({
      sheet: ORDERS_SHEET_NAME,
      tq: `select * ${where}`.trim(),
    });
    const rows = tableToObjects(table);
    return (
      rows.find(
        (r) => String(r["Order ID"] ?? r["Order Id"] ?? "").trim() === oid,
      ) ||
      rows[0] ||
      null
    );
  } catch {
    return null;
  }
}

// Append one row to a referral tab (ReferralCodes / Referrals).
export function referralAppend(sheet, data) {
  return appscriptPost(APPSCRIPT_REFERRAL_URL, {
    action: "append",
    sheet,
    data,
  });
}

// Update the first row in `sheet` where matchColumn == matchValue, setting the
// header→value pairs in `data`. Used to flip a referral to "rewarded".
export function referralUpdate(sheet, matchColumn, matchValue, data) {
  return appscriptPost(APPSCRIPT_REFERRAL_URL, {
    action: "update",
    sheet,
    matchColumn,
    matchValue,
    data,
  });
}

// Read every row of a referral tab (small tables — no phone scoping needed for
// code lookups; callers filter in-memory).
export async function referralRows(sheet) {
  try {
    const table = await gvizQuery({ sheet });
    return tableToObjects(table);
  } catch {
    return [];
  }
}

// ── TheBookX Exclusive (Pro) membership ──────────────────────────────────
// Append a ₹99 membership payment row (Status starts "Unconfirmed").
export function proPlanAppend(data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "append",
    sheet: PRO_PLAN_SHEET_NAME,
    data,
  });
}

// ── Physical-copy tracking-ID pool ───────────────────────────────────────
// Read every row of the tracking_ids tab → [{ ids, status }].
export async function trackingIdsRows() {
  try {
    const table = await gvizQuery({ sheet: TRACKING_IDS_SHEET_NAME });
    return tableToObjects(table);
  } catch {
    return [];
  }
}

// Append one scanned tracking ID (status defaults to "Not Used").
export function trackingIdAppend(id, status = "Not Used") {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "append",
    sheet: TRACKING_IDS_SHEET_NAME,
    data: { ids: String(id).trim(), status },
  });
}

// Flip a tracking ID's status (match on the ids column). Used when a barcode is
// consumed into an India Post bulk file → "Used".
export function trackingIdUpdate(id, status = "Used") {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "update",
    sheet: TRACKING_IDS_SHEET_NAME,
    matchColumn: "ids",
    matchValue: String(id).trim(),
    data: { status },
  });
}

// ── Coupons ───────────────────────────────────────────────────────────────
// Read every coupon row → [{ Code, Title, Type, Value, ... }].
export async function couponRows() {
  try {
    const table = await gvizQuery({ sheet: COUPONS_SHEET_NAME });
    return tableToObjects(table);
  } catch {
    return [];
  }
}

// Update a coupon row matched on its Code (e.g. bump Used Count).
export function couponUpdate(code, data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "update",
    sheet: COUPONS_SHEET_NAME,
    matchColumn: "Code",
    matchValue: String(code).trim(),
    data,
  });
}

// ── UTM attribution ───────────────────────────────────────────────────────
export async function utmRows() {
  try {
    const table = await gvizQuery({ sheet: UTM_SHEET_NAME });
    return tableToObjects(table);
  } catch {
    return [];
  }
}
export function utmAppend(data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "append",
    sheet: UTM_SHEET_NAME,
    data,
  });
}
export function utmUpdate(key, data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "update",
    sheet: UTM_SHEET_NAME,
    matchColumn: "Key",
    matchValue: String(key),
    data,
  });
}

// ── Share-&-earn review rewards ───────────────────────────────────────────
export async function reviewRewardRows(phone) {
  const digits = String(phone || "").replace(/\D/g, "").slice(-10);
  if (digits.length !== 10) return [];
  try {
    const meta = await gvizQuery({
      sheet: REVIEWS_SHEET_NAME,
      tq: "select * limit 0",
    });
    const phoneCol = findColumn(meta, "Phone Number");
    const where = phoneCol
      ? phoneCol.type === "number"
        ? `where ${phoneCol.id} = ${digits}`
        : `where ${phoneCol.id} = '${digits}'`
      : "";
    const table = await gvizQuery({
      sheet: REVIEWS_SHEET_NAME,
      tq: `select * ${where}`.trim(),
    });
    const rows = tableToObjects(table);
    return phoneCol
      ? rows
      : rows.filter(
          (r) =>
            String(r["Phone Number"] ?? "").replace(/\D/g, "").slice(-10) ===
            digits,
        );
  } catch {
    return [];
  }
}
export function reviewRewardAppend(data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "append",
    sheet: REVIEWS_SHEET_NAME,
    data,
  });
}
// Admin: read every review submission.
export async function reviewRewardAllRows() {
  try {
    const table = await gvizQuery({ sheet: REVIEWS_SHEET_NAME });
    return tableToObjects(table);
  } catch {
    return [];
  }
}
// Admin: update a submission row (matched on Sub ID).
export function reviewRewardUpdate(subId, data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "update",
    sheet: REVIEWS_SHEET_NAME,
    matchColumn: "Sub ID",
    matchValue: String(subId),
    data,
  });
}

// ── Return / exchange pickup requests ─────────────────────────────────────
// Append one return request row.
export function exchangeAppend(data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "append",
    sheet: EXCHANGE_SHEET_NAME,
    data,
  });
}
// Update a request row matched on its Request ID.
export function exchangeUpdate(requestId, data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "update",
    sheet: EXCHANGE_SHEET_NAME,
    matchColumn: "Request ID",
    matchValue: String(requestId),
    data,
  });
}
// Read every return request (small table; callers filter by order / phone).
export async function exchangeAllRows() {
  try {
    const table = await gvizQuery({ sheet: EXCHANGE_SHEET_NAME });
    return tableToObjects(table);
  } catch {
    return [];
  }
}
// Read return requests for one order id.
export async function exchangeRowsForOrder(orderId) {
  const oid = String(orderId || "").trim();
  if (!oid) return [];
  const rows = await exchangeAllRows();
  return rows.filter(
    (r) => String(r["Order ID"] ?? r["Order Id"] ?? "").trim() === oid,
  );
}

// ── Operator Notes ─────────────────────────────────────────────────────────
// Append one note row.
export function notesAppend(data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "append",
    sheet: NOTES_SHEET_NAME,
    data,
  });
}
// Update a note row matched on its Note ID (e.g. mark done / edit).
export function notesUpdate(noteId, data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "update",
    sheet: NOTES_SHEET_NAME,
    matchColumn: "Note ID",
    matchValue: String(noteId),
    data,
  });
}
// Read every note (small table; newest-first ordering is applied by the caller).
export async function notesAllRows() {
  try {
    const table = await gvizQuery({ sheet: NOTES_SHEET_NAME });
    return tableToObjects(table);
  } catch {
    return [];
  }
}

// ── Abandoned cart tracking ────────────────────────────────────────────────
// One row per shopper/device (keyed by "Cart Key"). We UPSERT: update the
// existing row when the key already exists, otherwise append a fresh row.
// Append a new abandoned-cart row.
export function cartAppend(data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "append",
    sheet: ABANDONED_CART_SHEET_NAME,
    data,
  });
}
// Update the row matched on its Cart Key (only the provided fields change).
export function cartUpdate(cartKey, data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "update",
    sheet: ABANDONED_CART_SHEET_NAME,
    matchColumn: "Cart Key",
    matchValue: String(cartKey),
    data,
  });
}
// Read every abandoned-cart row (small table; the caller sorts/filters).
export async function cartAllRows() {
  try {
    const table = await gvizQuery({ sheet: ABANDONED_CART_SHEET_NAME });
    return tableToObjects(table);
  } catch {
    return [];
  }
}

// Does an abandoned-cart row already exist for this Cart Key? (scoped gviz read)
export async function cartRowExists(cartKey) {
  const key = String(cartKey || "").trim();
  if (!key) return false;
  try {
    const meta = await gvizQuery({
      sheet: ABANDONED_CART_SHEET_NAME,
      tq: "select * limit 0",
    });
    const keyCol = findColumn(meta, "Cart Key");
    let where = "";
    if (keyCol) {
      const safe = key.replace(/'/g, "");
      where =
        keyCol.type === "number"
          ? `where ${keyCol.id} = ${safe}`
          : `where ${keyCol.id} = '${safe}'`;
    }
    const table = await gvizQuery({
      sheet: ABANDONED_CART_SHEET_NAME,
      tq: `select * ${where}`.trim(),
    });
    const rows = tableToObjects(table);
    if (keyCol) return rows.length > 0;
    return rows.some((r) => String(r["Cart Key"] ?? "").trim() === key);
  } catch {
    return false;
  }
}

// Read Pro Plan rows for one phone (scoped server-side via gviz `where`).
export async function proPlanRows(phone) {
  const digits = String(phone || "").replace(/\D/g, "").slice(-10);
  if (digits.length !== 10) return [];
  try {
    const meta = await gvizQuery({
      sheet: PRO_PLAN_SHEET_NAME,
      tq: "select * limit 0",
    });
    const phoneCol = findColumn(meta, "Phone Number");
    let where = "";
    if (phoneCol) {
      where =
        phoneCol.type === "number"
          ? `where ${phoneCol.id} = ${digits}`
          : `where ${phoneCol.id} = '${digits}'`;
    }
    const table = await gvizQuery({
      sheet: PRO_PLAN_SHEET_NAME,
      tq: `select * ${where}`.trim(),
    });
    const rows = tableToObjects(table);
    // If the sheet has no phone column, filter in memory.
    return phoneCol
      ? rows
      : rows.filter(
          (r) =>
            String(r["Phone Number"] ?? "")
              .replace(/\D/g, "")
              .slice(-10) === digits,
        );
  } catch {
    return [];
  }
}

// ── Pincode checks (delivery stripe) ───────────────────────────────────────
// One row per device, keyed by "Device ID": append the first time, update after.
export function pincodeAppend(data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "append",
    sheet: PINCODES_SHEET_NAME,
    data,
  });
}
export function pincodeUpdate(deviceId, data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "update",
    sheet: PINCODES_SHEET_NAME,
    matchColumn: "Device ID",
    matchValue: String(deviceId),
    data,
  });
}
export async function pincodeRowByDevice(deviceId) {
  const id = String(deviceId || "").trim();
  if (!id) return null;
  try {
    const table = await gvizQuery({ sheet: PINCODES_SHEET_NAME });
    return (
      tableToObjects(table).find(
        (r) => String(r["Device ID"] ?? "").trim() === id,
      ) || null
    );
  } catch {
    return null;
  }
}

// ── Offer timers (2-hour device offer on book pages) ───────────────────────
// One row per device, keyed by "Device ID".
export function timerAppend(data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, { action: "append", sheet: TIMERS_SHEET_NAME, data });
}
export function timerUpdate(deviceId, data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "update",
    sheet: TIMERS_SHEET_NAME,
    matchColumn: "Device ID",
    matchValue: String(deviceId),
    data,
  });
}
export async function timerRowByDevice(deviceId) {
  const id = String(deviceId || "").trim();
  if (!id) return null;
  try {
    const table = await gvizQuery({ sheet: TIMERS_SHEET_NAME });
    return tableToObjects(table).find((r) => String(r["Device ID"] ?? "").trim() === id) || null;
  } catch {
    return null;
  }
}

// ── Android app devices (push token + notification preferences) ────────────
// One row per install, keyed by "Device ID". Create the tab before enabling.
export const APP_DEVICES_SHEET_NAME =
  process.env.APP_DEVICES_SHEET_NAME || "App Devices";
export function appDeviceAppend(data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, { action: "append", sheet: APP_DEVICES_SHEET_NAME, data });
}
export function appDeviceUpdate(deviceId, data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "update",
    sheet: APP_DEVICES_SHEET_NAME,
    matchColumn: "Device ID",
    matchValue: String(deviceId),
    data,
  });
}
export async function appDeviceRow(deviceId) {
  const id = String(deviceId || "").trim();
  if (!id) return null;
  try {
    const table = await gvizQuery({ sheet: APP_DEVICES_SHEET_NAME });
    return tableToObjects(table).find((r) => String(r["Device ID"] ?? "").trim() === id) || null;
  } catch {
    return null;
  }
}

export function postBookingAppend(data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "append",
    sheet: POST_BOOKINGS_SHEET_NAME,
    data,
  });
}

export function chequeAppend(data) {
  return appscriptPost(APPSCRIPT_ORDER_URL, {
    action: "append",
    sheet: CHEQUES_SHEET_NAME,
    data,
  });
}
