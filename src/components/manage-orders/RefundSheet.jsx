"use client";

// Finish a refund on an order: credit the wallet (or note a UPI / bank refund
// already sent), then message the customer and set the status.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { MessageCircle, X } from "lucide-react";
import { computeWalletLedger } from "@/utils/walletLedger";
import { REFUND_DONE, REFUND_IN_PROCESS, isRefundDone } from "@/lib/refundStatus";
import { codOf } from "./ParcelInsights";

import { goWallet } from "@/lib/goLinks";
const num = (v) => Math.round(parseFloat(String(v ?? "").replace(/[^\d.]/g, "")) || 0);
const inr = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const day = (t) => (t ? new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "");
const isDelivered = (o) => /^(delivered|money received)/i.test(String(o?.["Order Status"] || "").trim());

// What the sheet says to refund; else what they have paid so far.
export function refundDue(order) {
  const written = num(order?.["Refund Amount"]);
  if (written) return { amount: written, written: true };
  const { cod, advance } = codOf(order || {});
  return { amount: cod && !isDelivered(order) ? advance : num(order?.["Total Amount"]), written: false };
}

// One line on a card: the amount and the next step.
export function RefundStrip({ order, onOpen }) {
  const done = isRefundDone(order["Order Status"]);
  const { amount } = refundDue(order);
  return (
    <div className={`rf-strip${done ? " is-done" : ""}`} onClick={(e) => e.stopPropagation()}>
      <span>
        {done ? "Refunded" : "To refund"} {amount > 0 && <b>{inr(amount)}</b>}
      </span>
      <button type="button" onClick={() => onOpen(order)}>
        {done ? "Message" : "Refund"}
      </button>
    </div>
  );
}

export default function RefundSheet({ order, credits = [], busy, onClose, onCredit, onStatus, openWhatsApp, portalTarget }) {
  const oid = String(order["Order ID"]);
  const phone = String(order["Phone Number"] || "").replace(/\D/g, "").slice(-10);
  const name = String(order["Customer Name"] || "").replace(/\(unconfirmed\)/i, "").trim();
  const closed = isRefundDone(order["Order Status"]);
  const due = refundDue(order);
  const { cod, advance } = codOf(order);
  const total = num(order["Total Amount"]);

  const [wallet, setWallet] = useState(null); // { balance, entries } once read
  const [via, setVia] = useState("wallet");
  const [amount, setAmount] = useState(due.amount ? String(due.amount) : "");
  const [again, setAgain] = useState(false); // refund once more on purpose
  const [paid, setPaid] = useState(null); // { amount, via } once the money is sent
  const [status, setStatus] = useState(REFUND_DONE);
  const [draft, setDraft] = useState(null); // edited message

  useEffect(() => {
    let live = true;
    fetch(`/api/wallet?phone=${phone}`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("wallet"))))
      .then((j) => {
        const entries = (j.entries || []).map((e) => ({ ...e, date: new Date(e.date) }));
        if (live) setWallet({ balance: computeWalletLedger(entries).balance, entries });
      })
      .catch(() => live && setWallet({ balance: null, entries: [] }));
    return () => {
      live = false;
    };
  }, [phone]);

  if (typeof document === "undefined") return null;

  // Refund credits already on this order (live wallet, else the loaded sheet).
  const mine = (list) => list.filter((e) => e.amount > 0 && String(e.orderId || "").trim() === oid && /refund/i.test(e.reason || ""));
  const live = mine(wallet?.entries || []);
  const loaded = mine(credits);
  const earlier = loaded.length > live.length ? loaded : live;
  const earlierSum = earlier.reduce((t, e) => t + e.amount, 0);

  const amt = num(amount);
  // Money already out: go straight to the message and status.
  const sent = paid || (!again && earlierSum > 0 ? { amount: earlierSum, via: "wallet", before: true } : !again && closed && due.amount > 0 ? { amount: due.amount, via: "bank", before: true } : null);

  const first = name.split(/\s+/)[0] || "there";
  const auto = sent
    ? sent.via === "wallet"
      ? `Hi ${first}, we've refunded ${inr(sent.amount)} to your TheBookX wallet for order ${oid}.\n\nYou can use it on your next order. See your wallet here:\n${goWallet(sent.amount)}`
      : `Hi ${first}, we've sent your refund of ${inr(sent.amount)} for order ${oid} to your original payment method. It can take a little while to show in your account.\n\nIf you don't see it, just reply here.`
    : "";
  const msg = draft ?? auto;

  const close = () => !busy && onClose();
  const send = async () => {
    if (via === "bank") return setPaid({ amount: amt, via });
    if (await onCredit(order, phone, amt)) {
      setDraft(null);
      setPaid({ amount: amt, via });
      setWallet((w) => w && { ...w, balance: w.balance == null ? null : w.balance + amt });
    }
    return undefined;
  };
  const finish = async (tell) => {
    // Opened straight from the click, or the browser blocks it.
    if (tell) openWhatsApp(phone, msg.trim());
    if (closed || (await onStatus(order, status, sent.amount))) onClose();
  };

  return createPortal(
    <div className="bill-modal-overlay wm-overlay" onClick={close}>
      <div className="bill-modal wm-sheet wr-sheet" role="dialog" aria-modal="true" aria-label="Refund" onClick={(e) => e.stopPropagation()}>
        <div className="wr-head">
          <div>
            <h3>{sent ? (sent.via === "wallet" ? "Refunded to wallet" : "Refund sent") : "Refund"}</h3>
            <p>
              {name || "Customer"} · {oid}
            </p>
          </div>
          <button type="button" className="wr-x" onClick={close} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {sent ? (
          <>
            <div className="wr-bal">
              <span>
                {sent.before && sent.via === "wallet" ? `Added ${[...new Set(earlier.map((e) => day(e.date)).filter(Boolean))].join(", ") || "earlier"}` : sent.via === "wallet" ? "Added to wallet" : "Refund amount"}
                {sent.via === "wallet" && wallet?.balance != null && ` · balance now ${inr(wallet.balance)}`}
              </span>
              <b>{inr(sent.amount)}</b>
            </div>

            {!closed && (
              <>
                <p className="wr-lbl">Set order status to</p>
                <div className="wr-chips">
                  {[REFUND_DONE, REFUND_IN_PROCESS].map((s) => (
                    <button key={s} type="button" aria-pressed={status === s} className={`wr-chip${status === s ? " on" : ""}`} onClick={() => setStatus(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </>
            )}

            <label className="wr-lbl" htmlFor="rf-msg">
              Message to the customer
            </label>
            <textarea id="rf-msg" className="wm-input wr-msg" rows={7} value={msg} onChange={(e) => setDraft(e.target.value)} />

            <div className="wr-foot">
              {!closed && (
                <button type="button" className="wr-btn" disabled={busy} onClick={() => finish(false)}>
                  Only save status
                </button>
              )}
              <button type="button" className="wr-btn is-wa" disabled={busy || !msg.trim() || phone.length !== 10} onClick={() => finish(true)}>
                <MessageCircle size={16} aria-hidden="true" /> {closed ? "Send on WhatsApp" : "Send and save"}
              </button>
            </div>
            {sent.before && (
              <button
                type="button"
                className="wr-set"
                disabled={busy}
                onClick={() => {
                  const left = due.amount - earlierSum;
                  setAmount(left > 0 ? String(left) : "");
                  setDraft(null);
                  setAgain(true);
                }}
              >
                Refund more on this order
              </button>
            )}
          </>
        ) : (
          <>
            <div className="wr-bal">
              <span>{due.written ? "To be refunded" : cod ? "Paid so far" : "Order total"}</span>
              <b>{inr(due.amount)}</b>
            </div>
            <p className="wr-hint">
              {cod ? `COD order of ${inr(total)}${advance ? `, ${inr(advance)} paid in advance` : ""}.` : `Paid online, order total ${inr(total)}.`}
              {earlierSum > 0 && ` ${inr(earlierSum)} is already in their wallet for this order.`}
            </p>

            <p className="wr-lbl">How?</p>
            <div className="wr-chips">
              {[
                ["wallet", "To their wallet"],
                ["bank", "Already sent by UPI or bank"],
              ].map(([k, l]) => (
                <button key={k} type="button" aria-pressed={via === k} className={`wr-chip${via === k ? " on" : ""}`} onClick={() => setVia(k)}>
                  {l}
                </button>
              ))}
            </div>

            <label className="wr-lbl" htmlFor="rf-amt">
              Amount (₹)
            </label>
            <input id="rf-amt" className="wm-input" inputMode="numeric" placeholder="e.g. 199" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))} />
            {via === "wallet" && wallet?.balance != null && amt > 0 && (
              <p className="wr-hint">
                Wallet balance goes from {inr(wallet.balance)} to {inr(wallet.balance + amt)}.
              </p>
            )}
            {via === "wallet" && wallet && wallet.balance == null && (
              <p className="wr-hint is-warn">Couldn&apos;t read their wallet. Check they weren&apos;t already refunded for this order.</p>
            )}
            {total > 0 && amt + earlierSum > total && <p className="wr-hint is-warn">This is more than the order total of {inr(total)}.</p>}
            {cod && !isDelivered(order) && amt > advance && (
              <p className="wr-hint is-warn">{advance ? `They have paid ${inr(advance)} in advance.` : "This is a COD order."} Check they paid the rest before refunding it.</p>
            )}

            <div className="wr-foot">
              <button type="button" className="wr-btn is-add" disabled={busy || !amt || !wallet || (via === "wallet" && phone.length !== 10)} onClick={send}>
                {busy ? "Saving…" : !wallet ? "Checking wallet…" : via === "wallet" ? `Refund ${inr(amt)} to wallet` : `I've sent ${inr(amt)}`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    portalTarget(),
  );
}
