"use client";
import "./WelcomeCouponPopup.styles.css";

// One saving, one button, and a line that runs out underneath. When it does,
// the sheet closes without applying anything (the offer stays on top of the bag).
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence } from "framer-motion";
import { Gift, Tag } from "lucide-react";
import Sheet from "@/components/UI/Sheet";
import useInBrowser from "@/lib/useInBrowser";

const SECONDS = 10;
const GIFT_SECONDS = 6; // only the line runs out, no number

// variant "coupon" (WELCOME10) or "bookmark" (free delivery and a free bookmark
// the shopper can claim in one tap).
export default function WelcomeCouponPopup({ open, code, save, short = 0, onApply, onClose, variant = "coupon" }) {
  const gifts = variant === "bookmark";
  const seconds = gifts ? GIFT_SECONDS : SECONDS;
  const inBrowser = useInBrowser();
  // Keep the latest onClose without restarting the timer on re-renders.
  const close = useRef(onClose);
  useEffect(() => {
    close.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => close.current?.(), seconds * 1000);
    return () => clearTimeout(t);
  }, [open, seconds]);

  if (!inBrowser) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <Sheet
          onClose={onClose}
          z={10050}
          icon={gifts ? <Gift aria-hidden="true" /> : <Tag aria-hidden="true" />}
          title={gifts ? "2 gifts for you" : "Congratulations!"}
          sub={
            gifts ? undefined : (
              <>
                Code <b>{code}</b> takes 10% off{short > 0 ? `. Add ₹${short} more to unlock it.` : ", right away."}
              </>
            )
          }
        >
          {gifts ? (
            <ul className="wcp-gifts">
              <li>
                <b>Free delivery</b>
                <em>Free</em>
              </li>
              <li>
                <b>Free bookmarks</b>
                <em>Free</em>
              </li>
            </ul>
          ) : (
            <p className="wcp-save">{save > 0 ? `₹${save} off` : "10% off"}</p>
          )}
          <button type="button" className="pri-big-btn width100" onClick={onApply}>
            {gifts ? "Claim my free gifts" : `Apply ${code}`}
          </button>
          <button type="button" className="wcp-skip" onClick={onClose}>
            Maybe later
          </button>
          <Countdown seconds={seconds} number={!gifts} />
        </Sheet>
      )}
    </AnimatePresence>,
    document.body,
  );
}

function Countdown({ seconds, number }) {
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    if (!number) return;
    const t = setInterval(() => setLeft((n) => Math.max(0, n - 1)), 1000);
    return () => clearInterval(t);
  }, [number]);
  return (
    <div className="wcp-time" aria-hidden="true">
      <span className="wcp-bar" style={{ "--d": `${seconds}s` }} />
      {number && <b>{left}s</b>}
    </div>
  );
}
