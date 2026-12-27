"use client";
// Express at the offer price, shown in the bag for orders up to ₹999. Claiming
// it ticks Faster delivery; skipping leaves the order on Standard.
import { createPortal } from "react-dom";
import { AnimatePresence } from "framer-motion";
import PromoShow, { clamp, drawSprite, FADE } from "@/components/PromoShow";
import useInBrowser from "@/lib/useInBrowser";

const LOOP = 6.5; // seconds
const SHEETS = ["express"];

function drawScene(ctx, imgs, t, W, H) {
  const alpha = clamp(t / 0.2) * clamp((LOOP - t) / FADE);
  drawSprite(ctx, imgs.express, "express", { t, length: LOOP, x: W / 2, y: H * 0.46, size: Math.min(H, W / 1.22) * 0.96, alpha, rise: 0.2 });
}

export default function ExpressOffer({ open, price, was, when, usual, onApply, onClose }) {
  const inBrowser = useInBrowser();
  if (!inBrowser) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <PromoShow
          tab="Limited offer"
          title={`Limited offer: Express delivery for ₹${price} instead of ₹${was}. Arrives ${when}${usual ? ` instead of ${usual} with standard delivery` : ""}.`}
          sheets={SHEETS}
          draw={drawScene}
          loop={LOOP}
          stillAt={3}
          words={
            <div>
              <b>Express delivery</b>
              {usual && (
                <span className="gs-usual">
                  Standard <s>{usual}</s>
                </span>
              )}
              <span className="gs-pill gs-when">
                Arrives <i>{when}</i>
              </span>
            </div>
          }
          stage={
            <p className="gs-price">
              <s>₹{was}</s> <b>₹{price}</b>
            </p>
          }
          claim={`Claim it at ₹${price}`}
          onApply={onApply}
          onClose={onClose}
        />
      )}
    </AnimatePresence>,
    document.body,
  );
}
