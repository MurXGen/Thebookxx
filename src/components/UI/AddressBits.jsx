"use client";

// Shared address pieces used by checkout (AddressModal) and the order page's
// "Edit delivery details" sheet, so both look and behave the same:
//   AreaChips      – tap-to-add locality / road badges (pincode + map pin)
//   MapPinField    – "Select your location on the map" field / pinned row
//   AddrTypeChips  – Save as Home / Office / Other
//   useReverseGeo  – road + locality around a map pin (never a house number)

import { useEffect, useState } from "react";
import { Check, MapPin, Map as MapIcon, ChevronRight, X, Home, Briefcase, LocateFixed, Loader2 } from "lucide-react";
import { needsMark } from "@/utils/addressParts";
import "./AddressBits.styles.css";

// Road / locality around a pin via /api/geocode (POST keeps coordinates out of
// URLs). One quiet retry: the free lookup is sometimes slow or briefly busy.
export function useReverseGeo(pos) {
  return useReverseGeoState(pos).res;
}
// Same, plus `loading` so the form can say it is reading the area.
export function useReverseGeoState(pos) {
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
  return st.key === key ? { res: st.res, loading: false } : { res: null, loading: !!key };
}

// Badges: road + locality from the map pin first, then the pincode's
// localities. Never a house number — the shopper types that.
export function AreaChips({ address, city, pincode, areas = [], pinAddr, onAdd, max = 6, lead = "" }) {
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
        {lead || "Tap to add your area · then add house / flat no., floor & building"}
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
      {!pinned && (
        <span className="af-geo-lbl">
          <MapIcon size={14} />
          Pin location on map <span className="af-geo-opt">(optional)</span>
        </span>
      )}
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

const LOC_ERR = {
  denied: "Location is off for this site. Allow it in your browser, or pick your spot on the map.",
  failed: "Couldn't find you right now. Try again, or pick your spot on the map.",
};

// One checkout step. Every step uses this same card: icon · title · Change on
// top, then either its fields (open) or a short summary (done).
export function StepCard({ icon: Icon, title, hint, open, done, locked, plain, summary, note, onEdit, children }) {
  const folded = !open && done && !locked;
  const head = (
    <>
      <span className="stp-ic" aria-hidden="true">
        {folded ? <Check size={17} strokeWidth={3} /> : <Icon size={17} />}
      </span>
      <span className="stp-txt">
        <b>{title}</b>
        {folded ? (
          <span className="stp-sum">
            {summary}
            {note && <em>{note}</em>}
          </span>
        ) : (
          <small>{hint}</small>
        )}
      </span>
      {!open && !locked && <span className="stp-edit">{done ? "Change" : "Add"}</span>}
    </>
  );
  return (
    <section className={`stp${open ? " is-open" : ""}${folded ? " is-done" : ""}${locked && !open ? " is-locked" : ""}${plain ? " is-plain" : ""}`}>
      {open || plain ? (
        <div className="stp-head">{head}</div>
      ) : (
        <button type="button" className="stp-head" onClick={onEdit} disabled={locked} data-no-busy>
          {head}
        </button>
      )}
      {open && <div className="stp-body">{children}</div>}
    </section>
  );
}

// First thing in checkout: get the spot, so pincode / street fill themselves.
// The browser's own permission box opens only when they tap the button.
export function LocateFirst({ onLocated, onMap, onSkip }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const find = () => {
    if (busy) return;
    setErr("");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setErr("failed");
      return;
    }
    setBusy(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setBusy(false);
        onLocated({ lat: coords.latitude, lng: coords.longitude, accuracy: coords.accuracy });
      },
      (e) => {
        setBusy(false);
        setErr(e?.code === 1 ? "denied" : "failed");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 },
    );
  };
  return (
    <div className={`lf${busy ? " is-busy" : ""}`}>
      <button type="button" className="lf-go" onClick={find} disabled={busy} data-no-busy>
        {busy ? <Loader2 size={18} className="lf-spin" /> : <LocateFixed size={18} />}
        {busy ? "Finding you…" : "Use my current location"}
      </button>
      {err && (
        <div className="lf-err" role="alert">
          {LOC_ERR[err]}
          <button type="button" onClick={onMap} data-no-busy>
            Pick on map
          </button>
        </div>
      )}
      <button type="button" className="lf-skip" onClick={onSkip} data-no-busy>
        Skip, I&apos;ll type my pincode
      </button>
      <small>Sending it to someone else? Skip and type their pincode.</small>
    </div>
  );
}

// House · street · landmark: each asks for one thing, and says what's missing.
export function AddressFields({ parts, onPart, problem, show, fresh, refs, onNext, onDone, onStreetBlur, onTouch, children }) {
  const bad = (f) => (problem?.field === f && show[f] ? problem.msg : "");
  const mustMark = needsMark(parts);
  const box = (f, extra) => ({
    id: `addr-${f}`,
    ref: refs[f],
    value: parts[f],
    className: `sec-mid-btn width100${bad(f) ? " error-border" : ""}`,
    "aria-invalid": !!bad(f),
    onChange: (e) => onPart({ [f]: e.target.value }),
    enterKeyHint: "next",
    ...extra,
  });
  return (
    <div className="apf">
      <div className="input-group">
        <label htmlFor="addr-house">
          House / flat no., floor, building {!parts.noHouse && <span className="red">*</span>}
        </label>
        {!parts.noHouse && (
          <input
            {...box("house", {
              placeholder: "e.g. 12/A, 2nd floor, Green Residency",
              autoComplete: "address-line1",
              maxLength: 90,
              onKeyDown: (e) => onNext(e, refs.street),
              onBlur: () => onTouch("house"),
            })}
          />
        )}
        {bad("house") && <span className="dd-err">{bad("house")}</span>}
        <label className="apf-nohouse">
          <input
            type="checkbox"
            checked={parts.noHouse}
            onChange={(e) => onPart({ noHouse: e.target.checked })}
          />
          My house has no number
        </label>
      </div>
      <div className="input-group">
        <label htmlFor="addr-street">
          Street, area or village <span className="red">*</span>
        </label>
        <textarea
          {...box("street", {
            rows: 2,
            placeholder: "e.g. MG Road, Shanti Nagar",
            autoComplete: "address-line2",
            maxLength: 160,
            onKeyDown: (e) => onNext(e, refs.mark),
            onBlur: () => {
              onStreetBlur();
              onTouch("street");
            },
          })}
          className={`sec-mid-btn textarea apf-street${bad("street") ? " error-border" : ""}${fresh ? " is-fresh" : ""}`}
        />
        {bad("street") && <span className="dd-err">{bad("street")}</span>}
        {children}
      </div>
      <div className="input-group">
        <label htmlFor="addr-mark">
          Nearby landmark{" "}
          {mustMark ? <span className="red">*</span> : <span className="apf-opt">recommended</span>}
        </label>
        <input
          {...box("mark", {
            placeholder: "e.g. Near Shiv Mandir, opposite SBI",
            autoComplete: "off",
            maxLength: 90,
            enterKeyHint: "done",
            onKeyDown: (e) => {
              if (e.key !== "Enter" || e.nativeEvent?.isComposing) return;
              e.preventDefault();
              onDone();
            },
            onBlur: () => onTouch("mark"),
          })}
        />
        {bad("mark") && <span className="dd-err">{bad("mark")}</span>}
      </div>
    </div>
  );
}
