"use client";
// The books of one order.
// Split out of page.js so it loads only when it is needed. State stays in the
// page; everything used here comes in through `p`.
import AdminSheet from "@/components/manage-orders/AdminSheet";
import {
  Check, CheckCircle, ChevronLeft, ChevronRight, MessageCircle, Truck,
} from "lucide-react";

export default function OrderBooksSheet({ p }) {
  const {
    IndiaPostSheet, bookKey, bookOrder, bookedOrders, copiedId, copyToClipboard, listOrders,
    markOrderBooked, orderNotes, pendingTracking, pickChecked, queueTracking, rowSaving,
    setBookOrder, setTrackDrafts, trackDrafts, unmarkOrderBooked,
  } = p;
  return (
    (() => {
    // Page through the same list the user is viewing so they can book
    // one after another without closing the modal.
    const bookList = listOrders;
    const bookIdx = bookList.findIndex(
      (o) =>
        String(o["Order ID"]) === String(bookOrder["Order ID"]),
    );
    const total = bookList.length;
    const hasPrev = bookIdx > 0;
    const hasNext = bookIdx >= 0 && bookIdx < total - 1;
    const goBook = (delta) => {
      const t = bookList[bookIdx + delta];
      if (t) setBookOrder(t);
    };
    const isBooked = !!bookedOrders[bookOrder["Order ID"]];
    return (
      <AdminSheet className="ip-book-modal" title="Book on India Post" sub={`${bookOrder["Customer Name"] || "—"} · ${bookOrder["Order ID"] || "—"}${bookIdx >= 0 ? ` · ${bookIdx + 1} of ${total}` : ""}${isBooked ? " · Booked" : ""}. Tap a field to copy it.`} icon={<Truck />} fill onClose={() => setBookOrder(null)}>
          

          <div className="ip-modal-body">
            {/* Order comment — shown at the top so the packer sees any
            note left on this order (e.g. "call before dispatch"). */}
            {(() => {
              const cmt =
                orderNotes[bookOrder["Order ID"]] ??
                (bookOrder["Comment"] || "");
              if (!cmt) return null;
              return (
                <div className="ip-comment">
                  <span className="ip-comment-title">
                    <MessageCircle size={14} /> Comment
                  </span>
                  <span className="ip-comment-text">{cmt}</span>
                </div>
              );
            })()}

            <IndiaPostSheet
              orders={[bookOrder]}
              copyToClipboard={copyToClipboard}
              copiedId={copiedId}
              bypassFilter
              pickChecked={pickChecked}
              bookKey={bookKey}
            />

            {/* Tracking ID — view + set the article number without
            leaving the booking flow (writes to the sheet). */}
            {(() => {
              const bid = bookOrder["Order ID"];
              const cur = String(
                bookOrder["Shipping ID"] ||
                  bookOrder.shippingId ||
                  "",
              ).trim();
              const saving = rowSaving[bid] === "tracking";
              return (
                <div className="ip-track">
                  <div className="ip-track-title">
                    <Truck size={14} /> Tracking ID
                    {cur && (
                      <span className="ip-track-cur">{cur}</span>
                    )}
                  </div>
                  <div className="ip-track-row">
                    <input
                      className="admin-input"
                      placeholder={
                        cur
                          ? "Replace tracking ID…"
                          : "Add tracking ID (e.g. CX…IN)"
                      }
                      value={trackDrafts[bid] ?? ""}
                      onChange={(e) =>
                        setTrackDrafts((p) => ({
                          ...p,
                          [bid]: e.target.value,
                        }))
                      }
                      onKeyDown={(e) => {
                        if (e.key === "Enter")
                          queueTracking(bookOrder, trackDrafts[bid]);
                      }}
                    />
                    <button
                      type="button"
                      className="aoc-mini-btn primary"
                      disabled={
                        !String(trackDrafts[bid] || "").trim() ||
                        saving
                      }
                      onClick={() =>
                        queueTracking(bookOrder, trackDrafts[bid])
                      }
                    >
                      {pendingTracking[bid] ? (
                        <>
                          <Check size={13} /> Saved
                        </>
                      ) : (
                        <>
                          <Check size={13} /> Save
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>

          <div className="ip-book-foot ip-book-foot-nav">
            <button
              type="button"
              className="ip-nav-btn"
              disabled={!hasPrev}
              onClick={() => goBook(-1)}
            >
              <ChevronLeft size={16} /> Prev
            </button>

            {isBooked ? (
              <button
                type="button"
                className="ip-book-undo"
                onClick={() =>
                  unmarkOrderBooked(bookOrder["Order ID"])
                }
              >
                Undo booked
              </button>
            ) : (
              <button
                type="button"
                className="ip-book-done-btn"
                onClick={() => {
                  // Carry whatever article number is already on the
                  // order so the CSV export isn't missing it.
                  markOrderBooked(
                    bookOrder["Order ID"],
                    String(
                      bookOrder["Shipping ID"] ||
                        bookOrder.shippingId ||
                        "",
                    ).trim(),
                  );
                  // Auto-advance to the next order for a smooth run.
                  if (hasNext) goBook(1);
                }}
              >
                <CheckCircle size={16} />
                {hasNext ? "Booked · Next" : "Mark as booked"}
              </button>
            )}

            <button
              type="button"
              className="ip-nav-btn"
              disabled={!hasNext}
              onClick={() => goBook(1)}
            >
              Next <ChevronRight size={16} />
            </button>
          </div>
        </AdminSheet>
    );
  })()
  );
}
