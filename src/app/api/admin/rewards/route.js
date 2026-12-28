// Manage-orders → Scratch and gifts: who scratched the wallet card, who skipped
// it, where they said they found us, and who claimed the free gifts.
//
//  • Scratch pop-up answers: the "C-Pincodes" form sheet (published CSV), one
//    row per submit or skip. Google refreshes that CSV every few minutes.
//  • Wallet cash won: "Scratch card reward" credits in the Wallet tab.
//  • Gifts: "Offer Claimed" in the Abandoned Cart tab, one row per device. The
//    sheet has no claim time of its own, so it is the time the row was made
//    (`about` unless nothing else has touched the row since).
//
// GET ?days=1|7|30|all → { ok, days, from, events, missing }. Twice the days
// come back, so the page can compare with the period before. Add &fresh=1 to
// skip the one-minute copy. Admin only. Read-only.

import { isAdmin } from "@/lib/adminAuth";
import { gvizQuery, tableToObjects, cartAllRows, WALLET_SHEET_NAME } from "@/lib/serverSheets";
import { withMissedOrders } from "@/lib/cartMatch";
import { parseSheetTime } from "@/lib/sheetTime";

export const dynamic = "force-dynamic";

const IST = 330 * 60000;
const MIN = 60000;
const DAY = 864e5;
const GIFTS_FROM = Date.UTC(2026, 10, 19) - IST; // the gift pop-up went live
const dayOf = (t) => Math.floor((t + IST) / DAY);
const text = (v) => String(v ?? "").trim();
const phone10 = (v) => {
  const d = text(v).replace(/\D/g, "").slice(-10);
  return d.length === 10 ? d : "";
};

function parseCsv(s) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c !== '"') cell += c;
      else if (s[i + 1] === '"') cell += s[++i];
      else quoted = false;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (c !== "\r") cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows;
}

const deviceOf = (ua) =>
  /iphone/i.test(ua) ? "iPhone" : /ipad/i.test(ua) ? "iPad" : /android/i.test(ua) ? "Android" : /windows/i.test(ua) ? "Windows" : /macintosh|mac os/i.test(ua) ? "Mac" : /linux/i.test(ua) ? "Linux" : "";
// The site they came from; our own pages don't say anything about that.
const cameFrom = (ref) => {
  const host = (text(ref).match(/^[a-z-]+:\/\/([^/?#]+)/i)?.[1] || "").toLowerCase().replace(/^(www|m|l|lm|out)\./, "");
  return /(^|\.)thebookx\.in$/.test(host) ? "" : host;
};

async function scratches() {
  const url = process.env.NEXT_PUBLIC_LEADS_CSV_URL;
  if (!url) throw new Error("no leads sheet");
  const [res, wallet] = await Promise.all([
    fetch(url, { cache: "no-store" }),
    gvizQuery({ sheet: WALLET_SHEET_NAME }).then(tableToObjects).catch(() => null),
  ]);
  if (!res.ok) throw new Error(`leads ${res.status}`);
  const [head = [], ...rows] = parseCsv(await res.text());
  const col = (name) => head.findIndex((h) => text(h).toLowerCase() === name);
  const [cT, cPhone, cType, cUa, cRef, cSrc, cCity] = ["timestamp", "phone number", "submission type", "useragent", "referrer", "source", "city"].map(col);
  if (cT < 0 || cType < 0) throw new Error("leads columns");

  // Wallet cash from the home-page card (an order's own card names the order).
  const won = new Map();
  (wallet || []).forEach((w) => {
    if (!/^scratch card reward$/i.test(text(w["Reason"]))) return;
    const p = phone10(w["Phone Number"]);
    const t = parseSheetTime(w["Timestamp"]);
    if (p && t) won.set(p, [...(won.get(p) || []), { t, amt: Number(text(w["Amount"]).replace(/[^\d.]/g, "")) || 0 }]);
  });

  const out = [];
  const seen = new Map(); // phone + day → its event: tries on one day are one person
  rows
    .map((r) => ({ r, t: parseSheetTime(r[cT]), kind: text(r[cType]).toLowerCase() }))
    .filter((x) => x.t && (x.kind === "submit" || x.kind === "skip"))
    .sort((a, b) => a.t - b.t)
    .forEach(({ r, t, kind }) => {
      const p = phone10(r[cPhone]);
      const src = text(r[cSrc]).slice(0, 60);
      const key = p && `${p}|${dayOf(t)}`;
      const had = key && seen.get(key);
      if (had && (kind === "skip" || had.k === "scratch")) {
        if (kind === "submit") {
          had.tries = (had.tries || 1) + 1;
          had.src ||= src;
        }
        return;
      }
      const e = had || { k: "", t };
      Object.assign(e, { k: kind === "skip" ? "skip" : "scratch", t, p, src, dev: deviceOf(text(r[cUa])), ref: cameFrom(r[cRef]), city: text(r[cCity]) });
      if (!had) out.push(e);
      if (key) seen.set(key, e);
    });
  out.forEach((e) => {
    if (e.k !== "scratch") return;
    // The credit is written when they finish scratching, soon after the number.
    const list = won.get(e.p);
    const i = list ? list.findIndex((w) => w.t >= e.t - 2 * MIN && dayOf(w.t) - dayOf(e.t) <= 1) : -1;
    if (i >= 0) e.won = list.splice(i, 1)[0].amt;
  });
  return { list: out, walletRead: !!wallet };
}

const EXTRA = /^(free delivery \+ bookmarks|free delivery|free bookmark)$/i;
async function gifts() {
  const rows = await cartAllRows();
  if (!rows.length) throw new Error("carts");
  return (await withMissedOrders(rows)).map((r) => {
    const offers = text(r["Offer Claimed"]).split(",").map(text).filter(Boolean);
    const both = offers.some((o) => /^free delivery \+ bookmarks$/i.test(o));
    const delivery = both || offers.some((o) => /^free delivery$/i.test(o));
    const bookmark = both || offers.some((o) => /^free bookmark$/i.test(o));
    if (!delivery && !bookmark) return null;
    const exact = parseSheetTime(r["Offer Claimed At"]);
    const first = parseSheetTime(r["First Added"]);
    const last = parseSheetTime(r["Last Updated"]);
    const t = exact || (first >= GIFTS_FROM ? first : last);
    if (!t) return null;
    return {
      k: "gift",
      t,
      about: !exact && Math.abs((last || t) - t) > MIN,
      gift: delivery && bookmark ? "both" : delivery ? "delivery" : "bookmark",
      also: offers.filter((o) => !EXTRA.test(o)).join(", "),
      p: phone10(r["Phone"]),
      name: text(r["Name"]),
      dv: text(r["Device ID"]).slice(-4),
      page: text(r["Source"]).slice(0, 120),
      items: Number(r["Item Count"]) || 0,
      value: Math.round(Number(r["Cart Value"]) || 0),
      order: text(r["Order ID"]),
    };
  }).filter(Boolean);
}

// Leave empty fields out: most rows are skips with next to nothing in them.
const slim = (e) => Object.fromEntries(Object.entries(e).filter(([, v]) => v || v === 0));

let copy = null; // { at, events, missing }
let running = null;
async function readAll() {
  const [s, g] = await Promise.allSettled([scratches(), gifts()]);
  const missing = [];
  if (s.status === "rejected") missing.push("scratch");
  else if (!s.value.walletRead) missing.push("wallet");
  if (g.status === "rejected") missing.push("gift");
  const events = [...(s.value?.list || []), ...(g.value || [])].sort((a, b) => b.t - a.t).map(slim);
  const next = { at: Date.now(), events, missing };
  if (!missing.length) copy = next;
  return next;
}

export async function GET(request) {
  if (!isAdmin(request)) return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const q = new URL(request.url).searchParams;
  const days = q.get("days") === "all" ? 0 : Math.min(90, Math.max(1, parseInt(q.get("days") || "7", 10) || 7));
  let data = q.get("fresh") !== "1" && copy && Date.now() - copy.at < MIN ? copy : null;
  if (!data) {
    running ||= readAll().finally(() => {
      running = null;
    });
    data = await running;
  }
  if (data.missing.includes("scratch") && data.missing.includes("gift"))
    return Response.json({ ok: false, error: "sheets unreadable" }, { status: 502 });
  // Start of today in IST, then back.
  const today = dayOf(Date.now()) * DAY - IST;
  const from = days ? today - (days - 1) * DAY : 0;
  const back = days ? from - days * DAY : 0;
  return Response.json(
    { ok: true, days, from, at: data.at, missing: data.missing, events: data.events.filter((e) => e.t >= back) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
