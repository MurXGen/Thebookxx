"use client";
import "./DeliveryCheckBar.styles.css";

// Slim delivery stripe, fixed under the navbar: the delivery message on the
// left, the shopper's pincode (orange button) on the right. Tapping the button
// opens a small sheet to enter / change it; the pincode is remembered.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence } from "framer-motion";
import { Truck, Zap, MapPin, ChevronDown, Loader2 } from "lucide-react";
import Sheet from "@/components/UI/Sheet";
import { lookupPincode } from "@/lib/pincodeLookup";

// Maharashtra pincodes start 40–44 (400xxx–444xxx), except 403xxx which is Goa.
// Intra-state orders ship fast, so Maharashtra sees a single 1–5 day estimate.
export function isMaharashtraPin(pin) {
  const p = String(pin || "").replace(/\D/g, "");
  if (p.length < 6) return false;
  if (p.slice(0, 3) === "403") return false; // Goa
  return ["40", "41", "42", "43", "44"].includes(p.slice(0, 2));
}

const PIN_KEY = "delivery_pincode";
const OPEN_EVENT = "tbx:open-pincode";

// Lets other parts of the site (e.g. the book page) open the pincode sheet.
export function openPincodeSheet() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}
const CITY_KEY = "delivery_city";

// Shared cached lookup: { city, state } for a real pincode, null if unknown,
// empty strings when offline (accept without a city).
async function lookupCity(pin) {
  const r = await lookupPincode(pin);
  if (r.ok === false) return null;
  return { city: r.city || "", state: r.state || "" };
}

// Log the check to the "Pincodes" sheet tab (one row per device). Same device id
// the cart tracking uses, so the row can be marked Converted after an order.
function logPincode(pin, city, state) {
  try {
    let deviceId = localStorage.getItem("tbx_device_id");
    if (!deviceId) {
      deviceId = "dev_" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      localStorage.setItem("tbx_device_id", deviceId);
    }
    fetch("/api/pincodes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      keepalive: true,
      body: JSON.stringify({
        action: "check",
        deviceId,
        pincode: pin,
        city,
        state,
        phone: localStorage.getItem("track_orders_phone") || "",
        name: localStorage.getItem("track_orders_name") || "",
        page: window.location.pathname,
      }),
    }).catch(() => {});
  } catch {
    /* ignore */
  }
}

// Checks a pincode and remembers it on this device. Returns what to tell the
// shopper when it can't be used, or "" once saved (the whole page updates).
export async function savePincode(code) {
  if (code.length !== 6) return "Enter a 6-digit pincode";
  const found = await lookupCity(code);
  if (found === null) return "We couldn't find this pincode. Please check it.";
  let before = "";
  try {
    before = localStorage.getItem(PIN_KEY) || "";
    localStorage.setItem(PIN_KEY, code);
    localStorage.setItem(CITY_KEY, found.city);
    localStorage.setItem("delivery_state", found.state || "");
  } catch {
    /* ignore */
  }
  if (code !== before) logPincode(code, found.city, found.state);
  window.dispatchEvent(new Event("tbx:pincode-set"));
  return "";
}

export default function DeliveryCheckBar() {
  const [pin, setPin] = useState("");
  const [city, setCity] = useState("");
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState("");
  const [checking, setChecking] = useState(false);
  const [err, setErr] = useState("");
  const [mounted, setMounted] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setMounted(true);
      try {
        const saved = String(localStorage.getItem(PIN_KEY) || "").replace(/\D/g, "");
        if (saved.length === 6) {
          setPin(saved);
          setCity(localStorage.getItem(CITY_KEY) || "");
        }
      } catch {
        /* ignore */
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (open) setTimeout(() => inputRef.current?.focus(), 250);
  }, [open]);

  const openSheet = () => {
    setDraft(pin);
    setErr("");
    setOpen(true);
  };

  useEffect(() => {
    const reread = () => {
      try {
        const saved = String(localStorage.getItem(PIN_KEY) || "").replace(/\D/g, "");
        if (saved.length === 6) {
          setPin(saved);
          setCity(localStorage.getItem(CITY_KEY) || "");
        }
      } catch {
        /* ignore */
      }
    };
    window.addEventListener("tbx:pincode-set", reread);
    return () => window.removeEventListener("tbx:pincode-set", reread);
  }, []);

  useEffect(() => {
    const onOpen = () => {
      setDraft(String(localStorage.getItem(PIN_KEY) || "").replace(/\D/g, "").slice(0, 6));
      setErr("");
      setOpen(true);
    };
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_EVENT, onOpen);
  }, []);

  const submit = async (e) => {
    e?.preventDefault();
    setChecking(true);
    const problem = await savePincode(draft);
    setChecking(false);
    if (problem) return setErr(problem);
    setOpen(false);
  };

  const mh = pin.length === 6 && isMaharashtraPin(pin);
  const place = city || pin;

  return (
    <div className="delbar">
      <div className="delbar-inner">
        <span className="delbar-msg">
          {pin ? (
            mh ? (
              <>
                <Zap size={14} className="delbar-msg-ic fast" />
                <span>
                  Delivers to <b>{place}</b> in <b>1–5 days</b>
                  <span className="delbar-msg-fast"> · 1–3 days with Faster delivery</span>
                </span>
              </>
            ) : (
              <>
                <Truck size={14} className="delbar-msg-ic" />
                <span>
                  Delivers to <b>{place}</b> in <b>4–9 days</b>
                  <span className="delbar-msg-fast"> · 1–6 days with Faster delivery</span>
                </span>
              </>
            )
          ) : (
            <>
              <Truck size={14} className="delbar-msg-ic" />
              <span>See how fast we deliver to you</span>
            </>
          )}
        </span>

        <button
          type="button"
          className={`delbar-btn${pin ? " set" : ""}`}
          onClick={openSheet}
          aria-label={pin ? `Delivery pincode ${pin}, change` : "Enter delivery pincode"}
        >
          <MapPin size={13} />
          {pin || "Enter pincode"}
          {pin && <ChevronDown size={13} />}
        </button>
      </div>

      {mounted &&
        createPortal(
          <AnimatePresence>
            {open && (
              <Sheet
                as="form"
                onSubmit={submit}
                onClose={() => setOpen(false)}
                title="Your delivery pincode"
                sub="We'll show how soon your books can reach you."
                z={2147482000}
                className="delbar-sheet"
              >
                <label className="delbar-lbl" htmlFor="delbar-pin">
                  Pincode
                </label>
                <input
                  id="delbar-pin"
                  ref={inputRef}
                  className={`delbar-input2${err ? " err" : ""}`}
                  type="text"
                  inputMode="numeric"
                  autoComplete="postal-code"
                  maxLength={6}
                  placeholder="e.g. 400019"
                  value={draft}
                  onChange={(e) => {
                    setDraft(e.target.value.replace(/\D/g, "").slice(0, 6));
                    setErr("");
                  }}
                />
                {err && <span className="delbar-err">{err}</span>}
                <button
                  type="submit"
                  className="pri-big-btn width100 delbar-submit"
                  disabled={checking || draft.length !== 6}
                  data-no-busy
                >
                  {checking ? (
                    <>
                      <Loader2 size={16} className="lb-spinner" /> Checking…
                    </>
                  ) : (
                    "Check delivery"
                  )}
                </button>
              </Sheet>
            )}
          </AnimatePresence>,
          document.body,
        )}
    </div>
  );
}
