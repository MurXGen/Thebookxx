"use client";
import "./ProfileSignIn.styles.css";

import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, ArrowRight, Check, ClipboardPaste } from "lucide-react";
import ReferralCodeField from "@/components/profile/ReferralCodeField";

// Signed-out profile card: the mobile number sits in two white boxes (5 + 5).
// While we look it up the halves join and flap at the seam like a hinge, then fold
// into a green tick
// and the full profile opens. There is no OTP, so the copy never says "verified".
//
// phase: "idle" | "checking" | "ok" | "bad"
const W = 280; // stage width; everything below is positioned inside it
const HALF = 134;
const PILL_H = 54;
const TOP = 12;

const bar = (cx, cy, width, height, rotate) => ({
  x: cx - width / 2,
  y: cy - height / 2,
  width,
  height,
  rotate,
});

const MID = TOP + PILL_H / 2;
const LEFT = {
  idle: bar(HALF / 2, MID, HALF, PILL_H, 0),
  checking: bar(HALF / 2 + 3, MID, HALF + 6, PILL_H, 0),
  ok: bar(113, 60, 52, 13, 45),
};
const RIGHT = {
  idle: bar(W - HALF / 2, MID, HALF, PILL_H, 0),
  checking: bar(W - HALF / 2 - 3, MID, HALF + 6, PILL_H, 0),
  ok: bar(154.7, 39.7, 101, 13, -50),
};

// Small looping example under the field: types a sample number so first-time
// shoppers see exactly what goes in.
const DEMO = "9876543210";

function NumberDemo() {
  const reduce = useReducedMotion();
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (reduce) return;
    const t = setInterval(() => setTick((n) => (n + 1) % 19), 260);
    return () => clearInterval(t);
  }, [reduce]);
  // 0-1 empty, then one digit per tick, then hold the finished number.
  const shown = reduce ? 10 : Math.max(0, Math.min(10, tick - 1));
  const done = shown === 10;

  return (
    <div className="psi-demo">
      <p className="psi-demo-hint">
        Enter the number you used to place your order
      </p>
      <div
        className={`psi-demo-line${done ? " is-done" : ""}`}
        role="img"
        aria-label="Example: 98765 43210"
      >
        <span>Example:</span>
        <span className="psi-demo-num">
          {DEMO.slice(0, Math.min(shown, 5))}
          {shown > 5 && <i>{DEMO.slice(5, shown)}</i>}
          {!done && <em />}
        </span>
        <Check className="psi-demo-ok" size={14} strokeWidth={3} />
      </div>
    </div>
  );
}

// Part of the card that folds away (height and all) instead of leaving a gap.
function Fold({ show, className = "", children }) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {show && (
        <motion.div
          className={`psi-fold ${className}`}
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={
            reduce
              ? { duration: 0 }
              : {
                  height: { duration: 0.38, ease: [0.32, 0.72, 0, 1] },
                  opacity: { duration: 0.18 },
                }
          }
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const maskPhone = (p) => `+91 ${p.slice(0, 2)}••• ••${p.slice(-3)}`;

export default function ProfileSignIn({
  phone,
  onPhoneChange,
  onSubmit,
  onPaste,
  phase = "idle",
  error = "",
  name = "",
  honeypotRef,
}) {
  const inputRef = useRef(null);
  const [focused, setFocused] = useState(false);
  const reduce = useReducedMotion();

  const busy = phase === "checking" || phase === "ok";
  const ok = phase === "ok";
  const ready = phone.length === 10;
  const pose = ok ? "ok" : phase === "checking" ? "checking" : "idle";
  const move = reduce
    ? { duration: 0 }
    : { type: "spring", stiffness: 210, damping: 22 };

  const handleChange = (e) => {
    const digits = e.target.value.replace(/\D/g, "");
    // An extra keystroke on a full number is ignored; a pasted or autofilled
    // "+91…" / "0…" number keeps its last 10 digits.
    if (phone.length === 10 && digits.length === 11 && digits.startsWith(phone))
      return;
    onPhoneChange(digits.slice(-10));
  };

  const submit = (e) => {
    e.preventDefault();
    if (!ready || busy) return;
    inputRef.current?.blur();
    onSubmit();
  };

  // Both inner edges rise and fall together, so the seam stays closed.
  const flap = (dir) =>
    phase === "checking" && !reduce
      ? {
          animate: { rotate: [0, -3.5 * dir, 3.5 * dir, 0] },
          transition: {
            rotate: {
              duration: 1.3,
              times: [0, 0.25, 0.75, 1],
              ease: ["easeOut", "easeInOut", "easeIn"],
              repeat: Infinity,
            },
          },
        }
      : {};

  const renderHalf = (from, poses) => {
    const loop = flap(from ? -1 : 1);
    return (
      <motion.div
        className={`psi-half${ok ? " is-ok" : ""}${phase === "bad" ? " is-bad" : ""}${phase === "checking" ? ` is-joined ${from ? "is-right" : "is-left"}` : ""}`}
        initial={false}
        animate={{ ...poses[pose], ...loop.animate }}
        transition={{ ...move, ...loop.transition }}
      >
        <span className="psi-digits">
          {[0, 1, 2, 3, 4].map((i) => {
            const at = from + i;
            const digit = phone[at];
            const active = focused && !busy && at === phone.length;
            return (
              <span
                key={at}
                style={{ animationDelay: `${at * 80}ms` }}
                className={`psi-digit${digit ? "" : " is-empty"}${active ? " is-active" : ""}`}
              >
                {digit || ""}
              </span>
            );
          })}
        </span>
      </motion.div>
    );
  };

  return (
    <form className="psi" onSubmit={submit} noValidate data-no-busy>
      <span className="psi-logo">TheBookX</span>

      <h2 className="psi-title">
        {ok ? "You're in" : "Enter your mobile number"}
      </h2>
      <p className="psi-sub">
        {ok ? (
          name ? (
            `Welcome back, ${name}.`
          ) : (
            "Welcome to TheBookX."
          )
        ) : phase === "checking" ? (
          <>
            Finding your orders for <b>{maskPhone(phone)}</b>
          </>
        ) : (
          "See your orders, wallet and live tracking."
        )}
      </p>

      {/* Honeypot: hidden from people; bots that auto-fill inputs trip it and
          the lookup is silently ignored. */}
      <input
        ref={honeypotRef}
        type="text"
        name="company"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="psi-hp"
      />

      <Fold show={!busy}>
        <div className="psi-label">
          <span>
            Mobile number <b>(+91)</b>
          </span>
          <span className={ready ? "is-ready" : ""}>{phone.length}/10</span>
        </div>
      </Fold>
      <motion.div
        className={`psi-stage${focused && !busy ? " is-focused" : ""}`}
        animate={
          phase === "bad" && !reduce ? { x: [0, -8, 8, -5, 5, 0] } : { x: 0 }
        }
        transition={{ duration: 0.4 }}
      >
        {renderHalf(0, LEFT)}
        {renderHalf(5, RIGHT)}
        {/* One real input over the halves, so paste, autofill and the number
            keypad all work normally. */}
        <input
          ref={inputRef}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          className="psi-input"
          aria-label="10-digit mobile number"
          aria-invalid={phase === "bad"}
          value={phone}
          onChange={handleChange}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          readOnly={busy}
        />
      </motion.div>

      <div role="status">
        <Fold show={phase === "checking"}>
          <p className="psi-status">Checking…</p>
        </Fold>
      </div>

      <Fold show={!busy && !!error}>
        <div className="psi-error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      </Fold>

      <Fold show={!busy && !error}>
        <NumberDemo />
      </Fold>

      <Fold show={!busy} className="psi-actions">
        <button type="submit" className="psi-go" disabled={!ready}>
          Continue <ArrowRight size={17} />
        </button>
        <button type="button" className="psi-paste" onClick={onPaste}>
          <ClipboardPaste size={15} /> Paste number
        </button>
        <ReferralCodeField />
      </Fold>
    </form>
  );
}
