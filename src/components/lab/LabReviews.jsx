"use client";
import { useEffect, useRef, useState } from "react";
import { optImg } from "@/lib/optImg";
import LabCommunity from "./LabCommunity";
import ReaderTrust, { Stars } from "./ReaderTrust";
import { LAB_REVIEWS } from "./reviewsData";

const SPEED = 30; // px a second
const REST = 2200; // wait this long after a swipe before moving again

// A row that drifts by itself and can still be swiped. The list is there twice;
// passing the first copy jumps back by exactly its length, which can't be seen.
function useDrift(ref) {
  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let frame = 0;
    let before = 0;
    let x = el.scrollLeft;
    let hover = false;
    let touching = false;
    let restUntil = 0;

    const step = (t) => {
      frame = requestAnimationFrame(step);
      const dt = Math.min(64, t - before);
      before = t;
      const half = el.scrollWidth / 2;
      if (hover || touching || t < restUntil) {
        x = el.scrollLeft; // the reader is moving it
        return;
      }
      x += (SPEED * dt) / 1000;
      if (x >= half) x -= half;
      el.scrollLeft = x;
    };

    const rest = () => (restUntil = performance.now() + REST);
    const enter = (e) => e.pointerType === "mouse" && (hover = true);
    const leave = () => (hover = false);
    const down = () => (touching = true);
    const up = () => {
      touching = false;
      rest();
    };
    const focus = () => (hover = true);
    // Only runs while on screen
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(frame);
      if (e.isIntersecting) {
        before = performance.now();
        frame = requestAnimationFrame(step);
      }
    });
    io.observe(el);
    const on = [["pointerenter", enter], ["pointerleave", leave], ["touchstart", down], ["touchend", up], ["touchcancel", up], ["wheel", rest], ["focus", focus], ["blur", leave]];
    on.forEach(([n, f]) => el.addEventListener(n, f, { passive: true }));
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      on.forEach(([n, f]) => el.removeEventListener(n, f));
    };
  }, [ref]);
}

const DOTS = Math.ceil(LAB_REVIEWS.length / 2); // one per photo + review pair
const INSET = 20;

// Where each pair starts, and how long one copy of the list is
const measure = (el) => {
  const li = el.querySelectorAll("ul:first-child > li");
  const x0 = li[0].offsetLeft;
  return { at: Array.from({ length: DOTS }, (_, i) => li[i * 2].offsetLeft - x0), half: el.scrollWidth / 2 };
};

export default function LabReviews({ rating }) {
  const ref = useRef(null);
  const row = useRef(null);
  const [seen, setSeen] = useState(false);
  const [near, setNear] = useState(false); // the second copy is only needed once the row can be seen
  const [dot, setDot] = useState(0);
  useDrift(row);

  // The lit dot follows the row, whether it drifts or is swiped
  const onScroll = () => {
    const el = row.current;
    const { at, half } = measure(el);
    const x = (el.scrollLeft + INSET + 90) % half;
    let i = DOTS - 1;
    while (i > 0 && at[i] > x) i--;
    setDot(i);
  };
  const goTo = (i) => {
    const el = row.current;
    const { at, half } = measure(el);
    const max = el.scrollWidth - el.clientWidth;
    const spots = [at[i] - INSET, at[i] - INSET + half].filter((v) => v >= 0 && v <= max);
    const left = spots.sort((a, b) => Math.abs(a - el.scrollLeft) - Math.abs(b - el.scrollLeft))[0] ?? 0;
    el.dispatchEvent(new Event("wheel")); // lets the drift rest first
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({ left, behavior: calm ? "auto" : "smooth" });
  };

  useEffect(() => {
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setNear(true);
          io.disconnect();
        }
      },
      { rootMargin: "600px 0px" },
    );
    if (ref.current) io.observe(ref.current);
    return () => io.disconnect();
  }, []);

  return (
    <section ref={ref} id="hs-reviews" className={`lr${seen ? " seen" : ""}`} aria-labelledby="lr-h">
      <div className="lr-head">
        <h2 id="lr-h">
          Read by people <span className="lab-mark">like you</span>
        </h2>
        <ReaderTrust rating={rating} />
      </div>
      <div className="lr-view">
        <div className="lr-row" ref={row} onScroll={onScroll} tabIndex={0} role="region" aria-label="Reader photos and reviews">
        {(near ? [0, 1] : [0]).map((copy) => (
          <ul key={copy} aria-hidden={copy === 1 || undefined}>
            {LAB_REVIEWS.map((r) =>
              r.img ? (
                <li key={r.img} className={`lr-pic${r.wide ? " wide" : ""}`}>
                  <img src={optImg(r.img, r.wide ? 320 : 180)} alt={r.alt} loading="lazy" decoding="async" draggable={false} />
                </li>
              ) : (
                <li key={r.text} className="lr-say">
                  <Stars value={r.stars} label={`${r.stars} out of 5`} />
                  <p>{r.text}</p>
                  <small>{r.book ? `On ${r.book}` : "TheBookX reader"}</small>
                </li>
              ),
            )}
          </ul>
        ))}
      </div>
      </div>
      <div className="lr-dots" role="group" aria-label="Choose a review">
        {Array.from({ length: DOTS }, (_, i) => (
          <button key={i} type="button" aria-label={`Review ${i + 1} of ${DOTS}`} aria-current={i === dot || undefined} onClick={() => goTo(i)} data-no-busy />
        ))}
      </div>
      <LabCommunity />
    </section>
  );
}
