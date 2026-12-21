"use client";

// Orders → "Add order": type an order in by hand (customer, date, books from
// the catalogue, add-ons, payment) and the bill works itself out with the same
// rules as checkout. "Paste message" is the second tab: it reads the
// "🛒 New order · TheBookX" alert and fills this same form for a check.

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  X, ClipboardPaste, Check, Loader2, AlertTriangle, Plus, Minus, Trash2, Search, PenLine, Gift,
  Bookmark, Zap, Truck, ShieldCheck, RotateCcw, History, MapPin, User, BookOpen, Wallet,
} from "lucide-react";
import { books as ALL_BOOKS } from "@/utils/book";
import { getDeliveryCharge, isCareFeeBand } from "@/utils/cartOffers";
import { encodeAddonsField } from "@/utils/addonsField";
import { deliveryTypeValue } from "@/utils/googleFormOrder";
import { lookupPincode } from "@/lib/pincodeLookup";
import BookCoverImg from "@/components/BookCoverImg";
import { parseOrderMessage } from "./PasteOrder";
import "./PasteOrder.css";
import "./AddOrder.css";

const DRAFT = "mo_add_order_draft";
const STATUSES = ["Processing", "Unconfirmed", "Packed", "Shipped"];
const BOOKMARK_UNIT = 5; // first bookmark free, then ₹5 each (as checkout)
const COD_ADVANCE = 99;
const num = (s) => Math.round(Number(String(s ?? "").replace(/[^\d.]/g, "")) || 0);
const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
const last10 = (s) => String(s || "").replace(/\D/g, "").slice(-10);
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

// Same price rules as checkout.
export function safePackPrice(subtotal) {
  const t = Number(subtotal) || 0;
  if (t >= 599 && t <= 899) return 0;
  if (t > 1000) return 29;
  return 19;
}
export const giftWrapPrice = (subtotal) => ((Number(subtotal) || 0) > 500 ? 35 : 15);

// The whole bill from the form. Pure, so it can be unit-checked.
export function billFor(f) {
  const lines = (f.lines || []).filter((l) => String(l.name || "").trim() && l.qty > 0);
  const subtotal = lines.reduce((s, l) => s + l.qty * (Number(l.price) || 0), 0);
  const mrp = lines.reduce((s, l) => s + l.qty * (Number(l.mrp) || Number(l.price) || 0), 0);
  const hasOne = lines.some((l) => Number(l.price) === 1);
  const discount = Math.min(subtotal, Math.max(0, Number(f.discount) || 0));
  const delivery = lines.length ? getDeliveryCharge(subtotal, !!f.faster, hasOne) : 0;
  const care = lines.length && isCareFeeBand(subtotal, hasOne) ? getDeliveryCharge(subtotal, false, hasOne) : 0;
  const pack = f.pack && lines.length ? safePackPrice(subtotal) : 0;
  const bmQty = Math.max(0, Number(f.bookmarks) || 0);
  const bmCharge = Math.max(0, bmQty - 1) * BOOKMARK_UNIT;
  const gift = f.gift && lines.length ? giftWrapPrice(subtotal) : 0;
  const raw = subtotal - discount + delivery + pack + bmCharge + gift;
  const codFee = f.pay === "cod" && f.codFee && lines.length ? Math.max(29, Math.round(raw * 0.059)) : 0;
  const auto = raw + codFee;
  const override = f.totalOverride != null && f.totalOverride !== "" ? Math.max(0, num(f.totalOverride)) : null;
  const total = override ?? auto;
  const advance = f.pay === "advance" ? COD_ADVANCE : 0;
  const collect = f.pay === "online" ? 0 : Math.max(0, total - advance);
  return { lines, subtotal, mrp, hasOne, discount, delivery, care, pack, bmQty, bmCharge, gift, codFee, auto, override, total, advance, collect };
}

// "21/12/2026, 10:15:00" (24-hour), the same shape as the sheet's Timestamp column.
const stamp = (d) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}, ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
};
// <input type="datetime-local"> value for a date (local time).
const localInput = (d) => {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

// The sheet row, keyed by the real column headers checkout writes.
export function rowFromForm(f, b) {
  const when = f.when ? new Date(f.when) : new Date();
  const phone = last10(f.phone);
  const recv = last10(f.receiver);
  const books = b.lines
    .map((l, i) => `${i + 1}. ${l.name.trim()} | Qty: ${l.qty} | ₹${l.price} each | Total: ₹${l.price * l.qty}`)
    .join("\n");
  const pay = f.pay === "online" ? "UPI Payment" : f.pay === "advance" ? `COD · ₹${COD_ADVANCE} advance` : "Cash on Delivery";
  return {
    "Order ID": f.orderId,
    "Customer Name": f.name.trim(),
    "Phone Number": phone,
    Pincode: f.pincode,
    City: f.city.trim(),
    State: f.state.trim(),
    Address: f.address.trim(),
    "Books List": books,
    "Total Amount": String(b.total),
    "Payment Type": pay,
    "Delivery Type": deliveryTypeValue(b.subtotal, !!f.faster),
    "Delivery Charge": String(b.delivery),
    "Gift Wrap": encodeAddonsField({ giftOn: !!f.gift, bookmarkQty: b.bmQty, bookmarkFree: Math.min(1, b.bmQty), message: f.giftNote || "" }),
    "Gift Wrap Charge": String(b.gift),
    "Offer Applied": b.discount ? `Admin discount ₹${b.discount}` : "None",
    TinyURL: phone.length === 10
      ? `https://www.thebookx.in/profile/${phone}/orders/${encodeURIComponent(f.orderId)}`
      : `https://thebookx.in?orderID=${encodeURIComponent(f.orderId)}`,
    "Order Status": f.status,
    "Advance Paid": f.pay === "advance" ? "Yes" : "No",
    // Both "Timestamp" columns (A and B share the header) are filled on append.
    Timestamp: stamp(when),
    "Timestamp (D)": stamp(when),
    "User Agent": f.fromPaste ? "Added from pasted message (admin)" : "Added manually (admin)",
    "Total MRP": String(b.mrp),
    "Item Discount": String(Math.max(0, b.mrp - b.subtotal)),
    Subtotal: String(b.subtotal),
    "Offer Discount": String(b.discount),
    "Bookmark Qty": String(b.bmQty),
    "Bookmark Charge": String(b.bmCharge),
    "COD Fee": String(b.codFee),
    "Handling & Care": String(b.care),
    "Advance Amount": String(b.advance),
    "COD Collectible": String(b.collect),
    "Safe Packaging": f.pack ? (b.pack > 0 ? `Yes · ₹${b.pack}` : "Yes · Free") : "No",
    "Receiver Number": /^[6-9]\d{9}$/.test(recv) && recv !== phone ? recv : "",
  };
}

const blank = () => ({
  orderId: `ORD${Date.now()}`,
  fromPaste: false,
  phone: "",
  receiver: "",
  name: "",
  address: "",
  pincode: "",
  city: "",
  state: "",
  when: localInput(new Date()),
  lines: [],
  bookmarks: 1,
  pack: true,
  gift: false,
  giftNote: "",
  faster: false,
  pay: "cod",
  codFee: true,
  discount: 0,
  totalOverride: null,
  status: "Processing",
});

const findBook = (name) => {
  const n = norm(name);
  if (!n) return null;
  return (
    ALL_BOOKS.find((b) => norm(b.name) === n) ||
    ALL_BOOKS.find((b) => norm(b.name).startsWith(n) || n.startsWith(norm(b.name))) ||
    null
  );
};
const lineFromBook = (b, qty = 1) => ({
  key: `${b.id || b.name}-${Math.random().toString(36).slice(2, 7)}`,
  id: b.id || "",
  name: b.name,
  image: b.image || "",
  author: b.author || "",
  price: Number(b.discountedPrice) || 0,
  mrp: Number(b.originalPrice) || Number(b.discountedPrice) || 0,
  qty,
  stock: Number(b.stock) || 0,
});

export default function AddOrder({ open, onClose, orders = [], existingIds, onAdd, portalTarget }) {
  const [tab, setTab] = useState("form"); // form | paste
  const [f, setF] = useState(blank);
  const [restored, setRestored] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteNote, setPasteNote] = useState("");
  const [q, setQ] = useState("");
  const [showOos, setShowOos] = useState(false);
  const [pinInfo, setPinInfo] = useState(null); // { ok, city, state } | "busy"
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [tried, setTried] = useState(false);
  const bodyRef = useRef(null);
  const secRef = { customer: useRef(null), books: useRef(null) };

  // Bring back an unsaved order (closing by mistake shouldn't lose it).
  useEffect(() => {
    if (!open) return;
    try {
      const d = JSON.parse(localStorage.getItem(DRAFT) || "null");
      if (d && (d.phone || d.name || d.lines?.length)) {
        setF({ ...blank(), ...d });
        setRestored(true);
      }
    } catch {}
  }, [open]);
  useEffect(() => {
    if (!open) return undefined;
    const t = setTimeout(() => {
      try {
        if (f.phone || f.name || f.lines.length) localStorage.setItem(DRAFT, JSON.stringify(f));
        else localStorage.removeItem(DRAFT);
      } catch {}
    }, 300);
    return () => clearTimeout(t);
  }, [f, open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);

  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const patch = (p) => setF((x) => ({ ...x, ...p }));
  const setLine = (key, p) => setF((x) => ({ ...x, lines: x.lines.map((l) => (l.key === key ? { ...l, ...p } : l)) }));

  // Pincode → city and state (India Post, cached per browser).
  useEffect(() => {
    if (!/^\d{6}$/.test(f.pincode)) {
      setPinInfo(null);
      return undefined;
    }
    let live = true;
    setPinInfo("busy");
    lookupPincode(f.pincode).then((r) => {
      if (!live) return;
      setPinInfo(r);
      if (r?.ok) setF((x) => ({ ...x, city: x.city || r.city || "", state: x.state || r.state || "" }));
    });
    return () => {
      live = false;
    };
  }, [f.pincode]);

  // Earlier orders from this number: one tap fills the details.
  const past = useMemo(() => {
    const p = last10(f.phone);
    if (p.length !== 10) return [];
    return orders.filter((o) => last10(o["Phone Number"]) === p);
  }, [orders, f.phone]);
  const lastOrder = past[0] || null;
  const recentDupe = useMemo(() => {
    const t = f.when ? new Date(f.when).getTime() : Date.now();
    return past.find((o) => {
      const ms = Number(String(o["Order ID"] || "").replace(/\D/g, ""));
      return ms > 1.5e12 && Math.abs(t - ms) < 36 * 3600e3 && !/cancel|reject/i.test(o["Order Status"] || o.status || "");
    });
  }, [past, f.when]);
  const useLast = () => {
    if (!lastOrder) return;
    patch({
      name: lastOrder["Customer Name"] || f.name,
      address: lastOrder["Address"] || f.address,
      pincode: String(lastOrder["Pincode"] || f.pincode).replace(/\D/g, "").slice(0, 6),
      city: lastOrder["City"] || f.city,
      state: lastOrder["State"] || f.state,
    });
  };

  // Catalogue search: in-stock first; most-ordered when the box is empty.
  const popular = useMemo(() => {
    const c = new Map();
    orders.slice(0, 400).forEach((o) => (o.parsedBooks || []).forEach((b) => c.set(norm(b.name), (c.get(norm(b.name)) || 0) + (Number(b.quantity) || 1))));
    return ALL_BOOKS.filter((b) => (Number(b.stock) || 0) > 0)
      .map((b) => [b, c.get(norm(b.name)) || 0])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([b]) => b);
  }, [orders]);
  const results = useMemo(() => {
    const t = norm(q);
    if (!t) return { list: popular, oos: 0 };
    const words = t.split(" ");
    const hit = ALL_BOOKS.filter((b) => {
      const h = norm(`${b.name} ${b.author || ""}`);
      return words.every((w) => h.includes(w));
    });
    const inStock = hit.filter((b) => (Number(b.stock) || 0) > 0);
    const oos = hit.length - inStock.length;
    return { list: (showOos ? [...inStock, ...hit.filter((b) => !((Number(b.stock) || 0) > 0))] : inStock).slice(0, 30), oos };
  }, [q, popular, showOos]);
  const qtyOf = (b) => f.lines.filter((l) => l.id && l.id === b.id).reduce((s, l) => s + l.qty, 0);
  const addBook = (b) => {
    setF((x) => {
      const i = x.lines.findIndex((l) => l.id && l.id === b.id);
      if (i >= 0) return { ...x, lines: x.lines.map((l, j) => (j === i ? { ...l, qty: l.qty + 1 } : l)) };
      return { ...x, lines: [...x.lines, lineFromBook(b)] };
    });
  };
  const addCustom = () =>
    setF((x) => ({ ...x, lines: [...x.lines, { key: `c-${Date.now()}`, id: "", name: "", image: "", price: 0, mrp: 0, qty: 1, stock: 0, custom: true }] }));

  const bill = useMemo(() => billFor(f), [f]);
  const dupeId = existingIds?.has(String(f.orderId).toUpperCase());
  const missing = [
    last10(f.phone).length !== 10 && ["phone", "customer"],
    !f.name.trim() && ["name", "customer"],
    f.address.trim().length < 8 && ["address", "customer"],
    !/^\d{6}$/.test(f.pincode) && ["pincode", "customer"],
    !bill.lines.length && ["a book", "books"],
    bill.lines.some((l) => !(Number(l.price) >= 0)) && ["prices", "books"],
  ].filter(Boolean);

  // Paste tab: read the message, then fill the form with it.
  const readPaste = (t) => {
    setPasteText(t);
    setErr("");
    if (!t.trim()) return;
    const p = parseOrderMessage(t);
    if (!p.name && !p.phone && !p.items.length) return;
    const lines = p.items.map((it) => {
      const b = findBook(it.name);
      return b ? { ...lineFromBook(b, it.qty), price: it.price } : { key: `c-${Math.random()}`, id: "", name: it.name, image: "", price: it.price, mrp: it.price, qty: it.qty, stock: 0, custom: true };
    });
    const ms = Number(String(p.orderId).replace(/\D/g, ""));
    const next = {
      ...blank(),
      orderId: p.orderId || `ORD${Date.now()}`,
      fromPaste: true,
      phone: p.phone,
      name: p.name,
      address: p.address,
      pincode: p.pincode,
      city: p.city,
      state: p.state,
      when: localInput(ms > 1.5e12 && ms < 2.5e12 ? new Date(ms) : new Date()),
      lines,
      bookmarks: p.bookmarks || 0,
      faster: !!p.faster,
      pay: p.pay,
    };
    // The message total is what the shopper was charged (coupons, wallet…):
    // keep it when our rules come out different.
    const auto = billFor(next).auto;
    if (p.total > 0 && p.total !== auto) next.totalOverride = p.total;
    setF(next);
    setPasteNote(
      `Filled from the message${p.orderId ? ` (${p.orderId})` : ""}. ` +
        (next.totalOverride != null ? `Total kept at ${inr(p.total)} as charged. ` : "") +
        "Check it, then add.",
    );
    setTab("form");
    setTimeout(() => bodyRef.current?.scrollTo({ top: 0 }), 0);
  };
  const pasteFromClipboard = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t) readPaste(t);
    } catch {
      setErr("Clipboard is blocked here, so paste into the box instead.");
    }
  };

  const startFresh = () => {
    setF(blank());
    setRestored(false);
    setPasteNote("");
    setPasteText("");
    setTried(false);
    try {
      localStorage.removeItem(DRAFT);
    } catch {}
  };

  if (!open || typeof document === "undefined") return null;

  const add = async () => {
    setTried(true);
    if (missing.length) {
      secRef[missing[0][1]]?.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }
    if (dupeId) return;
    setBusy(true);
    setErr("");
    try {
      await onAdd(rowFromForm(f, bill));
      try {
        localStorage.removeItem(DRAFT);
      } catch {}
      setF(blank());
      onClose();
    } catch (e) {
      setErr(e?.message || "Couldn't add the order. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const bad = (k) => tried && missing.some(([m]) => m === k);
  const pinOk = pinInfo && pinInfo !== "busy" && pinInfo.ok;

  return createPortal(
    <div className="po-back" onClick={() => !busy && onClose()}>
      <div className="po-sheet ao-sheet" role="dialog" aria-modal="true" aria-label="Add order" onClick={(e) => e.stopPropagation()}>
        <header className="po-head ao-head">
          <div>
            <b>Add order</b>
            <span>
              {f.orderId} · {f.fromPaste ? "from a pasted message" : "typed in"}
            </span>
          </div>
          <button type="button" className="po-x" onClick={onClose} disabled={busy} aria-label="Close">
            <X size={18} />
          </button>
        </header>
        <div className="ao-tabs" role="tablist" aria-label="How to add">
          <button type="button" role="tab" aria-selected={tab === "form"} className={tab === "form" ? "on" : ""} onClick={() => setTab("form")}>
            <PenLine size={14} /> Fill in
          </button>
          <button type="button" role="tab" aria-selected={tab === "paste"} className={tab === "paste" ? "on" : ""} onClick={() => setTab("paste")}>
            <ClipboardPaste size={14} /> Paste message
          </button>
        </div>

        <div className="po-body ao-body" ref={bodyRef}>
          {tab === "paste" ? (
            <div className="po-paste">
              <p className="ao-muted">Paste the “New order · TheBookX” message. It fills the form so you can check it before adding.</p>
              <textarea
                autoFocus
                rows={9}
                value={pasteText}
                onChange={(e) => readPaste(e.target.value)}
                placeholder={"🛒 New order · TheBookX\n\n👤 Name\n📞 98…\n📍 Address…\n\n📚 Items\n1. Book ×1 — ₹189\n…\n🆔 ORD…"}
              />
              <button type="button" className="po-btn" onClick={pasteFromClipboard}>
                <ClipboardPaste size={15} /> Paste from clipboard
              </button>
              {pasteText.trim() && <p className="po-alert warn"><AlertTriangle size={15} /> <span>Couldn&apos;t read a name, phone or books from that. Check it&apos;s the full message.</span></p>}
            </div>
          ) : (
            <>
              {restored && (
                <p className="po-alert ok ao-row">
                  <History size={15} /> <span>Brought back the order you hadn&apos;t added yet.</span>
                  <button type="button" className="po-link" onClick={startFresh}>Start fresh</button>
                </p>
              )}
              {pasteNote && <p className="po-alert ok"><Check size={15} /> <span>{pasteNote}</span></p>}
              {dupeId && (
                <p className="po-alert bad"><AlertTriangle size={15} /> <span><b>{f.orderId}</b> is already in the orders list, so it can&apos;t be added again.</span></p>
              )}

              {/* 1 · Customer */}
              <section className="ao-sec" ref={secRef.customer}>
                <h3><User size={15} /> Customer</h3>
                <div className="po-grid">
                  <label className={`po-f${bad("phone") ? " ao-bad" : ""}`}>
                    <span>Phone</span>
                    <input inputMode="numeric" autoComplete="off" placeholder="10-digit mobile" value={f.phone} onChange={(e) => set("phone", e.target.value.replace(/\D/g, "").slice(-10))} />
                  </label>
                  <label className={`po-f${bad("name") ? " ao-bad" : ""}`}>
                    <span>Name</span>
                    <input value={f.name} placeholder="Full name" onChange={(e) => set("name", e.target.value)} />
                  </label>
                  {lastOrder && (
                    <div className="ao-known wide">
                      <span>
                        <b>{past.length} earlier order{past.length === 1 ? "" : "s"}</b> · {lastOrder["Customer Name"]}, {lastOrder["City"] || lastOrder["Pincode"]}
                      </span>
                      <button type="button" className="po-btn" onClick={useLast}>Use these details</button>
                    </div>
                  )}
                  {recentDupe && (
                    <p className="po-alert warn wide">
                      <AlertTriangle size={15} /> <span>This number already has {recentDupe["Order ID"]} ({recentDupe["Order Status"] || recentDupe.status}) from around the same time. Make sure it isn&apos;t the same order.</span>
                    </p>
                  )}
                  <label className={`po-f wide${bad("address") ? " ao-bad" : ""}`}>
                    <span>Address</span>
                    <textarea rows={2} value={f.address} placeholder="House, street, area, landmark" onChange={(e) => set("address", e.target.value)} />
                  </label>
                  <label className={`po-f${bad("pincode") ? " ao-bad" : ""}`}>
                    <span>Pincode</span>
                    <input inputMode="numeric" value={f.pincode} placeholder="6 digits" onChange={(e) => set("pincode", e.target.value.replace(/\D/g, "").slice(0, 6))} />
                    {pinInfo === "busy" ? (
                      <small className="ao-hint"><Loader2 size={11} className="mo-spin" /> Looking up…</small>
                    ) : pinOk ? (
                      <small className="ao-hint ok"><MapPin size={11} /> {pinInfo.city}, {pinInfo.state}</small>
                    ) : pinInfo && pinInfo.ok === false ? (
                      <small className="ao-hint bad">India Post doesn&apos;t know this pincode</small>
                    ) : null}
                  </label>
                  <label className="po-f">
                    <span>Order date &amp; time</span>
                    <input type="datetime-local" value={f.when} onChange={(e) => set("when", e.target.value)} />
                  </label>
                  <label className="po-f">
                    <span>City</span>
                    <input value={f.city} onChange={(e) => set("city", e.target.value)} />
                  </label>
                  <label className="po-f">
                    <span>State</span>
                    <input value={f.state} onChange={(e) => set("state", e.target.value)} />
                  </label>
                  <label className="po-f wide">
                    <span>Receiver number (optional)</span>
                    <input inputMode="numeric" placeholder="If someone else takes the parcel" value={f.receiver} onChange={(e) => set("receiver", e.target.value.replace(/\D/g, "").slice(-10))} />
                  </label>
                </div>
              </section>

              {/* 2 · Books */}
              <section className="ao-sec" ref={secRef.books}>
                <h3>
                  <BookOpen size={15} /> Books
                  {bill.lines.length > 0 && <em>{bill.lines.reduce((s, l) => s + l.qty, 0)} · {inr(bill.subtotal)}</em>}
                </h3>
                {f.lines.length > 0 && (
                  <div className="ao-lines">
                    {f.lines.map((l) => (
                      <div key={l.key} className="ao-line">
                        {l.image ? <BookCoverImg thumb src={l.image} name={l.name} className="ao-cv" /> : <span className="ao-cv ph"><BookOpen size={14} /></span>}
                        <div className="ao-line-main">
                          {l.custom ? (
                            <input className="ao-line-name" placeholder="Book name" value={l.name} onChange={(e) => setLine(l.key, { name: e.target.value })} />
                          ) : (
                            <b>{l.name}</b>
                          )}
                          <span className="ao-line-sub">
                            ₹<input inputMode="numeric" aria-label="Price each" value={l.price} onChange={(e) => setLine(l.key, { price: num(e.target.value) })} />
                            each
                            {!l.custom && l.stock <= 0 && <i className="ao-oos">Out of stock</i>}
                            {!l.custom && l.stock > 0 && l.qty > l.stock && <i className="ao-oos">Only {l.stock} in stock</i>}
                          </span>
                        </div>
                        <div className="ao-step" role="group" aria-label="Quantity">
                          <button type="button" aria-label="One less" onClick={() => (l.qty <= 1 ? set("lines", f.lines.filter((x) => x.key !== l.key)) : setLine(l.key, { qty: l.qty - 1 }))}>
                            {l.qty <= 1 ? <Trash2 size={13} /> : <Minus size={13} />}
                          </button>
                          <b>{l.qty}</b>
                          <button type="button" aria-label="One more" onClick={() => setLine(l.key, { qty: l.qty + 1 })}><Plus size={13} /></button>
                        </div>
                        <b className="ao-line-tot">{inr(l.qty * l.price)}</b>
                      </div>
                    ))}
                  </div>
                )}
                <label className={`ao-search${bad("a book") ? " ao-bad" : ""}`}>
                  <Search size={15} aria-hidden="true" />
                  <input type="search" placeholder="Search books or authors" value={q} onChange={(e) => setQ(e.target.value)} />
                  {q && <button type="button" aria-label="Clear" onClick={() => setQ("")}><X size={14} /></button>}
                </label>
                <div className="ao-results">
                  {!q && <p className="ao-muted small">Most ordered, in stock</p>}
                  {results.list.map((b) => {
                    const inCart = qtyOf(b);
                    const st = Number(b.stock) || 0;
                    return (
                      <button key={b.id || b.name} type="button" className={`ao-res${inCart ? " in" : ""}${st <= 0 ? " oos" : ""}`} onClick={() => addBook(b)}>
                        <BookCoverImg thumb src={b.image} name={b.name} className="ao-cv" />
                        <span className="ao-res-main">
                          <b>{b.name}</b>
                          <small>{b.author}</small>
                        </span>
                        <span className="ao-res-r">
                          <b>{inr(b.discountedPrice)}</b>
                          <small className={st <= 0 ? "bad" : st <= 5 ? "low" : ""}>{st <= 0 ? "Out of stock" : `${st} in stock`}</small>
                        </span>
                        <span className="ao-res-add" aria-hidden="true">{inCart ? <><Check size={13} /> {inCart}</> : <Plus size={14} />}</span>
                      </button>
                    );
                  })}
                  {q && !results.list.length && <p className="ao-muted small">No book in stock matches “{q}”.</p>}
                  <div className="ao-res-foot">
                    {q && results.oos > 0 && (
                      <button type="button" className="po-link" onClick={() => setShowOos((v) => !v)}>
                        {showOos ? "Hide" : "Show"} {results.oos} out of stock
                      </button>
                    )}
                    <button type="button" className="po-link" onClick={addCustom}><Plus size={13} /> Book not in the list</button>
                  </div>
                </div>
              </section>

              {/* 3 · Add-ons and delivery */}
              <section className="ao-sec">
                <h3><Gift size={15} /> Add-ons &amp; delivery</h3>
                <div className="ao-addons">
                  <div className="ao-addon">
                    <Bookmark size={16} />
                    <span><b>Bookmarks</b><small>First free, then ₹{BOOKMARK_UNIT} each</small></span>
                    <div className="ao-step">
                      <button type="button" aria-label="One less bookmark" onClick={() => set("bookmarks", Math.max(0, f.bookmarks - 1))}><Minus size={13} /></button>
                      <b>{f.bookmarks}</b>
                      <button type="button" aria-label="One more bookmark" onClick={() => set("bookmarks", Math.min(10, f.bookmarks + 1))}><Plus size={13} /></button>
                    </div>
                  </div>
                  <button type="button" className={`ao-addon tog${f.pack ? " on" : ""}`} aria-pressed={f.pack} onClick={() => set("pack", !f.pack)}>
                    <ShieldCheck size={16} />
                    <span><b>Safe packaging</b><small>{bill.lines.length ? (safePackPrice(bill.subtotal) ? `₹${safePackPrice(bill.subtotal)}` : "Free for this order") : "₹19 · free ₹599–₹899"}</small></span>
                    <i className="ao-sw" aria-hidden="true" />
                  </button>
                  <button type="button" className={`ao-addon tog${f.gift ? " on" : ""}`} aria-pressed={f.gift} onClick={() => set("gift", !f.gift)}>
                    <Gift size={16} />
                    <span><b>Gift wrap</b><small>₹{giftWrapPrice(bill.subtotal)}</small></span>
                    <i className="ao-sw" aria-hidden="true" />
                  </button>
                  {f.gift && (
                    <label className="po-f ao-note">
                      <span>Gift note (optional)</span>
                      <input value={f.giftNote} onChange={(e) => set("giftNote", e.target.value)} />
                    </label>
                  )}
                </div>
                <div className="po-seg" role="group" aria-label="Delivery speed">
                  <button type="button" className={!f.faster ? "on" : ""} onClick={() => set("faster", false)}>
                    <Truck size={13} /> Standard · {bill.lines.length ? (getDeliveryCharge(bill.subtotal, false, bill.hasOne) ? inr(getDeliveryCharge(bill.subtotal, false, bill.hasOne)) : "Free") : "—"}
                  </button>
                  <button type="button" className={f.faster ? "on" : ""} onClick={() => set("faster", true)}>
                    <Zap size={13} /> Faster · {bill.lines.length ? inr(getDeliveryCharge(bill.subtotal, true, bill.hasOne)) : "—"}
                  </button>
                </div>
              </section>

              {/* 4 · Payment and status */}
              <section className="ao-sec">
                <h3><Wallet size={15} /> Payment &amp; status</h3>
                <div className="po-seg ao-pay" role="group" aria-label="Payment">
                  {[["cod", "Full COD"], ["advance", "₹99 + COD"], ["online", "Paid online"]].map(([k, l]) => (
                    <button key={k} type="button" className={`${k}${f.pay === k ? " on" : ""}`} onClick={() => set("pay", k)}>{l}</button>
                  ))}
                </div>
                {f.pay === "cod" && (
                  <button type="button" className={`ao-addon tog slim${f.codFee ? " on" : ""}`} aria-pressed={f.codFee} onClick={() => set("codFee", !f.codFee)}>
                    <span><b>COD fee</b><small>As checkout: 5.9%, at least ₹29</small></span>
                    <i className="ao-sw" aria-hidden="true" />
                  </button>
                )}
                <div className="po-grid">
                  <label className="po-f">
                    <span>Discount (₹)</span>
                    <input inputMode="numeric" value={f.discount || ""} placeholder="0" onChange={(e) => set("discount", num(e.target.value))} />
                  </label>
                  <label className="po-f">
                    <span>Status</span>
                    <select value={f.status} onChange={(e) => set("status", e.target.value)}>
                      {STATUSES.map((s) => <option key={s}>{s}</option>)}
                    </select>
                  </label>
                </div>
              </section>

              {/* Bill */}
              <section className="ao-bill" aria-label="Bill">
                {bill.mrp > bill.subtotal && <><span>MRP</span><b className="strike">{inr(bill.mrp)}</b></>}
                <span>Books</span><b>{inr(bill.subtotal)}</b>
                {bill.discount > 0 && <><span>Discount</span><b className="good">−{inr(bill.discount)}</b></>}
                <span>{bill.care && !f.faster ? "Handling & care" : `Delivery · ${f.faster ? "Faster" : "Standard"}`}</span><b>{bill.delivery ? inr(bill.delivery) : "Free"}</b>
                {f.pack && <><span>Safe packaging</span><b>{bill.pack ? inr(bill.pack) : "Free"}</b></>}
                {bill.bmQty > 0 && <><span>Bookmarks ×{bill.bmQty}</span><b>{bill.bmCharge ? inr(bill.bmCharge) : "Free"}</b></>}
                {f.gift && <><span>Gift wrap</span><b>{inr(bill.gift)}</b></>}
                {bill.codFee > 0 && <><span>COD fee</span><b>{inr(bill.codFee)}</b></>}
                <span className="tot">Total</span>
                <span className="ao-tot">
                  <input
                    inputMode="numeric"
                    aria-label="Total"
                    value={bill.override != null ? f.totalOverride : bill.auto}
                    onChange={(e) => set("totalOverride", e.target.value === "" ? "" : num(e.target.value))}
                  />
                </span>
                {bill.override != null && (
                  <span className="ao-auto">
                    Worked out: {inr(bill.auto)}
                    <button type="button" className="po-link" onClick={() => set("totalOverride", null)}><RotateCcw size={12} /> Use it</button>
                  </span>
                )}
                {bill.advance > 0 && <><span>Advance paid</span><b className="good">−{inr(bill.advance)}</b></>}
                <span>Collect at door</span><b className="collect">{inr(bill.collect)}</b>
              </section>
            </>
          )}
          {err && <p className="po-alert bad"><AlertTriangle size={15} /> <span>{err}</span></p>}
        </div>

        <footer className="po-foot ao-foot">
          <div className="ao-foot-l">
            {tab === "form" && bill.lines.length > 0 ? (
              <>
                <b>{inr(bill.total)}</b>
                <small>{f.pay === "online" ? "Paid online" : `Collect ${inr(bill.collect)}`}</small>
              </>
            ) : (
              <small>Nothing is saved until you press Add order.</small>
            )}
            {tried && missing.length > 0 && <small className="bad">Still needed: {missing.map(([m]) => m).join(", ")}</small>}
          </div>
          <button type="button" className="po-btn primary" onClick={tab === "paste" ? () => setTab("form") : add} disabled={busy || dupeId}>
            {busy ? <Loader2 size={15} className="mo-spin" /> : <Check size={15} />}
            {busy ? "Adding…" : tab === "paste" ? "Fill in instead" : "Add order"}
          </button>
        </footer>
      </div>
    </div>,
    portalTarget ? portalTarget() : document.body,
  );
}
