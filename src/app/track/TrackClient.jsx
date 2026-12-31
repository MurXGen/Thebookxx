"use client";
import { useEffect, useState } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { trackingUrl } from "@/utils/trackingLink";
import ThemeOnBody from "@/components/lab/ThemeOnBody";
import "@/components/lab/Lab.styles.css";
import "./TrackTheme.styles.css";
import { JourneyProgress, JourneyTimeline, JourneyMap, fmtDay } from "@/components/TrackJourney";
import {
  Package,
  MapPin,
  Search,
  BookOpen,
  Zap,
  AlertTriangle,
  MessageCircle,
  Check,
  Undo2,
  X,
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
    <main className="lab tk-page">
      <ThemeOnBody />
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
          <span className="bxl" style={{ "--s": "25px" }} aria-hidden="true" /> Finding your parcel…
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

// Cancelled, returned and refunded orders. No delivery route here: the parcel
// isn't coming, so show what happened and where the money stands.
function ClosedOrder({ d }) {
  const o = d.order;
  const c = o.closed;
  const amount = c.refundAmount > 0 ? inr(c.refundAmount) : "";
  const V = {
    cancelled: ["Order cancelled", "This order was cancelled, so nothing is being delivered."],
    returning: ["Order cancelled", "Your parcel won't be delivered. It goes back to our Mumbai hub."],
    returned: ["Returned to us", "Your parcel came back to our Mumbai hub."],
    refunding: ["Refund in process", `We're working on your refund${amount ? ` of ${amount}` : ""}.`],
    refunded: ["Refund done", amount ? `We've refunded ${amount} for this order.` : "We've refunded this order."],
  }[c.kind];
  const money = c.kind === "refunding" || c.kind === "refunded";
  const back = c.kind === "returning" || c.kind === "returned";
  const steps = [
    { label: "Ordered", at: o.placedAt, on: true },
    ...(money
      ? [
          { label: "Refund started", at: c.refundAt, on: true },
          { label: "Refund done", on: c.kind === "refunded" },
        ]
      : c.kind === "returned"
        ? [{ label: "Sent back", on: true }, { label: "Back with us", on: true }]
        : c.kind === "returning"
          ? [{ label: "Cancelled", on: true, bad: true }, { label: "Back with us" }]
          : [{ label: "Cancelled", on: true, bad: true }]),
  ];
  const paid = o.payment === "COD" ? c.advance : 0;
  const note = money
    ? ""
    : o.payment !== "COD"
      ? "If you already paid for this order, message us and we'll help."
      : paid > 0
        ? `You paid ${inr(paid)} in advance. Message us if you have a question about it.`
        : "You don't have to pay anything for this order.";
  const ask = `Hi TheBookX, I need help with my order ${o.id}.`;

  return (
    <section className={`tk-card tk-hero tk-closed is-${c.kind}`}>
      <div className="tk-hero-top">
        <span className="tk-oid">Order #{o.id}</span>
        <span className="tk-status">{o.status}</span>
      </div>
      <h1>{V[0]}</h1>
      <p>{o.firstName ? `Hi ${o.firstName}. ${V[1]}` : V[1]}</p>

      {back && (
        <div className="tk-back">
          <div className="tk-ends">
            <span>
              <small>Back to</small>
              Mumbai
            </span>
            <span className="r">
              <small>Was going to</small>
              {o.city}
            </span>
          </div>
          <div className="tk-back-line" aria-hidden="true">
            <i className="home" />
            <span>
              {c.kind === "returned" ? <Check size={16} strokeWidth={3} /> : <Undo2 size={16} />}
            </span>
            <i />
          </div>
        </div>
      )}

      <ol className="tk-closed-steps">
        {steps.map((s) => (
          <li key={s.label} className={`${s.on ? "on" : ""}${s.bad ? " bad" : ""}`}>
            <i aria-hidden="true">{s.bad ? <X size={12} strokeWidth={3.5} /> : s.on ? <Check size={12} strokeWidth={3.5} /> : null}</i>
            <b>{s.label}</b>
            {s.at && <small>{fmtDay(s.at)}</small>}
          </li>
        ))}
      </ol>

      {note && <p className="tk-closed-note">{note}</p>}

      <div className="tk-closed-acts">
        <a className="main" href={`https://wa.me/917710892108?text=${encodeURIComponent(ask)}`} target="_blank" rel="noreferrer">
          <MessageCircle size={16} aria-hidden="true" /> Message us
        </a>
        <a href="https://thebookx.in">Browse books</a>
      </div>
      {back && o.shippingId && (
        <a className="tk-ip" href={trackingUrl(o.shippingId)}
          onClick={() => { try { navigator.clipboard.writeText(o.shippingId); } catch {} }}
          title="Copies the tracking number — paste it into the India Post tracking box" target="_blank" rel="noreferrer">
          India Post tracking no. <b>{o.shippingId}</b>
        </a>
      )}
    </section>
  );
}

function Tracking({ d }) {
  const o = d.order;
  const closed = o.closed;
  const stage = o.stage;
  let [title, sub] = HEAD[stage] || HEAD.placed;
  const bad = stage === "hold" || stage === "cancelled";
  if (d.real && stage === "transit") {
    const left = d.real.kind === "left";
    title = `${left ? "Left" : "Reached"} ${d.real.place.split(",")[0]}`;
    sub = left ? `Your parcel is on its way to ${o.city}.` : `Your parcel was last scanned here and is on its way to ${o.city}.`;
  } else if (stage === "hold" && o.holdNote) sub = `${o.holdNote.replace(/\.$/, "")}. Message us and we'll sort it out.`;
  else if (d.real && stage === "hold") sub = `Your parcel is waiting at ${d.real.place}. Message us and we'll sort it out.`;

  return (
    <>
      {closed && <ClosedOrder d={d} />}
      {!closed && (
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
              <>
                Running a little late. Reaches you in <b>1–2 days</b>, by <b>{fmtDay(o.eta)}</b>
              </>
            ) : o.etaPhase === "range" && o.etaFrom ? (
              <>
                Reaches you <b>{fmtDay(o.etaFrom)}</b> – <b>{fmtDay(o.eta)}</b>
              </>
            ) : (
              <>
                Reaches you by <b>{fmtDay(o.eta)}</b>
              </>
            )}
            {o.etaUpdated && (
              <small className="tk-eta-note">
                <b>New date.</b> {o.etaNote || "Your parcel needs a little more time. Sorry for the wait."}
              </small>
            )}
          </div>
        )}

        {/* Mumbai → customer progress bar + the 5 steps (shared with the order page). */}
        <JourneyProgress d={d} />
      </section>
      )}

      {(!bad || d.real) && (
        <section className="tk-card tk-map-card">
          <h2>{d.real ? "Where your parcel is" : "Route map"}</h2>
          <JourneyMap d={d} />
        </section>
      )}

      {!closed && (
      <section className="tk-card">
        <h2>Journey</h2>
        <JourneyTimeline d={d} />
        {o.shippingId && (
          <a
            className="tk-ip"
            href={trackingUrl(o.shippingId)}
          onClick={() => { try { navigator.clipboard.writeText(o.shippingId); } catch {} }}
          title="Copies the tracking number — paste it into the India Post tracking box"
            target="_blank"
            rel="noreferrer"
          >
            India Post tracking no. <b>{o.shippingId}</b>
          </a>
        )}
      </section>
      )}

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
          {(o.lines || []).map((l) => (
            <div key={l.k}>
              <span>{l.label}</span>
              <span>{l.text}</span>
            </div>
          ))}
          <div className="tot">
            <span>Order total</span>
            <span>{inr(o.total)}</span>
          </div>
          {closed ? (
            closed.refundAmount > 0 && (
              <div className="pay">
                <span>{closed.kind === "refunded" ? "Refunded" : "Refund"}</span>
                <span>{inr(closed.refundAmount)}</span>
              </div>
            )
          ) : (
            <div className={`pay${o.payment === "COD" ? " cod" : ""}`}>
              <span>{o.payment === "COD" && o.stage !== "delivered" ? "Pay at delivery" : "Payment"}</span>
              <span>{o.payment !== "COD" ? "Paid online ✓" : o.stage === "delivered" ? "Paid ✓" : inr(o.codDue)}</span>
            </div>
          )}
        </div>
        <div className="tk-addr">
          <MapPin size={14} /> {closed ? "Ordered to" : "Delivering to"} {o.city}
          {o.state && o.state !== o.city ? `, ${o.state}` : ""}
          {o.pincode ? ` · ${o.pincode}` : ""}
        </div>
      </section>
    </>
  );
}
