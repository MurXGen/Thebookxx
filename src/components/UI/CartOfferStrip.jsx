"use client";
import "./CartOfferStrip.styles.css";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import CartConfetti from "@/components/UI/Confetti";
import {
  getCartOffers,
  getBestUnlockedFlat,
  resolveAppliedOffer,
} from "@/utils/cartOffers";
import OfferTierList from "@/components/UI/OfferTierList";
import { showToast } from "@/context/ToastContext";
import { motion, AnimatePresence } from "framer-motion";
import { useStore } from "@/context/StoreContext";
import { books } from "@/utils/book"; // needed to map id image
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Check, Lock, Gift, X } from "lucide-react";
import { usePathname } from "next/navigation";

// Snow thrown out when the snowball bursts: x, y, size (it sits at the right
// edge by then, so most of it flies left and up).
const BURST = [
  [-46, -20, 6], [-30, -36, 5], [-10, -44, 7], [8, -34, 4], [-60, -6, 4],
  [-22, -22, 8], [-38, 8, 5], [-4, -26, 5], [-74, -18, 3], [-52, -38, 4],
];
// Confetti for an unlocked offer: two small poppers at the ends of the bar,
// firing inwards. Fixed pattern, so it costs nothing until it plays.
const CONFETTI = Array.from({ length: 28 }, (_, i) => {
  const n = i >> 1; // position within its popper
  const rnd = (k) => ((Math.sin((i + 1) * k) * 43758.5453) % 1 + 1) % 1;
  return {
    right: i % 2 === 1,
    style: {
      "--x": (i % 2 ? -1 : 1) * (4 + n * 2.9 + rnd(12.9) * 5), // spread
      "--up": `${-(80 + rnd(78.2) * 120)}px`,
      "--r": `${(rnd(37.7) - 0.5) * 900}deg`,
      "--d": `${1.25 + rnd(5.3) * 0.55}s`,
      animationDelay: `${rnd(91.4) * 0.12}s`,
      background: ["#16a34a", "#fbbf24", "#e23744", "#ffffff", "#fb8500"][i % 5],
    },
    kind: ["", " dot", " strip"][i % 3],
  };
});
// Before paint in the browser, so the line never flashes backwards.
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

// Default: the dark strip (docked on the bag page). With `checkout` it is the
// slim one-row cart bar: covers · total · next offer · checkout button.
export default function CartOfferStrip({ discountedAmount, payable, checkout = null }) {
  const { cart, appliedOfferValue, applyOffer } = useStore(); // FIX: real cart connection
  const pathname = usePathname();

  const isBagPage = pathname === "/bag";
  const isHomePage = pathname === "/";

  /* Merge cart with book data and check for ₹1 items */
  const cartItems = useMemo(() => {
    return cart.map((item) => {
      const book = books.find((b) => b.id === item.id);
      return {
        ...item,
        image: book?.image,
        discountedPrice: book?.discountedPrice,
      };
    });
  }, [cart]);

  /* Check if cart has any ₹1 book */
  const hasOneRupeeItem = cartItems.some((item) => item.discountedPrice === 1);

  /* Get dynamic offers based on ₹1 item presence */
  const CART_OFFERS = getCartOffers(hasOneRupeeItem);

  /* Correct cart count */
  const cartCount = cart.reduce((acc, item) => acc + item.qty, 0);

  /* Offer Logic */
  const progressOffer = CART_OFFERS.find(
    (o) => discountedAmount >= o.min && discountedAmount < o.target,
  );

  const appliedOffer =
    [...CART_OFFERS].reverse().find((o) => discountedAmount >= o.target) ||
    null;

  const remaining = progressOffer
    ? Math.max(progressOffer.target - discountedAmount, 0)
    : 0;

  const target = progressOffer?.target || discountedAmount;

  /* What the shopper has ALREADY unlocked (shown below the bar) */
  const freeDeliveryAvailed = hasOneRupeeItem
    ? discountedAmount >= 399
    : discountedAmount >= 151;
  const flatAvailed = [...CART_OFFERS]
    .reverse()
    .find((o) => o.type === "flat" && discountedAmount >= o.target);
  const availedChips = [];
  if (freeDeliveryAvailed) availedChips.push("Free delivery");
  if (flatAvailed) availedChips.push(flatAvailed.reward);

  /* Manual-apply rewards: best unlocked vs the one actually applied */
  const bestUnlocked = getBestUnlockedFlat(discountedAmount, hasOneRupeeItem);
  const appliedFlat = resolveAppliedOffer(
    discountedAmount,
    hasOneRupeeItem,
    appliedOfferValue,
  );
  const canApply =
    bestUnlocked && (!appliedFlat || bestUnlocked.value > appliedFlat.value);
  const freeShipDone = CART_OFFERS.some(
    (o) => o.type === "free_shipping" && discountedAmount >= o.target,
  );

  /* Progress — the glide itself is a CSS transition */
  const progress = target ? Math.min((discountedAmount / target) * 100, 100) : 0;

  /* Confetti — fire ONLY when the shopper crosses into a NEW reward stage
     (free delivery or a bigger discount), not on every render or on mount. */
  const [showConfetti, setShowConfetti] = useState(false);
  const achievedTarget = appliedOffer?.target || 0;
  const lastAchievedRef = useRef(null); // null until initialised

  useEffect(() => {
    // First run → remember the current stage without celebrating.
    if (lastAchievedRef.current === null) {
      lastAchievedRef.current = achievedTarget;
      return;
    }
    if (achievedTarget > lastAchievedRef.current) {
      lastAchievedRef.current = achievedTarget;
      setShowConfetti(true);
      const t = setTimeout(() => setShowConfetti(false), 1500);
      return () => clearTimeout(t);
    }
    lastAchievedRef.current = achievedTarget;
  }, [achievedTarget]);

  /* Cart bar: reaching an offer is played as its own moment — the snowball
     rolls to the end (fill), bursts with "… unlocked" (burst), then a new one
     starts from zero towards the next offer (restart). */
  const [stage, setStage] = useState({ step: "", from: 0, reward: "" });
  const seenRef = useRef(null); // { target, rupee, progress } last drawn
  useIsoLayoutEffect(() => {
    if (!checkout) return undefined;
    const seen = seenRef.current;
    const now = { target: achievedTarget, rupee: hasOneRupeeItem, progress };
    seenRef.current = now;
    if (!seen || seen.target === now.target) return undefined;
    // Went down, or the ladder itself changed (₹1 book in / out): just move.
    if (now.target < seen.target || seen.rupee !== now.rupee) {
      setStage({ step: "", from: 0, reward: "" });
      return undefined;
    }
    const reward = appliedOffer?.reward || "";
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setStage({ step: "", from: 0, reward });
      const t = setTimeout(() => setStage({ step: "", from: 0, reward: "" }), 2600);
      return () => clearTimeout(t);
    }
    setStage({ step: "hold", from: seen.progress, reward: "" });
    // A book dropping into the bag plays first; don't compete with it.
    const wait = document.querySelector(".bag-fx") ? 900 : 60;
    const at = (ms, step, label) => setTimeout(() => setStage({ step, from: 0, reward: label }), wait + ms);
    const timers = [
      at(0, "fill", ""),
      at(560, "burst", reward),
      at(1300, "restart", reward),
      at(1380, "", reward),
      at(3200, "", ""),
    ];
    return () => timers.forEach(clearTimeout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [achievedTarget, hasOneRupeeItem]);
  useEffect(() => {
    if (seenRef.current) seenRef.current.progress = progress;
  }, [progress]);
  const shown =
    stage.step === "hold"
      ? stage.from
      : stage.step === "fill" || stage.step === "burst"
        ? 100
        : stage.step === "restart"
          ? 0
          : progress;

  /* Offer detail sheet */
  const [showOfferSheet, setShowOfferSheet] = useState(false);

  /* Message — always point to the NEXT target to drive AOV */
  const message = useMemo(() => {
    /* Everything unlocked (only at the very top of the ladder) */
    if (!progressOffer) {
      return (
        <>
          <span className="highlight-reward">
            {" "}
            You&apos;ve unlocked every offer!
          </span>
        </>
      );
    }

    const parts = progressOffer.message.split("{remaining}");
    const rewardText = progressOffer.reward || "";
    const tail = parts[1] ? parts[1].replace(rewardText, "") : "";

    return (
      <>
        {parts[0]}
        <span className="highlight-amount">{remaining}</span>
        {tail}
        {rewardText && <span className="highlight-reward">{rewardText}</span>}
      </>
    );
  }, [progressOffer, remaining]);

  /* Get the target message for the CTA based on ₹1 items */
  const getCTAMessage = () => {
    if (hasOneRupeeItem) {
      return "Add more to unlock offers ";
    }
    return "Continue shopping ";
  };

  /* Get the correct link based on cart state */
  const getCTALink = () => {
    if (hasOneRupeeItem && discountedAmount < 151) {
      return "/books"; // Send to books page to add more
    }
    return "/"; // Send to home page
  };

  /* Preview cards */
  const previewItems = cartItems.slice(0, 3);

  /* Get the appropriate offer text for display */
  const getOfferDisplay = () => {
    if (hasOneRupeeItem && discountedAmount < 399) {
      return {
        title: "₹1 Books in Cart",
        subtitle: `Add ₹${399 - discountedAmount} more to unlock free delivery`,
        progressTarget: 399,
      };
    }
    return null;
  };

  const offerDisplay = getOfferDisplay();

  /* The card content stays identical whether wrapped in Link or div */
  // All hooks are above this line; now it's safe to bail out for an empty amount.
  if (discountedAmount === null || discountedAmount === undefined) return null;

  // Apply the unlocked reward right here (don't open the sheet).
  const applyBest = (e) => {
    e.preventDefault();
    e.stopPropagation();
    applyOffer(bestUnlocked.value);
    showToast(`${bestUnlocked.reward} applied to your bag`, "success");
  };

  const barContent = checkout && (
    <div className={`cbar${stage.step ? ` is-${stage.step}` : ""}`}>
      <span className="cbar-line" aria-hidden="true">
        <i style={{ transform: `scaleX(${shown / 100})` }} />
        {stage.step === "burst" && <span className="cbar-shine" />}
      </span>
      {stage.reward && (
        <span className="cbar-pop" aria-hidden="true" key={stage.reward}>
          {CONFETTI.map((c, i) => (
            <i key={i} className={`${c.right ? "r" : "l"}${c.kind}`} style={c.style} />
          ))}
        </span>
      )}
      {/* Christmas pointer: a snowball that rolls along the line, bigger the
          closer the next offer is. */}
      <span className="cbar-roll" aria-hidden="true" style={{ transform: `translateX(${shown}%)` }}>
        <span className="cbar-trail" style={{ opacity: Math.min(1, shown / 25) }} />
        <span className="cbar-puff" />
        <span className="cbar-puff" />
        <span className="cbar-ball" style={{ transform: `scale(${stage.step === "burst" ? 1.7 : stage.step === "restart" ? 0.2 : 0.8 + shown / 400})` }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="#8fb1d6" strokeWidth="1.5" strokeLinecap="round">
            <path d="M12 4.5v15M5.5 8.25l13 7.5M18.5 8.25l-13 7.5M10 6l2 1.8L14 6M10 18l2-1.8 2 1.8" />
            <circle cx="5" cy="12" r=".9" fill="#b9cfe8" stroke="none" />
            <circle cx="19" cy="12" r=".9" fill="#b9cfe8" stroke="none" />
          </svg>
        </span>
        {stage.step === "burst" && (
          <span className="cbar-burst">
            {BURST.map(([x, y, size], i) => (
              <i key={i} style={{ "--x": `${x}px`, "--y": `${y}px`, width: size, height: size }} />
            ))}
          </span>
        )}
      </span>
      <div className="cbar-info" onClick={() => setShowOfferSheet(true)}>
        <span className="cbar-covers" aria-hidden="true">
          {previewItems.map((item) =>
            item.image ? (
              <Image key={item.id} src={item.image} alt="" width={27} height={38} />
            ) : null,
          )}
        </span>
        <span className="cbar-txt">
          <span className="cbar-total">
            <b key={payable}>₹{payable}</b>
            {appliedFlat ? (
              <>
                <s>₹{discountedAmount}</s>
                <em>₹{appliedFlat.value} off</em>
              </>
            ) : (
              <small>
                {canApply && progressOffer ? (
                  <>Next: {progressOffer.reward}</>
                ) : (
                  <>
                    {cartCount} item{cartCount === 1 ? "" : "s"}
                  </>
                )}
              </small>
            )}
          </span>
          {stage.reward ? (
            <span className="cbar-won" role="status">
              <Check size={13} strokeWidth={3.2} /> {stage.reward} unlocked
            </span>
          ) : canApply ? (
            <button type="button" className="cbar-offer apply" onClick={applyBest}>
              Apply {bestUnlocked.reward}
            </button>
          ) : (
            <button type="button" className="cbar-offer" aria-label="See all offers">
              {progressOffer ? (
                <>
                  Add ₹{remaining} for <b>{progressOffer.reward}</b>
                </>
              ) : (
                "All offers unlocked"
              )}
            </button>
          )}
        </span>
      </div>
      {checkout}
    </div>
  );

  const stripContent = !checkout && (
    <>
      {/* LEFT */}
      <div className="offer-left">
        <div className="offer-msg-row">
          <div className="offer-message">{message}</div>
          {/* Achieved reward replaces "See all offers"; tapping the strip
              opens the sheet, where flat rewards are applied by hand. */}
          {canApply ? (
            <button
              type="button"
              className="offer-see-all offer-avail-btn"
              onClick={applyBest}
            >
              Avail {bestUnlocked.reward}
            </button>
          ) : appliedFlat ? (
            <span className="offer-see-all offer-see-done">
              <Check size={11} strokeWidth={3} /> {appliedFlat.reward} applied
            </span>
          ) : freeShipDone ? (
            <span className="offer-see-all offer-see-done">
              <Check size={11} strokeWidth={3} /> Free delivery
            </span>
          ) : (
            <span className="offer-see-all">See all offers</span>
          )}
        </div>

        <div className="progress-bar">
          <div className="progress-fill" style={{ width: `${progress}%` }} />
          <div className="progress-dot" style={{ left: `${progress}%` }} />
        </div>
      </div>

      {/* RIGHT */}
      <div className="offer-cart">
        <div className="cart-preview">
          {previewItems.map((item, i) => {
            if (i === 2 && cartItems.length > 3) {
              return (
                <div key="extra" className="cart-card extra">
                  +{cartItems.length - 2}
                </div>
              );
            }

            return (
              <div key={item.id} className="cart-card">
                <img src={item.image} alt="" />
              </div>
            );
          })}
        </div>
      </div>

      <CartConfetti trigger={showConfetti} />
    </>
  );

  return (
    <>
      {barContent || (
        <div
          className="offer-strip"
          role="button"
          tabIndex={0}
          onClick={() => setShowOfferSheet(true)}
          style={{ cursor: "pointer" }}
        >
          {stripContent}
        </div>
      )}

      {/* Offer detail sheet — all reward tiers with progress. On <body>: the
          cart bar clips and moves with a transform, which would trap it. */}
      {typeof document !== "undefined" && createPortal(
      <AnimatePresence>
        {showOfferSheet && (
          <motion.div
            className="offer-sheet-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowOfferSheet(false)}
          >
            <motion.div
              className="offer-sheet"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="offer-sheet-head">
                <span className="offer-sheet-title">
                  <Gift size={16} /> Unlock more rewards
                </span>
                <button
                  type="button"
                  className="offer-sheet-x"
                  onClick={() => setShowOfferSheet(false)}
                  aria-label="Close"
                >
                  <X size={16} />
                </button>
              </div>
              <p className="offer-sheet-sub">
                Your cart: <b>₹{discountedAmount}</b>
              </p>
              <OfferTierList
                offers={CART_OFFERS}
                amount={discountedAmount}
                hasOneRupee={hasOneRupeeItem}
              />
              <Link
                href="/books"
                className="pri-big-btn width100 offer-sheet-cta"
                onClick={() => setShowOfferSheet(false)}
              >
                Add more books
                <ArrowRight size={17} strokeWidth={2.5} />
              </Link>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>,
      document.body,
      )}
    </>
  );
}
