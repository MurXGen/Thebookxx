"use client";
// Merge orders of one customer.
// Split out of page.js so it loads only when it is needed. State stays in the
// page; everything used here comes in through `p`.
import AdminSheet from "@/components/manage-orders/AdminSheet";
import { AlertTriangle, CheckCircle, Package, RefreshCw } from "lucide-react";

export default function MergeOrdersSheet({ p }) {
  const {
    TRACK_STATUS_OPTIONS, computeMergedOrder, fetchOrders, getBookImage, guardCancelled,
    mergeGroup, mergeStatusDrafts, merging, patchLocalOrder, performMerge, setMergeGroup,
    setMergeStatusDrafts, updateOrderRow,
  } = p;
  return (
    <AdminSheet className="merge-modal" title="Merge orders" sub={`${mergeGroup.orders?.[0]?.["Customer Name"] || "Same customer"} · ${mergeGroup.orders?.length} orders into 1`} icon={<Package />} size="xl" busy={merging} fill onClose={() => {
      if (merging) return;
      setMergeGroup(null);
      setMergeStatusDrafts({});
    }}>
      {(() => {
        const m = computeMergedOrder(mergeGroup);
        return (
          <>
            <div className="merge-body">
            <div className="merge-orders-list">
              <div className="merge-sec-label">
                {m.orders.length} orders · {m.books.reduce((n, b) => n + (b.quantity || 0), 0)} books
              </div>
              {m.orders.map((o) => {
                const oBooks = o.parsedBooks || [];
                const oTotal =
                  parseFloat(o["Total Amount"]) ||
                  o.revenue ||
                  oBooks.reduce((s, b) => s + (b.total || 0), 0);
                const oCOD = /cash|cod/i.test(
                  o["Payment Type"] || "",
                );
                return (
                  <div className="merge-oc" key={o["Order ID"]}>
                    <div className="merge-oc-head">
                      <span className="merge-oc-id">
                        {o["Order ID"]}
                      </span>
                      <span
                        className={`merge-oc-pay ${oCOD ? "cod" : "upi"}`}
                      >
                        {oCOD ? "COD" : "Prepaid"}
                      </span>
                      <span className="merge-oc-total">₹{oTotal}</span>
                    </div>
                    <div className="merge-oc-status-row">
                      <span className="merge-oc-status-label">
                        Status
                      </span>
                      <select
                        className="bulk-wa-select merge-oc-status"
                        value={
                          mergeStatusDrafts[o["Order ID"]] ??
                          o.status ??
                          o["Order Status"] ??
                          "Processing"
                        }
                        title="Change & save this order's status"
                        onChange={async (e) => {
                          const val = e.target.value;
                          const oid = o["Order ID"];
                          if (!(await guardCancelled([{ oid, target: val }])).length) return;
                          setMergeStatusDrafts((p) => ({
                            ...p,
                            [oid]: val,
                          }));
                          patchLocalOrder(oid, {
                            "Order Status": val,
                            status: val,
                          });
                          updateOrderRow(oid, {
                            "Order Status": val,
                          }).then(() => setTimeout(fetchOrders, 1300));
                        }}
                      >
                        {TRACK_STATUS_OPTIONS.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="merge-oc-books merge-covers">
                      {oBooks.map((b, i) => {
                        const img = getBookImage(b.name);
                        return (
                          <div className="merge-cover" key={i} title={b.name}>
                            <div className="merge-cover-img">
                              {img ? (
                                <img src={img} alt="" loading="lazy" />
                              ) : (
                                <span className="merge-cover-ph">{String(b.name || "?").slice(0, 1)}</span>
                              )}
                              {b.quantity > 1 && <b className="merge-cover-qty">×{b.quantity}</b>}
                            </div>
                            <span className="merge-cover-name">{b.name}</span>
                            <span className="merge-cover-q">×{b.quantity}</span>
                            <span className="merge-cover-price">₹{b.total}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <aside className="merge-side">
            <div className="merge-sec-label">Bill for the merged order</div>
            <div className="merge-totals">
              <div className="merge-total-row">
                <span>Combined subtotal ({m.books.length} titles)</span>
                <span>₹{m.subtotal.toLocaleString()}</span>
              </div>
              {m.itemDiscount > 0 && (
                <div className="merge-total-row">
                  <span>Item discount</span>
                  <span className="green">
                    −₹{m.itemDiscount.toLocaleString()}
                  </span>
                </div>
              )}
              <div className="merge-total-row">
                <span>
                  Delivery{m.isFaster ? " · Faster" : ""}
                </span>
                <span>
                  {m.deliveryCharge === 0
                    ? "FREE"
                    : `₹${m.deliveryCharge.toLocaleString()}`}
                </span>
              </div>
              {m.handlingCare > 0 && (
                <div className="merge-total-row">
                  <span>Handling &amp; care</span>
                  <span>₹{m.handlingCare.toLocaleString()}</span>
                </div>
              )}
              {m.giftFee > 0 && (
                <div className="merge-total-row">
                  <span>Gift wrap</span>
                  <span>₹{m.giftFee.toLocaleString()}</span>
                </div>
              )}
              {m.bookmarkFee > 0 && (
                <div className="merge-total-row">
                  <span>Bookmark</span>
                  <span>₹{m.bookmarkFee.toLocaleString()}</span>
                </div>
              )}
              {m.packOn && (
                <div className="merge-total-row">
                  <span>Safe packaging</span>
                  <span>{m.packFee > 0 ? `₹${m.packFee.toLocaleString()}` : "Free"}</span>
                </div>
              )}
              {m.quickReadsTotal > 0 && (
                <div className="merge-total-row">
                  <span>QuickReads</span>
                  <span>₹{m.quickReadsTotal.toLocaleString()}</span>
                </div>
              )}
              {m.offerDiscount > 0 && (
                <div className="merge-total-row">
                  <span>Offer discount</span>
                  <span className="green">
                    −₹{m.offerDiscount.toLocaleString()}
                  </span>
                </div>
              )}
              {m.couponDiscount > 0 && (
                <div className="merge-total-row">
                  <span>Coupon discount</span>
                  <span className="green">
                    −₹{m.couponDiscount.toLocaleString()}
                  </span>
                </div>
              )}
              {m.walletApplied > 0 && (
                <div className="merge-total-row">
                  <span>Wallet applied</span>
                  <span className="green">
                    −₹{m.walletApplied.toLocaleString()}
                  </span>
                </div>
              )}
              {m.isCOD && (
                <div className="merge-total-row">
                  <span>COD fee</span>
                  <span>₹{m.codFee.toLocaleString()}</span>
                </div>
              )}
              <div className="merge-total-row merge-grand">
                <span>
                  Total {m.isCOD ? "(COD)" : "(Prepaid)"}
                </span>
                <span>₹{m.total.toLocaleString()}</span>
              </div>
              {m.isCOD && m.paidAlready > 0 && (
                <div className="merge-total-row">
                  <span>Already paid online</span>
                  <span className="green">−₹{m.paidAlready.toLocaleString()}</span>
                </div>
              )}
              {m.isCOD && (
                <div className="merge-total-row">
                  <span>Collect at door</span>
                  <span>₹{m.codCollectible.toLocaleString()}</span>
                </div>
              )}
              {m.bookmarkQty > 0 && (
                <div className="merge-total-row">
                  <span>Bookmarks carried over</span>
                  <span>{m.bookmarkQty}</span>
                </div>
              )}
            </div>
            {(() => {
              const orig = m.orders.reduce(
                (s, o) => s + (parseFloat(String(o["Total Amount"] || "").replace(/[^\d.]/g, "")) || 0),
                0,
              );
              const same = Math.round(orig) === m.total;
              return (
                <div className={`merge-check${same ? "" : " warn"}`}>
                  {same ? <CheckCircle size={15} /> : <AlertTriangle size={15} />}
                  <span>
                    {same
                      ? `Matches the ${m.orders.length} orders exactly (₹${m.total.toLocaleString()}) — no new charges`
                      : `Differs from the ${m.orders.length} orders (₹${Math.round(orig).toLocaleString()}) — check before merging`}
                  </span>
                </div>
              );
            })()}

            <p className="merge-note">
              A new merged order will be created and the{" "}
              {m.orders.length} original orders will be marked
              Cancelled.
            </p>

            <button
              type="button"
              className="pri-big-btn width100"
              disabled={merging}
              onClick={performMerge}
            >
              {merging ? (
                <>
                  <RefreshCw size={15} className="cr-spin" /> Merging…
                </>
              ) : (
                <>
                  <Package size={15} /> Merge into one order · ₹
                  {m.total.toLocaleString()}
                </>
              )}
            </button>
            </aside>
            </div>
          </>
        );
      })()}
    </AdminSheet>
  );
}
