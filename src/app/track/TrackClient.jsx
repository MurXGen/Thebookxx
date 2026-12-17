"use client";
import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { JourneyProgress, JourneyTimeline, JourneyMap, fmtDay } from "@/components/TrackJourney";
import {
  Package,
  MapPin,
  Search,
  Loader2,
  BookOpen,
  Zap,
  AlertTriangle,
  MessageCircle,
} from "lucide-react";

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

const inr = (n) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;

export default function TrackClient() {
  const params = useSearchParams();
  const router = useRouter();
  const initial = (params.get("id") || params.get("orderId") || params.get("order") || "").trim();
  const placeKey = ["at", "ll", "ev", "t"].map((k) => params.get(k) || "").join("|");
  const [q, setQ] = useState(initial);
  // Result for the ID in the URL; "loading" = the result is for an older ID.
  const [res, setRes] = useState({ id: "", data: null, error: "" });

  useEffect(() => {
    if (!initial) return;
    const [at, ll, ev, t] = placeKey.split("|");
    const place = { at, ll, ev, t };
    let live = true;
    // Place parameters on the link only describe the order the link is for.
    const ask = new URLSearchParams({ id: initial });
    ["at", "ll", "ev", "t"].forEach((k) => place[k] && ask.set(k, place[k]));
    fetch(`/api/track?${ask}`)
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
  }, [initial, placeKey]);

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
          <img src="/icon-black-192.png" alt="" width={30} height={30} />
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
  const stage = o.stage;
  let [title, sub] = HEAD[stage] || HEAD.placed;
  const bad = stage === "hold" || stage === "cancelled";
  if (d.real && stage === "transit") {
    const left = d.real.kind === "left";
    title = `${left ? "Left" : "Reached"} ${d.real.place.split(",")[0]}`;
    sub = left ? `Your parcel is on its way to ${o.city}.` : `Your parcel was last scanned here and is on its way to ${o.city}.`;
  } else if (d.real && stage === "hold") sub = `Your parcel is waiting at ${d.real.place}. Message us and we'll sort it out.`;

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

        {/* Mumbai → customer progress bar + the 5 steps (shared with the order page). */}
        <JourneyProgress d={d} />
      </section>

      {(!bad || d.real) && (
        <section className="tk-card tk-map-card">
          <h2>{d.real ? "Where your parcel is" : "Route map"}</h2>
          <JourneyMap d={d} />
        </section>
      )}

      <section className="tk-card">
        <h2>Journey</h2>
        <JourneyTimeline d={d} />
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
