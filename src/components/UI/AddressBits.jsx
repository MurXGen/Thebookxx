"use client";

// Shared address pieces used by checkout (AddressModal) and the order page's
// "Edit delivery details" sheet, so both look and behave the same:
//   AreaChips      – tap-to-add locality / road badges (pincode + map pin)
//   MapPinField    – "Select your location on the map" field / pinned row
//   AddrTypeChips  – Save as Home / Office / Other
//   useReverseGeo  – road + locality around a map pin (never a house number)

import { useEffect, useState } from "react";
import { Check, MapPin, Map as MapIcon, ChevronRight, X, Home, Briefcase } from "lucide-react";
import "./AddressBits.styles.css";

// Road / locality around a pin via /api/geocode (POST keeps coordinates out of
// URLs). One quiet retry: the free lookup is sometimes slow or briefly busy.
export function useReverseGeo(pos) {
  const key = pos ? `${pos.lat},${pos.lng}` : "";
  const [st, setSt] = useState({ key: "", res: null });
  useEffect(() => {
    if (!key) return undefined;
    const [lat, lng] = key.split(",").map(Number);
    let dead = false;
    const ask = () =>
      fetch("/api/geocode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lat, lng }),
      }).then((r) => (r.ok ? r.json() : null));
    ask()
      .then(
        (j) =>
          j?.result ||
          new Promise((r) => setTimeout(r, 1500))
            .then(ask)
            .then((k) => k?.result),
      )
      .catch(() => null)
      .then((r) => {
        if (!dead) setSt({ key, res: r || null });
      });
    return () => {
      dead = true;
    };
  }, [key]);
  // Only the answer for the current pin (null while it loads).
  return st.key === key ? st.res : null;
}

// Badges: road + locality from the map pin first, then the pincode's
// localities. Never a house number — the shopper types that.
export function AreaChips({ address, city, pincode, areas = [], pinAddr, onAdd, max = 6 }) {
  const fromPin =
    pinAddr && !pinAddr.abroad ? [pinAddr.road, pinAddr.neighbourhood, pinAddr.suburb] : [];
  const seen = new Set([String(city || "").toLowerCase()]);
  const chips = [...fromPin.map((t) => ({ t, pin: true })), ...areas.map((t) => ({ t, pin: false }))]
    .filter(({ t }) => {
      const k = String(t || "").trim().toLowerCase();
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    })
    .slice(0, max);
  if (!chips.length) return null;
  const pinOff = pinAddr?.postcode && pincode && pinAddr.postcode !== pincode;
  const lower = String(address || "").toLowerCase();
  return (
    <div className="aq">
      <span className="aq-lead">
        Tap to add your area · then add house / flat no., floor &amp; building
      </span>
      <div className="aq-chips">
        {chips.map(({ t, pin }) => {
          const on = lower.includes(t.toLowerCase());
          return (
            <button
              key={t}
              type="button"
              className={`aq-chip${on ? " on" : ""}${pin ? " is-pin" : ""}`}
              onClick={() => onAdd(t)}
              aria-pressed={on}
              data-no-busy
            >
              {on ? (
                <Check size={12} strokeWidth={3} />
              ) : pin ? (
                <MapPin size={12} />
              ) : (
                <span className="aq-plus">+</span>
              )}
              {t}
            </button>
          );
        })}
      </div>
      {pinOff && (
        <span className="aq-warn">
          Your map pin is in {pinAddr.postcode} — please check your pincode or pin.
        </span>
      )}
    </div>
  );
}

// Append a locality / road to an address string (skips one already there).
export function appendAddrPart(address, part) {
  const p = String(part || "").trim();
  const cur = String(address || "").trim();
  if (!p || cur.toLowerCase().includes(p.toLowerCase())) return cur;
  return cur ? `${cur.replace(/[,\s]+$/, "")}, ${p}` : p;
}

export function MapPinField({ pinned, onOpen, onClear }) {
  return (
    <div className="af-geo">
      <span className="af-geo-lbl">
        <MapIcon size={14} />
        Pin location on map <span className="af-geo-opt">(optional)</span>
      </span>
      {pinned ? (
        <div className="af-geo-row is-on">
          <span className="af-geo-ic">
            <MapPin size={17} />
          </span>
          <span className="af-geo-txt">
            <b>Location pinned</b>
            <small>The delivery partner can navigate right to your door</small>
          </span>
          <button type="button" className="af-geo-view" onClick={onOpen} data-no-busy>
            Change
          </button>
          <button
            type="button"
            className="af-geo-x"
            aria-label="Remove pinned location"
            onClick={onClear}
            data-no-busy
          >
            <X size={14} />
          </button>
        </div>
      ) : (
        <button type="button" className="af-geo-input" onClick={onOpen} data-no-busy>
          <MapIcon size={17} className="af-geo-input-ic" />
          <span>Select your location on the map</span>
          <ChevronRight size={16} className="af-geo-go" />
        </button>
      )}
    </div>
  );
}

const ADDR_TYPES = [
  { k: "Home", Icon: Home },
  { k: "Office", Icon: Briefcase },
  { k: "Other", Icon: MapPin },
];
// Optional; tapping the selected one again clears it.
export function AddrTypeChips({ value, onChange }) {
  return (
    <div className="atc" role="group" aria-label="Save address as">
      <span className="atc-lead">Save as</span>
      {ADDR_TYPES.map(({ k, Icon }) => (
        <button
          key={k}
          type="button"
          className={`atc-chip${value === k ? " on" : ""}`}
          aria-pressed={value === k}
          onClick={() => onChange(value === k ? "" : k)}
          data-no-busy
        >
          <Icon size={13} />
          {k}
        </button>
      ))}
    </div>
  );
}
