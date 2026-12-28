"use client";
// Pick and download book covers.
// Split out of page.js so it loads only when it is needed. State stays in the
// page; everything used here comes in through `p`.
import AdminSheet, { ask } from "@/components/manage-orders/AdminSheet";
import {
  Check, Copy, Download, List, MessageCircle, Package, X,
} from "lucide-react";
import { showToast } from "@/context/ToastContext";

export default function CoversSheet({ p }) {
  const {
    bookKey, copyCoversText, coversProg, coversProgBar, downloadCoversCSV, downloadCoversDistinct,
    downloadCoversPNG, filteredOrders, getBookImage, pickChecked, setCoversModalOpen,
    setPickChecked, toggleBook, whatsappCoversText,
  } = p;
  return (
    <AdminSheet className="covers-modal" title="Pick book covers" icon={<Package />} size="l" onClose={() => setCoversModalOpen(false)}>
      {(() => {
        // One tile per order-line, sorted by title so identical books
        // cluster together ("in series"). Tapping a tile toggles the
        // same pick state used on the order cards.
        const tiles = [];
        filteredOrders.forEach((o) => {
          const oid = o["Order ID"] || o._rowIndex;
          (o.parsedBooks || []).forEach((b, i) => {
            tiles.push({
              oid,
              idx: i,
              name: b.name,
              src: getBookImage(b.name),
              qty: Math.max(1, b.quantity || 1),
              key: bookKey(oid, i),
            });
          });
        });
        // Most-ordered title first (by total copies), then down to 1.
        const tKey = (n) => String(n || "").trim().toLowerCase();
        const copies = {};
        tiles.forEach((t) => {
          copies[tKey(t.name)] = (copies[tKey(t.name)] || 0) + t.qty;
        });
        tiles.sort(
          (a, b) =>
            copies[tKey(b.name)] - copies[tKey(a.name)] ||
            String(a.name || "").localeCompare(String(b.name || "")),
        );
        const pickedCount = tiles.filter(
          (t) => pickChecked[t.key],
        ).length;
        const total = tiles.length;
        const unchecked = total - pickedCount;

        return (
          <>
            <div className="adm-row">
<span>Tap a cover to check it · <b>{pickedCount} of {total}</b> checked</span>
{pickedCount > 0 && (
                <button
                  type="button"
                  className="covers-clear"
                  disabled={!!coversProg}
                  onClick={async () => {
                    if (
                      !(await ask({ title: `Uncheck all ${pickedCount} cover${pickedCount === 1 ? "" : "s"}?`, yes: "Uncheck all" }))
                    )
                      return;
                    setPickChecked((prev) => {
                      const next = { ...prev };
                      tiles.forEach((t) => delete next[t.key]);
                      return next;
                    });
                    showToast(`Unchecked ${pickedCount} cover${pickedCount === 1 ? "" : "s"}`, "info");
                  }}
                >
                  <X size={13} /> Clear all
                </button>
              )}
              </div>

            {total === 0 ? (
              <p className="covers-empty">
                No books to show for the current filter.
              </p>
            ) : (
              <div className="covers-grid">
                {tiles.map((t) => {
                  const on = !!pickChecked[t.key];
                  return (
                    <button
                      key={t.key}
                      type="button"
                      className={`covers-tile${on ? " picked" : ""}`}
                      title={t.name}
                      onClick={() => toggleBook(t.oid, t.idx)}
                    >
                      {t.src ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={t.src} alt={t.name} loading="lazy" />
                      ) : (
                        <span className="covers-tile-ph">
                          {String(t.name || "").slice(0, 18)}
                        </span>
                      )}
                      {t.qty > 1 && (
                        <span className="covers-qty">×{t.qty}</span>
                      )}
                      <span className="covers-check">
                        <Check size={14} strokeWidth={3} />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {coversProg ? (
              <div className="covers-actions">{coversProgBar()}</div>
            ) : (
            <div className="covers-actions">
              <button
                type="button"
                className="sec-big-btn"
                disabled={pickedCount === 0}
                onClick={() => downloadCoversPNG("picked")}
              >
                <Download size={15} /> Checked ({pickedCount})
              </button>
              <button
                type="button"
                className="pri-big-btn"
                disabled={unchecked === 0}
                onClick={() => downloadCoversPNG("unpicked")}
              >
                <Download size={15} /> Unchecked ({unchecked})
              </button>
            </div>
            )}
            {!coversProg && (
              <div className="covers-distinct-wrap">
                <div className="covers-distinct-h">
                  <List size={14} aria-hidden="true" /> Distinct list · each title once with its count + total
                </div>
                {[
                  ["picked", "Checked", pickedCount],
                  ["unpicked", "Unchecked", unchecked],
                ].map(([m, lbl, n]) => (
                  <div key={m} className="covers-distinct">
                    <span>
                      {lbl} <small>({n})</small>
                    </span>
                    <button type="button" disabled={n === 0} onClick={() => downloadCoversDistinct(m)}>
                      <Download size={14} /> PDF
                    </button>
                    <button type="button" disabled={n === 0} onClick={() => downloadCoversCSV(m)}>
                      <Download size={14} /> CSV
                    </button>
                    <button type="button" disabled={n === 0} onClick={() => copyCoversText(m)}>
                      <Copy size={14} /> Copy
                    </button>
                    <button type="button" className="is-wa" disabled={n === 0} onClick={() => whatsappCoversText(m)}>
                      <MessageCircle size={14} /> WhatsApp
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        );
      })()}
    </AdminSheet>
  );
}
