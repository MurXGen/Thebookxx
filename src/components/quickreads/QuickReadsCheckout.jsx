"use client";
import "./QuickReadsCheckout.styles.css";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence } from "framer-motion";
import { FaWhatsapp } from "react-icons/fa";
import { ArrowRight, Info, Smartphone, User } from "lucide-react";
import Sheet from "@/components/UI/Sheet";
import {
  QUICKREAD_PRICE,
  QUICKREAD_MRP,
  SUB_MONTHLY_PRICE,
  SUB_YEARLY_PRICE,
} from "@/data/quickreadsMeta";
import {
  submitQuickReadOrder,
  notifyQuickReadCheckoutTelegram,
  setSavedPhone,
  checkApproval,
  grantBookAccess,
  submitSubscriptionOrder,
  checkSubscription,
  getSavedPhone,
} from "@/lib/quickreads";
import { showToast } from "@/context/ToastContext";
import OrderPlacedSuccess from "@/components/UI/OrderPlacedSuccess";
import dynamic from "next/dynamic";

const QR_LAYER = 2147483000; // above the full-screen reader

// The UPI screen is shared with the book checkout; load it only when needed.
const UPIPaymentModal = dynamic(
  () => import("@/components/UI/AddressModal").then((m) => m.UPIPaymentModal),
  { ssr: false },
);

const UPI_ID = "7977960242-1@okbizaxis";
const QR_IMAGE = "/books/uskillbook.png";
const WA_NUMBER = "917710892108";

// QuickReads checkout — same steps as the book checkout (details → payment
// method → UPI), minus delivery and Cash on Delivery since QuickReads are
// digital.
export default function QuickReadsCheckout({
  items = [],
  onClose,
  onPaid,
  plan = "single", // "single" (per-book) · "monthly" · "yearly"
}) {
  const isSub = plan === "monthly" || plan === "yearly";
  const planLabel = plan === "yearly" ? "Unlimited · Yearly" : "Unlimited · Monthly";
  const [step, setStep] = useState("details"); // details | paysel | upi | success
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [confirmed, setConfirmed] = useState(false); // order written to sheet
  const [prefilled, setPrefilled] = useState(false); // logged-in details found
  // UPI screen state (mirrors the book checkout's UPI modal).
  const [qrUnlocked, setQrUnlocked] = useState(false);
  const [upiPhase, setUpiPhase] = useState("await"); // await | counting | ready | rechecking | success | failed
  const [countdown, setCountdown] = useState(30);
  const [upiCopied, setUpiCopied] = useState(false);
  const checkingRef = useRef(false);
  const orderedAt = useRef(0); // when this attempt's order was written
  const timers = useRef([]);
  useEffect(() => setMounted(true), []);

  // Prefill from the logged-in profile so returning readers skip the form.
  useEffect(() => {
    try {
      const p = (
        localStorage.getItem("track_orders_phone") ||
        getSavedPhone() ||
        ""
      )
        .replace(/\D/g, "")
        .slice(-10);
      const n = (localStorage.getItem("track_orders_name") || "").trim();
      if (p) setMobile(p);
      if (n) setName(n);
      if (p.length === 10 && n) setPrefilled(true);
    } catch {}
  }, []);

  const clearTimers = () => {
    timers.current.forEach((t) => clearInterval(t));
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const amount = isSub
    ? plan === "yearly"
      ? SUB_YEARLY_PRICE
      : SUB_MONTHLY_PRICE
    : items.length * QUICKREAD_PRICE;
  const mrpTotal = isSub ? 0 : items.length * QUICKREAD_MRP;
  const mrpSaving = Math.max(0, mrpTotal - amount);
  const phoneDigits = mobile.replace(/\D/g, "");
  const nameOk = name.trim().length >= 2;
  const phoneOk = /^[6-9]\d{9}$/.test(phoneDigits);
  const canContinue = nameOk && phoneOk;

  // Write the order to the sheet as "Paid (unverified)".
  const writeOrder = async () => {
    setSavedPhone(phoneDigits);
    orderedAt.current = Date.now();
    // One Telegram message for the whole order, with Passed / Failed buttons.
    notifyQuickReadCheckoutTelegram({
      name: name.trim(),
      mobile: phoneDigits,
      items,
      plan,
      amount,
    });
    if (isSub) {
      await submitSubscriptionOrder({ name: name.trim(), mobile: phoneDigits, plan });
      return;
    }
    for (const book of items) {
      const order = {
        name: name.trim(),
        mobile: phoneDigits,
        bookId: book.id,
        bookName: book.name,
        amount: QUICKREAD_PRICE,
        paymentMethod: "UPI Payment",
        paymentStatus: "Paid (unverified)",
        approvalStatus: "Pending",
      };
      // eslint-disable-next-line no-await-in-loop
      await submitQuickReadOrder(order);
    }
  };

  // Read the sheet: once every item is verified → success + unlock.
  const runCheck = async () => {
    if (checkingRef.current || phoneDigits.length !== 10) return false;
    checkingRef.current = true;
    try {
      if (isSub) {
        const sub = await checkSubscription(phoneDigits);
        if (sub.active) {
          finishPaid({ subscription: sub });
          return true;
        }
        const subId = plan === "yearly" ? "SUB-YEARLY" : "SUB-MONTHLY";
        if ((await checkApproval(phoneDigits, subId, orderedAt.current)) === "failed")
          markFailed();
        return false;
      }
      const results = await Promise.all(
        items.map((b) => checkApproval(phoneDigits, b.id, orderedAt.current)),
      );
      if (results.some((r) => r === "failed")) {
        markFailed();
        return false;
      }
      if (results.length > 0 && results.every((r) => r === "approved")) {
        items.forEach((b) => grantBookAccess(b.id, phoneDigits));
        finishPaid({});
        return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      checkingRef.current = false;
    }
  };

  // Telegram ❌ Failed → the same "Payment failed" screen as the book checkout.
  const markFailed = () => {
    clearTimers();
    setUpiPhase("failed");
  };

  const finishPaid = (extra) => {
    clearTimers();
    setUpiPhase("success");
    onPaid?.({ name: name.trim(), mobile: phoneDigits, plan, ...extra });
    setTimeout(() => setStep("success"), 1400);
  };

  // While the UPI screen is open and the order is written, poll every 3s.
  useEffect(() => {
    if (step !== "upi" || !confirmed || upiPhase === "success" || upiPhase === "failed")
      return;
    const iv = setInterval(runCheck, 3000);
    return () => clearInterval(iv);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, confirmed, upiPhase]);

  // A 30s countdown, then `after` runs (used by the first wait and re-checks).
  const startCountdown = (phase, after) => {
    clearTimers();
    setUpiPhase(phase);
    setCountdown(30);
    const iv = setInterval(() => {
      setCountdown((n) => {
        if (n <= 1) {
          clearInterval(iv);
          after();
          return 0;
        }
        return n - 1;
      });
    }, 1000);
    timers.current.push(iv);
  };

  // Pay → write the order, open the UPI screen (QR "generates" for 2s, then a
  // 30s wait before Verify / WhatsApp appear — same as the book checkout).
  const beginPayment = async (retry = false) => {
    if (busy) return;
    setBusy(true);
    setQrUnlocked(false);
    setStep("upi");
    setUpiPhase("await");
    try {
      if (!confirmed || retry) {
        await writeOrder();
        setConfirmed(true);
      }
    } catch (e) {
      console.error("QuickReads order failed", e);
      showToast("Something went wrong. Please try again.", "error");
      setStep("paysel");
      setBusy(false);
      return;
    }
    setBusy(false);
    const t = setTimeout(() => {
      setQrUnlocked(true);
      startCountdown("counting", () => setUpiPhase("ready"));
    }, 2000);
    timers.current.push(t);
  };

  const onVerifyStatus = async () => {
    const ok = await runCheck();
    if (!ok) startCountdown("rechecking", () => setUpiPhase("ready"));
  };

  const onWhatsApp = () => {
    const what = isSub
      ? planLabel
      : items.map((b) => b.name).join(", ");
    const msg = `Hi, I just paid ₹${amount} for QuickReads (${what}). My number: ${phoneDigits}. Please verify my payment.`;
    window.open(
      `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const copyUpi = async () => {
    try {
      await navigator.clipboard.writeText(UPI_ID);
      setUpiCopied(true);
      setTimeout(() => setUpiCopied(false), 2500);
    } catch {
      showToast("Couldn't copy — long-press the UPI ID.", "info");
    }
  };

  const downloadQr = () => {
    const a = document.createElement("a");
    a.href = QR_IMAGE;
    a.download = "thebookx-quickreads-upi-qr.png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  if (!mounted) return null;

  const total = (
    <div className="qck-total">
      <span>
        Total payable
        {mrpSaving > 0 && <em>₹{mrpSaving} saved on MRP</em>}
      </span>
      <b>₹{amount}</b>
    </div>
  );

  const summary = (
    <ul className="qck-items">
      {isSub ? (
        <li>
          <span>{planLabel}, every QuickRead unlocked</span>
          <b>₹{amount}</b>
        </li>
      ) : (
        items.map((b) => (
          <li key={b.id}>
            <span>{b.name}</span>
            <b>
              <s>₹{QUICKREAD_MRP}</s> ₹{QUICKREAD_PRICE}
            </b>
          </li>
        ))
      )}
    </ul>
  );

  const sheet = step === "success" ? (
    <div className="qck-done">
      <OrderPlacedSuccess
        title="Payment successful"
        subtitle="Unlocking your QuickReads…"
        onDone={() => {
          if (typeof window !== "undefined")
            window.location.assign("/my-quickreads");
        }}
      />
    </div>
  ) : (
    <Sheet
      key="qck"
      onClose={onClose}
      z={QR_LAYER}
      className="qck"
      title={step === "details" ? "Your details" : "How to pay"}
      sub={step === "details" ? "Step 1 of 2" : "Step 2 of 2"}
      action={
        step === "paysel" ? (
          <button type="button" className="sheet-link" onClick={() => setStep("details")}>
            Back
          </button>
        ) : null
      }
    >
      {step === "details" && (
        <>
          {summary}
          <p className="qck-note">
            <Smartphone size={19} aria-hidden="true" />
            Opens on your mobile number. Nothing is shipped.
          </p>
          {prefilled ? (
            <div className="qck-who">
              <User size={21} aria-hidden="true" />
              <span>
                <strong>{name}</strong>
                +91 {mobile}
              </span>
              <button type="button" onClick={() => setPrefilled(false)}>
                Change
              </button>
            </div>
          ) : (
            <div className="qck-fields">
              <label className={touched && !nameOk ? "bad" : ""}>
                Name
                <input
                  placeholder="Your name"
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </label>
              <label className={touched && !phoneOk ? "bad" : ""}>
                Mobile number
                <input
                  placeholder="10-digit mobile"
                  inputMode="tel"
                  autoComplete="tel-national"
                  maxLength={10}
                  value={mobile}
                  onChange={(e) =>
                    setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                />
              </label>
              <p>Use this number to open your QuickReads on any device.</p>
            </div>
          )}
          <div className="qck-foot">
            {total}
            <button
              type="button"
              className="pri-big-btn width100"
              onClick={() => {
                if (!canContinue) {
                  setTouched(true);
                  showToast(
                    !nameOk
                      ? "Please enter your name"
                      : "Please enter a valid 10-digit mobile number",
                    "error",
                  );
                  return;
                }
                setStep("paysel");
              }}
            >
              Continue to payment <ArrowRight size={19} />
            </button>
          </div>
        </>
      )}

      {step === "paysel" && (
        <>
          <div className="qck-pay">
            <span className="qck-dot" aria-hidden="true" />
            <span>
              <strong>Pay online with UPI</strong>
              GPay, PhonePe, Paytm and others. Opens as soon as we get your payment.
            </span>
          </div>
          <p className="qck-note">
            <Info size={19} aria-hidden="true" />
            QuickReads are digital, so Cash on Delivery isn&apos;t available.
          </p>
          <h3 className="qck-h">Order summary</h3>
          {summary}
          <div className="qck-foot">
            {total}
            <div className="qck-row">
              <a
                className="qck-wa"
                href={`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent("Hi, I need help with my QuickReads order")}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Need support?"
                title="Need support?"
              >
                <FaWhatsapp size={25} />
              </a>
              <button
                type="button"
                className="pri-big-btn"
                disabled={busy}
                onClick={() => beginPayment()}
              >
                {busy ? "Please wait…" : `Pay ₹${amount}`}
                {!busy && <ArrowRight size={19} />}
              </button>
            </div>
          </div>
        </>
      )}
    </Sheet>
  );

  return createPortal(
    <>
      {step !== "upi" && sheet}
      <AnimatePresence>
        {step === "upi" && (
          <div className="qck-upi">
            <UPIPaymentModal
              totalToPay={amount}
              qrUnlocked={qrUnlocked}
              upiCopied={upiCopied}
              upiPhase={upiPhase}
              verifyCountdown={countdown}
              upiId={UPI_ID}
              onVerifyStatus={onVerifyStatus}
              onCopyUpi={copyUpi}
              onDownloadQR={downloadQr}
              onCheckStatus={runCheck}
              onTryAgain={() => beginPayment(true)} // fresh order + message
              onWhatsAppFallback={onWhatsApp}
              onClose={() => {
                clearTimers();
                setStep("paysel");
              }}
              summaryName={name}
              summaryItems={
                isSub
                  ? [{ name: planLabel, qty: 1, price: amount }]
                  : items.map((b) => ({ name: b.name, qty: 1, price: QUICKREAD_PRICE }))
              }
            />
          </div>
        )}
      </AnimatePresence>
    </>,
    document.body,
  );
}
