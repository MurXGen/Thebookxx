"use client";
// Every button tapped: a small bounce, and its right arrow runs off to the right
// and comes back in from the left.
import { useEffect } from "react";

const BUTTONS = 'button, a[href], [role="button"]';

// `scale` is apart from `transform`, so a button's own transform stays.
function bounce(el) {
  // Whole cards, page backdrops and links inside a sentence are not buttons to the eye
  const { width, height } = el.getBoundingClientRect();
  if (!width || height > 150 || (el.tagName === "A" && getComputedStyle(el).display === "inline")) return;
  const k = Math.min(0.05, 12 / width); // a wide bar moves as many pixels as a small button
  el.animate([{ scale: 1 }, { scale: 1 - k, offset: 0.28 }, { scale: 1 + k * 0.6, offset: 0.6 }, { scale: 1 }], { duration: 340, easing: "ease-in-out" });
}

function slide(el) {
  for (const a of el.querySelectorAll(".lucide-arrow-right, .lucide-chevron-right")) {
    // One turned to point down (an open section) stays where it is
    const s = getComputedStyle(a);
    if (Math.abs(new DOMMatrix(s.transform === "none" ? "" : s.transform).b) > 0.1 || (s.rotate && s.rotate !== "none")) continue;
    a.animate(
      [
        { translate: "0", opacity: 1 },
        { translate: "14px", opacity: 0, offset: 0.4, easing: "steps(1, end)" },
        { translate: "-12px", opacity: 0, offset: 0.41 },
        { translate: "0", opacity: 1 },
      ],
      { duration: 520, easing: "cubic-bezier(.4, 0, .2, 1)" },
    );
  }
}

export default function ArrowSlide() {
  useEffect(() => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onClick = (e) => {
      const el = e.target.closest?.(BUTTONS);
      if (!el || el.disabled || calm.matches) return;
      try {
        bounce(el);
        slide(el);
      } catch {} // decoration only: never in the way of the tap
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);
  return null;
}
