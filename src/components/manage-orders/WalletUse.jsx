"use client";

// Pay part of an order from the customer's TheBookX wallet. The card shows a
// strip; the balance is read only when "Fetch wallet balance" is clicked.
// The sheet picks the amount and previews the new bill.
import { useState } from "react";
import { createPortal } from "react-dom";
import { MessageCircle, Wallet, X, RefreshCw } from "lucide-react";
import { computeWalletLedger } from "@/utils/walletLedger";
import { codOf } from "./ParcelInsights";

const WALLET_URL = "https://thebookx.in/wallet";
const num = (v) => Math.round(parseFloat(String(v ?? "").replace(/[^\d.]/g, "")) || 0);
const inr = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;
const phoneOf = (o) => String(o?.["Phone Number"] || "").replace(/\D/g, "").slice(-10);

// What is still to be paid on this order, or null when the wallet can't help.
export function walletBill(order) {
  const st = String(order?.["Order Status"] || "").trim();
  if (/delivered|money received|cancel|refund|return/i.test(st)) return null;
  const total = num(order?.["Total Amount"]);
  const { cod, due, advance } = codOf(order || {});
  // Prepaid orders are paid already, unless payment is still pending.
  const unpaid = /pending|unconfirmed/i.test(st);
  const toPay = cod ? due : unpaid ? total : 0;
  if (toPay <= 0 || phoneOf(order).length !== 10) return null;
  return { total, cod, advance, toPay, used: num(order?.["Wallet Applied"]) };
}

export async function readWalletBalance(phone) {
  const r = await fetch(`/api/wallet?phone=${phone}`, { cache: "no-store" });
  if (!r.ok) throw new Error("wallet");
  const j = await r.json();
  const entries = (j.entries || []).map((e) => ({ ...e, date: new Date(e.date) }));
  return Math.max(0, Math.round(computeWalletLedger(entries).balance || 0));
}

export function WalletStrip({ order, onOpen }) {
  const bill = walletBill(order);
  const [bal, setBal] = useState(null); // null = not fetched
  const [state, setState] = useState(""); // "", "loading", "error"
  if (!bill) return null;
  const fetchIt = async () => {
    setState("loading");
    try {
      setBal(await readWalletBalance(phoneOf(order)));
      setState("");
    } catch {
      setState("error");
    }
  };
  return (
    <div className="wu-strip" onClick={(e) => e.stopPropagation()}>
      <Wallet size={16} aria-hidden="true" />
      <span>
        {bal == null ? (
          state === "error" ? (
            "Couldn't read the wallet"
          ) : (
            <>
              Wallet
              {bill.used > 0 && <em> · {inr(bill.used)} used on this order</em>}
            </>
          )
        ) : (
          <>
            <b>{inr(bal)}</b> in wallet
            {bill.used > 0 && <em> · {inr(bill.used)} used here</em>}
          </>
        )}
      </span>
      {bal == null ? (
        <button type="button" className="wu-ghost" disabled={state === "loading"} onClick={fetchIt}>
          {state === "loading" ? (
            <>
              <RefreshCw size={14} className="wu-spin" aria-hidden="true" /> Fetching…
            </>
          ) : state === "error" ? (
            "Try again"
          ) : (
            "Fetch wallet balance"
          )}
        </button>
      ) : bal > 0 ? (
        <button type="button" onClick={() => onOpen(order, bal)}>
          Use wallet
        </button>
      ) : (
        <button type="button" className="wu-ghost" onClick={fetchIt}>
          Refresh
        </button>
      )}
    </div>
  );
}

export default function WalletUseSheet({ order, balance, busy, onClose, onApply, openWhatsApp, portalTarget }) {
  const bill = walletBill(order) || { total: num(order["Total Amount"]), cod: false, advance: 0, toPay: 0, used: 0 };
  const oid = String(order["Order ID"]);
  const name = String(order["Customer Name"] || "").replace(/\(unconfirmed\)/i, "").trim();
  const first = name.split(/\s+/)[0] || "there";
  const max = Math.max(0, Math.min(balance, bill.toPay));
  const [amount, setAmount] = useState(String(max));
  const [done, setDone] = useState(null); // { use, toPay } once saved
  const [draft, setDraft] = useState(null);

  if (typeof document === "undefined") return null;
  const use = Math.min(num(amount), max);
  const after = bill.toPay - use;
  const chips = [...new Set([50, 100, 200].filter((v) => v < max).concat(max))];

  const msg =
    draft ??
    (done
      ? `Hi ${first}, we've used ${inr(done.use)} from your TheBookX wallet on order ${oid}. ` +
        (done.toPay > 0
          ? bill.cod
            ? `You now pay only ${inr(done.toPay)} at delivery.`
            : `You now pay only ${inr(done.toPay)}.`
          : "Nothing more to pay on this order.") +
        `\n\nSee your wallet here:\n${WALLET_URL}`
      : "");

  const close = () => !busy && onClose();
  const save = async () => {
    if (await onApply(order, use)) setDone({ use, toPay: after });
  };

  return createPortal(
    <div className="bill-modal-overlay wm-overlay" onClick={close}>
      <div className="bill-modal wm-sheet wr-sheet wu-sheet" role="dialog" aria-modal="true" aria-label="Use wallet" onClick={(e) => e.stopPropagation()}>
        <div className="wr-head">
          <div>
            <h3>{done ? "Wallet used" : "Use wallet on this order"}</h3>
            <p>
              {name || "Customer"} · {oid}
            </p>
          </div>
          <button type="button" className="wr-x" onClick={close} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        {done ? (
          <>
            <dl className="wu-bill">
              <div>
                <dt>Paid from wallet</dt>
                <dd>−{inr(done.use)}</dd>
              </div>
              <div>
                <dt>Wallet left</dt>
                <dd>{inr(balance - done.use)}</dd>
              </div>
              <div className="tot">
                <dt>{bill.cod ? "To collect at delivery" : "Left to pay"}</dt>
                <dd>{inr(done.toPay)}</dd>
              </div>
            </dl>
            <label className="wr-lbl" htmlFor="wu-msg">
              Message to the customer
            </label>
            <textarea id="wu-msg" className="wm-input wr-msg" rows={6} value={msg} onChange={(e) => setDraft(e.target.value)} />
            <div className="wr-foot">
              <button type="button" className="wr-btn" onClick={onClose}>
                Done
              </button>
              <button
                type="button"
                className="wr-btn is-wa"
                disabled={!msg.trim()}
                onClick={() => {
                  openWhatsApp(order["Phone Number"], msg.trim());
                  onClose();
                }}
              >
                <MessageCircle size={16} aria-hidden="true" /> Send on WhatsApp
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="wr-bal">
              <span>In their wallet</span>
              <b>{inr(balance)}</b>
            </div>

            <label className="wr-lbl" htmlFor="wu-amt">
              Use from wallet (₹)
            </label>
            <div className="wu-amt">
              <input
                id="wu-amt"
                className="wm-input"
                inputMode="numeric"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))}
              />
              <input
                type="range"
                min={0}
                max={max}
                step={1}
                value={use}
                aria-label="Wallet amount"
                onChange={(e) => setAmount(e.target.value)}
                style={{ "--p": `${max ? (use / max) * 100 : 0}%` }}
              />
            </div>
            <div className="wr-chips">
              {chips.map((v) => (
                <button key={v} type="button" aria-pressed={use === v} className={`wr-chip${use === v ? " on" : ""}`} onClick={() => setAmount(String(v))}>
                  {v === max ? `All ${inr(v)}` : inr(v)}
                </button>
              ))}
            </div>
            {num(amount) > max && <p className="wr-hint is-warn">The most you can use here is {inr(max)}.</p>}

            <dl className="wu-bill">
              <div>
                <dt>Order total</dt>
                <dd>{inr(bill.total)}</dd>
              </div>
              {bill.advance > 0 && (
                <div>
                  <dt>Paid in advance</dt>
                  <dd>−{inr(bill.advance)}</dd>
                </div>
              )}
              {bill.used > 0 && (
                <div>
                  <dt>Wallet used earlier</dt>
                  <dd className="muted">{inr(bill.used)}</dd>
                </div>
              )}
              <div className="wal">
                <dt>From wallet now</dt>
                <dd>−{inr(use)}</dd>
              </div>
              <div className="tot">
                <dt>{bill.cod ? "To collect at delivery" : "Left to pay"}</dt>
                <dd>{inr(after)}</dd>
              </div>
            </dl>
            <p className="wr-hint">
              New order total {inr(bill.total - use)} · wallet left {inr(balance - use)}
            </p>

            <div className="wr-foot">
              <button type="button" className="wr-btn is-add" disabled={busy || use <= 0} onClick={save}>
                {busy ? "Saving…" : `Use ${inr(use)} from wallet`}
              </button>
            </div>
          </>
        )}
      </div>
    </div>,
    portalTarget(),
  );
}
