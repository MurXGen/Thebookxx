"use client";
// Remove a book from an order.
// Split out of page.js so it loads only when it is needed. State stays in the
// page; everything used here comes in through `p`.
import AdminSheet from "@/components/manage-orders/AdminSheet";
import { Check, Minus, Wallet } from "lucide-react";
import Loader2 from "@/components/manage-orders/LineLoader";

export default function RemoveBookSheet({ p }) {
  const {
    applyRemoveBookRefund, applyRemoveBookUpdate, closeRemoveBook, rmBusy, rmCompute, rmLineIdx,
    rmOrder, setRmLineIdx,
  } = p;
  return (
    (() => {
    const c = rmCompute();
    const picked = rmLineIdx >= 0 && !!c?.removeLine;
    return (
      <AdminSheet className="mo-rb-sheet" title="Remove a book" sub={`${rmOrder["Customer Name"]} · ${c?.isCOD ? "COD" : "Prepaid"}`} icon={<Minus />} fill onClose={closeRemoveBook}>
          

          <div className="mo-rb-body">
            <div className="mo-rb-section-label">
              Which book to remove?
            </div>
            <div className="mo-rb-lines">
              {(c?.lines || []).map((b, i) => (
                <button
                  key={i}
                  type="button"
                  className={`mo-rb-line${rmLineIdx === i ? " on" : ""}`}
                  onClick={() => setRmLineIdx(i)}
                >
                  <span className="mo-rb-line-name">{b.name}</span>
                  <span className="mo-rb-line-meta">
                    ×{b.quantity} · ₹{b.total}
                  </span>
                </button>
              ))}
            </div>

            {picked && c.emptied && (
              <div className="mo-rb-warn">
                This is the only book in the order. To remove it,
                cancel the order instead.
              </div>
            )}

            {/* checkout-style bill preview */}
            {picked && !c.emptied && (
              <div className="mo-rb-preview">
                {c.newMrp > 0 && (
                  <div className="mo-rb-prow">
                    <span>Total MRP</span>
                    <span>₹{c.newMrp}</span>
                  </div>
                )}
                {c.itemDiscount > 0 && (
                  <div className="mo-rb-prow mo-rb-save">
                    <span>Discount on MRP</span>
                    <span>−₹{c.itemDiscount}</span>
                  </div>
                )}
                <div className="mo-rb-prow">
                  <span>Total after discount</span>
                  <span>₹{c.newSubtotal}</span>
                </div>
                {c.offerDiscount > 0 && (
                  <div className="mo-rb-prow mo-rb-save">
                    <span>Offer discount</span>
                    <span>−₹{c.offerDiscount}</span>
                  </div>
                )}
                {c.couponDiscount > 0 && (
                  <div className="mo-rb-prow mo-rb-save">
                    <span>Coupon</span>
                    <span>−₹{c.couponDiscount}</span>
                  </div>
                )}
                <div className="mo-rb-prow">
                  <span>Delivery</span>
                  <span>
                    {c.freeDelivery ? "FREE" : `+₹${c.delivery}`}
                  </span>
                </div>
                {c.giftFee > 0 && (
                  <div className="mo-rb-prow">
                    <span>Gift wrap</span>
                    <span>+₹{c.giftFee}</span>
                  </div>
                )}
                {c.bookmarkFee > 0 && (
                  <div className="mo-rb-prow">
                    <span>Bookmarks</span>
                    <span>+₹{c.bookmarkFee}</span>
                  </div>
                )}
                {c.packOn && (
                  <div className="mo-rb-prow">
                    <span>Safe packaging</span>
                    <span>{c.packFee > 0 ? `+₹${c.packFee}` : "FREE"}</span>
                  </div>
                )}
                {c.codFee > 0 && (
                  <div className="mo-rb-prow">
                    <span>COD handling fee</span>
                    <span>+₹{c.codFee}</span>
                  </div>
                )}
                {c.walletApplied > 0 && (
                  <div className="mo-rb-prow mo-rb-save">
                    <span>Wallet applied</span>
                    <span>−₹{c.walletApplied}</span>
                  </div>
                )}
                <div className="mo-rb-prow mo-rb-ptotal">
                  <span>New total</span>
                  <span>₹{c.newTotal}</span>
                </div>
                <div className="mo-rb-prow mo-rb-delta down">
                  <span>
                    {c.isCOD
                      ? "Collect less"
                      : "Refund to wallet"}
                  </span>
                  <span>
                    {c.delta === 0
                      ? "₹0"
                      : `−₹${Math.abs(c.delta)}`}
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="mo-ws-foot mo-rb-foot">
            <button
              type="button"
              className="mo-ws-cancel"
              onClick={closeRemoveBook}
              disabled={rmBusy}
            >
              Cancel
            </button>
            {!picked ? (
              <button type="button" className="mo-ws-save" disabled>
                Pick a book
              </button>
            ) : c.emptied ? (
              <button type="button" className="mo-ws-save" disabled>
                Can&apos;t remove last book
              </button>
            ) : c.isCOD || c.delta === 0 ? (
              <button
                type="button"
                className="mo-ws-save"
                onClick={applyRemoveBookUpdate}
                disabled={rmBusy}
              >
                {rmBusy ? (
                  <Loader2 size={15} className="mo-spin" />
                ) : (
                  <Check size={15} />
                )}
                Remove &amp; update
              </button>
            ) : (
              <button
                type="button"
                className="mo-ws-save"
                onClick={applyRemoveBookRefund}
                disabled={rmBusy}
              >
                {rmBusy ? (
                  <Loader2 size={15} className="mo-spin" />
                ) : (
                  <Wallet size={15} />
                )}
                Refund ₹{Math.abs(c.delta)} &amp; notify
              </button>
            )}
          </div>
        </AdminSheet>
    );
  })()
  );
}
