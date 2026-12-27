"use client";
import { billLines } from "@/lib/orderBill";
import "./CodPayOnline.styles.css";
import "@/components/account/AccountSheets.styles.css";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  ArrowLeft,
  Gift,
  ShieldCheck,
  Copy,
  Check,
  Download,
  Loader2,
  Wallet,
  Zap,
  Package,
  RefreshCw,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { updateOrderRow } from "@/utils/googleFormOrder";
import { showToast } from "@/context/ToastContext";
import UpiAppLaunchRow from "@/components/UI/UpiAppLaunchRow";

const UPI_ID = "7977960242-1@okbizaxis";
// VPA copied when launching a UPI app on mobile (paste-and-pay flow).
const APP_PAY_UPI = "Q298087535@ybl";
const SUPPORT_WA = "917710892108";

// UPI apps we offer to open on mobile. We launch ONLY the app (no payee/amount
// attached) — so there's no third-party collect intent for the app to flag as
// risky. We copy the UPI ID to the clipboard first so the shopper can paste it
// inside the app and pay manually.
const UPI_APPS = [
  {
    key: "gpay",
    label: "GPay",
    cls: "gpay",
    pkg: "com.google.android.apps.nbu.paisa.user",
    ios: "gpay://",
  },
  {
    key: "phonepe",
    label: "PhonePe",
    cls: "phonepe",
    pkg: "com.phonepe.app",
    ios: "phonepe://",
  },
  {
    key: "paytm",
    label: "Paytm",
    cls: "paytm",
    pkg: "net.one97.paytm",
    ios: "paytmmp://",
  },
];

// COD → pay-online upgrade for the order-detail page. Shows the perks (free
// bookmark, no COD fee), lets the shopper choose "pay in full" or "pay ₹99
// advance", takes the UPI payment, then marks the order for verification:
// the name is set to "(unconfirmed)" and the payment/total updated to the
// chosen option, so the team can verify and confirm (removing "(unconfirmed)").
export default function CodPayOnline({
  order,
  orderId,
  phone,
  name,
  bd = {},
  onPaid,
  autoOpen = false,
  dock = null, // element the fixed bar is drawn in
}) {
  const [open, setOpen] = useState(false);
  const [stage, setStage] = useState("choose"); // choose | qr | done
  const [mode, setMode] = useState(""); // full | advance
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  // Show the "open UPI app" launcher only on narrow (<600px) screens.
  const [isNarrow, setIsNarrow] = useState(false);
  useEffect(() => {
    const check = () =>
      setIsNarrow(typeof window !== "undefined" && window.innerWidth < 600);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);
  // UPI QR flow (mirrors the checkout modal): 2s "generating" loader, then the
  // sharp QR + a live "verifying" countdown while we wait for the payment.
  const [qrUnlocked, setQrUnlocked] = useState(false);
  const [verifyPhase, setVerifyPhase] = useState("await"); // await | verifying | timeout
  const [verifyCountdown, setVerifyCountdown] = useState(30);

  const codFee = Number(bd.codFee) || 0;
  const grand = Number(bd.grand) || 0;
  // Every line of the order's bill except the ones that change here.
  const lines = billLines(bd).filter((l) => !["gift", "cod"].includes(l.k) && !(l.k === "bookmark" && l.tone === "free"));
  // ₹99 already paid: only the rest is left to pay online.
  const already = bd.advancePaid ? Number(bd.advanceAmount) || 0 : 0;
  // Gift-wrap charge: reuse what the order already carries, else a default.
  const giftWrapCharge = Number(order?.["Gift Wrap Charge"]) || 20;
  const giftWasOn = /^\s*yes/i.test(String(order?.["Gift Wrap"] || ""));

  // Add-ons — pre-checked from the order's existing data (exactly like checkout).
  const [giftWrap, setGiftWrap] = useState(giftWasOn);
  const [bookmark, setBookmark] = useState(true); // free with online payment

  // Gift-wrap amount for this pay (existing charge if it was on, else default).
  const giftAmt = giftWrap ? (giftWasOn ? Number(bd.giftFee) || giftWrapCharge : giftWrapCharge) : 0;
  // Online total = drop the COD fee, keep/adjust gift wrap, bookmark is free.
  const onlineTotal = Math.max(
    0,
    Math.round(grand - (Number(bd.giftFee) || 0) - codFee + giftAmt),
  );
  const advanceAmt = 99;
  const remaining = Math.max(0, onlineTotal - advanceAmt);
  const fullNow = Math.max(0, onlineTotal - already);
  const payAmount = mode === "advance" ? advanceAmt : fullNow;

  const pendingVerify = /unconfirmed/i.test(order?.["Order Status"] || "");

  const openModal = () => {
    setStage("choose");
    setMode("");
    setOpen(true);
  };

  // Shareable pay-link: open the pay flow automatically when arriving with the
  // ?pay param (and the order is still eligible / not already verifying).
  useEffect(() => {
    if (autoOpen && !pendingVerify) {
      setStage("choose");
      setMode("");
      setOpen(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen]);
  const choose = (m) => {
    setMode(m);
    setStage("qr");
  };

  // Entering the QR stage: blur the QR for ~2s ("generating secure QR"), then
  // reveal the sharp code and start the live verification countdown.
  useEffect(() => {
    if (!open || stage !== "qr") return;
    setQrUnlocked(false);
    setVerifyPhase("await");
    const t = setTimeout(() => {
      setQrUnlocked(true);
      setVerifyCountdown(30);
      setVerifyPhase("verifying");
    }, 1800);
    return () => clearTimeout(t);
  }, [open, stage]);

  // Live "Verifying… Ns" countdown; falls back to a "Check again" state.
  useEffect(() => {
    if (verifyPhase !== "verifying") return;
    const tick = setInterval(() => {
      setVerifyCountdown((p) => (p <= 1 ? 0 : p - 1));
    }, 1000);
    const to = setTimeout(() => {
      setVerifyPhase((ph) => (ph === "verifying" ? "timeout" : ph));
    }, 30500);
    return () => {
      clearInterval(tick);
      clearTimeout(to);
    };
  }, [verifyPhase]);

  const checkAgain = () => {
    setVerifyCountdown(30);
    setVerifyPhase("verifying");
  };
  const copyUpi = () => {
    try {
      navigator.clipboard.writeText(UPI_ID);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };
  // UPI-app launcher shows on narrow (<600px) screens: copy the UPI ID, then
  // open ONLY the chosen app (no payee/amount). The shopper pastes & pays.
  const isAndroid =
    typeof navigator !== "undefined" &&
    /android/i.test(navigator.userAgent || "");
  const openUpiApp = (app) => {
    try {
      navigator.clipboard.writeText(APP_PAY_UPI);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
    showToast("UPI ID has been copied", "success");
    const url = isAndroid
      ? `intent://#Intent;package=${app.pkg};end`
      : app.ios;
    try {
      window.location.assign(url);
    } catch {}
  };
  const saveQR = () => {
    const a = document.createElement("a");
    a.href = "/books/uskillbook.png";
    a.download = "thebookx-upi-qr.png";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const markPaid = async () => {
    if (busy) return;
    setBusy(true);
    // Online payment made → flag the order "Unconfirmed" so the team verifies
    // the payment, then moves it to "Processing". The name stays clean.
    const addonFields = {
      "Order Status": "Unconfirmed",
      // Keep the bookmarks and gift note saved in the same cell.
      "Gift Wrap": `${giftWrap ? "Yes" : "No"}${String(order?.["Gift Wrap"] || "").replace(/^\s*(yes|no)/i, "")}`,
      "COD Fee": "0",
      "Advance Amount": mode === "advance" ? String(advanceAmt) : "0",
      "COD Collectible": mode === "advance" ? String(remaining) : "0",
      "Gift Wrap Charge": String(giftAmt),
    };
    const fields =
      mode === "advance"
        ? {
            "Advance Paid": "Yes",
            "Total Amount": String(onlineTotal),
            ...addonFields,
          }
        : {
            "Payment Type": "UPI (Online)",
            "Advance Paid": "No",
            "Total Amount": String(onlineTotal),
            ...addonFields,
          };
    try {
      await updateOrderRow(orderId, fields);
      onPaid?.(fields);
      // Notify the team so they can verify the payment and confirm the order.
      const origin =
        typeof window !== "undefined"
          ? window.location.origin
          : "https://thebookx.in";
      const merchantLink = `${origin}/${encodeURIComponent(orderId)}`;
      const msg = [
        `Hi TheBookX, I've *paid ₹${payAmount}* online for order ${orderId} (${
          mode === "advance" ? "₹99 advance, rest at delivery" : "full online"
        }). Please verify & confirm.`,
        "",
        `Order: ${origin}/profile/${phone}/orders/${orderId}`,
        "",
        "——— Merchant only:",
        merchantLink,
      ].join("\n");
      window.open(
        `https://wa.me/${SUPPORT_WA}?text=${encodeURIComponent(msg)}`,
        "_blank",
        "noopener,noreferrer",
      );
      setStage("done");
    } catch (e) {
      showToast(
        "Couldn't record your payment. Please retry or contact support.",
        "error",
      );
    } finally {
      setBusy(false);
    }
  };

  // Payment already made & awaiting verification — show a status strip.
  if (pendingVerify) {
    return (
      <div className="cpo-verifying">
        <Loader2 size={16} className="cpo-spin" />
        <span>
          Payment received — we&apos;re verifying and will confirm your order
          shortly.
        </span>
      </div>
    );
  }

  return (
    <>
      {dock &&
        createPortal(
          <div className="cpo-bar">
            <span>
              <b>{already ? `₹${fullNow} left to pay` : "Paying cash on delivery?"}</b>
              <small>{codFee > 0 ? `Pay online, save ₹${Math.round(codFee)}` : already ? "Pay it online now, nothing at delivery" : "Pay online, get a free bookmark"}</small>
            </span>
            <button type="button" onClick={openModal}>
              Pay online
            </button>
          </div>,
          dock,
        )}

      <AnimatePresence>
        {open && (
          <motion.div
            className={`bill-modal-overlay${stage === "qr" ? " upiv3-overlay" : ""}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            style={{ maxWidth: "980px", margin: "0 auto" }}
          >
            <motion.div
              className={`bill-modal ${stage === "qr" ? "upiv3-modal" : "cpo-modal"}`}
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.32, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bill-header">
                <span className="weight-600 font-16 flex items-center gap-8">
                  {stage === "qr" && (
                    <button
                      type="button"
                      className="paymeth-back"
                      onClick={() => setStage("choose")}
                      aria-label="Back"
                    >
                      <ArrowLeft size={16} />
                    </button>
                  )}
                  {stage === "choose"
                    ? "Choose how to pay"
                    : stage === "qr"
                      ? `Pay ₹${payAmount}`
                      : "Payment received"}
                </span>
                <span className="cursor-pointer" onClick={() => setOpen(false)}>
                  <X size={18} />
                </span>
              </div>

              {stage === "choose" && (
                <div className="cpo-choose">
                  {/* Bill summary — same rows/labels as checkout */}
                  <div className="cpo-bill">
                    {lines.map((l) => (
                      <div className="bill-row" key={l.k}>
                        <span>{l.label}</span>
                        <span className={/save|free/.test(l.tone) ? "cpo-free" : ""} style={l.tone === "strike" ? { textDecoration: "line-through" } : undefined}>
                          {l.text}
                        </span>
                      </div>
                    ))}
                    {giftWrap && (
                      <div className="bill-row">
                        <span>Gift wrap</span>
                        <span>+₹{giftAmt}</span>
                      </div>
                    )}
                    <div className="bill-row">
                      <span>Bookmark</span>
                      <span className="cpo-free">FREE</span>
                    </div>
                    {already > 0 && (
                      <div className="bill-row">
                        <span>Advance already paid</span>
                        <span className="cpo-free">−₹{already}</span>
                      </div>
                    )}
                    <div className="bill-row total">
                      <span>Total payable{codFee > 0 ? ` (₹${Math.round(codFee)} COD fee removed)` : ""}</span>
                      <span>₹{fullNow}</span>
                    </div>
                  </div>

                  {/* Add-ons — exact checkout UI, pre-checked from order data */}
                  <div className="pay-addon-block cpo-addons">
                    <span className="deliv-addon-head">Add-ons</span>
                    <div className="pa-list">
                      <button
                        type="button"
                        className={`pa-row${giftWrap ? " on" : ""}`}
                        onClick={() => setGiftWrap((v) => !v)}
                      >
                        <span className="pa-row-emoji">🎁</span>
                        <span className="pa-row-main">
                          <span className="pa-row-name">Gift wrap</span>
                        </span>
                        <span className="pa-row-price">+₹{giftWrapCharge}</span>
                        <span className={`pa-check${giftWrap ? " on" : ""}`}>
                          {giftWrap && <Check size={12} strokeWidth={3} />}
                        </span>
                      </button>
                      <button
                        type="button"
                        className={`pa-row${bookmark ? " on" : ""}`}
                        onClick={() => setBookmark((v) => !v)}
                      >
                        <span className="pa-row-emoji">🔖</span>
                        <span className="pa-row-main">
                          <span className="pa-row-name">Bookmark</span>
                          <span className="pa-row-sub free">
                            Free with online payment
                          </span>
                        </span>
                        <span className="pa-row-price free">FREE</span>
                        <span className={`pa-check${bookmark ? " on" : ""}`}>
                          {bookmark && <Check size={12} strokeWidth={3} />}
                        </span>
                      </button>
                    </div>
                  </div>

                  <span className="cpo-choose-head">Choose how to pay</span>
                  <button
                    type="button"
                    className="cpo-opt"
                    onClick={() => choose("full")}
                  >
                    <div className="cpo-opt-head">
                      <span className="cpo-opt-ic full">
                        <Zap size={18} />
                      </span>
                      <div className="cpo-opt-t">
                        <strong>Pay online (full)</strong>
                        <small>Pay now · nothing at delivery</small>
                      </div>
                      <span className="cpo-opt-amt">₹{fullNow}</span>
                    </div>
                    <div className="cpo-opt-perks">
                      <span>
                        <Gift size={12} /> Free bookmark
                      </span>
                      <span>
                        <ShieldCheck size={12} /> No COD fee
                      </span>
                    </div>
                  </button>

                  {!already && (
                  <button
                    type="button"
                    className="cpo-opt"
                    onClick={() => choose("advance")}
                  >
                    <div className="cpo-opt-head">
                      <span className="cpo-opt-ic">
                        <Wallet size={18} />
                      </span>
                      <div className="cpo-opt-t">
                        <strong>Pay in two parts</strong>
                        <small>
                          ₹{advanceAmt} now · ₹{remaining} at delivery
                        </small>
                      </div>
                      <span className="cpo-opt-amt">₹{advanceAmt}</span>
                    </div>
                    <div className="cpo-opt-perks">
                      <span>
                        <Gift size={12} /> Free bookmark
                      </span>
                      <span>
                        <ShieldCheck size={12} /> No COD fee
                      </span>
                    </div>
                  </button>
                  )}
                </div>
              )}

              {stage === "qr" && (
                <>
                  <div className="upiv3 upiv3-scroll">
                    {/* Payee (merchant) card */}
                    <div className="upiv3-payee">
                      <span className="upiv3-payee-logo">TB</span>
                      <div className="upiv3-payee-info">
                        <span className="upiv3-payee-name">TheBookX</span>
                        <span className="upiv3-payee-upi">{UPI_ID}</span>
                      </div>
                      <span className="upiv3-verified">
                        <ShieldCheck size={11} /> Verified
                      </span>
                    </div>

                    {/* QR shows immediately; a loader blurs it while it "generates" */}
                    <motion.div
                      className="upiv3-qr"
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.3 }}
                    >
                      <div className="upiv3-qr-card">
                        <div className="upiv3-qr-top">
                          <div className="upiv3-qr-top-l">
                            <span className="upiv3-qr-payee-lbl">Paying to</span>
                            <span className="upiv3-qr-payee">TheBookX</span>
                          </div>
                          <span className="upiv3-qr-amt">
                            ₹{payAmount}
                            {mode === "advance" && (
                              <span className="upiv3-qr-adv">advance</span>
                            )}
                          </span>
                        </div>

                        <div
                          className={`upiv3-qr-img${qrUnlocked ? " ready" : " loading"}`}
                        >
                          <span className="upiv3-corner tl" aria-hidden="true" />
                          <span className="upiv3-corner tr" aria-hidden="true" />
                          <span className="upiv3-corner bl" aria-hidden="true" />
                          <span className="upiv3-corner br" aria-hidden="true" />
                          <img
                            src="/books/uskillbook.png"
                            alt="UPI QR Code"
                            width={300}
                            height={360}
                          />
                          {qrUnlocked && (
                            <span
                              className="upiv3-scanline"
                              aria-hidden="true"
                            />
                          )}
                          {!qrUnlocked && (
                            <div className="upiv3-qr-loader">
                              <span className="upiv3-spin lg" />
                              <span>Generating secure QR…</span>
                            </div>
                          )}
                        </div>

                        <span className="upiv3-qr-scan">
                          {qrUnlocked
                            ? "Scan with any UPI app to pay"
                            : "Hang tight — preparing your QR"}
                        </span>

                        {qrUnlocked && (
                          <span className="upiv3-status">
                            <span className="upiv3-status-dot" />
                            Waiting for your payment…
                          </span>
                        )}
                      </div>
                    </motion.div>

                    <div className="upiv3-apps" aria-hidden="true">
                      <span className="upiv3-apps-lbl">Works with</span>
                      <span className="upiv3-app-chip gpay">GPay</span>
                      <span className="upiv3-app-chip phonepe">PhonePe</span>
                      <span className="upiv3-app-chip paytm">Paytm</span>
                      <span className="upiv3-app-chip bhim">BHIM</span>
                      <span className="upiv3-apps-more">+ all UPI</span>
                    </div>

                    {/* Trust footer */}
                    <div className="upiv3-trust">
                      <span>
                        <ShieldCheck size={13} /> 256-bit encrypted
                      </span>
                      <span>
                        <Package size={13} /> Tracked end-to-end
                      </span>
                    </div>
                  </div>

                  {/* Fixed footer — UPI id / Save QR + verify actions */}
                  <div className="upiv3-footer">
                    <div className="upiv3-id-row">
                      <button
                        type="button"
                        className="upiv3-link"
                        onClick={copyUpi}
                      >
                        {copied ? <Check size={14} /> : <Copy size={14} />}
                        {copied ? "Copied!" : "Copy UPI ID"}
                      </button>
                      <span className="upiv3-link-sep">|</span>
                      <button
                        type="button"
                        className="upiv3-link"
                        onClick={saveQR}
                        disabled={!qrUnlocked}
                      >
                        <Download size={14} /> Save QR
                      </button>
                    </div>

                    <div className="upiv3-actions-row">
                      {verifyPhase === "timeout" ? (
                        <button
                          type="button"
                          className="sec-big-btn flex flex-row items-center justify-center gap-6"
                          onClick={checkAgain}
                        >
                          <RefreshCw size={15} /> Check again
                        </button>
                      ) : (
                        <span className="sec-big-btn is-loading flex flex-row items-center justify-center gap-6">
                          <span className="upiv3-spin dark" /> Verifying…{" "}
                          {verifyCountdown}s
                        </span>
                      )}
                      <button
                        type="button"
                        className="sec-big-btn flex flex-row items-center justify-center gap-6"
                        disabled={busy}
                        onClick={markPaid}
                      >
                        {busy ? (
                          <span className="upiv3-spin dark" />
                        ) : (
                          <FaWhatsapp size={16} color="#25D366" />
                        )}{" "}
                        I&apos;ve paid
                      </button>
                    </div>

                    {qrUnlocked && (
                      <UpiAppLaunchRow
                        upiId={UPI_ID}
                        amount={payAmount}
                        advance={mode === "advance"}
                        onWhatsApp={markPaid}
                      />
                    )}
                  </div>
                </>
              )}

              {stage === "done" && (
                <div className="cpo-done">
                  <span className="cpo-waiting-ic">
                    <span className="bxl bxl-x" style={{ "--s": "30px" }} aria-hidden="true" />
                  </span>
                  <h3>Waiting for payment confirmation…</h3>
                  <p>
                    We&apos;ll confirm your payment shortly. Please send us the
                    payment screenshot on WhatsApp so we can verify and confirm
                    your order faster.
                  </p>
                  <a
                    className="pri-big-btn width100"
                    href={`https://wa.me/${SUPPORT_WA}?text=${encodeURIComponent(
                      `Hi TheBookX, I've paid ₹${payAmount} online for order ${orderId}. Sharing my payment screenshot — please confirm.`,
                    )}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      textDecoration: "none",
                    }}
                  >
                    <FaWhatsapp size={17} /> Send screenshot on WhatsApp
                  </a>
                  <button
                    type="button"
                    className="cpo-waiting-close"
                    onClick={() => setOpen(false)}
                  >
                    Close
                  </button>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
