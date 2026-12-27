"use client";

// First visit to the home or a book page → the "Free delivery + free
// bookmarks" gift pop-up (same card as the bag's). Shown once per device; if
// they claim it, free delivery drops to ₹179 on this device and the bag adds
// the free bookmarks. Not shown again once claimed or dismissed.

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import dynamic from "next/dynamic";
import { AnimatePresence } from "framer-motion";
const OffersSheet = dynamic(() => import("@/components/OffersSheet"), { ssr: false });
// The popup's code downloads only when it's about to show.
let popupP = null;
const loadPopup = () => (popupP ||= import("@/components/WelcomeCouponPopup").then((m) => {
  m.warmGifts();
  return m.default;
}));
import { claimExpressOffer, claimGiftOffer, expressFee, expressWas, freeDeliveryOfferOn, FREE_DELIVERY_OFFER_AT, GIFT_OPEN_EVENT, GIFT_SEEN_KEY } from "@/utils/cartOffers";
import { trackOfferClaim } from "@/utils/cartEvents";
import { showToast } from "@/context/ToastContext";
import { trackEvent } from "@/lib/ga";

const SEEN_KEY = GIFT_SEEN_KEY;
const DELAY_MS = 2500; // after the first scroll / tap

const onPromptPage = (p = "") => p === "/" || p.startsWith("/books/");

// One popup at a time: while this gift popup is waiting to show (or showing),
// other auto popups (the scratch-card number modal) hold back, then open after
// it closes. See waitForGiftPrompt().
const setGiftPending = (on) => {
  if (typeof window === "undefined") return;
  const was = !!window.__tbxGiftPending;
  window.__tbxGiftPending = on;
  if (was && !on) window.dispatchEvent(new Event("tbx:gift-done"));
};

// After the gift popup closes, the next popup leaves the shopper alone for a
// minute. Kept for the visit, so a reload or another page doesn't skip it.
const QUIET_MS = 60 * 1000;
const CLOSED_KEY = "tbx_gift_closed_at";
const quietLeft = () => {
  try {
    return Math.max(0, Number(sessionStorage.getItem(CLOSED_KEY) || 0) + QUIET_MS - Date.now());
  } catch {
    return 0;
  }
};

/**
 * Runs `fn` once the gift popup is out of the way: now if it wasn't shown,
 * else 60s after it closed. Then it also waits while another popup is open or
 * the shopper is typing. Returns a cancel function.
 */
export function waitForGiftPrompt(fn) {
  if (typeof window === "undefined") return () => {};
  let t;
  const go = () => {
    clearTimeout(t);
    if (window.__tbxGiftPending) return; // "tbx:gift-done" calls again
    const left = quietLeft();
    if (left) t = setTimeout(go, left);
    else if (document.querySelector('[aria-modal="true"], .bill-modal-overlay') || document.activeElement?.matches?.("input, textarea, select"))
      t = setTimeout(go, 10000);
    else {
      stop();
      fn();
    }
  };
  const stop = () => {
    clearTimeout(t);
    window.removeEventListener("tbx:gift-done", go);
  };
  window.addEventListener("tbx:gift-done", go);
  go();
  return stop;
}

export default function GiftOfferPrompt() {
  const pathname = usePathname() || "";
  const [open, setOpen] = useState(false);
  const [Popup, setPopup] = useState(null);
  const shownRef = useRef(false);

  useEffect(() => {
    if (!onPromptPage(pathname)) return;
    let seen = false;
    try {
      seen = localStorage.getItem(SEEN_KEY) === "1";
    } catch {
      return;
    }
    if (seen || freeDeliveryOfferOn()) return;
    setGiftPending(true);
    // Wait until the visitor starts browsing (first scroll / tap / key), then
    // show it a moment later — it no longer covers the page while it loads.
    let t;
    const EVENTS = ["scroll", "pointerdown", "keydown", "touchstart"];
    const arm = () => {
      EVENTS.forEach((e) => window.removeEventListener(e, arm, true));
      loadPopup().then((C) => setPopup(() => C));
      t = setTimeout(() => {
        try {
          localStorage.setItem(SEEN_KEY, "1");
        } catch {}
        setOpen(true);
        trackEvent("gift_prompt_shown", { page: pathname });
      }, DELAY_MS);
    };
    EVENTS.forEach((e) => window.addEventListener(e, arm, { capture: true, passive: true }));
    return () => {
      EVENTS.forEach((e) => window.removeEventListener(e, arm, true));
      clearTimeout(t);
      // Left the page before it showed: let other popups go.
      if (!shownRef.current) setGiftPending(false);
    };
  }, [pathname]);

  // The navbar's gift icon opens it again, on any page
  const [asked, setAsked] = useState(false);
  const [offers, setOffers] = useState(null); // { gifts, express: bag value or null }
  useEffect(() => {
    const onAsk = (e) => {
      // Anything but just the 2 gifts: a list instead of their own popup
      const { gifts, express } = e.detail || {};
      if (e.detail && (express != null || gifts !== "both")) {
        setOffers(e.detail);
        trackEvent("offers_navbar_tap", { page: window.location.pathname });
        return;
      }
      loadPopup().then((C) => {
        setPopup(() => C);
        setAsked(true);
        setOpen(true);
        trackEvent("gift_navbar_tap", { page: window.location.pathname });
      });
    };
    window.addEventListener(GIFT_OPEN_EVENT, onAsk);
    return () => window.removeEventListener(GIFT_OPEN_EVENT, onAsk);
  }, []);

  useEffect(() => {
    if (open) shownRef.current = true;
    // Closed (claimed or "Maybe later") → the next popup may show.
    else if (shownRef.current) {
      try {
        sessionStorage.setItem(CLOSED_KEY, String(Date.now()));
      } catch {}
      setGiftPending(false);
    }
  }, [open]);

  const claimExpress = () => {
    claimExpressOffer();
    trackOfferClaim("Express delivery offer");
    trackEvent("express_offer_claimed", { page: pathname });
    showToast(`Faster delivery for ₹${expressFee(offers?.express)} is ticked in your bag, on orders up to ₹999.`, "success");
  };

  // One gift from the list
  const claimOne = (k) => {
    claimGiftOffer(k);
    trackOfferClaim(k === "delivery" ? "Free delivery" : "Free bookmark");
    trackEvent("gift_prompt_claimed", { page: pathname, gift: k });
    showToast(
      k === "delivery" ? `Free delivery on orders from ₹${FREE_DELIVERY_OFFER_AT}. It applies in your bag.` : "A free bookmark will be in your bag.",
      "success",
    );
  };

  const claim = () => {
    setOpen(false);
    claimGiftOffer();
    trackOfferClaim("Free delivery + bookmarks");
    trackEvent("gift_prompt_claimed", { page: pathname });
    showToast(
      `Free delivery from ₹${FREE_DELIVERY_OFFER_AT} + a free bookmark unlocked. They apply in your bag.`,
      "success",
      { title: "Gifts claimed 🎁" },
    );
  };

  const WelcomeCouponPopup = !Popup || (!asked && !onPromptPage(pathname)) ? null : Popup;
  return (
    <>
      {WelcomeCouponPopup && (
        <WelcomeCouponPopup
          variant="bookmark"
          open={open}
          onApply={claim}
          onClose={() => setOpen(false)}
          freeBookmarks={1}
          deliveryFree
        />
      )}
      <AnimatePresence>
        {offers && (
          <OffersSheet
            offers={{
              express: offers.express == null ? null : { price: expressFee(offers.express), was: expressWas(offers.express) },
              delivery: offers.gifts === "both" || offers.gifts === "delivery",
              bookmark: offers.gifts === "both" || offers.gifts === "bookmark",
            }}
            onClaim={(k) => (k === "express" ? claimExpress() : claimOne(k))}
            onClose={() => setOffers(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
}
