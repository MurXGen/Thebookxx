"use client";

// Orders → Swipe view: one order card at a time, like the Dispatch queue.
//   swipe right (or ✓) = select it for bulk Actions
//   swipe left  (or ✕) = skip
//   ↺ = back one card (undoes that choice)
// The top card is the full order card (status, wallet, actions all work);
// the cards behind it are plain layers so the stack stays light.
// Choices are kept for this tab only (sessionStorage).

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
import { Check, X, RotateCcw, IndianRupee, Wallet, ArrowDownUp, Hourglass, Search } from "lucide-react";
import "./OrdersSwipe.css";

const STORE = "mo_orders_swipe_v1";
const VIEW = "mo_orders_swipe_view_v1";
const DAY = 86400000;
const inr = (n) => `₹${Math.round(Number(n) || 0).toLocaleString("en-IN")}`;
const isCod = (o) => /cash|cod/i.test(String(o["Payment Type"] || ""));
// Search: name, phone, city, pincode, book title, or the order ID (the last
// 4 digits are enough).
const matchesQuery = (o, raw) => {
  const q = String(raw || "").trim().toLowerCase();
  if (!q) return true;
  const digits = q.replace(/\D/g, "");
  const oid = String(o["Order ID"] || "").toLowerCase();
  if (digits && digits === q.replace(/\s/g, "")) {
    if (oid.replace(/\D/g, "").endsWith(digits)) return true;
    if (String(o["Pincode"] || "").includes(digits)) return true;
    if (digits.length >= 5 && String(o["Phone Number"] || "").replace(/\D/g, "").includes(digits)) return true;
    return false;
  }
  const books = (o.parsedBooks || []).map((b) => b.name).join(" ");
  const hay = [o["Customer Name"], o["City"], o["State"], o["Pincode"], oid, books].join(" ").toLowerCase();
  return q.split(/\s+/).every((w) => hay.includes(w));
};
const valueOf = (o) => Number(o["Total Amount"]) || 0;
const collectOf = (o) => {
  const c = Number(o["COD Collectible"]);
  return Number.isFinite(c) && String(o["COD Collectible"] ?? "").trim() !== "" ? c : valueOf(o);
};
const readView = () => {
  try {
    return { sort: "list", show: "all", ...(JSON.parse(sessionStorage.getItem(VIEW) || "{}") || {}) };
  } catch {
    return { sort: "list", show: "all" };
  }
};
const readDecided = () => {
  try {
    return JSON.parse(sessionStorage.getItem(STORE) || "{}") || {};
  } catch {
    return {};
  }
};

function TopCard({ order, children, onDecide, flyRef, reduce }) {
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-260, 0, 260], [-9, 0, 9]);
  const yes = useTransform(x, [24, 120], [0, 1]);
  const no = useTransform(x, [-120, -24], [1, 0]);
  const drag = useDragControls();
  const dragged = useRef(false); // a drag must not also "click" the card open
  const oid = String(order["Order ID"]);

  const fly = async (dir) => {
    const w = typeof window !== "undefined" ? Math.min(window.innerWidth, 900) : 400;
    onDecide(order, dir);
    if (!reduce) await animate(x, dir === "right" ? w * 1.2 : -w * 1.2, { type: "tween", duration: 0.22, ease: [0.25, 0.8, 0.4, 1] });
  };
  useEffect(() => {
    flyRef.current = fly;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [oid]);

  return (
    <motion.div
      className="os-card top"
      style={{ x, rotate, zIndex: 10 }}
      initial={reduce ? false : { scale: 0.94, y: 18, opacity: 0 }}
      animate={{ scale: 1, y: 0, opacity: 1 }}
      exit={{ opacity: 0, transition: { duration: 0.16, delay: 0.1 } }}
      transition={{ type: "spring", stiffness: 380, damping: 32, mass: 0.9 }}
      drag="x"
      dragControls={drag}
      dragListener={false}
      dragSnapToOrigin
      dragElastic={0.85}
      dragMomentum={false}
      whileDrag={{ cursor: "grabbing" }}
      onDragStart={() => {
        dragged.current = true;
      }}
      onClickCapture={(e) => {
        if (!dragged.current) return;
        dragged.current = false;
        e.stopPropagation();
        e.preventDefault();
      }}
      onPointerDown={(e) => {
        // Buttons, inputs, links and dropdowns keep working as normal.
        if (e.target.closest("input, button, select, textarea, a, label, [role='button'], [role='menu'], [role='listbox']")) return;
        drag.start(e);
      }}
      onDragEnd={(_, i) => {
        // Clear the flag if no click follows (pointer released off the card).
        setTimeout(() => {
          dragged.current = false;
        }, 80);
        const far = Math.min(typeof window !== "undefined" ? window.innerWidth : 400, 600) * 0.25;
        if (i.offset.x > far || (i.velocity.x > 420 && i.offset.x > 30)) fly("right");
        else if (i.offset.x < -far || (i.velocity.x < -420 && i.offset.x < -30)) fly("left");
      }}
    >
      <motion.span className="os-stamp yes" style={{ opacity: yes }} aria-hidden="true">
        SELECT
      </motion.span>
      <motion.span className="os-stamp no" style={{ opacity: no }} aria-hidden="true">
        SKIP
      </motion.span>
      {children}
    </motion.div>
  );
}

export default function OrdersSwipe({ orders: allOrders, getDate, renderCard, portalTarget, selectedIds, setSelectedIds, onListView }) {
  const reduce = useReducedMotion();
  const [decided, setDecided] = useState(readDecided); // oid → "right" | "left"
  const [history, setHistory] = useState([]);
  const histRef = useRef([]); // same list, readable at once (two quick undos)
  const flyRef = useRef(null);
  const [view, setViewRaw] = useState(readView); // sort + filter for the deck
  const [q, setQ] = useState("");
  const setView = (patch) =>
    setViewRaw((v) => {
      const n = { ...v, ...patch };
      try {
        sessionStorage.setItem(VIEW, JSON.stringify(n));
      } catch {}
      return n;
    });

  // Age in calendar days (today = 0), worked out once per list.
  const ageOf = useMemo(() => {
    const m = new Map();
    const t0 = new Date();
    t0.setHours(0, 0, 0, 0);
    allOrders.forEach((o) => {
      const d = getDate?.(o);
      if (!d) return;
      const x = new Date(d);
      x.setHours(0, 0, 0, 0);
      m.set(o, Math.max(0, Math.round((t0 - x) / DAY)));
    });
    return m;
  }, [allOrders, getDate]);

  const stats = useMemo(() => {
    let oldest = null, late = 0, cod = 0, collect = 0, paid = 0, top = 0;
    allOrders.forEach((o) => {
      const a = ageOf.get(o);
      if (a != null) {
        if (oldest == null || a > oldest) oldest = a;
        if (a >= 7) late++;
      }
      if (isCod(o)) {
        cod++;
        collect += collectOf(o);
      } else paid++;
      top = Math.max(top, valueOf(o));
    });
    return { oldest, late, cod, collect, paid, top };
  }, [allOrders, ageOf]);

  const orders = useMemo(() => {
    let l = q.trim() ? allOrders.filter((o) => matchesQuery(o, q)) : allOrders;
    if (view.show === "late") l = l.filter((o) => (ageOf.get(o) ?? 0) >= 7);
    else if (view.show === "cod") l = l.filter(isCod);
    else if (view.show === "paid") l = l.filter((o) => !isCod(o));
    if (view.sort === "oldest") l = [...l].sort((a, b) => (ageOf.get(b) ?? -1) - (ageOf.get(a) ?? -1));
    else if (view.sort === "newest") l = [...l].sort((a, b) => (ageOf.get(a) ?? 1e9) - (ageOf.get(b) ?? 1e9));
    else if (view.sort === "value") l = [...l].sort((a, b) => valueOf(b) - valueOf(a));
    return l;
  }, [allOrders, view, ageOf, q]);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORE, JSON.stringify(decided));
    } catch {}
  }, [decided]);

  const ids = useMemo(() => orders.map((o) => String(o["Order ID"])), [orders]);
  const deck = useMemo(() => orders.filter((o) => !decided[String(o["Order ID"])]), [orders, decided]);
  const doneN = ids.filter((id) => decided[id]).length;
  const yesN = ids.filter((id) => decided[id] === "right").length;
  const top = deck[0];

  const setSel = (oid, on) =>
    setSelectedIds((prev) => {
      const has = prev.some((x) => String(x) === oid);
      if (on && !has) return [...prev, oid];
      if (!on && has) return prev.filter((x) => String(x) !== oid);
      return prev;
    });

  const decide = (order, dir) => {
    const oid = String(order["Order ID"]);
    const wasSelected = selectedIds.some((x) => String(x) === oid);
    histRef.current = [...histRef.current.slice(-50), { oid, wasSelected }];
    setHistory(histRef.current);
    setDecided((d) => ({ ...d, [oid]: dir }));
    if (typeof navigator !== "undefined" && navigator.vibrate) navigator.vibrate(dir === "right" ? 18 : 10);
    setTimeout(() => setSel(oid, dir === "right"), 260);
  };
  // A card brought back gets a fresh key, so it starts centred instead of
  // reusing the one that just flew off.
  const [rev, setRev] = useState({});
  const undo = () => {
    const h = histRef.current;
    const last = h[h.length - 1];
    if (!last) return;
    histRef.current = h.slice(0, -1);
    setHistory(histRef.current);
    setDecided((d) => {
      const n = { ...d };
      delete n[last.oid];
      return n;
    });
    setRev((r) => ({ ...r, [last.oid]: (r[last.oid] || 0) + 1 }));
    setSel(last.oid, last.wasSelected);
  };
  const tap = (dir) => {
    if (flyRef.current && top) flyRef.current(dir);
    else if (top) decide(top, dir);
  };
  const restart = () => {
    setDecided((d) => {
      const n = { ...d };
      ids.forEach((id) => delete n[id]);
      return n;
    });
    histRef.current = [];
    setHistory([]);
  };

  // Desktop: ← skip, → select, Backspace / Z back.
  useEffect(() => {
    const onKey = (e) => {
      const t = e.target;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if (document.querySelector("[role='dialog'][aria-modal='true']")) return;
      if (e.key === "ArrowRight") tap("right");
      else if (e.key === "ArrowLeft") tap("left");
      else if (e.key === "Backspace" || e.key === "z") undo();
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // Full screen: lock the page behind it; Escape goes back to the cards.
  const closeRef = useRef(onListView);
  useEffect(() => {
    closeRef.current = onListView;
  });
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onEsc = (e) => {
      if (e.key === "Escape" && !document.querySelector("[role='dialog'][aria-modal='true']")) closeRef.current?.();
    };
    window.addEventListener("keydown", onEsc);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onEsc);
    };
  }, []);

  const behind = deck.slice(1, 3);
  const skipN = doneN - yesN;
  if (typeof document === "undefined") return null;

  // Search lives at the top on desktop and above the swipe buttons on phones.
  const searchBox = (where) => (
        <label className={`os-search ${where}`}>
          <Search size={15} aria-hidden="true" />
          <input
            type="search"
            enterKeyHint="search"
            placeholder="Name, pincode, book or last 4 of order ID"
            aria-label="Search orders in the deck"
            value={q}
            onChange={(e) => setQ(e.target.value)}
          />
          {q && (
            <button type="button" aria-label="Clear search" onClick={() => setQ("")}>
              <X size={14} />
            </button>
          )}
          {q.trim() && <span className="os-search-n">{ids.length}</span>}
        </label>
  );

  return createPortal(
    <motion.section
      className="os-full"
      role="dialog"
      aria-label="Swipe through orders"
      initial={reduce ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
    >
      {/* Top: close · where you are · selected, then progress and chips */}
      <header className="os-top">
        <div className="os-top-row">
          <button type="button" className="os-close" onClick={onListView} aria-label="Back to cards" title="Back to cards (Esc)">
            <X size={18} />
          </button>
          <div className="os-title">
            <b>Swipe orders</b>
            <span>
              {top ? (
                <>
                  Card <b>{doneN + 1}</b> of {ids.length}
                </>
              ) : (
                <>
                  <b>{ids.length}</b> of {ids.length} done
                </>
              )}
              {view.show !== "all" && <> · from {allOrders.length}</>}
            </span>
          </div>
          <span className="os-tally" aria-label={`${yesN} selected, ${skipN} skipped`}>
            <span className="yes">
              <Check size={13} /> {yesN}
            </span>
            <span className="no">
              <X size={13} /> {skipN}
            </span>
          </span>
        </div>
        <div className="os-meter" aria-hidden="true">
          <motion.i className="yes" initial={false} animate={{ width: `${ids.length ? (yesN / ids.length) * 100 : 0}%` }} transition={{ duration: 0.3 }} />
          <motion.i className="no" initial={false} animate={{ width: `${ids.length ? (skipN / ids.length) * 100 : 0}%` }} transition={{ duration: 0.3 }} />
        </div>
        <div className="os-chips" role="group" aria-label="Show and sort">
          {[
            ["all", "All", allOrders.length, null, ""],
            ["late", "7+ days", stats.late, Hourglass, stats.late ? "late" : ""],
            ["cod", "COD", stats.cod, IndianRupee, "cod"],
            ["paid", "Prepaid", stats.paid, Wallet, "paid"],
          ].map(([k, l, n, Ic, cls]) => (
            <button
              key={k}
              type="button"
              className={`os-chip ${cls}${view.show === k ? " on" : ""}`}
              aria-pressed={view.show === k}
              disabled={!n && k !== "all"}
              onClick={() => setView({ show: view.show === k ? "all" : k })}
            >
              {Ic && <Ic size={12} />} {l} <b>{n}</b>
            </button>
          ))}
          <span className="os-chips-sep" aria-hidden="true" />
          <label className="os-sort">
            <ArrowDownUp size={12} aria-hidden="true" />
            <select value={view.sort} onChange={(e) => setView({ sort: e.target.value })} aria-label="Sort">
              <option value="list">As listed</option>
              <option value="oldest">{`Oldest first${stats.oldest != null ? ` · ${stats.oldest === 0 ? "today" : `${stats.oldest}d`}` : ""}`}</option>
              <option value="newest">Newest first</option>
              <option value="value">{`Highest ₹ · ${inr(stats.top)}`}</option>
            </select>
          </label>
        </div>
        {searchBox("top")}
        {view.show === "cod" && stats.cod > 0 && <p className="os-note">COD to collect: <b>{inr(stats.collect)}</b></p>}
      </header>

      {/* Middle: the card stack; the top card scrolls on its own */}
      <div className="os-stage">
        <div className="os-stack">
          {behind
            .map((o, i) => (
              <motion.div
                key={`b-${o["Order ID"]}`}
                className="os-card ghost"
                style={{ zIndex: 9 - i }}
                animate={{ scale: 1 - (i + 1) * 0.04, y: (i + 1) * 10, opacity: 1 - (i + 1) * 0.3 }}
                transition={{ type: "spring", stiffness: 380, damping: 32 }}
                aria-hidden="true"
              />
            ))
            .reverse()}
          <AnimatePresence initial={false} mode="popLayout">
            {top ? (
              <TopCard key={`${top["Order ID"]}:${rev[String(top["Order ID"])] || 0}`} order={top} onDecide={decide} flyRef={flyRef} reduce={reduce}>
                {renderCard(top, doneN)}
              </TopCard>
            ) : (
              <motion.div key="done" className="os-done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}>
                <span className="os-done-ic">{ids.length ? "🎉" : "🔍"}</span>
                <h3>{ids.length ? "All done" : "No orders here"}</h3>
                <p>{ids.length ? `${yesN} selected · ${skipN} skipped` : "Change the filters or search to see orders."}</p>
                <div className="os-done-row">
                  {ids.length > 0 && (
                    <button type="button" className="os-btn" onClick={restart}>
                      <RotateCcw size={15} /> Go through again
                    </button>
                  )}
                  <button type="button" className="os-btn primary" onClick={onListView}>
                    {yesN > 0 ? `See ${yesN} selected in cards` : "Back to cards"}
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Bottom: skip · back · select */}
      <footer className="os-bottom">
        {searchBox("bottom")}
        {top ? (
          <>
            <div className="os-acts">
              <motion.button whileTap={{ scale: 0.88 }} type="button" className="os-act no" onClick={() => tap("left")} aria-label="Skip" title="Skip (←)">
                <X size={22} strokeWidth={2.8} />
              </motion.button>
              <motion.button whileTap={{ scale: 0.88 }} type="button" className="os-act undo" onClick={undo} disabled={!history.length} aria-label="Back one" title="Back (Backspace)">
                <RotateCcw size={16} />
              </motion.button>
              <motion.button whileTap={{ scale: 0.88 }} type="button" className="os-act yes" onClick={() => tap("right")} aria-label="Select" title="Select (→)">
                <Check size={24} strokeWidth={3} />
              </motion.button>
            </div>
            <p className="os-hint">Swipe right to select · left to skip</p>
          </>
        ) : null}
      </footer>
    </motion.section>,
    portalTarget ? portalTarget() : document.body,
  );
}
