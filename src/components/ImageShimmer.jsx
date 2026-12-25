"use client";
import "./ImageShimmer.styles.css";
import { useEffect } from "react";

// One light shimmer for everything that is still loading, on every page.
// Only what is on the screen right now moves (data-shim): a page can hold
// hundreds of waiting covers, and moving them all made taps slow.
const BLOCKS = ".lk-wait, .image-skeleton-link, .book-image-wrapper > .image-skeleton, .la-photo.is-loading, .pdc-skel";

export default function ImageShimmer() {
  useEffect(() => {
    if (!("IntersectionObserver" in window)) return;
    const seen = new WeakSet();
    const waiting = (el) => el.tagName !== "IMG" || !el.complete;
    const io = new IntersectionObserver((list) => {
      for (const { target, isIntersecting } of list) {
        if (!waiting(target)) done(target);
        else target.toggleAttribute("data-shim", isIntersecting);
      }
    });
    const done = (el) => {
      io.unobserve(el);
      el.removeAttribute("data-shim");
    };
    const add = (el) => {
      if (seen.has(el) || !waiting(el)) return;
      seen.add(el);
      io.observe(el);
    };
    const scan = () => {
      timer = 0;
      for (const img of document.images) add(img);
      document.querySelectorAll(BLOCKS).forEach(add);
    };
    let timer = setTimeout(scan, 0);
    // Cards that come in later (more books, a new page): look again, at most
    // a few times a second
    const mo = new MutationObserver((list) => {
      if (!timer && list.some((m) => m.addedNodes.length)) timer = setTimeout(scan, 200);
    });
    mo.observe(document.body, { childList: true, subtree: true });
    const onEnd = (e) => e.target.tagName === "IMG" && seen.has(e.target) && done(e.target);
    document.addEventListener("load", onEnd, true);
    document.addEventListener("error", onEnd, true);
    return () => {
      clearTimeout(timer);
      io.disconnect();
      mo.disconnect();
      document.removeEventListener("load", onEnd, true);
      document.removeEventListener("error", onEnd, true);
    };
  }, []);
  return null;
}
