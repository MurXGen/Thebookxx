"use client";
// Simulated Mumbai → customer journey, shared by tracking.thebookx.in and the
// customer's order page so both show the same cities, dates and progress.
// Data comes from GET /api/track?id=<Order ID>.
import { useEffect, useRef } from "react";
import { Package, PackageCheck, Truck, MapPin, Circle, Check, Home, Info } from "lucide-react";
import "@/app/track/track.css";

export const TRACK_SITE = "https://tracking.thebookx.in";
export const trackPageUrl = (id) => `${TRACK_SITE}/?id=${encodeURIComponent(String(id || ""))}`;

const STEPS = [
  { k: "placed", label: "Placed", Icon: Package },
  { k: "packed", label: "Packed", Icon: PackageCheck },
  { k: "transit", label: "In transit", Icon: Truck },
  { k: "out", label: "Out for delivery", Icon: MapPin },
  { k: "delivered", label: "Delivered", Icon: Home },
];
const STEP_IDX = { placed: 0, packed: 1, booked: 1, transit: 2, out: 3, delivered: 4, hold: 2, cancelled: 0 };

export const fmtDay = (ms) =>
  ms ? new Date(ms).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }) : "";
const fmtTime = (ms) =>
  ms ? new Date(ms).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
const fmtShort = (ms) => new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short" });

// "Reaches you Fri 11 Dec – Wed 16 Dec" / "Reaches you by …" / late — the
// same wording on both pages.
export function etaLine(o) {
  if (!o?.eta) return "";
  if (o.etaPhase === "late") return "Taking a little longer than usual — it should reach you soon";
  if (o.etaPhase === "range" && o.etaFrom) return `Reaches you ${fmtDay(o.etaFrom)} – ${fmtDay(o.eta)}`;
  return `Reaches you by ${fmtDay(o.eta)}`;
}

const lastReachedOf = (route) => [...route].reverse().find((s) => s.reached);

// Mumbai → city progress bar with the hub cities, then the 5 status steps.
export function JourneyProgress({ d, showSteps = true, Vehicle = Truck }) {
  const o = d.order;
  const route = d.route || [];
  const stage = o.stage;
  const stepIdx = STEP_IDX[stage] ?? 0;
  const pct = Math.round((d.progress || 0) * 100);
  const lastReached = lastReachedOf(route);
  const next = route.find((s) => !s.reached);
  const moving = stage === "transit" || stage === "out";
  const bad = stage === "hold" || stage === "cancelled";
  return (
    <>
      <div className="tk-journey">
        <div className="tk-ends">
          <span>
            <small>From</small>
            Mumbai
          </span>
          <span className="r">
            <small>To</small>
            {o.city}
          </span>
        </div>
        <div className="tk-bar" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="tk-bar-live" style={{ width: `${pct}%` }} />
          <div className="tk-bar-fill" style={{ width: `${Math.round((d.achieved ?? d.progress) * 100)}%` }} />
          {route.map((s, i) => (
            <span
              key={i}
              className={`tk-dot${s.reached ? " on" : ""}${s.kind !== "hub" ? " end" : ""}${
                (s === lastReached && stage !== "delivered" && !moving) || (stage === "delivered" && s.kind === "dest") ? " pulse" : ""
              }`}
              style={{ left: `${s.t * 100}%` }}
              title={s.name}
            />
          ))}
          {moving && (
            <span className="tk-truck" style={{ left: `${pct}%` }}>
              <Vehicle size={15} />
            </span>
          )}
        </div>
        <div className="tk-bar-meta">
          <span>{d.totalKm ? `${d.totalKm.toLocaleString("en-IN")} km` : ""}</span>
          <span>
            {d.real
              ? `Last seen at ${d.real.place.split(",")[0]}`
              : moving && lastReached
              ? next
                ? `Last at ${lastReached.name} · next ${next.name}`
                : `Near ${lastReached.name}`
              : stage === "delivered"
                ? "Reached you"
                : "At our Mumbai hub"}
          </span>
        </div>
      </div>

      {showSteps && (
        <ol className="tk-steps">
          {STEPS.map((s, i) => {
            const st = d.steps?.[i] || {};
            const reached = (st.done ?? i < stepIdx) || (i === stepIdx && !bad);
            const live = i === stepIdx && stage !== "delivered" && !bad;
            return (
              <li key={s.k} className={`${reached ? "done" : i === stepIdx ? "now" : ""}${live ? " live" : ""}`}>
                <span className="tk-step-ic">{reached && !live ? <Check size={15} strokeWidth={3} /> : <s.Icon size={14} />}</span>
                <span>{s.label}</span>
                {st.at && <small>{fmtShort(st.at)}</small>}
              </li>
            );
          })}
        </ol>
      )}
    </>
  );
}

// City-by-city journey, newest first.
export function JourneyTimeline({ d, compact = false }) {
  const o = d.order;
  const route = d.route || [];
  const stage = o.stage;
  const lastReached = lastReachedOf(route);
  return (
    <ul className="tk-timeline">
      {[...route].reverse().map((s, i) => {
        const isNow = s === lastReached && stage !== "delivered";
        const label =
          s.kind === "origin"
            ? s.reached
              ? compact ? "Left TheBookX" : "Left our Mumbai hub"
              : compact ? "At TheBookX" : "At our Mumbai hub"
            : s.kind === "dest"
              ? stage === "delivered"
                ? `Delivered in ${s.name}`
                : stage === "out"
                  ? `Out for delivery in ${s.name}`
                  : `Arriving in ${s.name}`
              : s.real
                ? `Reached ${s.name}`
              : s.reached
                ? `Passed through ${s.name}`
                : `Will pass ${s.name}`;
        return (
          <li key={i} className={`${s.reached ? "on" : ""}${isNow ? " now" : ""}`}>
            <span className="tk-tl-dot">
              {s.reached ? (
                <i className="tk-tl-check">
                  <Check size={12} strokeWidth={3.5} />
                </i>
              ) : (
                <Circle size={14} />
              )}
            </span>
            <div>
              <b>{label}</b>
              {(s.at || s.expect) && (
                <span className={`tk-tl-date${s.at ? " on" : ""}`}>
                  {s.at ? fmtTime(s.at) : `Expected ${fmtDay(s.expect)}`}
                </span>
              )}
              <small>
                {s.state}
                {s.km && !compact ? ` · ${s.km.toLocaleString("en-IN")} km from Mumbai` : ""}
                {s.kind === "origin" && o.placedAt ? ` · ordered ${fmtTime(o.placedAt)}` : ""}
              </small>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

// Where the parcel is on the simulated route: the point `progress` of the way
// along it (between the two stops either side), Mumbai before it leaves, the
// customer's city once delivered.
export function parcelPoint(d) {
  const route = (d.route || []).filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng));
  if (!route.length) return null;
  const stage = d.order?.stage;
  if (d.real) return { lat: d.real.lat, lng: d.real.lng, near: d.real.place };
  if (stage === "delivered") return { ...route[route.length - 1], near: route[route.length - 1].name };
  const p = ["transit", "out"].includes(stage) ? d.progress || 0 : 0;
  if (p <= 0) return { ...route[0], near: route[0].name };
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1];
    const b = route[i];
    if (p <= b.t) {
      const f = b.t > a.t ? (p - a.t) / (b.t - a.t) : 1;
      return { lat: a.lat + (b.lat - a.lat) * f, lng: a.lng + (b.lng - a.lng) * f, near: f < 0.5 ? a.name : b.name };
    }
  }
  const last = route[route.length - 1];
  return { ...last, near: last.name };
}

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
    const sc = document.createElement("script");
    sc.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    sc.async = true;
    sc.onload = () => resolve(window.L);
    sc.onerror = () => resolve(null);
    document.body.appendChild(sc);
  });
}

// Route map (tracking.thebookx.in only): the hub cities, the stretch covered,
// and a pin at the parcel's simulated position.
export function JourneyMap({ d }) {
  const el = useRef(null);
  useEffect(() => {
    let map = null;
    let dead = false;
    const stops = (d.route || []).filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng));
    if (!stops.length) return undefined;
    loadLeaflet().then((L) => {
      if (dead || !L || !el.current) return;
      map = L.map(el.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false });
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap",
        maxZoom: 18,
      }).addTo(map);
      const pts = stops.map((s) => [s.lat, s.lng]);
      L.polyline(pts, { color: "#a8a29e", weight: 3, dashArray: "6 8", opacity: 0.9 }).addTo(map);
      const here = parcelPoint(d);
      // Covered stretch: every stop already reached, then the parcel.
      const done = stops.filter((s) => s.reached).map((s) => [s.lat, s.lng]);
      if (here && d.order.stage !== "delivered" && done.length) done.push([here.lat, here.lng]);
      if (d.order.stage === "delivered") done.splice(0, done.length, ...pts);
      if (done.length > 1) L.polyline(done, { color: "#ea580c", weight: 4 }).addTo(map);
      stops.forEach((s) => {
        L.circleMarker([s.lat, s.lng], {
          radius: s.kind === "hub" ? 5 : 7,
          color: s.reached ? "#16a34a" : "#a8a29e",
          weight: 2,
          fillColor: s.reached ? "#22c55e" : "#fff",
          fillOpacity: 1,
        })
          .bindTooltip(s.name, { direction: "top", offset: [0, -6] })
          .addTo(map);
      });
      if (here) {
        const icon = L.divIcon({
          className: "tk-map-pin",
          html: '<span class="tk-map-pin-in">📦</span>',
          iconSize: [34, 34],
          iconAnchor: [17, 17],
        });
        const mk = L.marker([here.lat, here.lng], { icon, zIndexOffset: 1000 }).addTo(map);
        if (d.real) {
          pts.push([here.lat, here.lng]);
          const when = d.real.at ? `<br>${fmtTime(d.real.at)}` : "";
          const name = document.createElement("i");
          name.textContent = here.near; // from the link, so never as HTML
          mk.bindPopup(`<b>${name.innerHTML}</b>${when}`, { closeButton: false, autoPan: false, offset: [0, -10] });
        } else mk.bindPopup(d.order.stage === "delivered" ? `Delivered in ${here.near}` : `Around ${here.near}`);
        map.fitBounds(L.latLngBounds(pts).pad(d.real ? 0.3 : 0.18), { maxZoom: 11 });
        if (d.real) mk.openPopup();
      } else map.fitBounds(L.latLngBounds(pts).pad(0.18));
    });
    return () => {
      dead = true;
      if (map) map.remove();
    };
  }, [d]);
  return (
    <>
      <div ref={el} className="tk-map" role="img" aria-label="Approximate route map of your parcel" />
      <p className="tk-map-note">
        <Info size={13} />{" "}
        {d.real
          ? `The pin is the last place India Post scanned your parcel${d.real.at ? `, ${fmtTime(d.real.at)}` : ""}. The line is only the rough direction.`
          : "This map is only an approximate view of the route. It isn't the exact or live location of your parcel."}
      </p>
    </>
  );
}
