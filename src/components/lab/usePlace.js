"use client";
import { useEffect, useState } from "react";
import { isMaharashtraPin } from "@/components/DeliveryCheckBar";

const NONE = { pin: "", city: "", local: false, thunder: null };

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
      try {
        pin = String(localStorage.getItem("delivery_pincode") || "").replace(/\D/g, "");
        city = localStorage.getItem("delivery_city") || "";
      } catch {
        /* storage blocked */
      }
      if (pin.length !== 6) return setPlace(NONE);
      const local = isMaharashtraPin(pin);
      setPlace({ pin, city, local, thunder: null });
      // The pincode list is large, so it loads only once there is one to check.
      import("@/lib/thunderDelivery")
        .then((m) => mine === run && setPlace({ pin, city, local, thunder: m.isThunderPincode(pin) }))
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
