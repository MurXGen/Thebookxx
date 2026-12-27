"use client";
// The two free gifts, like a small advert that keeps playing:
//   1. the parcel (free delivery) and the bookmark turn in and drift
//   2. an open box of books with the bookmark in it
import PromoShow, { clamp, drawSprite, FADE, loadSheets } from "@/components/PromoShow";

const SHEETS = ["parcel", "bookmark", "box"];
export const loadGiftSheets = () => loadSheets(SHEETS);

// Seconds
const SCENE_1 = 4.2;
const LOOP = 8;

function drawScene(ctx, imgs, t, W, H) {
  const fade = (from, to) => clamp((t - from) / 0.2) * clamp((to - t) / FADE);
  const S = Math.min(H, W / 1.22); // narrow screens: a little smaller, never cut off
  if (t < SCENE_1) {
    const alpha = fade(0, SCENE_1);
    drawSprite(ctx, imgs.bookmark, "bookmark", { t: t - 0.16, length: SCENE_1, x: W / 2 + S * 0.29, y: H * 0.45, size: S * 0.92, alpha: alpha * clamp((t - 0.16) / 0.2) });
    drawSprite(ctx, imgs.parcel, "parcel", { t, length: SCENE_1, x: W / 2 - S * 0.2, y: H * 0.47, size: S * 0.8, alpha });
  } else {
    drawSprite(ctx, imgs.box, "box", { t: t - SCENE_1, length: LOOP - SCENE_1, x: W / 2, y: H * 0.5, size: S * 1.12, rise: 0.12, alpha: fade(SCENE_1, LOOP) });
  }
}

export default function GiftShow({ onApply, onClose }) {
  return (
    <PromoShow
      tab="2 free gifts"
      title="Two free gifts: free delivery and a free bookmark"
      sheets={SHEETS}
      draw={drawScene}
      loop={LOOP}
      stillAt={3}
      sceneAt={(t) => (t < SCENE_1 - FADE || t > LOOP - FADE ? 1 : 2)}
      words={
        <>
          <div className="gs-w1">
            <b>Your 2 gifts are here</b>
            <span className="gs-pill">
              <i>₹0</i> delivery <em /> <i>₹0</i> bookmark
            </span>
          </div>
          <div className="gs-w2">
            <span>Packed with</span>
            <b>your order</b>
          </div>
        </>
      }
      stage={
        <>
          <p className="gs-free gs-l">
            Delivery <b>FREE</b>
          </p>
          <p className="gs-free gs-r">
            Bookmark <b>FREE</b>
          </p>
        </>
      }
      claim="Claim my free gifts"
      onApply={onApply}
      onClose={onClose}
    />
  );
}
