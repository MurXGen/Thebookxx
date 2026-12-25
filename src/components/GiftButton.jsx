"use client";
// Small gift in a header: something is still to claim. Opens the pop-up.
import "./GiftButton.styles.css";
import { useSyncExternalStore } from "react";
import { Gift } from "lucide-react";
import { GIFT_OPEN_EVENT, giftsWaiting, onGiftsChange } from "@/utils/cartOffers";

export default function GiftButton({ className = "", badge = "2", label = "Claim your 2 free gifts", onClick }) {
  return (
    <button type="button" className={`giftb ${className}`.trim()} onClick={onClick} aria-label={label} title={label} data-no-busy>
      <Gift size={22} aria-hidden="true" />
      <b aria-hidden="true">{badge}</b>
    </button>
  );
}

// Store navbar: only after the pop-up was skipped, until the gifts are claimed
export function NavbarGift() {
  const waiting = useSyncExternalStore(onGiftsChange, giftsWaiting, () => false);
  if (!waiting) return null;
  return <GiftButton className="ln-ic ln-gift" onClick={() => window.dispatchEvent(new Event(GIFT_OPEN_EVENT))} />;
}
