"use client";
import "./page.styles.css";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Wallet, Clock, Gift, AlertTriangle, ArrowDownLeft, ArrowUpRight, Check, Plus } from "lucide-react";
import AccountFrame from "@/components/account/AccountFrame";
import { getSavedPhone } from "@/utils/userPhone";
import { fetchWalletLedger, WALLET_TTL_DAYS } from "@/utils/walletLedger";
import { fetchWalletBalance } from "@/utils/googleFormOrder";
import RechargeModal from "@/components/UI/RechargeModal";

const fmtDate = (d) =>
  d
    ? new Date(d).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "";

const fmtDateTime = (d) =>
  d
    ? `${new Date(d).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })} · ${new Date(d).toLocaleTimeString("en-IN", {
        hour: "2-digit",
        minute: "2-digit",
      })}`
    : "";

export default function WalletPage() {
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(true);
  const [ledger, setLedger] = useState(null);
  // Spendable balance from the SAME helper checkout + profile use, so all three
  // always show one identical number. The ledger is still used for the history
  // list and the "expiring soon" note.
  const [spendable, setSpendable] = useState(0);
  const [filter, setFilter] = useState("all"); // all | credit | debit
  const [name, setName] = useState("");
  const [rechargeOpen, setRechargeOpen] = useState(false);

  useEffect(() => {
    const p = getSavedPhone();
    setPhone(p);
    try {
      const nm =
        localStorage.getItem("track_orders_name") ||
        JSON.parse(localStorage.getItem("checkoutAddress") || "null")?.name ||
        "";
      setName(String(nm || "").trim());
    } catch (_) {}
    if (!p) {
      setLoading(false);
      return;
    }
    (async () => {
      const [led, bal] = await Promise.all([
        fetchWalletLedger(p),
        fetchWalletBalance(p).catch(() => 0),
      ]);
      setLedger(led);
      setSpendable(bal || 0);
      setLoading(false);
    })();
  }, []);

  return (
    <>
      <AccountFrame title="Your wallet" mark="wallet" note={name} back="/profile" className="wal">
        {/* Balance: an orange stripe right under the header */}
        <section className="wal-top" aria-label="Balance">
          <div>
            <span>Available balance</span>
            <b>₹{spendable}</b>
          </div>
          {phone && (
            <button type="button" className="acct-btn" onClick={() => setRechargeOpen(true)}>
              <Plus size={20} /> Add money
            </button>
          )}
        </section>
        <div className="wal-cols">
        <div className="wal-main">

        {!phone && !loading && (
          <div className="acct-empty">
            <Wallet size={34} strokeWidth={1.7} />
            <h2>Sign in to see your wallet</h2>
            <p>Enter your mobile number to see your balance and history.</p>
            <Link href="/profile" className="acct-btn">
              Enter my number
            </Link>
          </div>
        )}

        {loading && phone && (
          <div className="wallet-skel">
            <span className="acct-sk" />
            <span className="acct-sk" />
            <span className="acct-sk" />
          </div>
        )}

        {ledger && ledger.expiringSoon > 0 && (
          <div className="wallet-expiry-warn">
            <AlertTriangle size={16} />
            <span>
              <strong>₹{ledger.expiringSoon}</strong> will expire on{" "}
              <strong>{fmtDate(ledger.expiringDate)}</strong>. Use it before then
              so you don&apos;t lose it.
            </span>
          </div>
        )}

        {ledger && ledger.expiredTotal > 0 && (
          <p className="wallet-expired-note">
            ₹{ledger.expiredTotal} in older coins expired unused (coins last{" "}
            {WALLET_TTL_DAYS} days).
          </p>
        )}

        {ledger && ledger.history.length > 0 && (
          <div className="wallet-history">
            <h2 className="wallet-h2">Transaction history</h2>

            {/* Filter chips (like the ride-history filter) */}
            <div className="wallet-filter">
              {[
                { k: "all", label: "All" },
                { k: "credit", label: "Credited" },
                { k: "debit", label: "Used" },
              ].map((f) => (
                <button
                  key={f.k}
                  type="button"
                  className={`wallet-chip${filter === f.k ? " on" : ""}`}
                  onClick={() => setFilter(f.k)}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="wallet-txn-list">
              {ledger.history
                // Orphan reward coins (linked order not found for this number)
                // are hidden entirely — never shown or usable.
                .filter((h) => !h.locked)
                .filter((h) => filter === "all" || h.type === filter)
                .map((h, i) => (
                  <div
                    key={i}
                    className={`wallet-txn${h.pending ? " pending" : ""}`}
                  >
                    <span
                      className={`wallet-txn-ic ${h.type === "credit" ? "cr" : "db"}`}
                    >
                      {h.type === "credit" ? (
                        <ArrowDownLeft size={22} />
                      ) : (
                        <ArrowUpRight size={22} />
                      )}
                    </span>
                    <div className="wallet-txn-mid">
                      <span className="wallet-txn-title">
                        {h.reason ||
                          (h.type === "credit"
                            ? "Reward credited"
                            : "Used on order")}
                        {h.pending && (
                          <span className="wallet-txn-pending">Pending</span>
                        )}
                      </span>
                      <span className="wallet-txn-date">
                        {h.pending
                          ? "Applied — deducts once the order is confirmed"
                          : fmtDateTime(h.date)}
                      </span>
                      {h.type === "credit" && h.expires && (
                        <span className={`wallet-txn-exp${h.expiredAmount > 0 ? " gone" : ""}`}>
                          {h.expiredAmount > 0
                            ? h.expiredAmount >= Math.abs(h.amount)
                              ? `Expired on ${fmtDate(h.expires)}`
                              : `₹${h.expiredAmount} expired on ${fmtDate(h.expires)}`
                            : h.expired || h.remaining === 0
                              ? "Used"
                              : `₹${h.remaining} left · expires ${fmtDate(h.expires)}`}
                        </span>
                      )}
                    </div>
                    <span
                      className={`wallet-txn-amt ${h.type === "credit" ? "cr" : "db"}${h.pending ? " pending" : ""}`}
                    >
                      {h.type === "credit" ? "+" : "−"}₹{Math.abs(h.amount)}
                    </span>
                  </div>
                ))}
            </div>
          </div>
        )}

        {ledger && ledger.history.length === 0 && (
          <div className="acct-empty">
            <Gift size={34} strokeWidth={1.7} />
            <h2>Nothing here yet</h2>
            <p>Earn coins with scratch cards when you order.</p>
            <Link href="/books" className="acct-btn">
              Shop books
            </Link>
          </div>
        )}

        </div>
        <aside className="wal-how">
          <h2>How the wallet works</h2>
          <ul>
            <li>
              <Check size={20} /> Use it on any order, no minimum
            </li>
            <li>
              <Clock size={20} /> Coins last {WALLET_TTL_DAYS} days from the day you get them
            </li>
            <li>
              <Gift size={20} /> Earn more with scratch cards when you order
            </li>
          </ul>
        </aside>
        </div>
      </AccountFrame>

      <RechargeModal
        isOpen={rechargeOpen}
        onClose={() => setRechargeOpen(false)}
        phone={phone}
      />
    </>
  );
}
