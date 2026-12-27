"use client";
// The one slide-up sheet for the store ("Marker" theme). Styles: app/marker.css.
//
//   <AnimatePresence>
//     {open && (
//       <Sheet onClose={() => setOpen(false)} title="Sort by" sub="Pick one">…</Sheet>
//     )}
//   </AnimatePresence>
//
// Phone: slides up, drag the top down to close. From 769px: a centred card that rises in.
import { useEffect, useId, useRef, useState } from "react";
import { motion, useDragControls, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";

const stack = []; // open sheets, last one on top: only that one answers Escape
let oldOverflow = "";

export default function Sheet({
  onClose,
  title, // leave out when the sheet draws its own top
  sub,
  icon,
  action, // small extra button beside the close button
  label, // name for screen readers when there is no title
  z,
  className = "",
  as = "div", // "form" when the whole sheet is one form
  children,
  ...rest
}) {
  const id = useId();
  const panel = useRef(null);
  const close = useRef(onClose);
  const drag = useDragControls();
  const still = useReducedMotion();
  const [side, setSide] = useState(() => typeof window !== "undefined" && window.matchMedia("(min-width: 769px)").matches);
  const Panel = as === "form" ? motion.form : motion.div;
  const away = side ? { opacity: 0, y: 28 } : { y: "100%" };

  useEffect(() => {
    close.current = onClose;
  });

  // A fold phone can be opened or shut while the sheet is up
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 769px)");
    const turn = () => setSide(mq.matches);
    mq.addEventListener("change", turn);
    return () => mq.removeEventListener("change", turn);
  }, []);

  useEffect(() => {
    const before = document.activeElement;
    if (!stack.length) {
      oldOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
    }
    stack.push(id);
    const el = panel.current;
    if (el && !el.contains(before)) el.focus({ preventScroll: true });
    const onKey = (e) => {
      if (e.key === "Escape" && stack[stack.length - 1] === id) close.current?.();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      stack.splice(stack.indexOf(id), 1);
      if (!stack.length) document.body.style.overflow = oldOverflow;
      if (before?.isConnected) before.focus?.({ preventScroll: true });
    };
  }, [id]);

  const grab = (e) => {
    if (!side && !e.target.closest("button, a, input")) drag.start(e);
  };

  return (
    <motion.div
      className="bill-modal-overlay"
      style={z ? { zIndex: z } : undefined}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={onClose}
    >
      <Panel
        ref={panel}
        className={`bill-modal sheet ${className}`.trim()}
        role="dialog"
        aria-modal="true"
        aria-label={title ? undefined : label}
        aria-labelledby={title ? id : undefined}
        tabIndex={-1}
        initial={away}
        animate={{ opacity: 1, y: 0 }}
        exit={away}
        transition={still ? { duration: 0 } : { duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
        drag={side ? false : "y"}
        dragListener={false}
        dragControls={drag}
        dragConstraints={{ top: 0, bottom: 0 }}
        dragElastic={{ top: 0, bottom: 0.7 }}
        onDragEnd={(e, info) => {
          if (info.offset.y > 110 || info.velocity.y > 600) onClose?.();
        }}
        {...rest}
      >
        <div className={`sheet-top${title ? "" : " bare"}`} onPointerDown={grab}>
          <span className="sheet-grab" aria-hidden="true" />
          {title && (
            <div className="sheet-head">
              <div className="sheet-head-tx">
                <span className="sheet-title" id={id}>
                  {icon}
                  <span><span className="sheet-mark">{title}</span></span>
                </span>
                {sub && <span className="sheet-sub">{sub}</span>}
              </div>
              {action}
              <button type="button" className="sheet-x" aria-label="Close" onClick={onClose}>
                <X size={20} />
              </button>
            </div>
          )}
        </div>
        {children}
      </Panel>
    </motion.div>
  );
}
