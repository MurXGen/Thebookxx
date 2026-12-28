"use client";
// Refund missing books to the wallet.
// Split out of page.js so it loads only when it is needed. State stays in the
// page; everything used here comes in through `p`.
import AdminSheet from "@/components/manage-orders/AdminSheet";
import { Check, Package, RefreshCw, Wallet } from "lucide-react";

export default function RefundBooksSheet({ p }) {
  const {
    getBookImage, refundBusy, refundChecks, refundOrder, refundPrices, refundTotal,
    setRefundChecks, setRefundOrder, setRefundPrices, submitRefund,
  } = p;
  return (
    <AdminSheet className="mo-refund-modal" title="Refund missing books" sub={`${String(refundOrder["Customer Name"] || "").replace(/\s*\(unconfirmed\)/i, "").trim() || "Customer"} · ${refundOrder["Order ID"]}`} icon={<Wallet />} size="s" busy={refundBusy} onClose={() => !refundBusy && setRefundOrder(null)}>
      

      <div className="address-form-content mo-refund-body">
        <p className="mo-refund-sub">
          Tick the books that weren&apos;t available. The selected total
          is credited to the customer&apos;s TheBookX wallet, and a
          WhatsApp note opens so you can let them know.
        </p>
        {(refundOrder.parsedBooks || []).map((b, i) => {
          const img = getBookImage(b.name);
          const checked = !!refundChecks[i];
          const unit = Math.round(
            Number(b.total) || Number(b.price) || 0,
          );
          return (
            <div
              className={`mo-refund-row${checked ? " on" : ""}`}
              key={i}
              onClick={() =>
                setRefundChecks((p) => ({ ...p, [i]: !p[i] }))
              }
            >
              <div className="mo-refund-head">
                <span
                  className={`mo-refund-check${checked ? " on" : ""}`}
                  aria-pressed={checked}
                >
                  {checked && <Check size={13} />}
                </span>
                {img ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={img}
                    alt={b.name}
                    className="mo-refund-cover"
                    loading="lazy"
                  />
                ) : (
                  <span className="mo-refund-cover ph">
                    <Package size={14} />
                  </span>
                )}
                <div className="mo-refund-info">
                  <span className="mo-refund-name">{b.name}</span>
                  <span className="mo-refund-qty">
                    Qty {b.quantity || 1} · ₹{unit.toLocaleString()}
                  </span>
                </div>
                <span className="mo-refund-line-price">
                  ₹{unit.toLocaleString()}
                </span>
              </div>
              {checked && (
                <div
                  className="mo-refund-amt-wrap"
                  onClick={(e) => e.stopPropagation()}
                >
                  <label className="mo-refund-amt-lbl">
                    Refund amount
                  </label>
                  <div className="mo-refund-amt">
                    <span>₹</span>
                    <input
                      type="number"
                      value={refundPrices[i] ?? ""}
                      onChange={(e) =>
                        setRefundPrices((p) => ({
                          ...p,
                          [i]: e.target.value,
                        }))
                      }
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}

        <div className="dashed-border my-12" />
        <div className="mo-refund-total">
          <span>Refund to wallet</span>
          <b>₹{Math.round(refundTotal()).toLocaleString()}</b>
        </div>
        <div className="flex flex-row gap-12 mt-12">
          <button
            type="button"
            className="sec-mid-btn width100"
            onClick={() => !refundBusy && setRefundOrder(null)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="pri-big-btn width100 mo-refund-submit"
            disabled={refundBusy || Math.round(refundTotal()) <= 0}
            onClick={submitRefund}
          >
            {refundBusy ? (
              <>
                <RefreshCw size={15} className="cr-spin" /> Refunding…
              </>
            ) : (
              <>
                <Wallet size={16} /> Credit ₹
                {Math.round(refundTotal()).toLocaleString()}
              </>
            )}
          </button>
        </div>
      </div>
    </AdminSheet>
  );
}
