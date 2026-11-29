"use client";

// Site-wide: when someone pastes (or drops) a phone number into ANY mobile
// number box, keep just the 10-digit Indian number. "+91 98765 43210",
// "098765-43210", "(+91) 98765 43210", "919876543210" → "9876543210".
// Without this, boxes with maxLength=10 cut "+91 98765…" off mid-number.
//
// Works with React controlled inputs: the cleaned value is set through the
// native value setter and an `input` event is fired, so each form's own
// onChange runs exactly as if the shopper had typed it.

import { useEffect } from "react";

const PHONE_HINT = /phone|mobile|whats ?app|contact|number|10[- ]?digit/i;
const NOT_PHONE = /\b(pin ?code|pincode|otp|code|amount|qty|quantity|price|upi|card|claim|search|age|pages)\b/i;

function isPhoneInput(el) {
  if (!el || el.tagName !== "INPUT" || el.readOnly || el.disabled) return false;
  const type = (el.getAttribute("type") || "text").toLowerCase();
  const ac = (el.getAttribute("autocomplete") || "").toLowerCase();
  if (type === "tel" || ac.startsWith("tel")) return true;
  if (el.dataset.phone === "true") return true;
  if (type !== "text" && type !== "number" && type !== "search") return false;
  const label = [
    el.name,
    el.id,
    el.placeholder,
    el.getAttribute("aria-label"),
  ]
    .filter(Boolean)
    .join(" ");
  if (NOT_PHONE.test(label)) return false;
  const max = Number(el.getAttribute("maxlength") || 0);
  const numericKb = /numeric|tel/i.test(el.getAttribute("inputmode") || "");
  return PHONE_HINT.test(label) && (numericKb || max === 10 || max === 0 || max >= 10);
}

// Last 10 digits after stripping +91 / 0091 / 0 / spaces / dashes / brackets.
export function cleanIndianMobile(raw = "") {
  const d = String(raw).replace(/\D/g, "");
  return d.length > 10 ? d.slice(-10) : d;
}

function setNativeValue(el, value) {
  const proto = Object.getPrototypeOf(el);
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  if (setter) setter.call(el, value);
  else el.value = value;
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

export default function PhonePasteFix() {
  useEffect(() => {
    const apply = (e, text) => {
      const el = e.target;
      if (!isPhoneInput(el)) return;
      // Only step in when the text has something to clean up.
      if (!text || !/\d/.test(text) || /^\d{1,10}$/.test(text)) return;
      const digits = cleanIndianMobile(text);
      if (!digits) return;
      e.preventDefault();
      // Pasting a full number replaces the box; a partial paste is inserted
      // at the cursor (digits only), capped at 10.
      let next = digits;
      if (digits.length < 10) {
        const cur = el.value || "";
        const s = el.selectionStart ?? cur.length;
        const t = el.selectionEnd ?? cur.length;
        next = (cur.slice(0, s) + digits + cur.slice(t)).replace(/\D/g, "").slice(0, 10);
      }
      setNativeValue(el, next);
      try {
        el.setSelectionRange(next.length, next.length);
      } catch {
        /* type=number has no selection API */
      }
    };
    const onPaste = (e) => apply(e, e.clipboardData?.getData("text") || "");
    const onDrop = (e) => apply(e, e.dataTransfer?.getData("text") || "");
    // Capture phase: runs before a component's own onPaste, so every box gets
    // the same clean value (the checkout box's own handler then sees nothing).
    document.addEventListener("paste", onPaste, true);
    document.addEventListener("drop", onDrop, true);
    return () => {
      document.removeEventListener("paste", onPaste, true);
      document.removeEventListener("drop", onDrop, true);
    };
  }, []);
  return null;
}
