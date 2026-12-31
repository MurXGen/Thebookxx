"use client";
import { useEffect, useState } from "react";
import { deliveryWindows, windowText } from "@/lib/deliveryEta";

// std / fast: the days Standard and Faster take there.
export const daysFor = (where) => {
  const w = deliveryWindows(where);
  return { std: windowText(w.standard), fast: windowText(w.faster), local: w.standard[0] === 1 };
};
const NONE = { pin: "", city: "", ...daysFor(), thunder: null };

// The shopper's saved pincode and what reaches it. Re-read when it changes.
// local: Maharashtra, where Standard already takes 1–5 days.
// thunder: Thunder (24–48h) delivery reaches this pincode (null while unknown).
export default function usePlace() {
  const [place, setPlace] = useState(NONE);
  useEffect(() => {
    let run = 0;
    const read = () => {
      const mine = ++run;
      let pin = "";
      let city = "";
      let state = "";
      try {
        pin = String(localStorage.getItem("delivery_pincode") || "").replace(/\D/g, "");
        city = localStorage.getItem("delivery_city") || "";
        state = localStorage.getItem("delivery_state") || "";
      } catch {
        /* storage blocked */
      }
      if (pin.length !== 6) return setPlace(NONE);
      const days = daysFor({ pincode: pin, city, state });
      setPlace({ pin, city, ...days, thunder: null });
      // The pincode list is large, so it loads only once there is one to check.
      import("@/lib/thunderDelivery")
        .then((m) => mine === run && setPlace({ pin, city, ...days, thunder: m.isThunderPincode(pin) }))
        .catch(() => {});
    };
    read();
    window.addEventListener("tbx:pincode-set", read);
    return () => {
      run = -1;
      window.removeEventListener("tbx:pincode-set", read);
    };
  }, []);
  return place;
}
