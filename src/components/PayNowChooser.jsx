"use client";
import "./PayNowChooser.styles.css";

import { useState, useEffect } from "react";
import { ArrowRight, Check, ChevronRight, Copy, CreditCard, Download, Gift, Smartphone } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import Sheet from "@/components/UI/Sheet";

const UPI_ID = "7977960242-1@okbizaxis";
// VPA copied when launching a UPI app on mobile (paste-and-pay flow).
const APP_PAY_UPI = "Q298087535@ybl";
const SUPPORT_WA = "917710892108";

// Mobile UPI-app launchers — open ONLY the app (no payee/amount attached, so no
// risky collect intent); the UPI ID is copied for the shopper to paste & pay.
const UPI_APPS = [
  { key: "gpay", label: "GPay", pkg: "com.google.android.apps.nbu.paisa.user", ios: "gpay://" },
  { key: "phonepe", label: "PhonePe", pkg: "com.phonepe.app", ios: "phonepe://" },
  { key: "paytm", label: "Paytm", pkg: "net.one97.paytm", ios: "paytmmp://" },
];

// Inline UPI-app brand marks (no PNG assets to host). Rendered inside the
// 40×40 tile — recognisable logos so shoppers pick the right app at a glance.
function UpiLogo({ app }) {
  if (app === "Google Pay") {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
        <path
          fill="#4285F4"
          d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
        />
        <path
          fill="#34A853"
          d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
        />
        <path
          fill="#FBBC05"
          d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
        />
        <path
          fill="#EA4335"
          d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09C6.22 6.86 8.87 4.75 12 4.75z"
        />
      </svg>
    );
  }
  if (app === "PhonePe") {
    return <span className="upi-word upi-phonepe">Pe</span>;
  }
  if (app === "Paytm") {
    return (
      <span className="upi-word upi-paytm">
        <span style={{ color: "#00baf2" }}>pay</span>
        <span style={{ color: "#002970" }}>tm</span>
      </span>
    );
  }
  return <Smartphone size={18} />;
}

// Standalone "Pay here" flow used from the shared invoice (thebookx.in?orderID=).
// Mirrors the checkout chooser: UPI apps → QR/deep-link; Cards/net-banking &
// Amazon voucher → gift-card code. Completion is confirmed over WhatsApp since
// this runs post-order outside the checkout.
export default function PayNowChooser({
  amount = 0,
  orderId = "",
  name = "",
  phone = "",
  onClose,
}) {
  const [stage, setStage] = useState("choose"); // choose | upi | gift
  const [method, setMethod] = useState("");
  const [giftMethod, setGiftMethod] = useState("");
  const [giftCode, setGiftCode] = useState("");

  const orderLink = orderId
    ? `https://thebookx.in?orderID=${encodeURIComponent(orderId)}`
    : "";

  // Merchant-only confirmation link: opens /{orderId}, where the merchant
  // enters the password and marks the order confirmed (+ debits wallet). Same
  // flow as the checkout UPI "Verify on WhatsApp" step.
  const buildMerchantLink = async () => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://thebookx.in";
    let link = `${origin}/${encodeURIComponent(orderId)}`;
    try {
      const res = await fetch(
        `https://tinyurl.com/api-create.php?url=${encodeURIComponent(link)}`,
      );
      const short = await res.text();
      if (short && short.startsWith("http")) link = short;
    } catch (_) {}
    return link;
  };

  const [upiCopied, setUpiCopied] = useState(false);
  const copyUpi = () => {
    try {
      navigator.clipboard.writeText(UPI_ID);
      setUpiCopied(true);
      setTimeout(() => setUpiCopied(false), 1500);
    } catch {}
  };
  // Show the "open UPI app" launcher only on narrow (<600px) screens.
  const [isNarrow, setIsNarrow] = useState(false);
  useEffect(() => {
    const check = () =>
      setIsNarrow(typeof window !== "undefined" && window.innerWidth < 600);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);
  const isAndroid =
    typeof navigator !== "undefined" &&
    /android/i.test(navigator.userAgent || "");
  const openUpiApp = (app) => {
    try {
      navigator.clipboard.writeText(APP_PAY_UPI);
      setUpiCopied(true);
      setTimeout(() => setUpiCopied(false), 2000);
    } catch {}
    try {
      window.location.assign(
        isAndroid ? `intent://#Intent;package=${app.pkg};end` : app.ios,
      );
    } catch {}
  };
  const saveQR = () => {
    const a = document.createElement("a");
    a.href = "/books/uskillbook.png";
    a.download = "thebookx-upi-qr.png";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const waConfirm = (msg) => {
    window.open(
      `https://wa.me/${SUPPORT_WA}?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer",
    );
    onClose?.();
  };

  const chooseUpi = (app) => {
    setMethod(app);
    setStage("upi");
  };
  const chooseGift = (label) => {
    setGiftMethod(label);
    setGiftCode("");
    setStage("gift");
  };

  const confirmUpi = async () => {
    const merchantLink = await buildMerchantLink();
    waConfirm(
      [
        `Hi TheBookX, I've *paid ₹${amount}* for my order ${orderId} via ${method}. Please confirm my payment.`,
        "",
        `Order details: ${orderLink}`,
        "",
        "———",
        "*Merchant only* — confirm this order:",
        merchantLink,
      ].join("\n"),
    );
  };

  const submitGift = async () => {
    const code = giftCode.trim();
    if (code.length < 4) return;
    const merchantLink = await buildMerchantLink();
    waConfirm(
      [
        `Hi TheBookX, paying for order ${orderId} with ${giftMethod}.`,
        "",
        `Amazon gift card code: ${code}`,
        `Amount: ₹${amount}`,
        "",
        `Order details: ${orderLink}`,
        "",
        "———",
        "*Merchant only* — confirm this order:",
        merchantLink,
      ].join("\n"),
    );
  };

  const upiApp = method === "Other UPI apps" ? "any UPI app" : method;
  return (
    <Sheet
      onClose={onClose}
      z={10020}
      title={stage === "gift" ? giftMethod : `Pay ₹${amount}`}
      sub={
        stage === "choose"
          ? "Choose how you want to pay for this order."
          : stage === "upi"
            ? `Scan with ${upiApp}, then tap “I've paid”.`
            : null
      }
      action={
        stage !== "choose" && (
          <button type="button" className="sheet-link" onClick={() => setStage("choose")}>
            Back
          </button>
        )
      }
    >
      {stage === "choose" && (
        <>
          <h3 className="pn-h">UPI</h3>
          <div className="pn-list">
            {[
              { k: "Paytm" },
              { k: "PhonePe", c: "#5f259f" },
              { k: "Google Pay" },
              { k: "Other UPI apps", c: "var(--brand-900)" },
            ].map((app) => (
              <button key={app.k} type="button" className="pn-row" onClick={() => chooseUpi(app.k)}>
                <span className="pn-logo" style={app.c ? { background: app.c } : undefined}>
                  <UpiLogo app={app.k} />
                </span>
                <b>{app.k}</b>
                <ChevronRight size={19} aria-hidden="true" />
              </button>
            ))}
          </div>
          <h3 className="pn-h">Cards, net banking and vouchers</h3>
          <div className="pn-list">
            {["Credit card", "Debit card", "Net banking", "Amazon Gift Voucher"].map((m) => (
              <button key={m} type="button" className="pn-row" onClick={() => chooseGift(m)}>
                <span className="pn-ic">{/Gift/.test(m) ? <Gift size={20} /> : <CreditCard size={20} />}</span>
                <b>
                  {m}
                  {/Gift/.test(m) && <small>Already have an Amazon gift card? Redeem it.</small>}
                </b>
                <ChevronRight size={19} aria-hidden="true" />
              </button>
            ))}
          </div>
        </>
      )}

      {stage === "upi" && (
        <>
          <div className="pn-qr">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/books/uskillbook.png" alt="UPI QR code" />
          </div>
          <div className="pn-id">
            <span>{UPI_ID}</span>
            <button type="button" onClick={copyUpi}>
              {upiCopied ? <Check size={17} /> : <Copy size={17} />}
              {upiCopied ? "Copied" : "Copy"}
            </button>
          </div>
          {isNarrow && (
            <div className="pn-open">
              <h3 className="pn-h">Or open your UPI app</h3>
              <div>
                {UPI_APPS.map((a) => (
                  <button key={a.key} type="button" onClick={() => openUpiApp(a)}>
                    {a.label}
                  </button>
                ))}
              </div>
              <p>
                {upiCopied ? "Copied UPI ID " : "We'll copy UPI ID "}
                <b>{APP_PAY_UPI}</b>. Paste it in the app, enter ₹{amount} and pay.
              </p>
            </div>
          )}
          <div className="pn-btns">
            <button type="button" className="sec-big-btn" onClick={saveQR}>
              <Download size={18} /> Save QR
            </button>
            <button type="button" className="pri-big-btn" onClick={confirmUpi}>
              <FaWhatsapp size={18} /> I&apos;ve paid
            </button>
          </div>
        </>
      )}

      {stage === "gift" && (
        <>
          <p className="pn-note">
            To pay with {giftMethod}, buy an <b>Amazon gift card worth ₹{amount}</b> and paste its code below. We&apos;ll
            check it and confirm your order on WhatsApp.
          </p>
          <a href="https://www.amazon.in/gift-cards" target="_blank" rel="noopener noreferrer" className="pn-buy">
            Buy an Amazon gift card <ArrowRight size={18} />
          </a>
          <label className="pn-h" htmlFor="pn-code">
            Gift card code
          </label>
          <input
            id="pn-code"
            className="pn-input"
            value={giftCode}
            onChange={(e) => setGiftCode(e.target.value)}
            placeholder="Paste the code here"
            autoComplete="off"
          />
          <button
            type="button"
            className="pri-big-btn width100"
            disabled={giftCode.trim().length < 4}
            onClick={submitGift}
          >
            Submit and confirm ₹{amount}
          </button>
        </>
      )}
    </Sheet>
  );
}
