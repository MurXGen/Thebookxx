"use client";
import "./page.styles.css";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  X,
  User,
  Home,
  Store,
  MapPin,
  Mail,
  Phone,
  Sparkles,
  BookOpen,
  Navigation,
  Package,
  Loader2,
  MessageCircle,
  Download,
  ChevronDown,
  Truck,
  ShieldCheck,
  RotateCcw,
  PackageCheck,
  Plus,
  Trash2,
  Info,
  Train,
  Plane,
  Gift,
  Receipt,
  UserRound,
  Maximize2,
  Minimize2,
  Pencil,
  Zap,
  ChevronRight,
  Check,
  Star,
  Copy,
  AlertCircle,
  Minus,
  LocateFixed,
  Route,
  Layers,
  GripHorizontal,
  TrainFront,
  QrCode,
} from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import {
  submitReviewToSheet,
  notifyReviewTelegram,
  isReviewRateLimited,
  recordReviewSubmission,
} from "@/utils/reviewForm";
import TrackSheet from "@/components/profile/TrackSheet";
import PageSkeleton from "@/components/UI/PageSkeleton";
import { orderPhones, safePackOf, resellOf } from "@/utils/orderPhones";
import SupportSheet from "@/components/profile/SupportSheet";
import OrderScratchCard from "@/components/profile/OrderScratchCard";
import ReferAndEarn from "@/components/profile/ReferAndEarn";
import CodPayOnline from "@/components/profile/CodPayOnline";
import CancelOrderSheet from "@/components/profile/CancelOrderSheet";
import CommunityJoin from "@/components/CommunityJoin";
import PwaInstallPromo from "@/components/PwaInstallPromo";
import { AppPromoCard } from "@/components/AppInstall";
import BookCard from "@/components/BookCard";
import { XmasSnow, XmasTree } from "@/components/XmasDecor";
import CartConfetti from "@/components/UI/Confetti";
import ReviewRewardCard from "@/components/ReviewRewardCard";
import {
  updateOrderRow,
  fetchWalletBalance,
  creditWalletReward,
} from "@/utils/googleFormOrder";
import { parseAddonsField } from "@/utils/addonsField";
import { isGiftOrder } from "@/utils/giftOrder";
import { showToast } from "@/context/ToastContext";
import { isPaymentPending, isPaymentDue, pendingSince, PENDING_NUDGE_MS, PAYMENT_PENDING_STATUS, markPaymentPending } from "@/lib/paymentPending";
import OrderPayFlow from "@/components/profile/OrderPayFlow";
import { parseSheetTime } from "@/lib/sheetTime";
import { isRefundInProcess, isRefundDone, REFUND_LATE_MS } from "@/lib/refundStatus";
import { getDeliveryCharge } from "@/utils/cartOffers";
import { deliveryWindows, addrFromOrder, windowText } from "@/lib/deliveryEta";
import { books as ALL_BOOKS } from "@/utils/book";
import { trackingUrl } from "@/utils/trackingLink";
import { OrderPushPrompt } from "@/components/UI/PushPrompt";
import ContactDetailsPrompt from "@/components/UI/ContactDetailsPrompt";
import MapPinPicker from "@/components/UI/MapPinPicker";
import { JourneyProgress, JourneyTimeline, etaLine, trackPageUrl } from "@/components/TrackJourney";
import {
  AddrTypeChips,
  AreaChips,
  MapPinField,
  appendAddrPart,
  useReverseGeo,
} from "@/components/UI/AddressBits";
import { lookupPincode } from "@/lib/pincodeLookup";
import {
  isForeignPlace,
  isIndianState,
  mapsLinkFor,
  parseMapsLink,
} from "@/lib/indiaAddress";
import {
  orderEmailFromRow,
  sendOrderConfirmationEmail,
} from "@/utils/orderEmail";

// TheBookX dispatch origin (Matunga, Mumbai).
const SENDER = { lat: 19.0272, lng: 72.8562, label: "TheBookX · Matunga, Mumbai" };
const SUPPORT_WHATSAPP = "917710892108";
const ADDRESS_MIN_CHARS = 30; // same rule as checkout

const slugify = (t) =>
  String(t || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

// name -> book (cover + price)
const normName = (s) => (s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
const BOOK_BY_NAME = {};
ALL_BOOKS.forEach((b) => {
  if (b.name) BOOK_BY_NAME[normName(b.name)] = b;
});
// Great-circle distance (km) along a [lat, lng] path.
function pathKm(pts) {
  let km = 0;
  for (let i = 1; i < (pts || []).length; i++) {
    const [la1, ln1] = pts[i - 1];
    const [la2, ln2] = pts[i];
    const r = Math.PI / 180;
    const a =
      Math.sin(((la2 - la1) * r) / 2) ** 2 +
      Math.cos(la1 * r) *
        Math.cos(la2 * r) *
        Math.sin(((ln2 - ln1) * r) / 2) ** 2;
    km += 12742 * Math.asin(Math.sqrt(a));
  }
  return km;
}

// Base map styles for the layer switcher.
const MAP_LAYERS = {
  streets: {
    url: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: "© OpenStreetMap",
    maxZoom: 18,
  },
  satellite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Imagery © Esri",
    maxZoom: 18,
  },
};
const MAP_H_KEY = "tbx_order_map_h";

// Map path along the journey's hub cities (train: city to city, smoothed into
// short steps so it glides) or one curved flight arc (plane). pathT[i] is how
// far along the journey point i sits (0..1), matching the journey's progress.
function trainPath(pts, ts) {
  const path = [];
  const pathT = [];
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]];
    const n = Math.max(6, Math.min(40, Math.round(pathKm([a, b]) / 12)));
    for (let k = i === 1 ? 0 : 1; k <= n; k++) {
      const f = k / n;
      path.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
      pathT.push(ts[i - 1] + (ts[i] - ts[i - 1]) * f);
    }
  }
  return { path, pathT };
}
function flightPath(a, b) {
  // Bend the arc to the left of the direction of travel, like a route on a
  // flight map; longer trips bend a little more.
  const dx = b[1] - a[1];
  const dy = b[0] - a[0];
  const bend = 0.2;
  const c = [(a[0] + b[0]) / 2 + dx * bend, (a[1] + b[1]) / 2 - dy * bend];
  const path = [];
  const pathT = [];
  const N = 96;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const u = 1 - t;
    path.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
    pathT.push(t);
  }
  return { path, pathT };
}
// Top-down vehicles for the map, nose pointing up (rotated to the heading).
const PLANE_SVG =
  '<svg viewBox="0 0 48 48" width="40" height="40" aria-hidden="true"><path d="M24 2.5c1.9 0 3 2.2 3 4.9v11.3l16.6 9.4c.7.4 1.1 1.1 1.1 1.9v2.3c0 .6-.6 1-1.2.8L27 27.9v9.4l4.8 3.6c.4.3.6.7.6 1.2v1.8c0 .5-.5.9-1 .7L24 42.4l-7.4 2.2c-.5.2-1-.2-1-.7v-1.8c0-.5.2-.9.6-1.2l4.8-3.6v-9.4L4.5 32.9c-.6.2-1.2-.2-1.2-.8v-2.3c0-.8.4-1.5 1.1-1.9L21 18.7V7.4c0-2.7 1.1-4.9 3-4.9z" fill="#fff" stroke="#1f2937" stroke-width="1.4" stroke-linejoin="round"/><path d="M22.3 8.2h3.4" stroke="#0ea5e9" stroke-width="1.6" stroke-linecap="round"/><path d="M12 29.6l-2.4 1M36 29.6l2.4 1" stroke="#ea580c" stroke-width="2" stroke-linecap="round"/></svg>';
const PLANE_SHADOW_SVG = PLANE_SVG.replace(/fill="#fff" stroke="#1f2937"/, 'fill="#0f172a" stroke="none"').replace(/<path d="M22[^>]*>|<path d="M12[^>]*>/g, "");
const TRAIN_SVG =
  '<svg viewBox="0 0 20 60" width="17" height="51" aria-hidden="true"><rect x="2.5" y="33" width="15" height="25" rx="3" fill="#f8fafc" stroke="#1f2937" stroke-width="1.3"/><path d="M5.5 37h9M5.5 42h9M5.5 47h9M5.5 52h9" stroke="#94a3b8" stroke-width="1.2" stroke-linecap="round"/><path d="M10 31.5v2" stroke="#1f2937" stroke-width="1.6"/><path d="M2.5 30V12C2.5 6 6 2 10 2s7.5 4 7.5 10v18c0 1.1-.9 2-2 2h-11c-1.1 0-2-.9-2-2z" fill="#ea580c" stroke="#1f2937" stroke-width="1.3"/><path d="M5.2 11.5C5.6 7.7 7.6 5.2 10 5.2s4.4 2.5 4.8 6.3z" fill="#1e293b"/><path d="M6 18h8M6 23h8" stroke="#fff" stroke-width="1.4" stroke-linecap="round" opacity=".85"/></svg>';

function findBook(name) {
  // QuickReads share the same title as their book — drop the tag so the cover
  // resolves to that book's image.
  const n = normName(String(name || "").replace(/\(quickread\)/i, ""));
  if (!n) return null;
  if (BOOK_BY_NAME[n]) return BOOK_BY_NAME[n];
  const key = Object.keys(BOOK_BY_NAME).find(
    (k) => k.includes(n) || n.includes(k),
  );
  return key ? BOOK_BY_NAME[key] : null;
}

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
      return name ? { name, qty, price: total, total } : null;
    })
    .filter(Boolean);
}

function parseSheetDate(v) {
  if (!v) return null;
  const s = String(v);
  const m = s.match(/Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+),(\d+))?/);
  if (m) return new Date(+m[1], +m[2], +m[3], +(m[4] || 0), +(m[5] || 0), 0);
  const dmy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (dmy) return new Date(+dmy[3], +dmy[2] - 1, +dmy[1]);
  const d = new Date(s);
  return isNaN(d) ? null : d;
}

// Load Leaflet (JS + CSS) from CDN once.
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

// Express delivery when the Shipping ID starts with "E" (or the delivery type
// says faster/express). Drives the vehicle emoji, ETA and progress window.
function isExpressOrder(order) {
  const sid = String(order["Shipping ID"] || order.shippingId || "").trim();
  return /^e/i.test(sid) || /faster|express/i.test(order["Delivery Type"] || "");
}

// Map a live India Post status (event-description) to our 5-step timeline
// (0 Placed · 1 Packed · 2 Shipped · 3 Out for delivery · 4 Delivered) and a
// map progress 0..1. Returns null when there's no recognisable live status.
function trackingToStage(detail) {
  const t = String(detail || "")
    .split("||")[0]
    .trim()
    .toLowerCase();
  if (!t) return null;
  if (/return(?:ed)?\s*to\s*sender/.test(t))
    return { idx: 2, progress: 0.5, returned: true };
  if (/deliver/.test(t) && !/not\s*deliver|un\s*deliver|out\s*for/.test(t))
    return { idx: 4, progress: 1 };
  if (/out\s*for\s*delivery|item\s*out/.test(t))
    return { idx: 3, progress: 0.96 };
  if (/received\s*at\s*destination|reached|arrived|at\s*delivery/.test(t))
    return { idx: 3, progress: 0.9 };
  if (/hold|kept\s*on\s*hold|undeliver|not\s*deliver/.test(t))
    return { idx: 2, progress: 0.82, hold: true };
  if (/dispatch|transit|bagged|received\s*at|forwarded|departed/.test(t))
    return { idx: 2, progress: 0.62 };
  if (/pickup|booked|accepted|item\s*booked/.test(t))
    return { idx: 1, progress: 0.28 };
  return { idx: 2, progress: 0.55 };
}

// Journey progress 0..1 from status (primary) + days elapsed (secondary).
function computeProgress(order) {
  // Live India Post status (when uploaded) drives the map precisely.
  const liveStage = trackingToStage(order["Tracking detail"]);
  if (liveStage) return liveStage.progress;
  const st = String(order["Order Status"] || order.status || "").toLowerCase();
  // Delivered / out for delivery → route fulfilled (parcel at destination).
  if (/delivered|money received/.test(st)) return 1;
  if (/out for delivery/.test(st)) return 1;
  // Only once it's actually in transit do we move the vehicle along the route.
  if (/in\s*transit/.test(st)) {
    // Spread the journey over a window — 14 days for standard post (6 express).
    // Instead of a flat/linear crawl, the parcel moves on an EASE-OUT curve: it
    // covers ~half the route by ~day 3 (standard) so it visibly "gets going",
    // then gradually slows as it nears the destination — mirroring how a parcel
    // moves fast between hubs early, with the last mile taking longer. It keeps
    // creeping forward every day (never hard-stuck) until the status flips to
    // Delivered. (India Post often shows the same last scan for days.)
    const win = isExpressOrder(order) ? 6 : 14;
    const od = parseSheetDate(
      order["Timestamp (D)"] || order["Timestamp"] || order["Timestamp(D)"],
    );
    const days = od ? (Date.now() - od.getTime()) / 86400000 : 0;

    // Half-progress point: ~3 days for standard, ~1.3 days for express.
    const halfDay = win * 0.214;
    const k = 0.724 / halfDay; // exp-approach rate so p(halfDay) ≈ 0.5
    const p = 0.97 * (1 - Math.exp(-k * Math.max(0, days)));
    // Start a touch off the origin (0.05) so it reads as "moving", cap at 0.97
    // so the doorstep is only reached once it's actually marked Delivered.
    return Math.max(0.05, Math.min(0.97, p));
  }
  // Confirmed / getting shipped / anything else → still at the source.
  return 0;
}

function statusLabel(order) {
  const st = String(order["Order Status"] || "").toLowerCase();
  if (/delivered|money received/.test(st))
    return { title: "Delivered", sub: "Your books have arrived — happy reading!" };
  if (/out for delivery/.test(st))
    return { title: "Out for delivery", sub: "Arriving today — keep your phone handy" };
  if (/in\s*transit/.test(st))
    return { title: "In transit", sub: "Your parcel is on its way" };
  if (/shipped|getting shipped/.test(st))
    return { title: "About to ship", sub: "Your parcel is being handed over" };
  if (/processing/.test(st))
    return { title: "Preparing your order", sub: "We're packing your books" };
  if (/on\s*hold/.test(st))
    return /post/.test(st)
      ? {
          title: "Held at the post office",
          sub: "India Post is holding your parcel — usually because they couldn't reach you or need an address detail. Message us and we'll get it moving.",
        }
      : {
          title: "On hold",
          sub: "There is some issue in packaging this item — message us and we'll sort it out.",
        };
  if (/return/.test(st))
    return {
      title: "Cancelled",
      sub: "We tried to deliver this order but it couldn't be completed and came back to us — usually because of an incomplete address or an unreachable phone number. If you'd still like your books, reach out and we'll gladly help you reorder.",
    };
  if (isRefundInProcess(st))
    return {
      title: "Refund processing",
      sub: "It will be credited to your original payment source within 48–72 hours",
    };
  if (isRefundDone(st))
    return { title: "Refund sent successfully", sub: "Sent to your original payment source" };
  if (/cancel/.test(st))
    return { title: "Cancelled", sub: "This order was cancelled" };
  if (isPaymentDue(st))
    return {
      title: "Payment pending",
      sub: "Complete the payment and we'll start packing your order",
    };
  if (isPaymentPending(st))
    return {
      title: "Order is still processing",
      sub: "It will be processed within the next few minutes or hours",
    };
  if (/unconfirmed|pending/.test(st)) {
    return {
      title: "Awaiting confirmation",
      sub: "We're confirming your order — this usually takes a few minutes",
    };
  }
  return { title: "Order confirmed", sub: "We've received your order" };
}

// Side-view SVG vehicles for the animated Route scene (wheels spin via CSS).
// Shared bits for the scene vehicles: a spoked alloy wheel and the book-cover
// "ad" panel printed on the cargo body (the reader's own book rides along).
function VehWheel({ cx, cy, r = 8.5 }) {
  return (
    <g className="rs-wheel">
      <circle cx={cx} cy={cy} r={r} fill="#1f2328" />
      <circle cx={cx} cy={cy} r={r - 1.6} fill="#2d333b" />
      <circle cx={cx} cy={cy} r={r * 0.55} fill="#cfd5dc" />
      {[0, 60, 120].map((a) => (
        <rect
          key={a}
          x={cx - 0.7}
          y={cy - r * 0.55}
          width="1.4"
          height={r * 1.1}
          fill="#8b949e"
          transform={`rotate(${a} ${cx} ${cy})`}
        />
      ))}
      <circle cx={cx} cy={cy} r={r * 0.2} fill="#57606a" />
    </g>
  );
}

function CoverDecal({ id, cover, x, y, w, h }) {
  return (
    <g>
      <clipPath id={id}>
        <rect x={x} y={y} width={w} height={h} rx="1.6" />
      </clipPath>
      <rect
        x={x - 1}
        y={y - 1}
        width={w + 2}
        height={h + 2}
        rx="2.2"
        fill="#fff"
        stroke="#e5e7eb"
        strokeWidth="0.6"
      />
      {cover ? (
        <image
          href={cover}
          x={x}
          y={y}
          width={w}
          height={h}
          preserveAspectRatio="xMidYMid slice"
          clipPath={`url(#${id})`}
        />
      ) : (
        <rect x={x} y={y} width={w} height={h} rx="1.6" fill="#fdba74" />
      )}
    </g>
  );
}

// Express: a modern electric loco (white/orange livery, pantograph, bogies)
// hauling a TheBookX parcel van.
function TrainSVG({ cover = "" }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg className="rs-veh-svg" viewBox="0 0 120 70" aria-hidden="true">
      <defs>
        <linearGradient id={`tb${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e8ecef" />
        </linearGradient>
        <linearGradient id={`to${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff9a1f" />
          <stop offset="1" stopColor="#e36d00" />
        </linearGradient>
        <linearGradient id={`tg${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#bfe3ff" />
          <stop offset="1" stopColor="#5b8db8" />
        </linearGradient>
      </defs>
      <ellipse cx="60" cy="63" rx="58" ry="3" fill="rgba(0,0,0,0.18)" />
      {/* parcel van */}
      <rect x="2" y="17" width="47" height="33" rx="4" fill={`url(#tb${uid})`} />
      <rect x="2" y="41" width="47" height="6" fill={`url(#to${uid})`} />
      <rect x="2" y="17" width="47" height="3" rx="1.5" fill="#cfd5dc" />
      <CoverDecal id={`tc${uid}`} cover={cover} x={7} y={22} w={12} h={16} />
      <text x="22" y="29" fontSize="5.4" fontWeight="800" fill="#e36d00">
        TheBookX
      </text>
      <text x="22" y="35" fontSize="3.4" fontWeight="700" fill="#6b7280">
        PARCEL EXPRESS
      </text>
      <rect x="36" y="38" width="9" height="3" rx="1" fill="#9aa4ae" />
      {/* coupler */}
      <rect x="48" y="40" width="8" height="3" rx="1.2" fill="#3b4148" />
      {/* loco body with a raked nose */}
      <path
        d="M54 17h44c8 0 12 5 14.5 12l2.5 8v13H54z"
        fill={`url(#tb${uid})`}
      />
      <path d="M54 39h61v8H54z" fill={`url(#to${uid})`} />
      <path d="M54 37h60.4" stroke="#1e3a8a" strokeWidth="1.2" />
      {/* windscreen + side windows */}
      <path d="M100 21h3c3 0 5.5 2.5 7 6.5l1.4 4.5H100z" fill={`url(#tg${uid})`} />
      <path d="M101.5 22.5l3 0" stroke="#fff" strokeWidth="0.8" opacity="0.8" />
      <rect x="60" y="23" width="9" height="8" rx="1.5" fill={`url(#tg${uid})`} />
      <rect x="73" y="23" width="9" height="8" rx="1.5" fill={`url(#tg${uid})`} />
      <rect x="86" y="23" width="9" height="8" rx="1.5" fill={`url(#tg${uid})`} />
      {/* roof + pantograph */}
      <rect x="56" y="14" width="44" height="3.5" rx="1.5" fill="#9aa4ae" />
      <path
        d="M70 14l6-7 6 7M74 7h8"
        stroke="#3b4148"
        strokeWidth="1.1"
        fill="none"
        strokeLinejoin="round"
      />
      {/* headlight + marker */}
      <circle cx="112.5" cy="42.5" r="1.8" fill="#fff7c2" />
      <circle cx="112.5" cy="42.5" r="3.6" fill="#fde68a" opacity="0.35" />
      {/* underframe + bogies */}
      <rect x="3" y="49" width="45" height="3" fill="#3b4148" />
      <rect x="55" y="49" width="59" height="3" fill="#3b4148" />
      <VehWheel cx={12} cy={55} r={5.5} />
      <VehWheel cx={25} cy={55} r={5.5} />
      <VehWheel cx={39} cy={55} r={5.5} />
      <VehWheel cx={64} cy={55} r={6} />
      <VehWheel cx={77} cy={55} r={6} />
      <VehWheel cx={93} cy={55} r={6} />
      <VehWheel cx={106} cy={55} r={6} />
    </svg>
  );
}

// Standard: a TheBookX delivery van — white cargo box with brand stripe,
// orange cab, glass with highlights, alloy wheels, lights.
function TruckSVG({ cover = "" }) {
  const uid = useId().replace(/:/g, "");
  return (
    <svg className="rs-veh-svg" viewBox="0 0 120 70" aria-hidden="true">
      <defs>
        <linearGradient id={`vb${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#e6eaee" />
        </linearGradient>
        <linearGradient id={`vo${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ff9a1f" />
          <stop offset="1" stopColor="#dd6a00" />
        </linearGradient>
        <linearGradient id={`vg${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#d6eeff" />
          <stop offset="1" stopColor="#6b9cc4" />
        </linearGradient>
      </defs>
      <ellipse cx="60" cy="63" rx="56" ry="3" fill="rgba(0,0,0,0.18)" />
      {/* cargo box */}
      <rect x="3" y="9" width="74" height="41" rx="3.5" fill={`url(#vb${uid})`} />
      <rect x="3" y="40" width="74" height="7" fill={`url(#vo${uid})`} />
      <rect x="3" y="9" width="74" height="2.5" rx="1.2" fill="#d5dbe1" />
      <path d="M58 13v26" stroke="#d5dbe1" strokeWidth="0.8" />
      <CoverDecal id={`vc${uid}`} cover={cover} x={9} y={14} w={15} h={21} />
      <text x="28" y="24" fontSize="8.4" fontWeight="800" fill="#e36d00">
        TheBookX
      </text>
      <text x="28" y="31" fontSize="4.6" fontWeight="600" fill="#6b7280">
        Books, delivered with care
      </text>
      {/* cab */}
      <path
        d="M77 18h17c2.4 0 4.4 1.2 5.6 3.2l8.6 13.4c.9 1.4 1.3 3 1.3 4.6V50H77z"
        fill={`url(#vo${uid})`}
      />
      <path d="M81 22h11.5c1.4 0 2.6.7 3.3 1.9l6.4 10.6H81z" fill={`url(#vg${uid})`} />
      <path d="M84 23.5l5 0" stroke="#fff" strokeWidth="0.9" opacity="0.8" />
      <path d="M92.5 22v12.5" stroke="#c75f00" strokeWidth="1" />
      <rect x="86" y="37" width="5" height="1.6" rx="0.8" fill="#9a4a00" />
      {/* mirror */}
      <rect x="97" y="25" width="2.2" height="5" rx="1" fill="#3b4148" />
      {/* chassis, bumper, lights */}
      <rect x="4" y="49" width="104" height="3.4" rx="1.5" fill="#2d333b" />
      <rect x="106" y="43" width="6" height="8" rx="2" fill="#3b4148" />
      <rect x="107.5" y="38.5" width="3.4" height="3" rx="1" fill="#fff7c2" />
      <circle cx="109" cy="40" r="4" fill="#fde68a" opacity="0.3" />
      <rect x="3" y="41" width="2.4" height="4" rx="0.8" fill="#ef4444" />
      {/* wheel arches + wheels */}
      <path d="M15 50a11 11 0 0 1 22 0" fill="#2d333b" />
      <path d="M83 50a11 11 0 0 1 22 0" fill="#2d333b" />
      <VehWheel cx={26} cy={53} r={8.5} />
      <VehWheel cx={94} cy={53} r={8.5} />
    </svg>
  );
}

// A warehouse worker in a hi-vis vest walking a box to the truck (packing stage).
function WorkerSVG() {
  return (
    <svg className="rs-person-svg" viewBox="0 0 48 70" aria-hidden="true">
      <rect x="18" y="47" width="5" height="17" rx="2" fill="#374151" />
      <rect x="25" y="47" width="5" height="17" rx="2" fill="#374151" />
      <rect x="15" y="62" width="10" height="5" rx="2" fill="#1f2937" />
      <rect x="25" y="62" width="10" height="5" rx="2" fill="#1f2937" />
      <rect x="15" y="27" width="18" height="23" rx="5" fill="#2563eb" />
      {/* hi-vis vest */}
      <rect x="18" y="29" width="12" height="19" rx="3" fill="#facc15" />
      <rect x="16" y="31" width="7" height="11" rx="3" fill="#2563eb" />
      <rect x="25" y="31" width="7" height="11" rx="3" fill="#2563eb" />
      {/* box carried in front */}
      <rect x="12" y="35" width="24" height="17" rx="2" fill="#e0a564" />
      <path d="M24 35v17M12 43.5h24" stroke="#a9743a" strokeWidth="1.6" />
      <circle cx="24" cy="19" r="8" fill="#f1c27d" />
      {/* hard hat */}
      <path d="M15 17a9 9 0 0 1 18 0z" fill="#f59e0b" />
      <rect x="13" y="16" width="22" height="3" rx="1.5" fill="#d97706" />
    </svg>
  );
}

// A postman in a khaki uniform cradling the parcel, about to hand it over.
function PostmanSVG() {
  return (
    <svg className="rs-person-svg" viewBox="0 0 48 70" aria-hidden="true">
      <rect x="18" y="47" width="5" height="17" rx="2" fill="#6b5b2e" />
      <rect x="25" y="47" width="5" height="17" rx="2" fill="#6b5b2e" />
      <rect x="15" y="62" width="10" height="5" rx="2" fill="#2b2b2b" />
      <rect x="25" y="62" width="10" height="5" rx="2" fill="#2b2b2b" />
      {/* khaki shirt */}
      <rect x="15" y="27" width="18" height="23" rx="5" fill="#b89b4a" />
      <path d="M24 27v16" stroke="#9c8238" strokeWidth="1.4" />
      {/* arms */}
      <rect x="10" y="31" width="7" height="13" rx="3" fill="#b89b4a" />
      <rect x="31" y="31" width="7" height="13" rx="3" fill="#b89b4a" />
      {/* parcel in hands */}
      <rect x="9" y="38" width="30" height="15" rx="2" fill="#e0a564" />
      <path d="M24 38v15M9 45.5h30" stroke="#a9743a" strokeWidth="1.6" />
      <circle cx="24" cy="19" r="8" fill="#f1c27d" />
      {/* khaki cap */}
      <path d="M15 17a9 9 0 0 1 18 0z" fill="#8d7429" />
      <rect x="12" y="16" width="24" height="3" rx="1.5" fill="#6f5b1f" />
    </svg>
  );
}

// The TheBookX parcel hub — a professional multi-storey building (flat roof,
// glass façade, a branded sign band and a glass entrance). Drawn larger than
// the vehicle so it clearly reads as the origin.
function HubSVG() {
  // Glass window grid on the main tower.
  const winCols = [16, 30, 44];
  const winRows = [42, 58, 74];
  return (
    <svg className="rs-hub-svg" viewBox="0 0 94 102" aria-hidden="true">
      {/* lower side wing */}
      <rect x="58" y="44" width="30" height="54" fill="#e76f00" />
      <rect x="56" y="40" width="34" height="6" rx="1.5" fill="#a9510a" />
      <rect x="63" y="50" width="9" height="10" rx="1" fill="#bfe3ff" />
      <rect x="74" y="50" width="9" height="10" rx="1" fill="#bfe3ff" />
      <rect x="63" y="64" width="9" height="10" rx="1" fill="#bfe3ff" />
      <rect x="74" y="64" width="9" height="10" rx="1" fill="#bfe3ff" />
      {/* main tower */}
      <rect x="10" y="22" width="52" height="76" fill="#fb8500" />
      {/* flat-roof parapet */}
      <rect x="7" y="16" width="58" height="7" rx="1.5" fill="#c25e00" />
      <rect x="28" y="9" width="16" height="7" fill="#c25e00" />
      {/* branded sign band */}
      <rect x="14" y="26" width="44" height="12" rx="2" fill="#ffffff" />
      <circle cx="21" cy="32" r="3" fill="#fb8500" />
      <rect x="26" y="29" width="28" height="6" rx="1.5" fill="#ffd9a8" />
      {/* glass window grid */}
      {winRows.map((wy) =>
        winCols.map((wx) => (
          <rect
            key={`${wx}-${wy}`}
            x={wx}
            y={wy}
            width="10"
            height="11"
            rx="1"
            fill="#bfe3ff"
            stroke="#e76f00"
            strokeWidth="0.6"
          />
        )),
      )}
      {/* glass entrance */}
      <rect x="28" y="84" width="18" height="14" fill="#2f3a46" />
      <path d="M37 84v14" stroke="#4b5a68" strokeWidth="1" />
    </svg>
  );
}

// The customer's home at the destination end.
function HomeSVG() {
  return (
    <svg className="rs-home-svg" viewBox="0 0 70 80" aria-hidden="true">
      <path d="M6 40 L35 14 L64 40 Z" fill="#c25e00" />
      <rect x="12" y="40" width="46" height="36" fill="#f4a261" />
      <rect x="29" y="54" width="14" height="22" rx="1.5" fill="#8f470b" />
      <circle cx="40" cy="65" r="1.3" fill="#ffd9a8" />
      <rect x="16" y="46" width="11" height="10" rx="1.5" fill="#cfe9ff" />
      <rect x="43" y="46" width="11" height="10" rx="1.5" fill="#cfe9ff" />
    </svg>
  );
}

// A small figure at the door waiting to receive the parcel (gentle wave).
function WaitingPersonSVG() {
  return (
    <svg className="rs-wait-svg" viewBox="0 0 30 54" aria-hidden="true">
      <rect x="11" y="36" width="3.4" height="14" rx="1.6" fill="#374151" />
      <rect x="15.6" y="36" width="3.4" height="14" rx="1.6" fill="#374151" />
      <rect x="9" y="48" width="7" height="4" rx="1.6" fill="#1f2937" />
      <rect x="15" y="48" width="7" height="4" rx="1.6" fill="#1f2937" />
      <rect x="9" y="19" width="12" height="18" rx="4" fill="#2f9e52" />
      {/* waving arm */}
      <g className="rs-wait-arm">
        <rect x="19" y="14" width="3.6" height="11" rx="1.8" fill="#2f9e52" />
      </g>
      <rect x="7.6" y="22" width="3.6" height="10" rx="1.8" fill="#2f9e52" />
      <circle cx="15" cy="12" r="6.4" fill="#f1c27d" />
    </svg>
  );
}

// Animated 2D travel scene. The vehicle is positioned by delivery stage — parked
// at the hub while packing, travelling (scenery scrolls) in transit, out near
// your door for out-for-delivery, parked at your door when delivered, and back
// at the hub when returned. Book covers ride in an open box inside the cargo;
// packing workers and a khaki postman appear for their stages. Endpoints fade
// in/out per stage, and once the vehicle has left the hub a small floating chip
// shows the hub is now behind — like a map pin that has scrolled off-screen.
function RouteScene({
  isTrain = false,
  stage = "transit",
  bookImgs = [],
  bookCount = 0,
  progressPct = 0,
  etaText = "",
}) {
  const moving = stage === "transit";
  // Covers intentionally dropped from the travel scene to cut cover-image
  // requests — the vehicles ride with a plain parcel decal instead.
  const covers = [];
  // When to show each fixed endpoint marker.
  const showHub = stage === "processing" || stage === "returned";
  const showDest =
    stage === "processing" || stage === "ofd" || stage === "delivered";
  // Hub is behind us once we're on the road (transit / out-for-delivery).
  const hubBehind = stage === "transit" || stage === "ofd";
  const caption =
    stage === "delivered"
      ? "Delivered to your door"
      : stage === "returned"
        ? "Came back to our hub"
        : stage === "processing"
          ? "Packing your books…"
          : stage === "ofd"
            ? "Out for delivery — arriving today"
            : etaText || `On the way · ${Math.round(progressPct)}%`;

  const ease = [0.45, 0.02, 0.25, 1];

  return (
    <div className={`rs-scene rs-st-${stage}${moving ? " moving" : ""}`}>
      <div className="rs-sky" />
      <span className="rs-sun" />
      <div className="rs-clouds">
        <i />
        <i />
        <i />
      </div>
      <div className="rs-scroll" aria-hidden="true">
        {[0, 1].map((k) => (
          <div className="rs-strip" key={k}>
            <span className="rs-hill rs-h1" />
            <span className="rs-hill rs-h2" />
            <span className="rs-tree rs-t1" />
            <span className="rs-flower rs-f1" />
            <span className="rs-tree rs-t2" />
            <span className="rs-bush rs-b1" />
            <span className="rs-flower rs-f2" />
            <span className="rs-tree rs-t3" />
            <span className="rs-flower rs-f3" />
          </div>
        ))}
      </div>
      <div className="rs-ground" />
      <div className={isTrain ? "rs-track" : "rs-road"} />

      {/* Fixed endpoints — only shown for the stages where they're relevant. */}
      <AnimatePresence>
        {showHub && (
          <motion.div
            className="rs-origin"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.35 }}
          >
            <HubSVG />
            <b>TheBookX Parcel Hub</b>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {showDest && (
          <motion.div
            className="rs-dest"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.35 }}
          >
            <div className="rs-dest-scene">
              <HomeSVG />
              <div className="rs-wait">
                <WaitingPersonSVG />
              </div>
            </div>
            <b>You</b>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Off-screen hub indicator — a floating chip that says the hub is behind. */}
      <AnimatePresence>
        {hubBehind && (
          <motion.div
            className="rs-behind"
            initial={{ opacity: 0, x: -14 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -14 }}
            transition={{ duration: 0.4, ease }}
          >
            <Store size={12} className="rs-behind-ic" />
            <span className="rs-behind-tx">Left the hub</span>
            <ArrowLeft size={12} className="rs-behind-ar" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Processing — a worker shuttles boxes from the hub to the truck on a
          loop (carries out → loads → walks back → repeats), with a "packing"
          cloud anchored above the truck. */}
      <AnimatePresence>
        {stage === "processing" && (
          <>
            <motion.div
              className="rs-cloud-msg"
              key="cloud"
              initial={{ opacity: 0, y: 6, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.4 }}
            >
              <span>Packing your books…</span>
            </motion.div>
            <div className="rs-loader" key="loader">
              <WorkerSVG />
            </div>
          </>
        )}
      </AnimatePresence>

      {/* Out for delivery — a khaki postman carries the parcel toward your door. */}
      <AnimatePresence>
        {stage === "ofd" && (
          <motion.div
            className="rs-postman"
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.4 }}
          >
            <PostmanSVG />
          </motion.div>
        )}
      </AnimatePresence>

      <motion.div
        className="rs-vehicle"
        initial={{ opacity: 0, scale: 0.8, y: 6 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.5, ease }}
      >
        {isTrain ? (
          <TrainSVG cover={covers[0]} />
        ) : (
          <TruckSVG cover={covers[0]} />
        )}
      </motion.div>

      {/* The top caption is hidden while packing — the cloud over the truck
          already narrates that stage, so we don't show two messages. */}
      {stage !== "processing" && (
        <motion.div
          className={`rs-caption${stage === "returned" ? " rs-cap-ret" : ""}${stage === "delivered" ? " rs-cap-done" : ""}`}
          key={caption}
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          {caption}
        </motion.div>
      )}
    </div>
  );
}

// "Confirming your payment" card. Instead of a spinner it shows a live timer
// (ring + mm:ss) counting down to `deadline` (order time + 20 min); once it
// runs out, WhatsApp help shows.
function PayPendingCard({ title, sub, deadline, total, canPay, payAmount, onPay, onHelp }) {
  const [now, setNow] = useState(() => Date.now());
  const left = deadline ? Math.max(0, deadline - now) : 0;
  const ended = deadline > 0 && left <= 0;
  const noClock = !deadline; // order time unknown: plain icon, no timer
  useEffect(() => {
    if (ended || noClock) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [ended, noClock]);
  const mm = String(Math.floor(left / 60000)).padStart(2, "0");
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, "0");
  const R = 21;
  const C = 2 * Math.PI * R;
  const frac = total ? Math.min(1, left / total) : 0;
  return (
    <section className="od-pp" aria-live="polite">
      <div className="od-pp-row">
        {ended ? (
          <span className="od-pp-ic od-pp-ic-wa" aria-hidden="true">
            <FaWhatsapp size={18} />
          </span>
        ) : noClock ? (
          <span className="od-pp-ic" aria-hidden="true">
            <QrCode size={16} />
          </span>
        ) : (
          <span className="od-pp-clock" role="timer" aria-label={`${mm} minutes ${ss} seconds left`}>
            <svg viewBox="0 0 50 50" aria-hidden="true">
              <circle cx="25" cy="25" r={R} className="od-pp-clock-bg" />
              <circle
                cx="25"
                cy="25"
                r={R}
                className="od-pp-clock-fg"
                strokeDasharray={C}
                strokeDashoffset={C * (1 - frac)}
              />
            </svg>
            <b>
              {mm}:{ss}
            </b>
          </span>
        )}
        <span className="od-pp-tx">
          <b>{ended ? "Taking longer than usual" : title}</b>
          <small className="od-pp-long">{ended ? "Message us and we'll check your payment right away." : sub}</small>
          <small className="od-pp-short">{ended ? "We'll check it right away" : "Updates on its own"}</small>
        </span>
        {canPay && (
          <button type="button" className="od-pp-pay" onClick={onPay}>
            <QrCode size={14} /> Pay ₹{payAmount}
          </button>
        )}
      </div>
      {ended ? (
        <button type="button" className="od-pp-wa" onClick={onHelp}>
          <FaWhatsapp size={14} /> Get help on WhatsApp
        </button>
      ) : (
        canPay && <span className="od-pp-hint">Payment didn&apos;t go through? Pay again here.</span>
      )}
    </section>
  );
}

export default function OrderDetailPage() {
  const params = useParams();
  const router = useRouter();
  const number = String(params?.number || "").replace(/\D/g, "").slice(-10);
  const orderId = decodeURIComponent(params?.orderid || "");
  // Shareable pay-link: ?pay=online (or ?pay=1) auto-opens the pay flow. Read
  // from window (avoids needing a Suspense boundary for useSearchParams).
  const [payParam, setPayParam] = useState(false);
  useEffect(() => {
    try {
      setPayParam(!!new URLSearchParams(window.location.search).get("pay"));
    } catch {}
  }, []);

  // ?add=contact (from the "add your email / backup number" notification)
  // opens the add-details sheet once the order has loaded.
  const [contactAsk, setContactAsk] = useState(false);
  useEffect(() => {
    try {
      if (new URLSearchParams(window.location.search).get("add") === "contact") {
        const t = setTimeout(() => setContactAsk(true), 0);
        return () => clearTimeout(t);
      }
    } catch {}
  }, []);

  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  // Gift reveal — when the URL carries a ?gift=<message> (from a scanned gift QR),
  // open a celebratory popup with confetti.
  const [giftMsg, setGiftMsg] = useState("");
  const [giftOpen, setGiftOpen] = useState(false);
  useEffect(() => {
    try {
      const g = new URLSearchParams(window.location.search).get("gift");
      if (g) {
        setGiftMsg(g);
        setGiftOpen(true);
      }
    } catch {}
  }, []);
  // Email (optional) — read-only here; edited via the address Edit sheet and
  // saved to the "Email" column.
  // Sales nudge: wallet balance for this shopper.
  const [walletBal, setWalletBal] = useState(0);
  const [trkIdCopied, setTrkIdCopied] = useState(false);
  // Loyalty celebration: 3+ real orders → confetti on their recent last 4.
  const [celebrate, setCelebrate] = useState(false);
  const [loyalN, setLoyalN] = useState(0);
  const [allOrdersN, setAllOrdersN] = useState(0);
  useEffect(() => {
    const digits = String(number || "").replace(/\D/g, "").slice(-10);
    if (digits.length !== 10) return;
    fetchWalletBalance(digits)
      .then((b) => setWalletBal(Number(b) || 0))
      .catch(() => {});
  }, [number]);

  // Loyalty celebration — 3+ real orders → confetti + banner on their recent
  // last 4 orders (once per order, so it feels special, not spammy).
  useEffect(() => {
    const digits = String(number || "").replace(/\D/g, "").slice(-10);
    if (digits.length !== 10 || !orderId) return;
    (async () => {
      try {
        const res = await fetch(`/api/orders?phone=${digits}`);
        const json = await res.json();
        const all = Array.isArray(json.orders) ? json.orders : [];
        // Count for "See all your orders" (every order with an ID).
        setAllOrdersN(new Set(all.map((o) => String(o["Order ID"] || "")).filter(Boolean)).size);
        const real = all.filter((o) => {
          const wa = /whatsapp/i.test(o["Payment Type"] || "");
          const unc =
            /unconfirmed|pending/i.test(o["Order Status"] || "") ||
            /\(unconfirmed\)/i.test(o["Customer Name"] || "");
          return !wa && !unc && o["Order ID"];
        });
        if (real.length <= 2) return;
        const sorted = [...real].sort((a, b) => {
          const da = parseSheetDate(
            a["Timestamp (D)"] || a["Timestamp"] || a["Timestamp(D)"],
          );
          const db = parseSheetDate(
            b["Timestamp (D)"] || b["Timestamp"] || b["Timestamp(D)"],
          );
          return (db?.getTime() || 0) - (da?.getTime() || 0);
        });
        const recent4 = new Set(
          sorted.slice(0, 4).map((o) => String(o["Order ID"])),
        );
        if (!recent4.has(String(orderId))) return;
        setLoyalN(real.length);
        const key = `tbx_celebrate_${orderId}`;
        let seen = false;
        try {
          seen = !!localStorage.getItem(key);
        } catch {}
        if (!seen) {
          setCelebrate(true);
          try {
            localStorage.setItem(key, "1");
          } catch {}
          try {
            if (navigator.vibrate) navigator.vibrate([10, 30, 10]);
          } catch {}
        }
      } catch {}
    })();
  }, [number, orderId]);
  // Simulated journey from /api/track — the same data tracking.thebookx.in
  // shows, so cities, dates and progress match on both pages.
  const [journey, setJourney] = useState(null);
  const [journeyOpen, setJourneyOpen] = useState(true); // city-by-city open by default
  const [trkOpen, setTrkOpen] = useState(false); // "Track your order" accordion
  const [ctMore, setCtMore] = useState(false);
  const journeyId = String(order?.["Order ID"] || orderId || "").trim();
  useEffect(() => {
    if (!journeyId) return undefined;
    let live = true;
    fetch(`/api/track?id=${encodeURIComponent(journeyId)}`)
      .then((r) => r.json())
      .then((j) => live && setJourney(j && j.found ? j : null))
      .catch(() => {});
    return () => {
      live = false;
    };
    // Re-read when the status changes (e.g. after an edit).
  }, [journeyId, order?.["Order Status"]]);
  const [receiver, setReceiver] = useState(null); // {lat,lng,label}
  const [geoState, setGeoState] = useState("idle"); // idle|loading|ok|missing
  const [routeCoords, setRouteCoords] = useState(null);
  const [showTrack, setShowTrack] = useState(false);
  // Live India Post tracking — latest scan event + its geocoded location.
  const [liveEvent, setLiveEvent] = useState(null); // { lastEvent, deliveryLocation, delivered }
  const [liveLatLng, setLiveLatLng] = useState(null); // { lat, lng, label }
  const [liveLoading, setLiveLoading] = useState(false);
  const [liveTried, setLiveTried] = useState(false); // a fetch has completed
  // Fetch the latest India Post scan for this order's article number, then
  // geocode that office so the map can show where the parcel actually is.
  const fetchLiveStatus = async () => {
    const sid = String(order?.["Shipping ID"] || "")
      .trim()
      .toUpperCase();
    if (!/^[A-Z]{2}\d{9}IN$/.test(sid)) {
      setLiveEvent(null);
      setLiveLatLng(null);
      return;
    }
    setLiveLoading(true);
    try {
      const res = await fetch(
        `/api/india-post/track?id=${encodeURIComponent(sid)}`,
      );
      const json = await res.json();
      const art = json?.ok ? json.article : null;
      if (art?.lastEvent) {
        setLiveEvent(art);
        const office = art.lastEvent.office || art.deliveryLocation || "";
        if (office) {
          try {
            const g = await fetch(
              `/api/geocode?q=${encodeURIComponent(office + ", India")}`,
            );
            const gj = await g.json();
            if (gj?.result?.lat) {
              setLiveLatLng({
                lat: gj.result.lat,
                lng: gj.result.lng,
                label: office,
              });
            }
          } catch {}
        }
      }
    } catch {
    } finally {
      setLiveLoading(false);
      setLiveTried(true);
    }
  };
  // Auto-fetch once when the order (and its shipping id) is available.
  // Temporarily disabled — live India Post tracking fetch is turned off for now.
  // useEffect(() => {
  //   fetchLiveStatus();
  //   // eslint-disable-next-line react-hooks/exhaustive-deps
  // }, [order?.["Shipping ID"]]);
  const [trackCopied, setTrackCopied] = useState(false);
  const [itemsOpen, setItemsOpen] = useState(false);
  const [mapFull, setMapFull] = useState(false);
  // Map tools: viewer-resizable height (remembered per device), base layer,
  // and route distances for the info chip / journey panel.
  const [mapH, setMapH] = useState(280);
  const [mapLayer, setMapLayer] = useState("streets");
  const [routeInfo, setRouteInfo] = useState(null); // { totalKm, leftKm }
  useEffect(() => {
    try {
      const h = parseInt(localStorage.getItem(MAP_H_KEY) || "", 10);
      if (h >= 220 && h <= 900) setMapH(h);
    } catch {}
  }, []);
  const [mapTab, setMapTab] = useState("map"); // map | route
  // Delivered orders keep the map collapsed behind a toggle.
  const [mapOpen, setMapOpen] = useState(false);
  const [showSupport, setShowSupport] = useState(false);
  // Return / refund-for-books-back request.
  const [retOpen, setRetOpen] = useState(false);
  const [retSel, setRetSel] = useState({}); // { lineIdx: true }
  const [retExtra, setRetExtra] = useState([""]); // free-text extra book names
  const [retBusy, setRetBusy] = useState(false);
  const [retRequest, setRetRequest] = useState(null); // existing request, if any
  // Address edit sheet
  const [showAddrEdit, setShowAddrEdit] = useState(false);
  const [addrForm, setAddrForm] = useState(null);
  const [addrSaving, setAddrSaving] = useState(false);
  const [addrErr, setAddrErr] = useState({}); // { field: message }
  const [cancelOpen, setCancelOpen] = useState(false);
  // Same helpers as checkout: fresh city/state from the pincode (locked when
  // found), area badges, an optional map pin and Home / Office / Other.
  const [addrGeo, setAddrGeo] = useState(null); // { lat, lng }
  const [addrMapOpen, setAddrMapOpen] = useState(false);
  const [addrAreas, setAddrAreas] = useState([]);
  const [addrLocAuto, setAddrLocAuto] = useState(false);
  const [addrLooking, setAddrLooking] = useState(false);
  const addrPinAddr = useReverseGeo(addrGeo);
  const editPin = showAddrEdit && addrForm ? addrForm.pincode : "";
  useEffect(() => {
    if (!/^\d{6}$/.test(editPin)) {
      setAddrAreas([]);
      setAddrLocAuto(false);
      return undefined;
    }
    let dead = false;
    setAddrLooking(true);
    lookupPincode(editPin).then((r) => {
      if (dead) return;
      setAddrLooking(false);
      if (r?.ok) {
        setAddrForm((f) => (f ? { ...f, city: r.city || "", state: r.state || "" } : f));
        setAddrAreas(Array.isArray(r.areas) ? r.areas : []);
        setAddrLocAuto(!!(r.city && r.state));
        setAddrErr((x) => ({ ...x, city: "", state: "", pincode: "" }));
      } else {
        setAddrAreas([]);
        setAddrLocAuto(false);
        // Unknown pincode → the shopper types city & state fresh (a lookup
        // that merely failed, e.g. offline, keeps what's there).
        if (r?.ok === false)
          setAddrForm((f) => (f ? { ...f, city: "", state: "" } : f));
      }
    });
    return () => {
      dead = true;
    };
  }, [editPin]);
  // Order note (Order Comment)
  const [noteEditing, setNoteEditing] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);
  // Faster-delivery upgrade (applied to the sheet) + undo snapshot.
  const [upgrading, setUpgrading] = useState(false);
  const [showUpgradeModal, setShowUpgradeModal] = useState(false);
  // Prepaid-order upgrade: pay the surplus, then verify + merchant-approve on WA.
  const [prepaidStage, setPrepaidStage] = useState(false);
  const [surplusVerified, setSurplusVerified] = useState(false);
  const [surplusCopied, setSurplusCopied] = useState(false);
  // Order/service review (posts to the shared book-store review sheet).
  const [revRating, setRevRating] = useState(0);
  const [revHover, setRevHover] = useState(0);
  const [revText, setRevText] = useState("");
  const [revBusy, setRevBusy] = useState(false);
  const [revDone, setRevDone] = useState(false);
  const [revErr, setRevErr] = useState("");
  const [revTags, setRevTags] = useState([]); // quick-pick highlights
  // Quick-action slide-up sheets (note / rate / refer).
  const [showNoteSheet, setShowNoteSheet] = useState(false);
  const [showRateSheet, setShowRateSheet] = useState(false);
  const [showReferSheet, setShowReferSheet] = useState(false);
  // Add-email slide-up sheet (shown when the order has no email on file).
  const [showEmailSheet, setShowEmailSheet] = useState(false);
  const [emailDraft, setEmailDraft] = useState("");
  const [emailSaving, setEmailSaving] = useState(false);

  const mapRef = useRef(null);
  const mapObj = useRef(null);
  const animRef = useRef(null);
  const tileRef = useRef(null);
  const routeRef = useRef(null); // { path, cur } for recenter / fit tools
  const geoKey = `tbx_geo_${number}`;

  // Fetch the order. The `ignore` guard means React's dev double-invoke (Strict
  // Mode) can't trigger a second state update / re-render flicker — the order
  // resolves once and the skeleton hands off directly to the content.
  useEffect(() => {
    let ignore = false;
    (async () => {
      try {
        // Pass the logged-in number so the server only returns this order when
        // it belongs to that number (prevents viewing another customer's order
        // by guessing an Order ID).
        const res = await fetch(
          `/api/order?orderId=${encodeURIComponent(orderId)}${
            /^\d{10}$/.test(number) ? `&phone=${number}` : ""
          }`,
        );
        const json = await res.json();
        const row = json.order || null;
        // Defence in depth: if the row's phone doesn't match the URL number,
        // treat it as not found rather than rendering someone else's details.
        const rowPhone = String(row?.["Phone Number"] || "")
          .replace(/\D/g, "")
          .slice(-10);
        const owned = row && (!/^\d{10}$/.test(number) || rowPhone === number);
        // Unconfirmed orders (payment-pending / needs attention) ARE shown now,
        // with a clear banner + a contact-support link.
        if (!ignore) setOrder(owned ? row : null);
      } catch {
        if (!ignore) setOrder(null);
      } finally {
        if (!ignore) setLoading(false);
      }
    })();
    return () => {
      ignore = true;
    };
  }, [orderId, number]);

  // UPI payment the shopper says they made but we haven't verified yet. The
  // sheet write can land a moment after they arrive here, so this device's own
  // "pending" mark counts too while the row still reads plain "Unconfirmed".
  const rawStatus = String(order?.["Order Status"] || "");
  const payPending =
    !!order &&
    (isPaymentPending(rawStatus) ||
      (/^\s*unconfirmed\s*$/i.test(rawStatus) && pendingSince(orderId) > 0));
  const [nowTs, setNowTs] = useState(() => Date.now());
  // "Complete payment" UPI QR sheet (same flow as checkout).
  const [payOpen, setPayOpen] = useState(false);
  // Faster-delivery upgrade on a COD order: ₹99 advance via the same UPI QR flow.
  const [upgradePayOpen, setUpgradePayOpen] = useState(false);
  useEffect(() => {
    if (!payPending) return;
    // Tick for the 15-minute WhatsApp nudge, and re-read the order so the page
    // flips to "Preparing your order" as soon as we confirm the payment.
    const tick = setInterval(() => setNowTs(Date.now()), 15000);
    const poll = setInterval(async () => {
      try {
        const res = await fetch(
          `/api/order?orderId=${encodeURIComponent(orderId)}${/^\d{10}$/.test(number) ? `&phone=${number}` : ""}`,
          { cache: "no-store" },
        );
        const row = (await res.json())?.order;
        if (row && String(row["Order Status"] || "") !== rawStatus)
          setOrder((o) => (o ? { ...o, ...row } : o));
      } catch {
        /* ignore */
      }
    }, 30000);
    return () => {
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [payPending, orderId, number, rawStatus]);

  // Geocode the receiver address once the order is known; fall back to a
  // previously-shared location saved for this number.
  useEffect(() => {
    if (!order) return;
    const parts = [
      order["Address"],
      order["City"],
      order["State"],
      order["Pincode"],
    ]
      .map((x) => String(x || "").trim())
      .filter(Boolean)
      .map((x) => x.replace(/,?\s*Pinned location:\s*https?:\/\/\S+/i, ""));
    const q = parts.join(", ");

    setGeoState("loading");
    const geocode = async (query) => {
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(query)}`);
        const json = await res.json();
        return json.result && json.result.lat ? json.result : null;
      } catch {
        return null;
      }
    };
    (async () => {
      // We never use the visitor's live location. Locate the destination from
      // the order's address; if that can't be resolved, fall back to the order
      // pincode so the map still shows the delivery area.
      let result = q && q.length >= 4 ? await geocode(q) : null;
      const pin = String(order["Pincode"] || "").trim();
      if (!result && /^\d{6}$/.test(pin)) {
        result = await geocode(`${pin}, India`);
        if (result) result = { ...result, approx: true };
      }
      if (result) {
        setReceiver(result);
        setGeoState("ok");
      } else {
        setGeoState("missing");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order]);

  // Load any existing return/refund request for this order (to show its status).
  useEffect(() => {
    const oid = String(params?.orderid || "").trim();
    if (!oid) return;
    let ignore = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/returns?orderId=${encodeURIComponent(oid)}`,
        );
        const json = await res.json();
        const reqs = Array.isArray(json.requests) ? json.requests : [];
        const active =
          reqs.find((r) => !/reject/i.test(r.status || "")) || reqs[0] || null;
        if (!ignore) setRetRequest(active);
      } catch {
        /* no-op */
      }
    })();
    return () => {
      ignore = true;
    };
  }, [params?.orderid]);

  // Fetch a real road route whenever the receiver coords change.
  useEffect(() => {
    if (!receiver) {
      setRouteCoords(null);
      return;
    }
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/route?from=${SENDER.lat},${SENDER.lng}&to=${receiver.lat},${receiver.lng}`,
        );
        const json = await res.json();
        if (!cancelled)
          setRouteCoords(
            Array.isArray(json.coords) && json.coords.length > 1
              ? json.coords
              : null,
          );
      } catch {
        if (!cancelled) setRouteCoords(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [receiver]);

  // Draw / update the Leaflet map.
  useEffect(() => {
    if (!receiver || !mapRef.current) return;
    // Delivered → the map is collapsed; draw it once it's opened (Leaflet
    // can't measure a hidden container).
    if (/delivered|money received/i.test(order?.["Order Status"] || "") && !mapOpen)
      return;
    let disposed = false;
    (async () => {
      const L = await loadLeaflet();
      if (!L || disposed || !mapRef.current) return;

      if (!mapObj.current) {
        mapObj.current = L.map(mapRef.current, {
          zoomControl: false,
          attributionControl: true,
          scrollWheelZoom: false,
        });
        mapObj.current.attributionControl.setPrefix(false);
        const base = MAP_LAYERS[mapLayer] || MAP_LAYERS.streets;
        tileRef.current = L.tileLayer(base.url, {
          maxZoom: base.maxZoom,
          attribution: base.attribution,
        }).addTo(mapObj.current);
      }
      const map = mapObj.current;
      map.eachLayer((l) => {
        if (l instanceof L.Marker || l instanceof L.Polyline || l instanceof L.CircleMarker) map.removeLayer(l);
      });

      const A = [SENDER.lat, SENDER.lng];
      const B = [receiver.lat, receiver.lng];
      const isReturned = /return/i.test(String(order["Order Status"] || ""));
      const isFaster = isExpressOrder(order);
      // The journey's hub cities (same as the bar and steps under the map).
      const jStops = (journey?.route || []).filter(
        (s) => Number.isFinite(s.lat) && Number.isFinite(s.lng),
      );
      const useJourney = jStops.length > 1 && !isReturned;
      const jStage = journey?.order?.stage;
      const pct = useJourney
        ? jStage === "delivered"
          ? 1
          : jStage === "transit" || jStage === "out"
            ? Math.max(0, Math.min(1, journey.progress || 0))
            : 0
        : computeProgress(order);

      // Real route if available, else a straight line. The outbound leg is what
      // the vehicle travels; a returned parcel also makes the trip back, drawn
      // as a separate line offset slightly so there's a visible gap between the
      // "to you" and "came back" routes.
      let path;
      let pathT;
      if (useJourney) {
        const pts = jStops.map((x) => [x.lat, x.lng]);
        pts[0] = A;
        pts[pts.length - 1] = B;
        ({ path, pathT } = isFaster
          ? flightPath(A, B)
          : trainPath(pts, jStops.map((x) => x.t ?? 0)));
      } else {
        path = routeCoords && routeCoords.length > 1 ? routeCoords : [A, B];
        if (path.length === 2) ({ path, pathT } = isFaster ? flightPath(A, B) : trainPath(path, [0, 1]));
        else pathT = path.map((_, i) => i / (path.length - 1));
      }
      const effPct = isReturned ? 1 : pct;
      let splitIdx = 0;
      while (splitIdx < path.length - 1 && pathT[splitIdx + 1] <= effPct + 1e-6) splitIdx++;
      // Return leg = outbound reversed, nudged ~0.3° south so it sits parallel
      // to the outbound line with a clear gap (not drawn on top of it).
      const returnPath = path
        .slice()
        .reverse()
        .map(([la, ln]) => [la - 0.3, ln]);
      // Inline lucide-style SVGs (white stroke) so map pins use icons, not emoji.
      const svg = (inner) =>
        `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
      const ICON_BOOK =
        '<path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20"/>';
      const ICON_HOME =
        '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>';
      const dot = (color, inner, size = 30) =>
        L.divIcon({
          className: "od-pin",
          html: `<span style="display:flex;align-items:center;justify-content:center;width:${size}px;height:${size}px;border-radius:50%;background:${color};box-shadow:0 2px 6px rgba(0,0,0,.3)">${svg(inner)}</span>`,
          iconSize: [size, size],
          iconAnchor: [size / 2, size / 2],
        });
      // Faint grey "untravelled" base for the whole route, then a solid BLACK
      // "travelled" line that grows as the vehicle animates to the current point.
      // Thin, dark dashed line for the route still to go (visible on the
      // light map), and a thin solid black line for the part travelled.
      L.polyline(path, {
        color: "#334155",
        weight: 1.6,
        opacity: 0.85,
        dashArray: "4 5",
        lineCap: "round",
      }).addTo(map);
      const travelledLine = L.polyline([path[0]], {
        color: "#111827",
        weight: 2.2,
        opacity: 0.95,
        lineCap: "round",
        lineJoin: "round",
      }).addTo(map);
      // Hub cities on the way (train): green once passed.
      if (useJourney && !isFaster) {
        jStops.slice(1, -1).forEach((h) => {
          L.circleMarker([h.lat, h.lng], {
            radius: 4.5,
            color: h.reached ? "#15803d" : "#64748b",
            weight: 2,
            fillColor: h.reached ? "#22c55e" : "#fff",
            fillOpacity: 1,
          })
            .bindTooltip(h.name, { direction: "top", offset: [0, -5], className: "od-pin-tip" })
            .addTo(map);
        });
      }
      // Returned parcels: draw the "came back" leg in black too, offset below the
      // outbound line (visible gap) and dashed so the two routes read separately.
      if (isReturned) {
        L.polyline(returnPath, {
          color: "#111827",
          weight: 4,
          opacity: 0.8,
          dashArray: "3 8",
          lineCap: "round",
          lineJoin: "round",
        }).addTo(map);
      }

      // Hub: the TheBookX logo in a white badge.
      const hubIcon = L.divIcon({
        className: "od-pin",
        html: '<span class="od-pin-hub"><img src="/icon-192.png" alt="" width="22" height="22" /></span>',
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      });
      const aM = L.marker(A, { icon: hubIcon }).addTo(map);
      aM.bindTooltip("Dispatched from Mumbai", {
        direction: "top",
        offset: [0, -16],
        className: "od-pin-tip",
      });
      const bM = L.marker(B, { icon: dot("#16a34a", ICON_HOME) }).addTo(map);
      bM.bindTooltip("Delivery address", {
        direction: "top",
        offset: [0, -16],
        className: "od-pin-tip",
      });
      const ICON_PKG =
        '<svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z"/><path d="M12 22V12"/><path d="m3.3 7 7.703 4.734a2 2 0 0 0 2.004 0L20.71 7"/></svg>';
      const tip = (t) =>
        `<span class="od-veh-tip-in">${ICON_PKG}<span>${String(t)
          .replace(/&/g, "&amp;")
          .replace(/</g, "&lt;")}</span></span>`;
      // Current position: a small orange dot with a soft pulse, and an
      // always-on "Current location" label above it.
      const flying = isFaster;
      const vehicle = L.marker(path[0], {
        icon: L.divIcon({
          className: `od-vehicle od-veh-${flying ? "plane" : "train"}`,
          html: flying
            ? `<span class="od-veh-shadow">${PLANE_SHADOW_SVG}</span><span class="od-veh-body">${PLANE_SVG}</span>`
            : `<span class="od-veh-body">${TRAIN_SVG}</span>`,
          iconSize: [44, 44],
          iconAnchor: [22, 22],
        }),
        zIndexOffset: 1000,
      }).addTo(map);
      // Heading on screen between two points, so the nose follows the line.
      const headingAt = (i) => {
        const j = Math.min(path.length - 1, Math.max(1, i + 1));
        try {
          const p1 = map.latLngToLayerPoint(path[j - 1]);
          const p2 = map.latLngToLayerPoint(path[j]);
          if (p1.equals(p2)) return null;
          return (Math.atan2(p2.x - p1.x, -(p2.y - p1.y)) * 180) / Math.PI;
        } catch {
          return null;
        }
      };
      let lastHeading = headingAt(0) ?? 45;
      // alt 0 = on the ground, 1 = cruising: the plane grows and its shadow
      // drifts away from it as it climbs.
      const poseVehicle = (i, alt = 0) => {
        const el = vehicle.getElement();
        if (!el) return;
        const h = headingAt(i);
        if (h != null) lastHeading = h;
        const body = el.querySelector(".od-veh-body");
        if (body) body.style.transform = `rotate(${lastHeading}deg) scale(${flying ? 0.78 + alt * 0.3 : 1})`;
        const sh = el.querySelector(".od-veh-shadow");
        if (sh) {
          sh.style.transform = `translate(${4 + alt * 12}px, ${6 + alt * 16}px) rotate(${lastHeading}deg) scale(${0.72 + alt * 0.06})`;
          sh.style.opacity = String(0.3 - alt * 0.12);
        }
      };
      const cruising = flying && !delivered && !cancelled && effPct > 0 && effPct < 1;
      if (!delivered && !cancelled) {
        const near = (() => {
          if (!useJourney || effPct <= 0) return "At our Mumbai hub";
          if (jStage === "out") return "Out for delivery";
          const passed = [...jStops].reverse().find((x) => x.reached);
          const next = jStops.find((x) => !x.reached);
          return flying
            ? `Flying to ${String(order["City"] || next?.name || "you").trim()}`
            : next && passed
              ? `Between ${passed.name} and ${next.name}`
              : `Near ${passed?.name || "Mumbai"}`;
        })();
        vehicle.bindTooltip(tip(near), {
          direction: "top",
          offset: [0, -10],
          permanent: true,
          className: "od-veh-tip",
        });
      }

      // If India Post reported a real latest scan location, drop the vehicle
      // exactly there (and label it with the event) instead of the estimate.
      const liveP = liveLatLng ? [liveLatLng.lat, liveLatLng.lng] : null;
      if (liveP && !delivered && !cancelled) {
        vehicle.setLatLng(liveP);
        try {
          vehicle.setTooltipContent(
            tip(liveEvent?.lastEvent?.event || "Your order is here"),
          );
        } catch {}
      }

      // Zoom to fit the route, then re-centre on the parcel's CURRENT position
      // and lift it up so it sits in the visible upper area (not hidden behind
      // the bottom status overlay).
      const curPoint = liveP || path[splitIdx];
      routeRef.current = { path, cur: delivered ? B : curPoint };
      if (!disposed) {
        const totalKm = useJourney && journey.totalKm ? journey.totalKm : pathKm(path);
        setRouteInfo({
          totalKm,
          leftKm: delivered
            ? 0
            : liveP
              ? pathKm([liveP, B])
              : pathKm(path.slice(splitIdx)),
        });
      }
      const OVERLAY_LIFT = 96; // px to push the current point above the card
      const focusCurrent = () => {
        try {
          map.fitBounds(path, { padding: [40, 40] });
          if (!delivered) {
            map.setView(curPoint, map.getZoom(), { animate: false });
            map.panBy([0, OVERLAY_LIFT], { animate: false });
          } else {
            // Delivered → focus the destination, lifted above the overlay.
            map.setView(B, map.getZoom(), { animate: false });
            map.panBy([0, OVERLAY_LIFT], { animate: false });
          }
        } catch {}
      };
      focusCurrent();
      poseVehicle(0, 0);
      map.off("zoomend.odveh");
      map.on("zoomend", () => poseVehicle(splitIdx, cruising ? 1 : 0));
      setTimeout(() => {
        try {
          map.invalidateSize();
          focusCurrent();
        } catch {}
      }, 80);

      // Smoothly animate the vehicle + orange trail from source to the current
      // point (easeOutCubic), a slow ~2.4s glide once the map is ready.
      // Skip the travel animation when we've pinned the real live location —
      // the vehicle already sits at the actual scan point.
      if (!liveP) {
        if (animRef.current) cancelAnimationFrame(animRef.current);
        const targetIdx = splitIdx;
        const duration = 2400;
        const ease = (t) => 1 - Math.pow(1 - t, 3);
        const startAt = performance.now() + 350; // small settle delay
        const step = (now) => {
          if (disposed) return;
          const t = Math.max(0, Math.min(1, (now - startAt) / duration));
          const idx = Math.max(0, Math.round(ease(t) * targetIdx));
          travelledLine.setLatLngs(path.slice(0, idx + 1));
          vehicle.setLatLng(path[idx]);
          // Climb out of Mumbai, cruise, and come down only if it lands.
          const k = idx / Math.max(1, path.length - 1);
          const alt = !flying
            ? 0
            : effPct >= 1
              ? Math.sin(Math.PI * Math.min(1, k))
              : Math.min(1, k / Math.max(0.05, effPct * 0.35));
          poseVehicle(idx, Math.max(0, alt));
          if (t < 1) animRef.current = requestAnimationFrame(step);
          else {
            poseVehicle(idx, cruising ? 1 : 0);
            vehicle.getElement()?.classList.toggle("is-cruising", cruising);
            vehicle.getElement()?.classList.toggle("is-rolling", !flying && effPct > 0 && effPct < 1);
          }
        };
        animRef.current = requestAnimationFrame(step);
      } else {
        // Draw the travelled line straight to the live point.
        try {
          travelledLine.setLatLngs([path[0], liveP]);
        } catch {}
        poseVehicle(splitIdx, cruising ? 1 : 0);
      }
    })();
    return () => {
      disposed = true;
      if (animRef.current) cancelAnimationFrame(animRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [receiver, order, routeCoords, liveLatLng, mapOpen, journey]);

  // Keep the map filling its container on window resize.
  useEffect(() => {
    const onResize = () => {
      if (mapObj.current) {
        try {
          mapObj.current.invalidateSize();
        } catch {}
      }
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Switching back to the Map tab un-hides the Leaflet container, which needs a
  // size recalculation (it can't measure a display:none element).
  useEffect(() => {
    if (mapTab !== "map" || !mapObj.current) return;
    const t = setTimeout(() => {
      try {
        mapObj.current.invalidateSize();
      } catch {}
    }, 60);
    return () => clearTimeout(t);
  }, [mapTab, mapOpen]);

  useEffect(
    () => () => {
      if (mapObj.current) {
        mapObj.current.remove();
        mapObj.current = null;
      }
    },
    [],
  );

  // Resize the Leaflet map after a full-screen toggle (container changed size).
  useEffect(() => {
    if (!mapObj.current) return;
    const map = mapObj.current;
    // Keep the current view (no jump back to the whole route); mouse-wheel
    // zoom only in full screen so the page still scrolls normally.
    const center = map.getCenter();
    const t = setTimeout(() => {
      try {
        map.invalidateSize();
        map.setView(center, map.getZoom(), { animate: false });
        if (mapFull) map.scrollWheelZoom.enable();
        else map.scrollWheelZoom.disable();
      } catch {}
    }, 260);
    const onKey = (e) => {
      if (e.key === "Escape") setMapFull(false);
    };
    if (mapFull) window.addEventListener("keydown", onKey);
    return () => {
      clearTimeout(t);
      window.removeEventListener("keydown", onKey);
    };
  }, [mapFull]);

  // Base layer switch (streets ↔ satellite).
  useEffect(() => {
    const tl = tileRef.current;
    const base = MAP_LAYERS[mapLayer];
    if (!tl || !base) return;
    try {
      const map = mapObj.current;
      if (map?.attributionControl) {
        Object.values(MAP_LAYERS).forEach((l) =>
          map.attributionControl.removeAttribution(l.attribution),
        );
        map.attributionControl.addAttribution(base.attribution);
      }
      tl.setUrl(base.url);
    } catch {}
  }, [mapLayer]);

  // Re-measure Leaflet after the viewer drags the map to a new height.
  useEffect(() => {
    if (!mapObj.current) return;
    const id = requestAnimationFrame(() => {
      try {
        mapObj.current.invalidateSize();
      } catch {}
    });
    return () => cancelAnimationFrame(id);
  }, [mapH]);

  // Map tool actions.
  const mapZoom = (d) => {
    try {
      if (d > 0) mapObj.current?.zoomIn();
      else mapObj.current?.zoomOut();
    } catch {}
  };
  const mapRecenter = () => {
    const m = mapObj.current;
    const cur = routeRef.current?.cur;
    if (!m || !cur) return;
    try {
      m.flyTo(cur, Math.max(m.getZoom(), 10), { duration: 0.6 });
    } catch {}
  };
  const mapFitRoute = () => {
    const m = mapObj.current;
    const path = routeRef.current?.path;
    if (!m || !path) return;
    try {
      m.flyToBounds(path, { padding: [40, 40], duration: 0.6 });
    } catch {}
  };
  // Drag the grip under the map to resize it (220px – 85% of the screen).
  const startMapResize = (e) => {
    e.preventDefault();
    const startY = e.clientY;
    const startH = mapH;
    const maxH = Math.round(window.innerHeight * 0.85);
    let last = startH;
    const move = (ev) => {
      last = Math.round(
        Math.max(220, Math.min(maxH, startH + ev.clientY - startY)),
      );
      setMapH(last);
    };
    const up = () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      try {
        localStorage.setItem(MAP_H_KEY, String(last));
      } catch {}
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
  };
  const nudgeMapH = (d) => {
    setMapH((h) => {
      const n = Math.max(220, Math.min(Math.round(window.innerHeight * 0.85), h + d));
      try {
        localStorage.setItem(MAP_H_KEY, String(n));
      } catch {}
      return n;
    });
  };

  // Lock body scroll while the map is full-screen.
  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.style.overflow = mapFull ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mapFull]);

  // Pending since: this device's "verify status" tap, else the order time.
  const pendingFrom =
    pendingSince(orderId) ||
    parseSheetTime(order?.["Timestamp (D)"] || order?.["Timestamp"] || order?.["Timestamp(D)"]) ||
    0;
  const payPendingLong = payPending && pendingFrom > 0 && nowTs - pendingFrom >= PENDING_NUDGE_MS;
  // Live timer on the "Confirming your payment" card: 20 min (15 + 5) from
  // when the order was placed; WhatsApp help shows once it runs out.
  const PAY_TIMER_MS = 20 * 60 * 1000;
  const orderPlacedAt =
    parseSheetTime(order?.["Timestamp (D)"] || order?.["Timestamp"] || order?.["Timestamp(D)"]) || pendingFrom;
  const payDeadline = orderPlacedAt ? orderPlacedAt + PAY_TIMER_MS : 0;
  const notifyPendingPayment = () => {
    const link =
      typeof window !== "undefined"
        ? `${window.location.origin}/profile/${number}/orders/${encodeURIComponent(orderId)}`
        : "";
    const amt = String(order?.["Total Amount"] || "").trim();
    const mins = pendingFrom ? Math.round((nowTs - pendingFrom) / 60000) : 0;
    const msg =
      `Hi TheBookX, I paid online via UPI but my order still shows processing.\n` +
      `Order: ${orderId}\n` +
      (amt ? `Amount: ₹${amt}\n` : "") +
      (mins ? `Waiting for: ${mins} min\n` : "") +
      `Please verify my payment.\n${link}`;
    window.open(`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  };

  const contactSupport = () => {
    const link =
      typeof window !== "undefined"
        ? `${window.location.origin}/profile/${number}/orders/${encodeURIComponent(orderId)}`
        : "";
    const msg = `Hi TheBookX, I need help with this order 🙏\nOrder: ${orderId}\n${link}`;
    window.open(
      `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const askAboutOrder = () => {
    const link =
      typeof window !== "undefined"
        ? `${window.location.origin}/profile/${number}/orders/${encodeURIComponent(orderId)}`
        : "";
    const msg = `Hi TheBookX, I need some help with this order 🙏\nOrder: ${orderId}\n${link}`;
    window.open(
      `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };

  const books = useMemo(
    () => (order ? parseBooks(order["Books List"]) : []),
    [order],
  );

  // Price breakdown (mirrors the profile invoice logic).
  const bd = useMemo(() => {
    const sub = books.reduce((s, b) => s + (b.total || b.price * b.qty || 0), 0);
    const grand = parseFloat(order?.["Total Amount"]) || sub;
    const isFree = (order?.["Delivery Type"] || "").toLowerCase().includes("free");
    let deliveryFee = parseFloat(order?.["Delivery Charge"]) || 0;
    const addons = parseAddonsField(order?.["Gift Wrap"]);
    const giftFee = addons.giftOn
      ? parseFloat(order?.["Gift Wrap Charge"]) || 0
      : 0;
    const bookmarkFee = addons.bookmarkCharge;
    const pack = safePackOf(order);
    const packFee = pack.fee;
    const advancePaidFlag = /^\s*yes/i.test(
      String(order?.["Advance Paid"] || ""),
    );
    // COD covers plain Cash-on-Delivery AND ₹99-advance orders (balance at door).
    const isCOD =
      /cash on delivery|\bcod\b|advance/i.test(
        String(order?.["Payment Type"] || ""),
      ) || advancePaidFlag;
    const hasCodFee = /cash on delivery/i.test(
      String(order?.["Payment Type"] || ""),
    );
    let codFee = 0;
    let discount = 0;
    const extra = grand - sub - deliveryFee - giftFee - bookmarkFee - packFee;
    if (extra > 0) {
      if (hasCodFee) codFee = extra;
      else deliveryFee += extra;
    } else if (extra < 0) discount = -extra;
    const freeDelivery = isFree || deliveryFee === 0;
    const isHandling = /handling/i.test(order?.["Delivery Type"] || "");
    // Listing (MRP) = sum of book original prices where known, else sub*1.5
    let listing = 0;
    books.forEach((b) => {
      const bk = findBook(b.name);
      const mrp = bk?.originalPrice || Math.round((b.price || b.total) * 1.5);
      listing += mrp * (b.qty || 1);
    });
    if (!listing) listing = Math.round(sub * 1.5);
    // ₹99 advance (Pay in two parts): paid online, the rest collected at the
    // door. "Pay on delivery" is the grand total minus any advance already paid.
    const advancePaid = advancePaidFlag;
    const advanceAmount = advancePaid ? 99 : 0;
    const payOnDelivery = Math.max(0, grand - advanceAmount);
    // Applied coupon (code column + discount parsed from the Offer Applied note).
    const couponCode = String(order?.["Coupon"] || "").trim();
    const cMatch = String(order?.["Offer Applied"] || "").match(
      /Coupon\s+\S+\s*\(₹(\d+)\s*OFF\)/i,
    );
    let couponDiscount = cMatch ? parseInt(cMatch[1], 10) : 0;

    // Prefer the dedicated itemised billing columns when they're present (new
    // orders). Old orders (no columns) keep the parsed/derived values above.
    const col = (name) => {
      const v = order?.[name];
      if (v === undefined || v === null || String(v).trim() === "") return null;
      const num = parseFloat(String(v).replace(/[^\d.-]/g, ""));
      return Number.isFinite(num) ? num : null;
    };
    const cSub = col("Subtotal");
    const cMrp = col("Total MRP");
    const cItemDisc = col("Item Discount");
    const cOffer = col("Offer Discount");
    const cCoupon = col("Coupon Discount");
    const cWallet = col("Wallet Applied");
    const cBookmark = col("Bookmark Charge");
    const cQr = col("QuickReads Total");
    const cCodFee = col("COD Fee");
    const cAdvance = col("Advance Amount");
    const cCollect = col("COD Collectible");

    const subF = cSub != null ? cSub : sub;
    const listingF = cMrp != null ? cMrp : listing;
    const giftF = giftFee;
    const bookmarkF = cBookmark != null ? cBookmark : bookmarkFee;
    const codFeeF = cCodFee != null ? cCodFee : codFee;
    const offerF = cOffer != null ? cOffer : 0;
    if (cCoupon != null) couponDiscount = cCoupon;
    const walletF = cWallet != null ? cWallet : 0;
    const qrF = cQr != null ? cQr : 0;
    // For new orders (dedicated columns) the offer, coupon and wallet each get
    // their OWN line, so the "Discount" line is just the auto offer. Old orders
    // keep the single derived "discount" (which rolls everything together).
    const hasBillCols =
      cSub != null || cOffer != null || cItemDisc != null || cMrp != null;
    const discountF = hasBillCols ? offerF : discount;
    // An advance order always carries the ₹99 paid online — some rows (e.g. ones
    // switched to "COD + ₹99" from Manage Orders) hold 0 / blank in the column.
    const advanceAmountF = advancePaid
      ? cAdvance != null && cAdvance > 0
        ? cAdvance
        : 99
      : cAdvance != null
        ? cAdvance
        : advanceAmount;
    const payOnDeliveryF =
      cCollect != null ? cCollect : Math.max(0, grand - advanceAmountF);
    const itemDiscountF =
      cItemDisc != null ? cItemDisc : Math.max(0, listingF - subF);

    // Collected at the door = the balance. The COD fee in the bill is the only
    // COD charge (no extra collection % on top).
    const codBalance = isCOD ? payOnDeliveryF : 0;
    const payAtDoor = isCOD ? Math.round(codBalance) : 0;
    const codCollectCharge = Math.max(0, payAtDoor - codBalance);

    return {
      sub: subF,
      grand,
      deliveryFee,
      giftFee: giftF,
      bookmarkFee: bookmarkF,
      packOn: pack.on,
      packFee,
      bookmarkCharged: addons.bookmarkCharged,
      bookmarkFree: addons.bookmarkFree,
      bookmarkQty: addons.bookmarkQty,
      quickReadsTotal: qrF,
      codFee: codFeeF,
      discount: discountF,
      offerDiscount: offerF,
      walletApplied: walletF,
      itemDiscount: itemDiscountF,
      freeDelivery,
      deliveryLabel: !freeDelivery && isHandling ? "Handling & Care" : "Delivery",
      listing: listingF,
      savings: Math.max(0, listingF - subF),
      isCOD,
      advancePaid,
      advanceAmount: advanceAmountF,
      payOnDelivery: payOnDeliveryF,
      payAtDoor,
      codCollectCharge,
      couponCode,
      couponDiscount,
      giftOn: addons.giftOn,
      giftMessage: addons.message,
    };
  }, [books, order]);

  const downloadBill = () => {
    if (!order) return;
    const items = books;
    const {
      sub,
      grand,
      deliveryFee,
      giftFee,
      bookmarkFee,
      bookmarkCharged,
      bookmarkFree,
      packOn,
      packFee,
      codFee,
      discount,
      freeDelivery,
      deliveryLabel,
      quickReadsTotal,
      couponCode,
      couponDiscount,
      walletApplied,
      advancePaid,
      advanceAmount,
      payOnDelivery,
      payAtDoor,
      codCollectCharge,
      listing,
      itemDiscount,
    } = bd;
    const W = 700;
    const P = 44;
    const rowH = 32;
    const scale = 2;
    const summaryCount =
      1 + // Total MRP
      (itemDiscount > 0 ? 1 : 0) +
      (sub > 0 ? 1 : 0) + // Total after discount
      1 + // delivery
      (giftFee > 0 ? 1 : 0) +
      (bookmarkFee > 0 ? 1 : 0) +
      (quickReadsTotal > 0 ? 1 : 0) +
      (codFee > 0 ? 1 : 0) +
      (discount > 0 ? 1 : 0) +
      (couponDiscount > 0 ? 1 : 0) +
      (walletApplied > 0 ? 1 : 0) +
      (advancePaid ? 2 : 0);
    const H = 300 + items.length * rowH + summaryCount * 26 + 70 + 70;
    const canvas = document.createElement("canvas");
    canvas.width = W * scale;
    canvas.height = H * scale;
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
    let y = P + 10;
    ctx.fillStyle = "#fb8500";
    ctx.font = "700 30px Arial";
    ctx.fillText("TheBookX", P, y);
    y += 26;
    ctx.fillStyle = "#888888";
    ctx.font = "13px Arial";
    ctx.fillText(`Invoice · Order ${order["Order ID"] || orderId}`, P, y);
    y += 18;
    ctx.fillText(`${order["Timestamp"] || ""}`, P, y);
    y += 18;
    ctx.fillText(
      `${order["Customer Name"] || ""} · ${order["Phone Number"] || number}`,
      P,
      y,
    );
    y += 18;
    const addr = `${order["Address"] || ""}, ${order["City"] || ""} ${order["Pincode"] || ""}`;
    ctx.fillText(addr.slice(0, 84), P, y);
    y += 26;
    ctx.strokeStyle = "#eeeeee";
    ctx.beginPath();
    ctx.moveTo(P, y);
    ctx.lineTo(W - P, y);
    ctx.stroke();
    y += 22;
    ctx.fillStyle = "#888888";
    ctx.font = "700 11px Arial";
    ctx.fillText("ITEM", P, y);
    ctx.textAlign = "right";
    ctx.fillText("AMOUNT", W - P, y);
    ctx.textAlign = "left";
    y += 8;
    ctx.beginPath();
    ctx.moveTo(P, y);
    ctx.lineTo(W - P, y);
    ctx.stroke();
    items.forEach((b) => {
      y += rowH;
      ctx.fillStyle = "#0a0a0a";
      ctx.font = "600 14px Arial";
      ctx.fillText(`${b.name} × ${b.qty}`.slice(0, 50), P, y - 9);
      ctx.textAlign = "right";
      ctx.font = "700 14px Arial";
      ctx.fillText(`₹${b.total || b.price * b.qty || 0}`, W - P, y - 9);
      ctx.textAlign = "left";
      ctx.strokeStyle = "#f2f2f2";
      ctx.beginPath();
      ctx.moveTo(P, y);
      ctx.lineTo(W - P, y);
      ctx.stroke();
    });
    const sumLine = (label, val, color) => {
      y += 26;
      ctx.fillStyle = "#666666";
      ctx.font = "13px Arial";
      ctx.fillText(label, P, y);
      ctx.textAlign = "right";
      ctx.fillStyle = color || "#0a0a0a";
      ctx.font = "600 13px Arial";
      ctx.fillText(val, W - P, y);
      ctx.textAlign = "left";
    };
    y += 8;
    sumLine(`Total MRP (${items.length} items)`, `₹${listing}`);
    if (itemDiscount > 0)
      sumLine("Discount on MRP", `−₹${itemDiscount}`, "#008f0c");
    if (sub > 0) sumLine("Total after discount", `₹${sub}`);
    if (quickReadsTotal > 0) sumLine("QuickReads", `+₹${quickReadsTotal}`);
    if (discount > 0) sumLine("Offer discount", `−₹${discount}`, "#008f0c");
    if (couponDiscount > 0)
      sumLine(
        `Coupon${couponCode ? ` (${couponCode})` : ""}`,
        `−₹${couponDiscount}`,
        "#008f0c",
      );
    sumLine(
      deliveryLabel,
      freeDelivery ? "FREE" : `+₹${deliveryFee}`,
      freeDelivery ? "#008f0c" : "#0a0a0a",
    );
    if (giftFee > 0) sumLine("Gift wrapping", `+₹${giftFee}`);
    if (bookmarkFee > 0)
      sumLine(
        `Bookmarks (${bookmarkFree > 0 ? "free + " : ""}${bookmarkCharged} × ₹${bookmarkCharged ? Math.round(bookmarkFee / bookmarkCharged) : 5})`,
        `+₹${bookmarkFee}`,
      );
    if (packOn) sumLine("Safe packaging", packFee > 0 ? `+₹${packFee}` : "FREE", packFee > 0 ? "#0a0a0a" : "#008f0c");
    if (codFee > 0) sumLine("COD handling fee", `+₹${codFee}`);
    if (walletApplied > 0)
      sumLine("Wallet applied", `−₹${walletApplied}`, "#008f0c");
    y += 18;
    ctx.strokeStyle = "#cccccc";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(P, y);
    ctx.lineTo(W - P, y);
    ctx.stroke();
    ctx.setLineDash([]);
    y += 28;
    ctx.fillStyle = "#0a0a0a";
    ctx.font = "700 17px Arial";
    ctx.fillText(advancePaid ? "Order total" : "Total paid", P, y);
    ctx.textAlign = "right";
    ctx.fillText(`₹${grand}`, W - P, y);
    ctx.textAlign = "left";
    y += 36;
    if (advancePaid) {
      ctx.font = "600 13px Arial";
      ctx.fillStyle = "#008f0c";
      ctx.fillText("Paid online (advance)", P, y);
      ctx.textAlign = "right";
      ctx.fillText(`−₹${advanceAmount}`, W - P, y);
      ctx.textAlign = "left";
      y += 24;
      ctx.fillStyle = "#0a0a0a";
      ctx.font = "700 14px Arial";
      if (codCollectCharge > 0) {
        ctx.font = "13px Arial";
        ctx.fillStyle = "#555555";
        ctx.fillText("COD collection charge (1.5%)", P, y);
        ctx.textAlign = "right";
        ctx.fillText(`+₹${codCollectCharge}`, W - P, y);
        ctx.textAlign = "left";
        y += 22;
        ctx.fillStyle = "#0a0a0a";
        ctx.font = "700 14px Arial";
      }
      ctx.fillText("Collect at door", P, y);
      ctx.textAlign = "right";
      ctx.fillText(`₹${payAtDoor || payOnDelivery}`, W - P, y);
      ctx.textAlign = "left";
      y += 30;
    }
    ctx.fillStyle = "#888888";
    ctx.font = "12px Arial";
    ctx.fillText(
      `Payment: ${order["Payment Type"] || ""} · Delivery: ${order["Delivery Type"] || ""}`,
      P,
      y,
    );
    y += 20;
    ctx.fillText("Thank you for shopping with TheBookX.", P, y);
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `TheBookX-Invoice-${order["Order ID"] || "order"}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    }, "image/png");
  };

  if (loading) {
    return <PageSkeleton label="Loading order" onBack={() => router.push(`/profile/${number}/orders`)} />;
  }
  if (!order) {
    return (
      <main className="od-page">
        <header className="ord-head">
          <button
            type="button"
            className="ord-back"
            onClick={() => router.push(`/profile/${number}/orders`)}
            aria-label="Back to my orders"
          >
            <ArrowLeft size={20} />
          </button>
          <div className="ord-head-titles">
            <h1>Order</h1>
          </div>
        </header>
        <div className="ord-empty od-notfound">
          <Package size={26} />
          <strong>We couldn&apos;t find this order</strong>
          <span>
            {orderId ? `${orderId} isn't linked to +91 ${number}. ` : ""}
            Check the link from your WhatsApp or email, or open your orders
            list.
          </span>
          <div className="od-notfound-actions">
            <Link
              href={`/profile/${number}/orders`}
              className="od-notfound-btn primary"
            >
              View my orders
            </Link>
            <a
              href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(
                `Hi TheBookX, I can't find my order ${orderId} (phone ${number}).`,
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="od-notfound-btn"
            >
              <FaWhatsapp size={15} /> Message us
            </a>
          </div>
        </div>
      </main>
    );
  }

  const itemCount = books.reduce((s, b) => s + (b.qty || 1), 0);
  const custName = String(order["Customer Name"] || "").replace(
    /\s*\(unconfirmed\)\s*/i,
    "",
  );
  const addr = [order["Address"], order["City"], order["State"]]
    .map((x) =>
      String(x || "")
        .replace(/,?\s*Pinned location:\s*https?:\/\/\S+/i, "")
        .trim(),
    )
    .filter(Boolean)
    .join(", ");
  // COD → Faster upgrade awaiting the ₹99 advance check.
  const fasterPending = payPending && isExpressOrder(order) && /^\s*yes/i.test(String(order["Advance Paid"] || ""));
  const stLabel = fasterPending
    ? { title: "Faster delivery in progress", sub: "Confirming your ₹99 advance — it ships by air once verified" }
    : payPending
    ? { title: "Order is still processing", sub: "It will be processed within the next few minutes or hours" }
    : statusLabel(order);
  // Live India Post tracking status (pushed from the booking-report upload).
  // Stored as "<status>||<ISO time>" in the single "Tracking detail" column.
  // When present it overrides our manual status label on this page.
  const [trackDetailRaw, trackUpdatedIso] = String(
    order["Tracking detail"] || "",
  ).split("||");
  const trackDetail = (trackDetailRaw || "").trim();
  const trackStage = trackingToStage(order["Tracking detail"]);
  const trackUpdatedAt = trackUpdatedIso
    ? new Date(trackUpdatedIso.trim())
    : null;
  const trackUpdatedTxt =
    trackUpdatedAt && !isNaN(trackUpdatedAt.getTime())
      ? trackUpdatedAt.toLocaleString("en-IN", {
          day: "numeric",
          month: "short",
          hour: "numeric",
          minute: "2-digit",
          hour12: true,
        })
      : "";
  const isFaster = isExpressOrder(order);
  const inTransit = /in\s*transit/i.test(order["Order Status"] || "");
  const outForDelivery = /out\s*for\s*delivery/i.test(order["Order Status"] || "");
  const delivered = /delivered|money received/i.test(order["Order Status"] || "");
  const shipped = /shipped|getting shipped/i.test(order["Order Status"] || "");
  // The note is only useful (and shown) once the parcel is on the move —
  // shipped and every status ahead of it (in transit / out for delivery /
  // delivered). Hidden while the order is still just confirmed/processing.
  const showOrderNote =
    shipped || inTransit || outForDelivery || delivered;
  const refundInProcess = isRefundInProcess(order["Order Status"]);
  const refundDone = isRefundDone(order["Order Status"]);
  const refundState = refundInProcess || refundDone;
  const refundAmount = String(order["Refund Amount"] || order["Total Amount"] || "").replace(/[^\d.]/g, "");
  // A refunded order is closed like a cancelled one (no route, no address
  // edits, no delivery ETA); the refund banner + status card explain it.
  const cancelled = /cancel|return/i.test(order["Order Status"] || "") || refundState;
  // Still "in process" 72 h after it was started → offer WhatsApp.
  const refundStartedAt = parseSheetTime(order["Refund Started At"]) || 0;
  const refundLate = refundInProcess && refundStartedAt > 0 && Date.now() - refundStartedAt > REFUND_LATE_MS;
  const askAboutRefund = () => {
    const msg =
      `Hi TheBookX, my refund for order ${orderId}${refundAmount ? ` (₹${refundAmount})` : ""} hasn't reached me yet. ` +
      `It's been more than 72 hours. Please check.\n` +
      (typeof window !== "undefined" ? `${window.location.origin}/profile/${number}/orders/${encodeURIComponent(orderId)}` : "");
    window.open(`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  };
  // "Pending payment" — the customer still owes money on this order. Amount:
  // the sheet's "Amount Due" if set, else the order total (minus the ₹99
  // advance when they paid it).
  const paymentDue = isPaymentDue(order["Order Status"]);
  const dueTotal = Math.round(Number(bd?.grand) || parseFloat(order["Total Amount"]) || 0);
  const dueAdvance = /^\s*yes/i.test(String(order["Advance Paid"] || "")) ? 99 : 0;
  const dueSheet = parseFloat(String(order["Amount Due"] ?? "").replace(/[^\d.]/g, ""));
  const dueAmount = Number.isFinite(dueSheet) && dueSheet > 0 ? Math.round(dueSheet) : Math.max(0, dueTotal - dueAdvance);
  const dueFromSheet = Number.isFinite(dueSheet) && dueSheet > 0;
  const askToPay = () => {
    const msg =
      `Hi TheBookX, I'd like to pay ₹${dueAmount} for my order ${orderId}. Please share the payment details.\n` +
      (typeof window !== "undefined" ? `${window.location.origin}/profile/${number}/orders/${encodeURIComponent(orderId)}` : "");
    window.open(`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(msg)}`, "_blank", "noopener,noreferrer");
  };

  const isReturned = /return/i.test(order["Order Status"] || "");
  const onHold = /on\s*hold/i.test(order["Order Status"] || "");
  // Payment-pending / needs attention. A plain "Unconfirmed" status is what the
  // pay-online flow sets after the customer pays, so it reads as "verifying".
  const unconfirmed =
    /unconfirmed|pending/i.test(order["Order Status"] || "") ||
    /\(unconfirmed\)/i.test(order["Customer Name"] || "");
  const verifyingPayment = /^\s*unconfirmed\s*$/i.test(
    order["Order Status"] || "",
  );
  // Online orders whose payment isn't confirmed (failed, still pending, or
  // never completed) can be paid again right here with the checkout QR flow.
  const payType = String(order["Payment Type"] || "");
  const isAdvanceOrder = /advance/i.test(payType);
  const onlineOrder = /upi|online|advance/i.test(payType);
  const payFailed = /payment\s*failed/i.test(rawStatus);
  const canPayNow = paymentDue || ((payPending || payFailed || verifyingPayment) && onlineOrder);
  const payNowAmount = paymentDue ? dueAmount : isAdvanceOrder ? 99 : dueTotal;
  const payItems = books.map((b) => ({ name: b.name, qty: b.qty || 1, price: b.total || (b.price || 0) * (b.qty || 1), image: b.image }));
  // Placed-on date + estimated arrival window (calendar dates, not a static
  // "5–9 days" that never counts down).
  const orderDate = parseSheetDate(
    order["Timestamp (D)"] || order["Timestamp"] || order["Timestamp(D)"],
  );
  const fmtDay = (d) =>
    d.toLocaleDateString("en-IN", {
      weekday: "short",
      day: "numeric",
      month: "short",
    });
  // Which scene the animated Route tab shows, + the lead book cover (with a
  // "+N" badge for the rest) to ride in the vehicle's cargo.
  const routeStage = isReturned
    ? "returned"
    : delivered
      ? "delivered"
      : outForDelivery
        ? "ofd"
        : inTransit
          ? "transit"
          : "processing";
  const routeBookImgs = books
    .map((b) => findBook(b.name)?.image)
    .filter(Boolean);
  const routeBookCount = books.length;
  const shippingId = order["Shipping ID"] || "";

  // Address is editable before the parcel really moves: not delivered/cancelled/
  // out-for-delivery, and not in-transit UNLESS no tracking ID exists yet.
  // Shipped = the parcel has left (any status from "Shipped" on, or it has a
  // tracking ID). Before that, cancelling is free; after, it isn't allowed.
  const parcelMoving =
    shipped || inTransit || outForDelivery || !!String(shippingId).trim();
  const canEditAddress =
    !delivered &&
    !cancelled &&
    !outForDelivery &&
    (!inTransit || !String(shippingId).trim());

  const altPhone = String(order["Alternate number"] ?? "")
    .replace(/\.0+$/, "")
    .replace(/\D/g, "")
    .slice(-10);

  // Same rule as the 11:00 "add your contact" notification.
  const needContactEmail = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(order["Email"] || "").trim());
  const needContactAlt =
    altPhone.length !== 10 || altPhone === String(order["Phone Number"] ?? "").replace(/\D/g, "").slice(-10);

  const cleanAddr = String(order["Address"] || "").replace(
    /,?\s*Pinned location:\s*https?:\/\/\S+/i,
    "",
  ).trim();

  const addrNeedsWork =
    cleanAddr.trim().length <= ADDRESS_MIN_CHARS ||
    !String(order["City"] || "").trim() ||
    !/^\d{6}$/.test(String(order["Pincode"] || "").trim());
  const readyItems = [
    {
      key: "addr",
      done: !addrNeedsWork,
      label: "Complete delivery address",
      short: "full address",
      tiny: "address",
      hint: "Add house/flat no., street and a landmark",
      doneHint: "Courier has everything to find you",
      cta: "Fix",
      focus: "od-addr-line",
    },
    {
      key: "alt",
      done: !!altPhone,
      label: "Alternate number",
      short: "alternate number",
      tiny: "alt. number",
      hint: "In case the courier can't reach your main number",
      doneHint: `+91 ${altPhone}`,
      cta: "Add",
      focus: "od-alt-input",
    },
    {
      key: "email",
      done: !!String(order["Email"] || "").trim(),
      label: "Email for updates",
      short: "email",
      tiny: "email",
      hint: "Get tracking and delivery updates",
      doneHint: String(order["Email"] || "").trim(),
      cta: "Add",
      focus: "od-addr-email",
    },
  ];
  const readyDone = readyItems.filter((i) => i.done).length;
  const showReady = canEditAddress && readyDone < readyItems.length;
  const addrOk =
    !!addrForm && addrForm.address.trim().length > ADDRESS_MIN_CHARS;
  // Live hints while typing (same chips as checkout); the save rule stays
  // "more than ADDRESS_MIN_CHARS characters".
  const addrDraft = addrForm ? addrForm.address.trim() : "";
  const addrChecks = [
    { ok: /\d/.test(addrDraft), l: "House / flat no." },
    {
      ok: addrDraft.split(/[\s,]+/).filter((w) => w.length > 1).length >= 3,
      l: "Street & area",
    },
    {
      ok: /\b(near|opp|opposite|behind|beside|next to|above|landmark)\b/i.test(
        addrDraft,
      ),
      l: "Landmark",
      opt: true,
    },
  ];
  const openAddrEdit = () => {
    setAddrErr({});
    setAddrForm({
      name: custName,
      address: cleanAddr,
      city: String(order["City"] || ""),
      state: String(order["State"] || ""),
      pincode: String(order["Pincode"] || ""),
      altPhone,
      recvPhone: orderPhones(order).receiver,
      recvSame: !orderPhones(order).receiver,
      email: String(order["Email"] || "").trim(),
      addrType: String(order["Address Type"] || "").trim(),
    });
    setAddrGeo(parseMapsLink(order["Location URL"]));
    setAddrLocAuto(false);
    setShowAddrEdit(true);
  };

  // ── Return books for a refund (to wallet) ────────────────────────────────
  const openReturn = () => {
    setRetSel({});
    setRetExtra([""]);
    setRetOpen(true);
  };
  const retEstimate = () =>
    books.reduce(
      (s, b, i) => (retSel[i] ? s + Math.round((b.total || 0) * 0.5) : s),
      0,
    );
  const retPickupAddress = () => {
    const parts = [cleanAddr, order["City"], order["State"], order["Pincode"]]
      .map((x) => String(x || "").trim())
      .filter(Boolean);
    return parts.join(", ");
  };
  const submitReturn = async () => {
    const selectedBooks = books
      .filter((_, i) => retSel[i])
      .map((b) => `${b.name}${b.quantity > 1 ? ` ×${b.quantity}` : ""}`);
    const extras = retExtra.map((s) => String(s || "").trim()).filter(Boolean);
    if (selectedBooks.length === 0 && extras.length === 0) {
      showToast("Please select at least one book to return.", "warning");
      return;
    }
    setRetBusy(true);
    try {
      const res = await fetch("/api/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          orderId: String(order["Order ID"] || params?.orderid || ""),
          phone: number,
          customerName: custName,
          returnBooks: selectedBooks,
          extraBooks: extras,
          estimated: retEstimate(),
          pickupFrom: retPickupAddress(),
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(
          "Exchange request has been sent successfully. Our team might contact for images of the books to confirm.",
          "success",
        );
        setRetOpen(false);
        setRetRequest({
          requestId: json.requestId,
          status: "Requested",
          moneyReleased: false,
          approvedRefund: 0,
          estimatedRefund: retEstimate(),
          returnBooks: selectedBooks.join(" | "),
          extraBooks: extras.join(" | "),
        });
      } else {
        showToast(
          "Couldn't raise the request right now. Please try again.",
          "error",
        );
      }
    } catch {
      showToast("Something went wrong. Please try again.", "error");
    } finally {
      setRetBusy(false);
    }
  };

  const saveAddr = async () => {
    if (!addrForm) return;
    const em = String(addrForm.email || "").trim();
    const alt = String(addrForm.altPhone || "");
    const errs = {};
    const aLen = addrForm.address.trim().length;
    if (aLen <= ADDRESS_MIN_CHARS)
      errs.address = `Address should be more than ${ADDRESS_MIN_CHARS} characters (${ADDRESS_MIN_CHARS + 1 - aLen} more needed)`;
    if (!addrForm.city.trim()) errs.city = "Enter your city.";
    if (!addrForm.state.trim()) errs.state = "Enter your state.";
    if (!/^\d{6}$/.test(addrForm.pincode))
      errs.pincode = "Pincode should be 6 digits.";
    else if (
      isForeignPlace(addrForm.city) ||
      isForeignPlace(addrForm.state) ||
      (addrForm.state.trim() && !addrLocAuto && !isIndianState(addrForm.state))
    )
      errs.state = "We deliver only within India. Please enter an Indian city and state.";
    if (alt && !/^[6-9]\d{9}$/.test(alt))
      errs.altPhone = "Enter a valid 10-digit mobile number.";
    else if (alt && alt === String(order["Phone Number"] || number).slice(-10))
      errs.altPhone = "This is the same as your main number.";
    const loginNo = String(order["Phone Number"] || number).replace(/\D/g, "").slice(-10);
    const recv = addrForm.recvSame ? "" : String(addrForm.recvPhone || "");
    if (!addrForm.recvSame && !/^[6-9]\d{9}$/.test(recv))
      errs.recvPhone = "Enter the receiver's 10-digit number, or tick Same as login number.";
    if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em))
      errs.email = "Please enter a valid email address.";
    setAddrErr(errs);
    if (Object.keys(errs).length) return;
    setAddrSaving(true);
    const fields = {
      Address: addrForm.address.trim(),
      City: addrForm.city.trim(),
      State: addrForm.state.trim(),
      Pincode: addrForm.pincode.trim(),
      "Alternate number": String(addrForm.altPhone || "")
        .replace(/\D/g, "")
        .slice(-10),
      // Who the courier calls: the login number when "Same as login" is ticked.
      "Receiver Number": addrForm.recvSame || recv === loginNo ? loginNo : recv,
      Email: em,
      "Location URL": mapsLinkFor(addrGeo),
      "Address Type": addrForm.addrType || "",
    };
    try {
      const res = await updateOrderRow(orderId, fields);
      if (!res.success) throw new Error(res.error || "save failed");
      setOrder((o) => ({ ...o, ...fields }));
      setShowAddrEdit(false);
      // Tell the team the address changed so they update the courier before dispatch.
      const line = [fields.Address, fields.City, fields.State, fields.Pincode]
        .filter(Boolean)
        .join(", ");
      const alt = fields["Alternate number"];
      const rcv = fields["Receiver Number"] !== loginNo ? fields["Receiver Number"] : "";
      const pinLink = fields["Location URL"];
      const msg = `Hi TheBookX, I've updated the delivery address for order ${orderId}. New address: ${line}.${
        rcv ? ` Receiver number: ${rcv}.` : ""
      }${
        alt ? ` Alternate number: ${alt}.` : ""
      }${pinLink ? ` Map pin: ${pinLink}` : ""} Please use this for shipping. (${number})`;
      window.open(
        `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(msg)}`,
        "_blank",
        "noopener,noreferrer",
      );
    } catch (e) {
      console.error("Address update failed", e);
      alert("Couldn't update the address. Please try again.");
    } finally {
      setAddrSaving(false);
    }
  };

  // ── Email (optional) — stored in the order's "Email" column ──
  const orderEmail = String(order["Email"] || "").trim();

  // Add an email to an order that doesn't have one, so confirmations and
  // updates can reach the customer.
  const saveEmail = async () => {
    const em = String(emailDraft || "").trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
      showToast("Please enter a valid email address.", "error");
      return;
    }
    setEmailSaving(true);
    try {
      await updateOrderRow(orderId, { Email: em });
      setOrder((o) => ({ ...o, Email: em }));
      setShowEmailSheet(false);
      setEmailDraft("");
      showToast("Email added — confirmation on the way.", "success");
      // Send the order confirmation to the newly-added address so the customer
      // immediately gets their order details and invoice by email.
      try {
        const emailOrder = orderEmailFromRow({ ...order, Email: em }, books);
        sendOrderConfirmationEmail({ to: em, order: emailOrder });
      } catch (mailErr) {
        console.error("Confirmation email failed", mailErr);
      }
    } catch (e) {
      console.error("Email save failed", e);
      showToast("Couldn't save your email. Please try again.", "error");
    } finally {
      setEmailSaving(false);
    }
  };

  const orderNote = String(order["Order Comment"] || "").trim();
  const saveNote = async () => {
    const t = noteDraft.trim();
    setNoteSaving(true);
    try {
      await updateOrderRow(orderId, { "Order Comment": t });
      setOrder((o) => ({ ...o, "Order Comment": t }));
      setNoteEditing(false);
    } catch (e) {
      console.error("Note save failed", e);
      alert("Couldn't save your note. Please try again.");
    } finally {
      setNoteSaving(false);
    }
  };

  // Badge text for the compact status (per the custom status→badge mapping).
  const psBadge = (() => {
    const st = String(order?.["Order Status"] || "").toLowerCase();
    if (paymentDue) return "Payment pending";
    if (refundInProcess) return "Refund processing";
    if (refundDone) return "Refunded";
    if (cancelled) return "Cancelled";
    if (/on\s*hold/.test(st)) return "On hold";
    if (delivered) return "Delivered"; // includes "money received"
    if (/shipped|getting shipped/.test(st)) return "Getting shipped";
    if (/processing/.test(st)) return "Preparing";
    if (outForDelivery) return "Today";
    if (inTransit) return "On the way";
    if (/unconfirmed|pending/.test(st)) return "Processing";
    return "Confirmed";
  })();

  // Journey progress 0..1 for the green fill bar.
  const progressPct = journey
    ? Math.round((journey.progress || 0) * 100)
    : Math.round(computeProgress(order) * 100);

  // Delivery window (min/max days) — used for the support sheet ETA copy.
  // Windows depend on the region: fast lane (Faster 1–6 / Standard 5–9) shows
  // calendar dates; elsewhere (Faster 3–9 / Standard 4–12) shows only the
  // day range from the order date — no dates.
  const orderAddr = addrFromOrder(order);
  const regionWin = deliveryWindows(orderAddr);
  const [etaMin, etaMax] = isFaster ? regionWin.faster : regionWin.standard;
  const fasterWinText = windowText(regionWin.faster);
  // "Reaches you Fri 27 Nov – Thu 3 Dec": real dates for every region,
  // counted from the order date (a date landing on a Sunday moves to Monday).
  const etaText = (() => {
    // Same window as tracking.thebookx.in when the journey has loaded.
    if (journey && etaLine(journey.order)) return etaLine(journey.order);
    if (!orderDate) return `Reaches you in ${etaMin}–${etaMax} days`;
    const day = (n) => {
      const d = new Date(orderDate.getTime() + n * 86400000);
      if (d.getDay() === 0) d.setDate(d.getDate() + 1);
      return d;
    };
    const from = day(etaMin);
    const by = day(etaMax);
    const now = Date.now();
    if (now > by.getTime() + 86400000)
      return "Taking a little longer than usual — it should reach you soon";
    if (now >= from.getTime()) return `Reaches you by ${fmtDay(by)}`;
    return `Reaches you ${fmtDay(from)} – ${fmtDay(by)}`;
  })();
  // Big date tile on the status card: the last day of the delivery window.
  const etaTile = (() => {
    const by = journey?.order?.eta || (orderDate ? orderDate.getTime() + etaMax * 86400000 : 0);
    if (!by) return null;
    const d = new Date(by);
    return {
      top: "By",
      day: d.getDate(),
      mon: d.toLocaleDateString("en-IN", { month: "short" }),
    };
  })();
  // Delivered-on date, when the live India Post status recorded it.
  const deliveredOn =
    delivered && trackStage?.idx === 4 && trackUpdatedAt && !isNaN(trackUpdatedAt)
      ? fmtDay(trackUpdatedAt)
      : "";
  const trackOrder = {
    ...order,
    orderId,
    status: order["Order Status"] || "Processing",
    shippingId,
    deliveryType: order["Delivery Type"] || "",
  };

  // Faster-delivery upgrade: offered only for a Standard order that hasn't been
  // dispatched yet. The extra cost is priced with the SAME tiered logic as
  // checkout (extra = faster charge − standard charge for this order's value).
  const upgradeExtra = (() => {
    if (isFaster || !canEditAddress) return null;
    const orderValue = bd.sub || 0;
    const hasOneRupee = books.some(
      (b) => Number(b.price) === 1 || Number(b.total) === 1,
    );
    const standard = getDeliveryCharge(orderValue, false, hasOneRupee);
    const faster = getDeliveryCharge(orderValue, true, hasOneRupee);
    const extra = Math.max(0, faster - standard);
    return extra > 0 ? extra : null;
  })();

  // Apply the faster-delivery upgrade directly to the order row (adds the extra
  // charge to the total) and offer an Undo that reverts it exactly.
  const applyFasterUpgrade = async () => {
    if (upgrading || upgradeExtra == null) return;
    setUpgrading(true);
    const orderValue = bd.sub || 0;
    const hasOneRupee = books.some(
      (b) => Number(b.price) === 1 || Number(b.total) === 1,
    );
    const fasterCharge = getDeliveryCharge(orderValue, true, hasOneRupee);
    const newTotal =
      (parseFloat(order["Total Amount"]) || bd.grand) + upgradeExtra;
    // ₹99-advance order: the extra simply joins the balance collected at the door.
    const newCollect = isAdvanceUpgrade ? Math.max(0, Math.round((bd.payOnDelivery || 0) + upgradeExtra)) : null;
    const fields = {
      "Delivery Type": "Faster Delivery",
      "Total Amount": String(newTotal),
      "Delivery Charge": String(fasterCharge),
      ...(newCollect != null ? { "COD Collectible": String(newCollect) } : {}),
    };
    try {
      const res = await updateOrderRow(orderId, fields);
      if (res?.success === false) throw new Error(res.error || "write failed");
      setOrder((o) => ({ ...o, ...fields }));
      setShowUpgradeModal(false);
      // Let the team know so they prioritise dispatch for the faster delivery.
      const msg = isAdvanceUpgrade
        ? `Hi TheBookX, I'm *upgrading order ${orderId} to Faster delivery* (+₹${upgradeExtra}). I've already paid the ₹99 advance — I'll pay the new balance of ₹${newCollect} at delivery. Please dispatch it by air. 🙏`
        : `Hi TheBookX, I've *upgraded to Faster delivery* (+₹${upgradeExtra}) for order ${orderId}. New total ₹${newTotal}. Please dispatch it faster by air. 🙏`;
      window.open(
        `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(msg)}`,
        "_blank",
        "noopener,noreferrer",
      );
    } catch (e) {
      console.error("Faster upgrade failed", e);
      alert("Couldn't upgrade right now. Please try again.");
    } finally {
      setUpgrading(false);
    }
  };

  // ── Prepaid upgrade (order already paid online / advance paid) ──
  // Rather than silently editing the sheet, the shopper pays only the surplus
  // and we route everything through WhatsApp: an intent message, then a verify
  // message that carries the merchant approval link (opens the merchant page).
  const isAdvanceUpgrade = /^\s*yes/i.test(String(order?.["Advance Paid"] || ""));
  const isPrepaidOrder =
    !isAdvanceUpgrade &&
    /upi|online|prepaid|paytm|razorpay|gpay|phonepe/i.test(
      String(order?.["Payment Type"] || ""),
    );
  // Plain Cash-on-Delivery: Faster ships prepaid-only, so the shopper pays a ₹99
  // advance (QR) and the order becomes "COD · ₹99 advance" — which also drops
  // the COD handling fee, exactly like "Pay in two parts" at checkout.
  const isCodUpgrade = !isAdvanceUpgrade && !isPrepaidOrder && !!bd?.isCOD;
  const codUpgrade = (() => {
    if (!isCodUpgrade || upgradeExtra == null) return null;
    const oldTotal = parseFloat(order?.["Total Amount"]) || bd.grand || 0;
    const codFee = Math.max(0, Math.round(bd.codFee || 0));
    const newTotal = Math.max(0, Math.round(oldTotal - codFee + upgradeExtra));
    const balance = Math.max(0, newTotal - 99);
    return { oldTotal, codFee, newTotal, balance, atDoor: Math.round(balance) };
  })();
  // Runs when the shopper taps "I've paid, verify status": saves the order as
  // Faster + ₹99 advance and parks it on "Payment Pending" until the team taps
  // Passed (→ Processing) or Failed on Telegram.
  const saveCodFasterUpgrade = async () => {
    if (!codUpgrade) return false;
    const orderValue = bd.sub || 0;
    const hasOneRupee = books.some(
      (b) => Number(b.price) === 1 || Number(b.total) === 1,
    );
    const fields = {
      "Delivery Type": "Faster Delivery",
      "Delivery Charge": String(getDeliveryCharge(orderValue, true, hasOneRupee)),
      "Total Amount": String(codUpgrade.newTotal),
      "COD Fee": "0",
      "Payment Type": "COD · ₹99 advance",
      "Advance Paid": "Yes",
      "Advance Amount": "99",
      "COD Collectible": String(codUpgrade.balance),
      "Order Status": PAYMENT_PENDING_STATUS,
    };
    const res = await updateOrderRow(orderId, fields);
    if (res?.success === false) return false;
    markPaymentPending(orderId);
    setOrder((o) => (o ? { ...o, ...fields } : o));
    return true;
  };
  const UPI_ID = "7977960242-1@okbizaxis";
  const merchantUpgradeLink = () => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : "https://thebookx.in";
    return `${origin}/${encodeURIComponent(orderId)}?upgrade=faster`;
  };
  const startPrepaidSurplus = () => {
    setPrepaidStage(true);
    const msg = `Hi TheBookX, I'd like to *upgrade order ${orderId} to Faster delivery* (+₹${upgradeExtra}). I've already paid online, so I'll pay just the ₹${upgradeExtra} surplus now and share the confirmation. 🙏`;
    window.open(
      `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer",
    );
  };
  const copySurplusUpi = () => {
    try {
      navigator.clipboard.writeText(UPI_ID);
      setSurplusCopied(true);
      setTimeout(() => setSurplusCopied(false), 1500);
    } catch {}
  };
  const verifyPrepaidUpgrade = () => {
    const link = merchantUpgradeLink();
    const msg = [
      `Hi TheBookX, I've *paid the ₹${upgradeExtra} surplus* to upgrade order ${orderId} to Faster delivery. Please approve. 🙏`,
      "",
      "——— Merchant only (tap to approve the upgrade):",
      link,
    ].join("\n");
    window.open(
      `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer",
    );
    setSurplusVerified(true);
  };

  // Revert a Faster order back to Standard delivery — works even after reload
  // (recomputes charges from the order value), updates the sheet and pings us.
  const revertToStandard = async () => {
    if (upgrading || !isFaster) return;
    setUpgrading(true);
    const orderValue = bd.sub || 0;
    const hasOneRupee = books.some(
      (b) => Number(b.price) === 1 || Number(b.total) === 1,
    );
    const standardCharge = getDeliveryCharge(orderValue, false, hasOneRupee);
    const fasterCharge = getDeliveryCharge(orderValue, true, hasOneRupee);
    const diff = Math.max(0, fasterCharge - standardCharge);
    const newTotal = Math.max(
      0,
      (parseFloat(order["Total Amount"]) || bd.grand) - diff,
    );
    const advOrder = /^\s*yes/i.test(String(order?.["Advance Paid"] || ""));
    const fields = {
      "Delivery Type": "Standard Delivery",
      "Total Amount": String(newTotal),
      "Delivery Charge": String(standardCharge),
      // ₹99-advance order: the balance at the door drops by the same amount.
      ...(advOrder
        ? { "COD Collectible": String(Math.max(0, Math.round((bd.payOnDelivery || 0) - diff))) }
        : {}),
    };
    try {
      await updateOrderRow(orderId, fields);
      setOrder((o) => ({ ...o, ...fields }));
      const msg = `Hi TheBookX, I've switched order ${orderId} *back to Standard delivery* (−₹${diff}). New total ₹${newTotal}. Please dispatch it as standard. 🙏`;
      window.open(
        `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(msg)}`,
        "_blank",
        "noopener,noreferrer",
      );
    } catch (e) {
      console.error("Revert to standard failed", e);
      alert("Couldn't switch back right now. Please try again.");
    } finally {
      setUpgrading(false);
    }
  };

  // Submit an order/service review to the shared book-store review sheet.
  const submitOrderReview = async () => {
    if (revBusy || revDone) return;
    if (revRating === 0) {
      setRevErr("Please tap a star to rate.");
      return;
    }
    // Quick-pick tags count as the review line when nothing is typed.
    const reviewText = [revTags.join(", "), revText.trim()]
      .filter(Boolean)
      .join(". ");
    if (!reviewText) {
      setRevErr("Pick a highlight or write a line about your experience.");
      return;
    }
    if (isReviewRateLimited()) {
      setRevErr("Too many reviews from this device. Please try later.");
      return;
    }
    setRevErr("");
    setRevBusy(true);
    try {
      // Same pipeline as the /review page: Telegram alert + review sheet.
      const revPhone = String(order["Phone Number"] || number || "")
        .replace(/\D/g, "")
        .slice(-10);
      const revEmail = String(order["Email"] || "").trim();
      await notifyReviewTelegram({
        review: reviewText,
        rating: revRating,
        email: revEmail || null,
        phoneNumber: revPhone || null,
        type: "Store",
      });
      await submitReviewToSheet({
        type: "Store",
        bookName: books[0]?.name || "",
        rating: revRating,
        review: reviewText,
        email: revEmail,
        phone: revPhone,
        timestamp: new Date().toLocaleString("en-IN"),
        userAgent:
          typeof navigator !== "undefined"
            ? navigator.userAgent.slice(0, 300)
            : "",
      });
      recordReviewSubmission();
      // Reward a review on a delivered order with ₹10 straight to the wallet.
      if (delivered) {
        creditWalletReward(
          String(order["Phone Number"] || number || ""),
          10,
          orderId,
          "Review reward",
        )
          .then(() => setWalletBal((b) => b + 10))
          .catch(() => {});
      }
      setRevDone(true);
    } catch (e) {
      setRevErr("Couldn't submit right now. Please try again.");
    } finally {
      setRevBusy(false);
    }
  };

  // Recommendations — a few books not already in this order, always featuring
  // "The Art of Clarity" first.
  const inOrder = new Set(books.map((b) => normName(b.name)));
  const pool = ALL_BOOKS.filter((b) => b.image);
  const clarity = pool.find((b) => /art of clarity/i.test(b.name));
  const rest = pool.filter(
    (b) => !inOrder.has(normName(b.name)) && b !== clarity,
  );
  const recos = [clarity, ...rest].filter(Boolean).slice(0, 8);

  return (
    <main className="od-page od-xmas">
      {/* Christmas: light snowfall behind the order sections */}
      <div className="pdp-fx" aria-hidden="true">
        <XmasSnow className="pdp-snowfall" density={0.8} ink />
      </div>
      <header className="ord-head">
        <button
          type="button"
          className="ord-back"
          onClick={() => router.push(`/profile/${number}/orders`)}
          aria-label="Back"
        >
          <ArrowLeft size={20} />
        </button>
        <div className="ord-head-titles">
          <h1>Order details</h1>
          <span className="ord-sub">{orderId}</span>
        </div>
        <button
          type="button"
          className="ord-support-btn"
          onClick={() => setShowSupport(true)}
        >
          <MessageCircle size={16} />
          Help
        </button>
      </header>

      {/* Gift order — flowing confetti down the page (no banner card). */}
      {order && isGiftOrder(order) && (
        <span className="od-gift-confetti" aria-hidden="true">
          {Array.from({ length: 16 }).map((_, i) => (
            <span key={i} className={`odgc odgc-${i % 10}`} />
          ))}
        </span>
      )}

      {/* Loyalty confetti + celebration banner (3+ orders, recent 4). */}
      <CartConfetti trigger={celebrate} />
      {loyalN > 2 && (
        <div className="od-loyalty">
          <span className="od-loyalty-emoji">🎉</span>
          <div className="od-loyalty-txt">
            <strong>That&apos;s {loyalN} orders with TheBookX!</strong>
            <span>
              You&apos;re one of our loyal readers — thank you for keeping the
              pages turning. 📚
            </span>
          </div>
        </div>
      )}

      {/* Refund — in process (48–72 h) or sent. */}
      {order && refundState && (
        <div className={`od-refund-banner${refundDone ? " done" : ""}`} role="status">
          <span className="od-refund-ic" aria-hidden="true">
            {refundDone ? <Check size={18} strokeWidth={3} /> : <RotateCcw size={17} />}
          </span>
          <div className="od-refund-txt">
            <strong>{refundDone ? "Refund sent successfully" : "Refund processing"}</strong>
            <span>
              {refundDone
                ? `${refundAmount ? `₹${refundAmount} has` : "Your refund has"} been sent to your original payment source. It can take a little while to show in your account.`
                : refundLate
                  ? `It's been more than 72 hours. If ${refundAmount ? `₹${refundAmount}` : "your refund"} hasn't reached your account yet, message us and we'll check right away.`
                  : `${refundAmount ? `₹${refundAmount} will` : "Your refund will"} be credited to your original payment source within the next 48–72 hours.`}
            </span>
            {refundLate && (
              <button type="button" className="od-unconf-btn od-refund-btn" onClick={askAboutRefund}>
                <FaWhatsapp size={15} /> Message us on WhatsApp
              </button>
            )}
          </div>
        </div>
      )}

      {/* Paid online, not verified yet — "still processing", and WhatsApp
          only once it's been pending for 15+ minutes. */}
      {order && payPending && (
        <PayPendingCard
          title={fasterPending ? "Upgrading to Faster" : "Confirming payment"}
          sub={
            fasterPending
              ? "Ships by air once your ₹99 is verified"
              : "Usually done before the timer ends"
          }
          deadline={payDeadline}
          total={PAY_TIMER_MS}
          canPay={canPayNow}
          payAmount={payNowAmount}
          onPay={() => setPayOpen(true)}
          onHelp={notifyPendingPayment}
        />
      )}

      {/* Unconfirmed order — payment-pending / needs attention. */}
      {/* Pending payment — how much is left to pay. */}
      {order && paymentDue && (
        <section className="od-due" aria-labelledby="od-due-h">
          <div className="od-due-head">
            <AlertCircle size={18} aria-hidden="true" />
            <div>
              <strong id="od-due-h">Payment pending</strong>
              <span>
                Your order is on hold until the payment is done. Pay the amount below and we&apos;ll start
                packing right away.
              </span>
            </div>
          </div>
          <dl className="od-due-bill">
            {!dueFromSheet && dueAdvance > 0 && (
              <>
                <div>
                  <dt>Order total</dt>
                  <dd>₹{dueTotal}</dd>
                </div>
                <div className="paid">
                  <dt>Advance paid</dt>
                  <dd>−₹{dueAdvance}</dd>
                </div>
              </>
            )}
            <div className="total">
              <dt>Amount to pay</dt>
              <dd>₹{dueAmount}</dd>
            </div>
          </dl>
          <button type="button" className="od-paynow-btn od-paynow-lg" onClick={() => setPayOpen(true)}>
            <QrCode size={16} /> Pay ₹{dueAmount} now with UPI
          </button>
          <button type="button" className="od-paynow-alt" onClick={askToPay}>
            <FaWhatsapp size={13} /> Need help paying? Message us
          </button>
        </section>
      )}

      {order && unconfirmed && !payPending && !paymentDue && verifyingPayment && !payFailed && (
          <div className="od-verify2" role="status">
            <span className="od-verify-ic" aria-hidden="true">
              <span className="od-verify-ring" />
              <ShieldCheck size={15} />
            </span>
            <span className="od-verify2-tx">
              <strong>Verifying your payment</strong>
              <small>{canPayNow ? "Order saved · not paid yet? Finish it here" : "Order saved · confirming in a few minutes"}</small>
            </span>
            {canPayNow && (
              <button type="button" className="od-verify2-pay" onClick={() => setPayOpen(true)}>
                Pay ₹{payNowAmount}
              </button>
            )}
          </div>
        )}

      {order && unconfirmed && !payPending && !paymentDue && !(verifyingPayment && !payFailed) && (
          <div className={`od-unconf-banner${verifyingPayment && !payFailed ? " od-verify" : ""}`}>
            {verifyingPayment && !payFailed ? (
              <span className="od-verify-ic" aria-hidden="true">
                <span className="od-verify-ring" />
                <ShieldCheck size={16} />
              </span>
            ) : (
              <span className="od-unconf-ic">
                <AlertCircle size={18} />
              </span>
            )}
            <div className="od-unconf-txt">
              <strong>
                {payFailed
                  ? "Your payment didn't go through"
                  : verifyingPayment
                    ? "Verifying your payment"
                    : "This order isn't confirmed yet"}
              </strong>
              <span>
                {payFailed
                  ? "No worries — your order is saved. Pay again with UPI below and we'll start packing it right away."
                  : verifyingPayment && canPayNow
                    ? "Your order is saved. This usually takes a few minutes — haven't paid yet? Finish it below."
                  : verifyingPayment
                  ? "Thanks for paying — your order is saved and we'll confirm it in a few minutes."
                  : "We may be waiting for your payment, or there could be an issue with this order. Please contact us and we'll sort it out right away."}
              </span>
              {canPayNow && (
                <button
                  type="button"
                  className={`od-paynow-btn od-paynow-lg${verifyingPayment && !payFailed ? " od-verify-pay" : ""}`}
                  onClick={() => setPayOpen(true)}
                >
                  <QrCode size={16} /> {payFailed ? `Retry payment · ₹${payNowAmount}` : `Complete payment · ₹${payNowAmount}`}
                </button>
              )}
              <button
                type="button"
                className={canPayNow ? "od-paynow-alt" : "od-unconf-btn"}
                onClick={contactSupport}
              >
                <FaWhatsapp size={canPayNow ? 13 : 15} /> Contact support
              </button>
            </div>
          </div>
        )}

      {order && canPayNow && (
        <OrderPayFlow
          open={payOpen}
          onClose={() => setPayOpen(false)}
          orderId={orderId}
          amount={payNowAmount}
          advance={isAdvanceOrder && !paymentDue}
          resetFailed={payFailed}
          customer={{ name: custName, phone: order["Phone Number"] || number, address: order["Address"] }}
          items={payItems}
          onConfirmed={() => setOrder((o) => (o ? { ...o, "Order Status": "Processing" } : o))}
          onPending={(st) => setOrder((o) => (o ? { ...o, "Order Status": st } : o))}
        />
      )}

      {order && codUpgrade && (
        <OrderPayFlow
          open={upgradePayOpen}
          onClose={() => setUpgradePayOpen(false)}
          orderId={orderId}
          amount={99}
          advance
          liveCheck={false}
          onVerify={saveCodFasterUpgrade}
          teamTitle="⚡ *Faster delivery upgrade · ₹99 advance*"
          teamNote={`🚚 COD → Faster (+₹${upgradeExtra}) · new total ₹${codUpgrade.newTotal} · collect ₹${codUpgrade.balance} at door`}
          doneToast="Upgrade saved! We're confirming your ₹99 — Faster delivery kicks in once it's verified."
          customer={{ name: custName, phone: order["Phone Number"] || number, address: order["Address"] }}
          items={payItems}
        />
      )}

      {/* Delivery estimate first — date on the right, status on the left.
          "Track your order" opens the steps and city-by-city updates here. */}
      {order && (() => {
        const dt = String(order["Delivery Type"] || "");
        const thunder = (() => {
          const m = dt.match(/thunder\s*(\d)\s*-?\s*day/i);
          if (!m) return null;
          const hrs = Number(m[1]) * 24;
          const dm = dt.match(/by\s+\w{3}\s+(\d{1,2})\s+([A-Za-z]{3})/i);
          let by = null;
          if (dm) {
            const y = (orderDate || new Date()).getFullYear();
            by = new Date(`${dm[1]} ${dm[2]} ${y}`);
            if (orderDate && by.getTime() < orderDate.getTime() - 86400000) by.setFullYear(y + 1);
            if (isNaN(by)) by = null;
          }
          return { hrs, by };
        })();
        const isDone = delivered || trackStage?.idx === 4;
        const tile = thunder?.by
          ? { top: "By", day: thunder.by.getDate(), mon: thunder.by.toLocaleDateString("en-IN", { month: "short" }) }
          : etaTile;
        const st = String(order["Order Status"] || "");
        const shippedNow = (/shipped/i.test(st) && !/getting/i.test(st)) || !!shippingId;
        const reached = cancelled || unconfirmed || onHold
          ? -1
          : isDone
            ? 4
            : outForDelivery
              ? 3
              : inTransit
                ? 2
                : shippedNow
                  ? 1
                  : 0;
        const steps = ["Packed", "Shipped", "In transit", "Out for delivery", cancelled ? "Cancelled" : "Delivered"];
        const fill = reached <= 0 ? (reached === 0 ? 4 : 0) : (reached / 4) * 100;
        const toCity = String(order["City"] || order["District"] || "").trim() || "You";
        const kicker = thunder
          ? `Thunder · ${thunder.hrs} hrs`
          : isFaster
            ? "Faster delivery"
            : "Standard delivery";
        const sub = refundState
          ? stLabel.sub
          : cancelled
            ? "This order was cancelled"
            : onHold || unconfirmed
              ? stLabel.sub
              : isDone
                ? deliveredOn
                  ? `Delivered on ${deliveredOn}, enjoy your books!`
                  : "Your books have arrived, enjoy!"
                : outForDelivery
                  ? "Arriving today, keep your phone handy"
                  : thunder
                    ? `Reaches you within ${thunder.hrs} hours${thunder.by ? `, by ${fmtDay(thunder.by)}` : ""}`
                    : etaText;
        return (
          <section className={`od-eta2${thunder && !isDone && !cancelled ? " is-thunder" : ""}`}>
            {thunder && !isDone && !cancelled && (
              <span className="od-storm" aria-hidden="true">
                {Array.from({ length: 7 }, (_, k) => (
                  <i key={k} style={{ left: `${8 + k * 13}%`, animationDelay: `${(k * 0.37) % 1.6}s` }} />
                ))}
              </span>
            )}
            <div className="od-eta2-row">
              <div className="od-eta2-txt">
                <small className="od-eta2-kick">
                  {thunder ? <Zap size={12} className="od-bolt" /> : isFaster ? <Plane size={12} /> : <Train size={12} />}
                  {kicker}
                  {orderDate && (
                    <em> · Ordered {orderDate.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</em>
                  )}
                </small>
                <strong>{(!refundState && trackDetail) || stLabel.title}</strong>
                <span>{sub}</span>
            <div className="od-eta2-act">
                {onHold ? (
                  <button
                    type="button"
                    className="od-map-eta-btn"
                    onClick={contactSupport}
                  >
                    <FaWhatsapp size={12} /> Message us
                  </button>
                ) : delivered ? (
                  <button
                    type="button"
                    className="od-map-eta-btn"
                    onClick={() => setShowRateSheet(true)}
                  >
                    <Star size={12} /> Review us
                  </button>
                ) : upgradeExtra != null &&
                  !shippingId &&
                  /processing|getting shipped/i.test(
                    order["Order Status"] || "",
                  ) ? (
                  <button
                    type="button"
                    className="od-map-eta-btn"
                    onClick={() => setShowUpgradeModal(true)}
                    disabled={upgrading}
                  >
                    <Zap size={12} /> Faster +₹{upgradeExtra}
                  </button>
                ) : null}
                </div>
              </div>
              <span
                className={`od-eta2-tile${isDone ? " done" : cancelled ? " off" : ""}${thunder && !isDone && !cancelled ? " thunder" : ""}`}
                aria-hidden="true"
              >
                {isDone ? (
                  <Check size={20} strokeWidth={3} />
                ) : cancelled ? (
                  <X size={20} strokeWidth={3} />
                ) : tile ? (
                  <>
                    <small>{tile.top}</small>
                    <b>{tile.day}</b>
                    <small>{tile.mon}</small>
                  </>
                ) : (
                  <Package size={20} />
                )}
              </span>
            </div>
            {liveEvent?.lastEvent?.event && !cancelled && (
              <div className="od-last-scan">
                <MapPin size={14} />
                <span className="od-last-scan-txt">
                  <b>{liveEvent.lastEvent.event}</b>
                  {liveEvent.lastEvent.office
                    ? ` · ${liveEvent.lastEvent.office}`
                    : ""}
                  {liveEvent.lastEvent.date ? (
                    <span className="od-last-scan-time">
                      {" "}
                      ·{" "}
                      {new Date(liveEvent.lastEvent.date).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                  ) : null}
                </span>
              </div>
            )}
            <button
              type="button"
              className="od-eta2-acc"
              onClick={() => setTrkOpen((v) => !v)}
              aria-expanded={trkOpen}
            >
              <Navigation size={14} /> Track your order
              <ChevronDown size={16} className={`od-items-chev${trkOpen ? " open" : ""}`} />
            </button>
            <AnimatePresence initial={false}>
              {trkOpen && (
                <motion.div
                  className="od-eta2-trk"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="od-trk-route">
                    <span>
                      <small>From</small>
                      <b>TheBookX</b>
                    </span>
                    <span className="od-trk-route-to">
                      <small>To</small>
                      <b>{toCity}</b>
                    </span>
                  </div>
                  <div className={`od-steps${cancelled ? " is-cancelled" : ""}`}>
                    <span className="od-steps-track">
                      <i style={{ width: `${fill}%` }} />
                    </span>
                    <ol>
                      {steps.map((label, k) => (
                        <li
                          key={label}
                          className={`${k <= reached ? "on" : ""}${k === reached ? " now" : ""}${cancelled && k === 4 ? " off" : ""}`}
                        >
                          <span className="od-steps-dot">
                            {cancelled && k === 4 ? <X size={10} strokeWidth={3.5} /> : k <= reached ? <Check size={10} strokeWidth={3.5} /> : null}
                          </span>
                          <span className="od-steps-lbl">{label}</span>
                        </li>
                      ))}
                    </ol>
                  </div>
                  {journey && !cancelled && (
                    <div className="od-trk-city">
                      <button
                        type="button"
                        className="od-trk-city-btn"
                        onClick={() => setJourneyOpen((v) => !v)}
                        aria-expanded={journeyOpen}
                      >
                        City-by-city updates
                        <ChevronDown size={15} className={`od-items-chev${journeyOpen ? " open" : ""}`} />
                      </button>
                      {journeyOpen && <JourneyTimeline d={journey} compact />}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </section>
        );
      })()}

      {/* Who it's for — name + login number up top with Edit; the address,
          receiver, alternate number and email sit under More details. */}
      {order && (
        <section className="od-profile-card od-ct od-ct-top">
          <div className="od-ct-row od-ct-who">
            <span className="od-ct-ic" aria-hidden="true">
              <UserRound size={18} />
            </span>
            <div className="od-ct-tx">
              <strong>{custName || "—"}</strong>
              <span>
                +91 {order["Phone Number"] || number}
                {orderPhones(order).receiver ? <em className="od-login-tag">Login</em> : null}
              </span>
            </div>
            {canEditAddress && (
              <button
                type="button"
                className="od-edit-btn"
                onClick={openAddrEdit}
              >
                <Pencil size={13} /> Edit
              </button>
            )}
          </div>
          <button
            type="button"
            className="od-ct-more"
            onClick={() => setCtMore((v) => !v)}
            aria-expanded={ctMore}
          >
            {ctMore ? "Less details" : "More details"}
            <span className="od-ct-more-hint">{ctMore ? "" : "Address, numbers, email"}</span>
            <ChevronDown size={15} className={`od-items-chev${ctMore ? " open" : ""}`} />
          </button>
          <AnimatePresence initial={false}>
            {ctMore && (
              <motion.div
                className="od-ct-more-body"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              >
          <div className="od-ct-row">
            <span className="od-ct-ic" aria-hidden="true">
              <MapPin size={19} />
            </span>
            <div className="od-ct-tx">
              <strong>Delivery to {String(order["Address Type"] || "").trim() || "your address"}</strong>
              <span className="od-ct-addr">
                {addr}
                {order["Pincode"] ? ` - ${order["Pincode"]}` : ""}
              </span>
              {parseMapsLink(order["Location URL"]) && (
                <a className="od-addr-pinlink" href={order["Location URL"]} target="_blank" rel="noopener noreferrer">
                  Pinned location
                </a>
              )}
            </div>
          </div>
          {/* Receiver number (when someone else receives the parcel). */}
          {(() => {
            const gp = orderPhones(order).receiver;
            return gp ? (
              <div className="od-ct-row">
                <span className={`od-ct-ic${isGiftOrder(order) ? " od-ct-ic-gift" : ""}`} aria-hidden="true">
                  {isGiftOrder(order) ? <Gift size={18} /> : <UserRound size={18} />}
                </span>
                <div className="od-ct-tx">
                  <strong>{isGiftOrder(order) ? "Gift receiver" : "Receiver"}</strong>
                  <span>+91 {gp} · the courier calls this number</span>
                </div>
              </div>
            ) : null;
          })()}

          {/* Alternate number — shown when set; otherwise an "Add" prompt while
              the address is still editable (it's saved via the Edit sheet). */}
          {(altPhone || canEditAddress) && (
            <div className="od-email-row od-email-readonly">
              <Phone size={15} />
              {altPhone ? (
                <span className="od-email-val">
                  +91 {altPhone}
                  <span className="od-alt-tag">Alternate</span>
                </span>
              ) : (
                <button
                  type="button"
                  className="od-email-add"
                  onClick={() => {
                    openAddrEdit();
                    setTimeout(
                      () => document.getElementById("od-alt-input")?.focus(),
                      380,
                    );
                  }}
                >
                  No alternate number · Add one
                </button>
              )}
            </div>
          )}

          {/* Email — read-only; edit via the Edit sheet (near name/address). */}
          <div className="od-email-row od-email-readonly">
            <Mail size={15} />
            {orderEmail ? (
              <span className="od-email-val">{orderEmail}</span>
            ) : (
              <button
                type="button"
                className="od-email-add"
                onClick={() => {
                  setEmailDraft("");
                  setShowEmailSheet(true);
                }}
              >
                Add an email
              </button>
            )}
          </div>
              </motion.div>
            )}
          </AnimatePresence>
          {/* Delivery readiness — address, alternate number, email. A slim
              stripe while the address is still editable and something's missing. */}
          {showReady && (
            <button
              type="button"
              className={`od-ready${addrNeedsWork ? " od-ready--warn" : ""}`}
              onClick={() => {
                const next = readyItems.find((i) => !i.done);
                openAddrEdit();
                setTimeout(
                  () => document.getElementById(next?.focus)?.focus(),
                  380,
                );
              }}
            >
              <span className="od-ready-badge">
                {addrNeedsWork ? <AlertCircle size={12} /> : <Zap size={12} />}
                {addrNeedsWork ? "Action needed" : "Quick fill"}
              </span>
              <span className="od-ready-txt">
                <span className="od-ready-long">
                  {readyItems.length - readyDone === 1
                    ? `Add ${readyItems.find((i) => !i.done).short} · takes 10 sec`
                    : `Fill ${readyItems.length - readyDone} details in under a minute`}
                </span>
                <span className="od-ready-short">
                  {readyItems.length - readyDone === 1
                    ? `Add ${readyItems.find((i) => !i.done).tiny} · 10 sec`
                    : "Fill in 1 min"}
                </span>
              </span>
              <span className="od-ready-count">
                {readyDone}/{readyItems.length}
              </span>
              <span className="od-ready-segs" aria-label={`${readyDone} of ${readyItems.length} done`}>
                {readyItems.map((i) => (
                  <i key={i.key} className={i.done ? "on" : ""} />
                ))}
              </span>
              <ChevronRight size={15} className="od-ready-go" />
            </button>
          )}
        </section>
      )}

      {/* Map and journey tabs hidden for now. */}
      {false && (<>
      {/* Map + floating arrival card (Flipkart-style). Once delivered it's
          collapsed behind a toggle — the journey is history by then. */}
      {delivered && (
        <button
          type="button"
          className="od-map-toggle"
          onClick={() => setMapOpen((v) => !v)}
          aria-expanded={mapOpen}
        >
          <Navigation size={14} />
          {mapOpen ? "Hide delivery journey" : "View delivery journey"}
          <ChevronDown
            size={16}
            className={`od-items-chev${mapOpen ? " open" : ""}`}
          />
        </button>
      )}
      <section
        className={`od-map-card${mapFull ? " od-map-full" : ""}`}
        style={(delivered && !mapOpen) || refundState ? { display: "none" } : undefined}
      >
        {geoState === "ok" && receiver ? (
          <>
            <div className="od-map-tabs">
              <button
                type="button"
                className={`od-map-tab${mapTab === "map" ? " on" : ""}`}
                onClick={() => setMapTab("map")}
              >
                <MapPin size={14} />{" "}
                {liveLatLng ? "Live location" : "Map"}
              </button>
              <button
                type="button"
                className={`od-map-tab${mapTab === "route" ? " on" : ""}`}
                onClick={() => setMapTab("route")}
              >
                <Navigation size={14} /> Journey
              </button>
            </div>
            <div
              className="od-map-stage"
              style={
                mapFull ? undefined : { height: mapTab === "route" ? 250 : mapH }
              }
            >
              <div
                ref={mapRef}
                className="od-map"
                style={{ display: mapTab === "map" ? "block" : "none" }}
              />
              {mapTab === "route" && (
                <RouteScene
                  isTrain={isFaster}
                  stage={routeStage}
                  bookImgs={routeBookImgs}
                  bookCount={routeBookCount}
                  progressPct={progressPct}
                  etaText={
                    inTransit ? `On the way · ${progressPct}%` : ""
                  }
                />
              )}
              {mapTab === "map" && (
                <>
                  {/* Map tools — zoom, find the parcel, whole route, layer,
                      full screen. */}
                  <div
                    className="od-map-tools"
                    role="toolbar"
                    aria-label="Map tools"
                  >
                    <div className="od-map-tgroup">
                      <button
                        type="button"
                        onClick={() => mapZoom(1)}
                        aria-label="Zoom in"
                        title="Zoom in"
                      >
                        <Plus size={17} />
                      </button>
                      <button
                        type="button"
                        onClick={() => mapZoom(-1)}
                        aria-label="Zoom out"
                        title="Zoom out"
                      >
                        <Minus size={17} />
                      </button>
                    </div>
                    <div className="od-map-tgroup">
                      <button
                        type="button"
                        onClick={mapRecenter}
                        aria-label={delivered ? "Show delivery address" : "Show my parcel"}
                        title={delivered ? "Delivery address" : "My parcel"}
                      >
                        <LocateFixed size={17} />
                      </button>
                      <button
                        type="button"
                        onClick={mapFitRoute}
                        aria-label="Show the whole route"
                        title="Whole route"
                      >
                        <Route size={17} />
                      </button>
                      <button
                        type="button"
                        className={mapLayer === "satellite" ? "on" : ""}
                        onClick={() =>
                          setMapLayer((l) =>
                            l === "satellite" ? "streets" : "satellite",
                          )
                        }
                        aria-pressed={mapLayer === "satellite"}
                        aria-label="Satellite view"
                        title={
                          mapLayer === "satellite" ? "Street map" : "Satellite"
                        }
                      >
                        <Layers size={17} />
                      </button>
                    </div>
                    <div className="od-map-tgroup">
                      <button
                        type="button"
                        onClick={() => setMapFull((v) => !v)}
                        aria-label={
                          mapFull ? "Exit full screen" : "Full screen map"
                        }
                        title={mapFull ? "Exit full screen (Esc)" : "Full screen"}
                      >
                        {mapFull ? (
                          <Minimize2 size={17} />
                        ) : (
                          <Maximize2 size={17} />
                        )}
                      </button>
                    </div>
                  </div>

                  {/* Map legend. */}
                  {routeInfo && (
                    <div className="od-map-info od-map-info--legend">
                      <span className="od-map-legend">
                        <i className="lg-hub" /> Hub
                        {!delivered && (
                          <>
                            <i className="lg-parcel" /> Parcel
                          </>
                        )}
                        <i className="lg-home" /> You
                      </span>
                    </div>
                  )}
                </>
              )}
            </div>


            {/* Drag (or arrow keys) to resize the map. */}
            {!mapFull && mapTab === "map" && (
              <button
                type="button"
                className="od-map-grip"
                onPointerDown={startMapResize}
                onKeyDown={(e) => {
                  if (e.key === "ArrowDown") {
                    e.preventDefault();
                    nudgeMapH(40);
                  } else if (e.key === "ArrowUp") {
                    e.preventDefault();
                    nudgeMapH(-40);
                  }
                }}
                aria-label="Resize map — drag, or use the arrow keys"
                title="Drag to resize"
              >
                <GripHorizontal size={18} />
              </button>
            )}
          </>
        ) : geoState === "loading" ? (
          <div className="od-map-locating">
            <span className="od-sk-shine" />
            <div className="od-locating-badge">
              <span className="od-locating-pulse">
                <MapPin size={20} />
              </span>
              <span className="od-locating-text">Locating your parcel…</span>
            </div>
          </div>
        ) : (
          <div className="od-map-fallback">
            <MapPin size={26} />
            <strong>Map unavailable</strong>
            <span>
              We couldn&apos;t locate the delivery area for this order right now.
            </span>
          </div>
        )}

      </section>
      </>)}

      {/* Reselling — the price on the label and what they receive. */}
      {order && resellOf(order).on && (() => {
        const rs = resellOf(order);
        return (
          <section className="od-block od-resell">
            <div className="od-resell-head">
              <span className="od-resell-ic" aria-hidden="true"><Receipt size={17} /></span>
              <div>
                <strong>You&apos;re reselling this order</strong>
                <span>Your price ₹{rs.price} is on the label and invoice</span>
              </div>
            </div>
            <div className="od-resell-rows">
              {rs.isCOD ? (
                <>
                  <div><span>Your customer pays at delivery</span><b>₹{rs.price}</b></div>
                  {rs.payout > 0 && (
                    <div className="od-resell-pay"><span>You receive after delivery</span><b>₹{rs.payout}</b></div>
                  )}
                </>
              ) : (
                <div><span>Paid online · your customer pays you</span><b>₹{rs.price}</b></div>
              )}
              {rs.margin > 0 && <div><span>Your margin</span><span>₹{rs.margin}</span></div>}
            </div>
            <details className="od-resell-how">
              <summary>How it works</summary>
              <ol>
                <li>We pack and ship with your price on the label — none of our prices go in the parcel.</li>
                {rs.isCOD ? (
                  <>
                    <li>The courier collects ₹{rs.price} from your customer at delivery.</li>
                    <li>We keep the order total and a 10% fee on your margin, and send you the rest within a few days of delivery.</li>
                  </>
                ) : (
                  <li>You&apos;ve paid us online, so you collect your price from your customer directly.</li>
                )}
                <li>Questions? Tap Help at the top and we&apos;ll sort it out.</li>
              </ol>
            </details>
          </section>
        );
      })()}

      {/* Books — saved ribbon, covers at a glance, full list on demand. */}
      <section className="od-block od-bk">
        {bd.savings > 0 && (
          <div className="od-bk-rib">
            <Sparkles size={14} /> You saved ₹{bd.savings.toLocaleString("en-IN")} on this order
          </div>
        )}
        <button
          type="button"
          className="od-bk-head"
          onClick={() => setItemsOpen((v) => !v)}
          aria-expanded={itemsOpen}
        >
          <span className="od-bk-count">
            {itemCount} {itemCount === 1 ? "book" : "books"} total
          </span>
          <span className="od-bk-toggle">
            {itemsOpen ? "Hide details" : "See details"}
            <ChevronDown size={16} className={`od-items-chev${itemsOpen ? " open" : ""}`} />
          </span>
        </button>
        <AnimatePresence initial={false} mode="wait">
          {itemsOpen ? (
            <motion.div
              key="list"
              className="od-bk-list"
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.32, ease: [0.22, 1, 0.36, 1] }}
            >
              {books.map((b, i) => {
                const meta = findBook(b.name);
                const amt = b.total || b.price * b.qty || 0;
                const mrp = meta?.originalPrice ? meta.originalPrice * (b.qty || 1) : 0;
                return (
                  <motion.div
                    className="od-bk-row"
                    key={i}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.04 * i + 0.06, duration: 0.28 }}
                  >
                    <span className="od-bk-cover">
                      {meta?.image ? <img src={meta.image} alt="" loading="lazy" /> : <BookOpen size={18} />}
                      {b.qty > 1 && <i>{b.qty}x</i>}
                    </span>
                    <span className="od-bk-info">
                      <b>{b.name}</b>
                      <small>
                        {meta?.author ? `${meta.author} · ` : ""}
                        {b.qty} {b.qty === 1 ? "copy" : "copies"}
                      </small>
                    </span>
                    <span className="od-bk-amt">
                      {mrp > amt && <s>₹{mrp}</s>}
                      <b>₹{amt}</b>
                    </span>
                  </motion.div>
                );
              })}
            </motion.div>
          ) : (
            <motion.div
              key="thumbs"
              className="od-bk-thumbs"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
            >
              {books.slice(0, 6).map((b, i) => {
                const meta = findBook(b.name);
                return (
                  <span className="od-bk-cover" key={i} title={b.name}>
                    {meta?.image ? <img src={meta.image} alt={b.name} loading="lazy" /> : <BookOpen size={18} />}
                    {b.qty > 1 && <i>x{b.qty}</i>}
                  </span>
                );
              })}
              {books.length > 6 && <span className="od-bk-cover od-bk-more">+{books.length - 6}</span>}
            </motion.div>
          )}
        </AnimatePresence>
      </section>

      {/* All orders shortcut — small strip under the name card. */}
      {order && (
        <Link href={`/profile/${number}/orders`} className="od-allorders">
          <span className="od-allorders-ic" aria-hidden="true">
            <Package size={16} />
          </span>
          <span className="od-allorders-tx">
            <b>
              See all your orders
              {allOrdersN > 0 && <span className="od-allorders-n">{allOrdersN}</span>}
            </b>
            <small>Track active orders and view past ones</small>
          </span>
          <ChevronRight size={16} className="od-allorders-go" />
        </Link>
      )}

      {/* Delivery details — ETA date, status timeline, courier, tracking ID. */}
      {order && !cancelled && (
        <section className="od-deliv-card">
          <XmasTree size={40} gifts={false} className="od-tree" />
          {/* The journey card above already shows these steps. */}
          {!journey && (() => {
            const steps = [
              { k: "Placed", Icon: Check },
              { k: "Packed", Icon: Package },
              { k: "Shipped", Icon: Truck },
              { k: "Out for delivery", Icon: Navigation },
              { k: "Delivered", Icon: Home },
            ];
            // When a live India Post status is present, it drives the step so
            // the timeline matches reality (e.g. Delivered / Out for delivery).
            const liveStage = trackingToStage(order["Tracking detail"]);
            const idx = liveStage
              ? liveStage.idx
              : delivered
                ? 4
                : outForDelivery
                  ? 3
                  : inTransit || (shipped && shippingId)
                    ? 2
                    : /processing|getting shipped|packed/i.test(
                          order["Order Status"] || "",
                        )
                      ? 1
                      : 0;
            return (
              <ol
                className="od-timeline od-tl-path"
                aria-label="Order progress"
              >
                {steps.map((s, i) => {
                  // Delivered is final — nothing pending, so it reads as done.
                  // The leg into the next step animates while the order moves.
                  const state =
                    i < idx || (i === idx && idx === steps.length - 1)
                      ? "done"
                      : i === idx
                        ? "active"
                        : i === idx + 1
                          ? "todo next"
                          : "todo";
                  const Ic = s.Icon;
                  return (
                    <li
                      key={s.k}
                      className={`od-tl-step ${state}`}
                      aria-current={state === "active" ? "step" : undefined}
                    >
                      <span className="od-tl-dot">
                        <Ic size={13} />
                      </span>
                      <span className="od-tl-lbl">{s.k}</span>
                    </li>
                  );
                })}
              </ol>
            );
          })()}

          {shippingId &&
            (() => {
              // Only real consignment IDs (ordinary "C…" / speed-post "E…") are
              // copiable + link to tracking. Anything else is shown plainly.
              const isPostId = /^[ce]/i.test(String(shippingId).trim());
              // Track91 opens straight onto this parcel's timeline (and offers
              // email / push / Telegram alerts); the ID is copied too.
              const TRACK_URL = trackingUrl(shippingId);
              // Copy the ID; only flag "Copied" when the write genuinely
              // succeeds (the Clipboard API resolves/rejects per permission).
              const copyId = async () => {
                try {
                  await navigator.clipboard.writeText(String(shippingId));
                  setTrkIdCopied(true);
                  setTimeout(() => setTrkIdCopied(false), 2000);
                  return true;
                } catch {
                  return false;
                }
              };
              return (
                <div className="od-trk-id">
                  <div className="od-trk-id-l">
                    <span className="od-trk-lbl">Tracking ID</span>
                    <span className="od-trk-val">{shippingId}</span>
                  </div>
                  {isPostId && (
                    <div className="od-trk-id-r">
                      <button
                        type="button"
                        className="od-trk-copy"
                        onClick={copyId}
                      >
                        {trkIdCopied ? <Check size={14} /> : <Copy size={14} />}
                        {trkIdCopied ? "Copied!" : "Copy"}
                      </button>
                      <button
                        type="button"
                        className="od-trk-link"
                        title="Copies the ID and opens India Post — paste it in the tracking box"
                        onClick={async () => {
                          await copyId();
                          window.open(
                            TRACK_URL,
                            "_blank",
                            "noopener,noreferrer",
                          );
                        }}
                      >
                        Copy &amp; track ↗
                      </button>
                    </div>
                  )}
                </div>
              );
            })()}
          <OrderPushPrompt auto={!contactAsk} />
        </section>
      )}

      <ContactDetailsPrompt
        open={contactAsk && (needContactEmail || needContactAlt)}
        orderId={order["Order ID"] || orderId}
        phone={order["Phone Number"] || number}
        needEmail={needContactEmail}
        needAlt={needContactAlt}
        onDone={(saved, fields) => {
          setContactAsk(false);
          if (saved && fields) setOrder((o) => (o ? { ...o, ...fields } : o));
          try {
            const u = new URL(window.location.href);
            u.searchParams.delete("add");
            window.history.replaceState(null, "", u.toString());
          } catch {}
        }}
      />

      {/* Get the app — tracking alerts for this order (hidden once installed). */}
      {order && !cancelled && (
        <div className="od-app-promo">
          <AppPromoCard source="order_page" compact />
        </div>
      )}

      {/* Quick actions — minimal buttons that open slide-up sheets. */}
      <div className="od-quick">
        <button
          type="button"
          className="od-quick-btn"
          onClick={() => {
            setNoteDraft(orderNote);
            setShowNoteSheet(true);
          }}
        >
          <Pencil size={15} />
          {orderNote ? "Edit note" : "Add note"}
        </button>
        {/* Review asks wait until the books are in hand. */}
        {delivered && (
          <button
            type="button"
            className="od-quick-btn od-quick-reward"
            onClick={() => setShowRateSheet(true)}
          >
            <Star size={15} /> Rate us · +₹10
          </button>
        )}
        <button
          type="button"
          className="od-quick-btn od-quick-refer"
          onClick={() => setShowReferSheet(true)}
        >
          <Gift size={15} /> Refer &amp; win ₹50
        </button>
      </div>

      {/* Share & earn — post a review of this order, get up to ₹200 back. */}
      {delivered && <ReviewRewardCard phone={number} orderId={orderId} />}

      {/* Faster-delivery upgrade — confirmation modal (benefits + air mode) */}
      <AnimatePresence>
        {showUpgradeModal && upgradeExtra != null && (
          <motion.div
            className="bill-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => {
              if (upgrading) return;
              setShowUpgradeModal(false);
              setPrepaidStage(false);
              setSurplusVerified(false);
            }}
            style={{ maxWidth: "980px", margin: "0 auto" }}
          >
            <motion.div
              className="bill-modal fdu-modal"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.32, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bill-header">
                <span className="weight-600 font-16 flex items-center gap-8">
                  <Plane size={17} /> Upgrade to Faster delivery
                </span>
                <button
                  type="button"
                  className="od-sheet-x"
                  aria-label="Close"
                  onClick={() => {
                    if (upgrading) return;
                    setShowUpgradeModal(false);
                    setPrepaidStage(false);
                    setSurplusVerified(false);
                  }}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="fdu-body">
                <div className="fdu-hero">
                  <span className="fdu-hero-ic">
                    <Plane size={22} />
                  </span>
                  <div className="fdu-hero-txt">
                    <strong>Air mode dispatch</strong>
                    <span>
                      Your parcel ships by <b>air</b> on priority — arriving in{" "}
                      <b>{fasterWinText}</b> instead of {etaMin}–{etaMax} days.
                    </span>
                  </div>
                </div>

                <div className="fdu-benefits">
                  <div className="fdu-benefit">
                    <Zap size={15} /> Priority air dispatch — packed & shipped
                    first
                  </div>
                  <div className="fdu-benefit">
                    <Truck size={15} /> Faster transit: {fasterWinText} delivery window
                  </div>
                  <div className="fdu-benefit">
                    <ShieldCheck size={15} /> Same safe, tracked handling — end to
                    end
                  </div>
                </div>

                {codUpgrade ? (
                  <div className="fdu-bill">
                    <div className="fdu-bill-row">
                      <span>Faster delivery upgrade</span>
                      <span>+₹{upgradeExtra}</span>
                    </div>
                    {codUpgrade.codFee > 0 && (
                      <div className="fdu-bill-row fdu-bill-save">
                        <span>COD handling fee (waived with advance)</span>
                        <span>−₹{codUpgrade.codFee}</span>
                      </div>
                    )}
                    <div className="fdu-bill-row fdu-bill-total">
                      <span>New order total</span>
                      <span>₹{codUpgrade.newTotal}</span>
                    </div>
                    <div className="fdu-split">
                      <div className="fdu-split-seg on">
                        <b>₹99</b>
                        <span>Pay with UPI now</span>
                      </div>
                      <span className="fdu-split-plus" aria-hidden="true">+</span>
                      <div className="fdu-split-seg">
                        <b>₹{codUpgrade.atDoor}</b>
                        <span>At delivery</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="fdu-bill">
                    <div className="fdu-bill-row">
                      <span>Faster delivery upgrade</span>
                      <span>+₹{upgradeExtra}</span>
                    </div>
                    <div className="fdu-bill-row fdu-bill-total">
                      <span>New order total</span>
                      <span>
                        ₹
                        {(parseFloat(order["Total Amount"]) || bd.grand) +
                          upgradeExtra}
                      </span>
                    </div>
                    {isAdvanceUpgrade && (
                      <div className="fdu-bill-row">
                        <span>New balance at delivery</span>
                        <span>
                          ₹{Math.round((bd.payOnDelivery || 0) + upgradeExtra)}
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {codUpgrade ? (
                  <p className="fdu-note">
                    Faster delivery ships with a ₹99 advance. Pay it by UPI now —
                    your order switches to Faster as soon as you verify, and we
                    confirm the payment within minutes.
                  </p>
                ) : isAdvanceUpgrade ? (
                  <p className="fdu-note">
                    You&apos;ve already paid the ₹99 advance — nothing to pay now.
                    The ₹{upgradeExtra} is added to the balance you pay at delivery.
                  </p>
                ) : isPrepaidOrder ? (
                  <p className="fdu-note">
                    You&apos;ve already paid online, so you only pay the ₹
                    {upgradeExtra} difference to upgrade.
                  </p>
                ) : (
                  <p className="fdu-note">
                    The extra ₹{upgradeExtra} is added to your order total. You
                    can switch back to standard delivery anytime before dispatch.
                  </p>
                )}

                {isPrepaidOrder && prepaidStage && (
                  <div className="fdu-prepaid">
                    <span className="fdu-prepaid-amt">
                      Pay ₹{upgradeExtra} surplus
                    </span>
                    <img
                      src="/books/uskillbook.png"
                      alt="UPI QR code"
                      className="fdu-qr"
                    />
                    <button
                      type="button"
                      className="fdu-upi"
                      onClick={copySurplusUpi}
                    >
                      {surplusCopied ? (
                        <>
                          <Check size={14} /> Copied
                        </>
                      ) : (
                        <>
                          <Copy size={14} /> {UPI_ID}
                        </>
                      )}
                    </button>
                    {surplusVerified ? (
                      <div className="fdu-verified">
                        <Check size={16} strokeWidth={3} /> Sent for approval —
                        we&apos;ll upgrade your order shortly.
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="pri-big-btn width100"
                        onClick={verifyPrepaidUpgrade}
                      >
                        <FaWhatsapp size={16} /> I&apos;ve paid — verify on
                        WhatsApp
                      </button>
                    )}
                  </div>
                )}
              </div>

              {!(isPrepaidOrder && prepaidStage) && (
                <button
                  type="button"
                  className="pri-big-btn width100 fdu-confirm"
                  onClick={
                    codUpgrade
                      ? () => {
                          setShowUpgradeModal(false);
                          setUpgradePayOpen(true);
                        }
                      : isPrepaidOrder
                        ? startPrepaidSurplus
                        : applyFasterUpgrade
                  }
                  disabled={upgrading}
                >
                  {upgrading ? (
                    <>
                      <Loader2 size={16} className="lb-spinner" /> Upgrading…
                    </>
                  ) : codUpgrade ? (
                    <>
                      <QrCode size={16} /> Pay ₹99 advance &amp; upgrade
                    </>
                  ) : isAdvanceUpgrade ? (
                    <>
                      <FaWhatsapp size={16} /> Upgrade now · pay at delivery
                    </>
                  ) : isPrepaidOrder ? (
                    `Pay ₹${upgradeExtra} difference to upgrade`
                  ) : (
                    "Okay, I got it — confirm upgrade"
                  )}
                </button>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>



      {/* Gift message — the note the shopper added with gift wrapping. */}
      {bd.giftMessage && (
        <section className="od-block od-giftmsg">
          <span className="od-giftmsg-ic">
            <Gift size={18} />
          </span>
          <div className="od-giftmsg-body">
            <span className="od-giftmsg-label">Gift message</span>
            <p className="od-giftmsg-text">“{bd.giftMessage}”</p>
          </div>
        </section>
      )}

      {/* Price details (Flipkart-style breakdown) */}
      <section className="od-block od-price-block">
        <h2 className="od-block-title">Price details</h2>
        {/* Clear, meaningful flow: Total MRP → after discount → offer/coupon →
            add-ons → wallet → net bill (each step adds up to the next). */}
        <div className="od-price-row">
          <span>
            Total MRP ({books.length} {books.length === 1 ? "item" : "items"})
          </span>
          <span className="od-strike">₹{bd.listing}</span>
        </div>
        {bd.itemDiscount > 0 && (
          <div className="od-price-row od-price-save">
            <span>Discount on MRP</span>
            <span>−₹{bd.itemDiscount}</span>
          </div>
        )}
        <div className="od-price-row od-price-sub">
          <span>Total after discount</span>
          <span>₹{bd.sub}</span>
        </div>
        {bd.quickReadsTotal > 0 && (
          <div className="od-price-row">
            <span>QuickReads</span>
            <span>+₹{bd.quickReadsTotal}</span>
          </div>
        )}
        {bd.discount > 0 && (
          <div className="od-price-row od-price-save">
            <span>Offer discount</span>
            <span>−₹{bd.discount}</span>
          </div>
        )}
        {(bd.couponDiscount > 0 || bd.couponCode) && (
          <div className="od-price-row od-price-save">
            <span>Coupon{bd.couponCode ? ` (${bd.couponCode})` : ""}</span>
            <span>
              {bd.couponDiscount > 0 ? `−₹${bd.couponDiscount}` : "Applied"}
            </span>
          </div>
        )}
        <div className="od-price-row">
          <span>{bd.deliveryLabel} charges</span>
          {bd.freeDelivery ? (
            <span className="od-free">FREE</span>
          ) : (
            <span>+₹{bd.deliveryFee}</span>
          )}
        </div>
        {bd.giftFee > 0 && (
          <div className="od-price-row">
            <span>Gift wrapping</span>
            <span>+₹{bd.giftFee}</span>
          </div>
        )}
        {(() => {
          // Bookmarks: "×1 · FREE", or "×3 (free + 2 × ₹5)" when extras were added.
          // The unit comes from the saved charge, so older ₹9 orders still read right.
          const qty = bd.bookmarkQty || Number(order?.["Bookmark Qty"]) || 0;
          if (!qty && !(bd.bookmarkFee > 0)) return null;
          const charged = bd.bookmarkFee > 0 ? bd.bookmarkCharged || 0 : 0;
          const free = Math.max(0, (bd.bookmarkFree ?? qty - charged) || 0);
          return (
            <div className="od-price-row">
              <span>
                Bookmarks ×{qty || charged + free}
                {charged > 0 && (
                  <small className="od-bm-split">
                    {" "}({free > 0 ? "free + " : ""}{charged} × ₹{Math.round(bd.bookmarkFee / charged)})
                  </small>
                )}
              </span>
              {charged > 0 ? (
                <span>+₹{bd.bookmarkFee}</span>
              ) : (
                <span className="od-free">FREE</span>
              )}
            </div>
          );
        })()}
        {bd.packOn && (
          <div className="od-price-row">
            <span>Safe packaging</span>
            {bd.packFee > 0 ? <span>+₹{bd.packFee}</span> : <span className="od-free">FREE</span>}
          </div>
        )}
        {bd.codFee > 0 && (
          <div className="od-price-row">
            <span>COD handling fee</span>
            <span>+₹{bd.codFee}</span>
          </div>
        )}
        {bd.walletApplied > 0 && (
          <div className="od-price-row od-price-save">
            <span>Wallet applied</span>
            <span>−₹{bd.walletApplied}</span>
          </div>
        )}
        <div className="od-price-row od-price-total">
          <span>Net bill amount</span>
          <span>₹{bd.grand}</span>
        </div>
        {bd.advancePaid && (
          <div className="od-price-row od-price-save">
            <span>Advance paid online</span>
            <span>−₹{bd.advanceAmount}</span>
          </div>
        )}
        {bd.isCOD && !delivered && bd.codCollectCharge > 0 && (
          <>
            {bd.advancePaid && (
              <div className="od-price-row">
                <span>Balance due</span>
                <span>₹{bd.payOnDelivery}</span>
              </div>
            )}
            <div className="od-price-row">
              <span>COD collection charge (1.5%)</span>
              <span>+₹{bd.codCollectCharge}</span>
            </div>
          </>
        )}
        {bd.isCOD && !delivered && (
          <div className="od-pay-due">
            <div className="od-pay-due-main">
              <span className="od-pay-due-lbl">
                {bd.advancePaid
                  ? "To pay on delivery (balance)"
                  : "To pay on delivery"}
              </span>
              <span className="od-pay-due-amt">₹{bd.payAtDoor}</span>
            </div>
            <span className="od-pay-due-note">
              {bd.advancePaid
                ? `₹${bd.advanceAmount} already paid online · keep ₹${bd.payAtDoor} ready — cash or UPI to the delivery agent`
                : `Keep ₹${bd.payAtDoor} ready — cash or UPI to the delivery agent`}
            </span>
          </div>
        )}
        <div className="od-paid-row">
          <span>
            {bd.isCOD && !delivered ? "Payment mode" : "Paid by"}
          </span>
          <span className="od-paid-mode">
            {order["Payment Type"] || "—"}
            {bd.advancePaid && !/advance/i.test(order["Payment Type"] || "")
              ? " · ₹99 advance paid"
              : ""}
          </span>
        </div>
        {/* Ask about this order + Download bill — one row in the billing card. */}
        <div className="od-bill-actions">
          <button
            type="button"
            className="od-help-btn"
            onClick={() => setShowSupport(true)}
          >
            <FaWhatsapp size={16} /> Ask about order
          </button>
          <button
            type="button"
            className="od-bill-btn"
            onClick={downloadBill}
          >
            <Download size={16} /> Download bill
          </button>
        </div>

        {/* Return books for a refund (money back to wallet). Delivered only. */}
        {delivered &&
          !cancelled &&
          (retRequest ? (
            <div className="od-return-raised">
              <div className="od-return-raised-top">
                <PackageCheck size={16} />
                <span>
                  {retRequest.moneyReleased
                    ? "Refund completed"
                    : "Pickup request raised"}
                </span>
              </div>
              <p className="od-return-raised-sub">
                {retRequest.moneyReleased ? (
                  <>
                    ₹{retRequest.approvedRefund} has been added to your TheBookX
                    wallet for the returned books.
                  </>
                ) : retRequest.approvedRefund > 0 ? (
                  <>
                    Approved refund:{" "}
                    <b>₹{retRequest.approvedRefund}</b> — credited to your wallet
                    once we receive &amp; verify the books.
                  </>
                ) : (
                  <>
                    We&apos;ll arrange a pickup for the selected books. Our team
                    may contact you for photos to confirm, then the refund is
                    credited to your wallet.
                  </>
                )}
              </p>
            </div>
          ) : (
            <button
              type="button"
              className="od-return-btn"
              onClick={openReturn}
            >
              <RotateCcw size={16} /> Get money on return of the books
            </button>
          ))}
      </section>

      {/* COD → pay-online upgrade (only before the parcel is moving). Also
          shown for ANY unpaid order when the customer arrives via the "pay now"
          link (?pay=online) — e.g. the "Payment not received" message for an
          order that shows paid but wasn't. Only hidden once delivered/cancelled. */}
      {((/cash on delivery|cod/i.test(order["Payment Type"] || "") &&
        !inTransit &&
        !outForDelivery) ||
        payParam) &&
        !delivered &&
        !cancelled && (
          <CodPayOnline
            order={order}
            orderId={orderId}
            phone={number}
            name={custName}
            bd={bd}
            autoOpen={payParam}
            onPaid={(fields) => setOrder((o) => ({ ...o, ...fields }))}
          />
        )}

      {/* TheBookX Exclusive membership pitch removed on request. */}

      {/* Wallet nudge — spendable balance to pull them back for a next order. */}
      {walletBal > 0 && !cancelled && (
        <Link href="/" className="od-wallet-nudge">
          <span className="od-wallet-ic">₹</span>
          <span className="od-wallet-txt">
            You have <b>₹{walletBal}</b> in your wallet — use it on your next
            order.
          </span>
          <span className="od-wallet-go">Shop now →</span>
        </Link>
      )}

      {/* Cross-sell rail — more books readers loved (new order). */}
      {recos.length > 0 && !cancelled && (
        <section className="od-reco">
          <div className="od-reco-head">
            <h2 className="od-reco-title">Readers also loved</h2>
            <span className="od-reco-sub">Add your next great read</span>
          </div>
          <div className="od-reco-rail">
            {recos.map((b) => (
              <div className="od-reco-item" key={b.id || b.name}>
                <BookCard book={b} />
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Scratch-card reward — below the bill breakdown (skeleton → 3D → reveal).
          Hidden for unconfirmed orders (payment-pending / needs attention). */}
      {!unconfirmed && (
        <OrderScratchCard
          phone={String(order["Phone Number"] || number)}
          orderId={orderId}
          orderValue={bd.grand}
          cancelled={cancelled}
        />
      )}

      {/* Good to know — cancellation notice, at the bottom */}
      {!delivered && !cancelled && (
        <div className="ok-cancel-note od-cancel-note">
          <span className="ok-cancel-title">
            <Info size={14} /> Good to know
          </span>
          <ul className="ok-cancel-list">
            <li>
              {parcelMoving
                ? "Your order has shipped, so it can't be cancelled now."
                : "Free cancellation until your order ships."}
            </li>
            {!parcelMoving && /cash on delivery|cod/i.test(order["Payment Type"] || "") && (
              <li>
                You may get a call or WhatsApp to confirm your order — please
                stay responsive so it isn&apos;t delayed.
              </li>
            )}
          </ul>
          <a
            href="/refund"
            target="_blank"
            rel="noopener noreferrer"
            className="ok-cancel-link"
          >
            View cancellation policy →
          </a>
          <button
            type="button"
            className={`od-cancel-btn${parcelMoving ? " is-shipped" : ""}`}
            onClick={() => setCancelOpen(true)}
          >
            {parcelMoving ? "Need to cancel?" : "Cancel order"}
          </button>
          <CancelOrderSheet
            open={cancelOpen}
            onClose={() => setCancelOpen(false)}
            orderId={orderId}
            phone={String(order["Phone Number"] || number).replace(/\D/g, "").slice(-10)}
            name={custName}
            shipped={parcelMoving}
            dueAmount={bd.isCOD ? Math.max(0, Math.round(bd.payAtDoor || 0)) : 0}
            orderTotal={Math.round(Number(bd.grand) || Number(String(order["Total Amount"] || "").replace(/[^\d.]/g, "")) || 0)}
            paidOnline={!bd.isCOD || !!bd.advancePaid}
          />
        </div>
      )}

      <AnimatePresence>
        {showTrack && (
          <TrackSheet
            trackOrder={trackOrder}
            onClose={() => setShowTrack(false)}
            journey={journey}
            trackCopied={trackCopied}
            setTrackCopied={setTrackCopied}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showSupport && (
          <SupportSheet
            phone={number}
            orderId={orderId}
            eta={`${etaMin}–${etaMax}`}
            onDetail
            order={order}
            onClose={() => setShowSupport(false)}
          />
        )}
      </AnimatePresence>

      {/* Return books for a refund — bottom sheet */}
      <AnimatePresence>
        {retOpen && (
          <motion.div
            className="bill-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !retBusy && setRetOpen(false)}
          >
            <motion.div
              className="bill-modal od-return-modal"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="od-return-head">
                <div>
                  <h3>Return books for a refund</h3>
                  <p>
                    Pick the books you want to send back. We arrange a free
                    pickup, and once we receive &amp; verify them the refund is
                    added to your TheBookX wallet.
                  </p>
                </div>
                <button
                  type="button"
                  className="od-return-x"
                  onClick={() => !retBusy && setRetOpen(false)}
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>

              <div className="od-return-body">
                <div className="od-return-label">Books in this order</div>
                <div className="od-return-books">
                  {books.map((b, i) => {
                    const on = !!retSel[i];
                    const half = Math.round((b.total || 0) * 0.5);
                    return (
                      <button
                        key={i}
                        type="button"
                        className={`od-return-book${on ? " on" : ""}`}
                        onClick={() =>
                          setRetSel((s) => ({ ...s, [i]: !s[i] }))
                        }
                      >
                        <span className="od-return-book-check">
                          {on && <Check size={13} />}
                        </span>
                        <span className="od-return-book-name">
                          {b.name}
                          {b.quantity > 1 ? ` ×${b.quantity}` : ""}
                        </span>
                        <span className="od-return-book-val">
                          ≈₹{half}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="od-return-label">
                  Other books to return (optional)
                </div>
                <div className="od-return-extras">
                  {retExtra.map((val, i) => (
                    <div key={i} className="od-return-extra-row">
                      <input
                        className="od-return-extra-input"
                        placeholder="Type a book title…"
                        value={val}
                        onChange={(e) =>
                          setRetExtra((arr) =>
                            arr.map((v, j) => (j === i ? e.target.value : v)),
                          )
                        }
                      />
                      {retExtra.length > 1 && (
                        <button
                          type="button"
                          className="od-return-extra-del"
                          onClick={() =>
                            setRetExtra((arr) => arr.filter((_, j) => j !== i))
                          }
                          aria-label="Remove"
                        >
                          <Trash2 size={14} />
                        </button>
                      )}
                    </div>
                  ))}
                  <button
                    type="button"
                    className="od-return-addmore"
                    onClick={() => setRetExtra((arr) => [...arr, ""])}
                  >
                    <Plus size={14} /> Add another book
                  </button>
                </div>

                <div className="od-return-estimate">
                  <span>Estimated refund (≈50% of value)</span>
                  <b>₹{retEstimate()}</b>
                </div>
                <p className="od-return-note">
                  This is an estimate. Our team confirms the final refund after
                  inspecting the books — extra books you add are assessed then.
                  Refund is credited to your TheBookX wallet.
                </p>
              </div>

              <div className="od-return-foot">
                <button
                  type="button"
                  className="od-return-cancel"
                  onClick={() => !retBusy && setRetOpen(false)}
                  disabled={retBusy}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="od-return-submit"
                  onClick={submitReturn}
                  disabled={retBusy}
                >
                  {retBusy ? "Sending…" : "Raise pickup request"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Edit delivery details — bottom sheet (full width like the other
          order slide-ups). */}
      <AnimatePresence>
        {showAddrEdit && addrForm && (
          <motion.div
            className="bill-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !addrSaving && setShowAddrEdit(false)}
            style={{ maxWidth: "980px", margin: "0 auto" }}
          >
            <motion.div
              className="bill-modal od-addr-sheet"
              role="dialog"
              aria-modal="true"
              aria-labelledby="od-addr-title"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.34, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bill-header">
                <span
                  id="od-addr-title"
                  className="weight-600 font-16 flex items-center gap-8"
                >
                  <MapPin size={16} /> Edit delivery details
                </span>
                <button
                  type="button"
                  className="od-sheet-x"
                  aria-label="Close"
                  onClick={() => !addrSaving && setShowAddrEdit(false)}
                >
                  <X size={18} />
                </button>
              </div>

              <div className="od-addr-body">
                <div className="od-addr-who">
                  <span className="od-addr-who-ic">
                    <User size={16} />
                  </span>
                  <span className="od-addr-who-txt">
                    <strong>{custName || "Customer"}</strong>
                    <span>+91 {order["Phone Number"] || number}</span>
                  </span>
                </div>

                <section className="od-addr-sec">
                  <h3 className="od-addr-sec-title">
                    <Home size={14} /> Delivery address
                  </h3>
                  <label className="od-field-lbl" htmlFor="od-addr-line">
                    Full address — House no, Street, Landmark{" "}
                    <em className="od-req">*</em>
                  </label>
                  <textarea
                    id="od-addr-line"
                    className={`od-field-input od-field-area${addrErr.address ? " err" : ""}${addrOk ? " ok" : ""}`}
                    rows={3}
                    autoComplete="street-address"
                    placeholder="e.g. 12/A, Green Residency, 2nd floor, MG Road, near City Mall"
                    aria-invalid={!!addrErr.address}
                    value={addrForm.address}
                    onChange={(e) => {
                      setAddrForm((f) => ({ ...f, address: e.target.value }));
                      setAddrErr((x) => ({ ...x, address: "" }));
                    }}
                    onBlur={() => {
                      const n = addrForm.address.trim().length;
                      if (n > 0 && n <= ADDRESS_MIN_CHARS)
                        setAddrErr((x) => ({
                          ...x,
                          address: `Address should be more than ${ADDRESS_MIN_CHARS} characters (${ADDRESS_MIN_CHARS + 1 - n} more needed)`,
                        }));
                    }}
                  />
                  <div className="dd-checks" aria-live="polite">
                    {addrChecks.map((c) => (
                      <span
                        key={c.l}
                        className={`dd-check${c.ok ? " on" : ""}${c.opt ? " opt" : ""}`}
                      >
                        <span className="dd-check-dot">
                          {c.ok && <Check size={10} strokeWidth={3.5} />}
                        </span>
                        {c.l}
                        {c.opt && !c.ok ? " (helps)" : ""}
                      </span>
                    ))}
                  </div>
                  {addrErr.address && (
                    <span className="od-field-err">{addrErr.address}</span>
                  )}
                  <AreaChips
                    address={addrForm.address}
                    city={addrForm.city}
                    pincode={addrForm.pincode}
                    areas={addrAreas}
                    pinAddr={addrPinAddr}
                    onAdd={(t) => {
                      setAddrForm((f) => ({ ...f, address: appendAddrPart(f.address, t) }));
                      setAddrErr((x) => ({ ...x, address: "" }));
                    }}
                  />
                  <div className="od-field-row3">
                    <div>
                      <label className="od-field-lbl" htmlFor="od-addr-pin">
                        Pincode
                      </label>
                      <input
                        id="od-addr-pin"
                        className={`od-field-input${addrErr.pincode ? " err" : ""}`}
                        inputMode="numeric"
                        autoComplete="postal-code"
                        maxLength={6}
                        value={addrForm.pincode}
                        onChange={(e) => {
                          setAddrForm((f) => ({
                            ...f,
                            pincode: e.target.value
                              .replace(/\D/g, "")
                              .slice(0, 6),
                          }));
                          setAddrErr((x) => ({ ...x, pincode: "" }));
                        }}
                      />
                    </div>
                    <div>
                      <label className="od-field-lbl" htmlFor="od-addr-city">
                        City
                      </label>
                      <input
                        id="od-addr-city"
                        className={`od-field-input${addrErr.city ? " err" : ""}${addrLocAuto ? " od-locked" : ""}`}
                        autoComplete="address-level2"
                        readOnly={addrLocAuto}
                        placeholder={addrLooking ? "Finding…" : "City"}
                        value={addrForm.city}
                        onChange={(e) => {
                          setAddrForm((f) => ({ ...f, city: e.target.value }));
                          setAddrErr((x) => ({ ...x, city: "" }));
                        }}
                      />
                    </div>
                    <div>
                      <label className="od-field-lbl" htmlFor="od-addr-state">
                        State
                      </label>
                      <input
                        id="od-addr-state"
                        className={`od-field-input${addrErr.state ? " err" : ""}${addrLocAuto ? " od-locked" : ""}`}
                        autoComplete="address-level1"
                        readOnly={addrLocAuto}
                        placeholder={addrLooking ? "Finding…" : "State"}
                        value={addrForm.state}
                        onChange={(e) => {
                          setAddrForm((f) => ({ ...f, state: e.target.value }));
                          setAddrErr((x) => ({ ...x, state: "" }));
                        }}
                      />
                    </div>
                  </div>
                  {(addrErr.city || addrErr.state || addrErr.pincode) ? (
                    <span className="od-field-err">
                      {addrErr.city || addrErr.state || addrErr.pincode}
                    </span>
                  ) : addrLocAuto ? (
                    <span className="od-field-note">
                      City &amp; state are filled from your pincode.
                    </span>
                  ) : null}
                  <MapPinField
                    pinned={!!addrGeo}
                    onOpen={() => setAddrMapOpen(true)}
                    onClear={() => setAddrGeo(null)}
                  />
                  <AddrTypeChips
                    value={addrForm.addrType || ""}
                    onChange={(v) => setAddrForm((f) => ({ ...f, addrType: v }))}
                  />
                  <MapPinPicker
                    open={addrMapOpen}
                    initial={addrGeo}
                    searchQuery={[addrForm.pincode, addrForm.city, addrForm.state, "India"]
                      .filter(Boolean)
                      .join(", ")}
                    onClose={() => setAddrMapOpen(false)}
                    onConfirm={(pos) => {
                      setAddrGeo(pos);
                      setAddrMapOpen(false);
                    }}
                  />
                </section>

                <section className="od-addr-sec">
                  <h3 className="od-addr-sec-title">
                    <Phone size={14} /> Contact
                  </h3>
                  <span className="od-field-lbl">Receiver number</span>
                  <div className={`od-field-prefix${addrErr.recvPhone ? " err" : ""}${addrForm.recvSame !== false ? " is-same" : ""}`}>
                    <span aria-hidden="true">+91</span>
                    <input
                      id="od-recv-input"
                      className="od-field-input"
                      inputMode="tel"
                      autoComplete="off"
                      maxLength={10}
                      placeholder="Receiver's 10-digit mobile"
                      readOnly={addrForm.recvSame !== false}
                      value={
                        addrForm.recvSame !== false
                          ? String(order["Phone Number"] || number).replace(/\D/g, "").slice(-10)
                          : addrForm.recvPhone || ""
                      }
                      onChange={(e) => {
                        setAddrForm((f) => ({
                          ...f,
                          recvPhone: e.target.value.replace(/\D/g, "").slice(0, 10),
                        }));
                        setAddrErr((x) => ({ ...x, recvPhone: "" }));
                      }}
                    />
                  </div>
                  <label className="od-recv-same">
                    <input
                      type="checkbox"
                      checked={addrForm.recvSame !== false}
                      onChange={(e) => {
                        const on = e.target.checked;
                        setAddrForm((f) => ({ ...f, recvSame: on }));
                        setAddrErr((x) => ({ ...x, recvPhone: "" }));
                        if (!on) setTimeout(() => document.getElementById("od-recv-input")?.focus(), 60);
                      }}
                    />
                    Same as login number
                  </label>
                  {addrErr.recvPhone ? (
                    <span className="od-field-err">{addrErr.recvPhone}</span>
                  ) : (
                    <span className="od-field-note">
                      The person receiving the parcel gets the delivery call on this number.
                    </span>
                  )}
                  <label className="od-field-lbl" htmlFor="od-alt-input" style={{ marginTop: 12 }}>
                    Alternate number <span>(optional)</span>
                  </label>
                  <div
                    className={`od-field-prefix${addrErr.altPhone ? " err" : ""}`}
                  >
                    <span aria-hidden="true">+91</span>
                    <input
                      id="od-alt-input"
                      className="od-field-input"
                      inputMode="tel"
                      autoComplete="tel-national"
                      maxLength={10}
                      placeholder="If we can't reach you"
                      value={addrForm.altPhone || ""}
                      onChange={(e) => {
                        setAddrForm((f) => ({
                          ...f,
                          altPhone: e.target.value
                            .replace(/\D/g, "")
                            .slice(0, 10),
                        }));
                        setAddrErr((x) => ({ ...x, altPhone: "" }));
                      }}
                    />
                  </div>
                  {addrErr.altPhone ? (
                    <span className="od-field-err">{addrErr.altPhone}</span>
                  ) : (
                    <span className="od-field-note">
                      The courier calls this if your main number is busy.
                    </span>
                  )}
                  <label className="od-field-lbl" htmlFor="od-addr-email">
                    Email <span>(optional)</span>
                  </label>
                  <input
                    id="od-addr-email"
                    className={`od-field-input${addrErr.email ? " err" : ""}`}
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    autoCapitalize="off"
                    autoCorrect="off"
                    placeholder="you@example.com"
                    value={addrForm.email || ""}
                    onChange={(e) => {
                      setAddrForm((f) => ({ ...f, email: e.target.value }));
                      setAddrErr((x) => ({ ...x, email: "" }));
                    }}
                  />
                  {addrErr.email ? (
                    <span className="od-field-err">{addrErr.email}</span>
                  ) : (
                    <span className="od-field-note">
                      For order updates only — no spam.
                    </span>
                  )}
                </section>
              </div>

              <div className="od-addr-foot">
                <p className="od-addr-foot-note">
                  <Info size={13} /> We&apos;ll update your order and open
                  WhatsApp so our team ships to the new details.
                </p>
                <button
                  type="button"
                  className="od-rate-submit"
                  onClick={saveAddr}
                  disabled={addrSaving}
                >
                  {addrSaving ? (
                    <>
                      <Loader2 size={16} className="lb-spinner" /> Saving…
                    </>
                  ) : (
                    <>
                      <FaWhatsapp size={17} /> Save &amp; notify on WhatsApp
                    </>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add-note slide-up sheet */}
      <AnimatePresence>
        {showNoteSheet && (
          <motion.div
            className="bill-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !noteSaving && setShowNoteSheet(false)}
            style={{ maxWidth: "980px", margin: "0 auto" }}
          >
            <motion.div
              className="bill-modal od-sheet"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bill-header">
                <span className="weight-600 font-16 flex items-center gap-8">
                  <Pencil size={16} /> Note for this order
                </span>
                <button
                  type="button"
                  className="od-sheet-x"
                  aria-label="Close"
                  onClick={() => !noteSaving && setShowNoteSheet(false)}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="od-sheet-body">
                <textarea
                  className="od-note-input"
                  rows={4}
                  placeholder="e.g. Please call before delivery, leave with the guard…"
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  autoFocus
                />
                <button
                  type="button"
                  className="od-track-btn"
                  onClick={async () => {
                    await saveNote();
                    setShowNoteSheet(false);
                  }}
                  disabled={noteSaving}
                >
                  {noteSaving ? "Saving…" : "Save note"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Add-email slide-up sheet — same drawer UI as the note/number sheets. */}
      <AnimatePresence>
        {showEmailSheet && (
          <motion.div
            className="bill-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !emailSaving && setShowEmailSheet(false)}
            style={{ maxWidth: "980px", margin: "0 auto" }}
          >
            <motion.div
              className="bill-modal od-sheet"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bill-header">
                <span className="weight-600 font-16 flex items-center gap-8">
                  <Mail size={16} /> Add your email
                </span>
                <button
                  type="button"
                  className="od-sheet-x"
                  aria-label="Close"
                  onClick={() => !emailSaving && setShowEmailSheet(false)}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="od-sheet-body">
                <p className="od-sheet-hint">
                  We&apos;ll send your order confirmation, invoice and delivery
                  updates here.
                </p>
                <input
                  type="email"
                  inputMode="email"
                  className="od-note-input"
                  placeholder="you@example.com"
                  value={emailDraft}
                  onChange={(e) => setEmailDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !emailSaving) saveEmail();
                  }}
                  autoFocus
                />
                <button
                  type="button"
                  className="od-track-btn"
                  onClick={saveEmail}
                  disabled={emailSaving}
                >
                  {emailSaving ? "Saving…" : "Save email"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Rate-us slide-up sheet */}
      <AnimatePresence>
        {showRateSheet && (
          <motion.div
            className="bill-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !revBusy && setShowRateSheet(false)}
            style={{ maxWidth: "980px", margin: "0 auto" }}
          >
            <motion.div
              className="bill-modal od-rate-sheet"
              role="dialog"
              aria-modal="true"
              aria-labelledby="od-rate-title"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bill-header">
                <span
                  id="od-rate-title"
                  className="weight-600 font-16 flex items-center gap-8"
                >
                  <Star size={16} /> Rate your experience
                </span>
                <button
                  type="button"
                  className="od-sheet-x"
                  aria-label="Close"
                  onClick={() => !revBusy && setShowRateSheet(false)}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="od-sheet-body">
                {revDone ? (
                  <div className="od-rate-done">
                    <span className="od-rate-done-ic">
                      <Check size={26} strokeWidth={3} />
                    </span>
                    <strong>Thanks for the review! 🙏</strong>
                    <p>
                      Your feedback helps other readers trust TheBookX
                      {delivered ? " — ₹10 is on its way to your wallet." : "."}
                    </p>
                    <button
                      type="button"
                      className="od-rate-submit"
                      onClick={() => setShowRateSheet(false)}
                    >
                      Done
                    </button>
                  </div>
                ) : (
                  <>
                    {/* What they're rating — the order's books. */}
                    <div className="od-rate-order">
                      <span className="od-rate-covers">
                        <span className="od-rate-cover-ph">
                          <Package size={16} />
                        </span>
                      </span>
                      <span className="od-rate-order-txt">
                        <strong>How was your order?</strong>
                        <span>
                          {books[0]?.name || orderId}
                          {books.length > 1 ? ` & ${books.length - 1} more` : ""}
                        </span>
                      </span>
                      {delivered && (
                        <span className="od-rate-reward">+₹10</span>
                      )}
                    </div>

                    <div
                      className="od-rate-stars"
                      role="radiogroup"
                      aria-label="Your rating"
                      onMouseLeave={() => setRevHover(0)}
                    >
                      {[1, 2, 3, 4, 5].map((n) => {
                        const on = (revHover || revRating) >= n;
                        return (
                          <button
                            key={n}
                            type="button"
                            role="radio"
                            aria-checked={revRating === n}
                            className={`od-rate-star${on ? " on" : ""}`}
                            aria-label={`${n} star${n > 1 ? "s" : ""}`}
                            onMouseEnter={() => setRevHover(n)}
                            onClick={() => {
                              setRevRating(n);
                              setRevErr("");
                            }}
                          >
                            <Star
                              size={36}
                              strokeWidth={1.6}
                              fill={on ? "currentColor" : "none"}
                            />
                          </button>
                        );
                      })}
                    </div>
                    <p className="od-rate-mood" aria-live="polite">
                      {
                        [
                          "Tap a star to rate",
                          "Poor 😞",
                          "Could be better 😐",
                          "Good 🙂",
                          "Great 😄",
                          "Loved it! 😍",
                        ][revHover || revRating]
                      }
                    </p>

                    <div className="od-rate-tags">
                      {(revRating && revRating <= 3
                        ? [
                            "Delivery was slow",
                            "Packaging issue",
                            "Book condition",
                            "Wrong item",
                            "Support",
                          ]
                        : [
                            "Fast delivery",
                            "Great packaging",
                            "Good price",
                            "Book quality",
                            "Helpful support",
                          ]
                      ).map((t) => {
                        const sel = revTags.includes(t);
                        return (
                          <button
                            key={t}
                            type="button"
                            className={`od-rate-tag${sel ? " on" : ""}`}
                            aria-pressed={sel}
                            onClick={() => {
                              setRevTags((ts) =>
                                sel ? ts.filter((x) => x !== t) : [...ts, t],
                              );
                              setRevErr("");
                            }}
                          >
                            {sel && <Check size={12} strokeWidth={3} />}
                            {t}
                          </button>
                        );
                      })}
                    </div>

                    <label className="od-rate-lbl" htmlFor="od-rate-text">
                      Tell us more <span>(optional)</span>
                    </label>
                    <textarea
                      id="od-rate-text"
                      className="od-rate-input"
                      rows={3}
                      maxLength={500}
                      placeholder="What did you love? What can we do better?"
                      value={revText}
                      onChange={(e) => {
                        setRevText(e.target.value);
                        setRevErr("");
                      }}
                    />
                    <span className="od-rate-count">{revText.length}/500</span>
                    {revErr && (
                      <span className="od-review-err" role="alert">
                        {revErr}
                      </span>
                    )}
                    <button
                      type="button"
                      className="od-rate-submit"
                      onClick={submitOrderReview}
                      disabled={revBusy || !revRating}
                    >
                      {revBusy ? (
                        <>
                          <Loader2 size={16} className="lb-spinner" />{" "}
                          Submitting…
                        </>
                      ) : (
                        "Submit review"
                      )}
                    </button>
                  </>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Refer & win slide-up sheet */}
      <AnimatePresence>
        {showReferSheet && (
          <motion.div
            className="bill-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowReferSheet(false)}
            style={{ maxWidth: "980px", margin: "0 auto" }}
          >
            <motion.div
              className="bill-modal od-sheet"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.3, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bill-header">
                <span className="weight-600 font-16 flex items-center gap-8">
                  <Gift size={16} /> Refer &amp; win ₹50
                </span>
                <button
                  type="button"
                  className="od-sheet-x"
                  aria-label="Close"
                  onClick={() => setShowReferSheet(false)}
                >
                  <X size={16} />
                </button>
              </div>
              <div className="od-sheet-body od-sheet-body--refer">
                <ReferAndEarn
                  phone={String(order["Phone Number"] || number)}
                />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating dock (bottom-right, like the home page): WhatsApp help
          (opens the same "How can we help?" sheet as the header) + community. */}
      <div className="od-fabs">
        <span className="od-fabs-tip" aria-hidden="true">
          <FaWhatsapp size={16} />
          <span>
            Need help with this order?
            <small>Tap to chat with us on WhatsApp</small>
          </span>
        </span>
        <button
          type="button"
          className="od-fab-wa"
          onClick={() => setShowSupport(true)}
          aria-label="Get help with this order on WhatsApp"
        >
          <FaWhatsapp size={22} />
        </button>
        <CommunityJoin variant="icon" className="od-fab-comm" />
      </div>
      <PwaInstallPromo variant="bar" />

      {/* Gift reveal — surprise message popup with confetti (from a scanned QR) */}
      <AnimatePresence>
        {giftOpen && (
          <motion.div
            className="gift-reveal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setGiftOpen(false)}
          >
            <span className="gift-reveal-confetti" aria-hidden="true">
              {Array.from({ length: 36 }).map((_, i) => (
                <span key={i} className={`grc grc-${i % 12}`} />
              ))}
            </span>
            <motion.div
              className="gift-reveal-card"
              initial={{ scale: 0.8, y: 30, opacity: 0 }}
              animate={{ scale: 1, y: 0, opacity: 1 }}
              exit={{ scale: 0.9, y: 20, opacity: 0 }}
              transition={{ type: "spring", stiffness: 220, damping: 20 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="gift-reveal-x"
                onClick={() => setGiftOpen(false)}
                aria-label="Close"
              >
                <X size={18} />
              </button>
              <div className="gift-reveal-emoji">🎁</div>
              <div className="gift-reveal-kicker">A surprise for you</div>
              <p className="gift-reveal-msg">{giftMsg}</p>
              <div className="gift-reveal-foot">
                With love, from TheBookX 💛
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  );
}
