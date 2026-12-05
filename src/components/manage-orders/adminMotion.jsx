"use client";

// Motion helpers for the admin pages (Post bookings, Collections).
// Every animation respects the OS "Reduce motion" setting.

import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Loader2 } from "lucide-react";

export const EASE = [0.22, 1, 0.36, 1];

// Spinner: the wrapper rotates (an HTML box, so the browser can keep it turning
// while the page is busy, e.g. reading a big xlsx). An SVG rotated directly
// freezes whenever the main thread is busy.
export function Spin({ size = 16 }) {
  return (
    <span className="am-spin" aria-hidden="true">
      <Loader2 size={size} />
    </span>
  );
}

// Number that counts up to `value` (from 0 on first show, then from the last
// value). `format` turns the number into text.
export function CountUp({ value, format = (n) => String(Math.round(n)), duration = 0.9 }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(reduce ? value : 0);
  const from = useRef(reduce ? value : 0);
  useEffect(() => {
    const target = Number(value) || 0;
    if (reduce) {
      from.current = target;
      setShown(target);
      return undefined;
    }
    const start = performance.now();
    const a = from.current;
    let raf = 0;
    const tick = (t) => {
      const p = Math.min(1, (t - start) / (duration * 1000));
      const e = 1 - Math.pow(1 - p, 3);
      const v = a + (target - a) * e;
      setShown(v);
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      from.current = target;
    };
  }, [value, reduce, duration]);
  return <span className="am-num">{format(shown)}</span>;
}

// Section that fades and rises in; `i` staggers siblings.
export function Reveal({ as = "section", i = 0, className, children, ...rest }) {
  const reduce = useReducedMotion();
  const Tag = motion[as] || motion.section;
  return (
    <Tag
      className={className}
      initial={reduce ? false : { opacity: 0, y: 14 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.42, ease: EASE, delay: reduce ? 0 : Math.min(i, 8) * 0.05 }}
      {...rest}
    >
      {children}
    </Tag>
  );
}

// Segmented control with a sliding active pill.
export function Seg({ id, items, value, onChange, label, className = "", size }) {
  const reduce = useReducedMotion();
  const box = useRef(null);
  // Keep the chosen option visible when the row scrolls sideways (phones).
  useEffect(() => {
    const el = box.current;
    const on = el?.querySelector("button.on");
    if (!on) return;
    let sc = el;
    while (sc && sc !== document.body && !(sc.scrollWidth > sc.clientWidth + 1 && /auto|scroll/.test(getComputedStyle(sc).overflowX))) {
      sc = sc.parentElement;
    }
    if (!sc || sc === document.body) return;
    const r = on.getBoundingClientRect();
    const box2 = sc.getBoundingClientRect();
    if (r.left < box2.left || r.right > box2.right) {
      sc.scrollBy({ left: r.left - box2.left - 12, behavior: reduce ? "auto" : "smooth" });
    }
  }, [value, reduce]);
  return (
    <div ref={box} className={`pb-seg am-seg${size ? ` ${size}` : ""} ${className}`} role="tablist" aria-label={label}>
      {items.map(([k, l]) => {
        const on = value === k;
        return (
          <button key={k} type="button" role="tab" aria-selected={on} className={on ? "on" : ""} onClick={() => onChange(k)}>
            {on && (
              <motion.span
                layoutId={`am-seg-${id}`}
                className="am-seg-pill"
                transition={reduce ? { duration: 0 } : { type: "spring", stiffness: 520, damping: 38 }}
              />
            )}
            <span className="am-seg-l">{l}</span>
          </button>
        );
      })}
    </div>
  );
}

// Shimmer placeholder block.
export function Skel({ w = "100%", h = 14, r = 8, style }) {
  return <span className="am-skel" style={{ width: w, height: h, borderRadius: r, ...style }} />;
}

// Filter state that survives reloads: read from the URL (?key=…) first, then
// this device (localStorage), else the default. Changes update both, keeping
// the rest of the URL (e.g. ?view=…) as it is.
export function useStickyParams(storeKey, defaults) {
  const [state, setState] = useState(defaults);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let saved = {};
    try {
      saved = JSON.parse(localStorage.getItem(storeKey) || "{}") || {};
    } catch {}
    const q = new URLSearchParams(window.location.search);
    const next = { ...defaults };
    Object.keys(defaults).forEach((k) => {
      if (q.get(k)) next[k] = q.get(k);
      else if (saved[k] != null && saved[k] !== "") next[k] = String(saved[k]);
    });
    setState(next);
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storeKey]);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(storeKey, JSON.stringify(state));
    } catch {}
    try {
      const url = new URL(window.location.href);
      Object.keys(defaults).forEach((k) => {
        if (state[k] && state[k] !== defaults[k]) url.searchParams.set(k, state[k]);
        else url.searchParams.delete(k);
      });
      window.history.replaceState(window.history.state, "", url);
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, storeKey, ready]);
  const set = (k, v) => setState((s) => ({ ...s, [k]: v }));
  return [state, set, setState];
}
