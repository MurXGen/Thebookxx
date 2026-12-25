"use client";

// "Cancel order" on the order details page.
//  • Not shipped yet → free cancellation: pick a reason (optional), then send
//    the request on WhatsApp or by email. Nothing is written to the sheet here;
//    the team confirms and cancels (and refunds anything paid online).
//  • Shipped → cancelled only after the cancellation charge (the full order
//    value, less anything already paid) is paid via the store QR. Until it's
//    paid the delivery partner won't leave without collecting it.
// Same bottom sheet as the other prompts (.cdp / .psh).

import { useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { X, PackageX, Truck, Mail, Copy, Check, AlertTriangle, ShieldCheck } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import "./CancelOrderSheet.styles.css";
import "@/components/account/AccountSheets.styles.css";

const SUPPORT_WA = "917710892108";
const SUPPORT_EMAIL = "support@thebookx.in";
const UPI_ID = "7977960242-1@okbizaxis";
const REASONS = [
  "Ordered by mistake",
  "Changed my mind",
  "Found it cheaper",
  "Delivery takes too long",
  "Other",
];

export default function CancelOrderSheet({
  open,
  onClose,
  orderId,
  phone,
  name,
  shipped,
  dueAmount = 0, // still to pay (COD / advance balance) = cancellation charge
  orderTotal = 0, // full order value
  paidOnline = false, // anything paid online → team refunds on cancel
}) {
  const [reason, setReason] = useState("");
  const [copied, setCopied] = useState(false);
  if (typeof document === "undefined") return null;

  const link =
    typeof window !== "undefined"
      ? `${window.location.origin}/profile/${phone}/orders/${encodeURIComponent(orderId)}`
      : "";
  const cancelText =
    `Hi TheBookX, please cancel my order ${orderId}.` +
    (reason ? ` Reason: ${reason}.` : "") +
    ` Name: ${name || "-"}, phone: ${phone}.` +
    (paidOnline ? " I paid online — please refund me." : "") +
    (link ? `\n${link}` : "");
  const requestWhatsApp = () => {
    window.open(
      `https://wa.me/${SUPPORT_WA}?text=${encodeURIComponent(cancelText)}`,
      "_blank",
      "noopener,noreferrer",
    );
    onClose?.();
  };
  const requestEmail = () => {
    window.location.href =
      `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`Cancel order ${orderId}`)}` +
      `&body=${encodeURIComponent(cancelText)}`;
    onClose?.();
  };
  const paidOnWhatsApp = () => {
    const msg =
      `Hi TheBookX, I've paid the ₹${dueAmount} cancellation charge by UPI for my shipped order ${orderId}` +
      ` (${name || "-"}, ${phone}). Please cancel it — sharing the payment screenshot.` +
      (link ? `\n${link}` : "");
    window.open(
      `https://wa.me/${SUPPORT_WA}?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };
  const copyUpi = async () => {
    try {
      await navigator.clipboard.writeText(UPI_ID);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard blocked — the ID is visible to copy by hand */
    }
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="cancel-order"
          className="cdp-back cdp-back-full"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="cdp psh psh-full cxl-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cxl-h"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="cdp-x" onClick={onClose} aria-label="Close">
              <X size={18} />
            </button>

            {!shipped ? (
              <>
                <div className="psh-head">
                  <PackageX size={22} aria-hidden="true" />
                  <h3 id="cxl-h">Cancel this order?</h3>
                </div>
                <p>
                  It hasn&apos;t shipped yet, so cancelling is <b>free</b> — no charges.
                  {paidOnline && " Anything you paid online is refunded once we confirm."}
                </p>
                <span className="cxl-lbl">Why are you cancelling? (optional)</span>
                <div className="cxl-reasons">
                  {REASONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      className={`cxl-reason${reason === r ? " on" : ""}`}
                      aria-pressed={reason === r}
                      onClick={() => setReason(reason === r ? "" : r)}
                    >
                      {reason === r && <Check size={12} strokeWidth={3} />}
                      {r}
                    </button>
                  ))}
                </div>
                <span className="cxl-lbl">Send your request on</span>
                <div className="cxl-ways">
                  <button type="button" className="cxl-way is-wa" onClick={requestWhatsApp}>
                    <FaWhatsapp size={18} /> WhatsApp
                  </button>
                  <button type="button" className="cxl-way" onClick={requestEmail}>
                    <Mail size={17} /> Email
                  </button>
                </div>
                <p className="cxl-fine">
                  Our team confirms the cancellation shortly — this page updates once it&apos;s done.
                </p>
                <button type="button" className="cdp-skip" onClick={onClose}>
                  Keep my order
                </button>
              </>
            ) : (
              <>
                <div className="psh-head">
                  <Truck size={22} aria-hidden="true" />
                  <h3 id="cxl-h">Your order has shipped</h3>
                </div>
                {dueAmount > 0 ? (
                  <>
                    <p>
                      Your parcel is on its way. A shipped order can be cancelled only after you
                      pay the cancellation charge — the full order value.
                    </p>
                    <div className="cxl-pay">
                      <div className="cxl-pay-top">
                        <span>Cancellation charge</span>
                        <b>₹{dueAmount}</b>
                      </div>
                      {orderTotal > dueAmount && (
                        <span className="cxl-pay-sub">
                          Order value ₹{orderTotal} · ₹{orderTotal - dueAmount} already paid
                        </span>
                      )}
                      <div className="cxl-qr">
                        <img src="/books/uskillbook.png" alt="TheBookX UPI QR code" width={300} height={360} />
                      </div>
                      <span className="cxl-qr-hint">
                        Scan with any UPI app and enter <b>₹{dueAmount}</b>
                      </span>
                      <button type="button" className="cxl-upi" onClick={copyUpi}>
                        {UPI_ID}
                        {copied ? <Check size={14} /> : <Copy size={14} />}
                        <span>{copied ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                    <div className="cxl-warn">
                      <AlertTriangle size={16} aria-hidden="true" />
                      <span>
                        Your order is cancelled <b>only after ₹{dueAmount} is paid</b>. Until then,
                        the delivery partner won&apos;t leave without collecting it.
                      </span>
                    </div>
                    <button type="button" className="cdp-save" data-no-busy onClick={paidOnWhatsApp}>
                      <FaWhatsapp size={17} /> I&apos;ve paid · cancel my order
                    </button>
                    <button type="button" className="cdp-skip" onClick={onClose}>
                      Keep my order
                    </button>
                  </>
                ) : (
                  <>
                    <p>
                      Shipped orders can&apos;t be cancelled — your parcel is already on its way.
                    </p>
                    <div className="cxl-ok">
                      <ShieldCheck size={16} aria-hidden="true" />
                      <span>
                        You&apos;ve paid in full, so there&apos;s nothing to pay at the door. Once it&apos;s
                        delivered you can return books for wallet money from this page.
                      </span>
                    </div>
                    <button type="button" className="cdp-save" data-no-busy onClick={onClose}>
                      Got it
                    </button>
                  </>
                )}
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
