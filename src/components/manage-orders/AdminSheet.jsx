"use client";
// Every Manage Orders pop-up: the store's slide-up sheet (components/UI/Sheet)
// in the console's themed host, plus what office work needs on top of it.
//
//   <AnimatePresence>
//     {open && <AdminSheet title="Order bill" sub="#123456" onClose={close}>…</AdminSheet>}
//   </AnimatePresence>
//
//   fill    the children bring their own scrolling part and footer
//   side    from 769px: docked right, so the list behind stays readable
//   busy    a save is running, so it can't be closed
//   guard   typing in it, then closing, asks before throwing the text away
//   dirty   same, for sheets that know themselves whether something changed
//
// ask({ title, body, yes, no, danger }) is the console's window.confirm:
// it resolves true, false, or null when
// closed without choosing. <AskHost /> is mounted once, in page.js.
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence } from "framer-motion";
import Sheet from "../UI/Sheet";
import "./PostBookingsPanel.css"; // --pb-* colours used by the sheets of those pages
import "./AdminSheet.css";

const host = () => document.getElementById("mo-portal-host") || document.body;
const stop = (e) => e.stopPropagation();
const CAN_FOCUS = 'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';

// Tab goes round inside the sheet instead of into the page behind it.
const keepTab = (e) => {
  if (e.key !== "Tab") return;
  const all = [...e.currentTarget.querySelectorAll(CAN_FOCUS)].filter((x) => x.offsetParent);
  if (!all.length) return;
  const at = document.activeElement;
  const end = e.shiftKey ? all[0] : all[all.length - 1];
  if (at !== end && at !== e.currentTarget) return;
  e.preventDefault();
  (e.shiftKey ? all[all.length - 1] : all[0]).focus();
};

export default function AdminSheet({
  title,
  sub,
  icon,
  action,
  label,
  onClose,
  footer,
  fill,
  side,
  size = "",
  busy,
  guard,
  dirty,
  className = "",
  children,
}) {
  const typed = useRef(false);
  const [asking, setAsking] = useState(false);
  const shut = () => {
    if (busy) return;
    if (dirty ?? (guard && typed.current)) setAsking(true);
    else onClose();
  };
  const back = useRef(shut);
  useEffect(() => {
    back.current = shut;
  });

  // Android's back button closes the sheet, not the page.
  useEffect(() => {
    if (!window.CloseWatcher || !window.matchMedia("(pointer: coarse)").matches) return undefined;
    let w;
    let on = true;
    const arm = () => {
      w = new window.CloseWatcher();
      w.onclose = () => {
        back.current();
        if (on) arm();
      };
    };
    arm();
    return () => {
      on = false;
      w.destroy();
    };
  }, []);

  if (typeof document === "undefined") return null;
  return createPortal(
    <div className={`adm-pop pb-vars${host().classList.contains("mo-dark") ? " pb-dark" : ""}`} onClick={stop}>
      <Sheet
        onClose={shut}
        title={title}
        sub={sub}
        icon={icon}
        action={action}
        label={label}
        className={`adm-sheet${side ? " side" : ""}${size ? ` ${size}` : ""}${className ? ` ${className}` : ""}`}
        onKeyDown={keepTab}
        onInput={() => {
          typed.current = true;
        }}
      >
        {fill ? children : <div className="adm-body">{children}</div>}
        {footer && <div className="adm-foot">{footer}</div>}
        {asking && (
          <div className="adm-keep" role="alertdialog" aria-label="Close without saving?">
            <b>Close without saving?</b>
            <button type="button" className="adm-btn" onClick={() => setAsking(false)} autoFocus>
              Keep editing
            </button>
            <button type="button" className="adm-btn bad" onClick={onClose}>
              Don&apos;t save
            </button>
          </div>
        )}
      </Sheet>
    </div>,
    host(),
  );
}

let line = []; // questions waiting, first one on screen
let redraw = null;

export const ask = (q) =>
  new Promise((done) => {
    if (!redraw) return done(window.confirm([q.title, q.body].filter(Boolean).join("\n\n")));
    line = [...line, { ...q, done, id: Math.random() }];
    redraw(line);
    return undefined;
  });

export function AskHost() {
  const [all, setAll] = useState([]);
  useEffect(() => {
    redraw = setAll;
    return () => {
      redraw = null;
      line.forEach((q) => q.done(false));
      line = [];
    };
  }, []);
  const q = all[0];
  const answer = (yes) => {
    if (line[0] !== q) return;
    line = line.slice(1);
    setAll(line);
    q.done(yes);
  };
  return (
    <AnimatePresence>
      {q && (
        <AdminSheet
          key={q.id}
          title={q.title}
          size="s"
          className="adm-ask"
          onClose={() => answer(null)}
          footer={
            <>
              {q.no !== false && (
                <button type="button" className="adm-btn" onClick={() => answer(false)}>
                  {q.no || "Cancel"}
                </button>
              )}
              <button type="button" className={`adm-btn ${q.danger ? "bad" : "go"}`} onClick={() => answer(true)}>
                {q.yes || "Yes"}
              </button>
            </>
          }
        >
          {q.body}
        </AdminSheet>
      )}
    </AnimatePresence>
  );
}
