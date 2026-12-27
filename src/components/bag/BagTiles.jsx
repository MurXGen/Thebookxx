"use client";
import "./BagTiles.styles.css";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bookmark, Check, Gift, Truck, Zap } from "lucide-react";
import { BAG_BOOKMARK_UNIT, MAX_BAG_BOOKMARKS } from "@/components/BagAddons";
import { showToast } from "@/context/ToastContext";

const buzz = (ms) => {
  try {
    navigator.vibrate?.(ms);
  } catch {}
};

// Add-ons in one row above the books: tap a tile to add it. The line under the
// row says what the last tapped one means (arrival, pincode, how many bookmarks).
export function BagTiles({
  bookmarks,
  onBookmarks,
  freeBookmarks,
  faster,
  onFaster,
  fasterFee,
  fasterWas = 0, // regular price, struck through beside the offer
  fasterEta,
  thunder,
  onThunder,
  thunderFee,
  thunderDays,
  thunderDate,
  thunderAvailable,
  pincode,
  onPincode,
  gift,
  onGift,
  giftFee,
}) {
  const [open, setOpen] = useState(""); // tile whose line shows
  const [draft, setDraft] = useState("");
  const [asking, setAsking] = useState(false); // pincode box after "Try another"
  const pin = String(pincode || "").replace(/\D/g, "");

  const tiles = [
    { k: "bm", icon: Bookmark, name: "Bookmark", price: bookmarks > freeBookmarks ? `₹${(bookmarks - freeBookmarks) * BAG_BOOKMARK_UNIT}` : "Free", on: bookmarks > 0, tap: () => onBookmarks(bookmarks > 0 ? 0 : 1) },
    { k: "gift", icon: Gift, name: "Gift wrap", price: `+₹${giftFee}`, on: gift, tap: () => onGift(!gift) },
  ];

  // One or the other; tapping the picked one again goes back to standard delivery.
  const speeds = [
    { k: "fast", icon: Truck, name: "Faster delivery", days: fasterEta, price: `+₹${fasterFee}`, was: fasterWas, on: faster, tap: () => onFaster(!faster) },
    // Without a metro pincode Thunder can't be added yet: the line asks for one
    {
      k: "thd",
      icon: Zap,
      name: "Thunder delivery",
      days: thunderAvailable ? thunderDate : thunderDays === 1 ? "1 day" : `${thunderDays} days`,
      price: thunderAvailable ? `+₹${thunderFee}` : "Check",
      on: thunder,
      tap: thunderAvailable ? () => onThunder(!thunder) : null,
    },
  ];

  const line = {
    bm: bookmarks > 0 && (
      <>
        <span>
          {freeBookmarks > 1 ? `${freeBookmarks} are free` : "First one is free"}, more ₹{BAG_BOOKMARK_UNIT} each
        </span>
        <span className="bga-stepper" role="group" aria-label="Bookmarks">
          <button type="button" onClick={() => { buzz(6); onBookmarks(bookmarks - 1); }} aria-label="Remove a bookmark">
            −
          </button>
          <span className="bga-step-n" aria-live="polite">{bookmarks}</span>
          <button
            type="button"
            aria-disabled={bookmarks >= MAX_BAG_BOOKMARKS}
            onClick={() => {
              if (bookmarks >= MAX_BAG_BOOKMARKS) return showToast(`Up to ${MAX_BAG_BOOKMARKS} bookmarks per order`, "info");
              buzz(10);
              onBookmarks(bookmarks + 1);
            }}
            aria-label="Add a bookmark"
          >
            +
          </button>
        </span>
      </>
    ),
    gift: gift && <span>Write your message at checkout</span>,
    // Faster and Thunder: the delivery lane above the books says when it arrives
    thd: thunderAvailable ? null : pin.length === 6 && !asking ? (
      <>
        <span>Thunder isn&apos;t at {pin} yet</span>
        <button type="button" className="bgt-link" onClick={() => { setDraft(""); setAsking(true); }}>
          Try another
        </button>
      </>
    ) : (
      <>
        <span>Check if Thunder reaches you</span>
        <input
          className="bga-pin-in"
          inputMode="numeric"
          autoComplete="postal-code"
          maxLength={6}
          placeholder="Pincode"
          aria-label="Your pincode"
          value={draft}
          onChange={(e) => {
            const v = e.target.value.replace(/\D/g, "").slice(0, 6);
            setDraft(v);
            if (v.length === 6) {
              setAsking(false);
              onPincode(v);
            }
          }}
        />
      </>
    ),
  }[open];

  return (
    <section className="bgt" aria-label="Add-ons for this order">
      <h2 className="bgt-h">Add-ons</h2>
      <div className="bgt-row">
        {tiles.map(({ k, icon: Icon, name, price, on, tap }) => (
          <button
            key={k}
            type="button"
            role="checkbox"
            aria-checked={on}
            className={`bgt-tile bgt-${k}${on ? " on" : ""}`}
            data-no-busy
            onClick={() => {
              buzz(10);
              setOpen(k);
              tap?.();
            }}
          >
            <span className="bgt-ic" aria-hidden="true">
              <Icon size={22} />
            </span>
            <span className="bgt-tx">
              <b>{name}</b>
              <small>{k === "bm" && bookmarks > 1 ? `${bookmarks} · ${price}` : price}</small>
            </span>
            <span className="bgt-box" aria-hidden="true">
              {on && <Check size={16} strokeWidth={3.4} />}
            </span>
          </button>
        ))}
      </div>
      <div className="bgt-speed" role="radiogroup" aria-label="Quicker delivery">
        {speeds.map(({ k, icon: Icon, name, days, price, was, on, tap }) => (
          <button
            key={k}
            type="button"
            role="radio"
            aria-checked={on}
            className={`bgt-tile bgt-sp bgt-${k}${on ? " on" : ""}`}
            data-no-busy
            onClick={() => {
              buzz(10);
              setOpen(k);
              tap?.();
            }}
          >
            <span className="bgt-sp-top" aria-hidden="true">
              <span className="bgt-ic">
                <Icon size={24} />
              </span>
              <span className="bgt-dot" />
            </span>
            <b>{name}</b>
            <span className="bgt-sp-ft">
              <span>{days}</span>
              <span>
                {was > 0 && <s>₹{was}</s>} {price}
              </span>
            </span>
          </button>
        ))}
        <span className="bgt-or" aria-hidden="true">
          or
        </span>
      </div>
      <AnimatePresence initial={false} mode="popLayout">
        {line && (
          <motion.div
            key={open}
            className="bgt-line"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
          >
            {line}
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

// The books turn into a gift box once gift wrap is on: the lid drops, the ribbon
// runs over it and the bow ties itself.
export function GiftRibbon({ on }) {
  return (
    <AnimatePresence>
      {on && (
        <motion.span className="bgr" aria-hidden="true" exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.22 }}>
          <span className="bgr-lid">
            <i className="bgr-band" />
            <i className="bgr-shine" />
          </span>
          <svg className="bgr-bow" viewBox="0 0 160 92" width="136" height="78">
            <defs>
              <linearGradient id="bgrSatin" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#ffa53d" />
                <stop offset=".55" stopColor="#fb8500" />
                <stop offset="1" stopColor="#e57600" />
              </linearGradient>
            </defs>
            <g className="bgr-tail">
              <path d="M74 50C66 62 56 72 42 82l15 1 6 9c10-10 17-23 20-40z" />
              <path d="M86 50c8 12 18 22 32 32l-15 1-6 9C87 82 80 69 77 52z" />
            </g>
            <g className="bgr-loop l">
              <path d="M78 46C66 18 34-2 17 7 1 16 6 50 26 57c17 6 38-1 52-11z" />
              <path className="in" d="M70 43C58 27 38 15 28 20s-8 22 3 26c11 3 27 1 39-3z" />
              <path className="hi" d="M19 16c-6 8-5 21 2 29" />
            </g>
            <g className="bgr-loop r">
              <path d="M82 46C94 18 126-2 143 7c16 9 11 43-9 50-17 6-38-1-52-11z" />
              <path className="in" d="M90 43c12-16 32-28 42-23s8 22-3 26c-11 3-27 1-39-3z" />
              <path className="hi" d="M141 16c6 8 5 21-2 29" />
            </g>
            <g className="bgr-knot">
              <rect x="67" y="32" width="26" height="25" rx="9" />
              <path className="hi" d="M74 38v12" />
            </g>
          </svg>
        </motion.span>
      )}
    </AnimatePresence>
  );
}

// One thin line above the books: the truck (or Thunder) rides it up to the date.
export function DeliveryLane({ kind, label, when, days }) {
  return (
    <AnimatePresence initial={false} mode="wait">
      {kind && (
        <motion.div
          key={kind}
          className={`bgl bgl-${kind}`}
          role="status"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="bgl-in">
            <span className="bgl-tx">{label}</span>
            <span className="bgl-road" aria-hidden="true">
              <span className="bgl-line">
                <i />
                {kind === "thunder" && (
                  <svg viewBox="0 0 30 22" width="30" height="22">
                    <path d="M0 11h7l5-9 5 18 5-9h8" />
                  </svg>
                )}
                {kind === "thunder" && <i />}
              </span>
              <span className="bgl-go">
                {kind === "thunder" ? <Zap size={21} fill="currentColor" strokeWidth={1.5} /> : <Truck size={23} strokeWidth={1.9} />}
              </span>
            </span>
            {when && (
              <span className="bgl-when">
                <b>{when}</b>
                <small>{days}</small>
              </span>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
