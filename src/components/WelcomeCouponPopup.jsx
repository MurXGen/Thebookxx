"use client";
import "./WelcomeCouponPopup.styles.css";

// Free gifts: see GiftShow. The coupon is a sheet: one saving, one button, and a
// line that runs out underneath. When it does, the sheet closes without applying
// anything (the offer stays on top of the bag).
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence } from "framer-motion";
import { Tag } from "lucide-react";
import GiftShow, { loadGiftSheets } from "@/components/GiftShow";
import Sheet from "@/components/UI/Sheet";
import useInBrowser from "@/lib/useInBrowser";

const SECONDS = 10;

// The gift pictures, fetched a moment before the popup shows
export const warmGifts = loadGiftSheets;

// variant "coupon" (WELCOME10) or "bookmark" (free delivery and a free bookmark
// the shopper can claim in one tap).
export default function WelcomeCouponPopup({ open, code, save, short = 0, onApply, onClose, variant = "coupon" }) {
  const gifts = variant === "bookmark";
  const inBrowser = useInBrowser();
  // Keep the latest onClose without restarting the timer on re-renders.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (!open || gifts) return; // the gifts stay until claimed or skipped
    const t = setTimeout(() => close.current?.(), SECONDS * 1000);
    return () => clearTimeout(t);
  }, [open, gifts]);

  if (!inBrowser) return null;
  return createPortal(
    <AnimatePresence>
      {open && gifts && <GiftShow onApply={onApply} onClose={onClose} />}
      {open && !gifts && (
        <Sheet
          onClose={onClose}
          z={10050}
          icon={<Tag aria-hidden="true" />}
          title="Congratulations!"
          sub={
            <>
              Code <b>{code}</b> takes 10% off{short > 0 ? `. Add ₹${short} more to unlock it.` : ", right away."}
            </>
          }
        >
          <p className="wcp-save">{save > 0 ? `₹${save} off` : "10% off"}</p>
          <button type="button" className="pri-big-btn width100" onClick={onApply}>
            Apply {code}
          </button>
          <button type="button" className="wcp-skip" onClick={onClose}>
            Maybe later
          </button>
          <Countdown seconds={SECONDS} />
        </Sheet>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function Countdown({ seconds }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    const t = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="wcp-time" aria-hidden="true">
      <span className="wcp-bar" style={{ "--d": `${seconds}s` }} />
      <b>{left}s</b>
    </div>
  );
}
