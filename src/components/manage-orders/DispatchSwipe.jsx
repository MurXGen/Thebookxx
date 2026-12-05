"use client";

// Dispatch mode (phones): a full-screen, distraction-free card stack.
//   top    — Swipe / List tabs only
//   middle — one parcel card (book cover, who / where, weight, size, tracking)
//            swipe right = booked, left = not booked (round buttons on the
//            card's edge do the same, ↺ undoes)
//   bottom — search (PIN code / last digits of the order ID) and "Exit
//            dispatch mode"
// A scanned / typed India Post tracking ID saves the order to the sheet
// straight away (onSaveNow). "Booked" is the console's per-device flag.

import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AnimatePresence,
  animate,
  motion,
  useDragControls,
  useMotionValue,
  useReducedMotion,
  useTransform,
} from "framer-motion";
import { Check, X, RotateCcw, ScanLine, Zap, Package, Gift, Loader2, BookOpen, MapPin, Search, LogOut } from "lucide-react";
import "./DispatchSwipe.css";

const TRACK_RE = /^[A-Z]{2}\d{9}[A-Z]{2}$/;
const STORE = "mo_dq_swipe_v1";
const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
const readDecided = () => {
  try {
    return JSON.parse(sessionStorage.getItem(STORE) || "{}") || {};
  } catch {
    return {};
  }
};

function Covers({ covers, title }) {
  const list = covers.slice(0, 3);
  if (!list.length) {
    return (
      <div className="dq-cov-empty" aria-hidden="true">
        <BookOpen size={34} />
      </div>
    );
  }
  return (
    <div className={`dq-cov n${list.length}`}>
      {list.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={i} src={src} alt={i === 0 ? title : ""} draggable={false} loading="eager" />
      ))}
    </div>
  );
}

function Card({ order, info, depth, pos, total, onDecide, onScan, onSaveNow, saving, parcel, setDraft, setTrack, reduce, flyRef }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-240, 0, 240], [-12, 0, 12]);
  const yes = useTransform(x, [24, 120], [0, 1]);
  const no = useTransform(x, [-120, -24], [1, 0]);
  const drag = useDragControls();
  const top = depth === 0;
  const oid = String(order["Order ID"] || "");
  const books = order.parsedBooks || [];
  const nBooks = books.reduce((n, b) => n + (Number(b.quantity) || 1), 0);
  const st = parcel;
  const savedTrk = !!st.trk && st.t.trim().toUpperCase() === st.trk.toUpperCase();

  const fly = async (dir) => {
    const w = typeof window !== "undefined" ? window.innerWidth : 400;
    if (!reduce) await animate(x, dir === "right" ? w * 1.25 : -w * 1.25, { duration: 0.26, ease: [0.4, 0, 1, 1] });
    onDecide(order, dir);
  };
  useEffect(() => {
    if (top && flyRef) flyRef.current = fly;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [top, oid]);

  return (
    <motion.article
      className={`dq-card${top ? " top" : ""}`}
      style={top ? { x, rotate, zIndex: 10 } : { zIndex: 10 - depth }}
      initial={reduce ? false : { scale: 0.9, y: 26, opacity: 0 }}
      animate={{ scale: 1 - depth * 0.05, y: depth * 12, opacity: depth > 2 ? 0 : 1 }}
      exit={{ opacity: 0, transition: { duration: 0.1 } }}
      transition={{ type: "spring", stiffness: 430, damping: 34 }}
      drag={top ? "x" : false}
      dragControls={drag}
      dragListener={false}
      dragSnapToOrigin
      dragElastic={0.85}
      onPointerDown={
        top
          ? (e) => {
              // Typing / tapping controls never starts a swipe.
              if (e.target.closest("input, button, select, textarea, a, label")) return;
              drag.start(e);
            }
          : undefined
      }
      onDragEnd={(_, i) => {
        if (i.offset.x > 110 || i.velocity.x > 650) fly("right");
        else if (i.offset.x < -110 || i.velocity.x < -650) fly("left");
      }}
      aria-hidden={!top}
    >
      {top && (
        <>
          <motion.span className="dq-stamp yes" style={{ opacity: yes }} aria-hidden="true">
            BOOKED
          </motion.span>
          <motion.span className="dq-stamp no" style={{ opacity: no }} aria-hidden="true">
            NOT BOOKED
          </motion.span>
        </>
      )}

      {/* Cover hero */}
      <div className="dq-hero">
        <Covers covers={order.__covers || []} title={books[0]?.name || ""} />
        <div className="dq-hero-chips">
          {order.__thunder ? (
            <span className="dq-chip thunder">
              <Zap size={12} /> Thunder
            </span>
          ) : order.__speed ? (
            <span className="dq-chip speed">
              <Zap size={12} /> Speed
            </span>
          ) : (
            <span className="dq-chip bp">
              <Package size={12} /> Business
            </span>
          )}
          {order.__gift && (
            <span className="dq-chip gift">
              <Gift size={12} /> Gift
            </span>
          )}
          {info && <span className="dq-chip booked">✓ Booked</span>}
        </div>
        <span className="dq-count">
          {pos} / {total}
        </span>
      </div>

      <div className="dq-body">
        <div className="dq-who">
          <div>
            <h3>{String(order["Customer Name"] || "—").trim()}</h3>
            <p className="dq-id">
              {oid.slice(0, -4)}
              <b>{oid.slice(-4)}</b>
            </p>
          </div>
          <span className={`dq-pay${order.__cod > 0 ? " cod" : ""}`}>{order.__cod > 0 ? `COD ${inr(order.__cod)}` : "Prepaid"}</span>
        </div>
        <p className="dq-place">
          <MapPin size={14} aria-hidden="true" />
          <span>
            {[order["City"], order["State"]].filter(Boolean).join(", ") || "—"} · <b>{order["Pincode"] || "—"}</b>
          </span>
        </p>
        <p className="dq-books">
          <BookOpen size={13} aria-hidden="true" />
          <span>
            <b>{nBooks}</b> · {books.map((b) => `${b.name}${Number(b.quantity) > 1 ? ` ×${b.quantity}` : ""}`).join(" · ")}
          </span>
        </p>

        <div className="dq-parcel">
          <label>
            <span>Weight g</span>
            <input
              inputMode="numeric"
              value={st.d.w}
              placeholder="450"
              onChange={(e) => setDraft(oid, { w: e.target.value.replace(/[^\d]/g, "").slice(0, 5) })}
              tabIndex={top ? 0 : -1}
            />
          </label>
          {["l", "b", "h"].map((k, i) => (
            <label key={k}>
              <span>{["L", "B", "H"][i]} cm</span>
              <input
                inputMode="numeric"
                value={st.d[k]}
                onChange={(e) => setDraft(oid, { [k]: e.target.value.replace(/[^\d]/g, "").slice(0, 3) })}
                tabIndex={top ? 0 : -1}
              />
            </label>
          ))}
        </div>

        <div className={`dq-track${savedTrk ? " saved" : ""}`}>
          <input
            value={st.t}
            placeholder="Tracking ID"
            autoCapitalize="characters"
            spellCheck={false}
            onChange={(e) => {
              const v = e.target.value.toUpperCase().replace(/\s/g, "");
              setTrack(oid, v);
              if (TRACK_RE.test(v) && v !== st.trk) onSaveNow(order, v);
            }}
            tabIndex={top ? 0 : -1}
          />
          <button type="button" className="dq-scan" onClick={() => onScan(oid)} tabIndex={top ? 0 : -1}>
            <ScanLine size={18} /> Scan
          </button>
        </div>
        <div className="dq-status">
          {saving ? (
            <span className="dq-saving">
              <span className="dq-spin">
                <Loader2 size={13} />
              </span>{" "}
              Saving to sheet…
            </span>
          ) : savedTrk ? (
            <span className="dq-ok">✓ Saved · {st.trk}</span>
          ) : st.dirty && st.d.w ? (
            <button type="button" className="dq-save" onClick={() => onSaveNow(order)} tabIndex={top ? 0 : -1}>
              Save weight &amp; size
            </button>
          ) : (
            <span className="dq-hint">Scan the tracking ID — it saves by itself</span>
          )}
        </div>
      </div>
    </motion.article>
  );
}

export default function DispatchSwipe({
  orders,
  parcelStateOf,
  setDraft,
  setTrack,
  bookedInfo,
  onBooked,
  onNotBooked,
  onScan,
  onSaveNow,
  savingIds,
  onListView,
  query,
  setQuery,
  dark,
}) {
  const reduce = useReducedMotion();
  const [decided, setDecided] = useState(readDecided); // oid → "right" | "left" (this tab)
  const [history, setHistory] = useState([]);
  const flyRef = useRef(null);
  useEffect(() => {
    // Lock the page behind dispatch mode.
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify(decided));
    } catch {}
  }, [decided]);

  const ids = useMemo(() => orders.map((o) => String(o["Order ID"])), [orders]);
  const deck = orders.filter((o) => !decided[String(o["Order ID"])]);
  const doneN = ids.filter((id) => decided[id]).length;
  const yesN = ids.filter((id) => decided[id] === "right").length;

  const decide = (order, dir) => {
    const oid = String(order["Order ID"]);
    const wasBooked = !!bookedInfo(oid);
    if (dir === "right") onBooked(order);
    else onNotBooked(order);
    setHistory((h) => [...h.slice(-30), { oid, wasBooked, order }]);
    setDecided((d) => ({ ...d, [oid]: dir }));
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(dir === "right" ? 18 : 10);
  };
  const undo = () => {
    const last = history[history.length - 1];
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    setDecided((d) => {
      const n = { ...d };
      delete n[last.oid];
      return n;
    });
    if (last.wasBooked) onBooked(last.order, true);
    else onNotBooked(last.order, true);
  };
  const tap = (dir) => {
    if (flyRef.current) flyRef.current(dir);
    else if (deck[0]) decide(deck[0], dir);
  };

  if (typeof document === "undefined") return null;
  const shown = deck.slice(0, 3);

  return createPortal(
    <motion.div
      className={`dq-mode${dark ? " dark" : ""}`}
      initial={reduce ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      role="dialog"
      aria-label="Dispatch mode"
    >
      {/* Top: the two views */}
      <div className="dq-top">
        <div className="dq-tabs" role="tablist" aria-label="Dispatch view">
          {[
            ["swipe", "Swipe"],
            ["list", "List"],
          ].map(([k, l]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={k === "swipe"}
              className={k === "swipe" ? "on" : ""}
              onClick={() => k === "list" && onListView()}
            >
              {k === "swipe" && <motion.span layoutId="dq-tab-pill" className="dq-tab-pill" />}
              <span>{l}</span>
            </button>
          ))}
        </div>
        <div className="dq-prog" aria-label={`${doneN} of ${ids.length} done`}>
          <motion.span animate={{ width: `${ids.length ? (doneN / ids.length) * 100 : 0}%` }} transition={{ duration: 0.35 }} />
        </div>
      </div>

      {/* Middle: the card stack */}
      <div className="dq-stage">
        <AnimatePresence initial={false}>
          {shown.length ? (
            shown
              .map((o, i) => {
                const oid = String(o["Order ID"]);
                return (
                  <Card
                    key={oid}
                    order={o}
                    info={bookedInfo(oid)}
                    depth={i}
                    pos={doneN + 1 + i}
                    total={ids.length}
                    reduce={reduce}
                    parcel={parcelStateOf(o)}
                    setDraft={setDraft}
                    setTrack={setTrack}
                    onDecide={decide}
                    onScan={onScan}
                    onSaveNow={onSaveNow}
                    saving={savingIds.has(oid)}
                    flyRef={i === 0 ? flyRef : null}
                  />
                );
              })
              .reverse()
          ) : (
            <motion.div key="done" className="dq-done" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}>
              <span className="dq-done-ic">{ids.length ? "🎉" : "🔍"}</span>
              <h3>{ids.length ? "All done" : query ? "No match" : "Queue is empty"}</h3>
              <p>
                {ids.length
                  ? `${yesN} booked · ${doneN - yesN} not booked`
                  : query
                    ? `Nothing matches “${query}”.`
                    : "Add orders to the Dispatch queue from the Orders tab."}
              </p>
              {ids.length > 0 && (
                <button
                  type="button"
                  className="dq-again"
                  onClick={() => {
                    setDecided((d) => {
                      const n = { ...d };
                      ids.forEach((id) => delete n[id]);
                      return n;
                    });
                    setHistory([]);
                  }}
                >
                  <RotateCcw size={16} /> Go through again
                </button>
              )}
            </motion.div>
          )}
        </AnimatePresence>
        {shown.length > 0 && (
          <div className="dq-acts">
            <motion.button whileTap={{ scale: 0.88 }} type="button" className="dq-act no" onClick={() => tap("left")} aria-label="Not booked">
              <X size={24} strokeWidth={2.8} />
            </motion.button>
            <motion.button whileTap={{ scale: 0.88 }} type="button" className="dq-act undo" onClick={undo} disabled={!history.length} aria-label="Undo">
              <RotateCcw size={17} />
            </motion.button>
            <motion.button whileTap={{ scale: 0.88 }} type="button" className="dq-act yes" onClick={() => tap("right")} aria-label="Booked">
              <Check size={26} strokeWidth={3} />
            </motion.button>
          </div>
        )}
      </div>

      {/* Bottom: search + exit */}
      <div className="dq-bottom">
        <label className="dq-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            inputMode="search"
            placeholder="PIN code or last 4 of order ID"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search the queue"
          />
          {query && (
            <button type="button" aria-label="Clear search" onClick={() => setQuery("")}>
              <X size={15} />
            </button>
          )}
        </label>
        <button type="button" className="dq-exit" onClick={onListView}>
          <LogOut size={15} /> Exit dispatch mode
        </button>
      </div>
    </motion.div>,
    document.body,
  );
}
