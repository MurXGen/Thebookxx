// Server-side proxy for order writes (append / update) to the Apps Script web
// apps. The /exec URLs stay on the server so nobody can call them directly to
// forge or edit sheet rows.
//
// Body (JSON): { action: "append" | "update", orderId?, data, target? }
//   target: "order" (default) -> APPSCRIPT_ORDER_URL (new orders + updates)
//           "edit"            -> APPSCRIPT_EDIT_URL   (profile address edits)

import {
  APPSCRIPT_ORDER_URL,
  APPSCRIPT_EDIT_URL,
  APPSCRIPT_WALLET_URL,
  APPSCRIPT_SHARED_SECRET,
  WALLET_SHEET_NAME,
  ORDERS_SHEET_NAME,
  reconcileOrderWalletDebit,
  readOrderRowById,
  walletRowsForPhone,
  walletAppend,
} from "@/lib/serverSheets";
import { rateLimit, clientIp, tooMany } from "@/lib/rateLimit";
import { isAdmin, denyAdmin } from "@/lib/adminAuth";
import {
  orderClosed,
  shopperAppend,
  shopperUpdate,
  shopperWalletRow,
  topUpUncovered,
  walletKind,
} from "@/lib/orderWriteRules";
import { computeWalletLedger } from "@/utils/walletLedger";
import { GET as walletGET } from "@/app/api/wallet/route";
import { englishRow } from "@/utils/toEnglish";

// When an order is written, record its wallet spend as a debit — server-side
// and idempotent (keyed by Order ID). This replaces the fragile client-side
// fire-and-forget debit that was dropped on navigation / absent for admin-
// confirmed UPI orders. The debit row is written REGARDLESS of whether the order
// is confirmed yet; whether it actually reduces the shown/spendable balance is
// decided at read time by /api/wallet, based on the linked order's status. So an
// unpaid UPI draft stores the debit but doesn't reduce the balance until it's
// confirmed — no dropped deductions, no double-counting.
async function reconcileOrderWallet({ action, orderId, data, row: known }) {
  try {
    let phone;
    let walletApplied;
    let oid;

    if (action === "append") {
      // The freshly-appended row isn't reliably queryable via gviz yet, so trust
      // the payload we just wrote — it carries the authoritative values.
      oid = String(data?.["Order ID"] ?? data?.["Order Id"] ?? "").trim();
      phone = data?.["Phone Number"];
      walletApplied = data?.["Wallet Applied"];
    } else {
      // update: the row already exists — read it for the authoritative phone +
      // Wallet Applied, preferring any amount carried in this update's payload.
      oid = String(orderId ?? "").trim();
      if (!oid) return;
      const row = known || (await readOrderRowById(oid));
      phone = row?.["Phone Number"];
      walletApplied =
        data && data["Wallet Applied"] != null
          ? data["Wallet Applied"]
          : row?.["Wallet Applied"];
    }

    const applied = Math.round(Number(walletApplied) || 0);
    if (!oid || applied <= 0) return;

    await reconcileOrderWalletDebit({
      phone,
      orderId: oid,
      amount: applied,
      reason: `Used on order ${oid}`,
    });
  } catch {
    // Never let wallet reconciliation break the order write itself.
  }
}

const deny = (error) => Response.json({ success: false, error }, { status: 403 });

const istStamp = () =>
  new Date()
    .toLocaleString("en-GB", { timeZone: "Asia/Kolkata", hour12: false })
    .replace(",", "");

// A shopper's wallet entry: the server checks the order and the ledger, then
// writes its own row (see lib/orderWriteRules). Never a free-form credit.
const walletBusy = new Set(); // one write at a time per phone on this instance
async function shopperWallet(data) {
  const kind = walletKind(data);
  if (!kind) return deny("not allowed");
  const phone = String(data["Phone Number"]).replace(/\D/g, "").slice(-10);
  if (walletBusy.has(phone)) return Response.json({ success: false, error: "busy" }, { status: 409 });
  walletBusy.add(phone);
  try {
    let order = null;
    if (kind === "orderScratch" || kind === "review") {
      const oid = String(data["Order ID"]).trim();
      order = await readOrderRowById(oid);
      if (!order) {
        // Placed seconds ago: the sheet needs a moment to show it.
        await new Promise((r) => setTimeout(r, 1500));
        order = await readOrderRowById(oid);
      }
    }
    const ledger = await walletRowsForPhone(phone);
    const r = shopperWalletRow(kind, data, { ledger, order, now: istStamp() });
    if (r.error) return deny(r.error);
    if (r.already) return Response.json({ success: true, already: true });
    const res = await walletAppend(r.row);
    return Response.json({ success: !!res?.success }, { status: res?.success ? 200 : 502 });
  } catch {
    return Response.json({ success: false }, { status: 502 });
  } finally {
    // Held a little longer so a double tap can't beat the sheet's read lag.
    setTimeout(() => walletBusy.delete(phone), 4000).unref?.();
  }
}

// Top-up bigger than the amount to pay: only real when the wallet itself pays
// the rest (full-wallet coupon), so check what that phone actually has.
async function dropFakeTopUp(request, data, row) {
  if (!topUpUncovered(data, row)) return data;
  const n = (k) => parseFloat(data[k] ?? row?.[k] ?? 0) || 0;
  try {
    const phone = String(data["Phone Number"] ?? row?.["Phone Number"] ?? "").replace(/\D/g, "").slice(-10);
    const res = await walletGET(new Request(`http://local/api/wallet?phone=${phone}`, { headers: request.headers }));
    const j = await res.json();
    const { balance } = computeWalletLedger((j.entries || []).map((e) => ({ ...e, date: new Date(e.date) })));
    if (n("Wallet Top-up") <= n("Total Amount") + Math.min(n("Wallet Applied"), balance)) return data;
  } catch {
    /* can't tell → treat as not covered */
  }
  return { ...data, "Wallet Top-up": "0" };
}

export async function POST(request) {
  // Manage Orders (signed in) is trusted with any row and has no click limit;
  // everyone else goes through the shopper rules below.
  const admin = isAdmin(request);
  if (!admin) {
    const ip = clientIp(request);
    const rl = rateLimit(`order-write:${ip}`, { limit: 20, windowMs: 60000 });
    if (!rl.allowed) return tooMany(rl.retryAfter);
  }

  let payload;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ success: false, error: "bad json" }, { status: 400 });
  }

  const { action, orderId, target } = payload || {};
  // Hindi / Marathi / … names and addresses are stored in English letters.
  let data = englishRow(payload?.data);
  let row = null;
  if (action !== "append" && action !== "update" && action !== "bulkUpdate") {
    return Response.json(
      { success: false, error: "invalid action" },
      { status: 400 },
    );
  }
  if (action === "update" && !orderId) {
    return Response.json(
      { success: false, error: "orderId required for update" },
      { status: 400 },
    );
  }

  if (!admin) {
    if (action === "bulkUpdate") return denyAdmin();
    if (target === "wallet") return action === "append" ? shopperWallet(data) : deny("not allowed");
    if (action === "append") {
      if (target === "edit") return deny("not allowed");
      data = shopperAppend(data);
      if (!data) return deny("not allowed");
    } else {
      row = await readOrderRowById(orderId);
      const r = shopperUpdate(data, row);
      if (r.error) return Response.json({ success: false, error: r.error }, { status: orderClosed(row) ? 409 : 403 });
      data = r.data;
    }
    data = await dropFakeTopUp(request, data, row);
  }

  // Bulk update: ONE client request → the server fans out each row update to the
  // Apps Script (in small concurrent batches). Keeps the client under the
  // per-IP rate limit and avoids N round-trips from the browser.
  if (action === "bulkUpdate") {
    const updates = Array.isArray(payload.updates) ? payload.updates : [];
    if (!updates.length) return Response.json({ success: true, updated: 0 });
    const url = target === "edit" ? APPSCRIPT_EDIT_URL : APPSCRIPT_ORDER_URL;
    const doOne = async (u) => {
      if (!u || !u.orderId) return false;
      const b = new URLSearchParams();
      b.set("action", "update");
      b.set("orderId", String(u.orderId));
      b.set("data", JSON.stringify(englishRow(u.data) || {}));
      if (target !== "edit") b.set("sheet", ORDERS_SHEET_NAME);
      try {
        await fetch(url, {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: b,
        });
        return true;
      } catch {
        return false;
      }
    };
    let updated = 0;
    const CH = 12;
    for (let i = 0; i < updates.length; i += CH) {
      // eslint-disable-next-line no-await-in-loop
      const res = await Promise.all(updates.slice(i, i + CH).map(doOne));
      updated += res.filter(Boolean).length;
    }
    return Response.json({ success: true, updated });
  }

  // Wallet transactions: prefer the dedicated wallet web app (always writes to
  // the Wallet tab). Fall back to the order web app + `sheet=Wallet` param.
  let url;
  if (target === "wallet" && APPSCRIPT_WALLET_URL) url = APPSCRIPT_WALLET_URL;
  else if (target === "edit") url = APPSCRIPT_EDIT_URL;
  else url = APPSCRIPT_ORDER_URL;

  const body = new URLSearchParams();
  body.set("action", action);
  if (orderId) body.set("orderId", String(orderId));
  body.set("data", JSON.stringify(data || {}));
  // Always pass the target tab name so the `sheet`-aware Apps Script routes
  // every write to the correct sheet. Without this, order appends (which used
  // to send no `sheet`) were falling into the Wallet tab.
  if (target === "wallet") {
    body.set("sheet", WALLET_SHEET_NAME);
    // Shared-secret auth — only the server knows it; the wallet script rejects
    // any POST without it. Sent from the server only, never the browser.
    if (APPSCRIPT_SHARED_SECRET) body.set("secret", APPSCRIPT_SHARED_SECRET);
  } else if (target !== "edit") {
    // Orders (append + update) must land in "Form responses 1".
    body.set("sheet", ORDERS_SHEET_NAME);
  }

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    });
    // The Apps Script answers { ok, error? }. Surface a reported failure (e.g.
    // a cell rejected by data validation) instead of always claiming success.
    const script = await res.json().catch(() => null);
    if (script && script.ok === false) {
      return Response.json(
        { success: false, error: script.error || "write failed" },
        { status: 502 },
      );
    }
    // Order writes (not wallet/edit) reconcile the wallet spend server-side.
    // Awaited so it completes before the serverless function can freeze.
    if (target !== "wallet" && target !== "edit") {
      await reconcileOrderWallet({ action, orderId, data, row });
    }
    return Response.json({ success: true });
  } catch (e) {
    return Response.json({ success: false }, { status: 502 });
  }
}
