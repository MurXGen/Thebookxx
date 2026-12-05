"use client";

// Manage-orders → Collections (?view=collections).
// Money by order status for a date range (default: this month):
//   • received — prepaid orders, ₹99 advances, COD marked "Money received"
//   • COD cash still pending — not shipped / with India Post / delivered
//   • totals and averages per status and per payment type
//   • cheques received from India Post (saved to the "Cheques" sheet tab)
// Orders come from the console (already loaded); nothing here edits orders.

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  RefreshCw,
  Loader2,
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
import { parseSheetTime } from "@/lib/sheetTime";
import AdminSheet from "./AdminSheet";
import "./PostBookingsPanel.css";
import "./CollectionsPanel.css";

const DAY = 864e5;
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
  const codIn = stage === "money";
  const received = dead ? 0 : pay === "pre" ? total : advance + (codIn ? cod : 0);
  const pending = dead || codIn ? 0 : cod;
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
    received,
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
const CHEQUE_HEADERS = ["Cheque ID", "Received On", "Amount", "Cheque No", "Bank", "From", "Note", "Added At"];
const EMPTY_CHEQUE = { date: "", amount: "", number: "", bank: "", from: "India Post", note: "" };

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
            {s.pending > 0 ? <em className="due">{inr(s.pending)} cash due</em> : s.received > 0 ? `${inr(s.received)} in` : "—"}
          </small>
        </span>
        <ChevronDown size={16} className="co-chev" aria-hidden="true" />
      </button>
      {open && (
        <div className="co-st-more">
          <div className="co-st-grid">
            <span>
              Received<b>{inr(s.received)}</b>
            </span>
            <span>
              Cash due<b>{inr(s.pending)}</b>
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
                  {m.pending > 0 && <small className="due">{inr(m.pending)} due</small>}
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
  const [preset, setPreset] = useState("month");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [openStage, setOpenStage] = useState("");
  const [cheques, setCheques] = useState([]);
  const [chqLoading, setChqLoading] = useState(true);
  const [chqMissing, setChqMissing] = useState(false);
  const [chqErr, setChqErr] = useState("");
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadCheques = useCallback(async () => {
    setChqLoading(true);
    setChqErr("");
    try {
      const r = await fetch("/api/admin/cheques", { headers: { "x-admin-code": adminCode() }, cache: "no-store" });
      const j = await r.json().catch(() => ({}));
      if (j?.success) {
        setChqMissing(!!j.missing);
        setCheques(
          (j.rows || []).map((c) => ({
            id: c["Cheque ID"],
            ms: fromYmd(c["Received On"]),
            amount: num(c["Amount"]),
            number: c["Cheque No"],
            bank: c["Bank"],
            from: c["From"],
            note: c["Note"],
          })),
        );
      } else {
        setChqErr(j?.error === "unauthorized" ? "Unlock the console again to load cheques." : j?.error || "Couldn't load cheques.");
      }
    } finally {
      setChqLoading(false);
    }
  }, []);
  useEffect(() => {
    loadCheques();
  }, [loadCheques]);

  const range = useMemo(() => rangeFor(preset, from, to), [preset, from, to]);
  const rangeText = useMemo(() => {
    if (preset === "all") return "All time";
    const end = Math.min(range.to, Date.now()) - 1;
    return `${fmtDay(range.from)} – ${fmtDay(end)}`;
  }, [preset, range]);

  const all = useMemo(() => orders.map(money).filter((m) => m.id), [orders]);
  const list = useMemo(() => all.filter((m) => m.ms >= range.from && m.ms < range.to), [all, range]);

  const sum = (arr, f) => arr.reduce((a, b) => a + (f(b) || 0), 0);
  const stats = useMemo(() => {
    const live = list.filter((m) => !m.dead);
    const sales = sum(live, (m) => m.total);
    const received = sum(live, (m) => m.received);
    const pending = sum(live, (m) => m.pending);
    const prepaid = sum(live.filter((m) => m.pay === "pre"), (m) => m.total);
    const adv = sum(live, (m) => m.advance);
    const codIn = sum(live.filter((m) => m.stage === "money"), (m) => m.cod);
    const stageSum = (k) => {
      const xs = live.filter((m) => m.stage === k && m.pending > 0);
      return { n: xs.length, amt: sum(xs, (m) => m.pending) };
    };
    const pipeline = {
      new: stageSum("new"),
      post: (() => {
        const xs = live.filter((m) => (m.stage === "transit" || m.stage === "ofd") && m.pending > 0);
        return { n: xs.length, amt: sum(xs, (m) => m.pending) };
      })(),
      delivered: stageSum("delivered"),
      money: { n: live.filter((m) => m.stage === "money" && m.cod > 0).length, amt: codIn },
    };
    const statuses = STAGES.map((st) => {
      const items = list.filter((m) => m.stage === st.key).sort((a, b) => b.ms - a.ms);
      return {
        ...st,
        items,
        n: items.length,
        value: sum(items, (m) => m.total),
        received: sum(items, (m) => m.received),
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
        received: sum(xs, (m) => m.received),
        pending: sum(xs, (m) => m.pending),
        advance: sum(xs, (m) => m.advance),
      };
    });
    const dead = list.filter((m) => m.dead);
    return {
      n: list.length,
      live: live.length,
      sales,
      received,
      pending,
      prepaid,
      adv,
      codIn,
      pipeline,
      statuses,
      pays,
      cancelN: dead.filter((m) => m.stage === "cancel").length,
      cancelValue: sum(dead.filter((m) => m.stage === "cancel"), (m) => m.total),
      refunds: sum(list, (m) => m.refund),
      aov: live.length ? sales / live.length : 0,
    };
  }, [list]);

  const chqInRange = useMemo(
    () => cheques.filter((c) => c.ms >= range.from && c.ms < range.to).sort((a, b) => b.ms - a.ms),
    [cheques, range],
  );
  const chqTotal = chqInRange.reduce((a, c) => a + c.amount, 0);
  // This period: COD on delivered orders (incl. marked received) vs cheques.
  const owed = useMemo(() => {
    const done = list.filter((m) => !m.dead && (m.stage === "delivered" || m.stage === "money") && m.cod > 0);
    const amt = done.reduce((a, m) => a + m.cod, 0);
    return { n: done.length, amt, gap: amt - chqTotal };
  }, [list, chqTotal]);

  const saveCheque = async () => {
    if (!(num(form.amount) > 0)) {
      showToast("Enter the cheque amount", "error");
      return;
    }
    setSaving(true);
    try {
      const r = await fetch("/api/admin/cheques", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-code": adminCode() },
        body: JSON.stringify({ cheque: form }),
      });
      const j = await r.json().catch(() => ({}));
      if (j?.missing) setChqMissing(true);
      if (!j?.success) {
        showToast(j?.error || "Couldn't save the cheque", "error");
        return;
      }
      const c = j.cheque;
      setCheques((prev) => [
        ...prev,
        { id: c["Cheque ID"], ms: fromYmd(c["Received On"]), amount: num(c.Amount), number: c["Cheque No"], bank: c.Bank, from: c.From, note: c.Note },
      ]);
      showToast(`Cheque of ${inr(num(c.Amount))} saved ✓`, "success");
      setForm(null);
    } finally {
      setSaving(false);
    }
  };

  const p = stats.pipeline;
  const pipeTotal = p.new.amt + p.post.amt + p.delivered.amt + p.money.amt;

  return (
    <div className="pb-page co-page">
      {/* Date range */}
      <div className="co-range">
        <div className="pb-filters">
          <div className="pb-seg" role="tablist" aria-label="Date range">
            {PRESETS.map(([k, l]) => (
              <button
                key={k}
                type="button"
                role="tab"
                aria-selected={preset === k}
                className={preset === k ? "on" : ""}
                onClick={() => {
                  setPreset(k);
                  if (k === "custom" && !from) {
                    const d = new Date();
                    setFrom(ymd(new Date(d.getFullYear(), d.getMonth(), 1)));
                    setTo(ymd(d));
                  }
                }}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
        {preset === "custom" && (
          <div className="co-dates">
            <label>
              <span>From</span>
              <input type="date" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
            </label>
            <label>
              <span>To</span>
              <input type="date" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
            </label>
          </div>
        )}
        <p className="co-range-txt">
          <Clock size={13} aria-hidden="true" /> Orders placed {rangeText} · {stats.n} order{stats.n === 1 ? "" : "s"}
        </p>
      </div>

      {/* Hero */}
      <section className="pb-hero" aria-label="Money summary">
        <div className="co-hero-top">
          <div className="pb-hero-main">
            <span>Received</span>
            <b>{inr(stats.received)}</b>
            <small>
              of {inr(stats.sales)} sales · {stats.live} live order{stats.live === 1 ? "" : "s"} · avg {inr(stats.aov)}
            </small>
          </div>
          <div className="co-hero-due">
            <span>Cash still due</span>
            <b>{inr(stats.pending)}</b>
            <small>COD not yet received</small>
          </div>
        </div>
        <div className="co-split" role="img" aria-label={`${pct(stats.received, stats.sales)}% received`}>
          <span className="in" style={{ width: `${pct(stats.received, stats.sales)}%` }} />
          <span className="due" style={{ width: `${pct(stats.pending, stats.sales)}%` }} />
        </div>
        <div className="co-split-l">
          <span>
            <i className="in" /> Received {pct(stats.received, stats.sales)}%
          </span>
          <span>
            <i className="due" /> Due {pct(stats.pending, stats.sales)}%
          </span>
        </div>
        <div className="pb-tiles">
          <div className="pb-tile">
            <Wallet size={15} aria-hidden="true" />
            <b>{inr(stats.prepaid)}</b>
            <span>Prepaid (UPI)</span>
          </div>
          <div className="pb-tile">
            <Banknote size={15} aria-hidden="true" />
            <b>{inr(stats.adv)}</b>
            <span>₹99 advances</span>
          </div>
          <div className="pb-tile">
            <CheckCircle2 size={15} aria-hidden="true" />
            <b>{inr(stats.codIn)}</b>
            <span>COD money received</span>
          </div>
          <div className="pb-tile">
            <Banknote size={15} aria-hidden="true" />
            <b>{inr(chqTotal)}</b>
            <span>Cheques in period</span>
          </div>
        </div>
      </section>

      <div className="pb-insights co-grid">
        {/* COD pipeline */}
        <section className="pb-card co-wide">
          <h3>Where the COD cash is</h3>
          <div className="co-pipe">
            {[
              ["new", "Not shipped", Package, p.new],
              ["post", "With India Post", Truck, p.post],
              ["delivered", "Delivered, cash due", Clock, p.delivered],
              ["money", "Money received", CheckCircle2, p.money],
            ].map(([k, label, Icon, v]) => (
              <div key={k} className={`co-pipe-i ${k}`}>
                <span className="co-pipe-h">
                  <Icon size={15} aria-hidden="true" /> {label}
                </span>
                <b>{inr(v.amt)}</b>
                <small>
                  {v.n} order{v.n === 1 ? "" : "s"} · {pct(v.amt, pipeTotal)}%
                </small>
              </div>
            ))}
          </div>
          <div className="co-pipe-bar" aria-hidden="true">
            {["new", "post", "delivered", "money"].map((k) => (
              <span key={k} className={k} style={{ width: `${pct(p[k].amt, pipeTotal)}%` }} />
            ))}
          </div>
        </section>

        {/* Payment types */}
        <section className="pb-card co-wide">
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
                  <dt>Received</dt>
                  <dd className="in">{inr(x.received)}</dd>
                  <dt>Cash due</dt>
                  <dd className={x.pending ? "due" : ""}>{inr(x.pending)}</dd>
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
        </section>

        {/* Statuses */}
        <section className="pb-card co-wide">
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
        </section>

        {/* Cheques */}
        <section className="pb-card co-wide">
          <div className="pb-card-h">
            <h3>
              <Banknote size={15} aria-hidden="true" /> Cheques received
            </h3>
            <div className="co-chq-act">
              <button type="button" className="pb-icon-btn" aria-label="Refresh cheques" onClick={loadCheques} disabled={chqLoading}>
                <RefreshCw size={15} className={chqLoading ? "pb-spin" : ""} />
              </button>
              <button type="button" className="pb-btn primary" onClick={() => setForm({ ...EMPTY_CHEQUE, date: ymd(new Date()) })}>
                <Plus size={16} /> Add cheque
              </button>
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
            <div>
              <span>COD delivered</span>
              <b>{inr(owed.amt)}</b>
              <small>
                {owed.n} order{owed.n === 1 ? "" : "s"} placed in this period
              </small>
            </div>
            <div className={owed.gap > 0 ? "due" : ""}>
              <span>{owed.gap >= 0 ? "Still to come by cheque" : "Cheques above COD"}</span>
              <b>{inr(Math.abs(owed.gap))}</b>
              <small>COD delivered − cheques</small>
            </div>
          </div>
          {chqLoading && !cheques.length ? (
            <div className="pb-skel">
              <span />
              <span />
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
                    {c.note && <small>{c.note}</small>}
                  </span>
                  <b className="co-chq-amt">{inr(c.amount)}</b>
                </li>
              ))}
            </ul>
          ) : (
            !chqMissing && <div className="pb-empty">No cheques in this period. Tap Add cheque when one arrives.</div>
          )}
        </section>
      </div>

      {form && (
        <AdminSheet
          title="Add a cheque"
          onClose={() => !saving && setForm(null)}
          footer={
            <>
              <button type="button" className="pb-btn" onClick={() => setForm(null)} disabled={saving}>
                Cancel
              </button>
              <button type="button" className="pb-btn primary" onClick={saveCheque} disabled={saving}>
                {saving ? <Loader2 size={16} className="pb-spin" /> : null} Save cheque
              </button>
            </>
          }
        >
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
            <label>
              <span>Note</span>
              <input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="e.g. COD for 1–15 Nov" />
            </label>
          </div>
        </AdminSheet>
      )}
    </div>
  );
}
