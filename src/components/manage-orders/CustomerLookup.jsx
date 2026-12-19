"use client";

// Manage Orders → Settings → Customer lookup (?view=customer-lookup).
// Type a phone number or an order ID and see that customer's whole history:
// every order, wallet balance and wallet entries, addresses and books. Edits
// reuse the console's own tools: Edit order (full order form), the wallet
// modal (add / deduct / set balance) and the queued status change.

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Search,
  X,
  Phone,
  MessageCircle,
  Copy,
  Wallet,
  Edit,
  MapPin,
  BookOpen,
  ChevronDown,
  UploadCloud,
  Loader2,
  History,
  UserRound,
  Package,
} from "lucide-react";
import "./CustomerLookup.css";

const RECENT_KEY = "mo_lookup_recent";
const only10 = (v) => String(v || "").replace(/\D/g, "").slice(-10);
const num = (v) => {
  const n = parseFloat(String(v ?? "").replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : 0;
};
const inr = (v) => `₹${Math.round(Number(v) || 0).toLocaleString("en-IN")}`;
const cleanName = (s) => String(s || "").replace(/\(unconfirmed\)/i, "").trim();
const isCancelled = (st) => /cancel|refund|return|reject/i.test(String(st || ""));
const payLabel = (o) => {
  const pt = String(o["Payment Type"] || "");
  if (/^\s*yes/i.test(String(o["Advance Paid"] || ""))) return { k: "adv", t: `COD · ${inr(num(o["Advance Amount"]) || 99)} paid` };
  if (/cash on delivery|\bcod\b/i.test(pt)) return { k: "cod", t: "Cash on delivery" };
  return { k: "paid", t: "Paid online" };
};
const ago = (d) => {
  if (!d) return "";
  const days = Math.floor((Date.now() - d.getTime()) / 86400000);
  if (days <= 0) return "today";
  if (days === 1) return "yesterday";
  if (days < 30) return `${days}d ago`;
  if (days < 365) return `${Math.floor(days / 30)}mo ago`;
  return `${Math.floor(days / 365)}y ago`;
};
const fmtDate = (d, withTime = false) =>
  d && !Number.isNaN(d.getTime())
    ? d.toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        year: d.getFullYear() === new Date().getFullYear() ? undefined : "numeric",
        // Sheet rows saved with a date only read as midnight: show no time then.
        ...(withTime && (d.getHours() || d.getMinutes()) ? { hour: "numeric", minute: "2-digit" } : {}),
      })
    : "—";

export default function CustomerLookup({
  orders = [],
  walletMap = {},
  getOrderDate,
  getBookImage,
  statusOptions = [],
  statusColor = () => "",
  pendingStatus = {},
  onQueueStatus,
  onPushStatus,
  pushingStatus = false,
  onEditOrder,
  onWallet,
  openWhatsApp,
  showToast = () => {},
}) {
  const [query, setQuery] = useState("");
  const [phone, setPhone] = useState("");
  const [recent, setRecent] = useState([]);
  const [openId, setOpenId] = useState("");
  const [tab, setTab] = useState("orders");
  const inputRef = useRef(null);
  const pendingQ = useRef("");

  useEffect(() => {
    try {
      setRecent(JSON.parse(localStorage.getItem(RECENT_KEY) || "[]").slice(0, 6));
    } catch {}
    // Deep link: ?q=<phone or order id>
    try {
      const q = new URL(window.location.href).searchParams.get("q");
      if (q) {
        setQuery(q);
        pendingQ.current = q;
      }
    } catch {}
    inputRef.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const withId = useMemo(() => orders.filter((o) => String(o["Order ID"] || "").trim()), [orders]);
  // A ?q= link waits for the orders to load before it is looked up.
  useEffect(() => {
    if (!pendingQ.current || !withId.length) return;
    const q = pendingQ.current;
    pendingQ.current = "";
    resolve(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [withId.length]);

  // phone → orders, built once per orders change.
  const byPhone = useMemo(() => {
    const m = {};
    withId.forEach((o) => {
      const p = only10(o["Phone Number"]);
      if (p.length !== 10) return;
      (m[p] ||= []).push(o);
    });
    return m;
  }, [withId]);

  // Suggestions while typing: by order ID, phone digits or name.
  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 3 || (phone && only10(q) === phone)) return [];
    const digits = q.replace(/\D/g, "");
    const seen = new Set();
    const out = [];
    for (const o of withId) {
      const p = only10(o["Phone Number"]);
      if (p.length !== 10 || seen.has(p)) continue;
      const id = String(o["Order ID"]).toLowerCase();
      const name = cleanName(o["Customer Name"]).toLowerCase();
      const hit =
        id.includes(q) ||
        (digits.length >= 3 && p.includes(digits)) ||
        (!digits && name.includes(q));
      if (!hit) continue;
      seen.add(p);
      out.push({ phone: p, name: cleanName(o["Customer Name"]) || "Customer", count: byPhone[p]?.length || 0, via: id.includes(q) ? o["Order ID"] : "" });
      if (out.length >= 6) break;
    }
    return out;
  }, [query, withId, byPhone, phone]);

  const remember = (p, name) => {
    // Read the saved list, not state: a ?q= link runs before state is loaded.
    let saved = [];
    try {
      saved = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    } catch {}
    const next = [{ phone: p, name }, ...saved.filter((r) => r.phone !== p)].slice(0, 6);
    setRecent(next);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {}
  };

  function resolve(raw) {
    const q = String(raw || "").trim();
    if (!q) return;
    const lower = q.toLowerCase();
    // Order ID first (full or the last digits), then phone.
    const byId =
      withId.find((o) => String(o["Order ID"]).toLowerCase() === lower) ||
      (/^ord/i.test(q) || q.replace(/\D/g, "").length > 10
        ? withId.find((o) => String(o["Order ID"]).toLowerCase().endsWith(lower.replace(/^ord/i, "")))
        : null);
    if (byId) {
      const p = only10(byId["Phone Number"]);
      if (p.length === 10) {
        pick(p, byId["Order ID"]);
        return;
      }
    }
    const p = only10(q);
    if (p.length === 10) {
      pick(p);
      return;
    }
    if (suggestions.length === 1) {
      pick(suggestions[0].phone);
      return;
    }
    showToast("No customer found for that number or order ID", "error");
  }

  function pick(p, focusOrderId = "") {
    setPhone(p);
    setQuery(p);
    setTab("orders");
    setOpenId(focusOrderId || "");
    const name = cleanName(byPhone[p]?.[0]?.["Customer Name"]) || "Customer";
    remember(p, name);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("q", p);
      window.history.replaceState(window.history.state, "", url);
    } catch {}
    if (focusOrderId)
      setTimeout(() => document.getElementById(`cl-o-${focusOrderId}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 350);
  }

  const clear = () => {
    setPhone("");
    setQuery("");
    setOpenId("");
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("q");
      window.history.replaceState(window.history.state, "", url);
    } catch {}
    inputRef.current?.focus();
  };

  // ── The profile ──
  const prof = useMemo(() => {
    if (!phone) return null;
    const list = [...(byPhone[phone] || [])].sort(
      (a, b) => (getOrderDate(b)?.getTime() || 0) - (getOrderDate(a)?.getTime() || 0),
    );
    const w = walletMap[phone] || {};
    if (!list.length && !w.balance && !(w.entries || []).length) return { empty: true };
    const live = list.filter((o) => !isCancelled(o.status || o["Order Status"]));
    const spent = live.reduce((s, o) => s + (num(o["Total Amount"]) || Number(o.revenue) || 0), 0);
    const names = [...new Set(list.map((o) => cleanName(o["Customer Name"])).filter(Boolean))];
    const emails = [...new Set(list.map((o) => String(o["Email"] || "").trim()).filter(Boolean))];
    const addrMap = new Map();
    list.forEach((o) => {
      const line = [o["Address"], o["City"], o["State"]].filter(Boolean).join(", ");
      if (!line) return;
      const key = `${line}|${o["Pincode"] || ""}`.toLowerCase();
      const cur = addrMap.get(key) || { line, pin: o["Pincode"] || "", count: 0, last: null };
      cur.count += 1;
      const d = getOrderDate(o);
      if (d && (!cur.last || d > cur.last)) cur.last = d;
      addrMap.set(key, cur);
    });
    const bookMap = new Map();
    list.forEach((o) =>
      (o.parsedBooks || []).forEach((b) => {
        const k = String(b.name || "").trim();
        if (!k) return;
        const cur = bookMap.get(k) || { name: k, qty: 0, orders: 0 };
        cur.qty += Number(b.quantity) || 1;
        cur.orders += 1;
        bookMap.set(k, cur);
      }),
    );
    const pays = { cod: 0, adv: 0, paid: 0 };
    list.forEach((o) => (pays[payLabel(o).k] += 1));
    const statusCount = {};
    list.forEach((o) => {
      const s = o.status || o["Order Status"] || "Processing";
      statusCount[s] = (statusCount[s] || 0) + 1;
    });
    const first = list.length ? getOrderDate(list[list.length - 1]) : null;
    const last = list.length ? getOrderDate(list[0]) : null;
    const entries = [...(w.entries || [])].sort((a, b) => (b.t || 0) - (a.t || 0));
    return {
      list,
      name: names[0] || "Customer",
      otherNames: names.slice(1),
      emails,
      spent,
      liveCount: live.length,
      avg: live.length ? spent / live.length : 0,
      wallet: Math.round(w.balance || 0),
      entries,
      addresses: [...addrMap.values()].sort((a, b) => b.count - a.count),
      books: [...bookMap.values()].sort((a, b) => b.qty - a.qty),
      pays,
      statusCount,
      first,
      last,
    };
  }, [phone, byPhone, walletMap, getOrderDate]);

  const pendingHere = prof?.list ? prof.list.filter((o) => pendingStatus[o["Order ID"]]).length : 0;
  const pendingAll = Object.keys(pendingStatus).length;

  const copy = (text, label) => {
    try {
      navigator.clipboard.writeText(String(text));
      showToast(`${label} copied`, "success");
    } catch {}
  };

  const initials = (prof?.name || "?")
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();

  return (
    <div className="cl-page">
      {/* Search */}
      <form
        className="cl-search"
        onSubmit={(e) => {
          e.preventDefault();
          resolve(query);
        }}
      >
        <Search size={18} aria-hidden="true" />
        <input
          ref={inputRef}
          type="search"
          inputMode="search"
          autoComplete="off"
          placeholder="Phone number, order ID or name"
          aria-label="Phone number, order ID or name"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (phone && only10(e.target.value) !== phone) setPhone("");
          }}
        />
        {query && (
          <button type="button" className="cl-search-x" onClick={clear} aria-label="Clear">
            <X size={16} />
          </button>
        )}
        <button type="submit" className="cl-search-go">
          Find
        </button>
      </form>

      {suggestions.length > 0 && !phone && (
        <ul className="cl-sugg" role="listbox" aria-label="Matching customers">
          {suggestions.map((s) => (
            <li key={s.phone}>
              <button type="button" onClick={() => pick(s.phone, s.via)}>
                <span className="cl-av sm">{(s.name[0] || "?").toUpperCase()}</span>
                <span className="cl-sugg-t">
                  <b>{s.name}</b>
                  <small>
                    +91 {s.phone}
                    {s.via ? ` · ${s.via}` : ""}
                  </small>
                </span>
                <em>
                  {s.count} order{s.count === 1 ? "" : "s"}
                </em>
              </button>
            </li>
          ))}
        </ul>
      )}

      {!phone && (
        <div className="cl-intro">
          {recent.length > 0 ? (
            <>
              <h3>Recently opened</h3>
              <div className="cl-recent">
                {recent.map((r) => (
                  <button key={r.phone} type="button" onClick={() => pick(r.phone)}>
                    <span className="cl-av sm">{(r.name?.[0] || "?").toUpperCase()}</span>
                    <span>
                      <b>{r.name}</b>
                      <small>+91 {r.phone}</small>
                    </span>
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="cl-empty">
              <UserRound size={28} aria-hidden="true" />
              <b>Look up any customer</b>
              <span>Type a phone number or an order ID to see every order, the wallet and addresses, and edit them.</span>
            </div>
          )}
        </div>
      )}

      {phone && prof?.empty && (
        <div className="cl-empty">
          <UserRound size={28} aria-hidden="true" />
          <b>No orders for +91 {phone}</b>
          <span>This number has no orders or wallet entries yet.</span>
          <button type="button" className="cl-btn" onClick={() => onWallet({ phone, name: "New customer", wallet: 0, isNew: true })}>
            <Wallet size={15} /> Credit wallet
          </button>
        </div>
      )}

      {phone && prof && !prof.empty && (
        <div className="cl-profile">
          {/* Header */}
          <section className="cl-card cl-head">
            <span className="cl-av">{initials}</span>
            <div className="cl-head-t">
              <h2>{prof.name}</h2>
              <div className="cl-head-sub">
                <button type="button" onClick={() => copy(phone, "Phone")} title="Copy phone">
                  +91 {phone} <Copy size={12} />
                </button>
                {prof.emails[0] && <span>{prof.emails[0]}</span>}
              </div>
              <div className="cl-tags">
                {prof.list.length > 1 && <span className="cl-tag or">Repeat buyer</span>}
                {prof.first && <span className="cl-tag">Since {fmtDate(prof.first)}</span>}
                {prof.last && <span className="cl-tag">Last order {ago(prof.last)}</span>}
                {prof.otherNames.length > 0 && <span className="cl-tag">Also: {prof.otherNames.slice(0, 2).join(", ")}</span>}
              </div>
            </div>
            <div className="cl-head-acts">
              <a className="cl-icon" href={`tel:+91${phone}`} aria-label="Call" title="Call">
                <Phone size={17} />
              </a>
              <button type="button" className="cl-icon wa" onClick={() => openWhatsApp(phone, `Hi ${prof.name.split(/\s+/)[0]}, this is TheBookX 📚\n\n`)} aria-label="WhatsApp" title="WhatsApp">
                <MessageCircle size={17} />
              </button>
            </div>
          </section>

          {/* Stats grid */}
          <section className="cl-stats">
            <div>
              <small>Orders</small>
              <b>{prof.list.length}</b>
              <em>{prof.list.length - prof.liveCount ? `${prof.list.length - prof.liveCount} cancelled` : "none cancelled"}</em>
            </div>
            <div>
              <small>Spent</small>
              <b>{inr(prof.spent)}</b>
              <em>avg {inr(prof.avg)}</em>
            </div>
            <button type="button" className="cl-stat-wallet" onClick={() => setTab("wallet")}>
              <small>Wallet</small>
              <b className={prof.wallet > 0 ? "pos" : ""}>{inr(prof.wallet)}</b>
              <em>{prof.entries.length} entr{prof.entries.length === 1 ? "y" : "ies"}</em>
            </button>
            <div>
              <small>Payment</small>
              <b className="cl-paymix">
                {prof.pays.paid > 0 && <i className="paid">{prof.pays.paid} online</i>}
                {prof.pays.adv > 0 && <i className="adv">{prof.pays.adv} ₹99</i>}
                {prof.pays.cod > 0 && <i className="cod">{prof.pays.cod} COD</i>}
              </b>
              <em>{Object.entries(prof.statusCount).map(([s, n]) => `${n} ${s.toLowerCase()}`).slice(0, 2).join(" · ")}</em>
            </div>
          </section>

          {/* Tabs */}
          <div className="cl-tabs" role="tablist">
            {[
              { k: "orders", label: "Orders", n: prof.list.length, Icon: Package },
              { k: "wallet", label: "Wallet", n: prof.entries.length, Icon: Wallet },
              { k: "addresses", label: "Addresses", n: prof.addresses.length, Icon: MapPin },
              { k: "books", label: "Books", n: prof.books.length, Icon: BookOpen },
            ].map((t) => (
              <button key={t.k} type="button" role="tab" aria-selected={tab === t.k} className={tab === t.k ? "on" : ""} onClick={() => setTab(t.k)}>
                <t.Icon size={15} aria-hidden="true" />
                {t.label}
                <span>{t.n}</span>
              </button>
            ))}
          </div>

          {/* Status changes waiting to be saved */}
          {pendingAll > 0 && (
            <div className="cl-pending">
              <span>
                {pendingHere > 0 ? `${pendingHere} status change${pendingHere === 1 ? "" : "s"} here` : "Status changes"}
                {pendingAll > pendingHere ? ` · ${pendingAll} in all` : ""} · not saved yet
              </span>
              <button type="button" onClick={onPushStatus} disabled={pushingStatus}>
                {pushingStatus ? <Loader2 size={14} className="mo-spin" /> : <UploadCloud size={14} />}
                {pushingStatus ? "Saving…" : `Save ${pendingAll}`}
              </button>
            </div>
          )}

          {tab === "orders" && (
            <section className="cl-orders">
              {prof.list.length === 0 && <div className="cl-none">No orders yet.</div>}
              {prof.list.map((o) => {
                const id = String(o["Order ID"]);
                const d = getOrderDate(o);
                const pay = payLabel(o);
                const total = num(o["Total Amount"]) || Number(o.revenue) || 0;
                const st = o.status || o["Order Status"] || "Processing";
                const books = o.parsedBooks || [];
                const open = openId === id;
                const adv = pay.k === "adv" ? num(o["Advance Amount"]) || 99 : 0;
                const collect = pay.k === "paid" ? 0 : num(o["COD Collectible"]) || Math.max(0, total - adv);
                return (
                  <article key={id} id={`cl-o-${id}`} className={`cl-order pay-${pay.k}${open ? " open" : ""}${isCancelled(st) ? " off" : ""}`}>
                    <button type="button" className="cl-order-top" onClick={() => setOpenId(open ? "" : id)} aria-expanded={open}>
                      <span className="cl-covers" aria-hidden="true">
                        {books.slice(0, 3).map((b, i) => {
                          const img = getBookImage(b.name);
                          return img ? <img key={i} src={img} alt="" loading="lazy" /> : <i key={i}>{String(b.name || "?")[0]}</i>;
                        })}
                      </span>
                      <span className="cl-order-t">
                        <b>
                          {books[0]?.name || "Order"}
                          {books.length > 1 ? ` + ${books.length - 1} more` : ""}
                        </b>
                        <small>
                          {fmtDate(d, true)} · #{id.slice(-6)}
                        </small>
                      </span>
                      <span className="cl-order-r">
                        <b>{inr(total)}</b>
                        <small className={`pay ${pay.k}`}>{pay.t}</small>
                      </span>
                      <ChevronDown size={16} className="cl-chev" aria-hidden="true" />
                    </button>
                    <div className="cl-order-bar">
                      <label className="cl-status" style={{ "--st": statusColor(st) }}>
                        <span className="sr-only">Status</span>
                        <select
                          value={st}
                          className={pendingStatus[id] ? "dirty" : ""}
                          onChange={(e) => onQueueStatus(o, e.target.value)}
                        >
                          {(statusOptions.includes(st) ? statusOptions : [st, ...statusOptions]).map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                        <ChevronDown size={13} aria-hidden="true" />
                      </label>
                      {pay.k !== "paid" && !isCancelled(st) && <span className="cl-collect">collect {inr(collect)}</span>}
                      <button type="button" className="cl-btn sm" onClick={() => onEditOrder(o)}>
                        <Edit size={14} /> Edit
                      </button>
                    </div>
                    {open && (
                      <div className="cl-order-detail">
                        <ul className="cl-lines">
                          {books.map((b, i) => (
                            <li key={i}>
                              <span>
                                {b.name}
                                {Number(b.quantity) > 1 ? ` ×${b.quantity}` : ""}
                              </span>
                              <em>{inr(b.total || (Number(b.price) || 0) * (Number(b.quantity) || 1))}</em>
                            </li>
                          ))}
                        </ul>
                        <div className="cl-bill">
                          {[
                            ["Books", inr(num(o["Subtotal"]) || books.reduce((s, b) => s + (Number(b.total) || 0), 0))],
                            num(o["Delivery Charge"]) > 0 ? ["Delivery", `+${inr(num(o["Delivery Charge"]))}`] : ["Delivery", "Free"],
                            num(o["Gift Wrap Charge"]) > 0 && ["Gift wrap", `+${inr(num(o["Gift Wrap Charge"]))}`],
                            num(o["Bookmark Charge"]) > 0 && ["Bookmarks", `+${inr(num(o["Bookmark Charge"]))}`],
                            num(o["Offer Discount"]) > 0 && ["Offer", `−${inr(num(o["Offer Discount"]))}`],
                            num(o["Coupon Discount"]) > 0 && ["Coupon", `−${inr(num(o["Coupon Discount"]))}`],
                            num(o["Wallet Applied"]) > 0 && ["Wallet used", `−${inr(num(o["Wallet Applied"]))}`],
                            num(o["COD Fee"]) > 0 && ["COD fee", `+${inr(num(o["COD Fee"]))}`],
                          ]
                            .filter(Boolean)
                            .map(([l, v]) => (
                              <div key={l}>
                                <span>{l}</span>
                                <b>{v}</b>
                              </div>
                            ))}
                          <div className="tot">
                            <span>Total</span>
                            <b>{inr(total)}</b>
                          </div>
                          {adv > 0 && (
                            <div>
                              <span>Advance paid</span>
                              <b>−{inr(adv)}</b>
                            </div>
                          )}
                        </div>
                        <dl className="cl-facts">
                          <div>
                            <dt>Order ID</dt>
                            <dd>
                              <button type="button" onClick={() => copy(id, "Order ID")}>
                                {id} <Copy size={11} />
                              </button>
                            </dd>
                          </div>
                          <div>
                            <dt>Delivery</dt>
                            <dd>{String(o["Delivery Type"] || "Standard").replace(/\s*\(.*\)$/, "")}</dd>
                          </div>
                          {(o.shippingId || o["Shipping ID"]) && (
                            <div className="wide">
                              <dt>Tracking</dt>
                              <dd>
                                <button type="button" onClick={() => copy(o.shippingId || o["Shipping ID"], "Tracking ID")}>
                                  {o.shippingId || o["Shipping ID"]} <Copy size={11} />
                                </button>
                              </dd>
                            </div>
                          )}
                          <div className="wide">
                            <dt>Ship to</dt>
                            <dd>
                              {cleanName(o["Customer Name"])} · {[o["Address"], o["City"], o["State"]].filter(Boolean).join(", ")}
                              {o["Pincode"] ? ` - ${o["Pincode"]}` : ""}
                            </dd>
                          </div>
                          {o["Order Comment"] && (
                            <div className="wide">
                              <dt>Note</dt>
                              <dd>{o["Order Comment"]}</dd>
                            </div>
                          )}
                        </dl>
                        <div className="cl-order-acts">
                          <button type="button" className="cl-btn" onClick={() => onEditOrder(o)}>
                            <Edit size={14} /> Edit order details
                          </button>
                          <button type="button" className="cl-btn ghost" onClick={() => onWallet({ phone, name: prof.name, wallet: prof.wallet })}>
                            <Wallet size={14} /> Wallet credit
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </section>
          )}

          {tab === "wallet" && (
            <section className="cl-card cl-wallet">
              <div className="cl-wallet-top">
                <div>
                  <small>Wallet balance</small>
                  <b className={prof.wallet > 0 ? "pos" : ""}>{inr(prof.wallet)}</b>
                </div>
                <button type="button" className="cl-btn" onClick={() => onWallet({ phone, name: prof.name, wallet: prof.wallet })}>
                  <Wallet size={15} /> Add, deduct or set
                </button>
              </div>
              {prof.entries.length === 0 ? (
                <div className="cl-none">No wallet entries yet.</div>
              ) : (
                <ul className="cl-ledger">
                  {prof.entries.map((e, i) => (
                    <li key={i}>
                      <span className={`cl-ledger-ic ${e.amount > 0 ? "in" : "out"}`} aria-hidden="true">
                        {e.amount > 0 ? "+" : "−"}
                      </span>
                      <span className="cl-ledger-t">
                        <b>{e.reason || (e.amount > 0 ? "Credit" : "Debit")}</b>
                        <small>
                          {e.t ? fmtDate(new Date(e.t), true) : "—"}
                          {e.orderId ? ` · #${String(e.orderId).slice(-6)}` : ""}
                        </small>
                      </span>
                      <b className={e.amount > 0 ? "pos" : "neg"}>
                        {e.amount > 0 ? "+" : "−"}
                        {inr(Math.abs(e.amount))}
                      </b>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {tab === "addresses" && (
            <section className="cl-card cl-list">
              {prof.addresses.length === 0 && <div className="cl-none">No addresses saved.</div>}
              {prof.addresses.map((a, i) => (
                <div key={i} className="cl-addr">
                  <MapPin size={16} aria-hidden="true" />
                  <span>
                    <b>{a.line}{a.pin ? ` - ${a.pin}` : ""}</b>
                    <small>
                      {a.count} order{a.count === 1 ? "" : "s"}
                      {a.last ? ` · last ${fmtDate(a.last)}` : ""}
                      {i === 0 ? " · most used" : ""}
                    </small>
                  </span>
                  <button type="button" className="cl-icon sm" onClick={() => copy(`${a.line}${a.pin ? ` - ${a.pin}` : ""}`, "Address")} aria-label="Copy address">
                    <Copy size={14} />
                  </button>
                </div>
              ))}
              <p className="cl-hint">
                <History size={13} aria-hidden="true" /> To change an address, open the order and tap Edit.
              </p>
            </section>
          )}

          {tab === "books" && (
            <section className="cl-books">
              {prof.books.length === 0 && <div className="cl-none">No books yet.</div>}
              {prof.books.map((b) => {
                const img = getBookImage(b.name);
                return (
                  <div key={b.name} className="cl-book">
                    {img ? <img src={img} alt="" loading="lazy" /> : <i>{b.name[0]}</i>}
                    <span>
                      <b>{b.name}</b>
                      <small>
                        {b.qty} cop{b.qty === 1 ? "y" : "ies"}
                        {b.orders > 1 ? ` · ${b.orders} orders` : ""}
                      </small>
                    </span>
                  </div>
                );
              })}
            </section>
          )}
        </div>
      )}
    </div>
  );
}
