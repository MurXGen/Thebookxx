"use client";
import "./BagAddons.styles.css";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Zap, Check, Bookmark } from "lucide-react";
import { showToast } from "@/context/ToastContext";

export const BAG_ADDONS_KEY = "tbx_bag_addons";
export const MAX_BAG_BOOKMARKS = 10; // first one free, then ₹5 each (checkout trims to 1 on Cash on Delivery)
export const BAG_BOOKMARK_UNIT = 5;

const buzz = (ms) => {
  try {
    navigator.vibrate?.(ms);
  } catch {}
};

// Ribbon bookmark with a notched tail and a little tassel — drawn, not an icon font.
function BookmarkArt({ count }) {
  return (
    <span className="bga-bm-art" aria-hidden="true">
      <svg viewBox="0 0 36 44" width="30" height="37">
        <defs>
          <linearGradient id="bgaBm" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffb547" />
            <stop offset="1" stopColor="#f07a00" />
          </linearGradient>
        </defs>
        <path d="M6 2h20a3 3 0 0 1 3 3v35l-13-8-13 8V5a3 3 0 0 1 3-3z" fill="url(#bgaBm)" />
        <path d="M9 7h14" stroke="#fff" strokeOpacity=".55" strokeWidth="2" strokeLinecap="round" />
        <path d="M9 12h9" stroke="#fff" strokeOpacity=".4" strokeWidth="2" strokeLinecap="round" />
        <path d="M29 9c3.5 1.2 4.5 4 4 8" stroke="#c2410c" strokeWidth="1.6" fill="none" strokeLinecap="round" />
        <circle cx="33" cy="18.5" r="2" fill="#c2410c" />
      </svg>
      <AnimatePresence>
        {count > 0 && (
          <motion.b
            key={count}
            className="bga-bm-count"
            initial={{ scale: 0.3, y: 4, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.3, opacity: 0 }}
            transition={{ type: "spring", stiffness: 520, damping: 18 }}
          >
            {count}
          </motion.b>
        )}
      </AnimatePresence>
    </span>
  );
}

/**
 * Add-ons chosen right in the bag (Swiggy-style, inside the items card):
 * free bookmarks and Standard / Faster delivery. The checkout opens with the
 * same choices.
 */
export default function BagAddons({
  bookmarks,
  onBookmarks,
  freeBookmarks = 1,
  faster,
  onFaster,
  standardFee = 0,
  fasterFee = 0,
  fasterWas = 0, // regular price, struck through beside the offer
  standardEta = "4–9 days",
  fasterEta = "",
  // Thunder (India Post 24/48 Speed Post) — metro pincodes only.
  thunderAvailable = false,
  thunder = false,
  onThunder,
  thunderFee = 0,
  thunderName = "Thunder 1-day delivery",
  thunderDate = "",
  inline = false, // drawn inside the Your books card
  // Thunder check right in the bag: the saved pincode, a setter, and its city.
  pincode = "",
  onPincode,
  thunderCityName = "",
}) {
  const fasterExtra = Math.max(0, fasterFee - standardFee);
  const inc = () => {
    if (bookmarks >= MAX_BAG_BOOKMARKS) {
      showToast(`Up to ${MAX_BAG_BOOKMARKS} bookmarks per order`, "info");
      return;
    }
    buzz(10);
    onBookmarks(bookmarks + 1);
  };
  const dec = () => {
    if (bookmarks <= 0) return;
    buzz(6);
    onBookmarks(bookmarks - 1);
  };

  return (
    <div className={`bga${inline ? " bga-inline" : ""}`} aria-label="Add-ons for this order">
      {inline ? (
        <span className="bga-sep" role="presentation">
          <span>Add-ons</span>
        </span>
      ) : (
        <span className="bga-head">Add-ons for this order</span>
      )}

      <div className={`bga-row bga-bm${bookmarks > 0 ? " on" : ""}`}>
        {inline ? (
          <span className="bga-ic bga-ic-bm" aria-hidden="true">
            <Bookmark size={16} />
            {bookmarks > 0 && <i className="bga-ic-n">{bookmarks}</i>}
          </span>
        ) : (
          <BookmarkArt count={bookmarks} />
        )}
        <span className="bga-txt">
          <b>Bookmarks</b>
          <small>
            {bookmarks > freeBookmarks ? (
              <>
                Free + {bookmarks - freeBookmarks} × ₹{BAG_BOOKMARK_UNIT} ={" "}
                <b className="bga-bm-paid">₹{(bookmarks - freeBookmarks) * BAG_BOOKMARK_UNIT}</b>
              </>
            ) : bookmarks > 0 ? (
              <>
                <Check size={11} strokeWidth={3} /> Added · free
                {bookmarks === freeBookmarks ? ` · more ₹${BAG_BOOKMARK_UNIT} each` : ""}
              </>
            ) : (
              `Free with your order · more ₹${BAG_BOOKMARK_UNIT} each`
            )}
          </small>
        </span>
        <span className="bga-stepper" role="group" aria-label="Bookmarks">
          <button type="button" onClick={dec} disabled={bookmarks <= 0} aria-label="Remove a bookmark">
            −
          </button>
          <motion.span
            key={bookmarks}
            className="bga-step-n"
            initial={{ scale: 1.6, color: "#fb8500" }}
            animate={{ scale: 1, color: "#1c1814" }}
            transition={{ type: "spring", stiffness: 500, damping: 16 }}
            aria-live="polite"
          >
            {bookmarks}
          </motion.span>
          <button
            type="button"
            onClick={inc}
            aria-disabled={bookmarks >= MAX_BAG_BOOKMARKS}
            aria-label="Add a bookmark"
          >
            +
          </button>
        </span>
      </div>

      {/* Delivery: Standard is the default, so only Faster is offered as an opt-in */}
      <button
        type="button"
        role="checkbox"
        aria-checked={faster}
        className={`bga-fast${faster ? " on" : ""}`}
        onClick={() => {
          buzz(10);
          onFaster(!faster);
        }}
      >
        {inline && (
          <span className="bga-ic bga-ic-fast" aria-hidden="true">
            <Zap size={16} />
          </span>
        )}
        <span className="bga-fast-txt">
          <b>
            Faster delivery {!inline && <Zap size={15} aria-hidden="true" />}
          </b>
          <small>{fasterEta && `Arrives ${fasterEta} · `}{fasterWas > 0 && <s>₹{fasterWas}</s>} +₹{fasterExtra}</small>
        </span>
        <span className="bga-check" aria-hidden="true">
          {faster && <Check size={13} strokeWidth={3.5} />}
        </span>
      </button>

      {inline && onPincode && !thunderAvailable && (
        <ThunderCheck pincode={pincode} onPincode={onPincode} name={thunderName} />
      )}

      {thunderAvailable && onThunder && (
        <button
          type="button"
          role="checkbox"
          aria-checked={thunder}
          className={`bga-fast bga-thd${thunder ? " on" : ""}`}
          onClick={() => {
            buzz(10);
            onThunder(!thunder);
          }}
        >
          {inline && (
            <span className="bga-ic bga-ic-thd" aria-hidden="true">
              <Zap size={16} strokeWidth={2.4} />
            </span>
          )}
          <span className="bga-fast-txt">
            <b>
              {thunderName}{" "}
              {!inline && (
                <span className="thd-badge" aria-hidden="true">
                  <Zap size={13} strokeWidth={2.4} />
                </span>
              )}
            </b>
            <small>
              {inline && thunderCityName ? `${thunderCityName} · ` : ""}Arrives {thunderDate} · +₹{thunderFee}
            </small>
          </span>
          <span className="bga-check" aria-hidden="true">
            {thunder && <Check size={13} strokeWidth={3.5} />}
          </span>
        </button>
      )}
    </div>
  );
}

// Thunder row before we know it's possible: ask for the pincode in place,
// or say it isn't available there yet.
function ThunderCheck({ pincode, onPincode, name }) {
  const pin = String(pincode || "").replace(/\D/g, "");
  const [editing, setEditing] = useState(false); // "Try another" was tapped
  const [draft, setDraft] = useState("");
  const known = pin.length === 6 && !editing;
  return (
    <div className={`bga-fast bga-thd bga-thd-check${known ? " is-no" : ""}`}>
      <span className="bga-ic bga-ic-thd" aria-hidden="true">
        <Zap size={16} strokeWidth={2.4} />
      </span>
      <span className="bga-fast-txt">
        <b>{name}</b>
        <small>
          {known ? (
            <>
              Not available at {pin} yet{" "}
              <button
                type="button"
                className="bga-pin-change"
                onClick={() => {
                  setDraft("");
                  setEditing(true);
                }}
              >
                Try another
              </button>
            </>
          ) : (
            "Enter pincode to check if it reaches you"
          )}
        </small>
      </span>
      {!known && (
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
              setEditing(false);
              onPincode(v);
            }
          }}
        />
      )}
    </div>
  );
}
