"use client";
// Add a book to an order.
// Split out of page.js so it loads only when it is needed. State stays in the
// page; everything used here comes in through `p`.
import AdminSheet from "@/components/manage-orders/AdminSheet";
import { Check, Plus, Search } from "lucide-react";

export default function AddBookSheet({ p }) {
  const {
    abBusy, abCompute, abOrder, abPick, abQty, abQuery, abRecalc, applyAddBook, bkActions, bkField,
    bkFilter, bkLimit, bkLines, bkNum, bkOnScroll, bkResults, bkSettle, closeAddBook, setAbPick,
    setAbQty, setAbQuery, setAbRecalc, setBkEdits, setBkLimit,
  } = p;
  return (
    (() => {
    const c = abCompute();
    const results = bkFilter(abQuery);
    return (
      <AdminSheet className="mo-rb-sheet" title="Add a book" sub={`${abOrder["Customer Name"]} · ${c?.isCOD ? "COD" : "Prepaid"} · ₹${c?.oldTotalPaid ?? 0}`} icon={<Plus />} fill onClose={closeAddBook}>
          

          <div className="mo-rb-body" onScroll={!abPick && results.length > bkLimit ? bkOnScroll : undefined}>
            <div className="mo-rb-section-label">In this order · {(c?.lines || []).length}</div>
            {bkLines(c?.lines || [])}

            <div className="mo-rb-section-label">Add a book</div>
            {abPick ? (
              <div className="mo-rb-picked">
                <Check size={14} /> <span>{abPick.name}</span>
                <button type="button" onClick={() => { setAbPick(null); setBkEdits({}); }}>
                  Change
                </button>
              </div>
            ) : (
              <>
                <div className="mo-rb-search">
                  <Search size={15} />
                  <input
                    className="mo-rb-search-input"
                    placeholder="Search a book by title…"
                    value={abQuery}
                    onChange={(e) => { setAbQuery(e.target.value); setBkLimit(15); }}
                  />
                </div>
                {bkResults(results, (b) => setAbPick(b))}
              </>
            )}

            {abPick && c && (
              <>
                <div className="mo-rb-qtyrow">
                  <span>Quantity</span>
                  <div className="mo-rb-qtyctrl">
                    <button type="button" onClick={() => setAbQty((q) => Math.max(1, (q || 1) - 1))} aria-label="Decrease">−</button>
                    <span>{abQty}</span>
                    <button type="button" onClick={() => setAbQty((q) => (q || 1) + 1)} aria-label="Increase">+</button>
                  </div>
                </div>
                <label className="mo-rb-toggle">
                  <input type="checkbox" checked={abRecalc} onChange={(e) => setAbRecalc(e.target.checked)} />
                  <span>
                    Recalculate the bill
                    <em>
                      {abRecalc
                        ? "Delivery, offers and coupon are worked out again on the new cart."
                        : "Just add the book's price to the current total."}
                    </em>
                  </span>
                </label>
                <div className="mo-rb-section-label">Bill · tap a value to edit</div>
                <div className="mo-rb-preview">
                  {!abRecalc && (
                    <div className="mo-rb-prow">
                      <span>Current total</span>
                      <span>₹{c.oldTotalPaid}</span>
                    </div>
                  )}
                  {bkField("price", `${c.addName}${c.qty > 1 ? ` (×${c.qty})` : ""}`, c.catUnit, { hint: "price per copy" })}
                  {abRecalc && (
                    <>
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
                        <span>Books total</span>
                        <span>₹{c.newSubtotal}</span>
                      </div>
                      {bkField("offer", "Offer discount", bkNum(abOrder, "Offer Discount"), { sign: "−" })}
                      {bkField("coupon", "Coupon", bkNum(abOrder, "Coupon Discount"), { sign: "−" })}
                      {bkField("delivery", "Delivery", c.autoDelivery)}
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
                          <span>Wallet used at checkout</span>
                          <span>−₹{c.walletApplied}</span>
                        </div>
                      )}
                    </>
                  )}
                  {bkField("adjust", "Adjustment", 0, { sign: "±", hint: "use − for a discount" })}
                  <div className="mo-rb-prow mo-rb-ptotal">
                    <span>New total</span>
                    <span>₹{c.newTotal}</span>
                  </div>
                </div>
                {bkSettle(abOrder, c.newTotal)}
              </>
            )}
          </div>

          <div className="mo-ws-foot mo-rb-foot">
            {bkActions({ order: abOrder, newTotal: c?.newTotal ?? 0, busy: abBusy, ready: !!(abPick && c), onApply: applyAddBook, onCancel: closeAddBook })}
          </div>
        </AdminSheet>
    );
  })()
  );
}
