"use client";
// The parts under the order page's picture that you can play with: a book that
// opens to a reading plan, a bill that prints like a paper receipt, the stamp
// on the address label, the tracking ticket and the city stops.
import "./OrderBits.styles.css";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Copy, Download, ExternalLink, House } from "lucide-react";
import { JourneyTimeline } from "@/components/TrackJourney";
import { slugify } from "@/lib/bookSeo";

const EASE = [0.22, 1, 0.36, 1];
export const Fold = ({ open, children }) => (
  <AnimatePresence initial={false}>
    {open && (
      <motion.div
        className="ob-fold"
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: "auto", opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        transition={{ duration: 0.36, ease: EASE }}
      >
        {children}
      </motion.div>
    )}
  </AnimatePresence>
);

// True once the box has been on the screen.
function useSeen(ref) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (!ref.current) return undefined;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      setSeen(true);
      io.disconnect();
    }, { threshold: 0.2 });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [ref]);
  return seen;
}

/* ── A book you can open ── */
const PACE = "tbx_read_pace";
const paceNow = () => {
  try {
    const n = Number(localStorage.getItem(PACE));
    return n >= 5 && n <= 100 ? n : 20;
  } catch {
    return 20;
  }
};

// "208" or a range, "300-320" (then the bigger number); sets ("10 volumes") have none.
const pagesOf = (meta) => {
  const m = String(meta?.pages || "").trim().match(/^(?:(\d+)\s*[-–]\s*)?(\d+)\+?$/);
  return m ? { n: Number(m[2]), about: !!m[1] } : { n: 0 };
};
export const canPlan = (name, meta) => pagesOf(meta).n > 0 && !!meta.image && !/quickread/i.test(name);

// The cover swings open: a name plate on the left, a reading plan on the right.
export function OpenBook({ meta, plate, owner, now, arrived }) {
  const [pace, setPace] = useState(paceNow);
  const { n: pages, about } = pagesOf(meta);
  const days = Math.ceil(pages / pace);
  const end = new Date(now + (days - 1) * 86400000).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
  const pick = (e) => {
    const n = Number(e.target.value);
    setPace(n);
    try {
      localStorage.setItem(PACE, String(n));
    } catch {}
  };
  return (
    <div className="obp">
      <div className="obp-book">
        <div className="obp-page">
          <label>
            <span>Read <b>{pace} pages</b> a day</span>
            <input type="range" min="5" max="100" step="5" value={pace} onChange={pick} style={{ "--at": `${((pace - 5) / 95) * 100}%` }} aria-valuetext={`${pace} pages a day`} />
          </label>
          <p aria-live="polite">
            <strong key={days}>{days} {days === 1 ? "day" : "days"}</strong>
            {arrived ? `Start today, finish on ${end}` : `to finish ${about ? "about" : "all"} ${pages} pages`}
          </p>
          <Link href={`/books/${slugify(meta.name)}`}>See this book</Link>
        </div>
        <div className="obp-cover" aria-hidden="true">
          <img src={meta.image} alt="" />
          <span className="obp-plate">
            <small>{plate}</small>
            <b>{owner}</b>
          </span>
        </div>
      </div>
    </div>
  );
}

/* ── The bill, printed on paper ── */
export function PaperBill({ saved, onDownload, children }) {
  const ref = useRef(null);
  const seen = useSeen(ref);
  const [pull, setPull] = useState(0);
  return (
    <>
      <div ref={ref} className={`obr${seen ? " on" : ""}`}>
        <div className="obr-paper">
          <div key={pull} className={`obr-in${pull ? " pull" : ""}`}>
            {children}
            {saved > 0 && <span className="obr-stamp"><span>You saved</span><span className="short">Saved</span> <b>₹{saved}</b></span>}
          </div>
        </div>
      </div>
      <div className="od-bill-actions">
        <button
          type="button"
          className="od-bill-btn"
          onClick={() => {
            setPull((n) => n + 1);
            onDownload();
          }}
        >
          <Download size={16} /> Download bill
        </button>
      </div>
    </>
  );
}

/* ── The stamp on the address label; it gets its postmark once the parcel has left ── */
export function Stamp({ sent }) {
  const ref = useRef(null);
  const seen = useSeen(ref);
  return (
    <span ref={ref} className={`obs${sent && seen ? " sent" : ""}`} aria-hidden="true">
      <span className="obs-in"><House size={24} strokeWidth={2} /></span>
      {sent && (
        <svg className="obs-mark" viewBox="0 0 92 56">
          <circle cx="28" cy="28" r="25" />
          <circle cx="28" cy="28" r="17" />
          <path d="M54 16q6-5 12 0t12 0 12 0M54 28q6-5 12 0t12 0 12 0M54 40q6-5 12 0t12 0 12 0" />
          <text x="28" y="32">SENT</text>
        </svg>
      )}
    </span>
  );
}

/* ── Tracking number: tap to copy ── */
// Some in-app browsers have no clipboard: copy through a hidden box there.
async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const box = Object.assign(document.createElement("textarea"), { value: text, readOnly: true });
    box.style.cssText = "position:fixed;top:0;opacity:0";
    document.body.append(box);
    box.select();
    const done = document.execCommand("copy");
    box.remove();
    return done;
  }
}

export function TrackTicket({ id, href, onCopy }) {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (!ok) return undefined;
    const t = setTimeout(() => setOk(false), 1800);
    return () => clearTimeout(t);
  }, [ok]);
  const copy = () =>
    copyText(id).then((done) => {
      if (!done) return;
      setOk(true);
      onCopy?.();
    });
  return (
    <div className="obt">
      <button type="button" className={`obt-id${ok ? " ok" : ""}`} onClick={copy} aria-label={`Copy tracking ID ${id}`}>
        <span>
          <small>{ok ? "Copied" : "Tracking ID"}</small>
          <b>{id}</b>
        </span>
        <i aria-hidden="true">{ok ? <Check size={20} strokeWidth={3} /> : <Copy size={20} />}</i>
      </button>
      {href && (
        <a className="obt-go" href={href} target="_blank" rel="noopener noreferrer" onClick={copy} aria-label={`Track parcel ${id} on India Post`}>
          Track <ExternalLink size={17} aria-hidden="true" />
        </a>
      )}
    </div>
  );
}

/* ── Where the parcel was last, and every city when tapped ── */
export function CityUpdates({ d, open, onToggle }) {
  const route = d.route || [];
  const last = [...route].reverse().find((s) => s.reached);
  const next = route.find((s) => !s.reached);
  const home = d.order?.stage === "delivered";
  const at = !last
    ? "Getting ready at TheBookX"
    : home
      ? `Delivered in ${route[route.length - 1].name}`
      : last.kind === "origin"
        ? "Left TheBookX, Mumbai"
        : `Last in ${last.name}`;
  return (
    <div className="obc">
      <button type="button" className="obc-btn" onClick={onToggle} aria-expanded={open}>
        <i className={`obc-dot${home ? " home" : ""}`} aria-hidden="true" />
        <span>
          <b>{route.length ? at : "City-by-city updates"}</b>
          <small>{home || !next ? "See every city it passed" : `Next stop: ${next.name}`}</small>
        </span>
        <ChevronDown size={20} className={`od-items-chev${open ? " open" : ""}`} aria-hidden="true" />
      </button>
      <Fold open={open}>
        <JourneyTimeline d={d} compact />
      </Fold>
    </div>
  );
}
