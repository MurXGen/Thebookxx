"use client";
// Orders page: actions for the selected orders.
// Split out of page.js so it loads only when it is needed. State stays in the
// page; everything used here comes in through `p`.
import AdminSheet from "@/components/manage-orders/AdminSheet";
import {
  CalendarClock, Copy, ExternalLink, Gift, Images, ListPlus, MailCheck, Palette, Printer, ScanLine, Send, Truck,
  UploadCloud, X, Zap,
} from "lucide-react";
import { showToast } from "@/context/ToastContext";
import { SPEED_MAX_GRAMS } from "@/utils/indiaPostBulk";
import IpSheetButtons from "@/components/manage-orders/IpSheetButtons";
import { FaWhatsapp } from "react-icons/fa";

export default function OrdersBulkSheet({ p }) {
  const {
    TRACK_STATUS_OPTIONS, applyCardBulkStatus, bulkOrders, canSetDelivery, cardBulkBusy,
    cardBulkStatus, dispatchIds, downloadBarcodeLabels, downloadCoversPNG, downloadGiftNotes,
    downloadLabelSet, filteredOrders, giftNoteOf, ipHasWeightSizes, ipProduct, labelSetOf,
    openIpBulkPreview, openIpImport, openTrustpilotAsk, persistDispatch, selectedIds, setActiveTab,
    setBookSubTab, setBulkSent, setBulkSheetOpen, setBulkStage, setCardBulkStatus, setDdOrders,
    setEmailBulkOpen, setSelectedIds, setWaPick, tpSplit, trkProduct, visibleOrders, waMessages,
    waPick, INDIA_POST_TRACK, copyOrderTids, orderTidPool,
  } = p;
  return (
    (() => {
    const n = selectedIds.length;
    // India Post: ticked orders → you pick the file;
    // nothing ticked → auto-sorted by weight. Either
    // way only orders with weight & size qualify.
    const ipPool = n
      ? visibleOrders.filter((o) =>
          selectedIds.includes(o["Order ID"]),
        )
      : visibleOrders.filter((o) => o["Order ID"]);
    const ipReady = ipPool.filter(ipHasWeightSizes);
    const ipMissing = ipPool.length - ipReady.length;
    const autoSpeed = ipReady.filter(
      (o) => ipProduct(o) === "speed",
    );
    const selSpeedN = ipReady.filter((o) => trkProduct(o) !== "contractual").length;
    const selContractN = ipReady.filter((o) => trkProduct(o) !== "speed").length;
    const selTrkN = ipReady.filter((o) => trkProduct(o)).length;
    const autoOpted = autoSpeed.filter((o) =>
      /faster|express/i.test(String(o["Delivery Type"] || "")),
    ).length;
    const autoContract = ipReady.length - autoSpeed.length;
    const labelScope = n
      ? filteredOrders.filter((o) =>
          selectedIds.includes(o["Order ID"]),
        )
      : filteredOrders;
    const emailScope = labelScope.filter((o) =>
      String(o["Email"] || "").trim(),
    );
    const scopeTxt = n
      ? `${n} selected order${n === 1 ? "" : "s"}`
      : `all ${labelScope.length} orders in view`;
    const close = () => setBulkSheetOpen(false);
    return (
      <AdminSheet key="mo-bulk" title={n ? `${n} order${n === 1 ? "" : "s"} selected` : "Bulk actions"} fill side onClose={close}>
          
          
          <div className="mo-sheet-body">
            <section className="mo-sheet-sec">
              <h4>Change status</h4>
              {n === 0 ? (
                <p className="mo-sheet-note">
                  Tick at least one order card to change
                  its status.
                </p>
              ) : (
                <div className="mo-sheet-inline">
                  <select
                    className="mo-sheet-select"
                    value={cardBulkStatus}
                    onChange={(e) =>
                      setCardBulkStatus(e.target.value)
                    }
                  >
                    {TRACK_STATUS_OPTIONS.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    className="mo-sheet-apply"
                    disabled={cardBulkBusy}
                    onClick={applyCardBulkStatus}
                  >
                    {cardBulkBusy
                      ? "Applying…"
                      : `Apply to ${n}`}
                  </button>
                </div>
              )}
            </section>

            <section className="mo-sheet-sec">
              <h4>Tracking IDs</h4>
              <div className="mo-sheet-list">
                {(() => {
                  const ids = new Set(orderTidPool(labelScope)).size;
                  const none = labelScope.length - orderTidPool(labelScope).length;
                  return (
                    <button type="button" disabled={!ids} onClick={() => { copyOrderTids(); close(); }}>
                      <Copy size={17} />
                      <span>
                        Copy tracking IDs
                        <em>{none ? `From ${scopeTxt}, ${none} without a tracking ID` : `From ${scopeTxt}`}</em>
                      </span>
                      <b>{ids}</b>
                    </button>
                  );
                })()}
                <button type="button" onClick={() => window.open(INDIA_POST_TRACK, "_blank", "noopener,noreferrer")}>
                  <ExternalLink size={17} />
                  <span>
                    Open India Post tracking
                    <em>Paste the copied IDs there</em>
                  </span>
                </button>
              </div>
            </section>

            <section className="mo-sheet-sec">
              <h4>Delivery date</h4>
              <div className="mo-sheet-list">
                {(() => {
                  const open = bulkOrders().filter(canSetDelivery);
                  return (
                    <button
                      type="button"
                      disabled={!open.length}
                      onClick={() => {
                        setDdOrders(open);
                        close();
                      }}
                    >
                      <CalendarClock size={17} />
                      <span>
                        Extend delivery date
                        <em>
                          {!n
                            ? "Tick orders first"
                            : open.length < n
                              ? `${n - open.length} delivered or closed left out`
                              : "New date and a note for the customer"}
                        </em>
                      </span>
                      <b>{open.length}</b>
                    </button>
                  );
                })()}
              </div>
            </section>

            {/* Bulk → Dispatch queue (selected, or all in view). */}
            {(() => {
              const ids = labelScope.map((o) => o["Order ID"]).filter(Boolean);
              const fresh = ids.filter((id) => !dispatchIds.includes(id));
              const queued = ids.length - fresh.length;
              const addAll = (open) => {
                if (fresh.length) persistDispatch([...dispatchIds, ...fresh]);
                showToast(
                  fresh.length
                    ? `Moved ${fresh.length} order${fresh.length === 1 ? "" : "s"} to the Dispatch queue`
                    : "Already in the Dispatch queue",
                  "success",
                );
                setSelectedIds([]);
                close();
                if (open) {
                  setActiveTab("book");
                  setBookSubTab("queue");
                  try {
                    localStorage.setItem("mo_active_tab", "book");
                  } catch {}
                }
              };
              return (
                <section className="mo-sheet-sec">
                  <h4>Dispatch queue · {scopeTxt}</h4>
                  <div className="mo-sheet-list">
                    <button type="button" disabled={!ids.length} onClick={() => addAll(true)}>
                      <Send size={17} />
                      <span>
                        Move to Dispatch &amp; open it
                        <em>
                          {fresh.length
                            ? `${fresh.length} new${queued ? ` · ${queued} already queued` : ""}`
                            : "All already in the queue — just opens it"}
                        </em>
                      </span>
                      <b>{fresh.length}</b>
                    </button>
                    <button type="button" disabled={!fresh.length} onClick={() => addAll(false)}>
                      <ListPlus size={17} />
                      <span>
                        Add to Dispatch queue
                        <em>Stay on Orders</em>
                      </span>
                      <b>{fresh.length}</b>
                    </button>
                    {queued > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          persistDispatch(dispatchIds.filter((id) => !ids.includes(id)));
                          showToast(`Removed ${queued} from the Dispatch queue`, "success");
                          close();
                        }}
                      >
                        <X size={17} />
                        <span>
                          Remove from Dispatch queue
                          <em>{queued} of these are queued</em>
                        </span>
                        <b>{queued}</b>
                      </button>
                    )}
                  </div>
                </section>
              );
            })()}

            <section className="mo-sheet-sec">
              <h4>
                India Post booking ·{" "}
                {n ? `${n} selected` : "auto-sorted by weight"}
              </h4>
              {n ? (
                <p className="mo-sheet-note">
                  Orders with a tracking ID go by it — E… Speed,
                  C… Contractual{selTrkN ? ` (${selTrkN} of these)` : ""}. The rest go
                  into whichever service you pick.
                  {ipMissing > 0 &&
                    ` ${ipMissing} without weight & size will be skipped.`}
                </p>
              ) : (
                <p className="mo-sheet-note">
                  Under {SPEED_MAX_GRAMS} g → Speed,{" "}
                  {SPEED_MAX_GRAMS} g and over → Contractual, unless
                  the customer chose Speed.
                  {ipMissing > 0 &&
                    ` ${ipMissing} order${ipMissing === 1 ? "" : "s"} still need weight & size.`}
                </p>
              )}
              <IpSheetButtons
                speed={{
                  n: n ? selSpeedN : autoSpeed.length,
                  label: n ? "Export as Speed Post" : "Speed Post",
                  hint: n
                    ? "E… tracking IDs + orders without an ID"
                    : `Under ${SPEED_MAX_GRAMS} g${autoOpted ? ` · incl. ${autoOpted} customer-opted` : ""}`,
                  onClick: () => {
                    openIpBulkPreview("speed");
                    close();
                  },
                }}
                contract={{
                  n: n ? selContractN : autoContract,
                  label: n ? "Export as Contractual" : "Contractual · normal parcel",
                  hint: n ? "C… tracking IDs + orders without an ID" : `${SPEED_MAX_GRAMS} g and over, Speed not chosen`,
                  onClick: () => {
                    openIpBulkPreview("contractual");
                    close();
                  },
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    openIpImport();
                    close();
                  }}
                >
                  <UploadCloud size={17} />
                  <span>
                    Import filled .xlsx
                    <em>Read back India Post tracking IDs</em>
                  </span>
                </button>
              </IpSheetButtons>
            </section>

            <section className="mo-sheet-sec">
              <h4>Print · {scopeTxt}</h4>
              <div className="mo-sheet-list">
                {[false, true].map((mono) => (
                  <button
                    key={mono ? "bw" : "color"}
                    type="button"
                    disabled={!labelScope.length}
                    onClick={() => {
                      downloadLabelSet(labelScope, "all", mono);
                      close();
                    }}
                  >
                    {mono ? <Printer size={17} /> : <Palette size={17} />}
                    <span>
                      Address labels · {mono ? "black & white" : "colour"}
                      <em>4 per A4 landscape page</em>
                    </span>
                    <b>{labelScope.length}</b>
                  </button>
                ))}
                <button
                  type="button"
                  disabled={!labelScope.length}
                  onClick={() => {
                    downloadBarcodeLabels(labelScope);
                    close();
                  }}
                >
                  <ScanLine size={17} />
                  <span>
                    Address labels · with barcode
                    <em>Black &amp; white · scan the order on Settings → Scan orders</em>
                  </span>
                  <b>{labelScope.length}</b>
                </button>
                {(() => {
                  const gn = labelScope.filter((o) => giftNoteOf(o)).length;
                  return (
                    <button
                      type="button"
                      className="mo-sheet-giftnotes"
                      disabled={!gn}
                      onClick={() => {
                        downloadGiftNotes(labelScope);
                        close();
                      }}
                    >
                      <Gift size={17} />
                      <span>
                        Gift notes
                        <em>{gn ? "Note cards to tuck in · up to 4 per page" : "No gift notes in these orders"}</em>
                      </span>
                      <b>{gn}</b>
                    </button>
                  );
                })()}
                {/* Book covers — same export as the Dispatch queue. */}
                <button
                  type="button"
                  disabled={!labelScope.length}
                  onClick={() => {
                    downloadCoversPNG("all", labelScope);
                    close();
                  }}
                >
                  <Images size={17} />
                  <span>
                    Book covers
                    <em>One image of every cover, to pick books</em>
                  </span>
                  <b>{labelScope.length}</b>
                </button>
              </div>
            </section>

            <section className="mo-sheet-sec">
              <h4>Template labels · 4 per A4 page</h4>
              <div className="mo-sheet-list">
                {[
                  { kind: "gift", Icon: Gift, title: "Gift labels", em: "Confetti, surprise note & unwrap QR" },
                  { kind: "speed", Icon: Truck, title: "Express labels", em: "Priority Speed Post template" },
                  { kind: "p24", Icon: Zap, title: "24h Speed Post labels", em: "Only pincodes in India Post 24/48h zones" },
                ].flatMap(({ kind, Icon, title, em }) => {
                  const cnt = labelSetOf(labelScope, kind).length;
                  return [false, true].map((mono) => (
                    <button
                      key={`${kind}-${mono}`}
                      type="button"
                      disabled={!cnt}
                      onClick={() => {
                        downloadLabelSet(labelScope, kind, mono);
                        close();
                      }}
                    >
                      {mono ? <Printer size={17} /> : <Icon size={17} />}
                      <span>
                        {title} · {mono ? "black & white" : "colour"}
                        <em>{em}</em>
                      </span>
                      <b>{cnt}</b>
                    </button>
                  ));
                })}
              </div>
            </section>


            <section className="mo-sheet-sec">
              <h4>Notify customers</h4>
              <div className="mo-sheet-list">
                <button
                  type="button"
                  disabled={!emailScope.length}
                  onClick={() => {
                    setEmailBulkOpen(true);
                    close();
                  }}
                >
                  <MailCheck size={17} />
                  <span>
                    Email status update
                    <em>Only orders with an email address</em>
                  </span>
                  <b>{emailScope.length}</b>
                </button>
                {(() => {
                  const { ready, skipped } = tpSplit(bulkOrders());
                  return (
                    <button
                      type="button"
                      disabled={!n}
                      onClick={() => {
                        openTrustpilotAsk();
                        close();
                      }}
                    >
                      <FaWhatsapp size={17} />
                      <span>
                        Ask for a Trustpilot review
                        <em>
                          {!n
                            ? "Tick delivered orders first"
                            : skipped.length
                              ? `WhatsApp · ${skipped.length} left out (not delivered or already asked)`
                              : "WhatsApp · delivered customers"}
                        </em>
                      </span>
                      <b>{ready.length}</b>
                    </button>
                  );
                })()}
              </div>
              {selectedIds.length > 0 && (
                <div className="mo-sheet-wa">
                  <span className="mo-sheet-wa-h">
                    <FaWhatsapp size={16} /> WhatsApp message to all{" "}
                    {selectedIds.length}
                  </span>
                  <div className="mo-sheet-wa-row">
                    <select
                      value={waPick}
                      onChange={(e) => setWaPick(e.target.value)}
                      aria-label="WhatsApp message"
                    >
                      <option value="">Choose a message…</option>
                      {waMessages({}).map((m) => (
                        <option key={m.key} value={m.key}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={!waPick}
                      onClick={() => {
                        setBulkStage(waPick);
                        setBulkSent([]);
                        close();
                      }}
                    >
                      Next
                    </button>
                  </div>
                </div>
              )}
            </section>
          </div>
        </AdminSheet>
    );
  })()
  );
}
