"use client";
// Express at the offer price, shown in the bag for orders up to ₹999. Claiming
// it ticks Faster delivery; skipping leaves the order on Standard. When Thunder
// reaches the shopper's pincode it's a second option, at its usual price.
import { useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence } from "framer-motion";
import { Truck, Zap } from "lucide-react";
import PromoShow, { clamp, drawSprite, FADE, TURN } from "@/components/PromoShow";
import useInBrowser from "@/lib/useInBrowser";

const LOOP = 8; // seconds
const SHEETS = ["expressBox", "expressBoxStill", "watch"];

// The watch: one still, sharp picture. The hand and the filled part are drawn on
// it every frame, so they stay crisp at any size.
const WATCH = { w: 760, h: 860 };
// The dial in that picture: middle, and where 3 and 12 o'clock land
const DIAL = { x: 387.5, y: 487.9, right: [262.8, 32.5], up: [26.5, -271.2] };
const START = 0.75; // the hand sets off
const LAP = 1.15; // once round
const REST = 0.3; // a beat at 12 before the next lap

function drawWatch(ctx, img, t, x, y, size, alpha) {
  if (t < 0 || alpha <= 0) return;
  const e = 1 - (1 - clamp(t / 0.8)) ** 3;
  const run = Math.max(0, t - START);
  const lap = run % (LAP + REST);
  const p = clamp(lap / LAP);
  const go = p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2; // quick in the middle
  const angle = go * Math.PI * 2;
  const rest = clamp((lap - LAP) / REST); // 0 → 1 while it waits at 12
  const kick = lap > LAP ? Math.sin(rest * Math.PI) * 0.035 : 0; // a small jump as it lands
  const k = (size / WATCH.h) * (0.7 + 0.3 * e) * (1 + kick);

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y + (1 - e) * size * 0.3 + Math.sin(t * 1.5) * 3 * e);
  ctx.rotate((1 - e) * 0.5 + Math.sin(t * 1.1) * 0.02);
  ctx.scale(k, k);
  ctx.drawImage(img, -WATCH.w / 2, -WATCH.h / 2);

  // From here 1 = the dial's edge, y up
  ctx.transform(DIAL.right[0], DIAL.right[1], DIAL.up[0], DIAL.up[1], DIAL.x - WATCH.w / 2, DIAL.y - WATCH.h / 2);
  // How far it has gone, behind the marks and the logo
  ctx.globalCompositeOperation = "multiply";
  ctx.globalAlpha = alpha * (1 - rest);
  ctx.fillStyle = "#ffb45e";
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, 0.78, Math.PI / 2, Math.PI / 2 - angle, true);
  ctx.closePath();
  if (angle > 0.001) ctx.fill();
  ctx.globalCompositeOperation = "source-over";
  ctx.globalAlpha = alpha;
  // The hand, its soft shadow first
  for (const [dx, dy, style] of [
    [0.018, -0.03, "rgba(60, 25, 0, .22)"],
    [0, 0, "#1f1206"],
  ]) {
    ctx.save();
    ctx.translate(dx, dy);
    ctx.rotate(-angle);
    ctx.fillStyle = style;
    ctx.beginPath();
    ctx.moveTo(-0.04, -0.2);
    ctx.lineTo(0.04, -0.2);
    ctx.lineTo(0.014, 0.76);
    ctx.lineTo(-0.014, 0.76);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  for (const [r, style] of [
    [0.095, "#1f1206"],
    [0.06, "#ff8a0f"],
  ]) {
    ctx.fillStyle = style;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawScene(ctx, imgs, t, W, H) {
  const alpha = clamp(t / 0.2) * clamp((LOOP - t) / FADE);
  const S = Math.min(H, W / 1.22);
  const x = W / 2 - S * 0.17;
  const y = H * 0.42;
  const size = S * 0.86;
  if (t < TURN) drawSprite(ctx, imgs.expressBox, "expressBox", { t, length: LOOP, x, y, size, alpha, rise: 0.2 });
  else {
    ctx.globalAlpha = alpha;
    ctx.drawImage(imgs.expressBoxStill, x - size / 2, y - size / 2 + Math.sin(t * 1.5) * 4, size, size);
  }
  drawWatch(ctx, imgs.watch, t - 0.15, W / 2 + S * 0.27, H * 0.5, S * 0.72, alpha);
}

// thunder: { price, when, plus } or null. plus = the standard charge that still
// applies with it, when Express would have replaced that.
// onApply("express" | "thunder")
export default function ExpressOffer({ open, price, was, when, usual, thunder, onApply, onClose }) {
  const inBrowser = useInBrowser();
  const [pick, setPick] = useState("express");
  if (!inBrowser) return null;
  const speedy = !!thunder && pick === "thunder";
  const options = thunder && (
    <div className="gs-opts" role="radiogroup" aria-label="Delivery speed">
      {[
        { k: "express", Icon: Truck, name: "Express delivery", when, price, was },
        { k: "thunder", Icon: Zap, name: "Thunder delivery", when: thunder.when, price: thunder.price, plus: thunder.plus },
      ].map((o) => (
        <button key={o.k} type="button" role="radio" aria-checked={pick === o.k} data-no-busy onClick={() => setPick(o.k)}>
          <o.Icon size={24} aria-hidden="true" />
          <span>
            <b>{o.name}</b>
            <small>Arrives {o.when}</small>
          </span>
          <span className="gs-cost">
            <b>
              {o.was > 0 && <s>₹{o.was}</s>} ₹{o.price}
            </b>
            {o.plus > 0 && <small>+ ₹{o.plus} delivery</small>}
          </span>
        </button>
      ))}
    </div>
  );
  return createPortal(
    <AnimatePresence>
      {open && (
        <PromoShow
          tab="Limited offer"
          title={`Limited offer: Express delivery for ₹${price} instead of ₹${was}. ${thunder ? `Or Thunder delivery for ₹${thunder.price}, arrives ${thunder.when}. Express arrives` : "Arrives"} ${when}${usual ? ` instead of ${usual} with standard delivery` : ""}.`}
          sheets={SHEETS}
          draw={drawScene}
          loop={LOOP}
          stillAt={1.5}
          words={
            <div>
              <b>{thunder ? "Get your books sooner" : "Express delivery"}</b>
              {usual && (
                <span className="gs-usual">
                  Standard <s>{usual}</s>
                </span>
              )}
              {!thunder && (
                <span className="gs-pill gs-when">
                  Arrives <i>{when}</i>
                </span>
              )}
            </div>
          }
          stage={
            !thunder && (
              <p className="gs-price">
                <s>₹{was}</s> <b>₹{price}</b>
              </p>
            )
          }
          options={options}
          claim={speedy ? `Add Thunder for ₹${thunder.price}` : thunder ? `Claim Express at ₹${price}` : `Claim it at ₹${price}`}
          onApply={() => onApply(speedy ? "thunder" : "express")}
          onClose={onClose}
        />
      )}
    </AnimatePresence>,
    document.body,
  );
}
