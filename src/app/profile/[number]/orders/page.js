"use client";
import { fmtEtaDate, parseDeliveryDate, toIst } from "@/lib/deliveryEta";
import "./page.styles.css";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Package, ChevronRight } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import { AnimatePresence } from "framer-motion";
import AccountFrame from "@/components/account/AccountFrame";
import SupportSheet from "@/components/profile/SupportSheet";
import ReviewRewardCard from "@/components/ReviewRewardCard";
import PwaInstallPromo from "@/components/PwaInstallPromo";
import { showToast, updateToast, dismissToast } from "@/context/ToastContext";
import {
  getCachedOrders,
  setCachedOrders,
  canLoad,
  recordLoad,
} from "@/utils/profileRate";
import { books as ALL_BOOKS } from "@/utils/book";

// Order-item name → book cover. Names come from the sheet, so fall back to the
// closest (longest) partial match when there is no exact one.
const normName = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
const COVER_BY_NAME = {};
ALL_BOOKS.forEach((b) => {
  if (b.image) COVER_BY_NAME[normName(b.name)] = b.image;
});
function coverOf(name) {
  const n = normName(String(name || "").replace(/\(quickread\)/i, ""));
  if (!n) return null;
  if (COVER_BY_NAME[n]) return COVER_BY_NAME[n];
  const key = Object.keys(COVER_BY_NAME)
    .filter((k) => k.length > 4 && (k.includes(n) || n.includes(k)))
    .sort((a, b) => b.length - a.length)[0];
  return key ? COVER_BY_NAME[key] : null;
}

const SUPPORT_WHATSAPP = "917710892108";

// Parse "Books List" cell → [{ name, qty, price, total }]
function parseBooks(str) {
  return String(str || "")
    .split("\n")
    .map((line) => {
      if (!line.trim()) return null;
      const full = line.match(
        /\d+\.\s([^|]+)\s*\|\s*Qty:\s*(\d+)\s*\|\s*₹(\d+)\s*each\s*\|\s*Total:\s*₹(\d+)/,
      );
      if (full) {
        return {
          name: full[1].trim(),
          qty: parseInt(full[2], 10),
          price: parseInt(full[3], 10),
          total: parseInt(full[4], 10),
        };
      }
      const name = (line.split("|")[0] || "").replace(/^\d+\.\s*/, "").trim();
      const qty = parseInt((line.match(/Qty:\s*(\d+)/i) || [])[1] || "1", 10);
      const total = parseInt(
        (line.match(/Total:\s*₹?\s*(\d+)/i) || [])[1] || "0",
        10,
      );
      return name ? { name, qty, price: 0, total } : null;
    })
    .filter(Boolean);
}

function parseSheetDate(v) {
  if (!v) return null;
  const s = String(v);
  const m = s.match(/Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+),(\d+))?/);
  if (m) return new Date(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), 0);
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:[ ,T]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (dmy)
    return new Date(+dmy[3], +dmy[2] - 1, +dmy[1], +(dmy[4] || 0), +(dmy[5] || 0), +(dmy[6] || 0));
  const d = new Date(s);
  return isNaN(d) ? null : d;
}

// Colour of the small status dot.
const toneOf = (st = "") => {
  const s = st.toLowerCase();
  if (/delivered|money received/.test(s)) return "green";
  if (/cancel|refund|returned/.test(s)) return "red";
  if (/out for delivery|in\s*transit|shipped/.test(s)) return "blue";
  return "amber";
};

// Which filter bucket an order falls in.
const bucketOf = (o) => {
  if (o._isUnconfirmed) return "unconfirmed";
  const s = String(o._status || "").toLowerCase();
  if (/cancel|refund|returned/.test(s)) return "cancelled";
  if (/delivered|money received/.test(s)) return "delivered";
  return "active";
};

const FILTERS = [
  { k: "active", label: "Active" },
  { k: "delivered", label: "Delivered" },
  { k: "unconfirmed", label: "Unconfirmed" },
  { k: "cancelled", label: "Cancelled" },
  { k: "all", label: "All" },
];

export default function OrdersListPage() {
  const params = useParams();
  const router = useRouter();
  const number = String(params?.number || "").replace(/\D/g, "").slice(-10);

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showSupport, setShowSupport] = useState(false);
  // Default: active orders only (not delivered / cancelled / unconfirmed).
  const [filter, setFilterRaw] = useState("active");
  const [filterPicked, setFilterPicked] = useState(false);
  const setFilter = (k) => {
    setFilterPicked(true);
    setFilterRaw(k);
  };
  const [error, setError] = useState("");
  // Live countdown toast handle for the rate limiter.
  const cooldownRef = useRef(null);

  // Turn raw API rows into the display order list (pure, no network — also used
  // when reading from cache so the cached payload stays small/serialisable).
  const processRows = (all) =>
    (Array.isArray(all) ? all : [])
      .filter((o) => !/whatsapp/i.test(o["Payment Type"] || ""))
      .map((o) => {
        const rawStatus = String(o["Order Status"] || "");
        const isUnconfirmed =
          /unconfirmed|pending/i.test(rawStatus) ||
          /\(unconfirmed\)/i.test(o["Customer Name"] || "");
        const trackDetail = String(o["Tracking detail"] || "")
          .split("||")[0]
          .trim();
        return {
          ...o,
          _books: parseBooks(o["Books List"]),
          _date: parseSheetDate(
            o["Timestamp (D)"] || o["Timestamp"] || o["Timestamp(D)"],
          ),
          _status:
            trackDetail ||
            (isUnconfirmed ? "Unconfirmed" : rawStatus || "Processing"),
          _isUnconfirmed: isUnconfirmed && !trackDetail,
        };
      })
      .filter(
        (o) => o._books.length > 0 || parseFloat(o["Total Amount"] || 0) > 0,
      )
      .sort((a, b) => (b._date || 0) - (a._date || 0));

  // Show (and live-update) a single countdown toast while rate-limited.
  const startCooldownToast = (waitSec) => {
    if (cooldownRef.current) return; // one countdown at a time
    let left = Math.max(1, waitSec);
    const msg = (s) =>
      `Too many requests — please wait ${s}s. Fresh data loads in ${s}s.`;
    const id = showToast(msg(left), "warning", { duration: 0 });
    cooldownRef.current = { id, timer: null };
    const tick = () => {
      left -= 1;
      if (left <= 0) {
        dismissToast(id);
        cooldownRef.current = null;
        return;
      }
      updateToast(id, { message: msg(left) });
      cooldownRef.current.timer = setTimeout(tick, 1000);
    };
    cooldownRef.current.timer = setTimeout(tick, 1000);
  };

  useEffect(() => {
    if (number.length !== 10) {
      setError("Invalid phone number.");
      setLoading(false);
      return;
    }
    // Only let a visitor view the number they actually signed in with. Viewing
    // an arbitrary number's orders via the URL is blocked → back to login.
    let savedPhone = "";
    try {
      savedPhone = String(localStorage.getItem("track_orders_phone") || "")
        .replace(/\D/g, "")
        .slice(-10);
    } catch (_) {}
    if (savedPhone !== number) {
      router.replace("/profile");
      return;
    }

    // 1) Fresh cache → render instantly, skip the network entirely.
    const cached = getCachedOrders(number);
    if (cached && cached.fresh) {
      setOrders(processRows(cached.rows));
      setLoading(false);
      return;
    }

    // 2) Rate-limited → fall back to any stale cache + show the countdown.
    const gate = canLoad(number);
    if (!gate.allowed) {
      if (cached) setOrders(processRows(cached.rows));
      setLoading(false);
      startCooldownToast(gate.waitSec);
      return;
    }

    // 3) Allowed → do the live load (and record it against the limit).
    recordLoad(number);
    (async () => {
      try {
        const res = await fetch(`/api/orders?phone=${number}`);
        const json = await res.json();
        const all = Array.isArray(json.orders) ? json.orders : [];
        setCachedOrders(number, all);
        setOrders(processRows(all));
      } catch (e) {
        // On failure, show stale cache if we have it.
        const fallback = getCachedOrders(number);
        if (fallback) setOrders(processRows(fallback.rows));
        else setError("Couldn't load your orders. Please try again.");
      } finally {
        setLoading(false);
      }
    })();
  }, [number]);

  // Clear the countdown timer on unmount.
  useEffect(() => {
    return () => {
      if (cooldownRef.current?.timer) clearTimeout(cooldownRef.current.timer);
    };
  }, []);

  const contactSupport = () => {
    const msg = `Hi TheBookX, I need help with my orders (${number}).`;
    window.open(
      `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  // Counts per filter, then the visible list (newest first, already sorted).
  const counts = orders.reduce(
    (m, o) => {
      m[bucketOf(o)] += 1;
      m.all += 1;
      return m;
    },
    { active: 0, delivered: 0, unconfirmed: 0, cancelled: 0, all: 0 },
  );
  // No active orders → start on All so they still see their history.
  const effFilter = filter === "active" && !filterPicked && counts.active === 0 ? "all" : filter;
  const visible = effFilter === "all" ? orders : orders.filter((o) => bucketOf(o) === effFilter);

  // Month sections ("November 2026"), recent → past.
  const groups = [];
  const byKey = {};
  visible.forEach((o) => {
    const key = o._date
      ? o._date.toLocaleDateString("en-IN", { month: "long", year: "numeric" })
      : "Earlier";
    if (!byKey[key]) {
      byKey[key] = { label: key, items: [] };
      groups.push(byKey[key]);
    }
    byKey[key].items.push(o);
  });
  const fmtDay = (d) =>
    d ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "";
  // Tabs only help when the orders are in more than one state.
  const tabs = FILTERS.filter((f) => f.k === "all" || counts[f.k] > 0);
  const showTabs = tabs.length > 2;

  return (
    <AccountFrame
      title="Your orders"
      mark="orders"
      note={`+91 ${number}`}
      back="/profile"
      className="ol"
      right={
        <button type="button" className="acct-help" onClick={() => setShowSupport(true)}>
          <FaWhatsapp size={19} /> Help
        </button>
      }
    >
      {loading ? (
        <div className="ol-list" aria-busy="true" aria-label="Loading your orders">
          {[0, 1, 2].map((i) => (
            <div className="ol-row" key={i}>
              <span className="ol-covers acct-sk" />
              <span className="ol-main">
                <span className="acct-sk ol-sk-line" style={{ width: "30%" }} />
                <span className="acct-sk ol-sk-line" style={{ width: "75%" }} />
                <span className="acct-sk ol-sk-line" style={{ width: "45%" }} />
              </span>
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="acct-empty">{error}</div>
      ) : orders.length === 0 ? (
        <div className="acct-empty">
          <Package size={34} strokeWidth={1.7} />
          <h2>No orders yet</h2>
          <p>Your orders will show up here.</p>
          <Link href="/books" className="acct-btn">
            Browse books
          </Link>
        </div>
      ) : (
        <>
          {showTabs && (
            <div className="ol-tabs" role="tablist" aria-label="Filter orders by status">
              {tabs.map(({ k, label }) => (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={effFilter === k}
                  className={`ol-tab${effFilter === k ? " on" : ""}`}
                  onClick={() => setFilter(k)}
                >
                  {label} <span>{counts[k]}</span>
                </button>
              ))}
            </div>
          )}

          {groups.map((g) => (
            <section className="ol-list" key={g.label}>
              <h2 className="ol-month">{g.label}</h2>
              {g.items.map((o, i) => {
                const oid = String(o["Order ID"] || "");
                const total = o["Total Amount"] || o.revenue || "";
                const count = o._books.reduce((n, b) => n + (b.qty || 1), 0);
                const pay = String(o["Payment Type"] || "").replace("Payment", "").trim();
                const covers = o._books.map((b) => coverOf(b.name)).filter(Boolean).slice(0, 3);
                const more = o._books.length - 1;
                const meta = [
                  fmtDay(o._date),
                  `${count} book${count === 1 ? "" : "s"}`,
                  pay,
                ].filter(Boolean);
                // A date the shop set by hand; the reason is on the order page.
                const newDate = /deliver|cancel|return|refund|rto|unconfirmed/i.test(o._status) ? 0 : parseDeliveryDate(o).ms;
                return (
                  <Link
                    key={oid || i}
                    href={`/profile/${number}/orders/${encodeURIComponent(oid)}`}
                    className="ol-row"
                  >
                    <span className={`ol-covers n${covers.length}`} aria-hidden="true">
                      {covers.length ? (
                        covers.map((src, ci) => (
                          <Image key={ci} src={src} alt="" width={48} height={68} />
                        ))
                      ) : (
                        <Package size={20} strokeWidth={1.6} />
                      )}
                    </span>
                    <span className="ol-main">
                      <span className={`ol-status ${toneOf(o._status)}`}>{o._status}</span>
                      <span className="ol-name">
                        <b>{o._books[0]?.name || `Order ${oid}`}</b>
                        {more > 0 && <i>+{more} more</i>}
                      </span>
                      <span className="ol-meta">{meta.join(" · ")}</span>
                      {newDate > 0 && <span className="ol-note">New delivery date: {fmtEtaDate(toIst(newDate))}</span>}
                      {o._isUnconfirmed && (
                        <span className="ol-note">Not confirmed yet. Tap to get help.</span>
                      )}
                    </span>
                    {total ? <span className="ol-total">₹{total}</span> : null}
                    <ChevronRight size={16} className="ol-go" />
                  </Link>
                );
              })}
            </section>
          ))}
        </>
      )}

      {/* Share & earn — one quiet row below the orders. */}
      {!loading && <ReviewRewardCard phone={number} compact />}

      <AnimatePresence>
        {showSupport && (
          <SupportSheet phone={number} onClose={() => setShowSupport(false)} />
        )}
      </AnimatePresence>

      <PwaInstallPromo variant="bar" />
    </AccountFrame>
  );
}
