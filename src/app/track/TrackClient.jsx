"use client";
import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import {
  Package,
  PackageCheck,
  Truck,
  MapPin,
  Circle,
  Search,
  Loader2,
  BookOpen,
  Zap,
  AlertTriangle,
  Check,
  Home,
  MessageCircle,
} from "lucide-react";

const STEPS = [
  { k: "placed", label: "Placed", Icon: Package },
  { k: "packed", label: "Packed", Icon: PackageCheck },
  { k: "transit", label: "In transit", Icon: Truck },
  { k: "out", label: "Out for delivery", Icon: MapPin },
  { k: "delivered", label: "Delivered", Icon: Home },
];
const STEP_IDX = { placed: 0, packed: 1, booked: 1, transit: 2, out: 3, delivered: 4, hold: 2, cancelled: 0 };

const HEAD = {
  placed: ["Order placed", "We've got your order and will pack it soon."],
  packed: ["Packing your books", "Your parcel is being prepared at our Mumbai hub."],
  booked: ["Handed to India Post", "Your parcel is booked and leaves Mumbai shortly."],
  transit: ["On its way", "Your parcel is moving through India Post's network."],
  out: ["Out for delivery", "Arriving today. Keep your phone handy."],
  delivered: ["Delivered", "Your books have arrived. Happy reading!"],
  hold: ["On hold", "There's a small hold-up. Message us and we'll sort it out."],
  cancelled: ["Order closed", "This order was cancelled or returned. Message us if you need help."],
};

const fmtDay = (ms) =>
  ms ? new Date(ms).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }) : "";
const fmtTime = (ms) =>
  ms ? new Date(ms).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
const fmtShort = (ms) => new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const inr = (n) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;

export default function TrackClient() {
  const params = useSearchParams();
  const router = useRouter();
  const initial = (params.get("id") || params.get("orderId") || params.get("order") || "").trim();
  const [q, setQ] = useState(initial);
  // Result for the ID in the URL; "loading" = the result is for an older ID.
  const [res, setRes] = useState({ id: "", data: null, error: "" });

  useEffect(() => {
    if (!initial) return;
    let live = true;
    fetch(`/api/track?id=${encodeURIComponent(initial)}`)
      .then((r) => r.json())
      .then((d) => {
        if (!live) return;
        if (!d.found) setRes({ id: initial, data: null, error: d.error || "We couldn't find that order. Check the ID and try again." });
        else setRes({ id: initial, data: d, error: "" });
      })
      .catch(() => live && setRes({ id: initial, data: null, error: "Couldn't load the order. Try again." }));
    return () => {
      live = false;
    };
  }, [initial]);

  const submit = (e) => {
    e.preventDefault();
    const id = q.trim().replace(/^#/, "");
    if (id) router.push(`?id=${encodeURIComponent(id)}`);
  };

  const loading = !!initial && res.id !== initial;
  const data = initial && !loading ? res.data : null;
  const error = initial && !loading ? res.error : "";

  return (
    <main className="tk-page">
      <header className="tk-top">
        <a href="https://thebookx.in" className="tk-brand">
          <img src="/icon-192.png" alt="" width={30} height={30} />
          <span>TheBookX</span>
        </a>
        <span className="tk-top-tag">Order tracking</span>
      </header>

      <form className="tk-search" onSubmit={submit}>
        <Search size={17} aria-hidden="true" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Enter your order ID"
          aria-label="Order ID"
          autoCapitalize="characters"
          spellCheck={false}
        />
        <button type="submit" disabled={!q.trim()}>
          Track
        </button>
      </form>

      {loading && (
        <div className="tk-card tk-center">
          <Loader2 size={22} className="tk-spin" /> Finding your parcel…
        </div>
      )}
      {!loading && error && (
        <div className="tk-card tk-center tk-err">
          <AlertTriangle size={20} /> {error}
        </div>
      )}
      {!loading && !error && !data && (
        <div className="tk-card tk-center tk-hint">
          <Package size={26} />
          <b>Where&apos;s my parcel?</b>
          <span>Type the order ID from your order message to see where your books are.</span>
        </div>
      )}
      {data && <Tracking d={data} />}

      <footer className="tk-foot">
        <a href="https://wa.me/917710892108" target="_blank" rel="noreferrer">
          <MessageCircle size={15} /> Need help? Chat with us
        </a>
        <span>© TheBookX · Ships from Mumbai</span>
      </footer>
    </main>
  );
}

function Tracking({ d }) {
  const o = d.order;
  const route = d.route || [];
  const stage = o.stage;
  const [title, sub] = HEAD[stage] || HEAD.placed;
  const stepIdx = STEP_IDX[stage] ?? 0;
  const pct = Math.round((d.progress || 0) * 100);
  const lastReached = [...route].reverse().find((s) => s.reached);
  const next = route.find((s) => !s.reached);
  const moving = stage === "transit" || stage === "out";
  const bad = stage === "hold" || stage === "cancelled";
  // Show the newest stop first in the timeline.
  const timeline = [...route].reverse();

  return (
    <>
      <section className={`tk-card tk-hero${bad ? " bad" : ""}${stage === "delivered" ? " done" : ""}`}>
        <div className="tk-hero-top">
          <span className="tk-oid">Order #{o.id}</span>
          <span className={`tk-status s-${stage}`}>
            <i className="tk-live" aria-hidden="true" />
            {o.status || title}
          </span>
          {o.express && (
            <span className="tk-express" style={{ marginLeft: 0 }}>
              <Zap size={12} /> Express
            </span>
          )}
        </div>
        <h1>{title}</h1>
        <p>
          {o.firstName ? `Hi ${o.firstName}, ${sub.charAt(0).toLowerCase()}${sub.slice(1)}` : sub}
        </p>
        {stage !== "delivered" && !bad && o.eta && (
          <div className="tk-eta">
            {/* Same window and wording as the customer's order page. */}
            {o.etaPhase === "late" ? (
              <>Taking a little longer than usual · <b>arriving soon</b></>
            ) : o.etaPhase === "range" && o.etaFrom ? (
              <>
                Reaches you <b>{fmtDay(o.etaFrom)}</b> – <b>{fmtDay(o.eta)}</b>
              </>
            ) : (
              <>
                Reaches you by <b>{fmtDay(o.eta)}</b>
              </>
            )}
          </div>
        )}

        {/* Mumbai → customer progress bar with the cities in between. */}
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
            {/* Live stretch (orange, faint) up to the parcel; green up to the last city reached. */}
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
                <Truck size={15} />
              </span>
            )}
          </div>
          <div className="tk-bar-meta">
            <span>{d.totalKm ? `${d.totalKm.toLocaleString("en-IN")} km` : ""}</span>
            <span>
              {moving && lastReached
                ? next
                  ? `Last at ${lastReached.name} · next ${next.name}`
                  : `Near ${lastReached.name}`
                : stage === "delivered"
                  ? "Reached you"
                  : "At our Mumbai hub"}
            </span>
          </div>
        </div>

        <ol className="tk-steps">
          {STEPS.map((s, i) => {
            const st = d.steps?.[i] || {};
            // Reached (done or the current step) = filled green; later steps stay hollow.
            const bad = stage === "hold" || stage === "cancelled";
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
      </section>

      <section className="tk-card">
        <h2>Journey</h2>
        <ul className="tk-timeline">
          {timeline.map((s, i) => {
            const isNow = s === lastReached && stage !== "delivered";
            const label =
              s.kind === "origin"
                ? s.reached
                  ? "Left our Mumbai hub"
                  : "At our Mumbai hub"
                : s.kind === "dest"
                  ? stage === "delivered"
                    ? `Delivered in ${s.name}`
                    : stage === "out"
                      ? `Out for delivery in ${s.name}`
                      : `Arriving in ${s.name}`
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
                    {s.km ? ` · ${s.km.toLocaleString("en-IN")} km from Mumbai` : ""}
                    {s.kind === "origin" && o.placedAt ? ` · ordered ${fmtTime(o.placedAt)}` : ""}
                  </small>
                </div>
              </li>
            );
          })}
        </ul>
        {o.shippingId && (
          <a
            className="tk-ip"
            href={`https://www.indiapost.gov.in/_layouts/15/dop.portal.tracking/trackconsignment.aspx`}
            target="_blank"
            rel="noreferrer"
          >
            India Post tracking no. <b>{o.shippingId}</b>
          </a>
        )}
      </section>

      <section className="tk-card">
        <h2>Order details</h2>
        <div className="tk-books">
          {o.books.map((b, i) => (
            <div key={i} className="tk-book">
              <span className="tk-book-ic">
                <BookOpen size={15} />
              </span>
              <span className="tk-book-name">{b.name}</span>
              <span className="tk-book-qty">×{b.qty}</span>
            </div>
          ))}
        </div>
        <div className="tk-rows">
          {o.subtotal > 0 && (
            <div>
              <span>Books</span>
              <span>{inr(o.subtotal)}</span>
            </div>
          )}
          <div>
            <span>Delivery</span>
            <span>{o.delivery > 0 ? inr(o.delivery) : "FREE"}</span>
          </div>
          <div className="tot">
            <span>Order total</span>
            <span>{inr(o.total)}</span>
          </div>
          <div className={`pay${o.payment === "COD" ? " cod" : ""}`}>
            <span>{o.payment === "COD" ? "Pay at delivery" : "Payment"}</span>
            <span>{o.payment === "COD" ? inr(o.codDue) : "Paid online ✓"}</span>
          </div>
        </div>
        <div className="tk-addr">
          <MapPin size={14} /> Delivering to {o.city}
          {o.state && o.state !== o.city ? `, ${o.state}` : ""}
          {o.pincode ? ` · ${o.pincode}` : ""}
        </div>
      </section>
    </>
  );
}
