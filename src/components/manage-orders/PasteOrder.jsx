"use client";

// Orders → "Paste order": paste the "🛒 New order · TheBookX" message (Telegram /
// WhatsApp alert), check what was read, fix anything, and add it to the sheet
// as a normal order row. Duplicate Order IDs are blocked.

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { X, ClipboardPaste, Check, Loader2, AlertTriangle, Plus, Trash2 } from "lucide-react";
import { deliveryTypeValue } from "@/utils/googleFormOrder";
import "./PasteOrder.css";

const STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh",
  "Chhattisgarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jammu and Kashmir", "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep",
  "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Puducherry",
  "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand",
  "West Bengal",
];
const num = (s) => Math.round(Number(String(s || "").replace(/[^\d.]/g, "")) || 0);
const title = (s) => String(s || "").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());

// Read the alert text. Works line by line, so emoji or spacing changes don't matter.
export function parseOrderMessage(text) {
  const raw = String(text || "").replace(/\r/g, "");
  const lines = raw.split("\n").map((l) => l.trim());
  const after = (re) => {
    const i = lines.findIndex((l) => re.test(l));
    return i < 0 ? "" : lines[i].replace(re, "").trim();
  };
  const out = {
    orderId: (raw.match(/\bORD\d{8,}\b/i) || [""])[0].toUpperCase(),
    name: after(/^👤\s*/),
    phone: after(/^📞\s*/).replace(/\D/g, "").slice(-10),
    address: "",
    pincode: "",
    city: "",
    state: "",
    items: [],
    mrp: 0,
    subtotal: 0,
    delivery: 0,
    deliveryLabel: "",
    total: 0,
    pay: "cod", // cod | advance | online
    advance: 0,
    collect: 0,
    faster: false,
    bookmarks: 0,
  };

  // Address: the 📍 line plus any lines after it, up to the next blank line.
  const ai = lines.findIndex((l) => /^📍/.test(l));
  if (ai >= 0) {
    const parts = [lines[ai].replace(/^📍\s*/, "")];
    for (let i = ai + 1; i < lines.length && lines[i] && !/^[📚🧾💰💳💵🚚🆔]/u.test(lines[i]); i++) parts.push(lines[i]);
    out.address = parts.join(" ").replace(/\s+/g, " ").trim();
  }
  const pins = out.address.match(/(?<!\d)\d{6}(?!\d)/g) || [];
  out.pincode = pins[pins.length - 1] || "";
  // State: prefer a name followed by a comma or a pincode ("KARNATAKA 585103")
  // over one inside a landmark ("near Goa Hotel").
  let best = null;
  for (const name of STATES) {
    const re = new RegExp(`\\b${name.replace(/ /g, "\\s+")}\\b`, "ig");
    let m;
    while ((m = re.exec(out.address))) {
      const tail = out.address.slice(m.index + m[0].length);
      const score = /^\s*,?\s*\d{6}/.test(tail) ? 3 : /^\s*(,|$)/.test(tail) ? 2 : 1;
      if (!best || score > best.score) best = { name, score };
    }
  }
  out.state = best?.name || "";
  // City: walk back from the pincode through the comma parts, skipping numbers
  // and the state, and take the first place name.
  const segs = out.address.split(",").map((x) => x.trim()).filter(Boolean);
  for (let i = segs.length - 1; i >= 0; i--) {
    const seg = segs[i].replace(/(?<!\d)\d{6,7}(?!\d)/g, "").replace(/[-–]\s*$/, "").trim();
    if (!seg || /^\d/.test(seg) || STATES.some((n) => n.toLowerCase() === seg.toLowerCase())) continue;
    if (/^[A-Za-z][A-Za-z .]{1,30}$/.test(seg)) {
      out.city = title(seg);
      break;
    }
  }

  // Items: "1. Name ×2 — ₹358" (line total).
  for (const l of lines) {
    const m = l.match(/^\d+\.\s*(.+?)\s*[×x]\s*(\d+)\s*[—–-]\s*₹\s*([\d,]+)/);
    if (m) {
      const qty = Number(m[2]) || 1;
      const total = num(m[3]);
      out.items.push({ name: m[1].trim(), qty, price: Math.round(total / qty) });
    }
  }

  const mrp = raw.match(/MRP\s*₹\s*([\d,]+)/i);
  if (mrp) out.mrp = num(mrp[1]);
  const sub = raw.match(/pay for books\s*₹\s*([\d,]+)/i);
  out.subtotal = sub ? num(sub[1]) : out.items.reduce((s, it) => s + it.qty * it.price, 0);
  const del = raw.match(/Delivery\s*\(([^)]*)\)\s*:\s*(FREE|₹\s*[\d,]+)/i);
  if (del) {
    out.deliveryLabel = del[1].trim();
    out.delivery = /free/i.test(del[2]) ? 0 : num(del[2]);
  }
  const tot = raw.match(/Total:\s*₹\s*([\d,]+)/i);
  out.total = tot ? num(tot[1]) : out.subtotal + out.delivery;
  const bm = raw.match(/Bookmarks?\s*[×x]\s*(\d+)/i);
  if (bm) out.bookmarks = Number(bm[1]) || 0;
  out.faster = /🚚\s*(Faster|Express|Thunder|Speed)/i.test(raw) || /Delivery\s*\((Faster|Express|Thunder)/i.test(raw);

  const adv = raw.match(/₹\s*(\d+)\s*advance/i);
  const collect = raw.match(/Collect at door:\s*₹\s*([\d,]+)/i) || raw.match(/collect\s*₹\s*([\d,]+)/i);
  if (adv) {
    out.pay = "advance";
    out.advance = num(adv[1]);
  } else if (/Cash on Delivery|\bCOD\b|collect/i.test(raw)) {
    out.pay = "cod";
  } else if (/paid online|UPI|prepaid|Paid ✅|Paid:/i.test(raw)) {
    out.pay = "online";
  }
  out.collect = collect ? num(collect[1]) : out.pay === "online" ? 0 : Math.max(0, out.total - out.advance);
  return out;
}

const tsFromId = (oid) => {
  const ms = Number(String(oid).replace(/\D/g, ""));
  const d = ms > 1.5e12 && ms < 2.5e12 ? new Date(ms) : new Date();
  return d.toLocaleString("en-IN", {
    day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
};

// The sheet row, keyed by real column headers (same as checkout writes).
export function rowFromParsed(p, status) {
  const books = p.items
    .filter((it) => it.name.trim())
    .map((it, i) => `${i + 1}. ${it.name.trim()} | Qty: ${it.qty} | ₹${it.price} each | Total: ₹${it.price * it.qty}`)
    .join("\n");
  const advance = p.pay === "advance" ? p.advance || 99 : 0;
  const collect = p.pay === "online" ? 0 : Math.max(0, p.total - advance);
  const phone = String(p.phone).replace(/\D/g, "").slice(-10);
  const pay = p.pay === "online" ? "UPI Payment" : p.pay === "advance" ? `COD · ₹${advance} advance` : "Cash on Delivery";
  return {
    "Order ID": p.orderId,
    "Customer Name": p.name.trim(),
    "Phone Number": phone,
    Pincode: p.pincode,
    City: p.city,
    State: p.state,
    Address: p.address,
    "Books List": books,
    "Total Amount": String(p.total),
    "Payment Type": pay,
    "Delivery Type": deliveryTypeValue(p.subtotal, !!p.faster),
    "Delivery Charge": String(p.delivery || 0),
    "Gift Wrap": p.bookmarks ? `No-Bookmark 0-${p.bookmarks}` : "No",
    "Gift Wrap Charge": "0",
    "Offer Applied": "None",
    TinyURL: phone.length === 10
      ? `https://www.thebookx.in/profile/${phone}/orders/${encodeURIComponent(p.orderId)}`
      : `https://thebookx.in?orderID=${encodeURIComponent(p.orderId)}`,
    "Order Status": status,
    ...(advance ? { "Advance Paid": "Yes" } : {}),
    Timestamp: tsFromId(p.orderId),
    "User Agent": "Added from pasted message (admin)",
    "Total MRP": String(p.mrp || p.subtotal),
    "Item Discount": String(Math.max(0, (p.mrp || p.subtotal) - p.subtotal)),
    Subtotal: String(p.subtotal),
    "Bookmark Qty": String(p.bookmarks || 0),
    "Advance Amount": String(advance),
    "COD Collectible": String(collect),
  };
}

const STATUSES = ["Processing", "Unconfirmed", "Packed", "Shipped"];

export default function PasteOrder({ open, onClose, existingIds, onAdd, portalTarget }) {
  const [text, setText] = useState("");
  const [p, setP] = useState(null);
  const [status, setStatus] = useState("Processing");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && !busy && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);

  const read = (t) => {
    setText(t);
    setErr("");
    setP(t.trim() ? parseOrderMessage(t) : null);
  };
  const set = (k, v) => setP((x) => ({ ...x, [k]: v }));
  const setItem = (i, k, v) => setP((x) => ({ ...x, items: x.items.map((it, j) => (j === i ? { ...it, [k]: v } : it)) }));

  const dupe = p?.orderId && existingIds?.has(p.orderId);
  const itemsSum = useMemo(() => (p ? p.items.reduce((s, it) => s + it.qty * it.price, 0) : 0), [p]);
  const missing = p
    ? [
        !/^ORD\d{8,}$/.test(p.orderId) && "Order ID",
        !p.name.trim() && "name",
        String(p.phone).replace(/\D/g, "").length !== 10 && "10-digit phone",
        !/^\d{6}$/.test(p.pincode) && "pincode",
        !p.items.some((it) => it.name.trim()) && "books",
        !(p.total > 0) && "total",
      ].filter(Boolean)
    : [];

  if (!open || typeof document === "undefined") return null;

  const add = async () => {
    if (!p || missing.length || dupe) return;
    setBusy(true);
    setErr("");
    try {
      await onAdd(rowFromParsed(p, status));
      setText("");
      setP(null);
      onClose();
    } catch (e) {
      setErr(e?.message || "Couldn't add the order. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const pasteFromClipboard = async () => {
    try {
      const t = await navigator.clipboard.readText();
      if (t) read(t);
    } catch {
      setErr("Clipboard is blocked here, so paste into the box instead.");
    }
  };

  return createPortal(
    <div className="po-back" onClick={() => !busy && onClose()}>
      <div className="po-sheet" role="dialog" aria-modal="true" aria-label="Paste order" onClick={(e) => e.stopPropagation()}>
        <header className="po-head">
          <div>
            <b>Paste order</b>
            <span>Paste the “New order · TheBookX” message to add it to the sheet</span>
          </div>
          <button type="button" className="po-x" onClick={onClose} disabled={busy} aria-label="Close">
            <X size={18} />
          </button>
        </header>

        <div className="po-body">
          {!p ? (
            <div className="po-paste">
              <textarea
                autoFocus
                rows={9}
                value={text}
                onChange={(e) => read(e.target.value)}
                placeholder={"🛒 New order · TheBookX\n\n👤 Name\n📞 98…\n📍 Address…\n\n📚 Items\n1. Book ×1 — ₹189\n…\n🆔 ORD…"}
              />
              <button type="button" className="po-btn" onClick={pasteFromClipboard}>
                <ClipboardPaste size={15} /> Paste from clipboard
              </button>
            </div>
          ) : (
            <>
              {dupe ? (
                <p className="po-alert bad">
                  <AlertTriangle size={15} /> <span><b>{p.orderId}</b> is already in the orders list, so it can&apos;t be added again.</span>
                </p>
              ) : missing.length ? (
                <p className="po-alert warn">
                  <AlertTriangle size={15} /> <span>Couldn&apos;t read: {missing.join(", ")}. Fill them in below.</span>
                </p>
              ) : (
                <p className="po-alert ok">
                  <Check size={15} /> <span>Read everything. Check it, then add.</span>
                </p>
              )}

              <div className="po-grid">
                <label className="po-f">
                  <span>Order ID</span>
                  <input value={p.orderId} onChange={(e) => set("orderId", e.target.value.trim().toUpperCase())} />
                </label>
                <label className="po-f">
                  <span>Status</span>
                  <select value={status} onChange={(e) => setStatus(e.target.value)}>
                    {STATUSES.map((s) => <option key={s}>{s}</option>)}
                  </select>
                </label>
                <label className="po-f">
                  <span>Name</span>
                  <input value={p.name} onChange={(e) => set("name", e.target.value)} />
                </label>
                <label className="po-f">
                  <span>Phone</span>
                  <input inputMode="numeric" value={p.phone} onChange={(e) => set("phone", e.target.value.replace(/\D/g, "").slice(-10))} />
                </label>
                <label className="po-f wide">
                  <span>Address</span>
                  <textarea rows={3} value={p.address} onChange={(e) => set("address", e.target.value)} />
                </label>
                <label className="po-f">
                  <span>Pincode</span>
                  <input inputMode="numeric" value={p.pincode} onChange={(e) => set("pincode", e.target.value.replace(/\D/g, "").slice(0, 6))} />
                </label>
                <label className="po-f">
                  <span>City</span>
                  <input value={p.city} onChange={(e) => set("city", e.target.value)} />
                </label>
                <label className="po-f">
                  <span>State</span>
                  <input list="po-states" value={p.state} onChange={(e) => set("state", e.target.value)} />
                  <datalist id="po-states">{STATES.map((s) => <option key={s} value={s} />)}</datalist>
                </label>
              </div>

              <div className="po-sec">
                <div className="po-sec-head">
                  <b>Books · {p.items.length}</b>
                  <button type="button" className="po-link" onClick={() => set("items", [...p.items, { name: "", qty: 1, price: 0 }])}>
                    <Plus size={13} /> Add book
                  </button>
                </div>
                <div className="po-items">
                  {p.items.map((it, i) => (
                    <div key={i} className="po-item">
                      <input className="nm" value={it.name} placeholder="Book name" onChange={(e) => setItem(i, "name", e.target.value)} />
                      <label>
                        ×<input inputMode="numeric" value={it.qty} onChange={(e) => setItem(i, "qty", Math.max(1, num(e.target.value)))} />
                      </label>
                      <label>
                        ₹<input inputMode="numeric" value={it.price} onChange={(e) => setItem(i, "price", num(e.target.value))} />
                      </label>
                      <button type="button" className="po-del" aria-label="Remove book" onClick={() => set("items", p.items.filter((_, j) => j !== i))}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="po-sec">
                <div className="po-sec-head"><b>Payment</b></div>
                <div className="po-seg" role="group" aria-label="Payment">
                  {[["cod", "Full COD"], ["advance", "₹99 advance + COD"], ["online", "Paid online"]].map(([k, l]) => (
                    <button key={k} type="button" className={p.pay === k ? "on" : ""} onClick={() => set("pay", k)}>{l}</button>
                  ))}
                </div>
                <div className="po-bill">
                  <span>MRP</span><b>₹{(p.mrp || 0).toLocaleString("en-IN")}</b>
                  <span>Books</span><b>₹{p.subtotal.toLocaleString("en-IN")}{itemsSum !== p.subtotal && <em> (lines add up to ₹{itemsSum})</em>}</b>
                  <span>Delivery</span><b>{p.delivery ? `₹${p.delivery}` : "Free"} · {p.faster ? "Faster" : "Standard"}</b>
                  <label className="po-tot"><span>Total</span><input inputMode="numeric" value={p.total} onChange={(e) => set("total", num(e.target.value))} /></label>
                  <span>Collect at door</span>
                  <b className="po-collect">₹{(p.pay === "online" ? 0 : Math.max(0, p.total - (p.pay === "advance" ? p.advance || 99 : 0))).toLocaleString("en-IN")}</b>
                </div>
              </div>
            </>
          )}
          {err && <p className="po-alert bad"><AlertTriangle size={15} /> <span>{err}</span></p>}
        </div>

        <footer className="po-foot">
          {p ? (
            <button type="button" className="po-btn" onClick={() => read("")} disabled={busy}>Paste another</button>
          ) : (
            <span className="po-hint">Nothing is saved until you press Add order.</span>
          )}
          <button type="button" className="po-btn primary" onClick={add} disabled={!p || busy || dupe || missing.length > 0}>
            {busy ? <Loader2 size={15} className="mo-spin" /> : <Check size={15} />}
            {busy ? "Adding…" : "Add order"}
          </button>
        </footer>
      </div>
    </div>,
    portalTarget ? portalTarget() : document.body,
  );
}
