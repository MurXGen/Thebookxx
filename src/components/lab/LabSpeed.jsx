"use client";
import { useEffect, useState } from "react";
import { openPincodeSheet } from "@/components/DeliveryCheckBar";
import usePlace from "./usePlace";

const HOLD = 3800; // how long each speed stays up

// Top line of the navbar, so it moves with it: the delivery speeds, one at a time. Speeds that
// depend on the pincode ask for it; once known, only those that apply show.
export default function LabSpeed() {
  const { pin, city, std, fast, thunder } = usePlace();
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const to = city || pin;

  const speeds = [
    { key: "std", lead: pin ? `Delivery to ${to} in` : "Delivery in", days: std, some: "4–12" },
    { key: "fast", lead: pin ? `Faster to ${to} in` : "Faster delivery in", days: fast, some: "3–9", ask: true },
    thunder !== false && { key: "thunder", lead: pin ? `Thunder to ${to} in` : "Thunder delivery in", days: "1–2 days", ask: true },
  ].filter(Boolean);
  const n = speeds.length;
  const now = at % n;

  useEffect(() => {
    if (held || n < 2) return;
    const t = setInterval(() => setAt((i) => i + 1), HOLD);
    return () => clearInterval(t);
  }, [held, n]);

  // A new pincode was checked: start again from what it gets.
  const [forPin, setForPin] = useState(pin);
  if (forPin !== pin) {
    setForPin(pin);
    setAt(0);
  }

  return (
    <div
      className="sp"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      {speeds.map((s, i) => (
        <p key={s.key} className={i === now ? "on" : i === (now - 1 + n) % n ? "was" : ""} inert={i !== now}>
          <span>
            <i>{s.lead}</i> <b>{s.days}</b>
            {!pin && s.some && <i>, some places {s.some}</i>}
          </span>
          {(s.ask || pin) && (
            <button type="button" onClick={openPincodeSheet} data-no-busy>
              {pin ? "Change" : "Enter pincode"}
            </button>
          )}
        </p>
      ))}
    </div>
  );
}
