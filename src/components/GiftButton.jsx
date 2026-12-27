"use client";
// Small gift in a header: something is still to claim. Opens the pop-up.
import "./GiftButton.styles.css";
import { useSyncExternalStore } from "react";
import { Gift } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { EXPRESS_OFFER_BELOW, expressWaiting, GIFT_OPEN_EVENT, giftsWaiting, onExpressChange, onGiftsChange } from "@/utils/cartOffers";

export default function GiftButton({ className = "", badge = "2", label = "Claim your 2 free gifts", onClick }) {
  return (
    <button type="button" className={`giftb ${className}`.trim()} onClick={onClick} aria-label={label} title={label} data-no-busy>
      <Gift size={22} aria-hidden="true" />
      <b aria-hidden="true">{badge}</b>
    </button>
  );
}

// Store navbar: offers that were shown and not claimed (the 2 gifts, Express)
export function NavbarGift() {
  const gifts = useSyncExternalStore(onGiftsChange, giftsWaiting, () => "");
  const { cartTotal } = useStore();
  const fast = useSyncExternalStore(onExpressChange, expressWaiting, () => false) && cartTotal < EXPRESS_OFFER_BELOW;
  if (!gifts && !fast) return null;
  return (
    <GiftButton
      className="ln-ic ln-gift"
      badge={String((gifts === "both" ? 2 : gifts ? 1 : 0) + (fast ? 1 : 0))}
      label={gifts === "both" && !fast ? undefined : "See your offers"}
      onClick={() => window.dispatchEvent(new CustomEvent(GIFT_OPEN_EVENT, { detail: { gifts, express: fast ? cartTotal || 0 : null } }))}
    />
  );
}
