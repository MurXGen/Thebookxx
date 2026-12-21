// Server-side proxy for a customer's wallet ledger entries.
//
// Browser calls `/api/wallet?phone=XXXXXXXXXX`; the server reads the sheet
// (scoped to that phone via a gviz `where`) and returns only that customer's
// raw {date, amount} wallet rows. Balance/expiry math stays on the client.

import {
  gvizQuery,
  tableToObjects,
  findColumn,
  WALLET_SHEET_NAME,
  ORDERS_SHEET_NAME,
} from "@/lib/serverSheets";
import { rateLimit, clientIp, tooMany } from "@/lib/rateLimit";
import { applyWalletVoids, parseWalletVoid } from "@/utils/walletLedger";

const parseSheetDate = (input) => {
  if (!input) return null;
  const str = String(input).trim();
  if (!str) return null;
  const m = str.match(/Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+),(\d+))?/);
  if (m)
    return new Date(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
  const dmy = str.match(
    /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[,\s]+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?\s*(am|pm)?)?/i,
  );
  if (dmy) {
    let h = dmy[4] ? +dmy[4] : 0;
    const mer = (dmy[7] || "").toLowerCase();
    if (mer === "pm" && h < 12) h += 12;
    if (mer === "am" && h === 12) h = 0;
    return new Date(+dmy[3], +dmy[2] - 1, +dmy[1], h, dmy[5] ? +dmy[5] : 0, 0);
  }
  const d = new Date(str);
  return isNaN(d.getTime()) ? null : d;
};

export async function GET(request) {
  const ip = clientIp(request);
  const rl = rateLimit(`wallet:${ip}`, { limit: 30, windowMs: 60000 });
  if (!rl.allowed) return tooMany(rl.retryAfter);

  const { searchParams } = new URL(request.url);
  const digits = String(searchParams.get("phone") || "")
    .replace(/\D/g, "")
    .slice(-10);
  if (digits.length !== 10) {
    return Response.json({ entries: [] }, { status: 400 });
  }

  try {
    // Read the dedicated Wallet ledger tab, scoped to this phone.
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
    const serverFiltered = !!phoneCol;

    const rawEntries = tableToObjects(table)
      .filter((o) =>
        serverFiltered
          ? true
          : String(o["Phone Number"] ?? "").replace(/\D/g, "").slice(-10) ===
            digits,
      )
      .map((o) => {
        // Amount is signed (+credit / −debit). Fall back to Type if a row only
        // stores a positive magnitude with a Debit type.
        let amt = parseFloat(o["Amount"] ?? o["amount"] ?? 0);
        const type = String(o["Type"] ?? o["type"] ?? "").toLowerCase();
        if (!isNaN(amt) && amt > 0 && type.startsWith("deb")) amt = -amt;
        const date =
          parseSheetDate(
            o["Timestamp (D)"] || o["Timestamp"] || o["Timestamp(D)"],
          ) || new Date();
        return {
          date: date.getTime(),
          amount: amt,
          type: type || (amt >= 0 ? "credit" : "debit"),
          reason: o["Reason"] ?? o["reason"] ?? "",
          orderId: o["Order ID"] ?? o["Order Id"] ?? "",
        };
      });
    // Admin corrections: "Void" rows cancel one earlier entry each.
    const voids = rawEntries
      .filter((e) => /^void/i.test(e.type))
      .map((e) => parseWalletVoid(e.orderId))
      .filter(Boolean);
    const entries = applyWalletVoids(
      rawEntries.filter((e) => !/^void/i.test(e.type)),
      voids,
      (e) => e.date,
    )
      .filter((e) => !isNaN(e.amount) && e.amount !== 0)
      // Pending recharges (Type/Reason marked "unconfirmed") don't count toward
      // the balance until an admin confirms them (removes the marker). Once
      // confirmed the row appears here — which the recharge poller relies on.
      .filter(
        (e) =>
          !/unconfirmed/i.test(e.type) && !/unconfirmed/i.test(e.reason || ""),
      );

    // Cross-reference the orders sheet (scoped to this phone) once, to power:
    //   (a) CANCELLED-order refunds — a wallet debit tagged with a cancelled
    //       order's id stops reducing the balance (amount returned).
    //   (b) ORPHAN reward coins — a scratch-card CREDIT whose linked Order ID is
    //       NOT found in this phone's orders is invalid: it's hidden and not
    //       spendable. Only coins tied to a real, present order (or with no order
    //       link at all, e.g. manual/goodwill credits) count.
    // Safety: any failure reading the orders sheet leaves everything untouched
    // (no refunds applied, nothing hidden) — we never penalise on a failed read.
    // Orders are always read now: wallet top-ups live on the order row.
    const anyOrderLinked = true;
    const topUpCredits = [];
    let presentIds = new Set();
    let cancelledIds = new Set();
    let confirmedIds = new Set(); // orders whose spend is allowed to count
    let ordersReadOk = false;
    if (anyOrderLinked) {
      try {
        const oMeta = await gvizQuery({
          sheet: ORDERS_SHEET_NAME,
          tq: "select * limit 0",
        });
        const oPhoneCol = findColumn(oMeta, "Phone Number");
        let oWhere = "";
        if (oPhoneCol) {
          oWhere =
            oPhoneCol.type === "number"
              ? `where ${oPhoneCol.id} = ${digits}`
              : `where ${oPhoneCol.id} = '${digits}'`;
        }
        const oTable = await gvizQuery({
          sheet: ORDERS_SHEET_NAME,
          tq: `select * ${oWhere}`.trim(),
        });
        tableToObjects(oTable).forEach((row) => {
          const oid = String(row["Order ID"] ?? row["Order Id"] ?? "").trim();
          if (!oid) return;
          // Wallet top-up paid with this order → a wallet credit once the order
          // is marked Delivered (Manage Orders emails the shopper then).
          const topUp = Math.round(parseFloat(row["Wallet Top-up"] ?? 0) || 0);
          if (topUp > 0) {
            const st = String(row["Order Status"] ?? "").toLowerCase();
            const delivered = /\bdelivered\b/.test(st) && !/undeliver|not deliver|out for/.test(st);
            if (delivered) {
              const d = parseSheetDate(row["Timestamp"]) || new Date();
              topUpCredits.push({
                date: d.getTime(),
                amount: topUp,
                type: "credit",
                reason: `Wallet top-up (order ${oid})`,
                orderId: oid,
              });
            }
          }
          presentIds.add(oid);
          const status = String(row["Order Status"] ?? "");
          const s = status.toLowerCase();
          if (/cancel/i.test(status)) cancelledIds.add(oid);
          // "Confirmed" = a real, paid/placed order: status is set and is not a
          // pending (unconfirmed), failed, or cancelled one. Only then does its
          // wallet spend reduce the balance.
          if (
            s &&
            !/unconfirmed/.test(s) &&
            !/fail/.test(s) &&
            !/cancel/.test(s)
          )
            confirmedIds.add(oid);
        });
        ordersReadOk = true;
      } catch {
        presentIds = new Set(); // read failed → hide nothing (safe)
        cancelledIds = new Set(); // read failed → refund nothing (safe)
        confirmedIds = new Set();
        ordersReadOk = false;
      }
    }

    // Skip a top-up already credited by hand for the same order.
    topUpCredits.forEach((c) => {
      const dup = entries.some(
        (e) => e.amount > 0 && String(e.orderId).trim() === c.orderId && /top-?up/i.test(e.reason || ""),
      );
      if (!dup) entries.push(c);
    });
    const withLock = entries.map((e) => {
      const oid = e.orderId ? String(e.orderId).trim() : "";
      // A DEBIT tied to an order counts (reduces the balance) ONLY once that
      // order is confirmed. While the order is still unconfirmed/failed/cancelled
      // — or not yet found on a good read — the spend is "pending": the row is
      // kept in history (so the sheet has it) but excluded from the balance, so
      // the customer still sees/keeps that amount until the order goes through.
      // Safety: if the orders read FAILED, we fall back to counting the debit
      // (never inflate a spendable balance on a failed read).
      const pending =
        e.amount < 0 && !!oid && ordersReadOk && !confirmedIds.has(oid);
      return {
        ...e,
        // A SCRATCH-CARD reward credit whose linked order is NOT found for this
        // phone is an orphan → locked (hidden + unspendable). Only scratch
        // rewards are order-gated this way; refunds, recharges, referral and
        // other manual credits are never locked (their "Order ID" may hold a
        // request id, not a real order). Only applied on a good read.
        locked:
          ordersReadOk &&
          e.amount > 0 &&
          !!oid &&
          !presentIds.has(oid) &&
          /scratch/i.test(e.reason || ""),
        pending,
      };
    });

    return Response.json({ entries: withLock });
  } catch (e) {
    return Response.json({ entries: [] }, { status: 200 });
  }
}
