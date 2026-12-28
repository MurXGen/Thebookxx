"use client";
// WhatsApp messages to many customers, one chat at a time.
// Split out of page.js so it loads only when it is needed. State stays in the
// page; everything used here comes in through `p`.
import AdminSheet from "@/components/manage-orders/AdminSheet";
import { Check, MessageCircle } from "lucide-react";
import { TP_APP_BATCH, TP_KEY, phone10Of } from "@/utils/trustpilotAsk";
import { FaWhatsapp } from "react-icons/fa";

export default function BulkMessagesSheet({ p }) {
  const {
    bulkAuto, bulkAwayRef, bulkBlocked, bulkOpenChat, bulkOrders, bulkSent, bulkStage, inApp,
    markTpAsked, nativeWaSendAll, noteTrack, openWhatsApp, setBulkBlocked, setBulkSent,
    setBulkStage, setTpForce, toggleBulkAuto, tpSplit, waMessages,
  } = p;
  return (
    <AdminSheet className="bulk-wa-modal" title="WhatsApp messages" sub="Send opens each chat with the message filled in." icon={<MessageCircle />} onClose={() => setBulkStage(null)}>
      {(() => {
        const isTp = bulkStage === TP_KEY;
        const tp = isTp ? tpSplit(bulkOrders(), true) : null;
        const selectedOrders = tp ? tp.ready : bulkOrders();
        const unsent = selectedOrders.filter((o) => !bulkSent.includes(o["Order ID"]));
        const appBatch = isTp ? unsent.slice(0, TP_APP_BATCH) : unsent;
        const stageLabel =
          waMessages({}).find((m) => m.key === bulkStage)?.label ||
          "Message";
        const nextUnsent = selectedOrders.find(
          (o) => !bulkSent.includes(o["Order ID"]),
        );
        const sendOne = (o) => {
          setBulkBlocked(false);
          if (!bulkOpenChat(o)) {
            // Fallback: the plain opener (pop-up blockers allow it on a tap).
            const msg = waMessages(o).find((m) => m.key === bulkStage);
            if (!msg) return;
            openWhatsApp(o["Phone Number"], msg.text);
            noteTrack([o["Order ID"]], `WhatsApp: ${msg.label}`);
            bulkAwayRef.current = true;
            setBulkSent((prev) =>
              prev.includes(o["Order ID"]) ? prev : [...prev, o["Order ID"]],
            );
            if (isTp) markTpAsked([phone10Of(o)]);
          }
        };
        return (
          <>
            <div className="adm-row">
<select
                    className="bulk-wa-stage"
                    value={bulkStage}
                    aria-label={`Message: ${stageLabel}`}
                    onChange={(e) => {
                      setBulkStage(e.target.value);
                      setBulkSent([]);
                      setTpForce([]);
                    }}
                  >
                    {waMessages({}).map((m) => (
                      <option key={m.key} value={m.key}>
                        {m.label}
                      </option>
                    ))}
                  </select>
<span><b>{bulkSent.length} of {selectedOrders.length}</b> sent</span>
</div>
{inApp && nextUnsent && (
              <button
                type="button"
                className="pri-big-btn width100 bulk-wa-native"
                onClick={() => nativeWaSendAll(appBatch)}
              >
                <FaWhatsapp size={15} />{" "}
                {appBatch.length < unsent.length
                  ? `Auto-send the first ${appBatch.length} of ${unsent.length} in the app`
                  : `Auto-send all ${unsent.length} in the app`}
              </button>
            )}
            {tp && !tp.ready.length && (
              <div className="bulk-wa-blocked">
                No one to ask here. Pick delivered orders that haven&apos;t been asked yet.
              </div>
            )}
            <label className="bulk-wa-auto">
              <input type="checkbox" checked={bulkAuto} onChange={toggleBulkAuto} />
              <span>
                <b>Auto next</b>
                <small>
                  Come back from WhatsApp and the next chat opens by itself, ticked as sent
                </small>
              </span>
            </label>
            {bulkBlocked && nextUnsent && (
              <div className="bulk-wa-blocked">
                Your browser stopped the next chat from opening automatically — tap below to
                continue.
              </div>
            )}
            {!nextUnsent && selectedOrders.length > 0 && (
              <div className="bulk-wa-done">All {selectedOrders.length} sent ✓</div>
            )}
            {nextUnsent && (
              <button
                type="button"
                className="pri-big-btn width100 bulk-wa-next"
                onClick={() => sendOne(nextUnsent)}
              >
                <FaWhatsapp size={15} /> Send to next —{" "}
                {nextUnsent["Customer Name"] || "reader"}
              </button>
            )}

            <div className="bulk-wa-list">
              {selectedOrders.map((o) => {
                const sent = bulkSent.includes(o["Order ID"]);
                return (
                  <div
                    key={o["Order ID"]}
                    className={`bulk-wa-item ${sent ? "sent" : ""}`}
                  >
                    <div className="bulk-wa-meta">
                      <span className="bulk-wa-name">
                        {o["Customer Name"] || "—"}
                      </span>
                      <span className="bulk-wa-phone">
                        +91 {o["Phone Number"]}
                      </span>
                    </div>
                    {isTp && (
                      <button
                        type="button"
                        className="bulk-wa-mark"
                        onClick={() => {
                          markTpAsked([phone10Of(o)], !sent);
                          setBulkSent((prev) =>
                            sent
                              ? prev.filter((id) => id !== o["Order ID"])
                              : [...prev, o["Order ID"]],
                          );
                        }}
                      >
                        {sent ? "Not sent" : "Mark as asked"}
                      </button>
                    )}
                    <button
                      type="button"
                      className={`bulk-wa-send ${sent ? "done" : ""}`}
                      onClick={() => sendOne(o)}
                    >
                      {sent ? (
                        <>
                          <Check size={14} /> Sent
                        </>
                      ) : (
                        <>
                          <FaWhatsapp size={14} /> Send
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
              {tp?.skipped.length > 0 && (
                <>
                  <span className="bulk-wa-skiphead">
                    Left out · {tp.skipped.length}
                  </span>
                  {tp.skipped.map(({ order: o, why, canForce }) => (
                    <div key={`skip-${o["Order ID"]}`} className="bulk-wa-item skipped">
                      <div className="bulk-wa-meta">
                        <span className="bulk-wa-name">{o["Customer Name"] || "—"}</span>
                        <span className="bulk-wa-phone">{why}</span>
                      </div>
                      {canForce && (
                        <button
                          type="button"
                          className="bulk-wa-mark"
                          onClick={() => setTpForce((prev) => [...prev, o["Order ID"]])}
                        >
                          Include anyway
                        </button>
                      )}
                    </div>
                  ))}
                </>
              )}
            </div>
          </>
        );
      })()}
    </AdminSheet>
  );
}
