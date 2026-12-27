"use client";

// Manage-orders → Collections (?view=collections).
// Money by order status for a date range (default: this month):
//   • total sales, split into delivered and yet to be delivered
//   • estimated COD receivable, split in two: delivered (India Post took the
//     cash and owes it to us; "Money received" orders are already settled) and
//     undelivered (cash still to be collected at the door)
//   • COD on the way — not shipped / with India Post
//   • totals and averages per status and per payment type
//   • cheques received from India Post (saved to the "Cheques" sheet tab)
// Orders come from the console (already loaded); nothing here edits orders.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Plus,
  RefreshCw,
  Trash2,
  ClipboardPaste,
  AlertTriangle,
  Wallet,
  Truck,
  Package,
  CheckCircle2,
  Banknote,
  ChevronDown,
  Clock,
} from "lucide-react";
import { ADMIN_CODE_KEY } from "@/lib/adminCode";
import { idbGet, idbSet } from "@/lib/idbCache";
import { parseSheetTime } from "@/lib/sheetTime";
import AdminSheet from "./AdminSheet";
import { motion } from "framer-motion";
import { Spin, CountUp, Reveal, Seg, Skel, useStickyParams } from "./adminMotion";
import "./PostBookingsPanel.css";
import "./CollectionsPanel.css";

const DAY = 864e5;
// Older orders were never moved to "Money received" consistently, so this page
// only counts orders placed on or after 1 Sep 2026.
const SINCE = new Date(2026, 8, 1).getTime();
const num = (v) => {
  const n = parseFloat(String(v ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const inr = (n) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
const pad = (n) => String(n).padStart(2, "0");
const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromYmd = (s) => {
  const m = String(s || "").replace(/^'/, "").match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return new Date(+m[1], +m[2] - 1, +m[3]).getTime();
  const t = parseSheetTime(s);
  return t || 0;
};
const fmtDay = (ms) => new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const pct = (a, b) => (b > 0 ? Math.round((a / b) * 100) : 0);

const PRESETS = [
  ["month", "This month"],
  ["last", "Last month"],
  ["30", "30 days"],
  ["year", "This year"],
  ["all", "All time"],
  ["custom", "Custom"],
];
const rangeFor = (k, from, to) => {
  const now = new Date();
  const start = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  if (k === "last") {
    const a = new Date(now.getFullYear(), now.getMonth() - 1, 1).getTime();
    const b = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
    return { from: a, to: b };
  }
  if (k === "30") return { from: start(now) - 29 * DAY, to: start(now) + DAY };
  if (k === "year") return { from: new Date(now.getFullYear(), 0, 1).getTime(), to: start(now) + DAY };
  if (k === "all") return { from: 0, to: Infinity };
  if (k === "custom" && from) {
    const a = fromYmd(from);
    const b = to ? fromYmd(to) + DAY : start(now) + DAY;
    return { from: a, to: Math.max(b, a + DAY) };
  }
  return { from: new Date(now.getFullYear(), now.getMonth(), 1).getTime(), to: start(now) + DAY };
};

// Status → pipeline stage (order of the rows, and the COD pipeline).
const STAGES = [
  { key: "new", label: "Not shipped yet", match: /pending|processing|on\s*hold|confirm/i, tone: "sl" },
  { key: "transit", label: "In transit", match: /in\s*transit|shipped|booked/i, tone: "bl" },
  { key: "ofd", label: "Out for delivery", match: /out\s*for\s*delivery/i, tone: "vi" },
  { key: "delivered", label: "Delivered", match: /^delivered/i, tone: "or" },
  { key: "money", label: "Money received", match: /money\s*received|paid/i, tone: "gr" },
  { key: "cancel", label: "Cancelled", match: /cancel/i, tone: "rd" },
  { key: "refund", label: "Refunds", match: /refund|return/i, tone: "rd" },
];
const stageOf = (s) => STAGES.find((x) => x.match.test(String(s || "").trim()))?.key || "new";
const payOf = (s) => {
  const t = String(s || "");
  if (/advance/i.test(t)) return "adv";
  if (/cash\s*on\s*delivery|\bcod\b/i.test(t)) return "cod";
  return "pre";
};
const PAY = {
  pre: { label: "Prepaid (UPI)", short: "Prepaid" },
  cod: { label: "Cash on delivery", short: "COD" },
  adv: { label: "₹99 advance + COD", short: "₹99 + COD" },
};

// One order → money facts.
const money = (o) => {
  const stage = stageOf(o["Order Status"] || o.status);
  const pay = payOf(o["Payment Type"]);
  const total = num(o["Total Amount"]);
  const advance = pay === "adv" ? num(o["Advance Amount"]) || 99 : 0;
  const cod = pay === "pre" ? 0 : num(o["COD Collectible"]) || Math.max(0, total - advance);
  const dead = stage === "cancel" || stage === "refund";
  const delivered = stage === "money" || stage === "delivered";
  // Paid to us before delivery: the whole order, or the ₹99 advance.
  const paid = dead ? 0 : pay === "pre" ? total : advance;
  // Delivered: India Post has the cash and owes it to us. "Money received"
  // means that cash has reached us.
  const receivable = stage === "delivered" ? cod : 0;
  const settled = stage === "money" ? cod : 0;
  const pending = dead || delivered ? 0 : cod; // cash not collected yet
  return {
    id: String(o["Order ID"] || ""),
    name: String(o["Customer Name"] || "").trim() || "—",
    status: String(o["Order Status"] || o.status || "Pending").trim(),
    ms: parseSheetTime(o["Timestamp"]) || 0,
    stage,
    pay,
    total,
    advance,
    cod,
    dead,
    delivered,
    paid,
    receivable,
    settled,
    pending,
    refund: num(o["Refund Amount"]),
  };
};

const adminCode = () => {
  try {
    return localStorage.getItem(ADMIN_CODE_KEY) || sessionStorage.getItem(ADMIN_CODE_KEY) || "";
  } catch {
    return "";
  }
};
// "05/12/2026", "5-12-26", "2026-12-05" → "2026-12-05" ("" when unreadable).
const toYmd = (t) => {
  const v = String(t || "").trim();
  let m = v.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return `${m[1]}-${pad(+m[2])}-${pad(+m[3])}`;
  m = v.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})/);
  if (m) {
    const y = m[3].length === 2 ? `20${m[3]}` : m[3];
    return `${y}-${pad(+m[2])}-${pad(+m[1])}`;
  }
  return "";
};
// Pasted lines (tab or comma separated): date, amount, cheque no, bank, note.
const parsePasted = (text) =>
  String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split(/\t|,(?=(?:[^"]*"[^"]*")*[^"]*$)/).map((x) => x.replace(/^"|"$/g, "").trim()))
    .filter((c) => toYmd(c[0]) && num(c[1]) > 0)
    .map((c) => {
      const withCover = toYmd(c[4]) && toYmd(c[5]);
      return {
        date: toYmd(c[0]),
        amount: String(num(c[1])),
        number: c[2] || "",
        bank: c[3] || "",
        coversFrom: withCover ? toYmd(c[4]) : "",
        coversTo: withCover ? toYmd(c[5]) : "",
        note: (withCover ? c[6] : c[4]) || "",
        from: "India Post",
      };
    });
const blankRow = (date) => ({ date, amount: "", number: "", bank: "", note: "", from: "India Post", coversFrom: "", coversTo: "" });

const CHEQUE_HEADERS = [
  "Cheque ID",
  "Received On",
  "Amount",
  "Cheque No",
  "Bank",
  "From",
  "Note",
  "Added At",
  "Covers From",
  "Covers To",
];
const EMPTY_CHEQUE = { date: "", amount: "", number: "", bank: "", from: "India Post", note: "", coversFrom: "", coversTo: "" };
// Sheet row → cheque. cf / ct: the order dates it pays for (0 = not given).
const toCheque = (c) => ({
  id: c["Cheque ID"],
  ms: fromYmd(c["Received On"]),
  amount: num(c["Amount"]),
  number: c["Cheque No"],
  bank: c["Bank"],
  from: c["From"],
  note: c["Note"],
  cf: c["Covers From"] ? fromYmd(c["Covers From"]) : 0,
  ct: c["Covers To"] ? fromYmd(c["Covers To"]) : 0,
});
const fmtShort = (ms) => new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

function StatusRow({ s, open, onToggle }) {
  return (
    <li className={`co-st${open ? " open" : ""}`}>
      <button type="button" className="co-st-btn" onClick={onToggle} aria-expanded={open}>
        <span className={`co-dot ${s.tone}`} aria-hidden="true" />
        <span className="co-st-name">
          <b>{s.label}</b>
          <small>
            {s.n} order{s.n === 1 ? "" : "s"} · avg {inr(s.n ? s.value / s.n : 0)}
          </small>
        </span>
        <span className="co-st-num">
          <b>{inr(s.value)}</b>
          <small>
            {s.receivable > 0 ? (
              <em className="due">{inr(s.receivable)} COD to receive</em>
            ) : s.pending > 0 ? (
              `${inr(s.pending)} COD on delivery`
            ) : s.paid > 0 ? (
              `${inr(s.paid + s.settled)} paid`
            ) : (
              "—"
            )}
          </small>
        </span>
        <ChevronDown size={16} className="co-chev" aria-hidden="true" />
      </button>
      {open && (
        <div className="co-st-more">
          <div className="co-st-grid">
            <span>
              Already paid<b>{inr(s.paid + s.settled)}</b>
            </span>
            <span>
              {s.receivable > 0 ? "COD to receive" : "COD on delivery"}
              <b>{inr(s.receivable || s.pending)}</b>
            </span>
            <span>
              Prepaid<b>{s.byPay.pre}</b>
            </span>
            <span>
              COD<b>{s.byPay.cod}</b>
            </span>
            <span>
              ₹99 + COD<b>{s.byPay.adv}</b>
            </span>
          </div>
          <ul className="co-orders">
            {s.items.slice(0, 40).map((m) => (
              <li key={m.id}>
                <span>
                  <b>{m.name}</b>
                  <small>
                    {m.id} · {m.ms ? fmtDay(m.ms) : "—"} · {PAY[m.pay].short}
                    {m.status.toLowerCase() !== s.label.toLowerCase() ? ` · ${m.status}` : ""}
                  </small>
                </span>
                <span className="co-o-amt">
                  <b>{inr(m.total)}</b>
                  {m.receivable + m.pending > 0 && (
                    <small className={m.receivable ? "due" : ""}>{inr(m.receivable || m.pending)} COD</small>
                  )}
                </span>
              </li>
            ))}
            {s.items.length > 40 && <li className="co-more">+ {s.items.length - 40} more</li>}
          </ul>
        </div>
      )}
    </li>
  );
}

export default function CollectionsPanel({ orders = [], showToast = () => {} }) {
  // Range stays chosen: ?range=custom&from=…&to=… in the URL + this device.
  const [rq, setRq, setRqAll] = useStickyParams("mo_collections_range", { range: "month", from: "", to: "" });
  const preset = rq.range;
  const from = rq.from;
  const to = rq.to;
  const setPreset = (v) => setRq("range", v);
  const setFrom = (v) => setRq("from", v);
  const setTo = (v) => setRq("to", v);
  const [openStage, setOpenStage] = useState("");
  const [cheques, setCheques] = useState([]);
  const [chqLoading, setChqLoading] = useState(true);
  const [chqMissing, setChqMissing] = useState(false);
  const [chqErr, setChqErr] = useState("");
  const [form, setForm] = useState(null);
  const [mode, setMode] = useState("one"); // one | many
  const [bulk, setBulk] = useState([]);
  const [paste, setPaste] = useState("");
  const [saving, setSaving] = useState(false);

  // Cheques: cached copy (IndexedDB) first, then the sheet; re-read every
  // 3 minutes while the page is open and visible.
  const lastFetch = useRef(0);
  const loadCheques = useCallback(async () => {
    setChqLoading(true);
    setChqErr("");
    lastFetch.current = Date.now();
    try {
      const r = await fetch("/api/admin/cheques", { headers: { "x-admin-code": adminCode() }, cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (j?.success) {
        setChqMissing(!!j.missing);
        setCheques((j.rows || []).map(toCheque));
        idbSet("cheques", { rows: j.rows || [], missing: !!j.missing });
      } else {
        setChqErr(j?.error === "unauthorized" ? "Unlock the console again to load cheques." : j?.error || "Couldn't load cheques.");
      }
    } finally {
      setChqLoading(false);
    }
  }, []);
  useEffect(() => {
    let live = true;
    idbGet("cheques").then((hit) => {
      if (!live || !hit?.data?.rows) return;
      setCheques((cur) => (cur.length ? cur : hit.data.rows.map(toCheque)));
    });
    loadCheques();
    const tick = () => {
      if (document.visibilityState === "visible" && Date.now() - lastFetch.current > 170000) loadCheques();
    };
    const iv = setInterval(tick, 180000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      live = false;
      clearInterval(iv);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [loadCheques]);

  const range = useMemo(() => rangeFor(preset, from, to), [preset, from, to]);
  const rangeText = useMemo(() => {
    const end = Math.min(range.to, Date.now()) - 1;
    return `${fmtDay(Math.max(range.from, SINCE))} – ${fmtDay(end)}`;
  }, [preset, range]);

  const all = useMemo(() => orders.map(money).filter((m) => m.id && m.ms >= SINCE), [orders]);
  const list = useMemo(() => all.filter((m) => m.ms >= range.from && m.ms < range.to), [all, range]);

  const sum = (arr, f) => arr.reduce((a, b) => a + (f(b) || 0), 0);
  const stats = useMemo(() => {
    const live = list.filter((m) => !m.dead);
    const sales = sum(live, (m) => m.total);
    const pending = sum(live, (m) => m.pending);
    const done = live.filter((m) => m.delivered);
    const deliveredValue = sum(done, (m) => m.total);
    const owed = done.filter((m) => m.receivable > 0);
    const receivable = sum(owed, (m) => m.receivable);
    const part = (xs) => ({ n: xs.length, amt: sum(xs, (m) => m.pending) });
    const pipeline = {
      money: { n: owed.length, amt: receivable },
      post: part(live.filter((m) => (m.stage === "transit" || m.stage === "ofd") && m.pending > 0)),
      new: part(live.filter((m) => m.stage === "new" && m.pending > 0)),
    };
    const statuses = STAGES.map((st) => {
      const items = list.filter((m) => m.stage === st.key).sort((a, b) => b.ms - a.ms);
      return {
        ...st,
        items,
        n: items.length,
        value: sum(items, (m) => m.total),
        paid: sum(items, (m) => m.paid),
        receivable: sum(items, (m) => m.receivable),
        settled: sum(items, (m) => m.settled),
        pending: sum(items, (m) => m.pending),
        byPay: {
          pre: items.filter((m) => m.pay === "pre").length,
          cod: items.filter((m) => m.pay === "cod").length,
          adv: items.filter((m) => m.pay === "adv").length,
        },
      };
    }).filter((s) => s.n);
    const pays = ["pre", "cod", "adv"].map((k) => {
      const xs = live.filter((m) => m.pay === k);
      return {
        key: k,
        n: xs.length,
        value: sum(xs, (m) => m.total),
        delivered: sum(xs.filter((m) => m.delivered), (m) => m.total),
        receivable: sum(xs, (m) => m.receivable),
        pending: sum(xs, (m) => m.pending),
        advance: sum(xs, (m) => m.advance),
      };
    });
    const dead = list.filter((m) => m.dead);
    return {
      n: list.length,
      live: live.length,
      sales,
      pending,
      delivered: deliveredValue,
      deliveredN: done.length,
      receivable,
      receivableN: owed.length,
      settled: sum(done, (m) => m.settled),
      prepaidIn: sum(done.filter((m) => m.pay === "pre"), (m) => m.total),
      advIn: sum(done, (m) => m.advance),
      pipeline,
      statuses,
      pays,
      cancelN: dead.filter((m) => m.stage === "cancel").length,
      cancelValue: sum(dead.filter((m) => m.stage === "cancel"), (m) => m.total),
      refunds: sum(list, (m) => m.refund),
      aov: live.length ? sales / live.length : 0,
    };
  }, [list]);

  // A cheque belongs to the period its order dates overlap ("Covers"), or the
  // day it arrived when no dates were given. Expected = COD of delivered orders
  // placed in those dates.
  const chqInRange = useMemo(
    () =>
      cheques
        .filter((c) =>
          c.cf && c.ct ? c.cf < range.to && c.ct + DAY > range.from : c.ms >= range.from && c.ms < range.to,
        )
        .map((c) => {
          if (!(c.cf && c.ct)) return c;
          return c;
        })
        .sort((a, b) => (b.ct || b.ms) - (a.ct || a.ms)),
    [cheques, range],
  );
  const chqTotal = chqInRange.reduce((a, c) => a + c.amount, 0);
  // Cheques are only recorded for now — not set against the COD collected.

  const postCheques = async (list) => {
    const r = await fetch("/api/admin/cheques", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-code": adminCode() },
      body: JSON.stringify({ cheques: list }),
    });
    const j = await r.json().catch(() => ({}));
    if (j?.missing) setChqMissing(true);
    const got = (j?.cheques || []).map(toCheque);
    if (got.length) setCheques((prev) => [...prev, ...got]);
    return { j, got };
  };
  const saveCheque = async () => {
    const list = mode === "one" ? [form] : bulk.filter((c) => num(c.amount) > 0);
    if (list.some((c) => (c.coversFrom && !c.coversTo) || (!c.coversFrom && c.coversTo))) {
      showToast("Fill both order dates (from and to), or leave both empty", "error");
      return;
    }
    if (!list.length || list.some((c) => !(num(c.amount) > 0) || !c.date)) {
      showToast(mode === "one" ? "Enter the date and amount" : "Every row needs a date and amount", "error");
      return;
    }
    setSaving(true);
    try {
      const { j, got } = await postCheques(list);
      const total = got.reduce((a, c) => a + c.amount, 0);
      if (got.length) {
        showToast(
          `${got.length} cheque${got.length === 1 ? "" : "s"} saved · ${inr(total)}` +
            (j.skipped ? ` · ${j.skipped} already there` : "") +
            (j.problems?.length ? ` · ${j.problems.length} not saved` : ""),
          j.problems?.length ? "error" : "success",
        );
      } else {
        showToast(j?.error || (j?.skipped ? "Already saved" : "Couldn't save"), "error");
      }
      if (got.length && !j.problems?.length) {
        setForm(null);
        setBulk([]);
        setPaste("");
      }
    } finally {
      setSaving(false);
    }
  };
  const openAdd = () => {
    const today = ymd(new Date());
    setMode("one");
    setForm({ ...EMPTY_CHEQUE, date: today });
    setBulk([blankRow(today), blankRow(today), blankRow(today)]);
    setPaste("");
  };
  const bulkSet = (i, k, v) => setBulk((rows) => rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const bulkValid = bulk.filter((c) => num(c.amount) > 0 && c.date);

  const p = stats.pipeline;
  const deliveredPct = pct(stats.delivered, stats.sales);
  const yetValue = stats.sales - stats.delivered;
  const yetN = stats.live - stats.deliveredN;
  const codTotal = stats.receivable + stats.pending;
  const codPct = pct(stats.receivable, codTotal);
  const pendingN = p.post.n + p.new.n;
  const pipeTotal = p.new.amt + p.post.amt + p.money.amt;

  return (
    <div className="pb-page co-page">
      {/* Date range */}
      <Reveal as="div" className="co-range">
        <div className="pb-filters">
          <Seg
            id="co-range"
            label="Date range"
            value={preset}
            items={PRESETS}
            onChange={(k) => {
              if (k === "custom" && !from) {
                const d = new Date();
                setRqAll({ range: k, from: ymd(new Date(d.getFullYear(), d.getMonth(), 1)), to: ymd(d) });
              } else setPreset(k);
            }}
          />
        </div>
        {preset === "custom" && (
          <motion.div className="co-dates" initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} transition={{ duration: 0.22 }}>
            <label>
              <span>From</span>
              <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label>
              <span>To</span>
              <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
            </label>
          </motion.div>
        )}
        <p className="co-range-txt">
          <Clock size={13} aria-hidden="true" /> Orders placed {rangeText} · {stats.n} order{stats.n === 1 ? "" : "s"}
          {range.from < SINCE && <em className="co-since"> · counting from 1 Sep 2026</em>}
        </p>
      </Reveal>

      {/* Hero */}
      <Reveal i={1} className="pb-hero" aria-label="Money summary">
        <div className="pb-hero-main co-hero-main">
          <span>Total sales</span>
          <b><CountUp value={stats.sales} format={inr} /></b>
          <small>
            {stats.live} live order{stats.live === 1 ? "" : "s"} · avg {inr(stats.aov)}
          </small>
        </div>
        <div className="co-split" role="img" aria-label={`${inr(stats.delivered)} delivered, ${inr(yetValue)} yet to be delivered`}>
          <motion.span className="in" initial={{ width: 0 }} animate={{ width: `${deliveredPct}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
        </div>
        <div className="co-split-l">
          <div>
            <span><i className="in" /> Delivered</span>
            <b className="in"><CountUp value={stats.delivered} format={inr} /></b>
            <small>
              {stats.deliveredN} order{stats.deliveredN === 1 ? "" : "s"} · {deliveredPct}%
            </small>
          </div>
          <div className="yet">
            <span><i /> Yet to be delivered</span>
            <b><CountUp value={yetValue} format={inr} /></b>
            <small>
              {yetN} order{yetN === 1 ? "" : "s"} · {stats.sales > 0 ? 100 - deliveredPct : 0}%
            </small>
          </div>
        </div>
        <div className="co-recv">
          <div className="co-recv-h">
            <b>Estimated COD receivable</b>
            <b><CountUp value={codTotal} format={inr} /></b>
          </div>
          <div className="co-split cod" role="img" aria-label={`${inr(stats.receivable)} COD from delivered orders, ${inr(stats.pending)} from orders not delivered yet`}>
            <motion.span className="in" initial={{ width: 0 }} animate={{ width: `${codPct}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1], delay: 0.1 }} />
          </div>
          <div className="co-split-l cod">
            <div>
              <span><i className="in" /> From delivered</span>
              <b className="in"><CountUp value={stats.receivable} format={inr} /></b>
              <small>
                {stats.receivableN} order{stats.receivableN === 1 ? "" : "s"} · {codPct}%
              </small>
            </div>
            <div className="yet">
              <span><i /> From undelivered</span>
              <b><CountUp value={stats.pending} format={inr} /></b>
              <small>
                {pendingN} order{pendingN === 1 ? "" : "s"} · {codTotal > 0 ? 100 - codPct : 0}%
              </small>
            </div>
          </div>
          <small className="co-recv-note">
            Before cheques
            {stats.settled > 0 ? ` · ${inr(stats.settled)} more already marked Money received` : ""}
          </small>
        </div>
        <div className="pb-tiles co-tiles3">
          <div className="pb-tile">
            <Wallet size={15} aria-hidden="true" />
            <b><CountUp value={stats.prepaidIn} format={inr} /></b>
            <span>Prepaid, delivered</span>
          </div>
          <div className="pb-tile">
            <Banknote size={15} aria-hidden="true" />
            <b><CountUp value={stats.advIn} format={inr} /></b>
            <span>₹99 advances, delivered</span>
          </div>
          <div className="pb-tile">
            <Banknote size={15} aria-hidden="true" />
            <b><CountUp value={chqTotal} format={inr} /></b>
            <span>Cheques in period</span>
          </div>
        </div>
      </Reveal>

      <div className="pb-insights co-grid">
        {/* COD pipeline */}
        <Reveal i={2} className="pb-card co-wide">
          <h3>COD by stage</h3>
          <div className="co-pipe">
            {[
              ["money", "Delivered · to receive", CheckCircle2, p.money],
              ["post", "With India Post", Truck, p.post],
              ["new", "Not shipped", Package, p.new],
            ].map(([k, label, Icon, v]) => (
              <div key={k} className={`co-pipe-i ${k}`}>
                <span className="co-pipe-h">
                  <Icon size={15} aria-hidden="true" /> {label}
                </span>
                <b>
                  <CountUp value={v.amt} format={inr} />
                </b>
                <small>
                  {v.n} order{v.n === 1 ? "" : "s"} · {pct(v.amt, pipeTotal)}%
                </small>
              </div>
            ))}
          </div>
          <div className="co-pipe-bar" aria-hidden="true">
            {["money", "post", "new"].map((k) => (
              <motion.span key={k} className={k} initial={{ width: 0 }} animate={{ width: `${pct(p[k].amt, pipeTotal)}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
            ))}
          </div>
        </Reveal>

        {/* Payment types */}
        <Reveal i={3} className="pb-card co-wide">
          <h3>By payment type</h3>
          <div className="co-pays">
            {stats.pays.map((x) => (
              <div key={x.key} className="co-pay">
                <span className="co-pay-h">{PAY[x.key].label}</span>
                <b>{inr(x.value)}</b>
                <small>
                  {x.n} order{x.n === 1 ? "" : "s"} · avg {inr(x.n ? x.value / x.n : 0)}
                </small>
                <dl>
                  <dt>Delivered</dt>
                  <dd className="in">{inr(x.delivered)}</dd>
                  {x.key !== "pre" && (
                    <>
                      <dt>COD to receive</dt>
                      <dd className={x.receivable ? "due" : ""}>{inr(x.receivable)}</dd>
                      <dt>COD not delivered yet</dt>
                      <dd>{inr(x.pending)}</dd>
                    </>
                  )}
                  {x.key === "adv" && (
                    <>
                      <dt>Advances</dt>
                      <dd>{inr(x.advance)}</dd>
                    </>
                  )}
                </dl>
              </div>
            ))}
          </div>
        </Reveal>

        {/* Statuses */}
        <Reveal i={4} className="pb-card co-wide">
          <h3>By order status</h3>
          {stats.statuses.length ? (
            <ul className="co-sts">
              {stats.statuses.map((s) => (
                <StatusRow key={s.key} s={s} open={openStage === s.key} onToggle={() => setOpenStage((v) => (v === s.key ? "" : s.key))} />
              ))}
            </ul>
          ) : (
            <div className="pb-empty">No orders in this period.</div>
          )}
          {(stats.cancelN > 0 || stats.refunds > 0) && (
            <p className="pb-note">
              Not counted in sales: {stats.cancelN} cancelled ({inr(stats.cancelValue)})
              {stats.refunds > 0 ? ` · refunds ${inr(stats.refunds)}` : ""}.
            </p>
          )}
        </Reveal>

        {/* Cheques */}
        <Reveal i={5} className="pb-card co-wide">
          <div className="pb-card-h">
            <h3>
              <Banknote size={15} aria-hidden="true" /> Cheques received
            </h3>
            <div className="co-chq-act">
              <button type="button" className="pb-icon-btn" aria-label="Refresh cheques" onClick={loadCheques} disabled={chqLoading}>
                <span className={chqLoading ? "am-spin" : "am-ic"}>
                  <RefreshCw size={15} />
                </span>
              </button>
              <motion.button whileTap={{ scale: 0.97 }} type="button" className="pb-btn primary" onClick={openAdd}>
                <Plus size={16} /> Add cheques
              </motion.button>
            </div>
          </div>
          {chqMissing && (
            <div className="pb-alert">
              <AlertTriangle size={18} aria-hidden="true" />
              <div>
                <b>One-time setup:</b> add a tab named <b>Cheques</b> to the orders Google Sheet and paste this row into cell A1:
                <code>{CHEQUE_HEADERS.join(", ")}</code>
                <button
                  type="button"
                  className="pb-btn pb-copy"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(CHEQUE_HEADERS.join("\t"));
                      showToast("Headers copied. Paste into cell A1 of the Cheques tab.", "success");
                    } catch {
                      showToast("Couldn't copy. Select the line above instead.", "error");
                    }
                  }}
                >
                  Copy headers
                </button>
              </div>
            </div>
          )}
          {chqErr && <div className="pb-alert err">{chqErr}</div>}
          <div className="co-chq-sum">
            <div>
              <span>This period</span>
              <b>{inr(chqTotal)}</b>
              <small>
                {chqInRange.length} cheque{chqInRange.length === 1 ? "" : "s"}
              </small>
            </div>
          </div>
          {chqLoading && !cheques.length ? (
            <div className="co-chq-skel" aria-busy="true">
              <Skel h={44} r={12} />
              <Skel h={44} r={12} />
            </div>
          ) : chqInRange.length ? (
            <ul className="co-chqs">
              {chqInRange.map((c) => (
                <li key={c.id}>
                  <span className="co-chq-ico" aria-hidden="true">
                    <Banknote size={18} />
                  </span>
                  <span className="co-chq-main">
                    <b>{c.from || "India Post"}</b>
                    <small>
                      {c.ms ? fmtDay(c.ms) : "—"}
                      {c.number ? ` · No. ${c.number}` : ""}
                      {c.bank ? ` · ${c.bank}` : ""}
                    </small>
                    {c.cf && c.ct ? (
                      <small className="co-chq-cover">
                        For orders {fmtShort(c.cf)} – {fmtDay(c.ct)}
                      </small>
                    ) : null}
                    {c.note && <small>{c.note}</small>}
                  </span>
                  <b className="co-chq-amt">{inr(c.amount)}</b>
                </li>
              ))}
            </ul>
          ) : (
            !chqMissing && <div className="pb-empty">No cheques in this period. Tap Add cheque when one arrives.</div>
          )}
        </Reveal>
      </div>

      {form && (
        <AdminSheet
          title={mode === "one" ? "Add a cheque" : "Add several cheques"}
          onClose={() => !saving && setForm(null)}
          footer={
            <>
              <button type="button" className="pb-btn" onClick={() => setForm(null)} disabled={saving}>
                Cancel
              </button>
              <motion.button whileTap={{ scale: 0.98 }} type="button" className="pb-btn primary" onClick={saveCheque} disabled={saving}>
                {saving ? <Spin /> : null}
                {mode === "one"
                  ? "Save cheque"
                  : `Save ${bulkValid.length} cheque${bulkValid.length === 1 ? "" : "s"} · ${inr(bulkValid.reduce((a, c) => a + num(c.amount), 0))}`}
              </motion.button>
            </>
          }
        >
          <Seg
            id="co-chq-mode"
            className="co-mode"
            label="How many"
            value={mode}
            onChange={setMode}
            items={[
              ["one", "One cheque"],
              ["many", "Several at once"],
            ]}
          />
          {mode === "one" ? (
            <div className="pb-form">
              <div className="pb-form-2">
                <label>
                  <span>Received on *</span>
                  <input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
                </label>
                <label>
                  <span>Amount ₹ *</span>
                  <input inputMode="decimal" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="0" />
                </label>
              </div>
              <div className="pb-form-2">
                <label>
                  <span>Cheque no.</span>
                  <input inputMode="numeric" value={form.number} onChange={(e) => setForm({ ...form, number: e.target.value })} />
                </label>
                <label>
                  <span>Bank</span>
                  <input value={form.bank} onChange={(e) => setForm({ ...form, bank: e.target.value })} placeholder="e.g. SBI" />
                </label>
              </div>
              <label>
                <span>From</span>
                <input value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })} />
              </label>
              <div className="pb-form-2">
                <label>
                  <span>For orders from</span>
                  <input type="date" value={form.coversFrom} max={form.coversTo || undefined} onChange={(e) => setForm({ ...form, coversFrom: e.target.value })} />
                </label>
                <label>
                  <span>to</span>
                  <input type="date" value={form.coversTo} min={form.coversFrom || undefined} onChange={(e) => setForm({ ...form, coversTo: e.target.value })} />
                </label>
              </div>
              <label>
                <span>Note</span>
                <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Optional" />
              </label>
            </div>
          ) : (
            <div className="co-bulk">
              <div className="co-paste">
                <label>
                  <span>
                    <ClipboardPaste size={14} aria-hidden="true" /> Paste from a sheet (optional)
                  </span>
                  <textarea
                    rows={3}
                    value={paste}
                    onChange={(e) => setPaste(e.target.value)}
                    placeholder={"One per line: received date, amount, cheque no, bank, orders from, orders to, note\n02/12/2026\t18450\t004512\tSBI\t16/11/2026\t30/11/2026"}
                  />
                </label>
                <button
                  type="button"
                  className="pb-btn"
                  disabled={!paste.trim()}
                  onClick={() => {
                    const got = parsePasted(paste);
                    if (!got.length) {
                      showToast("No rows with a date and amount found", "error");
                      return;
                    }
                    setBulk((rows) => [...rows.filter((r) => num(r.amount) > 0), ...got]);
                    setPaste("");
                    showToast(`${got.length} row${got.length === 1 ? "" : "s"} added below`, "success");
                  }}
                >
                  Add pasted rows
                </button>
              </div>
              <div className="co-bulk-head" aria-hidden="true">
                <span>Received on</span>
                <span>Amount ₹</span>
                <span>Cheque no.</span>
                <span>Bank</span>
                <span>Orders from</span>
                <span>Orders to</span>
                <span>Note</span>
                <span />
              </div>
              <ul className="co-bulk-rows">
                {bulk.map((r, i) => (
                  <motion.li
                    key={i}
                    layout
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.2 }}
                    className="co-bulk-row"
                  >
                    <input type="date" aria-label={`Row ${i + 1} date`} value={r.date} onChange={(e) => bulkSet(i, "date", e.target.value)} />
                    <input inputMode="decimal" aria-label={`Row ${i + 1} amount`} placeholder="Amount" value={r.amount} onChange={(e) => bulkSet(i, "amount", e.target.value)} />
                    <input inputMode="numeric" aria-label={`Row ${i + 1} cheque number`} placeholder="Cheque no." value={r.number} onChange={(e) => bulkSet(i, "number", e.target.value)} />
                    <input aria-label={`Row ${i + 1} bank`} placeholder="Bank" value={r.bank} onChange={(e) => bulkSet(i, "bank", e.target.value)} />
                    <input type="date" aria-label={`Row ${i + 1} orders from`} value={r.coversFrom} onChange={(e) => bulkSet(i, "coversFrom", e.target.value)} />
                    <input type="date" aria-label={`Row ${i + 1} orders to`} value={r.coversTo} onChange={(e) => bulkSet(i, "coversTo", e.target.value)} />
                    <input aria-label={`Row ${i + 1} note`} placeholder="Note" value={r.note} onChange={(e) => bulkSet(i, "note", e.target.value)} />
                    <button
                      type="button"
                      className="pb-icon-btn co-bulk-x"
                      aria-label={`Remove row ${i + 1}`}
                      onClick={() => setBulk((rows) => rows.filter((_, j) => j !== i))}
                    >
                      <Trash2 size={15} />
                    </button>
                  </motion.li>
                ))}
              </ul>
              <button
                type="button"
                className="pb-btn co-bulk-add"
                onClick={() => setBulk((rows) => [...rows, blankRow(rows[rows.length - 1]?.date || ymd(new Date()))])}
              >
                <Plus size={15} /> Add row
              </button>
              <p className="pb-note">Empty rows are skipped. A cheque number that&apos;s already saved is skipped too.</p>
            </div>
          )}
        </AdminSheet>
      )}
    </div>
  );
}
