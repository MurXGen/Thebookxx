"use client";

// The admin's one loader: a few short lines that rise and fall in a wave.
// Drop-in for lucide's <Loader2 size className />: old spinner classes
// (mo-spin, vz-spin, animate-spin…) are ignored so the lines never rotate.

import "./LineLoader.css";

function clean(className) {
  return String(className || "")
    .split(/\s+/)
    .filter((c) => c && !/spin/i.test(c))
    .join(" ");
}

export default function LineLoader({ size = 16, className = "", "aria-label": label }) {
  const cls = clean(className);
  return (
    <span
      className={`tbx-lines${cls ? ` ${cls}` : ""}`}
      style={{ "--ll": `${size}px` }}
      role={label ? "status" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
    >
      <i />
      <i />
      <i />
      <i />
    </span>
  );
}

// Block loader for a whole page or panel (spans only, so it fits inside <p>).
export function PageLoader({ full = false, label = "Loading" }) {
  return (
    <span className={`tbx-lines-page${full ? " full" : ""}`} role="status" aria-live="polite">
      <span className="tbx-lines big" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
        <i />
      </span>
      <span className="tbx-lines-sr">{label}</span>
    </span>
  );
}
