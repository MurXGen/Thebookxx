"use client";

// Manage-orders → Post bookings (?view=post-bookings).
// What India Post charged for each parcel. Upload the "exported data" xlsx / CSV
// from the India Post portal after each booking (or add one by hand); rows are
// saved to the "Post Bookings" sheet tab via /api/admin/post-bookings.
// History: month → day → parcel, newest first (sticky month totals).
// Insights: spend per day, cities, states, weight bands, service split.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Upload,
  Plus,
  RefreshCw,
  Search,
  Zap,
  Package,
  AlertTriangle,
  MapPin,
  BookOpen,
  IndianRupee,
  Scale,
  Percent,
  CalendarDays,
  TrendingUp,
  Lightbulb,
} from "lucide-react";
import Loader2, { PageLoader } from "@/components/manage-orders/LineLoader";
import { ADMIN_CODE_KEY } from "@/lib/adminCode";
import { idbGet, idbSet } from "@/lib/idbCache";
import { lookupPincode } from "@/lib/pincodeLookup";
import "./PostBookingsPanel.css";
import AdminSheet from "./AdminSheet";
import { AnimatePresence, motion } from "framer-motion";
import { Spin, CountUp, Reveal, Seg, Skel, useStickyParams } from "./adminMotion";

const DAY = 864e5;
const RANGES = [
  ["7", "7D", 7],
  ["30", "30D", 30],
  ["90", "90D", 90],
  ["year", "This year", null],
  ["all", "All", null],
];
const BANDS = [
  [0, 250, "Up to 250 g"],
  [251, 500, "251–500 g"],
  [501, 1000, "501 g – 1 kg"],
  [1001, 2000, "1–2 kg"],
  [2001, Infinity, "Over 2 kg"],
];

const inr = (n, dp = 0) =>
  `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: dp, maximumFractionDigits: dp })}`;
const inr2 = (n) => {
  const v = Number(n || 0);
  return Number.isInteger(v) ? inr(v) : inr(v, 2);
};
const kg = (g) => (g >= 1000 ? `${(g / 1000).toFixed(g % 1000 ? 2 : 0)} kg` : `${Math.round(g)} g`);
const num = (v) => {
  const n = parseFloat(String(v ?? "").replace(/[^\d.]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const pad = (n) => String(n).padStart(2, "0");
const stamp = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};
// "2026-12-05 21:24:18" | "05/12/2026, 21:24:18" (India Post, day first) | "Date(2026,11,5,21,24,18)"
const toMs = (s) => {
  const t = String(s || "").trim();
  let m = t.match(/^Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+)(?:,(\d+))?)?\)/);
  if (m) return new Date(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
  m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
  m = t.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:[ ,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (m) return new Date(+m[3], +m[2] - 1, +m[1], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0)).getTime();
  return 0;
};
const service = (s) => {
  const t = String(s || "").toUpperCase();
  if (/SP_|SPEED/.test(t)) return "Speed Post";
  if (/BUSINESS|BNPL|BP_/.test(t)) return "Business Parcel";
  if (/REG/.test(t)) return "Registered";
  return t ? t.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) : "Parcel";
};
const isSpeed = (s) => s === "Speed Post";
// India Post prefixes: E… = Speed Post, C… = Business Parcel.
const serviceFromId = (id) => {
  const t = String(id || "").trim().toUpperCase();
  if (/^E[A-Z]\d/.test(t)) return "Speed Post";
  if (/^C[A-Z]\d/.test(t)) return "Business Parcel";
  return "";
};
const title = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
const adminCode = () => {
  try {
    return localStorage.getItem(ADMIN_CODE_KEY) || sessionStorage.getItem(ADMIN_CODE_KEY) || "";
  } catch {
    return "";
  }
};
const api = async (method, body) => {
  const r = await fetch("/api/admin/post-bookings", {
    method,
    headers: { "Content-Type": "application/json", "x-admin-code": adminCode() },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
  });
  return r.json().catch(() => ({ success: false, error: `HTTP ${r.status}` }));
};

// Sheet row → the shape the page uses.
const fromRow = (r) => {
  const tariff = num(r["Tariff"]);
  const base = num(r["Base"]) || (tariff ? Math.round((tariff / 1.18) * 100) / 100 : 0);
  return {
    id: String(r["Article Number"] || "").toUpperCase(),
    ms: toMs(r["Booked At"]),
    service: service(r["Service"]),
    orderId: String(r["Order ID"] || "").trim(),
    customer: title(r["Customer"]),
    pin: String(r["PIN"] || "").replace(/\D/g, ""),
    office: String(r["Post Office"] || "").trim(),
    city: title(r["City"]),
    state: title(r["State"]),
    weight: num(r["Weight (g)"]),
    tariff,
    base,
    cod: num(r["COD Value"]),
    td: String(r["TD/NTD"] || "").trim(),
    source: String(r["Source"] || "").trim(),
  };
};
const toRow = (b, source) => ({
  "Article Number": b.id,
  "Booked At": stamp(b.ms || Date.now()),
  Service: b.service,
  "Order ID": b.orderId,
  Customer: b.customer,
  PIN: b.pin,
  "Post Office": b.office,
  City: b.city,
  State: b.state,
  "Weight (g)": b.weight ? String(Math.round(b.weight)) : "",
  Tariff: b.tariff ? String(b.tariff) : "",
  Base: b.base ? String(b.base) : "",
  "COD Value": b.cod ? String(b.cod) : "",
  "TD/NTD": b.td,
  Source: source,
  "Added At": stamp(Date.now()),
});

// India Post export (or our own CSV) → rows. Headers matched loosely.
const KEYS = {
  id: ["articlenumber", "article", "trackingid", "awb"],
  type: ["articletype", "service", "booktype"],
  at: ["bookingdatetime", "bookedat", "bookingdate", "date"],
  pin: ["destinationpin", "pin", "pincode"],
  office: ["destinationofficename", "postoffice"],
  customer: ["receivername", "customer", "name"],
  weight: ["weight", "weightg", "weightgm"],
  tariff: ["tarrif", "tariff", "amount", "charges"],
  base: ["baseamount", "base"],
  cod: ["vpcodvalue", "codvalue", "cod"],
  td: ["tdntd"],
  order: ["customerbulkreference", "orderid", "reference"],
  city: ["city"],
  state: ["state"],
};
const norm = (h) => String(h || "").toLowerCase().replace(/[^a-z0-9]/g, "");
const parseFile = async (file) => {
  const XLSX = await import("xlsx");
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: "array", raw: false });
  const ws = wb.Sheets[wb.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(ws, { defval: "", raw: false });
  return rows
    .map((r) => {
      const byKey = {};
      Object.keys(r).forEach((k) => {
        byKey[norm(k)] = r[k];
      });
      const get = (f) => {
        for (const k of KEYS[f]) if (byKey[k] !== undefined && byKey[k] !== "") return byKey[k];
        return "";
      };
      const tariff = num(get("tariff"));
      const base = num(get("base"));
      return {
        id: String(get("id")).trim().toUpperCase(),
        ms: toMs(get("at")),
        service: service(get("type")),
        orderId: String(get("order")).trim(),
        customer: title(get("customer")),
        pin: String(get("pin")).replace(/\D/g, ""),
        office: String(get("office")).trim(),
        city: title(get("city")),
        state: title(get("state")),
        weight: num(get("weight")),
        tariff,
        base: base || (tariff ? Math.round((tariff / 1.18) * 100) / 100 : 0),
        cod: num(get("cod")),
        td: String(get("td")).trim(),
      };
    })
    .filter((b) => /^[A-Z]{2}\d{9}[A-Z]{2}$/.test(b.id));
};

const dayKey = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const monthKey = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
};
const dayLabel = (ms) => {
  const d = new Date(ms);
  const t = new Date();
  t.setHours(0, 0, 0, 0);
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  const diff = Math.round((t - x) / DAY);
  const base = d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  return diff === 0 ? `Today · ${base}` : diff === 1 ? `Yesterday · ${base}` : base;
};
const monthLabel = (ms) => new Date(ms).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
const timeLabel = (ms) =>
  ms ? new Date(ms).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : "—";
const sum = (list, f) => list.reduce((a, b) => a + (f(b) || 0), 0);

// Group a sorted list into months → days, with totals.
const groupHistory = (list) => {
  const months = [];
  list.forEach((b) => {
    const mk = monthKey(b.ms);
    let m = months[months.length - 1];
    if (!m || m.key !== mk) {
      m = { key: mk, ms: b.ms, days: [], count: 0, total: 0 };
      months.push(m);
    }
    const dk = dayKey(b.ms);
    let d = m.days[m.days.length - 1];
    if (!d || d.key !== dk) {
      d = { key: dk, ms: b.ms, items: [], total: 0, weight: 0 };
      m.days.push(d);
    }
    d.items.push(b);
    d.total += b.tariff;
    d.weight += b.weight;
    m.count += 1;
    m.total += b.tariff;
  });
  return months;
};

const matchOf = (b, svc, needle) => {
  if (svc !== "all" && (svc === "sp" ? !isSpeed(b.service) : isSpeed(b.service))) return false;
  return !needle || `${b.id} ${b.orderId} ${b.customer} ${b.city} ${b.state} ${b.pin} ${b.office}`.toLowerCase().includes(needle);
};

// Period totals; "linked" = parcels whose Order ID matches a loaded order.
const calcTotals = (list, ordersById) => {
  const n = list.length;
  const total = sum(list, (b) => b.tariff);
  const weight = sum(list, (b) => b.weight);
  const gst = sum(list, (b) => Math.max(0, b.tariff - b.base));
  const days = new Set(list.map((b) => dayKey(b.ms))).size;
  const linked = list.map((b) => ({ b, o: ordersById.get(b.orderId) })).filter((x) => x.o);
  const lCharges = sum(linked, (x) => x.b.tariff);
  const sales = sum(linked, (x) => num(x.o["Total Amount"]));
  const fees = sum(linked, (x) => num(x.o["Delivery Charge"]));
  const books = sum(linked, (x) => {
    const bk = x.o.parsedBooks || [];
    return bk.length ? sum(bk, (k) => Number(k.quantity) || 1) : 0;
  });
  const bookCharges = sum(linked.filter((x) => (x.o.parsedBooks || []).length), (x) => x.b.tariff);
  return {
    n,
    total,
    weight,
    gst,
    days,
    avg: n ? total / n : 0,
    avgW: n ? weight / n : 0,
    perKg: weight ? (total / weight) * 1000 : 0,
    perDay: days ? n / days : 0,
    linkedN: linked.length,
    lCharges,
    sales,
    fees,
    books,
    perBook: books ? bookCharges / books : 0,
    shipPct: sales ? (lCharges / sales) * 100 : 0,
    codN: list.filter((b) => b.cod > 0).length,
    linked,
  };
};

// "▲ 12%" vs the previous period. For costs, up is bad (red) and down is good.
function Delta({ cur, prev, label, good = "down" }) {
  if (prev == null || !(prev > 0) || !Number.isFinite(cur)) return null;
  const d = ((cur - prev) / prev) * 100;
  if (Math.abs(d) < 0.5) return <em className="pb-delta flat">Same{label ? ` as ${label.replace(/^vs /, "")}` : " as before"}</em>;
  const up = d > 0;
  const bad = good === "down" ? up : !up;
  return (
    <em className={`pb-delta ${bad ? "bad" : "good"}`}>
      {up ? "▲" : "▼"} {Math.abs(d).toFixed(d < 10 && d > -10 ? 1 : 0)}%{label ? ` ${label}` : ""}
    </em>
  );
}

// Charges per month (last 12 months that have bookings), tap for details.
function MonthColumns({ list }) {
  const [hover, setHover] = useState(null);
  const months = useMemo(() => {
    const by = new Map();
    list.forEach((b) => {
      const k = monthKey(b.ms);
      const x = by.get(k) || { key: k, ms: b.ms, total: 0, n: 0 };
      x.total += b.tariff;
      x.n += 1;
      by.set(k, x);
    });
    return [...by.values()].sort((a, b) => (a.key < b.key ? -1 : 1)).slice(-12);
  }, [list]);
  if (!months.length) return null;
  const max = Math.max(1, ...months.map((m) => m.total));
  const h = hover != null ? months[hover] : months[months.length - 1];
  const lbl = (ms) => new Date(ms).toLocaleDateString("en-IN", { month: "short" });
  return (
    <div className="pb-cols-wrap">
      <div className="pb-cols-tip" aria-live="polite">
        <b>{inr2(Math.round(h.total * 100) / 100)}</b> · {h.n} parcels · avg {inr2(Math.round((h.total / h.n) * 100) / 100)} ·{" "}
        {monthLabel(h.ms)}
      </div>
      <div className="pb-cols pb-mcols" role="img" aria-label="Booking charges per month">
        {months.map((m, i) => (
          <button
            key={m.key}
            type="button"
            className={`pb-col${(hover ?? months.length - 1) === i ? " on" : ""}`}
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onClick={() => setHover(i)}
            aria-label={`${monthLabel(m.ms)}: ${inr2(m.total)}, ${m.n} parcels`}
          >
            <motion.span initial={{ height: 0 }} animate={{ height: `${Math.max(4, (m.total / max) * 100)}%` }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: Math.min(i, 30) * 0.012 }} />
          </button>
        ))}
      </div>
      <div className="pb-mcols-x">
        {months.map((m) => (
          <span key={m.key}>{lbl(m.ms)}</span>
        ))}
      </div>
    </div>
  );
}

// India Post charges by weight slab (Speed Post: 50 / 200 / 500 g, then every
// 500 g). A parcel ≤ 50 g over a slab line paid the next slab up.
const slabLine = (w, speed) => {
  const lines = speed ? [200] : [];
  for (let x = 500; x <= 10000; x += 500) lines.push(x);
  return lines.find((l) => w > l && w <= l + 50) || 0;
};

function ParcelRow({ b, order, open, onToggle }) {
  const books = order?.parsedBooks || [];
  const speed = isSpeed(b.service);
  const place = [b.city || b.office, b.state].filter(Boolean).join(", ");
  return (
    <li className={`pb-row${open ? " open" : ""}`}>
      <button type="button" className="pb-row-btn" onClick={onToggle} aria-expanded={open}>
        <span className={`pb-ico ${speed ? "sp" : "bp"}`} aria-hidden="true">
          {speed ? <Zap size={20} /> : <Package size={20} />}
        </span>
        <span className="pb-row-main">
          <span className="pb-row-title">{b.customer || b.orderId || b.id}</span>
          <span className="pb-row-sub">
            {timeLabel(b.ms)}
            {place ? ` · ${place}` : ""}
          </span>
          <span className="pb-chips">
            <span className={`pb-chip ${speed ? "sp" : "bp"}`}>{speed ? "⚡ Speed Post" : "📦 Business"}</span>
            {b.weight > 0 && <span className="pb-chip">⚖️ {kg(b.weight)}</span>}
            {books.length > 0 && (
              <span className="pb-chip">
                📚 {books.length} book{books.length === 1 ? "" : "s"}
              </span>
            )}
            {b.cod > 0 && <span className="pb-chip cod">COD {inr(b.cod)}</span>}
          </span>
        </span>
        <span className="pb-row-amt">
          <b>{inr2(b.tariff)}</b>
          <small>{b.weight > 0 ? `${inr2((b.tariff / b.weight) * 1000)}/kg` : b.id}</small>
        </span>
      </button>
      {open && (
        <div className="pb-row-more">
          <div className="pb-kv">
            <span>Tracking</span>
            <b className="mono">{b.id}</b>
            {b.orderId && (
              <>
                <span>Order</span>
                <b className="mono">{b.orderId}</b>
              </>
            )}
            <span>Deliver to</span>
            <b>
              {[b.office, b.pin].filter(Boolean).join(" · ") || "—"}
            </b>
            <span>Charges</span>
            <b>
              {inr2(b.base)} + GST {inr2(Math.max(0, b.tariff - b.base))} = {inr2(b.tariff)}
            </b>
          </div>
          {books.length > 0 && (
            <ul className="pb-books">
              {books.map((bk, i) => (
                <li key={i}>
                  <BookOpen size={13} aria-hidden="true" /> {bk.name}
                  {Number(bk.quantity) > 1 ? ` × ${bk.quantity}` : ""}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

function History({ list, ordersById, emptyText }) {
  const [open, setOpen] = useState("");
  const months = useMemo(() => groupHistory(list), [list]);
  if (!list.length) return <div className="pb-empty">{emptyText}</div>;
  return (
    <div className="pb-history">
      {months.map((m, mi) => (
        <Reveal key={m.key} i={mi} className="pb-month">
          <header className="pb-month-h">
            <span className="pb-month-name">{monthLabel(m.ms)}</span>
            <span className="pb-month-tot">
              <small>
                {m.count} parcel{m.count === 1 ? "" : "s"} · Total charges
              </small>
              <b>{inr2(m.total)}</b>
            </span>
          </header>
          {m.days.map((d) => (
            <div key={d.key} className="pb-day">
              <div className="pb-day-h">
                <span>{dayLabel(d.ms)}</span>
                <span>
                  {d.items.length} · {kg(d.weight)} · <b>{inr2(d.total)}</b>
                </span>
              </div>
              <ul className="pb-list">
                {d.items.map((b) => (
                  <ParcelRow
                    key={b.id}
                    b={b}
                    order={ordersById.get(b.orderId)}
                    open={open === b.id}
                    onToggle={() => setOpen((v) => (v === b.id ? "" : b.id))}
                  />
                ))}
              </ul>
            </div>
          ))}
        </Reveal>
      ))}
    </div>
  );
}

// Horizontal bars: label, bar, value (+ secondary text). One series → no legend.
function Bars({ rows, value, fmt, sub }) {
  const max = Math.max(1, ...rows.map(value));
  return (
    <ul className="pb-bars">
      {rows.map((r, ri) => (
        <li key={r.key} title={`${r.key}: ${fmt(value(r))}${sub ? ` · ${sub(r)}` : ""}`}>
          <span className="pb-bars-l">{r.key}</span>
          <span className="pb-bars-track">
            <motion.span
              className="pb-bars-fill"
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(3, (value(r) / max) * 100)}%` }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1], delay: Math.min(ri, 10) * 0.03 }}
            />
          </span>
          <span className="pb-bars-v">
            <b>{fmt(value(r))}</b>
            {sub && <small>{sub(r)}</small>}
          </span>
        </li>
      ))}
    </ul>
  );
}

// Spend per day (columns) for the last up-to-30 days in range.
function DailyColumns({ list }) {
  const [hover, setHover] = useState(null);
  const days = useMemo(() => {
    if (!list.length) return [];
    const by = new Map();
    list.forEach((b) => {
      const k = dayKey(b.ms);
      const x = by.get(k) || { key: k, ms: b.ms, total: 0, n: 0 };
      x.total += b.tariff;
      x.n += 1;
      by.set(k, x);
    });
    const end = new Date(Math.max(...list.map((b) => b.ms)));
    end.setHours(0, 0, 0, 0);
    const out = [];
    for (let i = 29; i >= 0; i -= 1) {
      const d = new Date(end.getTime() - i * DAY);
      const k = dayKey(d.getTime());
      out.push(by.get(k) || { key: k, ms: d.getTime(), total: 0, n: 0 });
    }
    const first = out.findIndex((x) => x.n);
    return out.slice(Math.max(0, first));
  }, [list]);
  if (!days.length) return null;
  const max = Math.max(1, ...days.map((d) => d.total));
  const h = hover != null ? days[hover] : null;
  return (
    <div className="pb-cols-wrap">
      <div className="pb-cols-tip" aria-live="polite">
        {h ? (
          <>
            <b>{inr2(h.total)}</b> · {h.n} parcel{h.n === 1 ? "" : "s"} ·{" "}
            {new Date(h.ms).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
          </>
        ) : (
          <>Tap a day · highest {inr2(max)}</>
        )}
      </div>
      <div className="pb-cols" role="img" aria-label="Booking charges per day">
        {days.map((d, i) => (
          <button
            key={d.key}
            type="button"
            className={`pb-col${hover === i ? " on" : ""}`}
            onMouseEnter={() => setHover(i)}
            onFocus={() => setHover(i)}
            onClick={() => setHover(i)}
            aria-label={`${d.key}: ${inr2(d.total)}, ${d.n} parcels`}
          >
            <motion.span initial={{ height: 0 }} animate={{ height: `${d.total ? Math.max(4, (d.total / max) * 100) : 0}%` }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1], delay: Math.min(i, 30) * 0.012 }} />
          </button>
        ))}
      </div>
      <div className="pb-cols-x">
        <span>{new Date(days[0].ms).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
        <span>
          {new Date(days[days.length - 1].ms).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
        </span>
      </div>
    </div>
  );
}

function Insights({ list, totals, allList }) {
  const [cityBy, setCityBy] = useState("n");
  const linked = totals?.linked;
  const stats = useMemo(() => {
    const group = (keyOf) => {
      const m = new Map();
      list.forEach((b) => {
        const k = keyOf(b) || "Unknown";
        const x = m.get(k) || { key: k, n: 0, total: 0, weight: 0 };
        x.n += 1;
        x.total += b.tariff;
        x.weight += b.weight;
        m.set(k, x);
      });
      return [...m.values()].map((x) => ({ ...x, avg: x.total / x.n, avgW: x.weight / x.n }));
    };
    const cities = group((b) => b.city || title(b.office));
    const states = group((b) => b.state).sort((a, b) => b.n - a.n);
    const bands = BANDS.map(([lo, hi, label]) => {
      const inB = list.filter((b) => b.weight >= lo && b.weight <= hi);
      return { key: label, n: inB.length, avg: inB.length ? sum(inB, (b) => b.tariff) / inB.length : 0 };
    }).filter((b) => b.n);
    const services = group((b) => b.service).sort((a, b) => b.n - a.n);
    const priciest = [...list].sort((a, b) => b.tariff - a.tariff).slice(0, 5);
    // Shipping as % of the order, by order size.
    const sizeBands = [
      [0, 299, "Under ₹300"],
      [300, 599, "₹300–599"],
      [600, 999, "₹600–999"],
      [1000, Infinity, "₹1,000+"],
    ]
      .map(([lo, hi, key]) => {
        const xs = (linked || []).filter((x) => {
          const v = num(x.o["Total Amount"]);
          return v >= lo && v <= hi;
        });
        const sales = sum(xs, (x) => num(x.o["Total Amount"]));
        const ch = sum(xs, (x) => x.b.tariff);
        return { key, n: xs.length, pct: sales ? (ch / sales) * 100 : 0, avg: xs.length ? ch / xs.length : 0 };
      })
      .filter((x) => x.n);
    // Just over a slab line → paid the next slab.
    const over = list
      .map((b) => ({ b, line: slabLine(b.weight, isSpeed(b.service)) }))
      .filter((x) => x.line)
      .map((x) => {
        const lower = list.filter(
          (y) => y.service === x.b.service && y.weight > x.line - 250 && y.weight <= x.line && y.tariff > 0,
        );
        const lowAvg = lower.length ? sum(lower, (y) => y.tariff) / lower.length : 0;
        return { ...x, extra: lowAvg ? Math.max(0, x.b.tariff - lowAvg) : 0 };
      })
      .sort((a, b) => b.extra - a.extra);
    // Weekday pattern (parcels and charges).
    const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((key, i) => {
      const xs = list.filter((b) => new Date(b.ms).getDay() === i);
      return { key, n: xs.length, total: sum(xs, (b) => b.tariff) };
    });
    return { cities, states, bands, services, priciest, sizeBands, over, wd };
  }, [list, linked]);
  if (!list.length) return null;
  const cities = [...stats.cities]
    .sort((a, b) => (cityBy === "n" ? b.n - a.n : b.avg - a.avg))
    .slice(0, 10);
  return (
    <div className="pb-insights">
      {totals && totals.linkedN > 0 && (
        <Reveal i={1} className="pb-card pb-wide">
          <h3>
            <Percent size={15} aria-hidden="true" /> Shipping vs order value
          </h3>
          <div className="pb-grid6">
            <div>
              <span>Order value</span>
              <b>{inr(totals.sales)}</b>
              <small>{totals.linkedN} orders</small>
            </div>
            <div>
              <span>Post charges</span>
              <b>{inr(totals.lCharges)}</b>
              <small>{totals.shipPct.toFixed(1)}% of order value</small>
            </div>
            <div>
              <span>Delivery fees collected</span>
              <b>{inr(totals.fees)}</b>
              <small>{totals.lCharges ? Math.round((totals.fees / totals.lCharges) * 100) : 0}% of post charges</small>
            </div>
            <div className={totals.lCharges - totals.fees > 0 ? "bad" : "good"}>
              <span>{totals.lCharges - totals.fees > 0 ? "Shipping you paid" : "Shipping surplus"}</span>
              <b>{inr(Math.abs(totals.lCharges - totals.fees))}</b>
              <small>Post charges − fees</small>
            </div>
            <div>
              <span>Per book</span>
              <b>{totals.perBook ? inr2(Math.round(totals.perBook * 100) / 100) : "—"}</b>
              <small>{totals.books} books shipped</small>
            </div>
            <div>
              <span>COD parcels</span>
              <b>{list.length ? Math.round((totals.codN / list.length) * 100) : 0}%</b>
              <small>{totals.codN} of {list.length}</small>
            </div>
          </div>
          {stats.sizeBands.length > 0 && (
            <>
              <h4 className="pb-sub">Shipping % by order size</h4>
              <Bars
                rows={stats.sizeBands}
                value={(r) => r.pct}
                fmt={(v) => `${v.toFixed(1)}%`}
                sub={(r) => `${r.n} orders · avg ${inr(r.avg)}`}
              />
            </>
          )}
          {totals.linkedN < list.length && (
            <p className="pb-note">
              {list.length - totals.linkedN} parcel{list.length - totals.linkedN === 1 ? "" : "s"} not linked to an order (no matching
              Order ID), so not counted here.
            </p>
          )}
        </Reveal>
      )}
      <Reveal i={2} className="pb-card pb-wide">
        <h3>
          <TrendingUp size={15} aria-hidden="true" /> Month by month
        </h3>
        <MonthColumns list={allList || list} />
        <p className="pb-note">All saved bookings (not just this period).</p>
      </Reveal>
      <Reveal i={3} className="pb-card">
        <h3>
          <Lightbulb size={15} aria-hidden="true" /> Just over a weight slab
        </h3>
        {stats.over.length ? (
          <>
            <p className="pb-slab-sum">
              <b>{stats.over.length}</b> parcel{stats.over.length === 1 ? " was" : "s were"} ≤ 50 g over a slab line
              {sum(stats.over, (x) => x.extra) > 0 ? (
                <>
                  {" "}
                  — about <b>{inr(sum(stats.over, (x) => x.extra))}</b> extra
                </>
              ) : null}
              . Lighter packing could drop them a slab.
            </p>
            <ul className="pb-top">
              {stats.over.slice(0, 5).map((x) => (
                <li key={x.b.id}>
                  <span>
                    <b>{x.b.customer || x.b.id}</b>
                    <small>
                      {kg(x.b.weight)} · {Math.round(x.b.weight - x.line)} g over {kg(x.line)} · {x.b.service}
                    </small>
                  </span>
                  <b>{x.extra ? `+${inr(x.extra)}` : inr2(x.b.tariff)}</b>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="pb-note">No parcels just over a slab line. 👍</p>
        )}
      </Reveal>
      <Reveal i={4} className="pb-card">
        <h3>Busiest weekdays</h3>
        <Bars rows={stats.wd} value={(r) => r.n} fmt={(v) => String(v)} sub={(r) => inr(r.total)} />
      </Reveal>
      <Reveal i={5} className="pb-card">
        <h3>Charges per day</h3>
        <DailyColumns list={list} />
      </Reveal>
      <Reveal i={6} className="pb-card">
        <div className="pb-card-h">
          <h3>
            <MapPin size={15} aria-hidden="true" /> Top cities
          </h3>
          <div className="pb-seg sm" role="tablist" aria-label="Sort cities">
            {[
              ["n", "Most parcels"],
              ["avg", "Costliest"],
            ].map(([k, l]) => (
              <button key={k} type="button" role="tab" aria-selected={cityBy === k} className={cityBy === k ? "on" : ""} onClick={() => setCityBy(k)}>
                {l}
              </button>
            ))}
          </div>
        </div>
        <Bars
          rows={cities}
          value={(r) => (cityBy === "n" ? r.n : r.avg)}
          fmt={(v) => (cityBy === "n" ? String(v) : inr2(Math.round(v * 100) / 100))}
          sub={(r) => (cityBy === "n" ? `avg ${inr(r.avg)}` : `${r.n} parcel${r.n === 1 ? "" : "s"}`)}
        />
      </Reveal>
      <Reveal i={7} className="pb-card">
        <h3>
          <Scale size={15} aria-hidden="true" /> Weight vs charge
        </h3>
        <Bars rows={stats.bands} value={(r) => r.avg} fmt={(v) => inr2(Math.round(v * 100) / 100)} sub={(r) => `${r.n} parcels`} />
        <p className="pb-note">Average charge per parcel in each weight band.</p>
      </Reveal>
      <Reveal i={8} className="pb-card">
        <h3>Speed Post vs Business Parcel</h3>
        <div className="pb-svc">
          {stats.services.map((s) => (
            <div key={s.key} className={`pb-svc-i ${isSpeed(s.key) ? "sp" : "bp"}`}>
              <span className="pb-svc-name">
                {isSpeed(s.key) ? <Zap size={15} /> : <Package size={15} />} {s.key}
              </span>
              <b>{s.n}</b>
              <span>parcels · {Math.round((s.n / list.length) * 100)}%</span>
              <span>avg {inr2(Math.round(s.avg * 100) / 100)} · {kg(s.avgW)}</span>
              <span>{s.weight ? `${inr2(Math.round((s.total / s.weight) * 1000 * 100) / 100)} per kg` : "—"}</span>
            </div>
          ))}
        </div>
      </Reveal>
      <Reveal i={9} className="pb-card">
        <h3>States</h3>
        <Bars rows={stats.states.slice(0, 8)} value={(r) => r.n} fmt={(v) => String(v)} sub={(r) => inr(r.total)} />
      </Reveal>
      <Reveal i={10} className="pb-card">
        <h3>Costliest parcels</h3>
        <ul className="pb-top">
          {stats.priciest.map((b) => (
            <li key={b.id}>
              <span>
                <b>{b.customer || b.id}</b>
                <small>
                  {[b.city, kg(b.weight), b.service].filter(Boolean).join(" · ")}
                </small>
              </span>
              <b>{inr2(b.tariff)}</b>
            </li>
          ))}
        </ul>
      </Reveal>
    </div>
  );
}

// Fill city / state / customer from the order (or the PIN) for new rows.
const enrich = async (list, ordersById) => {
  const out = [];
  for (const b of list) {
    const o = ordersById.get(b.orderId);
    const x = { ...b };
    if (o) {
      x.city = x.city || title(o["City"]);
      x.state = x.state || title(o["State"]);
      x.customer = x.customer || title(o["Customer Name"]);
      x.pin = x.pin || String(o["Pincode"] || "").replace(/\D/g, "");
    }
    if ((!x.city || !x.state) && /^\d{6}$/.test(x.pin)) {
       
      const p = await lookupPincode(x.pin);
      if (p?.ok) {
        x.city = x.city || title(p.city);
        x.state = x.state || title(p.state);
      }
    }
    out.push(x);
  }
  return out;
};

// Header row of the "Post Bookings" tab (copied tab-separated → one per column).
const SHEET_HEADERS = [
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

const EMPTY_FORM = { id: "", date: "", service: "Speed Post", orderId: "", customer: "", pin: "", weight: "", tariff: "", cod: "" };

export default function PostBookingsPanel({ orders = [], showToast = () => {} }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [missing, setMissing] = useState(false);
  const [tabName, setTabName] = useState("Post Bookings");
  const [err, setErr] = useState("");
  const [q, setQ] = useState("");
  // Tab, period and service stay chosen (URL ?tab=&range=&svc= + this device).
  const [pq, setPq] = useStickyParams("mo_postbook_filters", { tab: "history", range: "30", svc: "all" });
  const view = pq.tab;
  const range = pq.range;
  const svc = pq.svc;
  const setView = (v) => setPq("tab", v);
  const setRange = (v) => setPq("range", v);
  const setSvc = (v) => setPq("svc", v);
  const [preview, setPreview] = useState(null); // { file, list, dupes }
  const [parsing, setParsing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [manual, setManual] = useState(null); // form state
  const fileRef = useRef(null);

  const ordersById = useMemo(() => new Map(orders.map((o) => [String(o["Order ID"] || "").trim(), o])), [orders]);

  // Cached copy (IndexedDB) shows at once; the sheet is re-read in the
  // background, then every 3 minutes while this page is open and visible.
  const lastFetch = useRef(0);
  const load = useCallback(async () => {
    setLoading(true);
    setErr("");
    lastFetch.current = Date.now();
    const j = await api("GET");
    if (j?.success) {
      setRows((j.rows || []).map(fromRow).filter((b) => b.id));
      setMissing(!!j.missing);
      if (j.tab) setTabName(j.tab);
      idbSet("postbookings", { rows: j.rows || [], missing: !!j.missing, tab: j.tab || "" });
    } else {
      setErr(j?.error === "unauthorized" ? "Unlock the console again to load bookings." : j?.error || "Couldn't load bookings.");
    }
    setLoading(false);
  }, []);
  useEffect(() => {
    let live = true;
    idbGet("postbookings").then((hit) => {
      if (!live || !hit?.data?.rows) return;
      setRows((cur) => (cur.length ? cur : hit.data.rows.map(fromRow).filter((b) => b.id)));
      if (hit.data.tab) setTabName(hit.data.tab);
    });
    load();
    const tick = () => {
      if (document.visibilityState === "visible" && Date.now() - lastFetch.current > 170000) load();
    };
    const iv = setInterval(tick, 180000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      live = false;
      clearInterval(iv);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [load]);

  const saved = useMemo(() => new Set(rows.map((b) => b.id)), [rows]);

  // Period start (and the same-length period before it, for comparisons).
  const period = useMemo(() => {
    const r = RANGES.find((x) => x[0] === range);
    if (r?.[2]) {
      const d = new Date(Date.now() - (r[2] - 1) * DAY);
      d.setHours(0, 0, 0, 0);
      const from = d.getTime();
      return { from, prevFrom: from - r[2] * DAY, label: `previous ${r[2]} days` };
    }
    if (range === "year") return { from: new Date(new Date().getFullYear(), 0, 1).getTime(), prevFrom: null };
    return { from: 0, prevFrom: null };
  }, [range]);
  const needle = q.trim().toLowerCase();
  const inRange = useMemo(
    () => rows.filter((b) => b.ms >= period.from && matchOf(b, svc, needle)).sort((a, b) => b.ms - a.ms),
    [rows, period, svc, needle],
  );
  const prevList = useMemo(
    () =>
      period.prevFrom == null
        ? null
        : rows.filter((b) => b.ms >= period.prevFrom && b.ms < period.from && matchOf(b, svc, needle)),
    [rows, period, svc, needle],
  );
  const filteredAll = useMemo(() => rows.filter((b) => matchOf(b, svc, needle)), [rows, svc, needle]);

  const totals = useMemo(() => calcTotals(inRange, ordersById), [inRange, ordersById]);
  const prev = useMemo(() => (prevList && prevList.length ? calcTotals(prevList, ordersById) : null), [prevList, ordersById]);

  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setParsing(true);
    // Let "Reading…" paint before the (blocking) xlsx parse starts.
    await new Promise((r) => setTimeout(r, 80));
    try {
      const parsed = await parseFile(file);
      if (!parsed.length) {
        showToast("No India Post tracking IDs found in that file.", "error");
        return;
      }
      const uniq = [...new Map(parsed.map((b) => [b.id, b])).values()];
      const list = await enrich(uniq, ordersById);
      setPreview({ file: file.name, list, dupes: list.filter((b) => saved.has(b.id)).length });
    } catch (x) {
      console.error(x);
      showToast("Couldn't read that file. Upload the India Post xlsx or a CSV.", "error");
    } finally {
      setParsing(false);
    }
  };

  // Saves in batches of 10 (one sheet write per row, so a big file in one
  // request would time out), with progress on the button.
  const [saveProg, setSaveProg] = useState(null); // { done, total }
  const saveRows = async (list, source) => {
    setSaving(true);
    const CH = 10;
    let added = 0;
    let skipped = 0;
    let failed = 0;
    let stopped = "";
    setSaveProg({ done: 0, total: list.length });
    try {
      for (let i = 0; i < list.length; i += CH) {
        const chunk = list.slice(i, i + CH);
         
        const j = await api("POST", { rows: chunk.map((b) => toRow(b, source)) });
        if (j?.missing) {
          setMissing(true);
          stopped = j.error;
          break;
        }
        if (j?.error === "unauthorized" || (!j?.success && !j?.added && !j?.failed?.length && !j?.skipped)) {
          stopped = j?.error === "unauthorized" ? "Unlock the console again, then save." : j?.error || "Couldn't reach the sheet";
          break;
        }
        const ids = new Set(j.addedIds || []);
        if (ids.size) setRows((prev) => [...prev, ...chunk.filter((b) => ids.has(b.id))]);
        added += j.added || 0;
        skipped += j.skipped || 0;
        failed += j.failed?.length || 0;
        setSaveProg({ done: Math.min(list.length, i + CH), total: list.length });
      }
      const left = list.length - added - skipped - failed;
      showToast(
        `${added} saved` +
          (skipped ? ` · ${skipped} already there` : "") +
          (failed ? ` · ${failed} failed` : "") +
          (stopped ? ` · stopped: ${stopped}${left > 0 ? ` (${left} not saved, upload again to finish)` : ""}` : ""),
        failed || stopped ? "error" : "success",
      );
      return !failed && !stopped;
    } finally {
      setSaving(false);
      setSaveProg(null);
    }
  };

  const previewNew = preview ? preview.list.filter((b) => !saved.has(b.id)) : [];

  const submitManual = async () => {
    const f = manual;
    const id = f.id.trim().toUpperCase();
    if (!/^[A-Z]{2}\d{9}[A-Z]{2}$/.test(id)) {
      showToast("Enter a valid tracking ID, e.g. EM123456789IN", "error");
      return;
    }
    if (!num(f.tariff)) {
      showToast("Enter the charge (₹, with GST)", "error");
      return;
    }
    const [b] = await enrich(
      [
        {
          id,
          ms: f.date ? toMs(f.date) || Date.now() : Date.now(),
          service: f.service,
          orderId: f.orderId.trim(),
          customer: title(f.customer),
          pin: f.pin.replace(/\D/g, ""),
          office: "",
          city: "",
          state: "",
          weight: num(f.weight),
          tariff: num(f.tariff),
          base: Math.round((num(f.tariff) / 1.18) * 100) / 100,
          cod: num(f.cod),
          td: "",
        },
      ],
      ordersById,
    );
    if (await saveRows([b], "manual")) setManual(null);
  };
  const fillFromOrder = (oid) => {
    const o = ordersById.get(oid.trim());
    if (!o) return;
    setManual((m) => ({
      ...m,
      customer: m.customer || title(o["Customer Name"]),
      pin: m.pin || String(o["Pincode"] || "").replace(/\D/g, ""),
      id: m.id || String(o["Shipping ID"] || "").trim().toUpperCase(),
      weight: m.weight || String(o["Weight(gm)"] || "").replace(/[^\d.]/g, ""),
      cod: m.cod || (/cod|cash/i.test(String(o["Payment Type"] || "")) ? String(o["COD Collectible"] || "") : ""),
      service: serviceFromId(m.id || String(o["Shipping ID"] || "")) || m.service,
    }));
  };

  return (
    <div className="pb-page">
      <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" hidden onChange={onFile} />

      {/* Top: page tabs + actions */}
      <Reveal as="div" className="pb-topbar">
        <Seg
          id="pb-view"
          className="pb-viewtabs"
          label="View"
          value={view}
          onChange={setView}
          items={[
            ["history", "History"],
            ["insights", "Insights"],
          ]}
        />
        <div className="pb-actions">
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            className="pb-btn primary"
            onClick={() => fileRef.current?.click()}
            disabled={parsing}
          >
            {parsing ? <Spin /> : <Upload size={16} />}
            {parsing ? "Reading…" : "Upload xlsx / CSV"}
          </motion.button>
          <motion.button
            whileTap={{ scale: 0.97 }}
            type="button"
            className="pb-btn"
            onClick={() => setManual({ ...EMPTY_FORM, date: stamp(Date.now()).slice(0, 10) })}
          >
            <Plus size={16} /> Add one
          </motion.button>
          <motion.button whileTap={{ scale: 0.92 }} type="button" className="pb-icon-btn" aria-label="Refresh" onClick={load} disabled={loading}>
            <span className={loading ? "am-spin" : "am-ic"}>
              <RefreshCw size={16} />
            </span>
          </motion.button>
        </div>
      </Reveal>

      {missing && (
        <div className="pb-alert">
          <AlertTriangle size={18} aria-hidden="true" />
          <div>
            <b>One-time setup:</b> add a tab named <b>{tabName}</b> to the orders Google Sheet, with this first row:
            <code>{SHEET_HEADERS.join(", ")}</code>
            <button
              type="button"
              className="pb-btn pb-copy"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(SHEET_HEADERS.join("\t"));
                  showToast("Headers copied. Paste into cell A1 of the new tab.", "success");
                } catch {
                  showToast("Couldn't copy. Select the line above instead.", "error");
                }
              }}
            >
              Copy headers
            </button>
            Then tap refresh.
          </div>
        </div>
      )}
      {err && <div className="pb-alert err">{err}</div>}

      {/* Filters */}
      <Reveal as="div" i={1} className="pb-filters">
        <Seg id="pb-range" label="Period" value={range} onChange={setRange} items={RANGES.map(([k, l]) => [k, l])} />
        <Seg
          id="pb-svc"
          label="Service"
          value={svc}
          onChange={setSvc}
          items={[
            ["all", "All"],
            ["sp", "Speed"],
            ["bp", "Business"],
          ]}
        />
      </Reveal>

      {/* Hero */}
      <Reveal i={2} className="pb-hero" aria-label="Summary" aria-busy={loading && !rows.length}>
        <div className="pb-hero-main">
          <span>Booking charges</span>
          {loading && !rows.length ? (
            <Skel w={200} h={34} r={10} style={{ margin: "6px 0" }} />
          ) : (
            <b>
              <CountUp value={Math.round(totals.total * 100) / 100} format={(v) => inr2(Math.round(v * 100) / 100)} />
            </b>
          )}
          <small>
            {totals.n} parcel{totals.n === 1 ? "" : "s"} · {totals.days} booking day{totals.days === 1 ? "" : "s"} · GST{" "}
            {inr(totals.gst)}
          </small>
          {prev && (
            <small className="pb-hero-prev">
              <Delta cur={totals.total} prev={prev.total} label={`vs ${period.label}`} good="none" /> ({inr(prev.total)},{" "}
              {prev.n} parcels)
            </small>
          )}
        </div>
        <div className={`pb-tiles pb-tiles6${loading && !rows.length ? " pb-tiles-skel" : ""}`}>
          <div className="pb-tile">
            <IndianRupee size={15} aria-hidden="true" />
            <b><CountUp value={totals.avg} format={(v) => inr2(Math.round(v * 100) / 100)} /></b>
            <span>Avg per parcel</span>
            <Delta cur={totals.avg} prev={prev?.avg} />
          </div>
          <div className="pb-tile">
            <Scale size={15} aria-hidden="true" />
            <b><CountUp value={totals.avgW} format={(v) => kg(v)} /></b>
            <span>Avg weight</span>
            <Delta cur={totals.avgW} prev={prev?.avgW} good="none" />
          </div>
          <div className="pb-tile">
            <Package size={15} aria-hidden="true" />
            <b><CountUp value={totals.perKg} format={(v) => inr(v)} /></b>
            <span>Per kg</span>
            <Delta cur={totals.perKg} prev={prev?.perKg} />
          </div>
          <div className="pb-tile">
            <BookOpen size={15} aria-hidden="true" />
            <b>{totals.perBook ? <CountUp value={totals.perBook} format={(v) => inr2(Math.round(v * 100) / 100)} /> : "—"}</b>
            <span>Per book</span>
            <Delta cur={totals.perBook} prev={prev?.perBook} />
          </div>
          <div className="pb-tile">
            <Percent size={15} aria-hidden="true" />
            <b>{totals.sales ? <CountUp value={totals.shipPct} format={(v) => `${v.toFixed(1)}%`} /> : "—"}</b>
            <span>Of order value</span>
            <Delta cur={totals.shipPct} prev={prev?.shipPct} />
          </div>
          <div className="pb-tile">
            <CalendarDays size={15} aria-hidden="true" />
            <b><CountUp value={totals.perDay} format={(v) => v.toFixed(1)} /></b>
            <span>Parcels / day</span>
            <Delta cur={totals.perDay} prev={prev?.perDay} good="up" />
          </div>
        </div>
      </Reveal>

      {/* Search */}
      <Reveal as="div" i={3} className="pb-viewbar">
        <label className="pb-search">
          <Search size={15} aria-hidden="true" />
          <input type="search" placeholder="Name, city, PIN, tracking ID" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search bookings" />
        </label>
      </Reveal>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={loading && !rows.length ? "skel" : view}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          {loading && !rows.length ? (
            <div className="pb-skel-list" aria-busy="true" aria-label="Loading bookings">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="pb-skel-row">
                  <Skel w={44} h={44} r={22} />
                  <div>
                    <Skel w="55%" h={14} />
                    <Skel w="35%" h={11} style={{ marginTop: 8 }} />
                  </div>
                  <Skel w={56} h={16} />
                </div>
              ))}
            </div>
          ) : view === "history" ? (
            <History
              list={inRange}
              ordersById={ordersById}
              emptyText={rows.length ? "No bookings match these filters." : "No bookings yet. Upload today's India Post export to start."}
            />
          ) : inRange.length ? (
            <Insights list={inRange} totals={totals} allList={filteredAll} />
          ) : (
            <div className="pb-empty">No bookings in this period.</div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Upload preview */}
      {preview && (
        <AdminSheet
          title="Check before saving"
          onClose={() => !saving && setPreview(null)}
          footer={
            <>
              <button type="button" className="pb-btn" onClick={() => setPreview(null)} disabled={saving}>
                Cancel
              </button>
              <button
                type="button"
                className="pb-btn primary"
                disabled={saving || !previewNew.length}
                onClick={async () => {
                  if (await saveRows(previewNew, preview.file)) setPreview(null);
                }}
              >
                {saving ? <Spin /> : null}
                {saving && saveProg
                  ? `Saving ${saveProg.done} / ${saveProg.total}…`
                  : previewNew.length
                    ? `Save ${previewNew.length} booking${previewNew.length === 1 ? "" : "s"}`
                    : "All already saved"}
              </button>
            </>
          }
        >
          <div className="pb-prev-sum">
            <div>
              <span>Total charges</span>
              <b>{inr2(Math.round(sum(preview.list, (b) => b.tariff) * 100) / 100)}</b>
            </div>
            <div>
              <span>Parcels</span>
              <b>{preview.list.length}</b>
            </div>
            <div>
              <span>Weight</span>
              <b>{kg(sum(preview.list, (b) => b.weight))}</b>
            </div>
          </div>
          <p className="pb-note">
            {preview.file}
            {preview.dupes ? ` · ${preview.dupes} already saved (skipped)` : ""}
            {preview.list.some((b) => b.orderId && !ordersById.has(b.orderId))
              ? ` · ${preview.list.filter((b) => b.orderId && !ordersById.has(b.orderId)).length} not matched to an order`
              : ""}
          </p>
          <History list={[...preview.list].sort((a, b) => b.ms - a.ms)} ordersById={ordersById} emptyText="" />
        </AdminSheet>
      )}

      {/* Manual add */}
      {manual && (
        <AdminSheet
          title="Add a booking"
          onClose={() => !saving && setManual(null)}
          footer={
            <>
              <button type="button" className="pb-btn" onClick={() => setManual(null)} disabled={saving}>
                Cancel
              </button>
              <button type="button" className="pb-btn primary" onClick={submitManual} disabled={saving}>
                {saving ? <Spin /> : null} Save booking
              </button>
            </>
          }
        >
          <div className="pb-form">
            <label>
              <span>Order ID (fills the rest)</span>
              <input
                value={manual.orderId}
                onChange={(e) => setManual({ ...manual, orderId: e.target.value })}
                onBlur={(e) => fillFromOrder(e.target.value)}
                placeholder="ORD…"
              />
            </label>
            <label>
              <span>Tracking ID *</span>
              <input
                value={manual.id}
                onChange={(e) => {
                  const id = e.target.value.toUpperCase();
                  setManual({ ...manual, id, service: serviceFromId(id) || manual.service });
                }}
                placeholder="EM123456789IN"
                autoCapitalize="characters"
              />
            </label>
            <div className="pb-form-2">
              <label>
                <span>Date</span>
                <input type="date" value={manual.date} onChange={(e) => setManual({ ...manual, date: e.target.value })} />
              </label>
              <label>
                <span>Service</span>
                <select value={manual.service} onChange={(e) => setManual({ ...manual, service: e.target.value })}>
                  <option>Speed Post</option>
                  <option>Business Parcel</option>
                </select>
              </label>
            </div>
            <label>
              <span>Customer</span>
              <input value={manual.customer} onChange={(e) => setManual({ ...manual, customer: e.target.value })} />
            </label>
            <div className="pb-form-2">
              <label>
                <span>PIN</span>
                <input inputMode="numeric" maxLength={6} value={manual.pin} onChange={(e) => setManual({ ...manual, pin: e.target.value })} />
              </label>
              <label>
                <span>Weight (g)</span>
                <input inputMode="numeric" value={manual.weight} onChange={(e) => setManual({ ...manual, weight: e.target.value })} />
              </label>
            </div>
            <div className="pb-form-2">
              <label>
                <span>Charge ₹ (with GST) *</span>
                <input inputMode="decimal" value={manual.tariff} onChange={(e) => setManual({ ...manual, tariff: e.target.value })} />
              </label>
              <label>
                <span>COD value ₹</span>
                <input inputMode="decimal" value={manual.cod} onChange={(e) => setManual({ ...manual, cod: e.target.value })} />
              </label>
            </div>
          </div>
        </AdminSheet>
      )}
    </div>
  );
}
