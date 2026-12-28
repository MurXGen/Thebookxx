"use client";
// Batch labels page.
// Split out of page.js so it loads only when it is needed. State stays in the
// page; everything used here comes in through `p`.
import BatchLabels from "@/components/manage-orders/BatchLabels";
import { createPortal } from "react-dom";
import { AnimatePresence } from "framer-motion";
import { codNetFor } from "@/utils/indiaPostBulk";
import AdminSheet from "@/components/manage-orders/AdminSheet";
import { Download, ExternalLink, MessageCircle, Package } from "lucide-react";

export default function BatchPage({ p }) {
  const {
    batchDetail, batchInput, batchLinkCopied, batchOff, batchSharing, dispatchIds,
    downloadFormsFor, extractOrderIds, getBookImage, moPortalTarget, openWhatsApp, orders,
    setBatchDetail, setBatchInput, setBatchLinkCopied, setBatchOff, setBatchSharing,
  } = p;
  return (
    <div className="mo-batch">
    <BatchLabels
      value={batchInput}
      onChange={(v) => {
        setBatchInput(v);
        if (!v.trim()) setBatchOff([]);
      }}
      ids={extractOrderIds(batchInput)}
      orders={orders}
      off={batchOff}
      onOff={setBatchOff}
      queue={dispatchIds}
      bookImage={getBookImage}
      onOpen={setBatchDetail}
      onDownload={(list, kind) => downloadFormsFor(list, kind, kind === "pdf" ? "address-labels.pdf" : "address-labels", true)}
      sharing={batchSharing}
      shared={batchLinkCopied}
      onShare={async () => {
          const list = extractOrderIds(batchInput);
          if (!list.length) return;
          const origin =
            typeof window !== "undefined"
              ? window.location.origin
              : "https://www.thebookx.in";
          const longUrl = `${origin}/manage-orders?batch=${encodeURIComponent(
            list.join(","),
          )}`;
          setBatchSharing(true);
          let link = longUrl;
          try {
            const res = await fetch(
              `https://tinyurl.com/api-create.php?url=${encodeURIComponent(
                longUrl,
              )}`,
            );
            const tiny = (await res.text()).trim();
            if (tiny && /^https?:\/\//i.test(tiny)) link = tiny;
          } catch {
            /* shortener unavailable — copy the full link */
          }
          try {
            await navigator.clipboard.writeText(link);
            setBatchLinkCopied(true);
            setTimeout(() => setBatchLinkCopied(false), 1800);
          } catch {}
          setBatchSharing(false);
      }}
    />
    {/* Full order detail — slide-up (tap a card, not the checkbox).
        Portaled to <body> so it's fixed to the screen, no blur. */}
    {typeof document !== "undefined" &&
      createPortal(
        <AnimatePresence>
          {batchDetail &&
            (() => {
          const o = batchDetail;
          const oid = o["Order ID"];
          const bk = o.parsedBooks || [];
          const isCOD = /cash|cod/i.test(o["Payment Type"] || "");
          const advPaid = /^\s*yes/i.test(
            String(o["Advance Paid"] || ""),
          );
          const rev = Number(o.revenue) || 0;
          const codNet = isCOD ? codNetFor(o).net : rev;
          const phone = o["Phone Number"];
          const digits = String(phone || "")
            .replace(/\D/g, "")
            .slice(-10);
          const addr = [o["Address"], o["City"], o["State"]]
            .filter(Boolean)
            .join(", ");
          return (
            <AdminSheet title={String(o["Customer Name"] || "").replace(/\s*\(unconfirmed\)/i, "").trim() || "Customer"} sub={o["Order ID"]} onClose={() => setBatchDetail(null)}>
                

                <div className="mo-bd-body">
                  <div className="mo-bd-topline">
                    <span className="mo-batch-badges">
                      {isCOD ? (
                        <span className="mo-bb mo-bb-cod">COD</span>
                      ) : (
                        <span className="mo-bb mo-bb-upi">UPI</span>
                      )}
                      {isCOD && advPaid && (
                        <span className="mo-bb mo-bb-adv">₹99 paid</span>
                      )}
                      <span className="mo-batch-status">
                        {o["Order Status"] || "—"}
                      </span>
                    </span>
                    <span className="mo-bd-amt">₹{rev}</span>
                  </div>
                  <div className="mo-bd-oid">
                    {oid} · +91 {phone}
                  </div>

                  {isCOD && (
                    <div className="mo-bd-cod">
                      <span>Collect on delivery</span>
                      <b>
                        ₹{codNet}
                        {advPaid ? " (₹99 already paid)" : ""}
                      </b>
                    </div>
                  )}

                  <div className="mo-bd-sec-t">Items ({bk.length})</div>
                  <div className="mo-bd-items">
                    {bk.map((b, i) => {
                      const img = getBookImage(b.name);
                      return (
                        <div className="mo-bd-item" key={i}>
                          {img ? (
                            <img src={img} alt="" loading="lazy" />
                          ) : (
                            <span className="mo-batch-cover-ph">
                              <Package size={16} />
                            </span>
                          )}
                          <span className="mo-bd-item-nm">
                            {b.name}
                            {b.qty > 1 ? ` ×${b.qty}` : ""}
                          </span>
                          <span className="mo-bd-item-pr">
                            ₹{b.total || b.price || 0}
                          </span>
                        </div>
                      );
                    })}
                  </div>

                  <div className="mo-bd-sec-t">Deliver to</div>
                  <div className="mo-bd-addr">
                    <div>{o["Customer Name"]}</div>
                    <div>{addr}</div>
                    {o["Pincode"] && <div>PIN {o["Pincode"]}</div>}
                  </div>

                  <div className="mo-bd-actions">
                    <button
                      type="button"
                      className="sec-mid-btn"
                      onClick={() =>
                        openWhatsApp(
                          phone,
                          `Hi ${o["Customer Name"] || ""}, regarding your TheBookX order ${oid}.`,
                        )
                      }
                    >
                      <MessageCircle size={15} /> WhatsApp
                    </button>
                    <a
                      className="sec-mid-btn"
                      href={`/profile/${digits}/orders/${encodeURIComponent(oid)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink size={15} /> Open order page
                    </a>
                    <button
                      type="button"
                      className="pri-big-btn mo-bd-label"
                      onClick={() =>
                        downloadFormsFor(
                          [o],
                          "pdf",
                          `address-${oid}.pdf`,
                          true,
                        )
                      }
                    >
                      <Download size={15} /> Address label
                    </button>
                  </div>
                </div>
              </AdminSheet>
          );
        })()}
        </AnimatePresence>,
        moPortalTarget(),
      )}
  </div>
  );
}
