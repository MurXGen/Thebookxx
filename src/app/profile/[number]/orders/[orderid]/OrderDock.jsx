"use client";
// Everything fixed to the bottom of the order page, stacked: help icons, the
// "pay online" bar, then the install card. What isn't there leaves no gap, and
// the page keeps exactly enough room under it.
import "./OrderDock.styles.css";
import { useEffect, useRef } from "react";

export default function OrderDock({ icons, payRef, children }) {
  const bars = useRef(null);
  useEffect(() => {
    const el = bars.current;
    const root = document.documentElement;
    const ro = new ResizeObserver(() => root.style.setProperty("--dock-h", `${el.offsetHeight}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty("--dock-h");
    };
  }, []);
  return (
    <div className="odk">
      {icons}
      <div className="odk-bars" ref={bars}>
        <div ref={payRef} className="odk-pay" />
        {children}
      </div>
    </div>
  );
}
