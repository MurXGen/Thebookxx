"use client";

import { useState } from "react";
import { createPortal } from "react-dom";
import { MessageCircle, Minus, Plus, X } from "lucide-react";

// Wallet modal for the Customers tab. Admin picks what the credit is for (a
// book refund picks books from one of the customer's orders), saves it to the
// Wallet sheet, then can tell the customer on WhatsApp.
const WALLET_URL = "https://thebookx.in/wallet";
const WALLET_PURPOSES = [
  { k: "book", label: "Refund for a book" },
  { k: "cancel", label: "Order cancelled", reason: "Refund for cancelled order", why: "for your cancelled order" },
  { k: "delay", label: "Delay", reason: "Compensation for delay", why: "for the delay with your order" },
  { k: "goodwill", label: "Goodwill", reason: "Goodwill credit", why: "as a goodwill credit" },
  { k: "fix", label: "Correction", reason: "Correction", why: "as a correction to your balance" },
  { k: "other", label: "Other", reason: "", why: "" },
];
// Why a book is refunded: sheet label + how the customer reads it (one / many).
const BOOK_REFUND_WHY = [
  { label: "Out of stock", one: "because it was out of stock", many: "because they were out of stock" },
  { label: "Damaged", one: "because it arrived damaged", many: "because they arrived damaged" },
  { label: "Wrong book", one: "because the wrong book was sent", many: "because the wrong books were sent" },
  { label: "Missing", one: "because it was missing from your parcel", many: "because they were missing from your parcel" },
  { label: "Returned", one: "for your return", many: "for your return" },
];
const refundUnit = (b) => {
  const q = Number(b?.quantity) || 1;
  return Number(b?.price) || (Number(b?.total) || 0) / q || 0;
};
const orderTotalOf = (o) =>
  Math.round(Number(String(o?.["Total Amount"] ?? "").replace(/[^\d.]/g, "")) || Number(o?.revenue) || 0);

// Append one signed row to the Wallet tab and report what really happened:
// appendWalletTx ignores a rejected write, which is not safe to tell a
// customer about.
export async function postWalletRow(phone, { amount, reason, orderId = "", at = null }) {
  const d = at || new Date();
  const p2 = (n) => String(n).padStart(2, "0");
  const res = await fetch("/api/order-write", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action: "append",
      target: "wallet",
      data: {
        Timestamp: `${p2(d.getDate())}/${p2(d.getMonth() + 1)}/${d.getFullYear()} ${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`,
        "Phone Number": String(phone || "").replace(/\D/g, "").slice(-10),
        Amount: String(amount),
        Type: amount >= 0 ? "Credit" : "Debit",
        Reason: reason,
        "Order ID": String(orderId || ""),
      },
    }),
  });
  const json = await res.json().catch(() => null);
  return res.ok && json?.success === true;
}

// Date → the local value a datetime-local input expects.
const walletLocal = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const WALLET_EXPIRY_DAYS = 60; // same as WALLET_TTL_DAYS on the store

export default function WalletModal({ user, orders = [], credits = [], busy, onClose, onApply, getOrderDate, openWhatsApp, portalTarget }) {
  const [purpose, setPurpose] = useState(orders.length ? "book" : "goodwill");
  const [orderId, setOrderId] = useState(orders[0]?.["Order ID"] || "");
  const [picks, setPicks] = useState({}); // book index -> copies refunded
  const [why, setWhy] = useState("Out of stock");
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  // Transaction time: now unless the admin picks another one.
  const [opened] = useState(() => new Date());
  const [when, setWhen] = useState(() => walletLocal(opened));
  const [done, setDone] = useState(null); // { amount, balance } once credited
  const [msg, setMsg] = useState("");
  const cur = user.wallet || 0;
  const delta = Math.round(Math.abs(parseFloat(amount) || 0));
  const at = when && when !== walletLocal(opened) ? new Date(when) : null; // null = now
  const whenBad = !when || (at && (isNaN(at.getTime()) || at.getTime() > opened.getTime() + 3600000));
  const whenExpired = at && opened.getTime() - at.getTime() > WALLET_EXPIRY_DAYS * 86400000;
  const isBook = purpose === "book";
  const order = orders.find((o) => String(o["Order ID"]) === String(orderId)) || null;
  const books = order?.parsedBooks || [];
  const picked = books.map((b, i) => ({ ...b, i, n: picks[i] || 0 })).filter((b) => b.n > 0);
  const orderTotal = order ? orderTotalOf(order) : 0;
  const oid = order ? String(order["Order ID"]) : "";
  const earlier = credits.filter((c) => oid && c.orderId === oid && /refund/i.test(c.reason));
  const wasRefunded = (name) => earlier.some((c) => c.reason.toLowerCase().includes(String(name).toLowerCase()));
  const earlierSum = earlier.reduce((t, c) => t + c.amount, 0);
  const isCod = /cash|cod/i.test(String(order?.["Payment Type"] || ""));
  const isDelivered = /^delivered/i.test(String(order?.["Order Status"] || "").trim());
  if (typeof document === "undefined") return null;

  // Copies picked → amount. It stays editable (e.g. the order had a coupon).
  const setPick = (i, n) => {
    const next = { ...picks, [i]: n };
    setPicks(next);
    const sum = books.reduce((t, b, j) => t + refundUnit(b) * (next[j] || 0), 0);
    setAmount(sum ? String(Math.round(sum)) : "");
  };
  const reset = () => {
    setPicks({});
    setAmount("");
  };
  const P = WALLET_PURPOSES.find((x) => x.k === purpose);
  const extra = note.trim();
  const reasonText = isBook
    ? `Refund: ${picked.map((b) => `${b.name} ×${b.n}`).join(", ")} (${why})${extra ? ` · ${extra}` : ""}`
    : [P.reason, extra].filter(Boolean).join(" · ");
  const buildMsg = () => {
    const nm = user.isNew ? "" : String(user.name || "").replace(/\(unconfirmed\)/i, "").trim().split(/\s+/)[0];
    const hi = `Hi ${nm || "there"},`;
    let line;
    if (isBook) {
      const names = picked.map((b) => `"${b.name.replace(/\s*\(price drop\)/i, "")}"${b.n > 1 ? ` (${b.n} copies)` : ""}`).join(", ");
      const w = BOOK_REFUND_WHY.find((x) => x.label === why);
      const many = picked.length > 1 || picked.some((b) => b.n > 1);
      line = `we've refunded ₹${delta.toLocaleString("en-IN")} to your TheBookX wallet for ${names} from order ${oid}, ${many ? w.many : w.one}.`;
    } else {
      line = `we've added ₹${delta.toLocaleString("en-IN")} to your TheBookX wallet${P.why ? ` ${P.why}` : ""}.`;
    }
    return `${hi} ${line}\n\nYou can use it on your next order. See your wallet here:\n${WALLET_URL}`;
  };
  const credit = async () => {
    const text = buildMsg();
    const ok = await onApply(user, cur + delta, reasonText, delta, { orderId: isBook ? oid : "", keepOpen: true, at });
    if (!ok) return;
    setMsg(text);
    setDone({ amount: delta, balance: cur + delta });
  };
  const close = () => {
    if (!busy) onClose();
  };

  return createPortal(
    <div className="bill-modal-overlay wm-overlay" onClick={close}>
      <div
        className="bill-modal wm-sheet wr-sheet"
        role="dialog"
        aria-modal="true"
        aria-label={done ? "Wallet credited" : "Adjust wallet"}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="wr-head">
          <div>
            <h3>{done ? "Wallet credited" : "Adjust wallet"}</h3>
            <p>
              {user.name || "Customer"} · +91 {user.phone}
            </p>
          </div>
          <button type="button" className="wr-x" onClick={close} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {done ? (
          <>
            <div className="wr-bal">
              <span>₹{done.amount.toLocaleString("en-IN")} added. New balance</span>
              <b>₹{done.balance.toLocaleString("en-IN")}</b>
            </div>
            <label className="wr-lbl" htmlFor="wr-msg">Message to the customer</label>
            <textarea id="wr-msg" className="wm-input wr-msg" rows={8} value={msg} onChange={(e) => setMsg(e.target.value)} />
            <div className="wr-foot">
              <button type="button" className="wr-btn" onClick={onClose}>
                Skip
              </button>
              <button
                type="button"
                className="wr-btn is-wa"
                disabled={!msg.trim()}
                onClick={() => {
                  openWhatsApp(user.phone, msg.trim());
                  onClose();
                }}
              >
                <MessageCircle size={16} aria-hidden="true" /> Inform on WhatsApp
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="wr-bal">
              <span>Current balance</span>
              <b>₹{cur.toLocaleString("en-IN")}</b>
            </div>

            <p className="wr-lbl">What is this for?</p>
            <div className="wr-chips">
              {WALLET_PURPOSES.filter((x) => x.k !== "book" || orders.length).map((x) => (
                <button
                  key={x.k}
                  type="button"
                  aria-pressed={purpose === x.k}
                  className={`wr-chip${purpose === x.k ? " on" : ""}`}
                  onClick={() => {
                    if (isBook !== (x.k === "book")) reset();
                    setPurpose(x.k);
                  }}
                >
                  {x.label}
                </button>
              ))}
            </div>

            {isBook && (
              <>
                <label className="wr-lbl" htmlFor="wr-order">Order</label>
                <select
                  id="wr-order"
                  className="wm-input"
                  value={orderId}
                  onChange={(e) => {
                    setOrderId(e.target.value);
                    reset();
                  }}
                >
                  {orders.map((o) => {
                    const d = getOrderDate(o);
                    return (
                      <option key={o["Order ID"]} value={o["Order ID"]}>
                        {[
                          d ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "",
                          `₹${orderTotalOf(o).toLocaleString("en-IN")}`,
                          o["Order Status"] || "",
                          o["Order ID"],
                        ].filter(Boolean).join(" · ")}
                      </option>
                    );
                  })}
                </select>

                <p className="wr-lbl">Books to refund</p>
                {books.length ? (
                  <ul className="wr-books">
                    {books.map((b, i) => {
                      const max = Number(b.quantity) || 1;
                      const n = picks[i] || 0;
                      return (
                        <li key={i}>
                          <label>
                            <input type="checkbox" checked={n > 0} onChange={(e) => setPick(i, e.target.checked ? max : 0)} />
                            <span>
                              {b.name}
                              {wasRefunded(b.name) && <small>Already refunded once</small>}
                            </span>
                          </label>
                          {n > 0 && max > 1 && (
                            <span className="wr-step">
                              <button type="button" aria-label="One copy fewer" disabled={n <= 1} onClick={() => setPick(i, n - 1)}>
                                <Minus size={13} />
                              </button>
                              {n} of {max}
                              <button type="button" aria-label="One copy more" disabled={n >= max} onClick={() => setPick(i, n + 1)}>
                                <Plus size={13} />
                              </button>
                            </span>
                          )}
                          <b>₹{Math.round(refundUnit(b) * (n || max)).toLocaleString("en-IN")}</b>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="wr-hint">No books found on this order. Pick another order or purpose.</p>
                )}

                <p className="wr-lbl">Why?</p>
                <div className="wr-chips">
                  {BOOK_REFUND_WHY.map((x) => (
                    <button
                      key={x.label}
                      type="button"
                      aria-pressed={why === x.label}
                      className={`wr-chip${why === x.label ? " on" : ""}`}
                      onClick={() => setWhy(x.label)}
                    >
                      {x.label}
                    </button>
                  ))}
                </div>
              </>
            )}

            <label className="wr-lbl" htmlFor="wr-amt">Amount (₹)</label>
            <input
              id="wr-amt"
              className="wm-input"
              type="number"
              inputMode="numeric"
              min="0"
              placeholder={isBook ? "Pick a book to fill this" : "e.g. 100"}
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
            {isBook && delta > 0 && orderTotal > 0 && delta + earlierSum > orderTotal && (
              <p className="wr-hint is-warn">
                This is more than the order total of ₹{orderTotal.toLocaleString("en-IN")}
                {earlierSum > 0 ? `, counting ₹${earlierSum.toLocaleString("en-IN")} already refunded` : ""}. The order may have had a discount.
              </p>
            )}
            {isBook && picked.length > 0 && isCod && !isDelivered && (
              <p className="wr-hint is-warn">This is a COD order that isn&apos;t delivered yet, so check they have paid for it.</p>
            )}

            <label className="wr-lbl" htmlFor="wr-when">Date and time</label>
            <input
              id="wr-when"
              className="wm-input"
              type="datetime-local"
              value={when}
              max={walletLocal(opened)}
              onChange={(e) => setWhen(e.target.value)}
            />
            {whenBad && <p className="wr-hint is-warn">Pick a valid date that isn&apos;t in the future.</p>}
            {whenExpired && (
              <p className="wr-hint is-warn">
                Wallet credit expires after {WALLET_EXPIRY_DAYS} days, so a credit dated this far back may not be usable.
              </p>
            )}

            <label className="wr-lbl" htmlFor="wr-note">
              {purpose === "other" ? "Reason" : "Note (optional)"}
            </label>
            <input
              id="wr-note"
              className="wm-input"
              type="text"
              placeholder="Saved to the Wallet sheet"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />

            <div className="wr-foot">
              {!isBook && (
                <button type="button" className="wr-btn is-deduct" disabled={busy || !delta || whenBad} onClick={() => onApply(user, cur - delta, reasonText, -delta, { at })}>
                  Deduct ₹{delta.toLocaleString("en-IN")}
                </button>
              )}
              <button type="button" className="wr-btn is-add" disabled={busy || !delta || whenBad || (isBook && !picked.length)} onClick={credit}>
                {busy ? "Saving…" : `${isBook ? "Refund" : "Add"} ₹${delta.toLocaleString("en-IN")}`}
              </button>
            </div>
            {!isBook && (
              <button type="button" className="wr-set" disabled={busy || amount === "" || whenBad} onClick={() => onApply(user, delta, reasonText, null, { at })}>
                Set balance to ₹{delta.toLocaleString("en-IN")} instead
              </button>
            )}
          </>
        )}
      </div>
    </div>,
    portalTarget(),
  );
}
