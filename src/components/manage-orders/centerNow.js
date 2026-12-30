// Time charts open with the current hour, day or month in the middle.
import { useEffect, useRef } from "react";

// Empty slots needed either side so bar `cur` (of `n`) can sit in the middle
// when `view` bars are on screen.
export const sideSlots = (n, cur, view) => {
  const half = Math.floor(view / 2);
  return { before: Math.max(0, half - cur), after: Math.max(0, half - (n - 1 - cur)) };
};
export const odd = (n) => (n % 2 ? n : n + 1);

// Hours to draw for today: a rolling day around now, reaching into yesterday
// (below 0) or tomorrow (24 and up). Any other period keeps its own 24 hours.
export const hourSlots = (isToday, now) => {
  const from = isToday ? Math.min(0, now - 12) : 0;
  const to = isToday ? Math.max(23, now + 12) : 23;
  return Array.from({ length: to - from + 1 }, (_, i) => from + i);
};

// Put the ref on the sideways scroller and `data-mid` on the bar to centre.
// Runs again when `key` or the width changes, never while someone is scrolling.
export function useCenterNow(key) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let width = 0;
    const center = () => {
      if (el.clientWidth === width) return;
      const mid = el.querySelector("[data-mid]");
      if (!mid) return;
      width = el.clientWidth;
      const a = el.getBoundingClientRect();
      const b = mid.getBoundingClientRect();
      el.scrollTo({ left: el.scrollLeft + b.left + b.width / 2 - a.left - a.width / 2, behavior: "instant" });
    };
    center();
    const ro = new ResizeObserver(center);
    ro.observe(el);
    return () => ro.disconnect();
  }, [key]);
  return ref;
}
