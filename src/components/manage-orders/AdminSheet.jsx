"use client";

// Bottom sheet (phones) / centred dialog (desktop) for the admin pages.
// Rendered into <body> because the console's containers clip fixed children.
// Styles: .pb-sheet* in PostBookingsPanel.css.
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import "./PostBookingsPanel.css";

export default function AdminSheet({ title: heading, onClose, children, footer }) {
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  // Portal to <body>: the console's containers clip / transform fixed children.
  const dark = typeof document !== "undefined" && !!document.querySelector(".mo-dark");
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className={`pb-sheet-bg pb-vars${dark ? " pb-dark" : ""}`} onClick={onClose}>
      <div className="pb-sheet" role="dialog" aria-modal="true" aria-label={heading} onClick={(e) => e.stopPropagation()}>
        <div className="pb-sheet-h">
          <h2>{heading}</h2>
          <button type="button" className="pb-icon-btn" aria-label="Close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="pb-sheet-body">{children}</div>
        {footer && <div className="pb-sheet-f">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
