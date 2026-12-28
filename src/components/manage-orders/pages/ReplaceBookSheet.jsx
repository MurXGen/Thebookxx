"use client";
// Replace a book in an order.
// Split out of page.js so it loads only when it is needed. State stays in the
// page; everything used here comes in through `p`.
import AdminSheet from "@/components/manage-orders/AdminSheet";
import { Check, RefreshCw, Search } from "lucide-react";

export default function ReplaceBookSheet({ p }) {
  const {
    applyReplace, bkActions, bkField, bkFilter, bkLimit, bkLines, bkOnScroll, bkResults, bkSettle,
    closeReplaceBook, orderDeliveryCharge, paidOfferDelivery, rbBusy, rbCompute, rbLineIdx,
    rbOrder, rbPick, rbQuery, rbRecompute, setBkEdits, setBkLimit, setRbLineIdx, setRbPick,
    setRbQuery, setRbRecompute,
  } = p;
  return (
    (() => {
    const c = rbCompute();
    const results = bkFilter(rbQuery);
    return (
      <AdminSheet className="mo-rb-sheet" title="Replace a book" sub={`${rbOrder["Customer Name"]} · ${c?.isCOD ? "COD" : "Prepaid"} · ₹${c?.oldTotalPaid ?? 0}`} icon={<RefreshCw />} fill onClose={closeReplaceBook}>
          

          <div className="mo-rb-body" onScroll={!rbPick && results.length > bkLimit ? bkOnScroll : undefined}>
            <div className="mo-rb-section-label">Which book to replace?</div>
            {bkLines(c?.lines || [], { pickIdx: rbLineIdx, onPick: setRbLineIdx })}

            <div className="mo-rb-section-label">Replace with</div>
            {rbPick ? (
              <div className="mo-rb-picked">
                <Check size={14} /> <span>{rbPick.name}</span>
                <button type="button" onClick={() => { setRbPick(null); setBkEdits({}); }}>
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
                    value={rbQuery}
                    onChange={(e) => { setRbQuery(e.target.value); setBkLimit(15); }}
                  />
                </div>
                {bkResults(results, (b) => setRbPick(b))}
              </>
            )}

            {rbPick && c && (
              <>
                <label className="mo-rb-toggle">
                  <input type="checkbox" checked={rbRecompute} onChange={(e) => setRbRecompute(e.target.checked)} />
                  <span>
                    Recalculate the bill
                    <em>Off = keep every charge, apply only the price difference.</em>
                  </span>
                </label>
                <div className="mo-rb-section-label">Bill · tap a value to edit</div>
                <div className="mo-rb-preview">
                  <div className="mo-rb-prow">
                    <span>Removing · {c.oldName}</span>
                    <span>−₹{c.oldLine.total || 0}</span>
                  </div>
                  {bkField("price", `New book price${c.qty > 1 ? ` (×${c.qty})` : ""}`, Math.round(rbPick.discountedPrice ?? rbPick.price ?? 0), { hint: "per copy" })}
                  {rbRecompute && (
                    <div className="mo-rb-prow">
                      <span>Books total</span>
                      <span>₹{c.newSubtotal}</span>
                    </div>
                  )}
                  {rbRecompute && bkField("delivery", "Delivery", orderDeliveryCharge(c.newSubtotal, /faster|express/i.test(rbOrder["Delivery Type"] || ""), false, paidOfferDelivery(rbOrder)))}
                  {rbRecompute && c.giftFee > 0 && (
                    <div className="mo-rb-prow">
                      <span>Gift wrap</span>
                      <span>+₹{c.giftFee}</span>
                    </div>
                  )}
                  {rbRecompute && c.packOn && (
                    <div className="mo-rb-prow">
                      <span>Safe packaging</span>
                      <span>{c.packFee > 0 ? `+₹${c.packFee}` : "FREE"}</span>
                    </div>
                  )}
                  {bkField("adjust", "Adjustment", 0, { sign: "±", hint: "use − for a discount" })}
                  <div className="mo-rb-prow mo-rb-ptotal">
                    <span>New total</span>
                    <span>₹{c.newTotal}</span>
                  </div>
                </div>
                {bkSettle(rbOrder, c.newTotal)}
              </>
            )}
          </div>

          <div className="mo-ws-foot mo-rb-foot">
            {bkActions({ order: rbOrder, newTotal: c?.newTotal ?? 0, busy: rbBusy, ready: !!(rbPick && c), onApply: applyReplace, onCancel: closeReplaceBook })}
          </div>
        </AdminSheet>
    );
  })()
  );
}
