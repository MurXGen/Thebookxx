// utils/cartOffers.js

// Free standard delivery (carts WITHOUT a ₹1 book) is from ₹249 by default.
// Claiming the bag's "Free delivery + free bookmarks" gift lowers it to ₹179
// for that browser session (sessionStorage flag set by the bag). ₹1-book carts
// keep their own ₹399 threshold.
export const FREE_DELIVERY_BASE_AT = 249;
export const FREE_DELIVERY_OFFER_AT = 179;
export const FREE_DELIVERY_AT = FREE_DELIVERY_BASE_AT; // default, for static copy
export const FREE_DELIVERY_AT_ONE_RUPEE = 399;
// ₹1-book carts: free delivery ₹399–₹408, then the Handling & Care fee starts
// at ₹409 (5%), 10% above ₹1,000, capped at ₹159. Normal carts: 5% above
// ₹1,000, 10% above ₹2,000.
export const CARE_FEE_FROM_ONE_RUPEE = 409;
export const CARE_FEE_CAP_ONE_RUPEE = 159;
// True when the order's "delivery" line is really the Handling & Care fee.
export const isCareFeeBand = (orderAmount = 0, hasOneRupeeItem = false) => {
  const amt = Number(orderAmount) || 0;
  return hasOneRupeeItem ? amt >= CARE_FEE_FROM_ONE_RUPEE : amt > 1000;
};
// Care-fee rate for an order in the band.
export const careFeeRate = (orderAmount = 0, hasOneRupeeItem = false) => {
  const amt = Number(orderAmount) || 0;
  if (hasOneRupeeItem) return amt > 1000 ? 0.1 : 0.05;
  return amt > 2000 ? 0.1 : 0.05;
};
// Free-delivery threshold for this cart (₹399 with a ₹1 book).
export const freeDeliveryAtFor = (hasOneRupeeItem = false) =>
  hasOneRupeeItem ? FREE_DELIVERY_AT_ONE_RUPEE : freeDeliveryAt();
export const GIFTS_CLAIMED_KEY = "tbx_gifts_claimed";
// Claimed once on this device (home / book page / bag pop-up) → kept.
export const freeDeliveryOfferOn = () => {
  if (typeof window === "undefined") return false;
  try {
    return (
      localStorage.getItem(GIFTS_CLAIMED_KEY) === "1" ||
      sessionStorage.getItem(GIFTS_CLAIMED_KEY) === "1"
    );
  } catch {
    return false;
  }
};
export const GIFT_CLAIMED_EVENT = "tbx:gift-claimed";
// The free bookmark can be claimed on its own. No mark of its own: it came with
// the free delivery (how it was before, and in the 2-gift pop-up).
const BOOKMARK_CLAIMED_KEY = "tbx_bookmark_claimed";
export const bookmarkClaimed = () => {
  try {
    const own = localStorage.getItem(BOOKMARK_CLAIMED_KEY);
    return own ? own === "1" : freeDeliveryOfferOn();
  } catch {
    return false;
  }
};
// Claim the gifts on this device: both, or just "delivery" / "bookmark".
export const claimGiftOffer = (only = "") => {
  if (typeof window === "undefined") return;
  try {
    const bookmark = only !== "delivery" || bookmarkClaimed();
    localStorage.setItem(BOOKMARK_CLAIMED_KEY, bookmark ? "1" : "0");
    if (only !== "bookmark") localStorage.setItem(GIFTS_CLAIMED_KEY, "1");
  } catch {}
  try {
    window.dispatchEvent(new Event(GIFT_CLAIMED_EVENT));
  } catch {}
};
// The gift pop-up was shown but the gifts are not claimed yet: the navbar keeps
// a small gift icon (the bag has its own). "both", "delivery", "bookmark" or "".
export const GIFT_SEEN_KEY = "tbx_gift_prompt_seen";
export const GIFT_OPEN_EVENT = "tbx:gift-open"; // opens the pop-up again
export const giftsWaiting = () => {
  try {
    if (localStorage.getItem(GIFT_SEEN_KEY) !== "1") return "";
    const delivery = !freeDeliveryOfferOn();
    return delivery && !bookmarkClaimed() ? "both" : delivery ? "delivery" : bookmarkClaimed() ? "" : "bookmark";
  } catch {
    return "";
  }
};
export const onGiftsChange = (cb) => {
  const on = [GIFT_CLAIMED_EVENT, "tbx:gift-done", "storage"];
  on.forEach((e) => window.addEventListener(e, cb));
  return () => on.forEach((e) => window.removeEventListener(e, cb));
};
// Express offer, for this visit: shown but not claimed → it waits under the gift
// icon. Claimed outside the bag → the bag ticks Faster when it opens.
export const EXPRESS_SEEN_KEY = "tbx_express_offer_seen";
export const EXPRESS_CLAIM_KEY = "tbx_express_claimed";
const EXPRESS_EVENT = "tbx:express-offer";
const setExpress = (key, on) => {
  try {
    if (on) sessionStorage.setItem(key, "1");
    else sessionStorage.removeItem(key);
  } catch {}
  window.dispatchEvent(new Event(EXPRESS_EVENT));
};
export const markExpressSeen = () => setExpress(EXPRESS_SEEN_KEY, true);
export const claimExpressOffer = (on = true) => setExpress(EXPRESS_CLAIM_KEY, on);
export const expressClaimed = () => {
  try {
    return sessionStorage.getItem(EXPRESS_CLAIM_KEY) === "1";
  } catch {
    return false;
  }
};
export const expressWaiting = () => {
  try {
    if (!sessionStorage.getItem(EXPRESS_SEEN_KEY) || expressClaimed()) return false;
    return !JSON.parse(localStorage.getItem("tbx_bag_addons") || "null")?.faster;
  } catch {
    return false;
  }
};
export const onExpressChange = (cb) => {
  const on = [EXPRESS_EVENT, "storage"];
  on.forEach((e) => window.addEventListener(e, cb));
  return () => on.forEach((e) => window.removeEventListener(e, cb));
};
// The threshold that applies right now (₹179 once the gift is claimed).
export const freeDeliveryAt = () =>
  freeDeliveryOfferOn() ? FREE_DELIVERY_OFFER_AT : FREE_DELIVERY_BASE_AT;
// Like the other cart offers, the ₹179 offer doesn't stack with a coupon:
// with a coupon applied, ₹179–₹248 orders pay the normal ₹69 again.
export const BELOW_FREE_FEE = 69;
export const couponDeliveryFee = (orderAmount = 0, hasOneRupeeItem = false) => {
  const amt = Number(orderAmount) || 0;
  if (hasOneRupeeItem || !freeDeliveryOfferOn()) return 0;
  return amt >= FREE_DELIVERY_OFFER_AT && amt < FREE_DELIVERY_BASE_AT ? BELOW_FREE_FEE : 0;
};

// Get base offers based on whether ₹1 items are present
export const getCartOffers = (hasOneRupeeItem = false) => {
  if (hasOneRupeeItem) {
    // ₹1 books present → first goal is reaching ₹499 to unlock free delivery,
    // then progressively bigger flat discounts. Bands are contiguous so the
    // strip always shows the NEXT target (never a dead-end "unlocked").
    return [
      {
        min: 0,
        target: 399,
        type: "free_shipping",
        reward: "Free delivery",
        message: "Add ₹{remaining} more to unlock Free delivery",
        icon: "gift",
      },
      {
        min: 399,
        target: 650,
        type: "flat",
        value: 100,
        reward: "₹100 OFF",
        message: "Add ₹{remaining} more & get flat ₹100 OFF",
        icon: "sparkle",
      },
      {
        min: 650,
        target: 1000,
        type: "flat",
        value: 250,
        reward: "₹250 OFF",
        message: "Add ₹{remaining} more & get ₹250 OFF",
        icon: "sparkle",
      },
      {
        min: 1000,
        target: 2000,
        type: "flat",
        value: 500,
        reward: "₹500 OFF",
        message: "Add ₹{remaining} more & get ₹500 OFF",
        icon: "sparkle",
      },
    ];
  } else {
    // No ₹1 books → orders below the free-delivery threshold (₹249, or ₹179
    // with the claimed gift) carry a ₹69 fee; then the goals push toward flat
    // discounts.
    return [
      {
        min: 0,
        target: freeDeliveryAt(),
        type: "free_shipping",
        reward: "FREE delivery",
        message: "Add ₹{remaining} more for FREE delivery",
        icon: "gift",
      },
      {
        min: freeDeliveryAt(),
        target: 450,
        type: "flat",
        value: 50,
        reward: "₹50 OFF",
        message: "Add ₹{remaining} more & get flat ₹50 OFF",
        icon: "sparkle",
      },
      {
        min: 450,
        target: 650,
        type: "flat",
        value: 100,
        reward: "₹100 OFF",
        message: "Add ₹{remaining} more & get flat ₹100 OFF",
        icon: "sparkle",
      },
      {
        min: 650,
        target: 1000,
        type: "flat",
        value: 250,
        reward: "₹250 OFF",
        message: "Add ₹{remaining} more & get ₹250 OFF",
        icon: "sparkle",
      },
      {
        min: 1000,
        target: 2000,
        type: "flat",
        value: 500,
        reward: "₹500 OFF",
        message: "Add ₹{remaining} more & get ₹500 OFF",
        icon: "sparkle",
      },
    ];
  }
};

// Dynamic delivery charge based on order value and ₹1 item presence

// ── Manual-apply cart rewards ──────────────────────────────────────────────
// Flat ₹-off rewards are UNLOCKED by cart value but only count once the shopper
// taps Apply. The applied reward is remembered by its value (e.g. 250) and
// stays valid only while the cart still qualifies for it.
export const getUnlockedFlatOffers = (amount = 0, hasOneRupeeItem = false) =>
  getCartOffers(hasOneRupeeItem).filter(
    (o) => o.type === "flat" && Number(amount) >= o.target,
  );
export const getBestUnlockedFlat = (amount = 0, hasOneRupeeItem = false) => {
  const list = getUnlockedFlatOffers(amount, hasOneRupeeItem);
  return list.length ? list[list.length - 1] : null;
};
export const resolveAppliedOffer = (
  amount = 0,
  hasOneRupeeItem = false,
  appliedValue = 0,
) => {
  if (!appliedValue) return null;
  return (
    getUnlockedFlatOffers(amount, hasOneRupeeItem).find(
      (o) => o.value === Number(appliedValue),
    ) || null
  );
};

// Faster / Express, on top of the standard charge: ₹39 on orders up to ₹999
// (offer), then ₹149 up to ₹1,999 and ₹199 from ₹2,000.
export const EXPRESS_OFFER_FEE = 39;
export const EXPRESS_OFFER_BELOW = 1000;
export const expressFee = (orderAmount = 0) => {
  const amt = Number(orderAmount) || 0;
  return amt >= 2000 ? 199 : amt >= EXPRESS_OFFER_BELOW ? 149 : EXPRESS_OFFER_FEE;
};
// The regular price shown struck through beside the offer; 0 = no offer.
export const expressWas = (orderAmount = 0) => {
  const amt = Number(orderAmount) || 0;
  return amt >= EXPRESS_OFFER_BELOW ? 0 : amt >= 499 ? 99 : 49;
};

// Small orders (below ₹200, no ₹1 book): picking Faster replaces the standard
// charge, so the shopper pays only the ₹39. Thunder still adds to Standard.
export const EXPRESS_ONLY_BELOW = 200;
export const expressReplacesStandard = (orderAmount = 0, hasOneRupeeItem = false) =>
  !hasOneRupeeItem && (Number(orderAmount) || 0) < EXPRESS_ONLY_BELOW;
// Upgrading an order that's already placed: Faster is added to the delivery
// charge the order was placed with.
export const upgradedDeliveryCharge = (orderAmount = 0, hasOneRupeeItem = false) =>
  getDeliveryCharge(orderAmount, false, hasOneRupeeItem) + expressFee(orderAmount);

export const getDeliveryCharge = (
  orderAmount,
  isFasterDelivery = false,
  hasOneRupeeItem = false,
) => {
  const amt = Number(orderAmount) || 0;
  const round = (n) => Math.round(n);

  // Standard delivery charge:
  //   ₹1-book carts: below ₹399 → ₹100 · ₹399–₹408 → FREE
  //                  ₹409–₹1000 → Handling & Care 5% · above ₹1000 → 10%
  //                  (Handling & Care capped at ₹159)
  //   Normal carts : below ₹249 (₹179 with the gift) → ₹69 · up to ₹1000 → FREE
  //                  above ₹1000 → 5% · above ₹2000 → 10%
  let standard;
  if (isCareFeeBand(amt, hasOneRupeeItem)) {
    const fee = round(amt * careFeeRate(amt, hasOneRupeeItem));
    standard = hasOneRupeeItem ? Math.min(fee, CARE_FEE_CAP_ONE_RUPEE) : fee;
  } else if (hasOneRupeeItem) {
    standard = amt < FREE_DELIVERY_AT_ONE_RUPEE ? 100 : 0;
  } else {
    standard = amt < freeDeliveryAt() ? 69 : 0;
  }

  // Faster / Express = the standard charge (incl. any Handling & Care) PLUS
  // the express fee; below ₹200 it is the express fee alone.
  if (isFasterDelivery && expressReplacesStandard(amt, hasOneRupeeItem)) return expressFee(amt);
  if (isFasterDelivery) return standard + expressFee(amt);
  return standard;
};

// COD fee charged to the customer: ₹29 up to ₹300, else 6% rounded (no paise).
export const getCodFee = (orderAmount = 0) => {
  const amt = Number(orderAmount) || 0;
  if (amt <= 300) return 29;
  return Math.round(amt * 0.06);
};

export const getDeliveryLabel = (
  orderAmount,
  isFasterDelivery = false,
  hasOneRupeeItem = false,
) => {
  const amt = Number(orderAmount) || 0;
  const express = isFasterDelivery ? " · Express" : "";

  if (isCareFeeBand(amt, hasOneRupeeItem)) return "Handling & Care" + express;
  if (hasOneRupeeItem) {
    if (amt < FREE_DELIVERY_AT_ONE_RUPEE) return "Delivery" + express; // ₹100 flat
    return "Free Delivery" + express;
  }
  // Normal carts
  if (amt < freeDeliveryAt()) return "Delivery" + express; // ₹69
  return "Free Delivery" + express;
};

// Get delivery description
export const getDeliveryDescription = (
  orderAmount,
  isFasterDelivery = false,
  hasOneRupeeItem = false,
) => {
  const amt = Number(orderAmount) || 0;
  // Faster = priority dispatch, delivered in 1–6 days. Standard = 5–9 days.
  if (isFasterDelivery) {
    return "Priority dispatch — delivered within 1–6 days.";
  }

  const eta = " Delivered within 5–9 days.";

  if (isCareFeeBand(amt, hasOneRupeeItem)) {
    const pct = Math.round(careFeeRate(amt, hasOneRupeeItem) * 100);
    return hasOneRupeeItem
      ? `Handling & care fee — ${pct}% of the order (max ₹${CARE_FEE_CAP_ONE_RUPEE}).` + eta
      : `Handling & care fee — ${pct}% of the order value.` + eta;
  }
  if (hasOneRupeeItem) {
    if (amt < FREE_DELIVERY_AT_ONE_RUPEE) return "₹100 delivery — free from ₹399." + eta;
    return "Free delivery on this order." + eta;
  }
  if (amt < freeDeliveryAt())
    return `₹69 delivery — free on orders above ₹${freeDeliveryAt()}.` + eta;
  return "Free delivery on this order." + eta;
};

// Get original charge before discount
export const getOriginalCharge = (orderAmount, isFasterDelivery = false) => {
  if (orderAmount >= 799) {
    const baseCharge = orderAmount * 0.2;
    return Math.min(Math.round(baseCharge), 1500);
  }
  return null;
};

// Helper to get minimum checkout amount based on ₹1 items. Normal carts can
// now check out below ₹149 (a ₹69 delivery fee applies); ₹1-book carts keep
// the higher ₹499 threshold.
export const getMinCheckoutAmount = (hasOneRupeeItem = false) => {
  return hasOneRupeeItem ? 199 : 149;
};

export const CART_OFFERS = (() => {
  console.warn(
    "CART_OFFERS is deprecated. Use getCartOffers(hasOneRupeeItem) instead.",
  );
  return getCartOffers(false); // Default to false (no ₹1 items)
})();
