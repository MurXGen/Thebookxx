"use client";
import "./PromoShow.styles.css";

// The dark, warm offer sheet with a 3D scene that keeps playing, used by the two
// free gifts (GiftShow: a filmed scene) and the Express offer (ExpressOffer: drawn). It stays until the
// shopper claims, skips or closes it.
//
// The things in the scene are real 3D pictures: one sheet each in /public/gifts,
// 24 turning frames (12 to arrive, 12 of slow drift), drawn on a canvas.
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, X } from "lucide-react";

const SHEETS = {
  // Express: the box turns in, then one large sharp picture of it; the watch is
  // one picture too (ExpressOffer draws its hand)
  expressBox: { src: "/gifts/express-box.webp", w: 560, h: 560 },
  expressBoxStill: { src: "/gifts/express-box-still.webp", w: 960, h: 960 },
  watch: { src: "/gifts/watch.webp", w: 760, h: 860 },
};
const COLS = 8;
const ARRIVE = 12; // frames 0–11 turn in, 12–23 drift
export const TURN = 0.85; // seconds to arrive
export const FADE = 0.35;

const ready = {}; // sheet → promise, so each downloads once
export const loadSheets = (keys) =>
  Promise.all(
    keys.map(
      (k) =>
        (ready[k] ||= (async () => {
          const img = new Image();
          img.src = SHEETS[k].src;
          await img.decode();
          return [k, img];
        })()),
    ),
  )
    .then(Object.fromEntries)
    .catch(() => {
      keys.forEach((k) => delete ready[k]); // offline: the words still show, try again next time
      return null;
    });

export const clamp = (n) => Math.max(0, Math.min(1, n));
const out = (n) => 1 - (1 - n) ** 3;

// One thing: its frame for this moment, eased up from below, then floating.
export function drawSprite(ctx, img, key, { t, length, x, y, size, alpha, rise = 0.34 }) {
  if (t < 0 || alpha <= 0) return;
  const { w, h } = SHEETS[key];
  const n = clamp(t / TURN);
  const settled = n >= 1;
  const f = settled ? ARRIVE + clamp((t - TURN) / (length - TURN)) * (23 - ARRIVE) : n * ARRIVE;
  const e = out(n);
  const H = size * (0.72 + 0.28 * e);
  const W = (H * w) / h;
  const top = y + (1 - e) * size * rise + Math.sin(t * 1.5) * 4 * e;
  const frame = (i, a) => {
    ctx.globalAlpha = alpha * a;
    ctx.drawImage(img, (i % COLS) * w, Math.floor(i / COLS) * h, w, h, x - W / 2, top - H / 2, W, H);
  };
  const i = Math.min(23, Math.floor(f));
  frame(i, 1);
  // The drift is slow, so the next frame melts in over this one
  if (settled && i < 23) frame(i + 1, f - i);
}

// draw(ctx, images, seconds, width, height) paints one moment of the loop.
// options: something to pick from, between the picture and the button.
// sceneAt(seconds) → 1 | 2 … picks which words show (data-scene).
// film: { still, clip } → a filmed scene behind the words, in place of the drawing.
export default function PromoShow({ film, tab, title, sheets, draw, loop, stillAt, sceneAt, words, stage, options, claim, onApply, onClose }) {
  const still = useReducedMotion();
  const [scene, setScene] = useState(1);
  const canvas = useRef(null);
  const card = useRef(null);
  const close = useRef(onClose);
  const show = useRef({ draw, loop, stillAt, sceneAt });
  useEffect(() => {
    close.current = onClose;
  });

  useEffect(() => {
    if (film) return;
    let raf = 0;
    let live = true;
    let ro;
    const { draw, loop, stillAt, sceneAt } = show.current;
    loadSheets(sheets).then((imgs) => {
      const c = canvas.current;
      if (!live || !imgs || !c) return;
      const ctx = c.getContext("2d");
      let W = 0;
      let H = 0;
      const size = () => {
        const dpr = Math.min(3, window.devicePixelRatio || 1);
        W = c.clientWidth;
        H = c.clientHeight;
        c.width = Math.round(W * dpr);
        c.height = Math.round(H * dpr);
        ctx.imageSmoothingQuality = "high";
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (still) {
          ctx.clearRect(0, 0, W, H);
          draw(ctx, imgs, stillAt, W, H);
        };
      };
      size();
      ro = new ResizeObserver(size);
      ro.observe(c);
      if (still) return;
      const from = performance.now();
      const tick = (now) => {
        const t = (Math.max(0, now - from) / 1000) % loop;
        ctx.clearRect(0, 0, W, H);
        draw(ctx, imgs, t, W, H);
        // The words change with the picture (only re-renders when it differs)
        if (sceneAt) setScene(sceneAt(t));
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    });
    return () => {
      live = false;
      cancelAnimationFrame(raf);
      ro?.disconnect();
    };
    // The scene is fixed for as long as the sheet is up
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [still]);

  // Escape closes it; the page behind stays put; focus goes back after.
  useEffect(() => {
    const before = document.activeElement;
    const root = document.documentElement;
    const was = root.style.overflow;
    root.style.overflow = "hidden";
    card.current?.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === "Escape") close.current?.();
      if (e.key !== "Tab") return;
      const all = [...card.current.querySelectorAll("button")];
      const at = all.indexOf(document.activeElement);
      const to = e.shiftKey ? (at <= 0 ? all.length - 1 : at - 1) : (at + 1) % all.length;
      e.preventDefault();
      all[to].focus();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      root.style.overflow = was;
      before?.focus?.({ preventScroll: true });
    };
  }, []);

  return (
    <motion.div
      className="gs-back"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.22 }}
      onClick={onClose}
    >
      <motion.div
        ref={card}
        tabIndex={-1}
        className={`gs${options ? " gs-two" : ""}${film ? " gs-real" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="gs-h"
        initial={still ? false : { y: "60%" }}
        animate={{ y: 0 }}
        exit={still ? undefined : { y: "60%" }}
        transition={{ type: "spring", stiffness: 300, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
      >
        {film && (
          <div className="gs-film" aria-hidden="true">
            <img src={film.still} alt="" width={960} height={1100} />
            {!still && <video src={film.clip} muted autoPlay loop playsInline preload="auto" onPlaying={(e) => e.currentTarget.classList.add("on")} />}
          </div>
        )}
        <span className="gs-tab">{tab}</span>
        <h2 id="gs-h" className="gs-sr">
          {title}
        </h2>
        <div className="gs-words" data-scene={scene} aria-hidden="true">
          {words}
        </div>
        {!film && (
          <div className="gs-stage" data-scene={scene} aria-hidden="true">
            <canvas ref={canvas} />
            {stage}
            <i className="gs-star" />
            <i className="gs-star" />
            <i className="gs-star" />
            <i className="gs-star" />
          </div>
        )}
        {options}
        <div className="gs-foot">
          <button type="button" className="gs-claim" onClick={onApply}>
            <span>
              {claim} <ArrowRight size={24} strokeWidth={2.6} aria-hidden="true" />
            </span>
          </button>
          <button type="button" className="gs-skip" onClick={onClose}>
            Skip for now
          </button>
        </div>
        <button type="button" className="gs-x" onClick={onClose} aria-label="Close">
          <X size={20} strokeWidth={2.6} aria-hidden="true" />
        </button>
      </motion.div>
    </motion.div>
  );
}
