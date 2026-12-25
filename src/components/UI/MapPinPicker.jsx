"use client";

// Checkout "Pin your location on the map" sheet.
// The pin stays fixed in the middle; the shopper drags / zooms the map until
// the pin sits on their door, then confirms. We hand back { lat, lng } and the
// checkout turns it into a Google Maps link for the "Location URL" column.
//
// Same free maps as the rest of the site (Leaflet + OpenStreetMap streets /
// Esri satellite), loaded on demand from the CDN only when the sheet opens.
// The map starts on the shopper's pincode + city (never the street address),
// or on their previous pin when they reopen it to change it.

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { X, LocateFixed, Loader2, MapPin, Check } from "lucide-react";
import "./MapPinPicker.styles.css";

const LAYERS = {
  streets: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "© OpenStreetMap",
  },
  satellite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Imagery © Esri",
  },
};
const INDIA_CENTER = [22.6, 79.0];
// Below this zoom a pin can't mark a door (it covers a whole neighbourhood).
const MIN_PIN_ZOOM = 17;

function loadLeaflet() {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(null);
    if (window.L) return resolve(window.L);
    if (!document.getElementById("leaflet-css")) {
      const link = document.createElement("link");
      link.id = "leaflet-css";
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }
    const existing = document.getElementById("leaflet-js");
    if (existing) {
      if (window.L) return resolve(window.L);
      existing.addEventListener("load", () => resolve(window.L));
      existing.addEventListener("error", () => resolve(null));
      return;
    }
    const sc = document.createElement("script");
    sc.id = "leaflet-js";
    sc.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    sc.async = true;
    sc.onload = () => resolve(window.L);
    sc.onerror = () => resolve(null);
    document.body.appendChild(sc);
  });
}

export default function MapPinPicker({ open, initial, searchQuery, locate, onClose, onConfirm }) {
  const elRef = useRef(null);
  const mapRef = useRef(null);
  const tileRef = useRef(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [layer, setLayer] = useState("streets");
  const [moving, setMoving] = useState(false);
  const [zoom, setZoom] = useState(5);
  const [locating, setLocating] = useState(false);
  const [locErr, setLocErr] = useState("");
  const [off, setOff] = useState(0); // metres the phone may be off by
  const located = useRef(false);

  const findMe = () => {
    setLocErr("");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setLocErr("This device can't share its location. Move the map to your door instead.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        if (!mapRef.current) return;
        located.current = true;
        setOff(Math.round(pos.coords.accuracy || 0));
        mapRef.current.setView([pos.coords.latitude, pos.coords.longitude], 18);
      },
      (err) => {
        setLocating(false);
        setLocErr(
          err && err.code === 1
            ? "Location is off for this site. Move the map to your door instead."
            : "We couldn't find you right now. Move the map to your door instead.",
        );
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  };

  // Build the map when the sheet opens; tear it down when it closes.
  useEffect(() => {
    if (!open) return undefined;
    let dead = false;
    setFailed(false);
    setLocErr("");
    setOff(0);
    located.current = false;
    setLayer("streets");
    (async () => {
      const L = await loadLeaflet();
      // Wait a frame for the portal's map box to be in the DOM.
      await new Promise((r) => requestAnimationFrame(() => r()));
      if (dead) return;
      if (!L || !elRef.current) {
        setFailed(true);
        return;
      }
      const start = initial ? [initial.lat, initial.lng] : INDIA_CENTER;
      const map = L.map(elRef.current, {
        zoomControl: false,
        attributionControl: true,
      }).setView(start, initial ? (initial.accuracy > 150 ? 17 : 18) : 5);
      L.control.zoom({ position: "bottomright" }).addTo(map);
      tileRef.current = L.tileLayer(LAYERS.streets.url, {
        maxZoom: 19,
        attribution: LAYERS.streets.attribution,
      }).addTo(map);
      map.on("movestart", () => setMoving(true));
      map.on("moveend", () => {
        setMoving(false);
        setZoom(map.getZoom());
      });
      mapRef.current = map;
      setZoom(map.getZoom());
      setReady(true);
      // The sheet slides in — re-measure once it has settled.
      setTimeout(() => !dead && map.invalidateSize(), 320);
      // Tapped "Pin my exact spot": ask for their location straight away.
      if (locate && !initial) findMe();

      // No earlier pin → start on the shopper's pincode / city.
      if (!initial && searchQuery) {
        try {
          const r = await fetch(`/api/geocode?q=${encodeURIComponent(searchQuery)}`).then((x) =>
            x.json(),
          );
          if (!dead && r?.result && mapRef.current && !located.current) {
            mapRef.current.setView([r.result.lat, r.result.lng], 15);
          }
        } catch {
          /* stay on India; the shopper can search by dragging or "Use my location" */
        }
      }
    })();
    return () => {
      dead = true;
      if (mapRef.current) mapRef.current.remove();
      mapRef.current = null;
      tileRef.current = null;
      setReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Streets ↔ Satellite
  useEffect(() => {
    const map = mapRef.current;
    const L = typeof window !== "undefined" ? window.L : null;
    if (!map || !L || !ready) return;
    if (tileRef.current) map.removeLayer(tileRef.current);
    tileRef.current = L.tileLayer(LAYERS[layer].url, {
      maxZoom: 19,
      attribution: LAYERS[layer].attribution,
    }).addTo(map);
  }, [layer, ready]);

  const canConfirm = ready && !moving && zoom >= MIN_PIN_ZOOM;
  const confirm = () => {
    const map = mapRef.current;
    // Map couldn't load, but we already have their GPS spot → use that.
    if (!map && failed && initial) {
      onConfirm?.({ lat: initial.lat, lng: initial.lng });
      return;
    }
    if (!map) return;
    if (map.getZoom() < MIN_PIN_ZOOM) {
      map.setZoom(MIN_PIN_ZOOM);
      return;
    }
    const c = map.getCenter();
    onConfirm?.({ lat: c.lat, lng: c.lng });
  };

  if (typeof document === "undefined") return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          key="map-pin-picker"
          className="cdp-back cdp-back-full"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            className="cdp psh psh-full mpp-sheet"
            role="dialog"
            aria-modal="true"
            aria-labelledby="mpp-h"
            initial={{ y: 40, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 40, opacity: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
          >
            <button type="button" className="cdp-x" onClick={onClose} aria-label="Close">
              <X size={18} />
            </button>
            <div className="psh-head">
              <MapPin size={22} aria-hidden="true" />
              <h3 id="mpp-h">Pin your exact spot</h3>
            </div>
            <p>
              {off > 25
                ? `Your phone may be about ${off > 999 ? `${Math.round(off / 1000)} km` : `${off} m`} off. Move the map until the pin is on your door.`
                : "Move the map until the pin is on your door."}
            </p>

            <div className="mpp-map-wrap">
              <div ref={elRef} className="mpp-map" />
              {!ready && !failed && (
                <div className="mpp-state">
                  <span className="bxl" style={{ "--s": "21px" }} aria-hidden="true" /> Loading map…
                </div>
              )}
              {failed && (
                <div className="mpp-state">
                  {initial
                    ? "The map couldn't load, but we have your location. Tap save to use it."
                    : "The map couldn't load. Your typed address is enough, you can close this."}
                </div>
              )}
              {ready && (
                <>
                  {/* Fixed centre pin: the map moves underneath it. */}
                  <span className={`mpp-pin${moving ? " is-lift" : ""}`} aria-hidden="true">
                    <svg viewBox="0 0 32 44" width="34" height="46">
                      <path
                        d="M16 0C7.2 0 0 7 0 15.7 0 27.5 16 44 16 44s16-16.5 16-28.3C32 7 24.8 0 16 0z"
                        fill="#fb8500"
                      />
                      <circle cx="16" cy="15.5" r="6" fill="#fff" />
                    </svg>
                  </span>
                  <span className="mpp-pin-dot" aria-hidden="true" />
                  <div className="mpp-layers" role="group" aria-label="Map style">
                    {[
                      ["streets", "Map"],
                      ["satellite", "Satellite"],
                    ].map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        className={layer === k ? "on" : ""}
                        aria-pressed={layer === k}
                        onClick={() => setLayer(k)}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="mpp-locate"
                    onClick={findMe}
                    disabled={locating}
                  >
                    {locating ? (
                      <Loader2 size={15} className="mpp-spin" />
                    ) : (
                      <LocateFixed size={15} />
                    )}
                    {locating ? "Finding you…" : "Use my location"}
                  </button>
                </>
              )}
            </div>
            {locErr && <div className="mpp-err">{locErr}</div>}

            <button
              type="button"
              className="cdp-save mpp-confirm"
              data-no-busy
              onClick={confirm}
              disabled={!ready && !(failed && initial)}
            >
              {canConfirm || !ready ? (
                <>
                  <Check size={17} strokeWidth={2.6} /> Save this spot
                </>
              ) : (
                "Zoom in to your door"
              )}
            </button>
            <button type="button" className="cdp-skip" onClick={onClose}>
              Cancel
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
