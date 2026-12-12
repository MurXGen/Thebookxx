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

import { startTransition, useEffect, useMemo, useRef, useState } from "react";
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
import { Check, X, RotateCcw, ScanLine, Zap, Package, Gift, BookOpen, MapPin, Search, LogOut, Mail, UploadCloud, ChevronLeft, ChevronUp, ChevronDown, Truck, Bookmark } from "lucide-react";
import Loader2, { PageLoader } from "@/components/manage-orders/LineLoader";
import IpSheetButtons from "./IpSheetButtons";
import { SPEED_MAX_GRAMS } from "@/utils/indiaPostBulk";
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

// Every book's cover. 1–3 sit side by side (fanned when there are 2–3);
// more wrap into smaller rows so they all fit the hero.
function Covers({ covers, title }) {
  const list = covers;
  if (!list.length) {
    return (
      <div className="dq-cov-empty" aria-hidden="true">
        <BookOpen size={34} />
      </div>
    );
  }
  if (list.length <= 3) {
    return (
      <div className={`dq-cov n${list.length}`}>
        {list.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={src} alt={i === 0 ? title : ""} draggable={false} decoding="async" />
        ))}
      </div>
    );
  }
  const rows = list.length <= 8 ? 2 : 3;
  return (
    <div className="dq-cov-grid" style={{ "--rows": rows }}>
      {list.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={i} src={src} alt={i === 0 ? title : ""} draggable={false} decoding="async" />
      ))}
    </div>
  );
}

function Card({ order, info, depth, pos, total, onDecide, onScan, onSaveNow, saving, pending, parcel, setDraft, setTrack, reduce, flyRef }) {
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
    // Tell the stack first (cheap, local), then let the card glide out.
    onDecide(order, dir);
    if (!reduce) await animate(x, dir === "right" ? w * 1.3 : -w * 1.3, { type: "tween", duration: 0.24, ease: [0.25, 0.8, 0.4, 1] });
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
      exit={{ opacity: 0, transition: { duration: 0.18, delay: 0.12 } }}
      transition={{ type: "spring", stiffness: 380, damping: 32, mass: 0.9 }}
      drag={top ? "x" : false}
      dragControls={drag}
      dragListener={false}
      dragSnapToOrigin
      dragElastic={0.9}
      dragMomentum={false}
      dragTransition={{ bounceStiffness: 520, bounceDamping: 32 }}
      whileDrag={{ scale: 1.015, cursor: "grabbing" }}
      onPointerDown={
        top
          ? (e) => {
              // Typing / tapping controls never starts a swipe.
              // Only the controls themselves are excluded (not their labels),
              // so the swipe starts from anywhere else on the card.
              if (e.target.closest("input, button, select, textarea, a")) return;
              drag.start(e);
            }
          : undefined
      }
      onDragEnd={(_, i) => {
        // Easy to commit: a short fling or a drag past a quarter of the card.
        const far = (typeof window !== "undefined" ? window.innerWidth : 400) * 0.25;
        if (i.offset.x > far || (i.velocity.x > 420 && i.offset.x > 30)) fly("right");
        else if (i.offset.x < -far || (i.velocity.x < -420 && i.offset.x < -30)) fly("left");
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
          {order.__bm > 0 && (
            <span className="dq-chip bm" title={`${order.__bm} bookmark${order.__bm === 1 ? "" : "s"} to pack`}>
              <Bookmark size={12} /> {order.__bm}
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
          ) : savedTrk && pending ? (
            <span className="dq-ok">✓ Saved on this phone · {st.trk} · push at the end</span>
          ) : savedTrk ? (
            <span className="dq-ok">✓ In the sheet · {st.trk}</span>
          ) : st.dirty && st.d.w ? (
            <button type="button" className="dq-save" onClick={() => onSaveNow(order)} tabIndex={top ? 0 : -1}>
              Keep weight &amp; size
            </button>
          ) : pending ? (
            <span className="dq-ok">✓ Weight saved on this phone</span>
          ) : (
            <span className="dq-hint">Scan the tracking ID — it&apos;s kept on this phone until you push</span>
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
  isSelected,
  onSelect,
  pendingIds = [],
  finish,
  query,
  setQuery,
  dark,
}) {
  const reduce = useReducedMotion();
  const [decided, setDecided] = useState(readDecided); // oid → "right" | "left" (this tab)
  const [history, setHistory] = useState([]);
  const flyRef = useRef(null);
  const [showFinish, setShowFinish] = useState(false);
  const [trayOpen, setTrayOpen] = useState(false); // bottom push tray
  const [sureDiscard, setSureDiscard] = useState(false);
  useEffect(() => {
    // Lock the page behind dispatch mode; "dq-open" lifts the India Post
    // file preview above it.
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    document.body.classList.add("dq-open");
    return () => {
      document.body.style.overflow = prev;
      document.body.classList.remove("dq-open");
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

  // The stack updates at once; the console's heavier updates (booked flag,
  // selection, saves) run after the card has flown off, so the swipe and the
  // next card's rise stay smooth.
  const decide = (order, dir) => {
    const oid = String(order["Order ID"]);
    const wasBooked = !!bookedInfo(oid);
    const wasSelected = !!isSelected?.(oid);
    setHistory((h) => [...h.slice(-30), { oid, wasBooked, wasSelected, order }]);
    setDecided((d) => ({ ...d, [oid]: dir }));
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(dir === "right" ? 18 : 10);
    setTimeout(() => {
      startTransition(() => {
        if (dir === "right") onBooked(order);
        else onNotBooked(order);
      });
    }, 320);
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
    startTransition(() => {
      if (last.wasBooked) onBooked(last.order, true);
      else onNotBooked(last.order, true);
      onSelect?.(last.oid, last.wasSelected);
    });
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
          {(showFinish || (!shown.length && finish?.n > 0)) && finish ? (
            <motion.div
              key="finish"
              className="dq-finish"
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ type: "spring", stiffness: 380, damping: 32 }}
            >
              {shown.length > 0 && (
                <button type="button" className="dq-finish-back" onClick={() => setShowFinish(false)}>
                  <ChevronLeft size={16} /> Back to cards
                </button>
              )}
              <span className="dq-done-ic">{shown.length ? "📦" : "🎉"}</span>
              <h3>{shown.length ? "Ready to push" : "Packing done"}</h3>
              <p>
                <b>{finish.n}</b> parcel{finish.n === 1 ? "" : "s"} saved on this phone · <b>{finish.tracked}</b> with tracking
              </p>
              <IpSheetButtons
                speed={{
                  n: finish.speedN,
                  label: "Speed Post",
                  hint: `E… tracking IDs, else under ${SPEED_MAX_GRAMS} g or customer chose Speed`,
                  onClick: finish.onSpeed,
                }}
                contract={{
                  n: finish.contractN,
                  label: "Contractual · normal parcel",
                  hint: `C… tracking IDs, else ${SPEED_MAX_GRAMS} g and over`,
                  onClick: finish.onContract,
                }}
              />
              {finish.emailN > 0 && (
                <label className="dq-finish-mail">
                  <input type="checkbox" checked={finish.emailOn} onChange={(e) => finish.setEmailOn(e.target.checked)} />
                  <Mail size={15} /> Email {finish.emailN} customer{finish.emailN === 1 ? "" : "s"} “on its way”
                </label>
              )}
              <motion.button
                whileTap={{ scale: 0.97 }}
                type="button"
                className="dq-finish-push"
                disabled={finish.pushing || !finish.n}
                onClick={async () => {
                  await finish.onPush();
                  setShowFinish(false);
                }}
              >
                {finish.pushing ? (
                  <span className="dq-spin">
                    <Loader2 size={18} />
                  </span>
                ) : (
                  <UploadCloud size={18} />
                )}
                {finish.pushing ? "Pushing…" : `Push ${finish.n} to the sheet`}
              </motion.button>
            </motion.div>
          ) : shown.length ? (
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
                    pending={pendingIds.includes(oid)}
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

      {/* Bottom: saved-parcels banner → push tray, then search + exit */}
      <div className="dq-bottom">
        <AnimatePresence initial={false}>
          {finish?.n > 0 && !(showFinish || !shown.length) && (
            <motion.div
              key="tray"
              className={`dq-tray${trayOpen ? " open" : ""}`}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 14 }}
              transition={{ type: "spring", stiffness: 420, damping: 34 }}
            >
              <button
                type="button"
                className="dq-tray-h"
                onClick={() => {
                  setTrayOpen((v) => !v);
                  setSureDiscard(false);
                }}
                aria-expanded={trayOpen}
              >
                <span className="dq-tray-ic">
                  <UploadCloud size={18} />
                  <motion.b key={finish.n} initial={{ scale: 0.6 }} animate={{ scale: 1 }} className="dq-tray-badge">
                    {finish.n}
                  </motion.b>
                </span>
                <span className="dq-tray-t">
                  <b>
                    {finish.n} order{finish.n === 1 ? "" : "s"} with new weight / tracking
                  </b>
                  <em>{finish.tracked} with tracking · saved on this phone</em>
                </span>
                {trayOpen ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
              </button>
              <AnimatePresence initial={false}>
                {trayOpen && (
                  <motion.div
                    key="body"
                    className="dq-tray-b"
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: "auto", opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.22 }}
                  >
                    <div className="dq-tray-row">
                      <button type="button" className="dq-tray-btn" disabled={!finish.speedN} onClick={finish.onSpeed}>
                        <Truck size={16} /> Speed <i>{finish.speedN}</i>
                      </button>
                      <button type="button" className="dq-tray-btn" disabled={!finish.contractN} onClick={finish.onContract}>
                        <Package size={16} /> Contractual <i>{finish.contractN}</i>
                      </button>
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        type="button"
                        className="dq-tray-push"
                        disabled={finish.pushing}
                        onClick={async () => {
                          await finish.onPush();
                          setTrayOpen(false);
                        }}
                      >
                        {finish.pushing ? (
                          <span className="dq-spin">
                            <Loader2 size={16} />
                          </span>
                        ) : (
                          <UploadCloud size={16} />
                        )}
                        {finish.pushing ? "Pushing…" : `Push ${finish.n}`}
                      </motion.button>
                    </div>
                    <div className="dq-tray-foot">
                      {finish.emailN > 0 ? (
                        <label className="dq-tray-mail">
                          <input type="checkbox" checked={finish.emailOn} onChange={(e) => finish.setEmailOn(e.target.checked)} />
                          Email <b>{finish.emailN}</b>
                        </label>
                      ) : (
                        <span />
                      )}
                      {finish.onDiscard && (
                        <button
                          type="button"
                          className={`dq-tray-discard${sureDiscard ? " sure" : ""}`}
                          onClick={() => {
                            if (!sureDiscard) return setSureDiscard(true);
                            setSureDiscard(false);
                            setTrayOpen(false);
                            finish.onDiscard();
                          }}
                        >
                          {sureDiscard ? "Tap again to discard" : "Discard"}
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          )}
        </AnimatePresence>
        <label className="dq-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            enterKeyHint="search"
            autoComplete="off"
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
