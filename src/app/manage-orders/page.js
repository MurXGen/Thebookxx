// app/manage-orders/page.js
"use client";

import { orderPhones as phonesOfOrder, safePackOf, resellOf } from "@/utils/orderPhones";
import dynamic from "next/dynamic";
import { estimatePostage, fmtRs, RATES_EFFECTIVE } from "@/utils/indiaPostRates";
import { personAgeOf } from "@/components/manage-orders/AgeGroupsCard";
import { LiveNum } from "@/components/manage-orders/HomeHero";
import { hourSlots, useCenterNow } from "@/components/manage-orders/centerNow";
import { CustomersTab, FulfilmentTab, ProductsTab, SalesTab, TodoNow } from "@/components/manage-orders/HomeTabs";
// The "To do now" box on Home. Hidden for now (28 Dec 2026): set to true to show it.
const SHOW_TODO_NOW = false;
// Every page and pop-up that loads on demand, so they can be fetched quietly
// once the orders are on screen and then open at once.
const LATER = [];
// After a deploy, an open tab asks for page files that no longer exist and the
// panel would sit on "Loading…" for ever — reload once to pick up the new build.
const withReload = (load) => {
  LATER.push(load);
  return () => load().catch((err) => {
    try {
      const last = Number(sessionStorage.getItem("mo_chunk_reload") || 0);
      if (Date.now() - last > 60000) {
        sessionStorage.setItem("mo_chunk_reload", String(Date.now()));
        window.location.reload();
        return new Promise(() => {});
      }
    } catch {}
    throw err;
  });
};
// Visitors (abandoned-cart analytics) loads only when its tab is opened.
const VisitorsPanel = dynamic(
  withReload(() => import("@/components/manage-orders/VisitorsPanel")),
  { ssr: false, loading: () => <PageLoader /> },
);
const SettingsList = dynamic(
  withReload(() => import("@/components/manage-orders/SettingsList")),
  { ssr: false, loading: () => <PageLoader /> },
);
const CustomersPanel = dynamic(
  withReload(() => import("@/components/manage-orders/CustomersPanel")),
  { ssr: false, loading: () => <PageLoader /> },
);
const CartsPanel = dynamic(
  withReload(() => import("@/components/manage-orders/CartsPanel")),
  { ssr: false, loading: () => <PageLoader /> },
);
const RewardsPanel = dynamic(
  withReload(() => import("@/components/manage-orders/RewardsPanel")),
  { ssr: false, loading: () => <PageLoader /> },
);
const TeamNotes = dynamic(
  withReload(() => import("@/components/manage-orders/TeamNotes")),
  { ssr: false, loading: () => <PageLoader /> },
);
const ProductLink = dynamic(
  withReload(() => import("@/components/manage-orders/ShareTools").then((m) => m.ProductLink)),
  { ssr: false, loading: () => <PageLoader /> },
);
const UtmLinks = dynamic(
  withReload(() => import("@/components/manage-orders/ShareTools").then((m) => m.UtmLinks)),
  { ssr: false, loading: () => <PageLoader /> },
);
const PostBookingsPanel = dynamic(
  withReload(() => import("@/components/manage-orders/PostBookingsPanel")),
  { ssr: false, loading: () => <PageLoader /> },
);
const CollectionsPanel = dynamic(
  withReload(() => import("@/components/manage-orders/CollectionsPanel")),
  { ssr: false, loading: () => <PageLoader /> },
);
const CustomerLookup = dynamic(
  withReload(() => import("@/components/manage-orders/CustomerLookup")),
  { ssr: false, loading: () => <PageLoader /> },
);
const DispatchSwipe = dynamic(
  withReload(() => import("@/components/manage-orders/DispatchSwipe")),
  { ssr: false, loading: () => <PageLoader /> },
);
const OrdersInsights = dynamic(
  withReload(() => import("@/components/manage-orders/OrdersInsights")),
  { ssr: false, loading: () => <PageLoader /> },
);
const OrdersSwipe = dynamic(
  withReload(() => import("@/components/manage-orders/OrdersSwipe")),
  { ssr: false, loading: () => <PageLoader /> },
);
const MergeIpFiles = dynamic(
  withReload(() => import("@/components/manage-orders/MergeIpFiles")),
  { ssr: false },
);
const ScanOrders = dynamic(
  withReload(() => import("@/components/manage-orders/ScanOrders")),
  { ssr: false },
);
const BarcodeScanner = dynamic(
  withReload(() => import("@/components/UI/BarcodeScanner")),
  { ssr: false },
);
const ParcelUpdatesPanel = dynamic(
  withReload(() => import("@/components/manage-orders/ParcelUpdatesPanel")),
  { ssr: false, loading: () => <PageLoader /> },
);
const DispatchPage = dynamic(
  withReload(() => import("@/components/manage-orders/pages/DispatchPage")),
  { ssr: false, loading: () => <PageLoader /> },
);
const TrackPages = dynamic(
  withReload(() => import("@/components/manage-orders/pages/TrackPages")),
  { ssr: false, loading: () => <PageLoader /> },
);
const ConfirmPage = dynamic(
  withReload(() => import("@/components/manage-orders/pages/ConfirmPage")),
  { ssr: false, loading: () => <PageLoader /> },
);
const BatchPage = dynamic(
  withReload(() => import("@/components/manage-orders/pages/BatchPage")),
  { ssr: false, loading: () => <PageLoader /> },
);
const DayInsights = dynamic(
  withReload(() => import("@/components/manage-orders/pages/DayInsights")),
  { ssr: false },
);
const FilterSheet = dynamic(
  withReload(() => import("@/components/manage-orders/pages/FilterSheet")),
  { ssr: false },
);
const OrdersBulkSheet = dynamic(
  withReload(() => import("@/components/manage-orders/pages/OrdersBulkSheet")),
  { ssr: false },
);
const ReplaceBookSheet = dynamic(
  withReload(() => import("@/components/manage-orders/pages/ReplaceBookSheet")),
  { ssr: false },
);
const AddBookSheet = dynamic(
  withReload(() => import("@/components/manage-orders/pages/AddBookSheet")),
  { ssr: false },
);
const RemoveBookSheet = dynamic(
  withReload(() => import("@/components/manage-orders/pages/RemoveBookSheet")),
  { ssr: false },
);
const OrderBooksSheet = dynamic(
  withReload(() => import("@/components/manage-orders/pages/OrderBooksSheet")),
  { ssr: false },
);
const EmailSheet = dynamic(
  withReload(() => import("@/components/manage-orders/pages/EmailSheet")),
  { ssr: false },
);
const MessageSheet = dynamic(
  withReload(() => import("@/components/manage-orders/pages/MessageSheet")),
  { ssr: false },
);
const CoversSheet = dynamic(
  withReload(() => import("@/components/manage-orders/pages/CoversSheet")),
  { ssr: false },
);
const IpBulkSheet = dynamic(
  withReload(() => import("@/components/manage-orders/pages/IpBulkSheet")),
  { ssr: false },
);
const MergeOrdersSheet = dynamic(
  withReload(() => import("@/components/manage-orders/pages/MergeOrdersSheet")),
  { ssr: false },
);
const FutureOrdersSheet = dynamic(
  withReload(() => import("@/components/manage-orders/pages/FutureOrdersSheet")),
  { ssr: false },
);
const BulkMessagesSheet = dynamic(
  withReload(() => import("@/components/manage-orders/pages/BulkMessagesSheet")),
  { ssr: false },
);
const EditOrderSheet = dynamic(
  withReload(() => import("@/components/manage-orders/pages/EditOrderSheet")),
  { ssr: false },
);
const RefundBooksSheet = dynamic(
  withReload(() => import("@/components/manage-orders/pages/RefundBooksSheet")),
  { ssr: false },
);
const PasteOrder = dynamic(
  withReload(() => import("@/components/manage-orders/AddOrder")),
  { ssr: false },
);
import {
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
  useLayoutEffect,
  Fragment,
  createContext,
  useContext,
} from "react";
import { createPortal } from "react-dom";
import {
  Search,
  Download,
  History,
  UploadCloud,
  Camera,
  Plus,
  Minus,
  RotateCcw,
  PackageCheck,
  Edit,
  X,
  ChevronRight,
  ChevronLeft,
  ArrowRight,
  SlidersHorizontal,
  RefreshCw,
  Truck,
  Package,
  IndianRupee,
  Calendar,
  MapPin,
  AlertCircle,
  User,
  Copy,
  Check,
  CheckCircle,
  Clock,
  Gift,
  ShieldCheck,
  ArrowLeft,
  Trash2,
  ExternalLink,
  Route,
  ShoppingBag,
  ChevronDown,
  ChevronUp,
  Phone,
  TrendingUp,
  TrendingDown,
  BarChart3,
  CalendarDays,
  Trophy,
  Activity,
  MessageCircle,
  StickyNote,
  Send,
  LayoutGrid,
  List,
  CheckSquare,
  Maximize2,
  AlertTriangle,
  Wallet,
  Pin,
  Mail,
  MailCheck,
  MoreVertical,
  CalendarClock,
  Calculator,
  Delete,
  Moon,
  Sun,
  Users,
  LayoutDashboard,
  Radar,
  Timer,
  Printer,
  ListPlus,
  ListChecks,
  Zap,
  ArrowUp,
  Play,
  Pause,
  BookOpen,
  Settings,
  ClipboardCheck,
  Layers,
  Bookmark,
  ScanLine,
  Receipt,
  Star,
} from "lucide-react";
import { copyNow } from "@/components/manage-orders/CopyIds";
import Loader2, { PageLoader } from "@/components/manage-orders/LineLoader";
import { AdminBottomNav, AdminRail, FindButton, OfflineNote } from "@/components/manage-orders/AdminFrame";
import "@/components/manage-orders/OrderCard.css";
import "@/components/manage-orders/Dispatch.css";
import QuickFind, { notePage } from "@/components/manage-orders/QuickFind";
import { FaWhatsapp } from "react-icons/fa";
import { smsStatuses } from "@/utils/smsStatus";
import {
  motion,
  AnimatePresence,
  useScroll,
  useSpring,
  useTransform,
  useInView,
} from "framer-motion";
import BookCoverImg from "@/components/BookCoverImg";
import AdminSheet, { AskHost, ask } from "@/components/manage-orders/AdminSheet";
import StatusLogPanel, { StatusHistoryButton, StatusHistorySheet } from "@/components/manage-orders/StatusLogPanel";
import NotesPanel, { useAdminNotes } from "@/components/manage-orders/NotesPanel";
import { recordStatusChange } from "@/components/manage-orders/statusLog";
import { applyWalletVoids, parseWalletVoid } from "@/utils/walletLedger";
import { books as ALL_BOOKS } from "@/utils/book";
import { parseAddonsField, encodeAddonsField } from "@/utils/addonsField";
import {
  isGiftOrder,
  cleanNote,
  giftMessageFor,
  giftLink,
} from "@/utils/giftOrder";
import { getBookCost } from "@/data/bookCosts";
import { creditWalletReward, appendWalletTx, fetchWalletBalance } from "@/utils/googleFormOrder";
import WalletModal, { postWalletRow } from "@/components/manage-orders/WalletModal";
import { parseSheetTime } from "@/lib/sheetTime";
import RefundSheet, { refundDue } from "@/components/manage-orders/RefundSheet";
import WalletUseSheet, { walletBill, readWalletBalance } from "@/components/manage-orders/WalletUse";
import { showToast } from "@/context/ToastContext";
import { ADMIN_CODE_KEY } from "@/lib/adminCode";
import { thunderCity, thunderFee,  } from "@/lib/thunderDelivery";
import { cachedText, cacheMinutes, setCacheMinutes, invalidateCache, CACHE_OPTIONS } from "@/utils/moCache";
import {
  REFUND_IN_PROCESS,
  REFUND_DONE,
  isRefundInProcess,
  isRefundDone,
  isRefundStatus,
} from "@/lib/refundStatus";
import { fmtTs } from "@/lib/sheetTime";
import { loadPrintFontWhenIdle } from "@/lib/printFont";
import {
  orderEmailFromRow,
  sendOrderStatusEmail,
  reviewBooksFor,
} from "@/utils/orderEmail";
import {
  FREE_DELIVERY_BASE_AT,
  FREE_DELIVERY_OFFER_AT,
  BELOW_FREE_FEE,
  expressReplacesStandard,
  getDeliveryCharge,
  isCareFeeBand,
} from "@/utils/cartOffers";
import { trackingUrl } from "@/utils/trackingLink";
import { DELIVERY_DATE_COL, orderArrival, parseDeliveryDate } from "@/lib/deliveryEta";
import HoldReasonSheet from "@/components/manage-orders/HoldReasonSheet";
import { HOLD_REASON_COL, holdNoteOf, holdReasonOf } from "@/lib/holdReasons";
import DeliveryDateSheet, { currentDelivery, fmtIstDay } from "@/components/manage-orders/DeliveryDateSheet";
import {
  TP_KEY,
  trustpilotText,
  isDeliveredOrder,
  phone10Of,
  splitForReview,
  loadAsked,
  saveAsked,
  rememberHandoff,
  takeHandoffPhones,
} from "@/utils/trustpilotAsk";
import { goOrder, goOrders, GO_REVIEW } from "@/lib/goLinks";
import {
  classifyOrderProduct,
  productFromTracking,
  SPEED_MAX_GRAMS,
  buildPreviewRow,
  downloadIpWorkbook,
  downloadIpWorkbookV2,
  buildIpWorkbookBlob,
  parseIpWorkbookFile,
  parseTrackingStatusFile,
  parseBookedTrackingFile,
  parseBookingReportFile,
  parseWeightsFile,
  loadSender,
  saveSender,
  validateRow,
  estimateWeight,
  codNetFor,
} from "@/utils/indiaPostBulk";
import {
  isNotifyOn,
  enableNotify,
  setNotifyOff,
  notifyPermission,
  showAdminNotification,
  newOrderIds,
  newNoteIds,
  notesReminderDue,
  markNotesReminded,
  ensureServerPush,
} from "./adminNotify";

// The label and form drawing code is large and only needed for a download.
const drawForms = () => import("@/utils/shippingForms");
LATER.push(drawForms);
const downloadCombinedFormsPNGs = async (...a) => (await drawForms()).downloadCombinedFormsPNGs(...a);
const downloadCombinedFormsPDF = async (...a) => (await drawForms()).downloadCombinedFormsPDF(...a);
const downloadAddressLabelsPNGs = async (...a) => (await drawForms()).downloadAddressLabelsPNGs(...a);
const downloadAddressLabelsPDF = async (...a) => (await drawForms()).downloadAddressLabelsPDF(...a);
const downloadDecoratedAddressLabelsPDF = async (...a) => (await drawForms()).downloadDecoratedAddressLabelsPDF(...a);
const downloadGiftLabelsPDF = async (...a) => (await drawForms()).downloadGiftLabelsPDF(...a);
const downloadLabelGridPDF = async (...a) => (await drawForms()).downloadLabelGridPDF(...a);
const downloadGiftNotesPDF = async (...a) => (await drawForms()).downloadGiftNotesPDF(...a);

// ---- Tiny PDF writer: each page is one JPEG (from a canvas) ----
// No PDF library needed: a page is a full-bleed DCT image, sized in points.
async function canvasesToPdfBlob(canvases, pageW = 595) {
  const enc = new TextEncoder();
  const chunks = [];
  let len = 0;
  const offsets = [];
  const push = (part) => {
    const b = typeof part === "string" ? enc.encode(part) : part;
    chunks.push(b);
    len += b.length;
  };
  const jpegs = [];
  for (const c of canvases) {
    // eslint-disable-next-line no-await-in-loop
    const blob = await new Promise((res) => c.toBlob(res, "image/jpeg", 0.9));
    // eslint-disable-next-line no-await-in-loop
    jpegs.push(new Uint8Array(await blob.arrayBuffer()));
  }
  const n = canvases.length;
  // Objects: 1 catalog, 2 pages, then per page: page, contents, image.
  const pageObj = (i) => 3 + i * 3;
  push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
  const obj = (num, body) => {
    offsets[num] = len;
    push(`${num} 0 obj\n`);
    body();
    push("\nendobj\n");
  };
  obj(1, () => push("<< /Type /Catalog /Pages 2 0 R >>"));
  obj(2, () =>
    push(
      `<< /Type /Pages /Count ${n} /Kids [${canvases
        .map((_, i) => `${pageObj(i)} 0 R`)
        .join(" ")}] >>`,
    ),
  );
  canvases.forEach((c, i) => {
    const w = pageW;
    const h = Math.round((c.height / c.width) * pageW * 100) / 100;
    const po = pageObj(i);
    obj(po, () =>
      push(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${po + 2} 0 R >> >> /Contents ${po + 1} 0 R >>`,
      ),
    );
    const cs = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`;
    obj(po + 1, () => push(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
    obj(po + 2, () => {
      push(
        `<< /Type /XObject /Subtype /Image /Width ${c.width} /Height ${c.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegs[i].length} >>\nstream\n`,
      );
      push(jpegs[i]);
      push("\nendstream");
    });
  });
  const total = 3 + n * 3;
  const xref = len;
  let x = `xref\n0 ${total}\n0000000000 65535 f \n`;
  for (let k = 1; k < total; k++) x += `${String(offsets[k]).padStart(10, "0")} 00000 n \n`;
  push(x);
  push(`trailer\n<< /Size ${total} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(chunks, { type: "application/pdf" });
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ---- Book cover lookup (order stores names; resolve to cover image) ----
const BOOK_IMAGE_BY_NAME = (() => {
  const map = {};
  (ALL_BOOKS || []).forEach((b) => {
    if (b?.name) map[String(b.name).trim().toLowerCase()] = b.image;
  });
  return map;
})();
const getBookImage = (name) =>
  BOOK_IMAGE_BY_NAME[
    String(name || "")
      .trim()
      .toLowerCase()
  ] || null;

// Extract order-id-like tokens (ORD…, TBX…, or any 2–4 letter prefix + 6+
// digits) from pasted text — works for comma/space/newline lists AND full
// shareable links (…?batch=ORD1,ORD2).
const extractOrderIds = (text) => {
  let str = String(text || "");
  // Decode pasted links first — %2C (comma) / + must become separators, else a
  // token like "…%2CTBX…" gets read as "CTBX…" and never matches an order.
  try {
    str = decodeURIComponent(str.replace(/\+/g, " "));
  } catch {
    /* malformed encoding — fall back to the raw text */
  }
  const m = str.match(/\b[A-Za-z]{2,4}\d{6,}\b/g) || [];
  return [...new Set(m.map((s) => s.trim().toUpperCase()))];
};

// ---- WhatsApp quick-message helpers ----
// Opens WhatsApp chat with the customer, pre-filled with a stage message.
const REVIEW_REASONS = ["Post not public", "Not our books", "Link not working", "Already rewarded", "Low quality or unclear"];
const openWhatsApp = (phone, text) => {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) {
    ask({ title: "No phone number on this order", yes: "OK", no: false });
    return;
  }
  const num = digits.length === 10 ? `91${digits}` : digits;
  const url = `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
  window.open(url, "_blank", "noopener,noreferrer");
};

// Collapse a redundant delivery-type value like "Standard Delivery (Standard
// Delivery)" — the checkout stores the label twice — into a single clean label.
const cleanDeliveryType = (raw) => {
  let s = String(raw || "").trim();
  if (!s) return "—";
  // "A (A)" or "A (a)" → "A"
  const m = s.match(/^(.*?)\s*\((.*?)\)\s*$/);
  if (m && m[1].trim().toLowerCase() === m[2].trim().toLowerCase()) {
    s = m[1].trim();
  }
  // "Standard Delivery Delivery" → "Standard Delivery"
  s = s.replace(/\b(\w+)\s+\1\b/gi, "$1");
  if (/thunder/i.test(s)) return thunderLabel(s);
  return s || "—";
};

// Thunder (India Post 24/48 Speed Post, metros only). Saved in "Delivery
// Type" as "Thunder 1-day · Faster Delivery (Speed Post · by Tue 25 Nov)".
const isThunderOrder = (o) => /thunder/i.test(String(o?.["Delivery Type"] ?? o ?? ""));
const thunderLabel = (raw) => {
  const s = String(raw || "");
  const d = (s.match(/thunder\s*(\d)-?day/i) || [])[1];
  const by = (s.match(/by\s+([A-Za-z]{3}\s+\d{1,2}\s+[A-Za-z]{3})/i) || [])[1];
  return `Thunder${d ? ` ${d}-day` : ""}${by ? ` · by ${by}` : ""}`;
};




// Speed Post or not: a booked tracking ID decides (E… Speed, C… Contractual);
// without one, the customer's Faster/Express choice does.
// Postage estimates for BOTH products (bulk contractual rates), with the one
// that applies highlighted. `p` = { grams, pincode, state, l, b, h }.
const estTip = (e) =>
  [
    `${e.productLabel} · ${e.zoneLabel} (${e.zoneWhy})`,
    `${e.slab}: ${fmtRs(e.base)} + 18% GST ${fmtRs(e.gst)} = ${fmtRs(e.total)}`,
    `Usually delivered in ${e.eta} after booking`,
    e.volumetricHigher
      ? `Size weight ${e.volumetricGrams} g is more than the ${e.grams} g gross — if billed by size it costs more`
      : "",
    `Gazette rates from ${RATES_EFFECTIVE}`,
  ]
    .filter(Boolean)
    .join("\n");
const postageBoth = (p, active, cls = "mo-est") => {
  const sp = estimatePostage({ ...p, product: "speed" });
  const ct = estimatePostage({ ...p, product: "contractual" });
  if (!sp || !ct) return null;
  const diff = Math.round((sp.total - ct.total) * 100) / 100;
  const chip = (e, key, label) => (
    <span className={`mo-est-opt${active === key ? " on" : ""}`} title={estTip(e)}>
      <i className="mo-est-dot" aria-hidden="true" />
      <span className="mo-est-name">
        {label}
        {active === key && <em>applies</em>}
      </span>
      <b className="mo-est-price">{fmtRs(e.total)}</b>
      <span className="mo-est-eta">{e.eta}</span>
    </span>
  );
  return (
    <span className={cls}>
      <span className="mo-est-opts">
        {chip(sp, "speed", "Speed Post")}
        {chip(ct, "contractual", "Contractual")}
      </span>
      <small className="mo-est-meta">
        incl. GST · {sp.zoneLabel}
        {diff > 0 ? ` · Speed costs ${fmtRs(diff)} more` : diff < 0 ? ` · Speed saves ${fmtRs(-diff)}` : ""}
        {sp.volumetricHigher ? " · size weight higher" : ""}
      </small>
    </span>
  );
};

const isSpeedShip = (order, tracking) => {
  const byTrk = productFromTracking(
    tracking ?? (order?.shippingId || order?.["Shipping ID"] || ""),
  );
  if (byTrk) return byTrk === "speed";
  return /faster|express/i.test(String(order?.["Delivery Type"] || ""));
};

const REVIEW_URL = GO_REVIEW;

// Polite "some books are out of stock" WhatsApp message listing the specific
// unpicked titles, offering a swap or refund.
const booksUnavailableMessage = (order, names) => {
  const nm = String(order["Customer Name"] || "").trim() || "there";
  const many = names.length > 1;
  const oid = order["Order ID"] || "";
  const ph10 = String(order["Phone Number"] || "")
    .replace(/\D/g, "")
    .slice(-10);
  const orderDetailUrl = goOrder(oid, ph10);
  return [
    `📦 *A quick update on your order*`,
    "",
    `Hi ${nm} 👋`,
    `The following ${many ? "titles are" : "title is"} *out of stock* right now:`,
    ...names.map((n) => `• ${n}`),
    "",
    "Reply with a *number* and we'll sort it instantly:",
    "1️⃣ *Swap* with a similar book",
    "2️⃣ Pick an *alternative* yourself",
    "3️⃣ Get our *recommendations*",
    "",
    "So sorry for the trouble 🙏",
    "",
    `━━━━━━━━━━━━━━`,
    `📦 *Order ID:* ${order["Order ID"] || "-"}`,
    `🔗 *Order:* ${orderDetailUrl}`,
    `\n— Team *TheBookX* 📚`,
  ].join("\n");
};

const waMessages = (order) => {
  const name = order?.["Customer Name"]
    ? String(order["Customer Name"]).trim()
    : "there";
  const orderId = order?.["Order ID"] || "";
  const tracking = String(
    order?.shippingId || order?.["Shipping ID"] || "",
  ).trim();
  const hi = `Hi ${name} 👋`;

  // Faster (express) orders arrive quicker than standard. Detect via the
  // Delivery Type column, or an India Post Speed-post tracking ID (starts "E").
  const isFaster = isSpeedShip(order, tracking);
  // Realistic India Post delivery window shown in the shipping messages.
  const setDate = parseDeliveryDate(order || {}); // a date we set wins over the usual window
  // The same date as the customer's order page; the days for the place without one.
  const arrival = orderArrival(order || {}, { express: isFaster });
  const etaWindow = setDate.ms ? `by ${fmtIstDay(setDate.ms)}` : arrival.by || `in ${arrival.days}`;

  // Review page link (appended to the delivered/review message).
  const reviewLine = `\n⭐ *Leave a review:* ${REVIEW_URL}`;

  // Book lines + grand total for the "Pay online (prepaid)" message.
  const parsedBooks = Array.isArray(order?.parsedBooks) ? order.parsedBooks : [];
  const bookLines = parsedBooks
    .map((b) => {
      const qty = b.quantity > 1 ? ` ×${b.quantity}` : "";
      const lineTotal = b.total || b.price * (b.quantity || 1);
      return `• ${b.name}${qty}${lineTotal ? ` — ₹${lineTotal}` : ""}`;
    })
    .join("\n");
  const grandTotal =
    Number(
      String(
        order?.["Total Amount"] ?? order?.revenue ?? order?.amount ?? "",
      ).replace(/[^\d.]/g, ""),
    ) || parsedBooks.reduce((s, b) => s + (b.total || b.price * (b.quantity || 1) || 0), 0);

  // COD collect-at-door amount for the Out-for-delivery message. For COD / ₹99-
  // advance orders the customer pays the balance at the door (the COD fee is
  // already in the bill; nothing extra). Prepaid online orders have nothing to collect.
  const advancePaidFlag = /^\s*yes/i.test(String(order?.["Advance Paid"] || ""));
  const isCodOrder =
    /cash on delivery|\bcod\b/i.test(String(order?.["Payment Type"] || "")) ||
    advancePaidFlag;
  const codCollectBase = (() => {
    const col = Number(
      String(order?.["COD Collectible"] ?? "").replace(/[^\d.]/g, ""),
    );
    if (Number.isFinite(col) && col > 0) return col;
    const adv = advancePaidFlag
      ? Number(String(order?.["Advance Amount"] ?? "").replace(/[^\d.]/g, "")) ||
        99
      : 0;
    return Math.max(0, grandTotal - adv);
  })();
  const codPayAtDoor = Math.round(codCollectBase); // no extra % on top of the COD fee

  // Link block appended below every message: a divider, the customer's order
  // detail page link, their profile link, the tracking ID and the India Post
  // tracking link (tracking lines only when a tracking ID exists).
  const phone10 = String(order?.["Phone Number"] || "")
    .replace(/\D/g, "")
    .slice(-10);
  const orderDetailUrl = goOrder(orderId, phone10);
  const linkBlock =
    `\n\n━━━━━━━━━━━━━━` +
    (orderId ? `\n📦 *Order ID:* ${orderId}` : "") +
    `\n🔗 *Order:* ${orderDetailUrl}` +
    `\n👤 *All orders:* ${goOrders(phone10)}` +
    (tracking
      ? `\n🚚 *Tracking ID:* ${tracking}\n📍 *Track live:* ${trackingUrl(tracking)}`
      : "") +
    `\n\n— Team *TheBookX* 📚`;

  // Minimal link block for the Out-for-delivery message: only the Order ID +
  // order link (no tracking ID, India Post, or profile links).
  const minimalBlock =
    `\n\n━━━━━━━━━━━━━━` +
    (orderId ? `\n📦 *Order ID:* ${orderId}` : "") +
    `\n🔗 *Order:* ${orderDetailUrl}` +
    `\n\n— Team *TheBookX* 📚`;

  // Every message opens with an emoji *stage headline*, a short crisp note,
  // then (where relevant) the post-office warning and the link block below.
  return [
    {
      key: "confirm",
      label: "Confirm order",
      text: `✅ *Confirm your order*\n\n${hi}\nReply *YES* to confirm and we'll pack & ship right away. 📚${linkBlock}`,
    },
    {
      key: "askemail",
      label: "Ask for email",
      text:
        `📧 *Share your email for order updates*\n\n${hi}\n` +
        `We'd love to send your order updates, tracking link and bill on email too. ` +
        `Just reply here with your *email address* and we'll add it to your order. ✉️${minimalBlock}`,
    },
    {
      key: "payonline",
      label: "Pay online (prepaid)",
      text:
        `💳 *Pay online to confirm*\n\n${hi}\n` +
        `The book(s) below are available on *prepaid only — not available for Cash on Delivery*. Please pay online to confirm and we'll ship right away. 📚\n\n` +
        (bookLines ? `${bookLines}\n\n` : "") +
        `*Total to pay: ₹${grandTotal}*\n\n` +
        `Pay securely here 👉 ${orderDetailUrl}` +
        linkBlock,
    },
    {
      key: "paynotreceived",
      label: "Payment not received",
      text:
        `⚠️ *Payment not received*\n\n${hi}\n` +
        `Your order currently shows as *paid*, but we haven't actually received the payment — so your order is *not confirmed* yet.\n\n` +
        `Please complete the payment using the link below. Once you pay, it's *verified and your order is confirmed automatically*. 🙏\n\n` +
        `Pay here 👉 ${goOrder(orderId, phone10, { pay: true })}\n` +
        (grandTotal ? `*Amount to pay: ₹${grandTotal}*` : "") +
        linkBlock,
    },
    {
      key: "predelivery",
      label: "Pre-delivery check-in",
      text:
        `🙏 *Before we ship — 1 quick check*\n\n${hi}\n\n` +
        `1️⃣ Someone available to receive it this week?\n` +
        `2️⃣ Is your *address & phone* correct?\n\n` +
        `All good? Reply *YES* 👍  Need changes? Reply *NO*.` +
        linkBlock,
    },
    {
      key: "about",
      label: "About to ship",
      text: `📦 *Packed & about to ship*\n\n${hi}\nYour order is packed — tracking ID coming shortly.${linkBlock}`,
    },
    {
      key: "shipped",
      label: "Shipped",
      text:
        `🚚 *Shipped*\n\n${hi}\nOn its way! Expected *${etaWindow}*${isFaster ? " ⚡ (Faster delivery)" : ""} (minor weather delays possible).` +
        linkBlock,
    },
    {
      key: "transit",
      label: "In Transit",
      text:
        `🛣️ *In transit*\n\n${hi}\nArriving *${etaWindow}*${isFaster ? " ⚡ (Faster delivery)" : ""}. Thanks for your patience!` +
        linkBlock,
    },
    {
      key: "newdate",
      label: "Delivery date updated",
      text:
        `🗓️ *New delivery date*\n\n${hi}\n` +
        (setDate.ms
          ? `Your order should now reach you by *${fmtIstDay(setDate.ms)}*.${setDate.note ? ` ${setDate.note.replace(/[.\s]+$/, "")}.` : ""}`
          : `Your order should reach you *${etaWindow}*.`) +
        `\n\nSorry for the wait, and thank you for your patience. 🙏` +
        linkBlock,
    },
    {
      key: "ofd",
      label: "Out for delivery",
      text:
        `🛵 *Out for delivery today*\n\n${hi}\n` +
        `Your order is arriving today. *Delivery time window: 9 AM – 8 PM.* ` +
        `Our delivery person may *call you*, so please keep your phone reachable. 📞` +
        (isCodOrder
          ? `\n\n💵 *Please keep ₹${codPayAtDoor} ready* — pay in *cash or UPI* at the door.`
          : ``) +
        `\n\n🏠 *Not at home?* Ask a family member or neighbour to collect it for you` +
        (isCodOrder ? ` — they can pay the ₹${codPayAtDoor} by cash or UPI.` : `.`) +
        `\n\n📦 *After delivery:* if any book is missing or damaged, just reply here — our team will reach out right away to arrange a *refund or return*. You're fully covered. 🙏` +
        minimalBlock,
    },
    {
      // Sheet said Out for delivery / Delivered but India Post still shows it
      // with the post office — ask the customer to make sure it's collected.
      key: "collect",
      label: "Please collect parcel",
      text:
        `📮 *Your parcel is waiting for you*\n\n${hi}\n` +
        `India Post shows your books are *not delivered yet* — the postman may have missed you, or the parcel is at your *local post office*.\n\n` +
        `Please help us get it to you:\n` +
        `📞 Keep your phone reachable — the postman may *call you* (9 AM – 8 PM).\n` +
        `🏠 *Not at home?* Ask a family member or neighbour to collect it for you.\n` +
        `🏤 *Or visit your nearest post office* with this tracking ID and collect it${tracking ? ` — *${tracking}*` : ""}.` +
        (isCodOrder
          ? `\n\n💵 *Keep ₹${codPayAtDoor} ready* — pay in *cash or UPI* when you collect.`
          : ``) +
        `\n\nIf the parcel is held up or you can't collect it, just reply here and we'll sort it out right away. 🙏` +
        linkBlock,
    },
    {
      key: "delivered",
      label: "Delivered",
      text: `🎉 *Delivered*\n\n${hi}\nHope you love your books! A quick ⭐ *review* would mean a lot.${reviewLine}${linkBlock}`,
    },
    {
      key: TP_KEY,
      label: "Trustpilot review",
      text: trustpilotText(order),
    },
    {
      key: "received",
      label: "Received order",
      text: `🙏 *Order received*\n\n${hi}\nShipping in *1–2 days* — your tracking ID will land here once dispatched.${linkBlock}`,
    },
    {
      key: "unable",
      label: "Unable to ship",
      text: `⚠️ *Unable to ship*\n\n${hi}\nThere's a mismatch in your *address/phone*. Please share your *correct full address (with pincode) and a reachable number* so we can dispatch right away.${linkBlock}`,
    },
    {
      key: "verify",
      label: "Ask details checkup",
      text: `🔎 *Please re-check your details*\n\n${hi}\nYour current address/number may not be enough for delivery. Reply with your *complete address, landmark, pincode & active phone number*.${linkBlock}`,
    },
  ];
};

// Open the device's default mail app (not the browser) with a compose window
// pre-filled with the recipient, subject and body. Uses a mailto: link so the
// native app handles it; the user sends from their signed-in account there.
const openGmailCompose = (to, subject, body) => {
  const url =
    `mailto:${encodeURIComponent(to || "").replace(/%40/g, "@")}` +
    `?subject=${encodeURIComponent(subject || "")}` +
    `&body=${encodeURIComponent(body || "")}`;
  window.location.href = url;
};

// Email counterparts to waMessages — each has a subject + a warm, useful body
// addressed by the customer's first name. Editable before sending.
const emailMessages = (order) => {
  const fullName = order?.["Customer Name"]
    ? String(order["Customer Name"]).replace(/\s*\(unconfirmed\)\s*/i, "").trim()
    : "";
  const first = fullName ? fullName.split(" ")[0] : "there";
  const orderId = order?.["Order ID"] || "";
  const tracking = String(
    order?.shippingId || order?.["Shipping ID"] || "",
  ).trim();
  const isFaster = isSpeedShip(order, tracking);
  const setDate = parseDeliveryDate(order || {}); // a date we set wins over the usual window
  // The same date as the customer's order page; the days for the place without one.
  const arrival = orderArrival(order || {}, { express: isFaster });
  const etaWindow = setDate.ms ? `by ${fmtIstDay(setDate.ms)}` : arrival.by || `in ${arrival.days}`;

  const phone10 = String(order?.["Phone Number"] || "")
    .replace(/\D/g, "")
    .slice(-10);
  const orderDetailUrl = goOrder(orderId, phone10);

  const parsedBooks = Array.isArray(order?.parsedBooks) ? order.parsedBooks : [];
  const bookLines = parsedBooks
    .map((b) => {
      const qty = b.quantity > 1 ? ` x${b.quantity}` : "";
      const lineTotal = b.total || b.price * (b.quantity || 1);
      return `• ${b.name}${qty}${lineTotal ? ` — ₹${lineTotal}` : ""}`;
    })
    .join("\n");
  const grandTotal =
    Number(
      String(
        order?.["Total Amount"] ?? order?.revenue ?? order?.amount ?? "",
      ).replace(/[^\d.]/g, ""),
    ) ||
    parsedBooks.reduce(
      (s, b) => s + (b.total || b.price * (b.quantity || 1) || 0),
      0,
    );

  // COD collect-at-door amount (the balance) for the OFD email.
  const advancePaidFlag = /^\s*yes/i.test(String(order?.["Advance Paid"] || ""));
  const isCodOrder =
    /cash on delivery|\bcod\b/i.test(String(order?.["Payment Type"] || "")) ||
    advancePaidFlag;
  const codCollectBase = (() => {
    const col = Number(
      String(order?.["COD Collectible"] ?? "").replace(/[^\d.]/g, ""),
    );
    if (Number.isFinite(col) && col > 0) return col;
    const adv = advancePaidFlag
      ? Number(String(order?.["Advance Amount"] ?? "").replace(/[^\d.]/g, "")) ||
        99
      : 0;
    return Math.max(0, grandTotal - adv);
  })();
  const codPayAtDoor = Math.round(codCollectBase); // no extra % on top of the COD fee

  const sign = `\n\nWarm regards,\nTeam TheBookX 📚\n${orderDetailUrl}`;
  const footer = (orderId ? `\n\nOrder ID: ${orderId}` : "") + sign;

  return [
    {
      key: "confirm",
      label: "Confirm order",
      subject: `Quick confirm for your TheBookX order${orderId ? ` #${orderId}` : ""} ✅`,
      body:
        `Hi ${first},\n\n` +
        `Thanks so much for ordering with TheBookX! We're ready to pack your books.\n\n` +
        `Just reply "YES" to this email (or confirm on your order page) and we'll ship them out right away.` +
        footer,
    },
    {
      key: "payonline",
      label: "Pay online (prepaid)",
      subject: `Complete your TheBookX order${orderId ? ` #${orderId}` : ""} with a quick payment 💳`,
      body:
        `Hi ${first},\n\n` +
        `Your pick is a prepaid-only title, so a quick online payment confirms it and we'll dispatch the same day.\n\n` +
        (bookLines ? `${bookLines}\n\n` : "") +
        `Amount to pay: ₹${grandTotal}\n` +
        `Pay securely here: ${orderDetailUrl}` +
        footer,
    },
    {
      key: "paynotreceived",
      label: "Payment not received",
      subject: `Action needed: your TheBookX order${orderId ? ` #${orderId}` : ""} isn't paid yet ⚠️`,
      body:
        `Hi ${first},\n\n` +
        `Your order currently shows as paid, but we haven't actually received the payment — so it isn't confirmed yet.\n\n` +
        `Please complete the payment using the secure link below. Once you pay, it's verified and your order is confirmed automatically.\n\n` +
        `Pay here: ${goOrder(orderId, phone10, { pay: true })}\n` +
        (grandTotal ? `Amount to pay: ₹${grandTotal}` : "") +
        footer,
    },
    {
      key: "predelivery",
      label: "Pre-delivery check-in",
      subject: `One quick check before we ship your books 🙏`,
      body:
        `Hi ${first},\n\n` +
        `Before your parcel leaves our shelf, two tiny checks:\n\n` +
        `1. Will someone be available to receive it this week?\n` +
        `2. Are your address and phone number correct?\n\n` +
        `All good? Reply "YES". Need a change? Just reply here and we'll fix it.` +
        footer,
    },
    {
      key: "about",
      label: "About to ship",
      subject: `Your TheBookX order is packed and about to ship 📦`,
      body:
        `Hi ${first},\n\n` +
        `Great news — your order is packed and heading out shortly. Your tracking details will follow in the next update.` +
        footer,
    },
    {
      key: "shipped",
      label: "Shipped",
      subject: `It's on the way! Your TheBookX order has shipped 🚚`,
      body:
        `Hi ${first},\n\n` +
        `Your books are officially on the move and should reach you ${etaWindow}${isFaster ? " (⚡ Faster delivery)" : ""}.` +
        (tracking ? `\n\nTracking ID: ${tracking}\nTrack live: ${trackingUrl(tracking)}` : "") +
        footer,
    },
    {
      key: "transit",
      label: "In Transit",
      subject: `Your books are in transit — arriving soon 🛣️`,
      body:
        `Hi ${first},\n\n` +
        `Just a quick note that your order is in transit and expected ${etaWindow}${isFaster ? " (⚡ Faster delivery)" : ""}. Thanks for your patience!` +
        footer,
    },
    {
      key: "ofd",
      label: "Out for delivery",
      subject: `Out for delivery today — keep your phone handy 🛵`,
      body:
        `Hi ${first},\n\n` +
        `Your order is out for delivery today, anytime between 9 AM and 8 PM. Our delivery partner may call you, so please keep your phone reachable. 📞` +
        (isCodOrder
          ? `\n\nPlease keep ₹${codPayAtDoor} ready — you can pay in cash or by UPI at the door.`
          : ``) +
        `\n\nNot at home? Ask a family member or neighbour to collect it for you` +
        (isCodOrder ? ` — they can pay the ₹${codPayAtDoor} by cash or UPI.` : `.`) +
        `\n\nAfter delivery, if any book is missing or damaged, just reply to this email — our team will contact you right away to arrange a refund or return. You're fully covered.` +
        footer,
    },
    {
      key: "delivered",
      label: "Delivered",
      subject: `Enjoy your new books! A quick favour ⭐`,
      body:
        `Hi ${first},\n\n` +
        `We hope your books arrived safely and that you love them! If you have a moment, a short review would mean the world to us and helps other readers discover great books.\n\n` +
        `Leave a review: ${REVIEW_URL}` +
        footer,
    },
  ];
};

// Google Sheet ID and configuration
// From env (set NEXT_PUBLIC_ORDERS_SHEET_ID on the host; baked in at build).
const SHEET_ID = process.env.NEXT_PUBLIC_ORDERS_SHEET_ID || "";
const SHEET_NAME = "Form responses 1";
const SHEET_API_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=${SHEET_NAME}`;
// Dedicated Wallet ledger tab (Timestamp | Phone Number | Amount | Type | Reason | Order ID)
const WALLET_SHEET_NAME = "Wallet";
const WALLET_SHEET_API_URL = `https://docs.google.com/spreadsheets/d/${SHEET_ID}/gviz/tq?tqx=out:json&sheet=${encodeURIComponent(WALLET_SHEET_NAME)}`;

// First-visit lead-capture responses (pincode/number/source). Published-to-web
// CSV of the "C-Pincodes (Responses)" sheet — same source the /c-responses page
// reads. Columns: Timestamp | Pincode | City | State | Phone Number |
// Submission Type | userAgent | referrer | Source
const LEADS_CSV_URL = process.env.NEXT_PUBLIC_LEADS_CSV_URL || "";

// Minimal CSV parser (handles quoted fields with embedded commas/newlines).
function parseLeadsCSV(text) {
  const rows = [];
  let field = "";
  let row = [];
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else inQ = false;
      } else field += c;
    } else if (c === '"') inQ = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (c !== "\r") field += c;
  }
  if (field.length || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

// Fall back to a source derived from the referrer when the explicit Source
// column is blank.
function leadSourceFromReferrer(ref) {
  const r = (ref || "").toLowerCase();
  if (!r) return "Direct";
  if (r.includes("chatgpt") || r.includes("openai")) return "ChatGPT";
  if (r.includes("instagram")) return "Instagram";
  if (r.includes("facebook") || r.includes("fb.")) return "Facebook";
  if (r.includes("google")) return "Google";
  if (r.includes("youtube")) return "YouTube";
  if (r.includes("whatsapp")) return "WhatsApp";
  if (r.includes("t.co") || r.includes("twitter") || r.includes("x.com"))
    return "Twitter / X";
  if (r.includes("thebookx")) return "Direct";
  try {
    return new URL(ref).hostname.replace(/^www\./, "");
  } catch {
    return "Other";
  }
}


// OPTIONAL: Google Apps Script Web App URL that can UPDATE / DELETE rows in the
// sheet in place (edits without adding a new row). Deploy the script in
// docs/sheet-edit-apps-script.gs and paste its /exec URL here. Leave empty to
// keep the old append-on-edit behaviour.
// Our own route: it checks the admin sign-in, then writes to APPSCRIPT_ORDER_URL.
const SHEET_EDIT_API_URL = "/api/admin/sheet";
// Throws when the write was refused or never reached the sheet.
const sheetFetch = async (url, init) => {
  const r = await fetch(url, init);
  if (!r.ok) throw new Error(r.status === 401 ? "Signed out. Sign in again" : `Sheet write failed (${r.status})`);
  return r;
};


// ---- Helpers ----
const formatDateForSheet = (date) => {
  const d = new Date(date);
  const day = d.getDate().toString().padStart(2, "0");
  const month = (d.getMonth() + 1).toString().padStart(2, "0");
  const year = d.getFullYear();
  const hours = d.getHours().toString().padStart(2, "0");
  const minutes = d.getMinutes().toString().padStart(2, "0");
  const seconds = d.getSeconds().toString().padStart(2, "0");
  return `${day}/${month}/${year}, ${hours}:${minutes}:${seconds}`;
};

// <input type="datetime-local"> value ("YYYY-MM-DDTHH:mm") for a Date.
const toLocalInput = (d) => {
  if (!d) return "";
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

// Payment options in the edit form, each with the exact "Payment Type" label
// checkout writes — so an edited row reads like a checked-out one.
const PAY_MODES = [
  { k: "cod", label: "COD", sheet: "Cash on Delivery" },
  { k: "advance", label: "COD + ₹99", sheet: "COD · ₹99 advance" },
  { k: "upi", label: "UPI", sheet: "UPI Payment" },
  { k: "card", label: "Card", sheet: "Card Payment" },
];
const payModeOf = (paymentType, advancePaid) => {
  const t = String(paymentType || "");
  if (/advance/i.test(t) || /^\s*yes/i.test(String(advancePaid || ""))) return "advance";
  if (/cash|cod/i.test(t)) return "cod";
  if (/card|gift/i.test(t)) return "card";
  return "upi";
};

// The free-delivery offer (from ₹179 instead of ₹249) is remembered only on the
// customer's phone, so here it's read from the bill the order was placed with.
const inOfferBand = (sub, hasOneRupee = false) =>
  !hasOneRupee && sub >= FREE_DELIVERY_OFFER_AT && sub < FREE_DELIVERY_BASE_AT;
const paidOfferDelivery = (order) => {
  // A free delivery (0) reaches this page as a blank cell.
  const n = (k) => parseFloat(String(order?.[k] ?? "").replace(/[^\d.-]/g, "")) || 0;
  return inOfferBand(n("Subtotal")) && n("Delivery Charge") < BELOW_FREE_FEE;
};
// Delivery by the store's rules, with the ₹69 left out when the offer was claimed.
const orderDeliveryCharge = (sub, isFaster, hasOneRupee, claimed) => {
  const fee = getDeliveryCharge(sub, isFaster, hasOneRupee);
  if (!claimed || !inOfferBand(sub, hasOneRupee)) return fee;
  if (isFaster && expressReplacesStandard(sub, hasOneRupee)) return fee; // no ₹69 in it
  return Math.max(0, fee - getDeliveryCharge(sub, false, hasOneRupee));
};

// Addresses this long are about twice the usual (median 59 characters, 95% are
// under 112), so they print small on the labels.
const LONG_ADDRESS_FROM = 110;
const longAddressLen = (order) => {
  if (/deliver|cancel|refund|return|shipped|transit/i.test(String(order?.["Order Status"] || ""))) return 0;
  const n = String(order?.["Address"] || "")
    .replace(/,?\s*Pinned location:\s*https?:\/\/\S+/i, "")
    .trim().length;
  return n > LONG_ADDRESS_FROM ? n : 0;
};

// Confirm queue: "12m", "3h 5m", "2d 4h" since the order came in.
const cqElapsed = (ms) => {
  const m = Math.max(0, Math.floor(ms / 60000));
  if (m < 1) return "just now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ${m % 60}m`;
  return `${Math.floor(h / 24)}d ${h % 24}h`;
};
// Urgency colour for the elapsed chip: fresh / waiting / late.
const cqTone = (ms) => (ms < 30 * 60000 ? "fresh" : ms < 3 * 3600000 ? "wait" : "late");
const cqPay = (o) => {
  const k = payModeOf(o?.["Payment Type"], o?.["Advance Paid"]);
  return k === "cod"
    ? { k, t: "COD" }
    : k === "advance"
      ? { k, t: "₹99 advance" }
      : { k: "paid", t: "Paid online" };
};

// A parsed order back to plain sheet columns, for re-adding a deleted row.
// gviz dates ("Date(2026,11,16,9,6,3)") go back to dd/mm/yyyy hh:mm:ss.
const ORDER_DERIVED = new Set(["_rowIndex", "shippingId", "status", "revenue", "booksCost", "weight", "deliveryCost", "totalCost", "pnl"]);
const sheetRowFrom = (row) => {
  const p2 = (n) => String(n || 0).padStart(2, "0");
  const out = {};
  Object.entries(row || {}).forEach(([k, v]) => {
    if (ORDER_DERIVED.has(k) || v === "" || v == null) return;
    const m = /^Date\((\d+),(\d+),(\d+)(?:,(\d+),(\d+),(\d+))?/.exec(String(v));
    out[k] = m
      ? `${p2(m[3])}/${p2(Number(m[2]) + 1)}/${m[1]}${m[4] != null ? ` ${p2(m[4])}:${p2(m[5])}:${p2(m[6])}` : ""}`
      : v;
  });
  return out;
};

// Parses every timestamp format we receive from Google Sheets
// (the `Date(y,m,d,h,m,s)` string, the `dd/mm/yyyy hh:mm:ss` string,
// raw Date objects, and ISO strings) into a real Date instance.
// Returns null if it can't be parsed, callers use that to push the
// row to the bottom of the sort.
const parseAnyDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return isNaN(value.getTime()) ? null : value;

  if (typeof value === "string") {
    // Google Sheets serialized: "Date(2026,4,20,23,14,14)"
    if (value.startsWith("Date(")) {
      const match = value.match(/Date\((\d+),(\d+),(\d+),(\d+),(\d+),(\d+)\)/);
      if (match) {
        const year = parseInt(match[1]);
        const month = parseInt(match[2]); // 0-indexed in this format
        const day = parseInt(match[3]);
        const hours = parseInt(match[4]);
        const minutes = parseInt(match[5]);
        const seconds = parseInt(match[6]);
        const date = new Date(year, month, day, hours, minutes, seconds);
        if (!isNaN(date.getTime())) return date;
      }
    }

    // dd/mm/yyyy hh:mm:ss
    if (value.includes("/") && value.includes(":")) {
      const parts = value.split(" ");
      if (parts.length >= 2) {
        const dateParts = parts[0].split("/");
        const timeParts = parts[1].split(":");
        if (dateParts.length === 3 && timeParts.length >= 2) {
          const date = new Date(
            parseInt(dateParts[2]),
            parseInt(dateParts[1]) - 1,
            parseInt(dateParts[0]),
            parseInt(timeParts[0]),
            parseInt(timeParts[1]),
            parseInt(timeParts[2] || 0),
          );
          if (!isNaN(date.getTime())) return date;
        }
      }
    }

    // ISO / other
    const fallback = new Date(value);
    if (!isNaN(fallback.getTime())) return fallback;
  }

  return null;
};

const getOrdinalSuffix = (day) => {
  if (day > 3 && day < 21) return "th";
  switch (day % 10) {
    case 1:
      return "st";
    case 2:
      return "nd";
    case 3:
      return "rd";
    default:
      return "th";
  }
};

const formatDateToCustomString = (date) => {
  const day = date.getDate();
  const month = date.toLocaleString("en-IN", { month: "long" });
  const year = date.getFullYear();
  const formattedDay = `${day}${getOrdinalSuffix(day)}`;
  let hours = date.getHours();
  const minutes = date.getMinutes();
  const ampm = hours >= 12 ? "pm" : "am";
  hours = hours % 12;
  hours = hours ? hours : 12;
  const formattedMinutes = minutes.toString().padStart(2, "0");
  const formattedTime = `${hours}:${formattedMinutes}${ampm}`;
  return `${formattedDay} ${month}, ${year} | ${formattedTime}`;
};

const formatDate = (dateString) => {
  if (!dateString) return "Date not available";
  const date = parseAnyDate(dateString);
  if (date) return formatDateToCustomString(date);
  return typeof dateString === "string" ? dateString : "Date not available";
};

// Local "YYYY-MM-DD" key for a Date (used to group/compare calendar days).
const dayKey = (d) => {
  if (!d) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

// Pick the best timestamp field on an order and return it as a Date (or null).
// We check the timestamp fields in order of preference.
// Headline numbers for a list of orders — shared by the current period and
// the comparison period so both use identical definitions.
function summarizeOrders(list) {
  const n = list.length;
  const statusOf = (o) => String(o["Order Status"] || "");
  const isCod = (o) => /cash|cod/i.test(String(o["Payment Type"] || ""));
  const revenue = list.reduce((s, o) => s + (o.revenue || 0), 0);
  const cost = list.reduce((s, o) => s + (o.totalCost || 0), 0);
  const delivery = list.reduce((s, o) => s + (o.deliveryCost || 0), 0);
  const profit = revenue - cost;
  const delivered = list.filter((o) =>
    /delivered|money received/i.test(statusOf(o)),
  ).length;
  const cancelled = list.filter((o) => isLostStatus(statusOf(o))).length;
  const preCancelled = list.filter((o) => isPreCancelStatus(statusOf(o))).length;
  const codN = list.filter(isCod).length;
  // COD orders whose ₹99 advance is already paid online.
  const advN = list.filter(
    (o) => isCod(o) && /^\s*yes/i.test(String(o["Advance Paid"] || "")),
  ).length;
  const units = list.reduce(
    (s, o) =>
      s +
      (o.parsedBooks || []).reduce((t, b) => t + (Number(b.quantity) || 1), 0),
    0,
  );
  const pct = (a) => (n ? Math.round((a / n) * 100) : 0);
  return {
    n,
    revenue,
    cost,
    delivery,
    profit,
    units,
    margin: revenue > 0 ? Math.round((profit / revenue) * 100) : 0,
    aov: n ? Math.round(revenue / n) : 0,
    delivered,
    cancelled,
    preCancelled,
    codN,
    advN,
    upiN: n - codN,
    cancelRate: pct(cancelled),
    // Success among *closed* orders only — open (in-flight) orders would make
    // a running period look worse than a finished one.
    successRate:
      delivered + cancelled
        ? Math.round((delivered / (delivered + cancelled)) * 100)
        : 0,
    openN: n - delivered - cancelled - preCancelled,
    // Fully prepaid (UPI) plus COD with the ₹99 advance — orders with skin in
    // the game, which is what keeps RTO down.
    prepaidRate: pct(n - codN + advN),
    unitsPerOrder: n ? Math.round((units / n) * 10) / 10 : 0,
  };
}

const getOrderDate = (order) =>
  parseAnyDate(order["Timestamp"]) ||
  parseAnyDate(order["Timestamp (D)"]) ||
  parseAnyDate(order["Timestamp(D)"]) ||
  parseAnyDate(order["Order Date"]);

// Sort orders by date. order = "desc" newest first, "asc" oldest first.
// Rows without a parseable date always go to the bottom.
const sortByDate = (list, order = "desc") =>
  [...list].sort((a, b) => {
    const da = getOrderDate(a);
    const db = getOrderDate(b);
    if (!da && !db) return 0;
    if (!da) return 1;
    if (!db) return -1;
    return order === "desc"
      ? db.getTime() - da.getTime()
      : da.getTime() - db.getTime();
  });

// Backwards-compat alias, some callers still expect the old name.
const sortByDateDesc = (list) => sortByDate(list, "desc");

const parseBooksList = (booksStr) => {
  if (!booksStr) return [];
  const lines = booksStr.split("\n");
  const parsedBooks = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    const match = line.match(
      /\d+\.\s([^|]+)\s*\|\s*Qty:\s*(\d+)\s*\|\s*₹(\d+)\s*each\s*\|\s*Total:\s*₹(\d+)/,
    );
    if (match) {
      parsedBooks.push({
        name: match[1].trim(),
        quantity: parseInt(match[2]),
        price: parseInt(match[3]),
        total: parseInt(match[4]),
      });
    } else {
      const nameMatch = line.match(/\d+\.\s([^|]+)/);
      if (nameMatch) {
        parsedBooks.push({
          name: nameMatch[1].trim(),
          quantity: 1,
          price: 0,
          total: 0,
        });
      }
    }
  }
  return parsedBooks;
};

// Fast name book lookup (for genre/category attribution of order items).
const BOOK_BY_NAME = {};
ALL_BOOKS.forEach((b) => {
  if (b?.name) BOOK_BY_NAME[b.name.toLowerCase().trim()] = b;
});

// India Post weight-slab delivery charge (grams ₹). Extend the top slab
// as needed for parcels heavier than 2.5kg.
const indiaPostDeliveryCost = (grams) => {
  const g = Number(grams) || 0;
  if (g <= 0) return 0; // no parcel (empty / wallet-ledger rows) → no postage
  if (g <= 500) return 45;
  if (g <= 1000) return 70;
  if (g <= 1500) return 120;
  if (g <= 2000) return 180;
  if (g <= 2500) return 220;
  return 220; // >2.5kg — adjust if you add heavier slabs
};

// Derive real economics for an order from its parsed book lines, sourcing
// per-book cost + weight from the catalogue (matched by name). Returns the
// cost of goods, total parcel weight (g), and the resulting India Post cost.
const orderEconomics = (parsedBooks = []) => {
  let booksCost = 0;
  let weight = 0;
  let matched = 0;
  let unmatched = 0;
  parsedBooks.forEach((line) => {
    const qty = Number(line.quantity) || 1;
    const b =
      BOOK_BY_NAME[
        String(line.name || "")
          .toLowerCase()
          .trim()
      ];
    if (b) {
      matched += 1;
      booksCost += (Number(getBookCost(b.id)) || 0) * qty;
      weight += (Number(b.weight) || 0) * qty;
    } else {
      unmatched += 1;
    }
  });
  const deliveryCost = indiaPostDeliveryCost(weight);
  return { booksCost, weight, deliveryCost, matched, unmatched };
};

// Collapsible analytics section — click the header to wrap it up.
// One headline KPI. `prev` (same metric for the comparison period) renders a
// delta chip; `lowerIsBetter` flips its colour for rates like cancellations;
// `unit: "pts"` compares percentages as point changes, not relative ones.
// Chart tooltip that keeps itself on screen: after each render it measures
// itself and shifts sideways (--nudge) if it would cross a viewport edge; the
// arrow shifts back the same amount so it still points at the mark.
function EdgeSafeTip({ className, x, y, children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.setProperty("--nudge", "0px");
    const r = el.getBoundingClientRect();
    const vw = window.innerWidth;
    const m = 8;
    let n = 0;
    if (r.right > vw - m) n = vw - m - r.right;
    else if (r.left < m) n = m - r.left;
    el.style.setProperty("--nudge", `${Math.round(n)}px`);
  }, [x, y, children]);
  return (
    <div ref={ref} className={className} style={{ left: x, top: y }}>
      {children}
    </div>
  );
}

// Donut with a centre headline; hovering a slice (or its legend row) shows it
// in the centre. Slices: [{ label, value, cls }], cls picks the colour token.
// Part-to-whole card (status, payment, revenue split): headline figure with
// its change, one stacked bar, then a flat list. Tap a row or slice to focus.
function SxMix({ title, sub, hero, heroLabel, delta, deltaLabel, slices, fmt = (v) => v.toLocaleString("en-IN"), note }) {
  const [hi, setHi] = useState(null);
  const total = slices.reduce((t, x) => t + Math.max(0, x.value), 0);
  const pct = (v) => (total ? Math.round((Math.max(0, v) / total) * 100) : 0);
  const pick = (i) => setHi((h) => (h === i ? null : i));
  return (
    <section className="sx-card sx-mix">
      <header className="sx-head">
        <div className="sx-head-t">
          <h2>{title}</h2>
          {sub ? <p>{sub}</p> : null}
        </div>
      </header>
      <div className="sx-mix-hero">
        <b>{hi != null ? `${pct(slices[hi].value)}%` : hero}</b>
        <span>{hi != null ? slices[hi].label : heroLabel}</span>
        {hi == null && delta ? (
          <small>
            {delta} {deltaLabel}
          </small>
        ) : null}
      </div>
      {/* Slice sizes are fixed; the whole bar wipes in left to right once. */}
      <motion.div
        className="sx-mix-bar"
        role="img"
        aria-label={slices.map((x) => `${x.label} ${pct(x.value)}%`).join(", ")}
        initial={{ clipPath: "inset(0 100% 0 0 round 6px)" }}
        whileInView={{ clipPath: "inset(0 0% 0 0 round 6px)" }}
        viewport={{ once: true }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      >
        {slices.map((x, i) =>
          x.value > 0 ? (
            <i
              key={x.label}
              className={`${x.cls}${hi != null && hi !== i ? " dim" : ""}`}
              style={{ flexGrow: Math.max(0, x.value) }}
              onClick={() => pick(i)}
            />
          ) : null,
        )}
      </motion.div>
      <ul className="sx-mix-list">
        {slices.map((x, i) => (
          <li key={x.label}>
            <button type="button" className={hi === i ? "on" : hi != null ? "dim" : ""} onClick={() => pick(i)} aria-pressed={hi === i}>
              <i className={x.cls} aria-hidden="true" />
              <span>{x.label}</span>
              <b>{fmt(x.value)}</b>
              <em>{pct(x.value)}%</em>
            </button>
          </li>
        ))}
      </ul>
      {note ? <p className="sx-mix-note">{note}</p> : null}
    </section>
  );
}

// Change vs the comparison period: "↑ 12%" (or "↑ 3 pts" for rates).
function kpiDelta(cur, prev, { unit, lowerIsBetter } = {}) {
  if (prev == null || cur == null) return null;
  const diff = unit === "pts" ? cur - prev : prev ? ((cur - prev) / prev) * 100 : null;
  if (diff == null || !isFinite(diff)) return !prev && cur ? <span className="sx-d">new</span> : null;
  const r = Math.round(diff);
  const good = r === 0 ? null : (r > 0) !== !!lowerIsBetter;
  return (
    <span className={`sx-d${good == null ? "" : good ? " up" : " down"}`}>
      {r > 0 ? "↑" : r < 0 ? "↓" : "•"} {Math.abs(r)}
      {unit === "pts" ? " pts" : "%"}
    </span>
  );
}

// One line of a sectional list: label + note on the left, value + change on
// the right, an optional thin meter underneath.
function SxRow({ icon: Icon, label, note, value, delta, meter }) {
  return (
    <div className="sx-row">
      <span className="sx-row-ic" aria-hidden="true">
        <Icon size={15} />
      </span>
      <span className="sx-row-l">
        <b>{label}</b>
        {note ? <small>{note}</small> : null}
      </span>
      <span className="sx-row-r">
        <b>{value}</b>
        {delta}
      </span>
      {meter && (
        <span className={`sx-meter ${meter.tone || ""}`} aria-hidden="true">
          <i style={{ width: `${Math.max(0, Math.min(100, meter.pct))}%` }} />
        </span>
      )}
    </div>
  );
}

// Slide open/closed for disclosure panels (height + fade).
const SLIDE = {
  initial: { height: 0, opacity: 0 },
  animate: { height: "auto", opacity: 1 },
  exit: { height: 0, opacity: 0 },
  transition: { duration: 0.28, ease: [0.22, 1, 0.36, 1] },
};

// Analytics views — one view on screen at a time, picked from the switcher
// at the top. Each An2Group belongs to one view (its step) and renders only
// while that view is active, so the page stays short and every card is open.
const AN_VIEWS = [
  { id: "1", label: "Overview" },
  { id: "2", label: "Sales" },
  { id: "3", label: "Fulfilment" },
  { id: "4", label: "Products" },
  { id: "5", label: "Customers" },
];
const AnViewCtx = createContext("1");
// Date span the analytics cards cover (the timeframe bar at the top). A card
// with its own window passes `range` instead; range={false} hides the chip.
const AnRangeCtx = createContext("");
function AnRangeChip({ range }) {
  const ctx = useContext(AnRangeCtx);
  const text = range === undefined ? ctx : range;
  if (!text) return null;
  return (
    <span className="an-range-chip" title={`Data shown: ${text}`}>
      <Calendar size={12} aria-hidden="true" />
      {text}
    </span>
  );
}

function An2Group({ step, title, sub, right, range, headless, children }) {
  // One-page analytics: every group renders; the tab bar jumps between them.
  // `headless`: the first card inside draws the heading itself.
  return (
    <section className="an2-grp open an3-view" id={`an-sec-${step}`} data-an-step={step} aria-label={headless ? title : undefined}>
      {!headless && (
      <header className="an3-view-head">
        <h2 className="an3-view-title">
          {title}
          {sub ? (
            <span className="an-info" tabIndex={0} data-info={sub} aria-label={sub}>
              i
            </span>
          ) : null}
        </h2>
        <AnRangeChip range={range} />
        {right ? <div className="an3-view-right">{right}</div> : null}
      </header>
      )}
      <div className="an2-grp-inner an3-view-body">{children}</div>
    </section>
  );
}

// A titled analytics card. Always open — the view switcher does the hiding.
function An2Section({ title, sub, right, wide, range, className = "", children }) {
  return (
    <section className={`an2-card an2-acc open an3-card${wide ? " wide" : ""}${className ? ` ${className}` : ""}`}>
      <div className="an2-acc-head an3-card-head">
        <div className="an2-acc-titles">
          <h3 className="an2-card-title">
            {title}
            {sub ? (
              <span className="an-info" tabIndex={0} data-info={sub} aria-label={sub}>
                i
              </span>
            ) : null}
          </h3>
          <AnRangeChip range={range} />
        </div>
        {right ? <div className="an2-acc-right">{right}</div> : null}
      </div>
      <div className="an2-acc-body">{children}</div>
    </section>
  );
}

// Store visitors by the hour they first landed (Timers tab), converted vs
// not — a minimal stacked bar under "Orders by hour". Read-only.
const visitsCache = new Map(); // days → { at, data }
// Hourly analytics: Orders · Revenue · Visitors tabs. Bars grow in one after
// another the first time the chart scrolls into view, then glide to new values
// on every refresh instead of jumping.
const hourLabel = (h) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "am" : "pm"}`;
const shortRs = (v) =>
  v >= 100000 ? `₹${(v / 100000).toFixed(1)}L` : v >= 1000 ? `₹${(v / 1000).toFixed(v >= 10000 ? 0 : 1)}k` : `₹${Math.round(v)}`;
// Phone Home first screen: one big number you can switch between metrics
// (tap a pill or swipe the number), with its pace and where it is heading.

const PH_METRICS = [
  { k: "n", label: "Orders", unit: (v) => (v === 1 ? "order" : "orders"), money: false },
  { k: "revenue", label: "Revenue", unit: () => "", money: true },
  { k: "profit", label: "Profit", unit: () => "", money: true },
  { k: "books", label: "Books", unit: (v) => (v === 1 ? "book" : "books"), money: false },
];
// Live date + time pill for the phone Home hero. Ticks every second; each
// digit rolls up when it changes. Only this component re-renders per tick.
function RollChar({ ch }) {
  // The new digit rolls in from below while the old one rolls out above
  // (CSS keyframes; the old one is dropped when its animation ends).
  const [st, setSt] = useState({ cur: ch, prev: null, n: 0 });
  if (st.cur !== ch) setSt({ cur: ch, prev: st.cur, n: st.n + 1 });
  return (
    <span className="mh-roll">
      <span key={`c${st.n}`} className={`mh-roll-c${st.n ? " in" : ""}`}>
        {st.cur}
      </span>
      {st.prev != null && (
        <span
          key={`p${st.n}`}
          className="mh-roll-c out"
          aria-hidden="true"
          onAnimationEnd={() => setSt((x) => ({ ...x, prev: null }))}
        >
          {st.prev}
        </span>
      )}
    </span>
  );
}
function HeroClock({ range }) {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    let id;
    // Line the ticks up with the real second boundary.
    const tick = () => {
      setNow(new Date());
      id = setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    };
    id = setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    return () => clearTimeout(id);
  }, []);
  const h = now.getHours();
  const greet = h < 5 ? "Good night" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
  const h12 = h % 12 || 12;
  const mm = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  const ampm = h < 12 ? "AM" : "PM";
  const dateTxt = now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short", year: "numeric" });
  const todayTxt = now.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
  const hm = `${h12}:${mm}`;
  return (
    <>
      <p className="mh-greet">{greet}</p>
      <div
        className="mh-clock"
        role="timer"
        aria-label={`${dateTxt}, ${h12}:${mm} ${ampm}`}
      >
        <span className="mh-clock-date">
          <i className="mh-clock-dot" aria-hidden="true" />
          {dateTxt}
        </span>
        <span className="mh-clock-sep" aria-hidden="true" />
        <span className="mh-clock-time" aria-hidden="true">
          {hm.split("").map((c, i) => (
            <RollChar key={`hm${hm.length}-${i}`} ch={c} />
          ))}
          <span className="mh-clock-s">
            :{ss.split("").map((c, i) => (
              <RollChar key={`s${i}`} ch={c} />
            ))}
          </span>
          <em>{ampm}</em>
        </span>
      </div>
      {range && range !== todayTxt && <p className="mh-range">{range}</p>}
    </>
  );
}

function PhoneHero({ t, range }) {
  const [i, setI] = useState(0);
  const m = PH_METRICS[i];
  const v = Math.round(t.today[m.k] || 0);
  const per = t.perDay?.[m.k] || 0;
  const proj = Math.round(t.projected?.[m.k] || 0);
  const fmt = (x) => (m.money ? `₹${Math.round(x).toLocaleString("en-IN")}` : Math.round(x).toLocaleString("en-IN"));
  const step = (d) => setI((x) => (x + d + PH_METRICS.length) % PH_METRICS.length);
  return (
    <section className="mh-hero" aria-label="Summary">
      <div className="mh-hero-in">
        <HeroClock range={range} />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={m.k}
            className="mh-num"
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.35}
            onDragEnd={(e, info) => {
              if (info.offset.x < -40) step(1);
              else if (info.offset.x > 40) step(-1);
            }}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="mh-big">
              <LiveNum text={fmt(v)} />
              {m.unit(v) && <span> {m.unit(v)}</span>}
            </p>
            <p className="mh-sub">
              {fmt(per)} a day
              {proj > v && <> · on course for <b>{fmt(proj)}</b></>}
            </p>
          </motion.div>
        </AnimatePresence>
        <div className="mh-pills" role="tablist" aria-label="Metric">
          {PH_METRICS.map((x, j) => (
            <button
              key={x.k}
              type="button"
              role="tab"
              aria-selected={j === i}
              className={`mh-pill${j === i ? " on" : ""}`}
              onClick={() => setI(j)}
            >
              {j === i && <motion.span layoutId="mh-pill-bg" className="mh-pill-bg" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
              <span>{x.label}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}


// Hour names under the bars, with the day named where it changes.
function HourAxis({ slots, focus, isToday, className = "" }) {
  const n = slots.length;
  const from = slots[0];
  return (
    <div className={`td-hours-x sx-hours-x${isToday ? " days" : ""} ${className}`} aria-hidden="true">
      {slots.map((h, i) => (
        <span key={h} style={{ left: `${((i + 0.5) / n) * 100}%` }} className={`${h === focus ? "on" : ""}${(h - focus) % 2 ? " skip" : ""}`}>
          {hourLabel((h + 24) % 24).replace(" ", "")}
        </span>
      ))}
      {isToday &&
        [["Yesterday", from <= -2 ? from : null], ["Today", 0], ["Tomorrow", n + from > 25 ? 24 : null]].map(([t, h]) =>
          h == null ? null : (
            <em key={t} style={{ left: `${((h - from) / n) * 100}%` }}>
              {t}
            </em>
          ),
        )}
    </div>
  );
}

function HourPanel({ hours, hoursRev, prevHours, prevRev, usual, isToday, hourNow, minNow, label, visitorDays }) {
  const [tab, setTab] = useState(() => {
    try {
      const v = localStorage.getItem("mo_hour_tab");
      return ["orders", "revenue", "visitors"].includes(v) ? v : "orders";
    } catch {
      return "orders";
    }
  });
  const pick = (v) => {
    setTab(v);
    try {
      localStorage.setItem("mo_hour_tab", v);
    } catch {}
  };
  const ref = useRef(null);
  const seen = useInView(ref, { once: true, amount: 0.25 });
  const mode = tab === "visitors" && !visitorDays ? "orders" : tab;
  const vals = mode === "revenue" ? hoursRev : hours;
  const total = vals.reduce((a, b) => a + b, 0);
  const peak = vals.reduce((bi, v, i, arr) => (v > arr[bi] ? i : bi), 0);
  const slots = hourSlots(isToday, hourNow);
  const from = slots[0];
  const prev = (mode === "revenue" ? prevRev : prevHours) || [];
  const top = Math.max(1, ...vals, ...(from < 0 ? prev.slice(from) : []), ...(mode === "orders" ? usual.map((u) => Math.ceil(u)) : []));
  const nowPct = ((hourNow + minNow / 60 - from) / slots.length) * 100;
  const nowLabel = new Date().toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  // Opens with the current hour (or, for a past day, the busiest) in the middle.
  const focusHour = isToday ? hourNow : peak;
  const scRef = useCenterNow(`${mode}|${isToday}|${focusHour}`);
  const tabs = [
    ["orders", "Orders"],
    ["revenue", "Revenue"],
    ...(visitorDays ? [["visitors", "Visitors"]] : []),
  ];
  return (
    <div className="sx-card sx-list sx-hours" ref={ref}>
      <header className="sx-head">
        <div className="sx-head-t">
          <h2>By hour</h2>
          <p>{label}</p>
        </div>
        <div className="sx-tabs" role="tablist" aria-label="Hourly view">
          {tabs.map(([k, t]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={mode === k}
              className={mode === k ? "on" : ""}
              onClick={() => pick(k)}
            >
              {mode === k && <motion.span layoutId="sx-tab-pill" className="sx-tab-pill" transition={{ type: "spring", stiffness: 500, damping: 38 }} />}
              <span>{t}</span>
            </button>
          ))}
        </div>
      </header>
      {mode === "visitors" ? (
        <div className="sx-hours-body">
          <VisitorsByHour days={visitorDays} />
        </div>
      ) : (
        <div className="sx-hours-body">
          <div className="sx-hours-stats">
            <span>
              <b>{mode === "revenue" ? `₹${Math.round(total).toLocaleString("en-IN")}` : total}</b>
              {mode === "revenue" ? " revenue" : ` order${total === 1 ? "" : "s"}`}
            </span>
            {total > 0 && (
              <span>
                Peak <b>{hourLabel(peak)}</b> · {mode === "revenue" ? shortRs(vals[peak]) : `${vals[peak]} order${vals[peak] === 1 ? "" : "s"}`}
              </span>
            )}
          </div>
          <div className={`sx-hscroll${isToday ? " mid" : ""}`} ref={scRef}>
          <div className="sx-hscroll-in" style={{ "--n": slots.length }}>
          <div className="td-hours sx-hour-bars" aria-label={`${mode === "revenue" ? "Revenue" : "Orders"} by hour · ${label}`}>
            {isToday && (
              <span className="td-now" style={{ left: `${nowPct}%` }} aria-hidden="true">
                <em>Now · {nowLabel}</em>
              </span>
            )}
            {slots.map((h, k) => {
              const i = (h + 24) % 24;
              const past = h < 0;
              const isNow = isToday && h === hourNow;
              const future = isToday && h > hourNow;
              const v = past ? prev[i] || 0 : h > 23 ? 0 : vals[i];
              const n = past ? prevHours?.[i] || 0 : hours[i];
              const rev = past ? prevRev?.[i] || 0 : hoursRev[i];
              const pct = v > 0 ? Math.max(8, (v / top) * 100) : 3;
              const cls = `td-hr${isNow ? (v > 0 ? " now has" : " now empty") : ""}${future ? " later" : ""}${past ? " prev" : ""}${isToday && (h === 0 || h === 24) && k ? " newday" : ""}${v > 0 ? " has" : ""}`;
              return (
                <span key={h} className={cls} data-mid={h === focusHour ? "" : undefined}>
                  {v > 0 && (
                    <motion.b
                      className="td-hr-n"
                      initial={{ opacity: 0, x: "-50%", y: 4 }}
                      animate={seen ? { opacity: 1, x: "-50%", y: -3, bottom: `${pct}%` } : { opacity: 0, x: "-50%", y: 4, bottom: "0%" }}
                      transition={{ duration: 0.5, delay: seen ? 0.25 + k * 0.02 : 0, ease: [0.22, 1, 0.36, 1] }}
                    >
                      {mode === "revenue" ? shortRs(v) : v}
                    </motion.b>
                  )}
                  <motion.i
                    initial={{ height: "0%" }}
                    animate={{ height: seen ? `${pct}%` : "0%" }}
                    transition={{ duration: 0.6, delay: seen ? k * 0.02 : 0, ease: [0.22, 1, 0.36, 1] }}
                  />
                  {mode === "orders" && usual[i] >= 0.25 && (
                    <s style={{ bottom: `${(usual[i] / top) * 100}%`, opacity: seen ? 1 : 0 }} />
                  )}
                  <span className="td-tip" role="tooltip">
                    <strong>
                      {past ? "Yesterday, " : h > 23 ? "Tomorrow, " : ""}
                      {hourLabel(i)} – {hourLabel((i + 1) % 24)}
                    </strong>
                    {future ? (
                      <>Not yet · usually {usual[i].toFixed(1)} orders</>
                    ) : (
                      <>
                        {n} order{n === 1 ? "" : "s"}
                        {n > 0 && ` · ₹${Math.round(rev).toLocaleString("en-IN")}`}
                        <br />
                        usually {usual[i].toFixed(1)} orders
                      </>
                    )}
                  </span>
                </span>
              );
            })}
          </div>
          <HourAxis slots={slots} focus={focusHour} isToday={isToday} />
          </div>
          </div>
          {mode === "orders" && (
            <p className="sx-hours-key">
              <i /> Usual for this hour (last 14 days)
            </p>
          )}
        </div>
      )}
    </div>
  );
}

// Pace: how far through the period vs how much of last period's total is in.
// A verdict up top, then bars that fill when scrolled into view, each with a
// "today" marker at the share of time gone.
function PaceCard({ pace: p, revenue, orders, range }) {
  const ref = useRef(null);
  const seen = useInView(ref, { once: true, amount: 0.3 });
  const revPct = p.prevRev ? Math.round((revenue / p.prevRev) * 100) : null;
  const ordPct = p.prevN ? Math.round((orders / p.prevN) * 100) : null;
  const lead = revPct != null ? revPct - p.timePct : null;
  const projPct = revPct != null && p.timePct ? Math.round((revPct / p.timePct) * 100) : null;
  const ahead = lead != null && lead >= 0;
  const bars = [
    { k: "Time gone", v: `Day ${p.dayNo} of ${p.totalDays}`, pct: p.timePct, tone: "time" },
    ...(revPct != null
      ? [{ k: "Revenue", v: `₹${revenue.toLocaleString("en-IN")} of ₹${p.prevRev.toLocaleString("en-IN")}`, pct: revPct, tone: revPct >= p.timePct ? "ahead" : "behind", mark: true }]
      : []),
    ...(ordPct != null
      ? [{ k: "Orders", v: `${orders} of ${p.prevN}`, pct: ordPct, tone: ordPct >= p.timePct ? "ahead" : "behind", mark: true }]
      : []),
  ];
  return (
    <div className="sx-card sx-list sx-pace-card" ref={ref}>
      <header className="sx-head">
        <div className="sx-head-t">
          <h2>Pace</h2>
          <p>
            {range}
            <span className="sx-cmp">vs all of {p.prevLabel}</span>
          </p>
        </div>
      </header>
      {lead != null && (
        <div className={`sx-verdict ${ahead ? "up" : "down"}`}>
          <span className="sx-verdict-ic" aria-hidden="true">
            {ahead ? <TrendingUp size={18} /> : <TrendingDown size={18} />}
          </span>
          <span>
            <b>{ahead ? `Ahead of ${p.prevLabel}` : `Behind ${p.prevLabel}`} by {Math.abs(lead)} pts</b>
            <small>
              {p.timePct}% of the time gone, {revPct}% of {p.prevLabel}&apos;s revenue in
              {projPct ? ` · on course for ${projPct}% of it` : ""}
            </small>
          </span>
        </div>
      )}
      <div className="sx-pace-bars">
        {bars.map((r, i) => (
          <div className="sx-pace-row" key={r.k}>
            <div className="sx-pace-top">
              <span>{r.k}</span>
              <span>
                {r.v} · <b>{r.pct}%</b>
              </span>
            </div>
            <span className={`sx-pace-bar ${r.tone}`}>
              <motion.i
                initial={{ width: "0%" }}
                animate={{ width: seen ? `${Math.min(100, r.pct)}%` : "0%" }}
                transition={{ duration: 0.8, delay: seen ? 0.1 + i * 0.12 : 0, ease: [0.22, 1, 0.36, 1] }}
              />
              {r.mark && (
                <b style={{ left: `${Math.min(100, p.timePct)}%`, opacity: seen ? 1 : 0 }} title={`Time gone: ${p.timePct}%`} />
              )}
            </span>
          </div>
        ))}
        <p className="sx-hours-key">
          <i className="sx-mark-key" /> Where you&apos;d be at an even pace ({p.timePct}%)
        </p>
      </div>
    </div>
  );
}

// Key–value list that fades rows in one by one when it scrolls into view.
function SxKvList({ title, info, rows, loading = false, bars = false, sub = "" }) {
  const ref = useRef(null);
  // bars: each row gets a progress bar sized against the biggest row
  // (r.bar = a number), or r.pct (0–100) when it is already a share.
  const maxBar = bars ? Math.max(1, ...(rows || []).map((r) => Number(r.bar) || 0)) : 1;
  const seen = useInView(ref, { once: true, margin: "0px 0px -15% 0px" });
  const ready = seen && !loading && rows?.length > 0;
  return (
    <div className={`sx-card sx-list sx-kv${bars ? " sx-kv-bars" : ""}`}>
      <header className="sx-head">
        <div className="sx-head-t">
          <h2>
            {title}
            {info ? (
              <span className="an-info" tabIndex={0} data-info={info} aria-label={info}>
                i
              </span>
            ) : null}
          </h2>
          {sub ? <p>{sub}</p> : null}
        </div>
      </header>
      {/* Placeholder rows until the card is on screen and its data is in. */}
      <div ref={ref}>
        {!ready ? (
          <ul className="sx-kv-skel" aria-busy="true" aria-label="Loading">
            {[0, 1, 2, 3].map((n) => (
              <li key={n} style={{ "--i": n }}>
                <i />
                <i />
              </li>
            ))}
          </ul>
        ) : (
          <motion.ul
            initial="hide"
            animate="show"
            variants={{ show: { transition: { staggerChildren: 0.06 } } }}
          >
            {rows.map((r) => (
              <motion.li
                key={r.k}
                className={r.hi ? "hi" : ""}
                variants={{
                  hide: { opacity: 0, y: 8 },
                  show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.22, 1, 0.36, 1] } },
                }}
              >
                <span>{r.k}</span>
                <b>
                  {r.v}
                  {r.sub ? <small>{r.sub}</small> : null}
                </b>
                {bars && (r.bar != null || r.pct != null) ? (
                  <i className="sx-kv-track" aria-hidden="true">
                    <motion.i
                      initial={{ width: 0 }}
                      animate={{ width: `${Math.min(100, r.pct != null ? r.pct : ((Number(r.bar) || 0) / maxBar) * 100)}%` }}
                      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
                    />
                  </i>
                ) : null}
              </motion.li>
            ))}
          </motion.ul>
        )}
      </div>
    </div>
  );
}

function VisitorsByHour({ days = 1 }) {
  const [st, setSt] = useState({ days: 0, data: null, err: false });
  useEffect(() => {
    let stop = false;
    const hit = visitsCache.get(days);
    if (hit && Date.now() - hit.at < 120000) return;
    let code = "";
    try {
      code = sessionStorage.getItem("admin_code") || localStorage.getItem("admin_code") || "";
    } catch {}
    fetch(`/api/admin/visits?days=${days}`, { headers: { "x-admin-code": code }, cache: "no-store" })
      .then((r) => r.json())
      .then((j) => {
        if (stop) return;
        if (!j?.ok) return setSt({ days, data: null, err: true });
        visitsCache.set(days, { at: Date.now(), data: j });
        setSt({ days, data: j, err: false });
      })
      .catch(() => !stop && setSt({ days, data: null, err: true }));
    return () => {
      stop = true;
    };
  }, [days]);
  const mine = st.days === days;
  const data = (mine && st.data) || visitsCache.get(days)?.data || null;
  const err = mine && st.err && !data;

  const hl = (h) => `${h % 12 === 0 ? 12 : h % 12} ${h < 12 ? "am" : "pm"}`;
  const hours = data?.hours || [];
  const top = Math.max(1, ...hours.map((x) => x.visits));
  const peak = hours.reduce((bi, x, i, arr) => (x.visits > (arr[bi]?.visits || 0) ? i : bi), 0);
  const rate = data?.visits ? Math.round((data.converted / data.visits) * 1000) / 10 : 0;
  const nowH = new Date().getHours();
  const slots = hourSlots(days === 1, nowH);
  const prev = slots[0] < 0 ? data?.prev || [] : [];
  const vTop = Math.max(top, ...prev.slice(slots[0]).map((x) => x.visits));
  const focus = days === 1 ? nowH : peak;
  const scRef = useCenterNow(`${days}|${focus}|${!!data}`);
  return (
    <div className="vh">
      <div className="td-card-h td-hh vh-h">
        <span>Visitors by hour{days === 1 ? " today" : ` · last ${days} days`}</span>
        {data && (
          <span className="td-hh-stats">
            <b>{data.visits}</b> landed · <b>{rate}%</b> ordered
          </span>
        )}
      </div>
      {err ? (
        <div className="vh-empty">Couldn’t load visitors from the Timers tab.</div>
      ) : !data ? (
        <div className="sx-skel-bars" role="status" aria-label="Loading visitors">
          {Array.from({ length: 24 }, (_, i) => (
            <i key={i} style={{ height: `${22 + ((i * 37) % 60)}%`, animationDelay: `${i * 40}ms` }} />
          ))}
        </div>
      ) : (
        <>
          <div className="vh-legend">
            <span><i className="vh-dot conv" /> Ordered <b>{data.converted}</b></span>
            <span><i className="vh-dot not" /> Didn’t order <b>{data.visits - data.converted}</b></span>
            {data.visits > 0 && <span className="vh-peak">Peak <b>{hl(peak)}</b></span>}
          </div>
          <div className={`sx-hscroll${days === 1 ? " mid" : ""}`} ref={scRef}>
          <div className="sx-hscroll-in" style={{ "--n": slots.length }}>
          <div className="vh-bars sx-grow-in" role="img" aria-label={`${data.visits} visitors, ${data.converted} ordered`}>
            {slots.map((h, k) => {
              const i = (h + 24) % 24;
              const x = (h < 0 ? prev[i] : h > 23 ? null : hours[i]) || { visits: 0, converted: 0 };
              const later = days === 1 && h > nowH;
              const not = x.visits - x.converted;
              return (
                <span
                  key={h}
                  style={{ "--i": k }}
                  className={`vh-col${later ? " later" : ""}${h < 0 ? " prev" : ""}${days === 1 && h === nowH ? " now" : ""}`}
                  data-mid={h === focus ? "" : undefined}
                  data-tip={later || (h < 0 && !data.prev) ? undefined : `${h < 0 ? "Yesterday, " : ""}${hl(i)} – ${hl((i + 1) % 24)}: ${x.visits} landed · ${x.converted} ordered · ${not} didn’t`}
                >
                  <span className="vh-stack" style={{ height: `${x.visits ? Math.max(6, (x.visits / vTop) * 100) : 0}%` }}>
                    {not > 0 && <i className="not" style={{ flexGrow: not }} />}
                    {x.converted > 0 && <i className="conv" style={{ flexGrow: x.converted }} />}
                  </span>
                </span>
              );
            })}
          </div>
          <HourAxis slots={slots} focus={focus} isToday={days === 1} className="vh-x" />
          </div>
          </div>
        </>
      )}
      {data?.carts && <CartsByHour carts={data.carts} days={days} hl={hl} nowH={nowH} />}
    </div>
  );
}

// Order's state / city, tidied (trimmed, title-cased) so "karnataka " and
// "Karnataka" group together.
const tidyPlace = (v) =>
  String(v || "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
const placeOf = (o) => ({ state: tidyPlace(o["State"]), city: tidyPlace(o["City"]) });

// Orders list → filter by state, then (optionally) a city inside it. Counts
// come from the list as currently filtered (status, payment, search, dates).
function PlaceFilterSheet({ orders, value, onChange, onClose }) {
  const [st, setSt] = useState(value.state || "");
  const [q, setQ] = useState("");
  const states = useMemo(() => {
    const m = new Map();
    (orders || []).forEach((o) => {
      const { state, city } = placeOf(o);
      const k = state || "Unknown";
      if (!m.has(k)) m.set(k, { name: k, n: 0, cities: new Map() });
      const e = m.get(k);
      e.n += 1;
      const c = city || "Unknown";
      e.cities.set(c, (e.cities.get(c) || 0) + 1);
    });
    return [...m.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  }, [orders]);
  const total = (orders || []).length;
  const ql = q.trim().toLowerCase();
  const cur = st ? states.find((x) => x.name === st) : null;
  const rows = cur
    ? [...cur.cities.entries()].map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name))
    : states;
  const shown = ql ? rows.filter((r) => r.name.toLowerCase().includes(ql)) : rows;
  const top = Math.max(1, ...rows.map((r) => r.n));
  const pick = (v) => {
    onChange(v);
    onClose();
  };
  return (
    <AdminSheet title={cur ? `${cur.name} · cities` : "Filter by state & city"} onClose={onClose}>
      <div className="pf">
        {cur ? (
          <button type="button" className="pf-back" onClick={() => { setSt(""); setQ(""); }}>
            <ChevronLeft size={15} /> All states
          </button>
        ) : null}
        <input
          className="pf-search"
          type="search"
          placeholder={cur ? "Search city" : "Search state"}
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <ul className="pf-list">
          <li>
            <button
              type="button"
              className={`pf-row pf-all${cur ? (value.state === cur.name && !value.city ? " on" : "") : !value.state && !value.city ? " on" : ""}`}
              onClick={() => pick(cur ? { state: cur.name, city: "" } : { state: "", city: "" })}
            >
              <span className="pf-name">{cur ? `All of ${cur.name}` : "All states"}</span>
              <b>{cur ? cur.n : total}</b>
            </button>
          </li>
          {shown.map((r) => {
            const on = cur ? value.state === cur.name && value.city === r.name : value.state === r.name && !value.city;
            return (
              <li key={r.name}>
                <div className={`pf-row${on ? " on" : ""}`}>
                  <button
                    type="button"
                    className="pf-main"
                    onClick={() => pick(cur ? { state: cur.name, city: r.name } : { state: r.name, city: "" })}
                  >
                    <span className="pf-name">{r.name}</span>
                    <i className="pf-bar"><i style={{ width: `${(r.n / top) * 100}%` }} /></i>
                    <b>{r.n}</b>
                  </button>
                  {!cur && (
                    <button
                      type="button"
                      className="pf-drill"
                      onClick={() => { setSt(r.name); setQ(""); }}
                      aria-label={`Cities in ${r.name}`}
                    >
                      {r.cities.size} {r.cities.size === 1 ? "city" : "cities"} <ChevronRight size={14} />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
          {!shown.length && <li className="pf-empty">Nothing matches “{q}”.</li>}
        </ul>
      </div>
    </AdminSheet>
  );
}

// Gross profit tile → every book sold in the window: copies, what it sold
// for, what it cost us and the profit on it. The footer adds the order-level
// bits (shipping / add-ons / discounts, India Post postage) so it lands on
// the same gross profit the tile shows.
function GrossProfitSheet({ orders, title, total, onClose }) {
  const [sortBy, setSortBy] = useState("profit");
  const data = useMemo(() => {
    const map = {};
    let lineSales = 0;
    let revenue = 0;
    let postage = 0;
    (orders || []).forEach((o) => {
      revenue += Number(o.revenue) || 0;
      postage += Number(o.deliveryCost) || 0;
      (o.parsedBooks || []).forEach((line) => {
        const name = String(line.name || "").trim();
        if (!name) return;
        const b = BOOK_BY_NAME[name.toLowerCase()];
        const qty = Number(line.quantity) || 1;
        const sold = Number(line.total) || (Number(line.price) || 0) * qty;
        lineSales += sold;
        if (!map[name]) map[name] = { name, img: getBookImage(name) || "", qty: 0, sold: 0, unitCost: b ? Number(getBookCost(b.id)) || 0 : 0, matched: !!b, orders: 0 };
        map[name].qty += qty;
        map[name].sold += sold;
        map[name].orders += 1;
      });
    });
    const rows = Object.values(map).map((r) => {
      const cost = r.unitCost * r.qty;
      return { ...r, cost, profit: r.sold - cost, margin: r.sold ? ((r.sold - cost) / r.sold) * 100 : 0 };
    });
    const bk = rows.reduce((a, r) => ({ qty: a.qty + r.qty, sold: a.sold + r.sold, cost: a.cost + r.cost, profit: a.profit + r.profit }), { qty: 0, sold: 0, cost: 0, profit: 0 });
    return { rows, bk, other: revenue - lineSales, postage, revenue };
  }, [orders]);
  const rows = [...data.rows].sort((a, b) =>
    sortBy === "qty" ? b.qty - a.qty || b.profit - a.profit : sortBy === "margin" ? b.margin - a.margin : b.profit - a.profit,
  );
  const rs = (n) => `${n < 0 ? "−" : ""}₹${Math.abs(Math.round(n || 0)).toLocaleString("en-IN")}`;
  const bestProfit = Math.max(1, ...rows.map((r) => r.profit));
  return (
    <AdminSheet title={title} onClose={onClose}>
      <div className="gp">
        <div className="gp-sum">
          <div><span>Books sold for</span><b>{rs(data.bk.sold)}</b></div>
          <div><span>Books cost</span><b>{rs(data.bk.cost)}</b></div>
          <div className="gp-sum-p"><span>Profit on books</span><b>{rs(data.bk.profit)}</b></div>
        </div>
        <div className="gp-sort" role="radiogroup" aria-label="Sort books">
          {[["profit", "Profit"], ["qty", "Copies"], ["margin", "Margin"]].map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={sortBy === k} className={sortBy === k ? "on" : ""} onClick={() => setSortBy(k)}>
              {l}
            </button>
          ))}
          <span className="gp-count">{rows.length} titles · {data.bk.qty} copies</span>
        </div>
        {!rows.length ? (
          <div className="gp-empty">No books sold in this period.</div>
        ) : (
          <ul className="gp-list">
            {rows.map((r) => (
              <li key={r.name} className="gp-row">
                {r.img ? <img src={r.img} alt="" loading="lazy" /> : <span className="gp-noimg" />}
                <div className="gp-mid">
                  <b>{r.name}</b>
                  <span>
                    {r.qty} cop{r.qty === 1 ? "y" : "ies"} · sold {rs(r.sold)} · cost {r.matched ? `${rs(r.cost)} (${rs(r.unitCost)} each)` : "not set"}
                  </span>
                  <i className="gp-bar"><i style={{ width: `${Math.max(0, (r.profit / bestProfit) * 100)}%` }} /></i>
                </div>
                <div className={`gp-p${r.profit < 0 ? " neg" : ""}`}>
                  <b>{rs(r.profit)}</b>
                  <span>{Math.round(r.margin)}%</span>
                </div>
              </li>
            ))}
          </ul>
        )}
        <div className="gp-foot">
          <div><span>Profit on books</span><b>{rs(data.bk.profit)}</b></div>
          <div><span>Shipping, add-ons &amp; discounts</span><b>{data.other >= 0 ? "+" : ""}{rs(data.other)}</b></div>
          <div><span>India Post postage (by weight)</span><b>−{rs(data.postage).replace("−", "")}</b></div>
          <div className="gp-foot-t"><span>Gross profit</span><b>{rs(total)}</b></div>
        </div>
      </div>
    </AdminSheet>
  );
}

// Bags started per hour ("Abandoned Cart" tab), ordered vs still in the bag.
function CartsByHour({ carts, days, hl, nowH }) {
  const [selH, setSelH] = useState(null); // hour whose carts are listed below
  const hours = carts.hours || [];
  const top = Math.max(1, ...hours.map((x) => x.carts));
  const peak = hours.reduce((bi, x, i, arr) => (x.carts > (arr[bi]?.carts || 0) ? i : bi), 0);
  const open = carts.total - carts.converted;
  const rate = carts.total ? Math.round((carts.converted / carts.total) * 1000) / 10 : 0;
  const slots = hourSlots(days === 1, nowH);
  const prev = slots[0] < 0 ? carts.prev || [] : [];
  const vTop = Math.max(top, ...prev.slice(slots[0]).map((x) => x.carts));
  const focus = days === 1 ? nowH : peak;
  const scRef = useCenterNow(`${days}|${focus}`);
  return (
    <div className="vh vh-carts">
      <div className="td-card-h td-hh vh-h">
        <span>Carts by hour{days === 1 ? " today" : ` · last ${days} days`}</span>
        <span className="td-hh-stats">
          <b>{carts.total}</b> started · <b>{rate}%</b> ordered
        </span>
      </div>
      <div className="vh-legend">
        <span><i className="vh-dot conv" /> Ordered <b>{carts.converted}</b></span>
        <span>
          <i className="vh-dot ab" /> Abandoned <b>{open}</b>
          {carts.openValue > 0 && <> · ₹{carts.openValue.toLocaleString("en-IN")}</>}
        </span>
        {carts.total > 0 && <span className="vh-peak">Peak <b>{hl(peak)}</b></span>}
      </div>
      <div className={`sx-hscroll${days === 1 ? " mid" : ""}`} ref={scRef}>
      <div className="sx-hscroll-in" style={{ "--n": slots.length }}>
      <div className="vh-bars" role="img" aria-label={`${carts.total} carts, ${carts.converted} ordered, ${open} abandoned`}>
        {slots.map((h) => {
          const i = (h + 24) % 24;
          const own = h >= 0 && h < 24;
          const x = (h < 0 ? prev[i] : own ? hours[i] : null) || { carts: 0, converted: 0 };
          const later = days === 1 && h > nowH;
          const ab = x.carts - x.converted;
          return (
            <span
              key={h}
              className={`vh-col${later ? " later" : ""}${h < 0 ? " prev" : ""}${days === 1 && h === nowH ? " now" : ""}${own && selH === i ? " sel" : ""}`}
              data-mid={h === focus ? "" : undefined}
              data-tip={later || (h < 0 && !carts.prev) ? undefined : `${h < 0 ? "Yesterday, " : ""}${hl(i)} – ${hl((i + 1) % 24)}: ${x.carts} carts · ${x.converted} ordered · ${ab} abandoned`}
              onMouseEnter={(e) => {
                if (own && x.carts && e.nativeEvent?.pointerType !== "touch") setSelH(i);
              }}
              onClick={() => own && x.carts && setSelH((cur) => (cur === i ? null : i))}
            >
              <span className="vh-stack" style={{ height: `${x.carts ? Math.max(6, (x.carts / vTop) * 100) : 0}%` }}>
                {ab > 0 && <i className="ab" style={{ flexGrow: ab }} />}
                {x.converted > 0 && <i className="conv" style={{ flexGrow: x.converted }} />}
              </span>
            </span>
          );
        })}
      </div>
      <HourAxis slots={slots} focus={focus} isToday={days === 1} className="vh-x" />
      </div>
      </div>
      {selH !== null ? (
        <CartHourList carts={carts} h={selH} days={days} hl={hl} onClose={() => setSelH(null)} />
      ) : carts.total > 0 && carts.list ? (
        <div className="vc-hint">Tap a bar to see its carts, books and offers</div>
      ) : null}
    </div>
  );
}

// The carts started in one hour: who (name / phone), the books in the bag,
// offers claimed, bag value, and whether it turned into an order.
function CartHourList({ carts, h, days, hl, onClose }) {
  const list = (carts.list || []).filter((c) => c.h === h);
  // Abandoned first (they need a nudge), newest first inside each group.
  const rows = [...list].sort((a, b) => Number(a.ordered) - Number(b.ordered) || b.at - a.at);
  const open = list.filter((c) => !c.ordered);
  const openVal = open.reduce((s, c) => s + (c.value || 0), 0);
  const ordVal = list.filter((c) => c.ordered).reduce((s, c) => s + (c.value || 0), 0);
  const rs = (n) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
  const when = (t) => {
    const d = new Date(t);
    const time = d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true });
    return days === 1 ? time : `${d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · ${time}`;
  };
  return (
    <div className="vc-panel">
      <div className="vc-head">
        <div>
          <b>{hl(h)} – {hl((h + 1) % 24)}</b>
          <span>
            {list.length} cart{list.length === 1 ? "" : "s"} · {list.length - open.length} ordered · {open.length} abandoned
          </span>
        </div>
        <button type="button" className="vc-x" onClick={onClose} aria-label="Close cart list">
          <X size={15} />
        </button>
      </div>
      <div className="vc-sum">
        <span className="vc-sum-ab">Abandoned <b>{rs(openVal)}</b></span>
        <span className="vc-sum-ok">Ordered <b>{rs(ordVal)}</b></span>
      </div>
      {!rows.length ? (
        <div className="vc-empty">No cart details for this hour.</div>
      ) : (
        <ul className="vc-list">
          {rows.map((c, i) => {
            const books = c.books ? c.books.split(/,\s+/).filter(Boolean) : [];
            const offers = c.offers ? c.offers.split(/,\s*/).filter(Boolean) : [];
            return (
              <li key={`${c.at}-${i}`} className={`vc-row ${c.ordered ? "ok" : "ab"}`}>
                <div className="vc-top">
                  <div className="vc-who">
                    <b>{c.name || (c.phone ? "Shopper" : "Unknown shopper")}</b>
                    {c.phone ? (
                      <span className="vc-phone">
                        <a href={`tel:+91${c.phone}`}><Phone size={11} /> {c.phone}</a>
                        <a
                          className="vc-wa"
                          href={`https://wa.me/91${c.phone}`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          <MessageCircle size={11} /> WhatsApp
                        </a>
                      </span>
                    ) : (
                      <span className="vc-nophone">No number{c.device ? ` · device …${c.device}` : ""}</span>
                    )}
                  </div>
                  <div className="vc-val">
                    <b>{rs(c.value)}</b>
                    <span className={`vc-badge ${c.ordered ? "ok" : "ab"}`}>
                      {c.ordered ? (c.orderId ? `Ordered · ${c.orderId}` : "Ordered") : "Abandoned"}
                    </span>
                  </div>
                </div>
                {books.length > 0 && (
                  <div className="vc-books">
                    <span className="vc-lbl">{c.items || books.length} book{(c.items || books.length) === 1 ? "" : "s"}</span>
                    {books.join(" · ")}
                  </div>
                )}
                <div className="vc-meta">
                  <span>{when(c.at)}</span>
                  {offers.length ? (
                    offers.map((o) => (
                      <span key={o} className="vc-offer"><Gift size={11} /> {o}</span>
                    ))
                  ) : (
                    <span className="vc-nooffer">No offer claimed</span>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// Sheets and modals are portaled out of the page so they sit fixed to the
// screen. They render into a body-level host that carries the page theme
// classes, so they share the console tokens (and dark mode) instead of
// falling back to the storefront styles.
const MO_PORTAL_ID = "mo-portal-host";
const moPortalTarget = () =>
  document.getElementById(MO_PORTAL_ID) || document.body;

// "All done" feedback: a short vibration + a two-note chime (Web Audio, no file).
function doneBuzz(ok = true) {
  try {
    navigator.vibrate?.(ok ? [40, 60, 90] : [120, 80, 120]);
  } catch {}
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const notes = ok ? [880, 1318.5] : [440, 330];
    notes.forEach((f, i) => {
      const t = ctx.currentTime + i * 0.14;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.34);
    });
    setTimeout(() => ctx.close?.(), 800);
  } catch {}
}

// Toggleable analytics sections (Customize panel).
// Top-level page sections for the scrollable navigation tabs.
// Every page in the console. `view` is the ?view= URL name, so each page has
// its own link and the browser Back button walks through them.
const SECTION_TABS = [
  { key: "analytics", view: "home", label: "Home", short: "Home", Icon: LayoutDashboard },
  { key: "orders", view: "orders", label: "Orders", short: "Orders", Icon: ShoppingBag },
  { key: "confirm", view: "confirm", label: "Confirm orders", short: "Confirm", Icon: ClipboardCheck },
  { key: "track", view: "track", label: "Track orders", short: "Track", Icon: Radar },
  { key: "settings", view: "settings", label: "Settings", short: "Settings", Icon: Settings },
  { key: "book", view: "dispatch", label: "Dispatch", short: "Dispatch", Icon: Package },
  { key: "users", view: "users", label: "Users", short: "Users", Icon: Users },
  { key: "timers", view: "visitors", label: "Visitors", short: "Visitors", Icon: Timer },
  { key: "rewards", view: "scratch-gifts", label: "Scratch and gifts", short: "Scratch", Icon: Gift },
  { key: "batch", view: "batch", label: "Batch labels", short: "Batch", Icon: Printer },
  { key: "live", view: "live-status", label: "Live status", short: "Live", Icon: Radar },
  { key: "paid", view: "mark-paid", label: "Mark paid", short: "Paid", Icon: IndianRupee },
  { key: "deliv", view: "mark-delivered", label: "Mark delivered", short: "Delivered", Icon: CheckCircle },
  { key: "carts", view: "abandoned-carts", label: "Abandoned carts", short: "Carts", Icon: ShoppingBag },
  { key: "notes", view: "notes", label: "Team notes", short: "Notes", Icon: StickyNote },
  { key: "postbook", view: "post-bookings", label: "Post bookings", short: "Bookings", Icon: Truck },
  { key: "parcel", view: "parcel-updates", label: "Parcel updates", short: "Parcels", Icon: MapPin },
  { key: "collect", view: "collections", label: "Collections", short: "Money", Icon: Wallet },
  { key: "lookup", view: "customer-lookup", label: "Customer lookup", short: "Lookup", Icon: Search },
  { key: "slog", view: "status-log", label: "Status log", short: "Log", Icon: History },
  { key: "scan", view: "scan-orders", label: "Scan orders", short: "Scan", Icon: ScanLine },
  { key: "ipmerge", view: "merge-files", label: "Merge India Post files", short: "Merge", Icon: Layers },
  { key: "product", view: "create-product", label: "Create product", short: "Product", Icon: ShoppingBag },
  { key: "utm", view: "utm-links", label: "UTM links", short: "UTM", Icon: ExternalLink },
];
// Track page shows only "Paste & match"; its other sections are their own
// pages (opened from Settings). Page key → the section it renders.
// India Post's own Track & Trace box (the old trackconsignment.aspx pages are gone).
const INDIA_POST_TRACK_URL = "https://www.indiapost.gov.in/#trackandtrace";
const TRACK_PAGES = { track: "paste", live: "live", paid: "paid", deliv: "deliv", carts: "carts", notes: "notes" };
// Bottom bar / main rail: the four daily pages. Everything else lives in
// Settings (top-right gear).
const MAIN_TABS = ["analytics", "orders", "confirm", "track"];
const FRAME_TABS = [...MAIN_TABS, "settings"].map((k) => SECTION_TABS.find((t) => t.key === k));
const routeFromUrl = () => {
  if (typeof window === "undefined") return { tab: "analytics", sub: "" };
  const q = new URLSearchParams(window.location.search);
  const v = q.get("view");
  const t = SECTION_TABS.find((x) => x.view === v);
  const sub = q.get("sub") || "";
  // Old links (?view=track&sub=notes) open the section's own page.
  if (t?.key === "track" && sub && TRACK_PAGES[sub] && sub !== "paste") return { tab: sub, sub: "" };
  // Create product / UTM links used to be Dispatch sub-tabs.
  if (t?.key === "book" && (sub === "product" || sub === "utm")) return { tab: sub, sub: "" };
  return { tab: t ? t.key : "analytics", sub: t?.key === "track" ? "" : sub };
};

// Custom confetti — small coloured paper bits. `once` makes a single full-
// screen celebratory shower (used by the Celebrate button); otherwise it loops.
// Pure/deterministic (no Math.random in render) and GPU-animated, so repeated
// bursts stay smooth. `seed` varies the layout between overlapping bursts.
function ConfettiFall({ count = 42, once = false, seed = 0 }) {
  const COLORS = [
    "#fb8500",
    "#ffb703",
    "#22c55e",
    "#3b82f6",
    "#ef4444",
    "#a855f7",
    "#ec4899",
    "#14b8a6",
  ];
  const rand = (n, mul) => {
    const x = Math.sin((n + seed * 2.11) * mul) * 10000;
    return x - Math.floor(x);
  };
  const pieces = Array.from({ length: count }).map((_, i) => ({
    i,
    left: rand(i, 12.9898) * 100,
    delay: once ? rand(i, 7.233) * 0.7 : rand(i, 7.233) * 6,
    dur: once ? 1.8 + rand(i, 3.111) * 1.6 : 4 + rand(i, 3.111) * 4,
    drift: (rand(i, 19.19) * 2 - 1) * (once ? 90 : 60),
    rot: (rand(i, 4.57) * 2 - 1) * 540,
    w: 5 + rand(i, 9.73) * 5,
    h: 9 + rand(i, 5.3) * 8,
    color: COLORS[Math.floor(rand(i, 2.17) * COLORS.length)],
    round: rand(i, 1.3) > 0.7,
  }));
  return (
    <div
      className={`confetti-fall${once ? " once" : ""}`}
      aria-hidden="true"
    >
      {pieces.map((p) => (
        <span
          key={p.i}
          className={`confetti-bit${p.round ? " round" : ""}`}
          style={{
            left: `${p.left}%`,
            width: `${p.w}px`,
            height: `${p.h}px`,
            background: p.color,
            "--delay": `${p.delay}s`,
            "--dur": `${p.dur}s`,
            "--drift": `${p.drift}px`,
            "--rot": `${p.rot}deg`,
          }}
        />
      ))}
    </div>
  );
}

/* Motion presets — one place to tune the whole dashboard's feel. */
const EASE_OUT = [0.22, 1, 0.36, 1];

/* Deliberately no `filter`/blur and no exit state here: the section subtree is
   huge, and an exit animation under AnimatePresence `mode="wait"` could leave
   the incoming tab stuck behind a never-finishing outgoing one. Changing the
   key remounts the subtree, so a plain enter animation is both safer and
   snappier. */
const SECTION_MOTION = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.28, ease: EASE_OUT },
};

const PILL_SPRING = { type: "spring", stiffness: 420, damping: 34, mass: 0.7 };

// Status options for the Track & notify quick status editor (includes the
// extra "Money received" state on top of the usual delivery stages).
// Set from the India Post tracking file when a parcel is "Item Kept on Hold".
const HOLD_STATUS = "On hold by India Post";
const OFD_STATUS = "Out for Delivery";
// India Post's page for tracking many articles at once (paste the copied IDs).
// Bills carried by a Mark paid link (#bills=…). Read before anything on the
// page can rewrite the address.
const BILLS_LINK = { hash: typeof window !== "undefined" && window.location.hash.startsWith("#bills=") ? window.location.hash : "" };
const dropBillsLink = () => {
  BILLS_LINK.hash = "";
  if (window.location.hash.startsWith("#bills="))
    window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
};
const INDIA_POST_TRACK = "https://app.indiapost.gov.in/customer-selfservice/track";
// Cancelled orders have no parcel to follow, so Track leaves them out. Refunds
// and returns count too: they are what a cancelled order turns into next.
const isOffTrack = (status) => /cancel|refund|return|\brto\b/i.test(String(status || ""));
// Status filters that have their own tab, so they need no filter chip.
const STATUS_TAB = /^(all|active|refunds|refunds-done|phase:.+)$/;

// WhatsApp messages offered on Track: parcel updates first, the rest after.
const TRACK_FIRST = [TP_KEY, "delivered", "collect", "shipped", "transit", "ofd"];
let trackWaList;
const trackWa = () =>
  (trackWaList ||= waMessages({})
    .map(({ key, label }) => ({ key, label }))
    .sort((a, b) => TRACK_FIRST.indexOf(b.key) - TRACK_FIRST.indexOf(a.key)));
const TRACK_STATUS_OPTIONS = [
  "Unconfirmed",
  "Pending payment",
  "Pending",
  "Processing",
  "Getting Shipped",
  "Shipped",
  "In Transit",
  "Out for Delivery",
  "Delivered",
  "Money received",
  "On hold",
  HOLD_STATUS,
  "Cancelled",
  REFUND_IN_PROCESS,
  REFUND_DONE,
];

// Active = Getting Shipped OR Processing OR Confirmed OR In Transit without a
// tracking ID — and never unconfirmed rows. The Orders tab's default view.
// Search match for one order: name, order ID, phone, pincode, city,
// tracking ID, address or any book title.
const orderMatchesQuery = (order, q) => {
  const qq = String(q || "").trim().toLowerCase();
  if (!qq) return true;
  const digits = qq.replace(/\D/g, "");
  const has = (v) => String(v || "").toLowerCase().includes(qq);
  if (
    has(order["Customer Name"]) ||
    has(order["Order ID"]) ||
    has(order["City"]) ||
    has(order["State"]) ||
    has(order["Address"]) ||
    has(order["Shipping ID"])
  )
    return true;
  if (
    digits.length >= 3 &&
    (String(order["Phone Number"] || "").replace(/\D/g, "").includes(digits) ||
      String(order["Pincode"] || "").includes(digits))
  )
    return true;
  return (order.parsedBooks || []).some((b) => has(b.name));
};

// "🛵 Out for delivery" → ["🛵", "Out for delivery"] (email template rows
// show the emoji in its own tile).
const splitLeadEmoji = (label) => {
  const str = String(label || "");
  const m = str.match(/^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)\s*/u);
  return m ? [m[1], str.slice(m[0].length)] : ["✉️", str];
};

const isActiveOrder = (order) => {
  const s = order["Order Status"] || "";
  const sl = s.toLowerCase();
  if (/unconfirmed/.test(sl)) return false;
  const hasTracking = String(order["Shipping ID"] || "").trim() !== "";
  return (
    sl.includes("processing") ||
    sl.includes("getting shipped") ||
    sl.includes("confirmed") ||
    (s === "In Transit" && !hasTracking)
  );
};

// The fulfilment flow, in order. Every order sits in exactly one phase, so
// the Orders tab can show the pipeline as a stepper with live counts.
const ORDER_PHASES = [
  { key: "confirm", label: "To confirm", hint: "Unconfirmed · pending payment" },
  { key: "pack", label: "Pending orders", hint: "Needs action" },
  { key: "ship", label: "To ship", hint: "Processing · needs tracking ID" },
  { key: "transit", label: "In transit", hint: "Shipped · on the way" },
  { key: "ofd", label: "Out for delivery", hint: "With the postman today" },
  { key: "delivered", label: "Delivered", hint: "Payment not marked" },
  { key: "closed", label: "Paid & closed", hint: "Money received" },
  { key: "issues", label: "Exceptions", hint: "Hold · cancelled · returned · refunds" },
];
const phaseOf = (order) => {
  const s = String(order["Order Status"] || "").toLowerCase();
  const tracked = String(order["Shipping ID"] || "").trim() !== "";
  if (/unconfirmed|pending\s*payment/.test(s)) return "confirm";
  if (/cancel|return|hold|refund/.test(s)) return "issues";
  if (/money received/.test(s)) return "closed";
  if (/delivered/.test(s) && !/out for/.test(s)) return "delivered";
  if (/getting shipped/.test(s) || (/transit|shipped/.test(s) && !tracked))
    return "ship";
  if (/out for delivery/.test(s)) return "ofd";
  if (/shipped|transit/.test(s)) return "transit";
  // "Pending orders" holds only Pending (or blank) status — everything else
  // still being worked on (Processing, Confirmed…) waits on a tracking ID.
  if (!s.trim() || /pending/.test(s)) return "pack";
  return "ship";
};

// Group a raw "Payment Type" string into a common filter bucket, so the admin
// filter shows a handful of options instead of every exact label variant.
const PAYMENT_BUCKETS = [
  "UPI / Online",
  "₹99 advance",
  "Cash on Delivery",
  "Other (Cards/Gift)",
  "WhatsApp",
];
function paymentBucket(raw) {
  const s = String(raw || "").toLowerCase();
  if (!s) return "";
  if (/99\s*advance|advance\s*\(cod\)/.test(s)) return "₹99 advance";
  if (/gift\s*card|gift\s*voucher|credit\s*card|debit\s*card|net\s*banking|amazon/.test(s))
    return "Other (Cards/Gift)";
  if (/whatsapp/.test(s)) return "WhatsApp";
  if (/cash|cod/.test(s)) return "Cash on Delivery";
  if (/upi|online|gpay|google pay|phonepe|paytm|bhim|prepaid/.test(s))
    return "UPI / Online";
  return "Other (Cards/Gift)";
}

// Analytics "lost" orders: Cancelled and Returned only. Pre-cancellation
// (called off before it shipped) is not a loss, so it stays out of the count.
const isPreCancelStatus = (status) => /pre[\s-]*cancel/i.test(String(status || ""));
// Analytics counts only orders whose status means a real, going-ahead order.
const STALE_STATUS_RE = /unconfirm|pending|pre[\s-]*cancel|cancel|refund|on\s*hold|\bhold\b|return|\brto\b|lost|fail/i;
const isCountedStatus = (status) => !STALE_STATUS_RE.test(String(status || ""));

const isLostStatus = (status) => {
  const s = String(status || "");
  return /return/i.test(s) || (/cancel/i.test(s) && !isPreCancelStatus(s));
};

// Status → accent colour for the order-card status chip.
function moStatusColor(status) {
  const s = String(status || "").toLowerCase();
  if (/unconfirmed/.test(s)) return "#e11d48"; // rose — needs verification
  if (/refund\s*in\s*process/.test(s)) return "#d97706"; // amber — refund pending
  if (/refund/.test(s)) return "#0d9488"; // teal — refund sent
  if (/on\s*hold/.test(s)) return "#d97706"; // amber — packaging issue
  if (/cancel|return/.test(s)) return "#dc2626"; // red (returned = cancelled)
  if (/delivered|money received/.test(s)) return "#16a34a"; // green
  if (/out for delivery/.test(s)) return "#4f46e5"; // indigo
  if (/in\s*transit/.test(s)) return "#0891b2"; // cyan
  if (/shipped/.test(s)) return "#7c3aed"; // purple
  if (/processing/.test(s)) return "#2563eb"; // blue
  if (/pending/.test(s)) return "#d97706"; // amber
  return "#6b7280"; // slate default
}



const getStatusIcon = (status) => {
  const statusLower = status?.toLowerCase() || "";
  if (statusLower.includes("delivered"))
    return <CheckCircle size={16} className="text-green" />;
  if (statusLower.includes("shipped"))
    return <Truck size={16} className="text-orange" />;
  if (statusLower.includes("out for delivery"))
    return <Truck size={16} className="text-orange" />;
  if (statusLower.includes("in transit"))
    return <Package size={16} className="text-orange" />;
  return <Clock size={16} className="text-orange" />;
};

const getStatusColor = (status) => {
  const statusLower = status?.toLowerCase() || "";
  if (statusLower.includes("delivered")) return "status-delivered";
  if (statusLower.includes("shipped")) return "status-shipped";
  if (statusLower.includes("out for delivery"))
    return "status-out-for-delivery";
  if (statusLower.includes("in transit")) return "status-in-transit";
  return "status-pending";
};
// --------------------------------------------------------------------




const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];
// Distinct line colours for the 12 monthly run-rate lines.
// What the Home tabs need from this file.
const HOME_LIB = {
  getOrderDate,
  dayKey,
  isCountedStatus,
  isLostStatus,
  isPreCancelStatus,
  placeOf,
  getBookImage,
  getBookCost,
  BOOK_BY_NAME,
  MONTH_LABELS,
  statusOrder: TRACK_STATUS_OPTIONS.map((x) => x.toLowerCase()),
};


// Reusable collapsible accordion section.
// ── India Post copy-paste helpers ──────────────────────────────────────────
// Strip anything the portal rejects (special chars) and collapse whitespace.
// The map pin the customer added at checkout: the "Location URL" column,
// else a "Pinned location: <url>" line inside the address. "" when none.
function pinnedMapOf(o) {
  const col = String((o && o["Location URL"]) || "").trim();
  if (/^https?:\/\//i.test(col)) return col;
  return (String((o && o["Address"]) || "").match(/Pinned location:\s*(https?:\/\/\S+)/i) || [])[1] || "";
}

// Home / Office / Other tag the customer picked at checkout ("" when none).
function addrTypeOf(o) {
  return String((o && o["Address Type"]) || "").trim();
}

function ipSanitize(s) {
  return String(s || "")
    .replace(/[^a-zA-Z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
// Break a sanitised string into <=`size`-char chunks at word boundaries.
function ipChunks(s, size = 30) {
  // Never copy the Google-Maps pinned-location string (or any bare URL) into
  // the India Post autofill — it's not part of the postal address.
  const cleaned = String(s || "")
    .replace(/,?\s*Pinned location:\s*https?:\/\/\S+/gi, "")
    .replace(/https?:\/\/\S+/gi, "")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,·-]+|[\s,·-]+$/g, "")
    .trim();
  const words = ipSanitize(cleaned).split(" ").filter(Boolean);
  const out = [];
  let cur = "";
  for (let w of words) {
    // hard-split any single word longer than the limit
    while (w.length > size) {
      if (cur) {
        out.push(cur);
        cur = "";
      }
      out.push(w.slice(0, size));
      w = w.slice(size);
    }
    if (!cur) cur = w;
    else if ((cur + " " + w).length <= size) cur += " " + w;
    else {
      out.push(cur);
      cur = w;
    }
  }
  if (cur) out.push(cur);
  return out;
}

// Build the India Post autofill payload (userscript reads this exact shape).
// Shared by the expanded card's "Shipping address" section and the always-on
// "Copy JSON" button on the order card.
function buildIpAutofillJson(order, books = [], isCOD = false) {
  const bkCount = (books && books.length) || 1;
  // COD to collect = same figure as the order card and label (no 1.5% cut).
  const codNet = codNetFor({ ...order, "Payment Type": isCOD ? "COD" : "" }).net;
  const ch = ipChunks(order["Address"]);
  return JSON.stringify({
    v: "tbx-ip-1",
    orderId: order["Order ID"] || "",
    isCOD,
    dropPincode: "400017",
    dropOffice: "Dharavi Road S.O",
    mailShape: "Box Type (Non Roll Form)",
    deliveryType: "Normal Delivery",
    weight: "500",
    length: "22",
    width: "13",
    height: String(bkCount),
    codAmount: isCOD ? String(codNet) : "",
    name: ipSanitize(order["Customer Name"]).slice(0, 30),
    mobile: String(order["Phone Number"] || ""),
    addr1: ch[0] || "",
    addr2: [ch[1], ...ch.slice(3)].filter(Boolean).join(", "),
    landmark: ch[2] || "",
    city: order["City"] || "",
    state: order["State"] || "",
    pincode: String(order["Pincode"] || ""),
  });
}

// One field row: label + value + copy icon (India Post booking sheet).
function IpField({ label, value, hint, id, copiedId, onCopy }) {
  const has = value !== undefined && value !== null && String(value) !== "";
  return (
    <div className="ip-field">
      <span className="ip-field-label">{label}</span>
      {has ? (
        <span className="ip-field-val">{value}</span>
      ) : (
        <span className="ip-field-hint">{hint || "—"}</span>
      )}
      {has && (
        <button
          type="button"
          className="ip-copy"
          title="Copy"
          aria-label={`Copy ${label}`}
          onClick={() => onCopy(String(value), id)}
        >
          {copiedId === id ? <Check size={13} /> : <Copy size={13} />}
        </button>
      )}
    </div>
  );
}

// Per-order copy-paste block, ordered exactly like the India Post form flow.
/* Scroll-linked delivery rail shown down the left edge of the booking sheet.
   The full route is drawn as a dashed line; the portion already covered is
   painted solid behind a truck that rides the line as you scroll. Progress is
   spring-smoothed so the truck glides instead of snapping frame to frame. */
function IpTruckRail({ scrollRef, total = 0, booked = 0 }) {
  const { scrollYProgress } = useScroll({ container: scrollRef });
  const progress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 26,
    restDelta: 0.001,
  });
  const top = useTransform(progress, [0, 1], ["0%", "100%"]);
  const scaleY = useTransform(progress, [0, 1], [0, 1]);

  return (
    <div className="ip-rail" aria-hidden="true">
      {/* Dashed line = route still ahead */}
      <div className="ip-rail-track" />
      {/* Solid line = distance already covered */}
      <motion.div className="ip-rail-fill" style={{ scaleY }} />
      <motion.div className="ip-rail-truck" style={{ top }}>
        <span className="ip-rail-truck-badge">
          <Truck size={14} />
        </span>
        {total > 0 && (
          <span className="ip-rail-truck-count">
            {booked}/{total}
          </span>
        )}
      </motion.div>
    </div>
  );
}

function IndiaPostSheet({
  orders,
  copyToClipboard,
  copiedId,
  search = "",
  bypassFilter = false,
  hideHead = false,
  orderNotes = {},
  bookedOrders = {},
  onBook,
  onUnbook,
  scrollRef = null,
  showBooking = false,
  pickChecked = {},
  bookKey = (id, idx) => `${id}::${idx}`,
  weightByOrderId = {},
}) {
  // Per-order tracking-ID drafts, keyed by order id — persisted to
  // localStorage so entries survive reloads and can be bulk-pushed.
  const [trackDraft, setTrackDraft] = useState(() => {
    if (typeof window === "undefined") return {};
    try {
      return JSON.parse(localStorage.getItem("ip_track_drafts") || "{}") || {};
    } catch {
      return {};
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem("ip_track_drafts", JSON.stringify(trackDraft));
    } catch {}
  }, [trackDraft]);
  const shippingAll = bypassFilter
    ? orders || []
    : (orders || []).filter((o) =>
        /getting shipped/i.test(o["Order Status"] || ""),
      );
  const q = String(search || "")
    .trim()
    .toLowerCase();
  const shipping = !q
    ? shippingAll
    : shippingAll.filter((o) => {
        const isCOD = /cash|cod/i.test(o["Payment Type"] || "");
        const payText = isCOD ? "cod cash on delivery" : "upi prepaid online";
        const amount = String(o["Total Amount"] || o.revenue || "");
        const name = String(o["Customer Name"] || "").toLowerCase();
        const pin = String(o["Pincode"] || "");
        const phone = String(o["Phone Number"] || "");
        return (
          name.includes(q) ||
          amount.includes(q) ||
          payText.includes(q) ||
          pin.includes(q) ||
          phone.includes(q)
        );
      });
  if (!shippingAll.length)
    return <p className="ip-empty">No “Getting Shipped” orders right now.</p>;
  if (!shipping.length)
    return <p className="ip-empty">No orders match “{search}”.</p>;
  const bookedCount = shipping.filter(
    (o) => !!bookedOrders[o["Order ID"]],
  ).length;

  return (
    <div className={`ip-sheet${scrollRef ? " has-rail" : ""}`}>
      {scrollRef && (
        <IpTruckRail
          scrollRef={scrollRef}
          total={shipping.length}
          booked={bookedCount}
        />
      )}
      {shipping.map((o, i) => {
        const books = (o.parsedBooks || []).length || 1;
        const isCOD = /cash|cod/i.test(o["Payment Type"] || "");
        const amount = o["Total Amount"] || o.revenue || "";
        // India Post collects the same amount as the order card and label:
        // COD Collectible, else total − any advance paid. No 1.5% cut.
        const grossCod = Number(String(amount).replace(/[^\d.]/g, "")) || 0;
        const advancePaid = /^\s*yes/i.test(String(o["Advance Paid"] || ""));
        const codNet = codNetFor(o).net;
        const chunks = ipChunks(o["Address"]);
        const name = ipSanitize(o["Customer Name"]).slice(0, 30);
        const line1 = chunks[0] || "";
        const line2 = chunks[1] || "";
        const landmark = chunks[2] || "";
        const extras = chunks.slice(3);
        const key = (k) => `ip-${i}-${k}`;
        // Structured payload the India Post autofill userscript reads from the
        // clipboard. Includes size, declarations (checkAll), COD, and the
        // recipient details — every text value capped at 30 chars to fit the
        // government form's field limits. The userscript still leaves the
        // pincode office-picker popup and the Mail Shape / Delivery Type
        // dropdowns for the admin to complete manually.
        const cap30 = (s) => String(s ?? "").slice(0, 30);
        // Per-order weight (grams): use an uploaded override if present, else 500.
        const wtG = String(weightByOrderId[o["Order ID"]] || 500);
        const autofillPayload = JSON.stringify({
          v: "tbx-ip-1",
          orderId: o["Order ID"] || "",
          checkAll: true,
          isCOD,
          codAmount: isCOD ? String(codNet) : "",
          mailShape: "Box Type (Non Roll Form)",
          deliveryType: "Normal Delivery",
          weight: wtG,
          length: "22",
          width: "13",
          height: String(books),
          // Recipient details — each ≤ 30 chars. Pincode is deliberately
          // OMITTED: filling it triggers India Post's office-picker popup, so
          // the admin types the pincode manually (copy it from the field below).
          name: cap30(name),
          mobile: cap30(o["Phone Number"]),
          addr1: cap30(line1),
          addr2: cap30(line2),
          landmark: cap30(landmark),
          city: cap30(o["City"]),
          state: cap30(o["State"]),
        });
        const oid = o["Order ID"];
        const rawBooked = bookedOrders[oid];
        const booked = rawBooked
          ? rawBooked === true
            ? { tracking: "", at: "" }
            : { tracking: rawBooked.tracking || "", at: rawBooked.at || "" }
          : null;
        const comment = cleanNote(orderNotes[oid] ?? (o["Comment"] || ""));
        const custNote = cleanNote(o["Order Comment"]);
        const draft = trackDraft[oid] ?? "";

        return (
          <div
            className={`ip-order${booked ? " is-booked" : ""}`}
            key={oid || i}
          >
            <div className="ip-order-head">
              <span className="ip-order-sr">{booked ? "✓" : i + 1}</span>
              <span className="ip-order-name">{o["Customer Name"] || "—"}</span>
              {oid && (
                <a
                  className="ip-order-link"
                  href={`/profile/${String(o["Phone Number"] || "")
                    .replace(/\D/g, "")
                    .slice(-10)}/orders/${encodeURIComponent(oid)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open customer order page"
                  onClick={(e) => e.stopPropagation()}
                >
                  <ExternalLink size={13} /> View
                </a>
              )}
              <span className={`ip-tag ${isCOD ? "cod" : "prepaid"}`}>
                {isCOD ? `COD ₹${amount}` : "Prepaid — no COD"}
              </span>
              <button
                type="button"
                className="ip-autofill-copy"
                title="Autofill size, checkboxes, COD & recipient details (each ≤30 chars). Complete the pincode popup & dropdowns manually."
                onClick={() => copyToClipboard(autofillPayload, key("all"))}
              >
                {copiedId === key("all") ? (
                  <>
                    <Check size={13} /> Copied
                  </>
                ) : (
                  <>
                    <Copy size={13} /> Copy for autofill
                  </>
                )}
              </button>
            </div>

            {/* Anything the packer noted on this order — surfaced before the
                fields so instructions like "call before dispatch" aren't
                missed while copying values into the portal. */}
            {comment && (
              <div className="ip-comment">
                <span className="ip-comment-title">
                  <MessageCircle size={14} /> Comment
                </span>
                <span className="ip-comment-text">{comment}</span>
              </div>
            )}

            {/* Customer's own note left at checkout (Order Comment column). */}
            {custNote && (
              <div className="ip-comment ip-comment-cust">
                <span className="ip-comment-title">
                  <MessageCircle size={14} /> Customer note
                </span>
                <span className="ip-comment-text">{custNote}</span>
              </div>
            )}

            <div className="ip-fields">
              <div className="ip-step">1 · Article details</div>
              <IpField
                label="Destination Pincode"
                value={o["Pincode"]}
                id={key("pin1")}
                copiedId={copiedId}
                onCopy={copyToClipboard}
              />
              <IpField
                label="Physical Weight (gms)"
                value={wtG}
                id={key("wt")}
                copiedId={copiedId}
                onCopy={copyToClipboard}
              />
              <div className="ip-step">2 · Parcel size (Box Type)</div>
              <IpField
                label="Length (cms)"
                value="22"
                id={key("len")}
                copiedId={copiedId}
                onCopy={copyToClipboard}
              />
              <IpField
                label="Width (cms)"
                value="13"
                id={key("wid")}
                copiedId={copiedId}
                onCopy={copyToClipboard}
              />
              <IpField
                label={`Height (cms) · ${books} book${books > 1 ? "s" : ""}`}
                value={String(books)}
                id={key("ht")}
                copiedId={copiedId}
                onCopy={copyToClipboard}
              />
              <div className="ip-step">3 · Payment</div>
              {isCOD ? (
                <>
                  <IpField
                    label="Order value (₹)"
                    hint={
                      advancePaid
                        ? `₹${grossCod.toLocaleString()} − ₹${grossCod - codNet} advance = ₹${codNet.toLocaleString()} COD`
                        : `₹${grossCod.toLocaleString()}`
                    }
                  />
                  {advancePaid && (
                    <IpField
                      label="Advance paid (online)"
                      hint={`−₹${grossCod - codNet} · COD balance ₹${codNet.toLocaleString()}`}
                    />
                  )}
                  <IpField
                    label="COD Retail amount (₹)"
                    value={String(codNet)}
                    hint="Same as order card & label"
                    id={key("cod")}
                    copiedId={copiedId}
                    onCopy={copyToClipboard}
                  />
                </>
              ) : (
                <IpField label="COD" hint="Prepaid — leave COD unchecked" />
              )}
              <div className="ip-step">4 · Receiver details</div>
              <IpField
                label="Name"
                value={name}
                id={key("name")}
                copiedId={copiedId}
                onCopy={copyToClipboard}
              />
              <IpField
                label="Mobile"
                value={o["Phone Number"]}
                id={key("mob")}
                copiedId={copiedId}
                onCopy={copyToClipboard}
              />
              <IpField
                label="Address Line 1"
                value={line1}
                id={key("a1")}
                copiedId={copiedId}
                onCopy={copyToClipboard}
              />
              <IpField
                label="Address Line 2"
                value={line2}
                id={key("a2")}
                copiedId={copiedId}
                onCopy={copyToClipboard}
              />
              <IpField
                label="Landmark"
                value={landmark}
                id={key("lm")}
                copiedId={copiedId}
                onCopy={copyToClipboard}
              />
              {extras.map((c, ci) => (
                <IpField
                  key={ci}
                  label={`Address extra ${ci + 1}`}
                  value={c}
                  id={key(`ax${ci}`)}
                  copiedId={copiedId}
                  onCopy={copyToClipboard}
                />
              ))}
              <IpField
                label="City"
                value={o["City"]}
                id={key("city")}
                copiedId={copiedId}
                onCopy={copyToClipboard}
              />
              <IpField
                label="State"
                value={o["State"]}
                id={key("state")}
                copiedId={copiedId}
                onCopy={copyToClipboard}
              />
              <IpField
                label="Pincode"
                value={o["Pincode"]}
                id={key("pin2")}
                copiedId={copiedId}
                onCopy={copyToClipboard}
              />
            </div>

            {/* Books in this order + whether each has been picked. */}
            {(o.parsedBooks || []).length > 0 && (
              <div className="ip-books">
                <span className="ip-books-title">Books · pick check</span>
                {(o.parsedBooks || []).map((b, bi) => {
                  const picked = !!pickChecked[bookKey(o["Order ID"], bi)];
                  return (
                    <div className="ip-book-row" key={bi}>
                      <span className="ip-book-nm">
                        {b.name}
                        {b.quantity > 1 ? ` ×${b.quantity}` : ""}
                      </span>
                      <span
                        className={`ip-book-pick${picked ? " picked" : ""}`}
                      >
                        {picked ? (
                          <>
                            <Check size={12} /> Picked
                          </>
                        ) : (
                          "Not picked"
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Booking footer — capture the India Post article number, then
                stamp the order as booked. Saved to localStorage so a refresh
                mid-session doesn't lose the run. */}
            {showBooking && (
              <div className="ip-book">
                {booked ? (
                  <div className="ip-book-done">
                    <span className="ip-book-done-badge">
                      <Check size={14} /> Booked
                    </span>
                    {booked.tracking ? (
                      <button
                        type="button"
                        className="ip-book-track"
                        title="Copy tracking ID"
                        onClick={() =>
                          copyToClipboard(booked.tracking, key("bt"))
                        }
                      >
                        {copiedId === key("bt") ? (
                          <Check size={13} />
                        ) : (
                          <Copy size={13} />
                        )}
                        {booked.tracking}
                      </button>
                    ) : (
                      <span className="ip-book-track empty">
                        No tracking ID
                      </span>
                    )}
                    <button
                      type="button"
                      className="ip-book-undo"
                      onClick={() => onUnbook && onUnbook(oid)}
                    >
                      Undo
                    </button>
                  </div>
                ) : (
                  <form
                    className="ip-book-form"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!draft.trim()) return;
                      onBook && onBook(oid, draft.trim());
                      setTrackDraft((d) => {
                        const n = { ...d };
                        delete n[oid];
                        return n;
                      });
                    }}
                  >
                    <label className="ip-book-lbl" htmlFor={key("tid")}>
                      Tracking ID
                    </label>
                    <input
                      id={key("tid")}
                      className="ip-book-input"
                      placeholder="e.g. CS123456789IN"
                      value={draft}
                      autoComplete="off"
                      spellCheck="false"
                      onChange={(e) =>
                        setTrackDraft((d) => ({
                          ...d,
                          [oid]: e.target.value.toUpperCase(),
                        }))
                      }
                    />
                    <button
                      type="submit"
                      className="ip-book-save"
                      disabled={!draft.trim()}
                    >
                      <Check size={14} /> Save as booked
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}




// One "showing saved data" toast per load (dev double-mounts run it twice).
let lastCacheToastAt = 0;

function OrdersLoader() {
  // Renders before the page mounts its theme state, so read the saved theme
  // here, otherwise it flashes the light theme in dark mode.
  // (AdminLock only renders on the client, so localStorage is available.)
  const [dark] = useState(() => {
    try {
      return localStorage.getItem("mo_dark") === "1";
    } catch {
      return false;
    }
  });
  return (
    <div className={`my-orders-page mo-glass mo-loader mo-boot${dark ? " mo-dark" : ""}`}>
      <PageLoader full label="Loading orders" />
    </div>
  );
}





// Simple calculator modal (basic arithmetic, keyboard-friendly).
function CalculatorModal({ onClose }) {
  const [expr, setExpr] = useState("");
  const [result, setResult] = useState("");

  const evaluate = (s) => {
    // Only digits, operators, dot and parens — safe to evaluate.
    if (!/^[0-9+\-*/.()%\s]*$/.test(s)) return "";
    try {
      const cleaned = s.replace(/%/g, "/100").replace(/[+\-*/.]\s*$/, "");
      if (!cleaned.trim()) return "";
      // eslint-disable-next-line no-new-func
      const val = Function(`"use strict";return (${cleaned})`)();
      if (val === undefined || val === null || Number.isNaN(val)) return "";
      return String(Math.round(val * 1e6) / 1e6);
    } catch {
      return "";
    }
  };

  const push = (ch) => {
    setExpr((e) => {
      const next = e + ch;
      setResult(evaluate(next));
      return next;
    });
  };
  const clearAll = () => {
    setExpr("");
    setResult("");
  };
  const back = () =>
    setExpr((e) => {
      const next = e.slice(0, -1);
      setResult(evaluate(next));
      return next;
    });
  const equals = () => {
    const r = evaluate(expr);
    if (r !== "") {
      setExpr(r);
      setResult("");
    }
  };

  const keys = [
    "C",
    "( )",
    "%",
    "÷",
    "7",
    "8",
    "9",
    "×",
    "4",
    "5",
    "6",
    "−",
    "1",
    "2",
    "3",
    "+",
    "0",
    ".",
    "⌫",
    "=",
  ];
  const handleKey = (k) => {
    if (k === "C") return clearAll();
    if (k === "⌫") return back();
    if (k === "=") return equals();
    if (k === "( )") {
      const opens = (expr.match(/\(/g) || []).length;
      const closes = (expr.match(/\)/g) || []).length;
      const last = expr.slice(-1);
      return push(opens > closes && /[0-9)]/.test(last) ? ")" : "(");
    }
    const map = { "÷": "/", "×": "*", "−": "-" };
    push(map[k] || k);
  };

  return (
    <AdminSheet className="calc-modal" title="Calculator" icon={<Calculator />} size="s" onClose={onClose}>
        
        <div className="calc-screen">
          <div className="calc-expr">{expr || "0"}</div>
          <div className="calc-result">{result ? `= ${result}` : ""}</div>
        </div>
        <div className="calc-keys">
          {keys.map((k) => (
            <button
              key={k}
              type="button"
              className={`calc-key${
                k === "=" ? " eq" : ""
              }${["÷", "×", "−", "+", "%", "( )"].includes(k) ? " op" : ""}${
                k === "C" || k === "⌫" ? " fn" : ""
              }`}
              onClick={() => handleKey(k)}
            >
              {k}
            </button>
          ))}
        </div>
      </AdminSheet>
  );
}

// Label download picker: splits the orders into "Not downloaded yet" and
// "Already downloaded" (remembered per label type in localStorage), ticks the
// new ones by default, and downloads only the ticked orders.
const LABEL_DL_KEY = "mo_label_dl_v1";
const readLabelDl = () => {
  try {
    return JSON.parse(localStorage.getItem(LABEL_DL_KEY) || "{}") || {};
  } catch {
    return {};
  }
};
const markLabelDl = (kind, ids) => {
  try {
    const all = readLabelDl();
    const m = { ...(all[kind] || {}) };
    const now = Date.now();
    ids.forEach((id) => {
      if (id) m[id] = now;
    });
    // Keep the newest 3000 per type so storage never grows without bound.
    const keep = Object.entries(m).sort((a, b) => b[1] - a[1]).slice(0, 3000);
    all[kind] = Object.fromEntries(keep);
    localStorage.setItem(LABEL_DL_KEY, JSON.stringify(all));
  } catch {
    /* storage full or blocked: download still works */
  }
};
const clearLabelDl = (kind, ids) => {
  try {
    const all = readLabelDl();
    const m = { ...(all[kind] || {}) };
    ids.forEach((id) => delete m[id]);
    all[kind] = m;
    localStorage.setItem(LABEL_DL_KEY, JSON.stringify(all));
  } catch {
    /* ignore */
  }
};
const fmtDlAgo = (ts) => {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  return new Date(ts).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
};

function LabelPickSheet({ pick, onClose }) {
  const { list, kind, title, run } = pick;
  const [dlMap, setDlMap] = useState(() => readLabelDl()[kind] || {});
  const idOf = (o) => String(o["Order ID"] || "");
  const fresh = list.filter((o) => !dlMap[idOf(o)]);
  const done = list.filter((o) => dlMap[idOf(o)]);
  const [sel, setSel] = useState(() => new Set(fresh.map(idOf)));
  const [showDone, setShowDone] = useState(fresh.length === 0);
  // 6 labels per A4 page (2×3, portrait) instead of 4 — remembered here.
  const [sixUp, setSixUp] = useState(() => {
    try {
      return localStorage.getItem("mo_labels_6up") === "1";
    } catch {
      return false;
    }
  });
  const toggleSix = (v) => {
    setSixUp(v);
    try {
      localStorage.setItem("mo_labels_6up", v ? "1" : "0");
    } catch {
      /* ignore */
    }
  };
  const toggle = (id) =>
    setSel((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const setGroup = (grp, on) =>
    setSel((s) => {
      const n = new Set(s);
      grp.forEach((o) => (on ? n.add(idOf(o)) : n.delete(idOf(o))));
      return n;
    });
  const picked = list.filter((o) => sel.has(idOf(o)));
  const go = () => {
    if (!picked.length) return;
    run(picked, { perPage: sixUp ? 6 : 4 });
    markLabelDl(kind, picked.map(idOf));
    onClose();
  };
  const unmark = (o) => {
    clearLabelDl(kind, [idOf(o)]);
    setDlMap((m) => {
      const n = { ...m };
      delete n[idOf(o)];
      return n;
    });
  };
  const row = (o, isDone) => {
    const id = idOf(o);
    return (
      <label key={id} className={`lp-row${sel.has(id) ? " is-on" : ""}`}>
        <input type="checkbox" checked={sel.has(id)} onChange={() => toggle(id)} />
        <span className="lp-row-main">
          <b>{o["Customer Name"] || "—"}</b>
          <em>
            {id}
            {o["Pincode"] ? ` · ${o["Pincode"]}` : ""}
          </em>
        </span>
        {isDone && (
          <button
            type="button"
            className="lp-when"
            title="Mark as not downloaded"
            onClick={(e) => {
              e.preventDefault();
              unmark(o);
            }}
          >
            {fmtDlAgo(dlMap[id])} ✕
          </button>
        )}
      </label>
    );
  };
  const groupHead = (label, grp, extra) => {
    const allOn = grp.length > 0 && grp.every((o) => sel.has(idOf(o)));
    return (
      <div className="lp-head">
        <span>
          {label} <i>{grp.length}</i>
        </span>
        {extra}
        {grp.length > 0 && (
          <button type="button" onClick={() => setGroup(grp, !allOn)}>
            {allOn ? "Untick all" : "Tick all"}
          </button>
        )}
      </div>
    );
  };
  if (typeof document === "undefined") return null;
  return (
    <AdminSheet className="lp-sheet" title={title} sub="Pick which orders to download. Downloaded ones are remembered on this device." size="s" fill onClose={onClose}>
        <div className="lp-body">
          {groupHead("Not downloaded yet", fresh)}
          {fresh.length ? (
            fresh.map((o) => row(o, false))
          ) : (
            <p className="lp-empty">All of these were downloaded already.</p>
          )}
          {done.length > 0 &&
            groupHead(
              "Already downloaded",
              showDone ? done : [],
              <button type="button" className="lp-show" onClick={() => setShowDone((v) => !v)}>
                {showDone ? "Hide" : `Show ${done.length}`}
              </button>,
            )}
          {showDone && done.map((o) => row(o, true))}
        </div>
        {/* Labels per A4 page: 4 (2×2) or 6 (3×2), both landscape. */}
        <div className="lp-per">
          <span>
            <b>Labels per A4 page</b>
            <small>{sixUp ? "3 × 2 landscape · tall labels" : "2 × 2 landscape · full size"}</small>
          </span>
          <span role="radiogroup" aria-label="Labels per A4 page">
            {[4, 6].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={(n === 6) === sixUp} onClick={() => toggleSix(n === 6)}>
                {n}
              </button>
            ))}
          </span>
        </div>
        <div className="lp-foot">
          <button type="button" className="lp-cancel" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="lp-go" disabled={!picked.length} onClick={go}>
            <Download size={16} /> Download {picked.length}
          </button>
        </div>
    </AdminSheet>
  );
}

// Search box that keeps its own text while typing and tells the page only
// after a short pause — so the huge order list doesn't re-render per key.
function DebouncedInput({ value, onChange, delay = 220, ...rest }) {
  const [text, setText] = useState(value || "");
  const [seen, setSeen] = useState(value || "");
  const timer = useRef(0);
  // Outside changes (Clear button, restored filters) win — synced during
  // render, the React-recommended way to follow a prop.
  if ((value || "") !== seen) {
    setSeen(value || "");
    setText(value || "");
  }
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <input
      {...rest}
      value={text}
      onChange={(e) => {
        const v = e.target.value;
        setText(v);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          setSeen(v);
          onChange(v);
        }, v ? delay : 0);
      }}
    />
  );
}

export default function ManageOrdersPage() {
  const [orders, setOrders] = useState([]);
  // Orders dated ahead of now stay off the Orders page (list, tabs, totals)
  // until that date and time has passed. `futureTick` moves when the next is due.
  const [futureTick, setFutureTick] = useState(0);
  const [futureOpen, setFutureOpen] = useState(false);
  const [dueOrders, futureOrders] = useMemo(() => {
    const now = Date.now();
    const ahead = orders.filter((o) => o["Order ID"] && getOrderDate(o)?.getTime() > now);
    if (!ahead.length) return [orders, ahead];
    const skip = new Set(ahead);
    return [orders.filter((o) => !skip.has(o)), sortByDate(ahead, "asc")];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, futureTick]);
  useEffect(() => {
    if (!futureOrders.length) return undefined;
    const next = getOrderDate(futureOrders[0]).getTime();
    const check = () => {
      if (Date.now() >= next) setFutureTick((n) => n + 1);
    };
    // Timers stop while a phone sleeps, so look again when the page is back.
    const t = setInterval(check, 15000);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(t);
      document.removeEventListener("visibilitychange", check);
    };
  }, [futureOrders]);
  const [filteredOrders, setFilteredOrders] = useState([]);
  // State / city filter (Orders list). placeBase = the list before it, for counts.
  const [placeFilter, setPlaceFilter] = useState({ state: "", city: "" });
  const [placeBase, setPlaceBase] = useState([]);
  const [placeOpen, setPlaceOpen] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false); // Orders → Paste order
  const [loading, setLoading] = useState(true);
  const [refreshBusy, setRefreshBusy] = useState(false);
  // Email sheet: which template is expanded (null = the first suggestion).
  const [emailTplOpen, setEmailTplOpen] = useState(null);
  // Orders-tab Overview accordion (closed by default, remembered).
  // Orders page: analytics + order map tucked behind one "Insights" toggle so
  // the cards sit near the top. Remembered per device.
  const [insightsOpen, setInsightsOpen] = useState(false);
  useEffect(() => {
    try {
      setInsightsOpen(localStorage.getItem("mo_insights_open") === "1");
    } catch {}
  }, []);
  const toggleInsights = () =>
    setInsightsOpen((v) => {
      try {
        localStorage.setItem("mo_insights_open", v ? "0" : "1");
      } catch {}
      return !v;
    });
  const [ovOpen, setOvOpen] = useState(false);
  useEffect(() => {
    try {
      setOvOpen(localStorage.getItem("mo_overview_open") === "1");
    } catch {}
  }, []);
  // IndexedDB read cache: minutes to reuse data (dropdown in the top bar).
  const [cacheMin, setCacheMin] = useState(5);
  const [ordersFromCache, setOrdersFromCache] = useState(false);
  useEffect(() => {
    setCacheMin(cacheMinutes());
  }, []); // top-bar refresh icon
  const [mergeOpen, setMergeOpen] = useState(false); // "multiple orders" strip, closed by default
  const [ordersFetchedAt, setOrdersFetchedAt] = useState(0);
  const [liveNow, setLiveNow] = useState(() => Date.now());
  const [anLiveBusy, setAnLiveBusy] = useState(false);
  const [anView, setAnView] = useState(() => {
    try {
      const v = localStorage.getItem("mo_an_view");
      return AN_VIEWS.some((x) => x.id === v) ? v : "1";
    } catch {
      return "1";
    }
  });

  // Change vs the same point last period, for the tab heroes. `lowerGood`
  // flips the colour (cost, cancellations); `pts` compares percentages.
  const heroDelta = (cur, prev, lowerGood = false, pts = false) => {
    if (prev == null || !prevOverview) return null;
    const d = pts ? Math.round(cur - prev) : prev ? Math.round(((cur - prev) / Math.abs(prev)) * 100) : null;
    if (d == null) return null;
    const good = lowerGood ? d < 0 : d > 0;
    return {
      tone: d === 0 ? "flat" : good ? "up" : "down",
      text: `${d > 0 ? "↑" : d < 0 ? "↓" : "•"} ${Math.abs(d)}${pts ? " pts" : "%"} ${prevOverview.label}`,
    };
  };
  // Tabs switch views; only the open view is rendered (see the anView checks).
  const pickAnView = (id) => {
    setAnView(id);
    try {
      localStorage.setItem("mo_an_view", id);
    } catch {}
    // Each tab is its own page: start it from the top.
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  // First-visit lead-capture rows (phone + source), for the conversion section.
  const [leads, setLeads] = useState([]);
  const [leadsLoading, setLeadsLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const { text } = await cachedText("leads", LEADS_CSV_URL, { init: { cache: "no-store" } });
        const m = parseLeadsCSV(text);
        const header = m[0] || [];
        const idx = (name) =>
          header.findIndex(
            (h) => String(h).trim().toLowerCase() === name.toLowerCase(),
          );
        const iPhone = idx("Phone Number");
        const iType = idx("Submission Type");
        const iRef = idx("referrer");
        const iSrc = idx("Source");
        const parsed = m
          .slice(1)
          .filter((r) => r.length > 1)
          .map((r) => {
            const phone = String((iPhone >= 0 && r[iPhone]) || "").replace(
              /\D/g,
              "",
            );
            const explicit = String((iSrc >= 0 && r[iSrc]) || "").trim();
            return {
              phone10: phone.slice(-10),
              hasPhone: phone.length >= 10,
              type: String((iType >= 0 && r[iType]) || "")
                .trim()
                .toLowerCase(),
              source: explicit || leadSourceFromReferrer(r[iRef]),
            };
          });
        if (alive) setLeads(parsed);
      } catch (e) {
        console.error("Leads CSV fetch failed:", e);
        if (alive) setLeads([]);
      } finally {
        if (alive) setLeadsLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);
  const fetchedRef = useRef(false); // orders fetch completed (success or error)
  const [searchQuery, setSearchQuery] = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const [bulkSheetOpen, setBulkSheetOpen] = useState(false); // select-mode actions sheet
  // Orders list lazy loading — render 10 at a time, grow on scroll.
  const ORDERS_BATCH = 10;
  const [ordersVisible, setOrdersVisible] = useState(ORDERS_BATCH);
  const ordersSentinelRef = useRef(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  // Multi-select order-status filter (array). Special values: "active" (the
  // default combined view), "all" (everything), and "intransit-notrack"
  // (In Transit orders that have no tracking/Shipping ID). Otherwise an exact
  // Order Status string.
  // Orders → Log tab. Holds the status filter it was opened from, so picking
  // any other tab or filter (from anywhere) closes it.
  const [logFor] = useState(null);
  // Orders → Notes tab, same idea: open while the status filter is unchanged.
  const [notesFor, setNotesFor] = useState(null);
  const notesStore = useAdminNotes({ showToast });
  const [historyOrder, setHistoryOrder] = useState(null); // order whose history is open
  const [statusFilter, setStatusFilter] = useState(["active"]);
  const toggleStatusFilter = (val) => {
    setStatusFilter((prev) => {
      const arr = Array.isArray(prev) ? prev : [prev];
      if (val === "all") return ["all"]; // "all" clears everything else
      const withoutAll = arr.filter((v) => v !== "all");
      const next = withoutAll.includes(val)
        ? withoutAll.filter((v) => v !== val)
        : [...withoutAll, val];
      return next.length ? next : ["active"];
    });
  };
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [copiedId, setCopiedId] = useState(null);
  const [sortOrder, setSortOrder] = useState("desc"); // "desc" = latest first
  const [fastFirst, setFastFirst] = useState(true); // Thunder, then Express, on top
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [selectedDate, setSelectedDate] = useState(""); // "YYYY-MM-DD" from calendar
  const [chartBaseOrders, setChartBaseOrders] = useState([]); // list filters minus the day pick
  const [dayHover, setDayHover] = useState(null); // day-chart hover {i, side}
  // Day-chart range: "7" | "14" | "30" days back, or "custom" {from,to}
  // (YYYY-MM-DD). Remembered on this device.
  const [dayRange, setDayRange] = useState(() => {
    try {
      const v = JSON.parse(localStorage.getItem("mo_dayrange") || "null");
      if (v && v.kind) return v;
    } catch {}
    return { kind: "14" };
  });
  const [dayRangeSheet, setDayRangeSheet] = useState(false);
  const [dayRangeDraft, setDayRangeDraft] = useState({ from: "", to: "" });
  useEffect(() => {
    try {
      localStorage.setItem("mo_dayrange", JSON.stringify(dayRange));
    } catch {}
  }, [dayRange]);
  // 14-day chart under search: open by default, choice remembered.
  const [dayChartOpen, setDayChartOpen] = useState(() => {
    try {
      return localStorage.getItem("mo_daychart") !== "0";
    } catch {
      return true;
    }
  });
  const toggleDayChart = () =>
    setDayChartOpen((o) => {
      try {
        localStorage.setItem("mo_daychart", o ? "0" : "1");
      } catch {}
      return !o;
    });
  const [prefsLoaded, setPrefsLoaded] = useState(false);

  // ── Book-picking (fulfilment) state ──
  const [pickChecked, setPickChecked] = useState({}); // { "orderId::idx": true }
  // Dispatch queue — order IDs the operator has moved to the Dispatch tab for
  // label printing (any status). Persisted locally. `dispatchSel` = chosen rows
  // on the Dispatch page for the label download.
  const [dispatchIds, setDispatchIds] = useState([]);
  const [dispatchSel, setDispatchSel] = useState([]);
  // Share the dispatch queue as a link (encodes the queued order IDs).
  const [dispShareOpen, setDispShareOpen] = useState(false);
  const [dispSheetOpen, setDispSheetOpen] = useState(false);
  const [dispatchQuery, setDispatchQuery] = useState("");
  // Dispatch queue on phones: "swipe" (one card at a time) or "list".
  const [dqView, setDqViewState] = useState("swipe");
  const [isPhone, setIsPhone] = useState(false);
  useEffect(() => {
    try {
      const v = localStorage.getItem("mo_dq_view");
      if (v === "list" || v === "swipe") setDqViewState(v);
    } catch {}
    const mq = window.matchMedia("(max-width: 767px)");
    const on = () => setIsPhone(mq.matches);
    on();
    mq.addEventListener?.("change", on);
    return () => mq.removeEventListener?.("change", on);
  }, []);
  const setDqView = (v) => {
    setDqViewState(v);
    try {
      localStorage.setItem("mo_dq_view", v);
    } catch {}
  };
  const [dqSaving] = useState(() => new Set()); // order IDs saving now
  // Dispatch queue "Smart order": group + sort cards into the order to pack
  // and post them (ready → needs tracking → to weigh; Speed & oldest first).
  // Grouping: "off" (as queued) | "stage" (ready → tracking → weigh) |
  // "book" (orders sharing a title together — pack all Atomic Habits at once).
  const [dispGroup, setDispGroup] = useState("off");
  useEffect(() => {
    try {
      const g = localStorage.getItem("mo_dispatch_group");
      if (["off", "stage", "book", "city", "state", "p24"].includes(g)) setDispGroup(g);
      else if (localStorage.getItem("mo_dispatch_smart") === "1") setDispGroup("stage");
    } catch {}
  }, []);
  // Which group sections are open. City / State / 24h groups start closed;
  // Smart order and By book start open. Key: "<mode>:<group key>".
  const [dqOpen, setDqOpen] = useState({});
  const pickDispGroup = (g) => {
    setDispGroup(g);
    try {
      localStorage.setItem("mo_dispatch_group", g);
    } catch {}
  };
  const [dispPaste, setDispPaste] = useState("");
  const [dispLinkCopied, setDispLinkCopied] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("mo_dispatch_ids");
      if (raw) setDispatchIds(JSON.parse(raw));
    } catch (_) {}
  }, []);
  const persistDispatch = (list) => {
    setDispatchIds(list);
    try {
      localStorage.setItem("mo_dispatch_ids", JSON.stringify(list));
    } catch (_) {}
  };
  const toggleDispatch = (oid) => {
    if (!oid) return;
    persistDispatch(
      dispatchIds.includes(oid)
        ? dispatchIds.filter((x) => x !== oid)
        : [...dispatchIds, oid],
    );
  };
  // Build a shareable link that reopens the Dispatch queue with these orders.
  const dispatchShareLink = () =>
    typeof window !== "undefined"
      ? `${window.location.origin}/manage-orders?dispatch=${encodeURIComponent(
          dispatchIds.join(","),
        )}`
      : "";
  const copyDispatchLink = async () => {
    if (!dispatchIds.length) {
      showToast("Queue is empty — add orders first.", "error");
      return;
    }
    try {
      await navigator.clipboard.writeText(dispatchShareLink());
      setDispLinkCopied(true);
      setTimeout(() => setDispLinkCopied(false), 2500);
      showToast("Share link copied.", "success");
    } catch {
      showToast("Couldn't copy the link.", "error");
    }
  };
  const applyDispatchPaste = () => {
    const ids = extractOrderIds(dispPaste);
    if (!ids.length) {
      showToast("No order IDs found in that link.", "error");
      return;
    }
    persistDispatch(ids);
    setBookSubTab("queue");
    setDispShareOpen(false);
    setDispPaste("");
    showToast(
      `${ids.length} order${ids.length === 1 ? "" : "s"} loaded into the queue.`,
      "success",
    );
  };
  const [coversModalOpen, setCoversModalOpen] = useState(false); // covers picker
  // { pct, label } while the cover PDFs are being made; null when idle.
  const [coversProg, setCoversProg] = useState(null);
  const coversBusyRef = useRef(false);
// all | pending | done
  const [pickHydrated, setPickHydrated] = useState(false);
  const [packedOrders, setPackedOrders] = useState({}); // { orderId: true }
  const [detailOrder, setDetailOrder] = useState(null); // order shown in detail modal
  // The open order lives in the URL (?order=ORD…) so it can be shared and
  // survives a refresh. Read once when orders first load, then kept in sync.
  const orderLinkReady = useRef(false);
  useEffect(() => {
    if (orderLinkReady.current || !orders.length) return;
    orderLinkReady.current = true;
    const id = new URLSearchParams(window.location.search).get("order");
    if (!id) return;
    const o = orders.find((x) => String(x["Order ID"]) === id);
    if (o) {
      setActiveTab("orders");
      setDetailOrder(o);
    }
  }, [orders]);
  useEffect(() => {
    if (!orderLinkReady.current) return;
    const url = new URL(window.location.href);
    const id = detailOrder?.["Order ID"];
    if (id) url.searchParams.set("order", id);
    else url.searchParams.delete("order");
    window.history.replaceState(window.history.state, "", url);
  }, [detailOrder]);
// { orderId: true }
  const [billOrderId, setBillOrderId] = useState(null); // order whose bill modal is open
  // Unsaved card drafts survive a refresh: typed / scanned tracking IDs and
  // dispatch-card weight & size are mirrored to localStorage until saved.
  const readDraft = (k) => {
    if (typeof window === "undefined") return {};
    try {
      const v = JSON.parse(localStorage.getItem(k) || "{}");
      return v && typeof v === "object" ? v : {};
    } catch {
      return {};
    }
  };
  const [trackDrafts, setTrackDrafts] = useState(() => readDraft("mo_track_drafts")); // { orderId: "CX..." }
  // Dispatch-card parcel drafts: { orderId: { w, l, b, h } } until Save.
  const [parcelDrafts, setParcelDrafts] = useState(() => readDraft("mo_parcel_drafts"));
  useEffect(() => {
    try {
      const t = Object.fromEntries(Object.entries(trackDrafts).filter(([, v]) => String(v || "").trim()));
      if (Object.keys(t).length) localStorage.setItem("mo_track_drafts", JSON.stringify(t));
      else localStorage.removeItem("mo_track_drafts");
      if (Object.keys(parcelDrafts).length) localStorage.setItem("mo_parcel_drafts", JSON.stringify(parcelDrafts));
      else localStorage.removeItem("mo_parcel_drafts");
    } catch {}
  }, [trackDrafts, parcelDrafts]);
  const [trackScanFor, setTrackScanFor] = useState(null); // orderId being scanned
  const [addrEdit, setAddrEdit] = useState({}); // { orderId: {address,city,state,pincode} }
  const [rowSaving, setRowSaving] = useState({}); // { orderId: "tracking"|"address"|"status" }
  const [seenIds, setSeenIds] = useState(null); // order IDs seen on last visit
// kebab menu
// orders list kebab
  const [showCalc, setShowCalc] = useState(false); // calculator modal
  const [waPickerOrder, setWaPickerOrder] = useState(null); // WhatsApp picker
  const [cancelChoiceOrder, setCancelChoiceOrder] = useState(null); // cancel modal
  // Refund flow: { order, step: "start" | "done" } — More → Process refund /
  // Mark refund done. Sets the status the customer's order page reads.
  const [refundFlow, setRefundFlow] = useState(null);
  const [walletUse, setWalletUse] = useState(null); // { order, balance }
  const [walletUseBusy, setWalletUseBusy] = useState(false);
  const [payRefundBusy, setPayRefundBusy] = useState(false);
  const [refundAmt, setRefundAmt] = useState("");
  const [cancelBusy, setCancelBusy] = useState(false);
  const [waSel, setWaSel] = useState(null); // selected message key in the picker
  // Channel for the picker: WhatsApp or Email. Reset to WhatsApp on open.
  const [waPickerChannel, setWaPickerChannel] = useState("wa");
  // Editable email subject/body for the currently selected email template.
  const [emailSubject, setEmailSubject] = useState("");
  const [emailBody, setEmailBody] = useState("");
  // Which channel to open the picker on next (set by the card's WA/email icons).
  const pendingPickerChannel = useRef("wa");
  // Message to have ready when the picker opens (the card's review row).
  const pendingWaSel = useRef(null);
  // Reset the selection each time a different order's picker opens.
  useEffect(() => {
    const ch = pendingPickerChannel.current || "wa";
    setWaSel(pendingWaSel.current);
    pendingWaSel.current = null;
    setWaPickerChannel(ch);
    if (ch === "email" && waPickerOrder) {
      const em = emailMessages(waPickerOrder);
      setWaSel(em[0]?.key || null);
      setEmailSubject(em[0]?.subject || "");
      setEmailBody(em[0]?.body || "");
    } else {
      setEmailSubject("");
      setEmailBody("");
    }
    pendingPickerChannel.current = "wa";
  }, [waPickerOrder]);
  // Saved custom WhatsApp templates — { title, text }, persisted locally.
  const [waTemplates, setWaTemplates] = useState([]);
  const [waTplTitle, setWaTplTitle] = useState("");
  const [waTplBody, setWaTplBody] = useState("");
  const [showWaTplForm, setShowWaTplForm] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("mo_wa_templates");
      if (raw) setWaTemplates(JSON.parse(raw));
    } catch (_) {}
  }, []);
  const persistWaTemplates = (list) => {
    setWaTemplates(list);
    try {
      localStorage.setItem("mo_wa_templates", JSON.stringify(list));
    } catch (_) {}
  };
  const saveWaTemplate = () => {
    const title = waTplTitle.trim();
    const text = waTplBody.replace(/\s+$/, "");
    if (!title || !text.trim()) return;
    persistWaTemplates([...waTemplates, { title, text }]);
    setWaTplTitle("");
    setWaTplBody("");
    setShowWaTplForm(false);
  };
  const deleteWaTemplate = (i) =>
    persistWaTemplates(waTemplates.filter((_, idx) => idx !== i));
  const [darkMode, setDarkMode] = useState(false); // page dark theme
  useEffect(() => {
    try {
      setDarkMode(localStorage.getItem("mo_dark") === "1");
    } catch {}
  }, []);
  const toggleDark = () =>
    setDarkMode((d) => {
      const next = !d;
      try {
        localStorage.setItem("mo_dark", next ? "1" : "0");
      } catch {}
      return next;
    });
  useEffect(loadPrintFontWhenIdle, []);
  // Themed host for portaled sheets — see moPortalTarget().
  const [, setPortalReady] = useState(false); // re-render once the host exists
  useEffect(() => {
    let host = document.getElementById(MO_PORTAL_ID);
    if (!host) {
      host = document.createElement("div");
      host.id = MO_PORTAL_ID;
      document.body.appendChild(host);
    }
    host.className = `my-orders-page mo-glass mo-portal-host${darkMode ? " mo-dark" : ""}`;
    setPortalReady(true);
  }, [darkMode]);
  useEffect(() => () => document.getElementById(MO_PORTAL_ID)?.remove(), []);

  // ── Left navigation rail: expanded by default, collapse state remembered.
  const [railCollapsed, setRailCollapsed] = useState(false);
  useEffect(() => {
    try {
      setRailCollapsed(localStorage.getItem("mo_rail_collapsed") === "1");
    } catch {}
  }, []);
  const toggleRail = () =>
    setRailCollapsed((c) => {
      const next = !c;
      try {
        localStorage.setItem("mo_rail_collapsed", next ? "1" : "0");
      } catch {}
      return next;
    });

  // ── Per-order notes (localStorage: { "<orderId>": "note text" }) ──
  const [orderNotes, setOrderNotes] = useState({});
  const [noteEditor, setNoteEditor] = useState(null); // { orderId, draft }
  const orderNotesHydrated = useRef(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem("mo_order_notes") || "{}");
      if (saved && typeof saved === "object") setOrderNotes(saved);
    } catch {}
    orderNotesHydrated.current = true;
  }, []);
  useEffect(() => {
    if (!orderNotesHydrated.current) return;
    try {
      localStorage.setItem("mo_order_notes", JSON.stringify(orderNotes));
    } catch {}
  }, [orderNotes]);

  // ── Per-order "booked with India Post" flags (localStorage) ──
  const [bookedOrders, setBookedOrders] = useState({});
  const [bookOrder, setBookOrder] = useState(null); // order object for the modal
  const bookedHydrated = useRef(false);
  useEffect(() => {
    try {
      const saved = JSON.parse(
        localStorage.getItem("mo_booked_orders") || "{}",
      );
      if (saved && typeof saved === "object") setBookedOrders(saved);
    } catch {}
    bookedHydrated.current = true;
  }, []);
  useEffect(() => {
    if (!bookedHydrated.current) return;
    try {
      localStorage.setItem("mo_booked_orders", JSON.stringify(bookedOrders));
    } catch {}
  }, [bookedOrders]);
  // A booking record is { tracking, at }. Older saves stored a bare `true`,
  // so every read goes through bookedInfo() to normalise the shape.
  const markOrderBooked = (orderId, tracking = "") => {
    if (!orderId) return;
    setBookedOrders((p) => ({
      ...p,
      [orderId]: {
        tracking: String(tracking || "").trim(),
        at: new Date().toISOString(),
      },
    }));
  };
  const bookedInfo = (orderId) => {
    const rec = bookedOrders[orderId];
    if (!rec) return null;
    if (rec === true) return { tracking: "", at: "" };
    return { tracking: rec.tracking || "", at: rec.at || "" };
  };

  const unmarkOrderBooked = (orderId) => {
    setBookedOrders((p) => {
      const n = { ...p };
      delete n[orderId];
      return n;
    });
  };
  const saveOrderNote = (orderId, text) => {
    const t = (text || "").trim();
    setOrderNotes((m) => {
      const next = { ...m };
      if (t) next[orderId] = t;
      else delete next[orderId];
      return next;
    });
    // Persist to the order's "Comment" column in the sheet (optimistic local
    // patch first, then reconcile via a re-fetch).
    patchLocalOrder(orderId, { Comment: t, comment: t });
    updateOrderRow(orderId, { Comment: t })
      .then(() => setTimeout(fetchOrders, 1300))
      .catch((e) => console.error("Comment save failed:", e));
    setNoteEditor(null);
  };

  // day | week | month | year | all — the last one picked is remembered.
  const [analyticsPeriod, setAnalyticsPeriod] = useState(() => {
    try {
      const v = localStorage.getItem("mo_an_period");
      return ["day", "week", "month", "year", "all"].includes(v) ? v : "month";
    } catch {
      return "month";
    }
  });
  const [periodOffset, setPeriodOffset] = useState(0); // 0 = current, -1 = previous …
  // Month selected inside the P&L chart when viewing a full year.
  // Users tab — wallet adjust modal.
  const [walletModal, setWalletModal] = useState(null); // the user record or null
  const [walletBusy, setWalletBusy] = useState(false);
  // Monthly run-rate chart hover (day-of-month under the cursor).
  const [mrrTip, setMrrTip] = useState(null); // { day, x }
  // Run-rate chart "play": lines draw in day by day (1 → 31). null = static.
  const [mrrPlayDay, setMrrPlayDay] = useState(null);
  const mrrRafRef = useRef(0);
  const playMrr = () => {
    cancelAnimationFrame(mrrRafRef.current);
    const DUR = 7000;
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / DUR);
      // Ease in-out so the start and the finish breathe a little.
      const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
      setMrrPlayDay(1 + e * 30);
      if (k < 1) mrrRafRef.current = requestAnimationFrame(step);
      else setMrrPlayDay(null);
    };
    setMrrTip(null);
    setMrrPlayDay(1);
    mrrRafRef.current = requestAnimationFrame(step);
  };
  const stopMrr = () => {
    cancelAnimationFrame(mrrRafRef.current);
    setMrrPlayDay(null);
  };
  useEffect(() => () => cancelAnimationFrame(mrrRafRef.current), []);
  const [runRateMetric, setRunRateMetric] = useState("orders"); // orders | revenue
  const mrrRef = useRef(null);

  // Minimal hover tooltip for analytics charts (event-delegated so it never
  // gets clipped inside scrollable chart containers).
  const [chartTip, setChartTip] = useState(null); // { x, y, text, below, sticky }
  const chartTipTimer = useRef(null);

  const clearChartTipTimer = () => {
    if (chartTipTimer.current) {
      clearTimeout(chartTipTimer.current);
      chartTipTimer.current = null;
    }
  };

  // Place the tooltip at the pointer, clamped into the viewport. If there is
  // no room above the point (near the top of the screen, or inside a tall
  // chart scrolled to the top) it flips to sit below instead.
  const placeChartTip = (e, sticky) => {
    const el =
      e.target && e.target.closest ? e.target.closest("[data-tip]") : null;
    if (!el) {
      if (!sticky) return false;
      clearChartTipTimer();
      setChartTip((t) => (t ? null : t));
      return false;
    }
    // Anchor to the hovered mark, not the cursor: centred on it, just above
    // the top of its column (bar groups share a parent), so the tooltip never
    // sits on top of the bars it describes. Flips below when there's no room.
    // (EdgeSafeTip keeps the bubble on screen; x stays on the mark.)
    const r = el.getBoundingClientRect();
    const pr = el.parentElement?.getBoundingClientRect() || r;
    const top = Math.min(r.top, pr.top);
    const below = top < 72;
    setChartTip({
      x: r.left + r.width / 2,
      y: below ? Math.max(r.bottom, pr.bottom) : top,
      text: el.getAttribute("data-tip"),
      below,
      sticky,
    });
    return true;
  };

  // Mouse hover — unchanged behaviour on desktop.
  const onChartMove = (e) => {
    if (chartTipTimer.current) return; // a tapped tooltip owns the display
    placeChartTip(e, false);
  };

  // Tap / click — show the tooltip right where the finger or cursor landed and
  // hold it there briefly. Touch devices never fire a usable mousemove, which
  // is why tapping a bar used to do nothing at all.
  // The tapped hour bar gets a highlight (the rest of its chart dims) — on
  // phones a tap is the only way to point at one bar.
  const tappedBarRef = useRef(null);
  const tappedBarTimer = useRef(null);
  const markTappedBar = (bar) => {
    if (tappedBarRef.current && tappedBarRef.current !== bar) tappedBarRef.current.classList.remove("tapped");
    clearTimeout(tappedBarTimer.current);
    tappedBarRef.current = bar || null;
    if (!bar) return;
    bar.classList.add("tapped");
    tappedBarTimer.current = setTimeout(() => {
      bar.classList.remove("tapped");
      if (tappedBarRef.current === bar) tappedBarRef.current = null;
    }, 2800);
  };
  const onChartTap = (e) => {
    markTappedBar(e.target?.closest ? e.target.closest(".td-hr, .vh-col") : null);
    if (!placeChartTip(e, true)) return;
    clearChartTipTimer();
    chartTipTimer.current = setTimeout(() => {
      chartTipTimer.current = null;
      setChartTip(null);
    }, 2800);
  };

  const onChartLeave = () => {
    if (chartTipTimer.current) return; // don't yank a tapped tooltip away
    setChartTip((t) => (t ? null : t));
  };

  useEffect(() => () => clearChartTipTimer(), []);

  // Monthly run-rate: map cursor X to a day-of-month (1…31) for the tooltip.
  const onMrrMove = (e) => {
    const el = mrrRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (!r.width) return;
    const W = 700,
      padL = 6,
      padR = 6;
    const leftF = padL / W;
    const rightF = 1 - padR / W;
    let frac = (e.clientX - r.left) / r.width;
    frac = Math.max(leftF, Math.min(rightF, frac));
    const dayFrac = (frac - leftF) / (rightF - leftF);
    const day = Math.min(31, Math.max(1, Math.round(dayFrac * 30) + 1));
    setMrrTip({ day, x: e.clientX - r.left });
  };
  const onMrrLeave = () => setMrrTip(null);

  const selectPeriod = (k) => {
    setAnalyticsPeriod(k);
    setPeriodOffset(0);
    try {
      localStorage.setItem("mo_an_period", k);
    } catch {}
  };
  // Brief skeleton shimmer whenever the date range changes, so it's clear
  // every card re-calculated for the new range.
  const [anSwitching, setAnSwitching] = useState(false);
  const anSwitchFirst = useRef(true);
  useEffect(() => {
    if (anSwitchFirst.current) {
      anSwitchFirst.current = false;
      return;
    }
    setAnSwitching(true);
    const t = setTimeout(() => setAnSwitching(false), 450);
    return () => clearTimeout(t);
  }, [analyticsPeriod, periodOffset]);

  const [orderView, setOrderView] = useState("cards"); // cards | table
  const [orderPickFilter, setOrderPickFilter] = useState("all"); // all | picked | pending
  // Card view renders only this many at a time (perf — "Load more" reveals the
  // rest). Reset to the first page whenever the filter/search changes.
  const ORDERS_PAGE = 12; // fills whole rows at 1, 2, 3 and 4 cards across
  // Pagination for the order list: page size (12 / 24 / 48 / 96, saved on
  // this device) and the current page. Any filter change goes back to page 1.
  const [ordersPageSize, setOrdersPageSize] = useState(ORDERS_PAGE);
  const [ordersPage, setOrdersPage] = useState(0);
  useEffect(() => {
    try {
      const n = Number(localStorage.getItem("mo_orders_page_size"));
      if (n) setOrdersPageSize([12, 24, 48, 96].find((x) => x >= n - 4) || 96);
    } catch {}
  }, []);
  const pickOrdersPageSize = (n) => {
    setOrdersPageSize(n);
    setOrdersPage(0);
    try {
      localStorage.setItem("mo_orders_page_size", String(n));
    } catch {}
  };
  // Floating "back to top" arrow once the page is scrolled down.
  const [showToTop, setShowToTop] = useState(false);
  // Orders list: which card is at the top of the screen while scrolling
  // ("Order 12 of 118"), shown in a pill that fades out when scrolling stops.
  const [scrollAt, setScrollAt] = useState(null);
  const [scrollActive, setScrollActive] = useState(false);
  useEffect(() => {
    let raf = 0;
    let idle = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const on = window.scrollY > 700;
        setShowToTop((v) => (v === on ? v : on));
        const grid = document.querySelector(".admin-orders-grid.mo-orders-list");
        const kids = grid ? grid.children : [];
        let at = null;
        if (kids.length && window.scrollY > 300) {
          // First card whose bottom is below the sticky header.
          const line = 150;
          for (let i = 0; i < kids.length; i++) {
            if (kids[i].getBoundingClientRect().bottom > line) {
              at = i;
              break;
            }
          }
        }
        setScrollAt((v) => (v === at ? v : at));
        setScrollActive(at != null);
        clearTimeout(idle);
        idle = setTimeout(() => setScrollActive(false), 1400);
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(raf);
      clearTimeout(idle);
    };
  }, []);
  // Kept for the many filter handlers that "reset the list".
  const setVisibleCount = () => setOrdersPage(0);
  // Pick-bar filter: "" (all) | "ready" | "partial" | "none" (by books picked).
  const [packFilter, setPackFilter] = useState("");
  // Status pills scroll sideways: keep the selected one in view.
  useEffect(() => {
    // Runs now and once more shortly after, since the row may not be drawn yet.
    const fit = () => {
      const nav = document.querySelector(".mo-phases");
      const on = nav?.querySelector(".mo-phase.on");
      if (!nav || !on) return;
      const left = on.offsetLeft - nav.offsetLeft;
      // 64px leaves the selected pill clear of the row's right-edge fade.
      if (left < nav.scrollLeft || left + on.offsetWidth > nav.scrollLeft + nav.clientWidth - 64)
        nav.scrollTo({ left: Math.max(0, left - 48), behavior: "smooth" });
    };
    const id = requestAnimationFrame(fit);
    const t = setTimeout(fit, 700);
    return () => {
      cancelAnimationFrame(id);
      clearTimeout(t);
    };
  }, [statusFilter, loading]);
  // Packing row (Ready / Partly / To pick) shown above the phone search bar.
  const [packOpen, setPackOpen] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem("mo_pack_open") === "1";
    } catch {
      return false;
    }
  });
  const togglePackOpen = () =>
    setPackOpen((v) => {
      try {
        localStorage.setItem("mo_pack_open", v ? "0" : "1");
      } catch {}
      return !v;
    });
  // Collapse all order cards to a tiny summary (name, status, price, books).
  const [compactCards, setCompactCardsRaw] = useState(() => {
    if (typeof window === "undefined") return false;
    try {
      return localStorage.getItem("mo_compact_cards") === "1";
    } catch {
      return false;
    }
  });
  const setCompactCards = (v) => {
    setCompactCardsRaw(v);
    try {
      localStorage.setItem("mo_compact_cards", v ? "1" : "0");
    } catch {}
  };
  // Orders → Swipe: a full-screen card stack (right = select, left = skip).
  // Opened from the view buttons; not remembered, so the page opens on cards.
  const [swipeOrders, setSwipeOrders] = useState(false);
  // Pinned order cards stay at the top of the list (kept in this browser).
  const [pinnedIds, setPinnedIds] = useState(() => {
    if (typeof window === "undefined") return [];
    try {
      const l = JSON.parse(localStorage.getItem("mo_pinned_orders") || "[]");
      return Array.isArray(l) ? l.map(String) : [];
    } catch {
      return [];
    }
  });
  const togglePin = (oid) =>
    setPinnedIds((prev) => {
      const id = String(oid);
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev];
      try {
        localStorage.setItem("mo_pinned_orders", JSON.stringify(next));
      } catch {}
      return next;
    });
  // Tap-to-enlarge book cover (lightbox) — { src, name }.
  const [viewerImg, setViewerImg] = useState(null);
  // Celebrate button → one-shot confetti bursts. Each burst self-removes after
  // its animation; we cap concurrency so rapid taps never pile up / lag.
  const [confBursts] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]); // bulk-selected order IDs (table)
  const [cardSelectMode, setCardSelectMode] = useState(false); // card-view multi-select
  const [cardMenuId, setCardMenuId] = useState(null); // per-card kebab menu open
  // Delete with a confirm that names the customer (destructive = confirmed).
  const confirmDeleteOrder = async (order) => {
    setCardMenuId(null);
    const nm = String(order?.["Customer Name"] || "").trim() || "this customer";
    const oid = order?.["Order ID"] || "";
    if (
      (await ask({ title: `Delete ${nm}'s order?`, body: `${oid} is removed from the sheet, with any wallet reward credited for it. This can't be undone.`, yes: "Delete order", danger: true }))
    ) {
      deleteOrderRow(order, { skipConfirm: true });
    }
  };
  // Order IDs the admin dismissed for this session (persisted so a refresh keeps
  // them hidden). Cleared with the "Reload cards" button.
  const [dismissedIds, setDismissedIds] = useState([]);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("mo_dismissed_cards");
      if (raw) setDismissedIds(JSON.parse(raw) || []);
    } catch {}
  }, []);

  // ── India Post bulk .xlsx export (Speed / Contractual) ──
  // Opens an editable preview built from ALL available (non-dismissed) cards of
  // the chosen product type; the admin tweaks weights/dims/COD then downloads.
  const [ipBulk, setIpBulk] = useState(null); // { product, rows }
  const [ipScanRow, setIpScanRow] = useState(null); // row index being scanned
  const [ipSender, setIpSender] = useState(null);
  const [ipSenderOpen, setIpSenderOpen] = useState(false);
  const openIpImport = () => {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept =
      ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    inp.onchange = (e) => handleImportIp(e);
    inp.click();
  };
  const handleImportIp = async (e) => {
    const file = e?.target?.files?.[0];
    if (!file) return;
    try {
      const { rows, sender } = await parseIpWorkbookFile(file);
      if (sender) {
        setIpSender((prev) => {
          const merged = { ...(prev || {}), ...sender };
          saveSender(merged);
          return merged;
        });
      }
      setIpPushResult(null);
      setIpBulk((prev) => ({ product: prev?.product || "imported", rows }));
      showToast(`Imported ${rows.length} parcel(s) from file ✓`, "success");
    } catch (err) {
      console.error("IP import failed:", err);
      showToast(
        `Import failed: ${err?.message || "unreadable file"}`,
        "error",
      );
    }
  };
  useEffect(() => {
    setIpSender(loadSender());
  }, []);

  // ── Scan physical-copy tracking IDs (Book tab) ──
  // Upload a photo of an EMS/India Post label sheet → OCR (Tesseract.js) →
  // extract the article numbers (2 letters + 9 digits + "IN") → editable
  // preview → push to the tracking_ids sheet (status "Not Used").
  const [scanOpen, setScanOpen] = useState(false);
  // Dispatch page sub-tabs (Queue / Scan / Create product / UTM / Book).
  const [bookSubTab, setBookSubTab] = useState(() => {
    const r = routeFromUrl();
    return r.tab === "book" && r.sub ? r.sub : "queue";
  });
  // Users + Track pages — sub-tabs for their stacked sections.
  const [userSubTab, setUserSubTab] = useState(() => {
    const r = routeFromUrl();
    return r.tab === "users" && r.sub ? r.sub : "customers";
  });
  const [trackSubTab, setTrackSubTab] = useState(() => TRACK_PAGES[routeFromUrl().tab] || "paste");
  const [scanBusy, setScanBusy] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanIds, setScanIds] = useState([]); // array of strings
  const [scanPushing, setScanPushing] = useState(false);
  const [scannerOpen, setScannerOpen] = useState(false);

  // A live-camera barcode hit → add if new (dedupe, keep order).
  const onScanDetect = (code) => {
    const id = String(code || "").trim().toUpperCase().replace(/\s+/g, "");
    if (!id) return;
    setScanIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const extractTrackingIds = (text) => {
    const out = [];
    String(text || "")
      .toUpperCase()
      .split(/\n/)
      .forEach((line) => {
        const compact = line.replace(/\s+/g, "");
        const m = compact.match(/[A-Z]{2}\d{9}[A-Z]{2}/g);
        if (m) m.forEach((x) => x.endsWith("IN") && out.push(x));
      });
    return out;
  };

  const runScanOcr = async (files) => {
    if (!files || !files.length) return;
    setScanBusy(true);
    setScanProgress(0);
    try {
      const Tesseract = (await import("tesseract.js")).default;
      const collected = new Set(scanIds);
      let done = 0;
      for (const file of files) {
        const { data } = await Tesseract.recognize(file, "eng", {
          logger: (m) => {
            if (m.status === "recognizing text") {
              const frac = (done + (m.progress || 0)) / files.length;
              setScanProgress(Math.round(frac * 100));
            }
          },
        });
        extractTrackingIds(data?.text).forEach((id) => collected.add(id));
        done += 1;
        setScanProgress(Math.round((done / files.length) * 100));
      }
      const list = [...collected];
      setScanIds(list);
      showToast(
        list.length
          ? `Found ${list.length} tracking ID(s) — review & submit`
          : "No tracking IDs detected — try a clearer photo",
        list.length ? "success" : "error",
      );
    } catch (err) {
      console.error("OCR failed:", err);
      showToast(`Scan failed: ${err?.message || "unreadable image"}`, "error");
    } finally {
      setScanBusy(false);
    }
  };

  const openScanUpload = () => {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = "image/*";
    inp.multiple = true;
    inp.onchange = (e) => runScanOcr(Array.from(e?.target?.files || []));
    inp.click();
  };

  const editScanId = (idx, val) =>
    setScanIds((prev) =>
      prev.map((v, i) => (i === idx ? val.toUpperCase().replace(/\s+/g, "") : v)),
    );
  const removeScanId = (idx) =>
    setScanIds((prev) => prev.filter((_, i) => i !== idx));
  const addScanId = () => setScanIds((prev) => [...prev, ""]);

  const pushScanIds = async () => {
    const ids = [...new Set(scanIds.map((s) => s.trim().toUpperCase()).filter(Boolean))];
    if (!ids.length) {
      showToast("Nothing to submit", "error");
      return;
    }
    setScanPushing(true);
    try {
      const res = await fetch("/api/tracking-ids", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "append", ids }),
      });
      const json = await res.json().catch(() => ({}));
      if (json.success) {
        showToast(
          `Pushed ${json.added} tracking ID(s)${json.skipped ? ` · ${json.skipped} already in sheet` : ""} ✓`,
          "success",
        );
        setScanIds([]);
      } else {
        showToast(`Push failed: ${json.error || "try again"}`, "error");
      }
    } catch (err) {
      showToast(`Push failed: ${err?.message || "network"}`, "error");
    } finally {
      setScanPushing(false);
    }
  };

  // Counts for the two buttons:
  //  • With a manual selection → you choose the product; ALL selected go into
  //    whichever file you click, so both buttons show the selected total.
  //  • With no selection → auto-classify all available into Speed vs Contractual.
  // Only orders with an operator-entered weight AND sizes qualify for the India
  // Post files — everything else is left out of both Speed and Contractual.
  const ipHasWeightSizes = (o) => {
    const w = parseInt(
      String(o["Weight(gm)"] ?? o["Weight (gm)"] ?? "").replace(/[^\d]/g, ""),
      10,
    );
    const sz = String(o["Sizes(Lxbxh)"] ?? o["Sizes (Lxbxh)"] ?? "").trim();
    return Number.isFinite(w) && w > 0 && sz.length > 0;
  };
  // Tracking ID decides the India Post file: E… → Speed, C… → Contractual.
  // A typed-but-not-pushed ID (pendingTracking) counts too. No ID yet →
  // weight / customer choice (classifyOrderProduct).
  const trkOf = (o) =>
    String(pendingTracking[String(o?.["Order ID"])] || o?.shippingId || o?.["Shipping ID"] || "").trim().toUpperCase();
  const trkProduct = (o) => productFromTracking(trkOf(o));
  const withTrk = (o) => {
    const t = trkOf(o);
    return t ? { ...o, "Shipping ID": t, shippingId: t } : o;
  };
  const ipProduct = (o) => trkProduct(o) || classifyOrderProduct(o);
  const openIpBulkPreview = (product) => {
    let pool;
    if (selectedIds.length > 0) {
      // Manual selection: orders with a tracking ID go by its prefix (E… Speed,
      // C… Contractual); the rest follow the button you clicked. Weight &
      // sizes still required.
      const set = new Set(selectedIds);
      pool = visibleOrders.filter(
        (o) =>
          set.has(o["Order ID"]) &&
          ipHasWeightSizes(o) &&
          (trkProduct(o) || product) === product,
      );
    } else {
      // No selection: auto-classified bucket (weighted orders only).
      pool = visibleOrders.filter(
        (o) => ipHasWeightSizes(o) && ipProduct(o) === product,
      );
    }
    if (pool.length === 0) {
      showToast(
        `No ${product} orders with weight & sizes to export.`,
        "error",
      );
      return;
    }
    const rows = pool.map((o, i) => buildPreviewRow(withTrk(o), i + 1));
    setIpPushResult(null);
    setIpBulk({ product, rows });
  };
  // India Post bulk export for an explicit order list (e.g. the Dispatch
  // queue). Only orders with weight & sizes entered qualify — same rule as
  // the Orders page; opens the same preview/edit modal before download.
  const openIpBulkForOrders = (product, pool0) => {
    // Only the orders that classify into THIS product (Speed vs Contractual)
    // and have weight & sizes — matches the counts shown on each button.
    const pool = (pool0 || []).filter(
      (o) => ipHasWeightSizes(o) && ipProduct(o) === product,
    );
    if (pool.length === 0) {
      showToast(
        `No ${product} orders with weight & sizes to export.`,
        "error",
      );
      return;
    }
    const rows = pool.map((o, i) => buildPreviewRow(withTrk(o), i + 1));
    setIpPushResult(null);
    setIpBulk({ product, rows });
  };
  const updateIpRow = (idx, key, value) => {
    setIpBulk((prev) => {
      if (!prev) return prev;
      const rows = prev.rows.map((r, i) =>
        i === idx ? { ...r, [key]: value } : r,
      );
      return { ...prev, rows };
    });
  };
  const removeIpRow = (idx) => {
    setIpBulk((prev) => {
      if (!prev) return prev;
      const rows = prev.rows
        .filter((_, i) => i !== idx)
        .map((r, i) => ({ ...r, serial: i + 1 }));
      return { ...prev, rows };
    });
  };
  const saveIpSender = () => {
    saveSender(ipSender);
    setIpSenderOpen(false);
    showToast("Sender details saved.", "success");
  };
  // Fill empty barcode/article cells with random UNUSED tracking IDs from the
  // pool — Speed pulls E… (EMS) IDs, Contractual pulls C… IDs. The consumed IDs
  // are remembered so they can be flipped to "Used" once the file downloads.
  const [ipFilling, setIpFilling] = useState(false);
  const [ipFilledIds, setIpFilledIds] = useState([]);
  const fillIpBarcodes = async () => {
    if (!ipBulk || !ipBulk.rows.length) return;
    const prefix = ipBulk.product === "contractual" ? "C" : "E";
    const emptyIdx = ipBulk.rows
      .map((r, i) => (String(r.barcode || "").trim() ? -1 : i))
      .filter((i) => i >= 0);
    if (!emptyIdx.length) {
      showToast("All rows already have a barcode.", "success");
      return;
    }
    setIpFilling(true);
    try {
      const res = await fetch(
        `/api/tracking-ids?status=unused&prefix=${prefix}&limit=${emptyIdx.length}`,
      );
      const json = await res.json().catch(() => ({}));
      const pool = Array.isArray(json.ids) ? json.ids : [];
      if (!pool.length) {
        showToast(
          `No unused ${prefix === "C" ? "Contractual (C…)" : "Speed (E…)"} tracking IDs in the pool.`,
          "error",
        );
        return;
      }
      const assigned = [];
      setIpBulk((prev) => {
        if (!prev) return prev;
        let p = 0;
        const rows = prev.rows.map((r) => {
          if (!String(r.barcode || "").trim() && p < pool.length) {
            const id = pool[p++];
            assigned.push(id);
            return { ...r, barcode: id };
          }
          return r;
        });
        return { ...prev, rows };
      });
      setIpFilledIds((prev) => [...new Set([...prev, ...assigned])]);
      showToast(
        `Filled ${assigned.length} barcode(s)${assigned.length < emptyIdx.length ? ` · pool ran out (${emptyIdx.length - assigned.length} left blank)` : ""} ✓`,
        "success",
      );
    } catch (err) {
      showToast(`Fill failed: ${err?.message || "network"}`, "error");
    } finally {
      setIpFilling(false);
    }
  };

  const [ipDownloading, setIpDownloading] = useState(false);
  // "New India Post format": one ArticleDetails sheet in the portal's newer
  // column order. Off → the classic 4-tab file. Remembered on this device.
  const [ipNewFormat, setIpNewFormat] = useState(() => {
    try {
      return localStorage.getItem("mo_ip_newfmt") === "1";
    } catch {
      return false;
    }
  });
  const toggleIpNewFormat = (on) => {
    setIpNewFormat(on);
    try {
      localStorage.setItem("mo_ip_newfmt", on ? "1" : "0");
    } catch {
      /* ignore */
    }
  };
  const downloadIpBulk = async () => {
    if (!ipBulk || ipBulk.rows.length === 0) return;
    // Guard: validate every row against India Post's field rules. The barcode /
    // article number is NOT required to download the file (you often fill those
    // in later on the portal) — only the Push-to-portal path enforces it.
    const bad = ipBulk.rows.filter((r) => {
      const errs = validateRow(r, ipSender);
      delete errs.barcode;
      return Object.keys(errs).length > 0;
    });
    if (bad.length > 0) {
      const senderBad = ipBulk.rows.some((r) => validateRow(r, ipSender).senderMobile);
      showToast(
        senderBad
          ? "Add a 10-digit sender mobile at the top, then fix the highlighted cells."
          : `${bad.length} row(s) have errors — fix the highlighted red cells.`,
        "error",
      );
      return;
    }
    setIpDownloading(true);
    try {
      const stamp = new Date().toISOString().slice(0, 10);
      const fname = `indiapost-${ipBulk.product}-${stamp}.xlsx`;
      if (ipNewFormat) await downloadIpWorkbookV2(fname, ipBulk.rows, ipSender);
      else await downloadIpWorkbook(fname, ipBulk.rows, ipSender);
      // Flip any pool barcodes consumed into this file to "Used" so they're not
      // handed out again. Fire-and-forget; the download already succeeded.
      const usedIds = [
        ...new Set(
          ipBulk.rows
            .map((r) => String(r.barcode || "").trim().toUpperCase())
            .filter((id) => ipFilledIds.includes(id)),
        ),
      ];
      if (usedIds.length) {
        fetch("/api/tracking-ids", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "markUsed", ids: usedIds }),
        }).catch(() => {});
      }

      // On download, every order in this file is being shipped: move it to
      // "In Transit" and (when a barcode was filled) save the tracking ID to
      // its Shipping ID so the customer + admin see it without a separate step.
      let pushed = 0;
      let moved = 0;
      // Cancelled orders in the file still get their tracking ID, but keep
      // their status unless the operator OKs the change.
      const ipMove = new Set(
        (await guardCancelled(
          ipBulk.rows
            .map((r) => ({ oid: String(r.orderId || "").trim(), target: "In Transit" }))
            .filter((i) => i.oid),
        )).map((i) => i.oid),
      );
      ipBulk.rows.forEach((r) => {
        const tid = String(r.barcode || "").trim();
        const oid = String(r.orderId || "").trim();
        if (!oid) return;
        if (!ipMove.has(oid)) {
          if (tid) {
            patchLocalOrder(oid, { "Shipping ID": tid, shippingId: tid });
            updateOrderRow(oid, { "Shipping ID": tid }).catch(() => {});
            pushed += 1;
          }
          return;
        }
        const fields = { "Order Status": "In Transit" };
        if (tid) {
          fields["Shipping ID"] = tid;
          pushed += 1;
        }
        moved += 1;
        patchLocalOrder(
          oid,
          tid
            ? { ...fields, shippingId: tid, status: "In Transit" }
            : { ...fields, status: "In Transit" },
        );
        updateOrderRow(oid, fields).catch(() => {});
      });
      if (moved) setTimeout(fetchOrders, 1600);

      showToast(
        `${ipBulk.rows.length}-parcel ${ipBulk.product} file downloaded ✓${moved ? ` · ${moved} order(s) → In Transit` : ""}${pushed ? ` · ${pushed} tracking ID(s) saved` : ""}`,
        "success",
      );
      setIpFilledIds([]);
      setIpBulk(null);
    } catch (e) {
      console.error("IP bulk export failed:", e);
      showToast("Export failed — please try again.", "error");
    } finally {
      setIpDownloading(false);
    }
  };

  // Push the batch straight to the India Post portal via our server route
  // (AUTH01 login + BBD01 file upload). Result/errors are shown in the modal.
  const [ipPushing, setIpPushing] = useState(false);
  const [ipPushResult, setIpPushResult] = useState(null);
  const pushIpBulk = async () => {
    if (!ipBulk || ipBulk.rows.length === 0) return;
    const bad = ipBulk.rows.filter(
      (r) => Object.keys(validateRow(r, ipSender)).length > 0,
    );
    if (bad.length > 0) {
      showToast(`${bad.length} row(s) have errors — fix the red cells first.`, "error");
      return;
    }
    if (
      !(await ask({ title: `Book ${ipBulk.rows.length} ${ipBulk.product} parcel${ipBulk.rows.length === 1 ? "" : "s"} now?`, body: "This submits the batch to the India Post portal.", yes: "Book them" }))
    )
      return;
    setIpPushing(true);
    setIpPushResult(null);
    try {
      const blob = await buildIpWorkbookBlob(ipBulk.rows, ipSender);
      const fd = new FormData();
      const stamp = new Date().toISOString().slice(0, 10);
      fd.append("file", blob, `indiapost-${ipBulk.product}-${stamp}.xlsx`);
      fd.append("product", ipBulk.product);
      const res = await fetch("/api/india-post/bulk-book", {
        method: "POST",
        body: fd,
      });
      const json = await res.json().catch(() => ({}));
      setIpPushResult({ httpOk: res.ok, ...json });
      if (json.ok) {
        showToast(`Batch pushed to India Post ✓`, "success");
      } else if (json.stage === "config") {
        showToast("India Post API isn't configured yet — see the note below.", "error");
      } else {
        showToast("India Post rejected the batch — see details below.", "error");
      }
    } catch (e) {
      console.error("IP push failed:", e);
      setIpPushResult({ httpOk: false, error: String(e?.message || e) });
      showToast("Could not reach the portal — try again.", "error");
    } finally {
      setIpPushing(false);
    }
  };

  // Unconfirmed-orders confirmation flow. On page open (once orders load) a
  // slide-up modal lists orders still "Unconfirmed" so the admin can WhatsApp
  // the customer and move them to Processing — protecting conversion. A header
  // icon reopens it; a skip button dismisses it for the session.
  const [showUnconfirmed, setShowUnconfirmed] = useState(false);
  // Keep the "waiting for" timers moving while the confirm queue is open.
  useEffect(() => {
    if (!showUnconfirmed) return undefined;
    const id = setInterval(() => setLiveNow(Date.now()), 15000);
    return () => clearInterval(id);
  }, [showUnconfirmed]);
// orderIds queued to delete
  const [cardBulkStatus, setCardBulkStatus] = useState("Getting Shipped");
  const [cardBulkBusy, setCardBulkBusy] = useState(false);
  // Queued per-card status edits waiting to be pushed to the sheet in one go
  // (orderId -> new status), so changing many statuses doesn't reload each time.
  const [pendingStatus, setPendingStatus] = useState({});
  const [pushingStatus, setPushingStatus] = useState(false);
  // Queued tracking IDs — saved locally, pushed to the sheet together. Restored
  // from localStorage so a queued-but-not-pushed batch survives a reload (the
  // top bar keeps offering Push / Discard until it's actually pushed or cleared).
  const [pendingTracking, setPendingTracking] = useState(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = localStorage.getItem("mo_pending_tracking");
      const obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === "object" ? obj : {};
    } catch {
      return {};
    }
  });
  const [pushingTracking, setPushingTracking] = useState(false);
  // Queued weight & size edits (orderId → {"Weight(gm)", "Sizes(Lxbxh)"}),
  // saved locally and pushed with the tracking IDs in one go.
  const [pendingShip, setPendingShip] = useState(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = localStorage.getItem("mo_pending_ship");
      const obj = raw ? JSON.parse(raw) : {};
      return obj && typeof obj === "object" ? obj : {};
    } catch {
      return {};
    }
  });
  useEffect(() => {
    try {
      if (Object.keys(pendingShip).length)
        localStorage.setItem("mo_pending_ship", JSON.stringify(pendingShip));
      else localStorage.removeItem("mo_pending_ship");
    } catch {}
  }, [pendingShip]);
  useEffect(() => {
    const ids = Object.keys(pendingShip);
    if (!ids.length || !orders.length) return;
    let changed = false;
    const next = orders.map((o) => {
      const p = pendingShip[String(o["Order ID"])];
      if (
        p &&
        (o["Weight(gm)"] !== p["Weight(gm)"] || o["Sizes(Lxbxh)"] !== p["Sizes(Lxbxh)"])
      ) {
        changed = true;
        return { ...o, ...p };
      }
      return o;
    });
    if (changed) setOrders(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, pendingShip]);
  // Persist the queued tracking IDs whenever they change (cleared on push/discard).
  useEffect(() => {
    try {
      if (Object.keys(pendingTracking).length) {
        localStorage.setItem(
          "mo_pending_tracking",
          JSON.stringify(pendingTracking),
        );
      } else {
        localStorage.removeItem("mo_pending_tracking");
      }
    } catch {}
  }, [pendingTracking]);
  // Re-apply queued tracking IDs onto freshly-fetched orders so the cards show
  // them again after a reload (until the batch is pushed to the sheet).
  useEffect(() => {
    const ids = Object.keys(pendingTracking);
    if (!ids.length || !orders.length) return;
    let changed = false;
    const next = orders.map((o) => {
      const tid = pendingTracking[String(o["Order ID"])];
      if (tid && o["Shipping ID"] !== tid) {
        changed = true;
        return { ...o, "Shipping ID": tid, shippingId: tid };
      }
      return o;
    });
    if (changed) setOrders(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, pendingTracking]);
  const [bulkStage, setBulkStage] = useState(null); // WhatsApp stage key for bulk send
  const [bulkSent, setBulkSent] = useState([]); // order IDs already messaged
  // Orders for the bulk WhatsApp sheet when opened from Track (selected
  // tracking IDs); null = the Orders tab selection.
  const [bulkPool, setBulkPool] = useState(null);
  const hasDeliveryDateCol = useRef(false); // the sheet has the Delivery Date column
  const hasHoldReasonCol = useRef(false); // the sheet's Hold Reason column exists
  const bulkOrders = () =>
    bulkPool || orders.filter((o) => selectedIds.includes(o["Order ID"]));
  // Return/refund requests (Exchange Books tab), keyed by Order ID.
  const [returnsByOrder, setReturnsByOrder] = useState({});
  // Trustpilot review requests: who was asked already (this device), and who
  // the user chose to include anyway in the open sheet.
  const [tpAsked, setTpAsked] = useState(loadAsked);
  const [tpForce, setTpForce] = useState([]);
  const markTpAsked = (phones, asked = true) => setTpAsked(saveAsked(phones, asked));
  const tpSplit = (list, sheet = false) =>
    splitForReview(list, {
      log: tpAsked,
      returns: returnsByOrder,
      sentNow: sheet ? bulkSent : [],
      force: sheet ? tpForce : [],
    });
  // Who the open sheet will message: everyone picked, except that a review
  // request goes only to delivered customers who weren't asked before.
  const bulkTargets = () =>
    bulkStage === TP_KEY ? tpSplit(bulkOrders(), true).ready : bulkOrders();
  // Card row on delivered orders and parcels: opens the message list with the
  // Trustpilot message picked.
  const tpAskRow = (o) => {
    const phone = phone10Of(o);
    if (!phone || !isDeliveredOrder(o)) return null;
    const at = tpAsked[phone];
    return (
      <button
        type="button"
        className={`dd-row tp-row${at ? " asked" : ""}`}
        onClick={(e) => {
          e.stopPropagation();
          pendingPickerChannel.current = "wa";
          pendingWaSel.current = TP_KEY;
          setWaPickerOrder(o);
        }}
      >
        <Star size={17} aria-hidden="true" />
        <span className="dd-row-t">
          <b>Trustpilot review</b>
          <small>
            {at
              ? `Asked on ${new Date(at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`
              : "Send the review link on WhatsApp"}
          </small>
        </span>
        <span className="dd-row-go">{at ? "Ask again" : "Ask"}</span>
      </button>
    );
  };
  const openTrustpilotAsk = () => {
    setBulkSent([]);
    setTpForce([]);
    setBulkStage(TP_KEY);
  };
  // "Auto next": after each chat, coming back to this page opens the next
  // person's chat by itself (and ticks them as sent). Remembered per device.
  const [bulkAuto, setBulkAuto] = useState(false);
  useEffect(() => {
    try {
      setBulkAuto(localStorage.getItem("mo_bulk_wa_auto") !== "0");
    } catch {
      setBulkAuto(true);
    }
  }, []);
  const toggleBulkAuto = () =>
    setBulkAuto((v) => {
      try {
        localStorage.setItem("mo_bulk_wa_auto", v ? "0" : "1");
      } catch {}
      return !v;
    });
  const bulkAwayRef = useRef(false); // a chat was opened and we left the page
  // Inside the TBX Admin Android app (v2+): the app adds ?app=2 to its URLs.
  // Remembered so in-page navigation that drops the param keeps the buttons.
  const [inApp, setInApp] = useState(false);
  useEffect(() => {
    try {
      const v = Number(new URLSearchParams(window.location.search).get("app") || 0);
      if (v >= 2) localStorage.setItem("mo_app", String(v));
      setInApp(Number(localStorage.getItem("mo_app") || 0) >= 2);
    } catch {}
  }, []);
  // Hand off to the app's native screens (Android intent links).
  // SMS date range for "Fetch India Post SMS": today | yesterday | 3 | 7 | custom.
  const [smsRange, setSmsRange] = useState("today");
  const [smsFrom, setSmsFrom] = useState("");
  const [smsTo, setSmsTo] = useState("");
  const smsRangeMs = () => {
    const day = (d) => {
      const x = new Date(d);
      x.setHours(0, 0, 0, 0);
      return x.getTime();
    };
    const today = day(Date.now());
    const D = 86400000;
    if (smsRange === "yesterday") return { from: today - D, to: today };
    if (smsRange === "3") return { from: today - 2 * D, to: today + D };
    if (smsRange === "7") return { from: today - 6 * D, to: today + D };
    if (smsRange === "custom" && smsFrom) {
      const from = day(`${smsFrom}T00:00`);
      const to = smsTo ? day(`${smsTo}T00:00`) + D : today + D;
      return { from, to: Math.max(to, from + D) };
    }
    return { from: today, to: today + D };
  };
  const nativeFetchSms = () => {
    const { from, to } = smsRangeMs();
    window.location.href = `intent://sms?from=${from}&to=${to}#Intent;scheme=tbxadmin;package=in.thebookx.admin;end`;
  };
  const nativeWaSendAll = (list) => {
    const q = list
      .map((o) => {
        const msg = waMessages(o).find((m) => m.key === bulkStage);
        const p = String(o["Phone Number"] || "").replace(/\D/g, "");
        return msg && p
          ? { i: String(o["Order ID"]), p, t: msg.text, n: String(o["Customer Name"] || "").trim() }
          : null;
      })
      .filter(Boolean);
    if (!q.length) return;
    rememberHandoff(bulkStage, list);
    window.location.href =
      "intent://wa#Intent;scheme=tbxadmin;package=in.thebookx.admin;S.q=" +
      encodeURIComponent(JSON.stringify(q)) +
      ";end";
  };
  // Back from the app's WhatsApp auto-send: ?wa_sent=ID,ID&wa_fail=ID
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (!q.has("wa_sent") && !q.has("wa_fail")) return;
    const split = (k) => String(q.get(k) || "").split(",").filter(Boolean);
    const sent = split("wa_sent");
    const fail = split("wa_fail");
    const asked = takeHandoffPhones(sent);
    if (asked.length) markTpAsked(asked);
    const url = new URL(window.location.href);
    ["wa_sent", "wa_fail"].forEach((k) => url.searchParams.delete(k));
    window.history.replaceState(window.history.state, "", url);
    showToast(
      `WhatsApp: ${sent.length} sent` + (fail.length ? ` · ${fail.length} not sent (${fail.join(", ")})` : ""),
      fail.length ? "error" : "success",
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [bulkBlocked, setBulkBlocked] = useState(false); // browser stopped the auto-open
  // Open one person's chat; returns false when the browser blocked the tab.
  const bulkOpenChat = (o) => {
    const msg = waMessages(o).find((m) => m.key === bulkStage);
    if (!msg) return false;
    const digits = String(o["Phone Number"] || "").replace(/\D/g, "");
    if (!digits) return false;
    const num = digits.length === 10 ? `91${digits}` : digits;
    const w = window.open(`https://wa.me/${num}?text=${encodeURIComponent(msg.text)}`, "_blank");
    if (!w) return false;
    try {
      w.opener = null;
    } catch {}
    bulkAwayRef.current = true;
    noteTrack([o["Order ID"]], `WhatsApp: ${msg.label}`);
    setBulkSent((prev) => (prev.includes(o["Order ID"]) ? prev : [...prev, o["Order ID"]]));
    if (bulkStage === TP_KEY) markTpAsked([phone10Of(o)]);
    return true;
  };
  useEffect(() => {
    if (!bulkStage) {
      bulkAwayRef.current = false;
      setBulkBlocked(false);
      setBulkPool(null);
      // Same list when already empty: a new [] here re-ran this effect for ever.
      setTpForce((p) => (p.length ? [] : p));
      return;
    }
    const onBack = () => {
      if (document.visibilityState !== "visible" || !bulkAwayRef.current || !bulkAuto) return;
      bulkAwayRef.current = false;
      const next = bulkTargets().find((o) => !bulkSent.includes(o["Order ID"]));
      if (!next) return;
      setTimeout(() => {
        if (!bulkOpenChat(next)) setBulkBlocked(true);
        else setBulkBlocked(false);
      }, 600);
    };
    document.addEventListener("visibilitychange", onBack);
    window.addEventListener("focus", onBack);
    return () => {
      document.removeEventListener("visibilitychange", onBack);
      window.removeEventListener("focus", onBack);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bulkStage, bulkAuto, bulkSent, selectedIds, orders, bulkPool, tpAsked, tpForce, returnsByOrder]);
  const [mergeGroup, setMergeGroup] = useState(null); // customer group under merge preview
  const [merging, setMerging] = useState(false); // merge write in progress
  const [mergeStatusDrafts, setMergeStatusDrafts] = useState({}); // per-order status edits in merge modal
  const [waPick, setWaPick] = useState(""); // dropdown-selected stage (not yet triggered)
  // Book tab — paste order IDs, show only those as inline booking cards.
  const [bookIdsRaw, setBookIdsRaw] = useState("");
  // Uploaded { orderId: weightGrams } overrides applied to booking cards.
  const [bookWeights, setBookWeights] = useState({});
  const importBookWeights = () => {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept =
      ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    inp.onchange = async (e) => {
      const file = e?.target?.files?.[0];
      if (!file) return;
      try {
        const map = await parseWeightsFile(file);
        const n = Object.keys(map).length;
        if (!n) {
          showToast("No order-id + weight rows found in that sheet.", "error");
          return;
        }
        setBookWeights((prev) => ({ ...prev, ...map }));
        showToast(`Assigned weights to ${n} order(s) ✓`, "success");
      } catch (err) {
        console.error("Weights import failed:", err);
        showToast(`Import failed: ${err?.message || "unreadable file"}`, "error");
      }
    };
    inp.click();
  };
  // Upload a BOOKED India Post .xlsx → map its Order ID (BULK REFERENCE) to the
  // allocated tracking (BARCODE NO), write each to the order's Shipping ID and
  // flip the status to "In Transit". One batch, then refetch.
  const [bookedImporting, setBookedImporting] = useState(false);
  const importBookedTracking = () => {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept =
      ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    inp.onchange = async (e) => {
      const file = e?.target?.files?.[0];
      if (!file) return;
      setBookedImporting(true);
      try {
        const map = await parseBookedTrackingFile(file);
        const entries = Object.entries(map);
        if (!entries.length) {
          showToast(
            "No order-id + tracking rows found in that booked file.",
            "error",
          );
          return;
        }
        // Cancelled orders get the tracking ID only, unless OK'd.
        const bkMove = new Set(
          (await guardCancelled(entries.map(([oid]) => ({ oid, target: "In Transit" })))).map(
            (i) => String(i.oid),
          ),
        );
        const bkFields = (oid, tid) =>
          bkMove.has(String(oid))
            ? { "Shipping ID": tid, "Order Status": "In Transit" }
            : { "Shipping ID": tid };
        // Optimistic local update.
        entries.forEach(([oid, tid]) =>
          patchLocalOrder(oid, {
            ...bkFields(oid, tid),
            shippingId: tid,
            ...(bkMove.has(String(oid)) ? { status: "In Transit" } : {}),
          }),
        );
        await Promise.all(
          entries.map(([oid, tid]) =>
            updateOrderRow(oid, bkFields(oid, tid)).catch((err) =>
              console.error("Booked tracking push failed:", oid, err),
            ),
          ),
        );
        showToast(
          `${entries.length} order(s) marked In Transit with tracking ✓`,
          "success",
        );
        setTimeout(fetchOrders, 1400);
      } catch (err) {
        console.error("Booked import failed:", err);
        showToast(`Import failed: ${err?.message || "unreadable file"}`, "error");
      } finally {
        setBookedImporting(false);
      }
    };
    inp.click();
  };
  // Push every tracking ID entered in the Book cards to its order's Shipping ID
  // column in the sheet (reads the localStorage-persisted drafts).
  const [bookPushBusy, setBookPushBusy] = useState(false);
  const pushBookTracking = async () => {
    let drafts = {};
    try {
      drafts = JSON.parse(localStorage.getItem("ip_track_drafts") || "{}") || {};
    } catch {}
    // Prefer a saved ("Save as booked") tracking ID, then any unsaved draft.
    const enriched = bookMatchedOrders
      .map((o) => {
        const oid = o["Order ID"];
        const booked = bookedInfo(oid);
        const trackingId = String(
          (booked && booked.tracking) || drafts[oid] || "",
        ).trim();
        return { orderId: oid, trackingId };
      })
      .filter((r) => r.orderId && r.trackingId);
    if (enriched.length === 0) {
      showToast("No tracking IDs entered in the cards yet.", "error");
      return;
    }
    if (!SHEET_EDIT_API_URL) {
      showToast("Sheet edit endpoint isn't configured.", "error");
      return;
    }
    setBookPushBusy(true);
    try {
      const body = new URLSearchParams({
        action: "trackingBulk",
        data: JSON.stringify(enriched),
      });
      invalidateCache("orders", "wallet");
      await sheetFetch(SHEET_EDIT_API_URL, { method: "POST", mode: "no-cors", body });
      enriched.forEach((r) =>
        patchLocalOrder(r.orderId, {
          "Shipping ID": r.trackingId,
          shippingId: r.trackingId,
        }),
      );
      showToast(
        `Pushed ${enriched.length} tracking ID(s) to the sheet ✓`,
        "success",
      );
      setTimeout(fetchOrders, 1400);
    } catch (e) {
      console.error("Book tracking push failed:", e);
      showToast("Push failed — please try again.", "error");
    } finally {
      setBookPushBusy(false);
    }
  };

  const [accOpen, setAccOpen] = useState({
    analytics: true,
    bookProfit: false,
    calendar: false,
    indiapost: true,
    orders: true,
    users: true,
    cod: true,
    online: true,
  });

// parsed + normalized
// {pushed} | null
// { orderId: status }




  // Bulk-change the Order Status for every currently selected card, writing
  // each change back to the sheet (same path as the per-order dropdown).
  const applyCardBulkStatus = async () => {
    const st = cardBulkStatus;
    if (selectedIds.length === 0 || !st) return;
    const ids = (await guardCancelled(selectedIds.map((oid) => ({ oid, target: st })))).map(
      (i) => i.oid,
    );
    if (ids.length === 0) return;
    setCardBulkBusy(true);
    for (const id of ids) {
      patchLocalOrder(id, { "Order Status": st, status: st });
    }
    try {
      await Promise.all(
        ids.map((id) =>
          updateOrderRow(id, { "Order Status": st }).catch((e) =>
            console.error("Bulk status save failed for", id, e),
          ),
        ),
      );
    } finally {
      setCardBulkBusy(false);
      setSelectedIds([]);
      setCardSelectMode(false);
      setTimeout(fetchOrders, 1300);
    }
  };

  // Push every queued per-card status edit to the sheet in one batch, then
  // refetch once (instead of a write + reload on every single dropdown change).
  const pushPendingStatus = async () => {
    const all = Object.entries(pendingStatus);
    if (all.length === 0) return;
    const okIds = new Set(
      (await guardCancelled(all.map(([oid, target]) => ({ oid, target })))).map((i) => String(i.oid)),
    );
    const entries = all.filter(([id]) => okIds.has(String(id)));
    if (entries.length === 0) {
      // Everything was a cancelled order the operator kept — undo the queue.
      setPendingStatus({});
      fetchOrders({ force: true });
      return;
    }
    setPushingStatus(true);
    try {
      await Promise.all(
        entries.map(([id, st]) =>
          updateOrderRow(id, { "Order Status": st }).catch((e) =>
            console.error("Status push failed for", id, e),
          ),
        ),
      );
    } finally {
      setPushingStatus(false);
      setPendingStatus({});
      setTimeout(fetchOrders, 1300);
    }
  };

  // Discard queued status edits and reload the true sheet values.
  const discardPendingStatus = () => {
    setPendingStatus({});
    fetchOrders({ force: true });
  };

  // Queue a tracking ID (local only) — pushed to the sheet with the others.
  const queueTracking = (order, value) => {
    const orderId = order["Order ID"];
    const tid = String(value || "").trim();
    if (!orderId || !tid) return;
    setPendingTracking((p) => ({ ...p, [orderId]: tid }));
    patchLocalOrder(orderId, { "Shipping ID": tid, shippingId: tid });
    setTrackDrafts((p) => {
      const n = { ...p };
      delete n[orderId];
      return n;
    });
  };

  // Every order with a queued shipment edit (weight/size and/or tracking).
  const pendingShipIds = [
    ...new Set([...Object.keys(pendingShip), ...Object.keys(pendingTracking)]),
  ];
  // Push all queued weight, size & tracking edits — one write per order, all
  // in parallel. The cards already show the new values, so no re-read.
  // After a Push, email "your order is on its way" (with the Track91 link) to
  // every pushed order that just got a tracking ID and has an email. On by
  // default; each tracking ID is emailed once (remembered in this browser).
  const [emailOnPush, setEmailOnPush] = useState(true);
  useEffect(() => {
    try {
      if (localStorage.getItem("mo_push_email") === "0") setEmailOnPush(false);
    } catch {}
  }, []);
  const toggleEmailOnPush = (on) => {
    setEmailOnPush(on);
    try {
      localStorage.setItem("mo_push_email", on ? "1" : "0");
    } catch {}
  };
  const transitEmailedSet = () => {
    try {
      return new Set(JSON.parse(localStorage.getItem("mo_transit_emailed") || "[]"));
    } catch {
      return new Set();
    }
  };
  // Orders in the push queue that would get the in-transit email.
  const pushEmailTargets = (ids = pendingShipIds) => {
    const done = transitEmailedSet();
    return ids
      .map((id) => {
        const trk = String(pendingTracking[id] || "").trim().toUpperCase();
        if (!trk || done.has(trk)) return null;
        const o = orders.find((x) => String(x["Order ID"]) === String(id));
        const to = String(o?.["Email"] || "").trim();
        return o && to ? { order: { ...o, "Shipping ID": trk, shippingId: trk }, to, trk } : null;
      })
      .filter(Boolean);
  };
  const sendTransitEmails = async (targets) => {
    let ok = 0;
    const sent = [];
    for (let i = 0; i < targets.length; i += 5) {
      // eslint-disable-next-line no-await-in-loop
      const res = await Promise.all(
        targets.slice(i, i + 5).map(({ order, to, trk }) => {
          const tpl = emailStatusTemplates(order).find((t) => t.key === "shipped");
          const items = (order.parsedBooks || []).map((b) => ({
            name: b.name,
            qty: Number(b.quantity) || 1,
            price: Number(b.total) || (Number(b.price) || 0) * (Number(b.quantity) || 1),
          }));
          return sendOrderStatusEmail({
            to,
            order: orderEmailFromRow(order, items),
            status: tpl.status,
            tracking: trk,
            heading: tpl.heading,
            subheading: tpl.subheading,
          }).then((r) => (r ? trk : null));
        }),
      );
      res.forEach((t) => {
        if (t) {
          ok += 1;
          sent.push(t);
        }
      });
    }
    if (sent.length) {
      try {
        const all = [...transitEmailedSet(), ...sent].slice(-2000);
        localStorage.setItem("mo_transit_emailed", JSON.stringify(all));
      } catch {}
    }
    return ok;
  };
  const pushPendingShipments = async () => {
    const ids = pendingShipIds;
    if (!ids.length) return;
    const mailTargets = emailOnPush ? pushEmailTargets(ids) : [];
    setPushingTracking(true);
    try {
      await Promise.all(
        ids.map((id) => {
          const fields = { ...(pendingShip[id] || {}) };
          if (pendingTracking[id]) fields["Shipping ID"] = pendingTracking[id];
          return updateOrderRow(id, fields).catch((e) =>
            console.error("Shipment push failed for", id, e),
          );
        }),
      );
      setPendingShip({});
      setPendingTracking({});
      // Pushed — drop the local drafts for these cards.
      const drop = (p) => {
        const n = { ...p };
        ids.forEach((id) => delete n[id]);
        return n;
      };
      setTrackDrafts(drop);
      setParcelDrafts(drop);
      showToast(
        `Pushed ${ids.length} order${ids.length === 1 ? "" : "s"} to the sheet ✓`,
        "success",
      );
      if (mailTargets.length) {
        const sentN = await sendTransitEmails(mailTargets);
        showToast(
          sentN === mailTargets.length
            ? `“On its way” email sent to ${sentN} customer${sentN === 1 ? "" : "s"} ✓`
            : `Emailed ${sentN} of ${mailTargets.length} — the rest failed, send them from the card.`,
          sentN === mailTargets.length ? "success" : "error",
        );
      }
    } finally {
      setPushingTracking(false);
    }
  };
  const discardPendingShipments = () => {
    setPendingShip({});
    setPendingTracking({});
    fetchOrders({ force: true });
  };


  // Scrollable section tabs — jump to a section, remembered across sessions.
  const [activeTab, setActiveTab] = useState(() => routeFromUrl().tab);

  // Batch-labels tab: paste order IDs → show only those orders + bulk labels.
  const [batchInput, setBatchInput] = useState("");
  const [batchOff, setBatchOff] = useState([]); // unticked; every order found starts ticked
  const [batchDetail, setBatchDetail] = useState(null); // order shown in slide-up
  const [batchLinkCopied, setBatchLinkCopied] = useState(false);
  const [batchSharing, setBatchSharing] = useState(false);
  // Prefill from a shared link (…/manage-orders?batch=ORD1,ORD2), open the tab.
  useEffect(() => {
    try {
      const p = new URLSearchParams(window.location.search).get("batch");
      if (p) {
        const ids = extractOrderIds(decodeURIComponent(p));
        if (ids.length) {
          setBatchInput(ids.join("\n"));
          setActiveTab("batch");
        }
      }
    } catch {}
  }, []);
  // Shared dispatch link (…/manage-orders?dispatch=ORD1,ORD2) → load those
  // orders into the dispatch queue and open the Dispatch tab.
  useEffect(() => {
    try {
      const p = new URLSearchParams(window.location.search).get("dispatch");
      if (p) {
        const ids = extractOrderIds(decodeURIComponent(p));
        if (ids.length) {
          setDispatchIds(ids);
          try {
            localStorage.setItem("mo_dispatch_ids", JSON.stringify(ids));
            localStorage.setItem("mo_active_tab", "book");
          } catch {}
          setActiveTab("book");
          setBookSubTab("queue");
        }
      }
    } catch {}
  }, []);
  // ── Routing: the page lives in the URL (?view=…&sub=…). Navigating pushes
  // a history entry, so the browser / phone Back button returns to the last
  // page; Back/Forward re-read the URL. Other params (?order=…) are kept.
  // Order card → this customer's page in Customer lookup (?q=<phone>).
  const openCustomerLookup = (phone) => {
    const q = String(phone || "").replace(/\D/g, "").slice(-10);
    if (!q) return;
    const url = new URL(window.location.href);
    url.searchParams.set("q", q);
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    goToTab("lookup");
  };
  const goToTab = (key, sub) => {
    if (sub) {
      if (key === "book") setBookSubTab(sub);
      else if (key === "users") setUserSubTab(sub);
    }
    if (TRACK_PAGES[key]) setTrackSubTab(TRACK_PAGES[key]);
    setActiveTab(key);
    setAccOpen((p) => ({ ...p, [key]: true }));
    if (typeof window !== "undefined") window.scrollTo({ top: 0 });
  };
  // Back inside the console: previous page if we came from one, else a
  // sensible parent (Settings for its pages, Home otherwise).
  const goBack = () => {
    if (typeof window !== "undefined" && window.history.state?.moView) {
      window.history.back();
      return;
    }
    goToTab(MAIN_TABS.includes(activeTab) ? "analytics" : "settings");
  };
  // Orders page with just this order on it, whatever was filtered before.
  const showOrder = (oid) => {
    // Dated ahead: it has no card yet, so show when it will appear.
    if (futureOrders.some((o) => String(o["Order ID"]) === String(oid))) {
      setFutureOpen(true);
      return;
    }
    setDateFrom("");
    setDateTo("");
    setSelectedDate("");
    setPaymentFilter("all");
    setPlaceFilter({ state: "", city: "" });
    setOrderPickFilter("all");
    setSearchQuery(oid);
    setStatusFilter(["all"]);
    if (activeTab !== "orders") goToTab("orders");
  };
  // Quick find: ⌘K / Ctrl+K anywhere, "/" when not typing. Stays shut over an
  // open pop-up, so a half-made edit is never left behind.
  const [finding, setFinding] = useState(false);
  useEffect(() => {
    const onKey = (e) => {
      const k = e.key?.toLowerCase();
      const combo = k === "k" && (e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey;
      const slash = k === "/" && !e.metaKey && !e.ctrlKey && !e.altKey && !e.target?.closest?.("input, textarea, select, [contenteditable=true]");
      if (!combo && !slash) return;
      if (document.querySelector(".bill-modal-overlay, dialog[open], .admin-lock-page")) return;
      e.preventDefault();
      setFinding(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    if (!MAIN_TABS.includes(activeTab) && activeTab !== "settings") notePage(activeTab);
  }, [activeTab]);
  // The frame is memoised: hand it callbacks that never change.
  const frameNow = useRef({});
  frameNow.current = { goToTab, toggleRail, toggleDark };
  const [frame] = useState(() => ({
    go: (key) => frameNow.current.goToTab(key),
    rail: () => frameNow.current.toggleRail(),
    theme: () => frameNow.current.toggleDark(),
  }));
  const frameTab = MAIN_TABS.includes(activeTab) ? activeTab : "settings"; // Settings stays lit on its pages
  const routeBooted = useRef(false);
  useEffect(() => {
    const t = SECTION_TABS.find((x) => x.key === activeTab);
    if (!t) return;
    const url = new URL(window.location.href);
    url.searchParams.set("view", t.view);
    const sub =
      activeTab === "book" ? bookSubTab : activeTab === "users" ? userSubTab : "";
    if (sub) url.searchParams.set("sub", sub);
    else url.searchParams.delete("sub");
    const next = url.pathname + url.search + url.hash;
    const cur = window.location.pathname + window.location.search + window.location.hash;
    const state = { ...(window.history.state || {}), moView: `${t.view}:${sub}` };
    if (!routeBooted.current) {
      routeBooted.current = true;
      window.history.replaceState({ ...state, moView: undefined }, "", next);
    } else if (next !== cur) {
      window.history.pushState(state, "", next);
    }
    try {
      localStorage.setItem("mo_active_tab", activeTab);
    } catch {}
  }, [activeTab, bookSubTab, userSubTab]);
  useEffect(() => {
    const onPop = () => {
      const r = routeFromUrl();
      if (r.sub) {
        if (r.tab === "book") setBookSubTab(r.sub);
        else if (r.tab === "users") setUserSubTab(r.sub);
      }
      if (TRACK_PAGES[r.tab]) setTrackSubTab(TRACK_PAGES[r.tab]);
      setActiveTab(r.tab);
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  // The confirm queue is a page now; its live timers follow the route.
  useEffect(() => {
    setShowUnconfirmed(activeTab === "confirm");
  }, [activeTab]);

  // ── Track & notify: paste many India Post article numbers (or the raw SMS /
  // booking-report text) into a textarea; we extract every article number,
  // match each against an order by Shipping ID, and stack the matches grouped
  // by date. Status changes + the list persist across sessions (localStorage).
  const [trackInput, setTrackInput] = useState("");
  const [trackError, setTrackError] = useState("");
  const [trackList, setTrackList] = useState([]);
  // What Track shows: the list without cancelled orders. They stay in the saved
  // list, so an order that is taken up again comes back by itself.
  const trackShown = useMemo(() => {
    const want = new Set(trackList.map((r) => String(r["Order ID"])));
    const now = new Map();
    orders.forEach((o) => {
      const id = String(o["Order ID"]);
      if (want.has(id)) now.set(id, o["Order Status"]);
    });
    return trackList.filter((r) => {
      const id = String(r["Order ID"]);
      return !isOffTrack(now.has(id) ? now.get(id) : r.status);
    });
  }, [trackList, orders]);
// selected Order IDs
  // Per-row email template pick + bulk email template + bulk send progress for
  // the matched-tracking list (mirrors the WhatsApp picker, but actually sends
  // branded emails via the API to every tracked order that has an email).
  const [trackEmailBulkKey, setTrackEmailBulkKey] = useState("ofd");
  const [trackEmailBulkProgress, setTrackEmailBulkProgress] = useState(null);
  // Per-book refund-to-wallet (missing / not-found books) from a tracked card.
  const [refundOrder, setRefundOrder] = useState(null); // the track row
  const [refundChecks, setRefundChecks] = useState({}); // { idx: true }
  const [refundPrices, setRefundPrices] = useState({}); // { idx: "199" }
  const [refundBusy, setRefundBusy] = useState(false);
  const openRefund = (row) => {
    const books = Array.isArray(row?.parsedBooks) ? row.parsedBooks : [];
    const prices = {};
    books.forEach((b, i) => {
      prices[i] = String(
        Math.round(Number(b.total) || Number(b.price) || 0) || 0,
      );
    });
    setRefundPrices(prices);
    setRefundChecks({});
    setRefundOrder(row);
  };
  const refundTotal = () => {
    if (!refundOrder) return 0;
    return Object.keys(refundChecks).reduce((s, i) => {
      if (!refundChecks[i]) return s;
      const v = parseFloat(String(refundPrices[i] ?? "").replace(/[^\d.]/g, ""));
      return s + (Number.isFinite(v) ? v : 0);
    }, 0);
  };
  const submitRefund = async () => {
    if (!refundOrder || refundBusy) return;
    const books = refundOrder.parsedBooks || [];
    const picked = Object.keys(refundChecks)
      .filter((i) => refundChecks[i])
      .map((i) => ({ i: Number(i), name: books[Number(i)]?.name || "book" }));
    const total = Math.round(refundTotal());
    if (picked.length === 0 || total <= 0) {
      showToast("Pick at least one book and a refund amount.", "error");
      return;
    }
    setRefundBusy(true);
    try {
      await creditWalletReward(
        refundOrder["Phone Number"],
        total,
        refundOrder["Order ID"],
        `Refund — unavailable book${picked.length > 1 ? "s" : ""}: ${picked
          .map((p) => p.name)
          .join(", ")}`,
      );
      const first =
        String(refundOrder["Customer Name"] || "")
          .replace(/\(unconfirmed\)/i, "")
          .trim()
          .split(/\s+/)[0] || "there";
      const names = picked.map((p) => `"${p.name}"`).join(", ");
      const msg = `Hi ${first}, we're sorry — ${names} from your order ${refundOrder["Order ID"]} ${picked.length > 1 ? "were" : "was"} unavailable. We've credited ₹${total} back to your TheBookX wallet 🎁 — use it on your next order. Apologies for the inconvenience! 📚`;
      openWhatsApp(refundOrder["Phone Number"], msg);
      showToast(`₹${total} refunded to wallet ✓`, "success");
      setRefundOrder(null);
      setTimeout(fetchOrders, 1300);
    } catch (e) {
      console.error("Refund failed:", e);
      showToast("Refund failed — please try again.", "error");
    } finally {
      setRefundBusy(false);
    }
  };
  const [trackFailed, setTrackFailed] = useState([]);
  const [trackSummary, setTrackSummary] = useState(null);
  // Multi-select + bulk status change for the matched-tracking list.
  const [trackSelectMode, setTrackSelectMode] = useState(false);
  const [trackSel, setTrackSel] = useState([]); // selected Shipping ID keys
  const [trackBulkStat, setTrackBulkStat] = useState("Getting Shipped");
  const [trackBulkBusy, setTrackBulkBusy] = useState(false);
  // Staged per-card status edits — { shippingIdKey: status }. Changing a card's
  // status queues it here (saved to localStorage) instead of pushing to the
  // sheet one by one; a single top button pushes them all at once.
  const [trackStatusDrafts, setTrackStatusDrafts] = useState({});
  const [trackPushBusy, setTrackPushBusy] = useState(false);
  // ── Weight & sizes entry (per-order, feeds the India Post bulk file) ──
  // Saved to the sheet as Weight(gm) (e.g. "400") and Sizes(Lxbxh) ("22x13x2").
  const [wsOrder, setWsOrder] = useState(null);
  const [wsInline, setWsInline] = useState(false); // editor shown inside the card
  const [openCardId, setOpenCardId] = useState(null); // order card expanded inline
  const [parcelOpenId, setParcelOpenId] = useState(null); // Parcel row open on an Orders card
  const [wsWeight, setWsWeight] = useState("");
  const [wsL, setWsL] = useState("");
  const [wsB, setWsB] = useState("");
  const [wsH, setWsH] = useState("");
  const [wsSaving] = useState(false);
  // ── Replace-a-book flow (swap one order line for a catalogue title) ──
  const [rbOrder, setRbOrder] = useState(null); // order being edited
  const [rbLineIdx, setRbLineIdx] = useState(0); // which book line to replace
  const [rbQuery, setRbQuery] = useState(""); // catalogue search text
  const [rbPick, setRbPick] = useState(null); // chosen replacement book
  const [rbRecompute, setRbRecompute] = useState(false); // re-tier delivery/offers?
  const [rbBusy, setRbBusy] = useState(false);
  // "Add a book" to an existing order — picker + checkout-style bill recompute.
  const [abOrder, setAbOrder] = useState(null); // order being added to
  const [abQuery, setAbQuery] = useState(""); // catalogue search text
  const [abPick, setAbPick] = useState(null); // chosen book to add
  const [abQty, setAbQty] = useState(1); // how many copies
  const [abBusy, setAbBusy] = useState(false);
  // Add / Replace book: shared bill + settlement state.
  const [abRecalc, setAbRecalc] = useState(true); // recalculate the bill, or just add the book's price
  const [bkEdits, setBkEdits] = useState({}); // editable bill: price, delivery, coupon, offer, adjust ("" = auto)
  const [bkUseWallet, setBkUseWallet] = useState(true);
  const [bkWallet, setBkWallet] = useState({ phone: "", bal: null }); // live wallet balance
  const [bkShowAll, setBkShowAll] = useState(false); // long "in this order" list
  const [bkLimit, setBkLimit] = useState(15); // search results shown
  // "Remove a book" from an existing order — pick a line + checkout-style recompute.
  const [rmOrder, setRmOrder] = useState(null); // order being edited
  const [rmLineIdx, setRmLineIdx] = useState(-1); // which book line to remove
  const [rmBusy, setRmBusy] = useState(false);
  const [rxReq, setRxReq] = useState(null); // request open in the receive modal
  const [rxAmount, setRxAmount] = useState(""); // approved refund amount input
  const [rxBusy, setRxBusy] = useState(false);
  // ── Delivered reconcile (India Post bulk-articles-tracking upload) ──
  // Upload the India Post bulk-tracking .xlsx; every article the file marks
  // "Delivered" is matched to an order by Shipping ID. COD orders are proposed
  // as "Money Received", online-paid orders as "Delivered". Review → push.
  const [delivMatches, setDelivMatches] = useState([]); // [{ order, article, ... }]
  const [delivSel, setDelivSel] = useState([]); // selected Order IDs
  // When on, COD parcels are pushed straight to "Delivered" instead of the
  // default "Money Received".
  const [delivForceDelivered, setDelivForceDelivered] = useState(false);
  const [delivBusy, setDelivBusy] = useState(false);
  const [delivFileName, setDelivFileName] = useState("");
  const [delivSkipped, setDelivSkipped] = useState({
    unmatched: 0,
    already: 0,
    notDelivered: 0,
  });
  // Reverse-reconcile: file says NOT delivered but the order is wrongly marked
  // Delivered / Money Received → offer to move it back to "In Transit".
  const [revertMatches, setRevertMatches] = useState([]);
  const [revertSel, setRevertSel] = useState([]);
  // Where "wrongly delivered" orders go. Empty: what the file says for each.
  const [revertStatus, setRevertStatus] = useState("");
  const revertTo = (m) => revertStatus || (m.ofd ? OFD_STATUS : "In Transit");
  // Out for delivery in the file → OFD_STATUS, and onto the Track list.
  const [ofdMatches, setOfdMatches] = useState([]);
  const [ofdSel, setOfdSel] = useState([]);
  const [ofdDone, setOfdDone] = useState(0); // parcels put on Track by the last save
  // Dates from the uploaded file (article → { eventAt, bookedAt }), used to
  // show each row's date and group the lists by month → day.
  const [delivDates, setDelivDates] = useState(() => new Map());
  // Row date: India Post's latest event (the delivery date for delivered
  // parcels), else the booking date, else when the order was placed.
  const delivWhen = (m) => {
    const d = delivDates.get(sidUp(m.article || m.order?.["Shipping ID"] || ""));
    if (d?.eventAt) return { ms: d.eventAt, kind: "event" };
    if (d?.bookedAt) return { ms: d.bookedAt, kind: "booked" };
    const od = getOrderDate(m.order);
    return { ms: od ? od.getTime() : 0, kind: "order" };
  };
  const delivWhenText = (m) => {
    const w = delivWhen(m);
    if (!w.ms) return "No date";
    const d = new Date(w.ms);
    const txt = d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
    const time = d.getHours() || d.getMinutes() ? ` · ${d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}` : "";
    return `${w.kind === "event" ? "Last update" : w.kind === "booked" ? "Booked" : "Ordered"} ${txt}${time}`;
  };
  // Newest first, one group per day.
  const delivDays = (list) => {
    const out = [];
    list
      .map((m) => ({ m, ms: delivWhen(m).ms }))
      .sort((a, b) => b.ms - a.ms)
      .forEach(({ m, ms }) => {
        const label = ms ? new Date(ms).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" }) : "No date";
        if (out[out.length - 1]?.label !== label) out.push({ label, items: [] });
        out[out.length - 1].items.push(m);
      });
    return out;
  };
  const askToCollect = (order, phone) => {
    const msg = waMessages(order).find((t) => t.key === "collect");
    openWhatsApp(phone, msg ? msg.text : "");
    noteTrack([order["Order ID"]], `WhatsApp: ${msg?.label || "message"}`);
  };
  // Returned to sender (last event "…Returned to Sender") → mark Cancelled.
  const [cancelMatches, setCancelMatches] = useState([]);
  const [cancelSel, setCancelSel] = useState([]);
  // Held by India Post (file event "Item Kept on Hold") → HOLD_STATUS.
  const [holdMatches, setHoldMatches] = useState([]);
  const [holdSel, setHoldSel] = useState([]);
  // ── Mark paid: orders found in India Post's COD bills → Delivered. The bills
  // themselves live in pages/PaidBills.jsx. ──
  const [cbBusy, setCbBusy] = useState(false);
  useEffect(() => {
    try {
      const raw = localStorage.getItem("mo_track_notify");
      if (raw) {
        // Lists saved before parcels had an "added" time: take it from the
        // paste history. Anything from before today was already dealt with.
        const hist = new Map(
          (JSON.parse(localStorage.getItem("mo_paste_history") || "[]") || []).map((h) => [h.id, h.at]),
        );
        const midnight = new Date().setHours(0, 0, 0, 0);
        setTrackList(
          (JSON.parse(raw) || []).map((r) => {
            if (r.addedAt !== undefined) return r;
            const at = hist.get(String(r["Shipping ID"]).trim().toUpperCase()) || 0;
            return { ...r, addedAt: at, ...(at < midnight ? { doneAt: at || 1 } : {}) };
          }),
        );
      }
      const drafts = localStorage.getItem("mo_track_status_drafts");
      if (drafts) setTrackStatusDrafts(JSON.parse(drafts) || {});
    } catch {}
  }, []);
  // Paste history — every tracking ID ever pasted on Paste & match, kept in
  // this browser even after cards are removed or the list is cleared.
  const [pasteHistory, setPasteHistory] = useState([]);
  const [pasteHistOpen, setPasteHistOpen] = useState(false);
  const [pasteHistShow, setPasteHistShow] = useState(30);
  const [phistSel, setPhistSel] = useState(() => new Set());
  useEffect(() => {
    try {
      const raw = localStorage.getItem("mo_paste_history");
      if (raw) setPasteHistory(JSON.parse(raw) || []);
    } catch {}
  }, []);
  const logPasteHistory = (entries) => {
    if (!entries.length) return;
    setPasteHistory((prev) => {
      const fresh = new Set(entries.map((e) => e.id));
      const next = [...entries, ...prev.filter((e) => !fresh.has(e.id))].slice(0, 500);
      try {
        localStorage.setItem("mo_paste_history", JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  const clearPasteHistory = () => {
    setPasteHistory([]);
    try {
      localStorage.removeItem("mo_paste_history");
    } catch {}
  };
  const persistTrackList = (next) => {
    try {
      localStorage.setItem("mo_track_notify", JSON.stringify(next));
    } catch {}
  };
  const persistStatusDrafts = (next) => {
    try {
      localStorage.setItem("mo_track_status_drafts", JSON.stringify(next));
    } catch {}
  };
  // Push every staged status change to the sheet in one batch, then clear.
  const pushTrackStatusUpdates = async () => {
    // Orders cancelled since the change was picked are left alone.
    const entries = Object.entries(trackStatusDrafts).filter(([key]) =>
      trackShown.some((r) => sidUp(r["Shipping ID"]) === sidUp(key)),
    );
    if (!entries.length) return;
    const oidOfKey = (key) =>
      trackList.find((r) => sidUp(r["Shipping ID"]) === sidUp(key))?.["Order ID"];
    const tsOk = new Set(
      (await guardCancelled(
        entries
          .map(([key, st]) => ({ oid: oidOfKey(key), target: st }))
          .filter((i) => i.oid),
      )).map((i) => String(i.oid)),
    );
    // Kept-cancelled cards go back to the sheet's status.
    const kept = entries.filter(([key]) => {
      const oid = oidOfKey(key);
      return oid && !tsOk.has(String(oid));
    });
    if (kept.length) {
      setTrackList((prev) => {
        const next = prev.map((r) =>
          kept.some(([k]) => sidUp(k) === sidUp(r["Shipping ID"]))
            ? { ...r, status: sheetStatusOf(r["Order ID"]) }
            : r,
        );
        persistTrackList(next);
        return next;
      });
    }
    setTrackPushBusy(true);
    try {
      const failed = {};
      let saved = 0;
      await Promise.all(
        entries.map(async ([key, st]) => {
          const oid = oidOfKey(key);
          if (!oid || !tsOk.has(String(oid))) return;
          try {
            await updateOrderRow(oid, { "Order Status": st });
            patchLocalOrder(oid, { "Order Status": st, status: st });
            saved += 1;
          } catch (e) {
            failed[key] = st;
            console.error("Track status push failed:", oid, e);
          }
        }),
      );
      const n = Object.keys(failed).length;
      setTrackStatusDrafts(failed);
      persistStatusDrafts(failed);
      if (saved || n)
        showToast(
          n ? `${saved} saved, ${n} failed. Press Save again to retry.` : `${saved} status${saved === 1 ? "" : "es"} saved ✓`,
          n ? "error" : "success",
        );
      if (saved) setTimeout(fetchOrders, 1300);
    } finally {
      setTrackPushBusy(false);
    }
  };
  // Pull every India Post article number out of pasted text (raw IDs or a full
  // SMS / booking-report), uppercased & de-duplicated.
  const extractArticleNumbers = (text) => {
    const found = String(text || "")
      .toUpperCase()
      .match(/[A-Z]{2}\d{9}IN/g);
    return found ? [...new Set(found)] : [];
  };
  const sidUp = (v) =>
    String(v || "")
      .trim()
      .toUpperCase();
  // One Track row from an order: what the card and its messages need.
  const trackRowOf = (match, id, at) => {
    const d = getOrderDate(match);
    return {
      "Order ID": match["Order ID"] || "",
      "Customer Name": match["Customer Name"] || "",
      "Phone Number": match["Phone Number"] || "",
      Email: String(match["Email"] || "").trim(),
      "Shipping ID": id,
      shippingId: id,
      booksList: String(match["Books List"] || ""),
      city: String(match["City"] || ""),
      amount: match.revenue || 0,
      // Carry the billing fields so the Out-for-delivery message can show the
      // correct COD amount to collect (net payable + 1.5%).
      "Total Amount": match["Total Amount"] || match.revenue || "",
      revenue: match.revenue || 0,
      "COD Collectible": match["COD Collectible"] || "",
      "Advance Paid": match["Advance Paid"] || "",
      "Advance Amount": match["Advance Amount"] || "",
      "Delivery Type": String(match["Delivery Type"] || ""),
      parsedBooks: Array.isArray(match.parsedBooks) ? match.parsedBooks : [],
      "Payment Type": String(match["Payment Type"] || ""),
      dateT: d ? d.getTime() : 0,
      dateLabel: d
        ? d.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })
        : "Undated",
      status: match["Order Status"] || "Processing",
      addedAt: at,
    };
  };
  // Parcels that just went out for delivery → New on Track, so the customer can
  // be told. One already on the list moves back up, unless it was told today.
  const trackOutForDelivery = (list) => {
    if (!list.length) return;
    const at = Date.now();
    const today = new Date(at).toDateString();
    const told = (r) =>
      (r.acts || []).some(
        (a) => /^(whatsapp|email):.*out for delivery/i.test(a.l) && new Date(a.at).toDateString() === today,
      );
    const fresh = new Map(
      list.map((m) => {
        const id = sidUp(m.article || m.order["Shipping ID"]);
        return [id, { ...trackRowOf(m.order, id, at), status: OFD_STATUS }];
      }),
    );
    setTrackList((prev) => {
      const have = new Set(prev.map((r) => sidUp(r["Shipping ID"])));
      const next = prev.map((r) => {
        const n = fresh.get(sidUp(r["Shipping ID"]));
        if (!n) return r;
        return told(r) ? { ...r, status: OFD_STATUS } : { ...r, ...n, acts: r.acts, doneAt: 0 };
      });
      next.push(...[...fresh.values()].filter((r) => !have.has(r["Shipping ID"])));
      persistTrackList(next);
      return next;
    });
    // An older unsaved change on Track must not undo this one.
    const ids = new Set(list.map((m) => sidUp(m.article || m.order["Shipping ID"])));
    setTrackStatusDrafts((prev) => {
      const next = Object.fromEntries(Object.entries(prev).filter(([k]) => !ids.has(sidUp(k))));
      persistStatusDrafts(next);
      return next;
    });
  };
  const addTrackingBatch = (textOverride) => {
    // Parse per line so a receiver name / order id on the SAME pasted line
    // (e.g. rows copied from India Post "My Bookings") can link a brand-new
    // tracking number to its order — not just numbers already saved on a row.
    const src = typeof textOverride === "string" ? textOverride : trackInput;
    const lines = String(src || "").split(/\r?\n/);
    const idCtx = [];
    const seen = new Set();
    lines.forEach((ln) => {
      (ln.toUpperCase().match(/[A-Z]{2}\d{9}IN/g) || []).forEach((id) => {
        if (!seen.has(id)) {
          seen.add(id);
          idCtx.push({ id, ctx: ln });
        }
      });
    });
    if (idCtx.length === 0) {
      setTrackError(
        "No tracking IDs found. Paste article numbers (e.g. CX042819326IN), or the India Post booking rows (with the receiver name) to auto-link new numbers.",
      );
      setTrackSummary(null);
      return;
    }

    const cleanName = (n) =>
      String(n || "")
        .replace(/\(unconfirmed\)/i, "")
        .trim();

    let added = 0;
    let dup = 0;
    const dupIds = []; // already in the list → highlight their cards
    let attached = 0;
    const failed = [];
    const cancelled = []; // the order is cancelled, so it isn't tracked
    const writes = []; // { orderId, id } — new numbers to save to the sheet
    const live = orders.filter((o) => !isOffTrack(o["Order Status"]));
    // A live order first, when a cancelled one has the same ID.
    const findOrder = (test) => live.find(test) || orders.find(test);
    const newRows = [];
    const have = new Set(trackList.map((r) => sidUp(r["Shipping ID"])));
    const pastedAt = Date.now();
    const hist = [];
    const histOf = (id, o, result) =>
      hist.push({
        id,
        at: pastedAt,
        result,
        name: cleanName(o?.["Customer Name"]),
        orderId: String(o?.["Order ID"] || ""),
        city: String(o?.["City"] || ""),
        status: String(o?.["Order Status"] || ""),
      });

    idCtx.forEach(({ id, ctx }) => {
      // 1) Already saved on an order (matched by its Shipping ID).
      let match = findOrder((o) => sidUp(o["Shipping ID"]) === id);
      let isNew = false;
      if (!match) {
        const ctxU = ctx.toUpperCase();
        // 2) An Order ID appears on the same pasted line.
        match = findOrder((o) => {
          const oid = String(o["Order ID"] || "")
            .toUpperCase()
            .trim();
          return oid && ctxU.includes(oid);
        });
        // 3) A receiver name on the line matches an order's Customer Name.
        if (!match) {
          const ctxL = ctx.toLowerCase();
          const cands = live.filter((o) => {
            const nm = cleanName(o["Customer Name"]);
            return nm.length >= 4 && ctxL.includes(nm.toLowerCase());
          });
          const noShip = cands.filter(
            (o) => !String(o["Shipping ID"] || "").trim(),
          );
          match =
            noShip.length === 1
              ? noShip[0]
              : cands.length === 1
                ? cands[0]
                : null;
        }
        if (match) isNew = true;
      }
      if (!match) {
        failed.push(id);
        histOf(id, null, "Not found");
        return;
      }
      if (isOffTrack(match["Order Status"])) {
        cancelled.push(id);
        histOf(id, match, "Cancelled");
        return;
      }
      if (have.has(id)) {
        dup += 1;
        dupIds.push(id);
        histOf(id, match, "Already listed");
        return;
      }
      if (isNew && match["Order ID"]) {
        writes.push({ orderId: match["Order ID"], id });
        attached += 1;
      }
      histOf(id, match, isNew ? "Linked" : "Matched");
      newRows.push(trackRowOf(match, id, pastedAt));
      have.add(id);
      added += 1;
    });

    if (newRows.length) {
      setTrackList((prev) => {
        const next = [...prev, ...newRows];
        persistTrackList(next);
        return next;
      });
    }
    // Save any newly-linked numbers to their order's Shipping ID column.
    if (writes.length) {
      writes.forEach(({ orderId, id }) => {
        patchLocalOrder(orderId, { "Shipping ID": id, shippingId: id });
        updateOrderRow(orderId, { "Shipping ID": id }).catch((e) =>
          console.error("Attach tracking failed:", orderId, e),
        );
      });
      setTimeout(fetchOrders, 1500);
    }
    logPasteHistory(hist);
    setTrackFailed(failed);
    flashTrackCards(dupIds);
    setTrackSummary({
      added,
      dup,
      attached,
      cancelled,
      failed: failed.length,
      total: idCtx.length,
    });
    setTrackError("");
    if (added > 0) setTrackInput("");
  };
  // Tap-to-paste: read the clipboard, keep ONLY the tracking IDs (ignore the
  // rest), append them and match the orders straight away. Keep tapping as you
  // copy more — each tap adds its IDs and shows the matched orders below.
  const pasteFromClipboard = async () => {
    let clip = "";
    try {
      clip = await navigator.clipboard.readText();
    } catch {
      clip = "";
    }
    if (!clip) {
      setTrackError(
        "Couldn't read your clipboard — paste (⌘/Ctrl+V) into “Or paste manually” below instead.",
      );
      return;
    }
    const ids = extractArticleNumbers(clip);
    if (ids.length === 0) {
      setTrackError(
        "No tracking IDs in what you copied — copy the IDs (or the SMS / booking rows) and tap again.",
      );
      return;
    }
    const combined = (trackInput ? trackInput + "\n" : "") + clip;
    setTrackInput(combined);
    addTrackingBatch(combined);
  };
  // Shared from another app (installed admin PWA → Android share sheet →
  // "TheBookX Admin"): the SMS arrives as ?text=… (plus title / url). Once
  // orders are loaded, open Track and match the IDs, then tidy the URL.
  const sharedHandledRef = useRef(false);
  useEffect(() => {
    if (sharedHandledRef.current || !orders.length) return;
    const q = new URLSearchParams(window.location.search);
    const shared = ["title", "text", "url"].map((k) => q.get(k) || "").filter(Boolean).join("\n");
    if (!shared) return;
    sharedHandledRef.current = true;
    const url = new URL(window.location.href);
    ["title", "text", "url"].forEach((k) => url.searchParams.delete(k));
    url.searchParams.set("view", "track");
    window.history.replaceState(window.history.state, "", url);
    setActiveTab("track");
    // Only today's messages: split into messages (blank lines) and drop any
    // that carry a date other than today. Messages without a date are kept.
    const now = new Date();
    const MON = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
    const isOtherDay = (chunk) => {
      const dates = [];
      for (const m of chunk.matchAll(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/g)) {
        const y = +m[3] < 100 ? 2000 + +m[3] : +m[3];
        dates.push([+m[1], +m[2], y]);
      }
      for (const m of chunk.matchAll(/\b(\d{1,2})[-\s/]?([A-Za-z]{3})[A-Za-z]*[-\s/,]*(\d{2,4})\b/g)) {
        const mo = MON.indexOf(m[2].toLowerCase());
        if (mo >= 0) dates.push([+m[1], mo + 1, +m[3] < 100 ? 2000 + +m[3] : +m[3]]);
      }
      if (!dates.length) return false;
      return !dates.some(([d, mo, y]) => d === now.getDate() && mo === now.getMonth() + 1 && y === now.getFullYear());
    };
    const chunks = shared.split(/\n\s*\n+/).filter((c) => c.trim());
    const todays = chunks.filter((c) => !isOtherDay(c));
    // Distinct IDs only, and none already on the Track list.
    const listed = new Set(trackList.map((r) => sidUp(r["Shipping ID"])));
    const all = extractArticleNumbers(todays.join("\n"));
    const ids = all.filter((id) => !listed.has(id));
    const skippedOld = chunks.length - todays.length;
    if (!all.length) {
      setTrackError(
        skippedOld
          ? "Those messages aren't from today — only today's India Post SMS are imported."
          : "No tracking IDs in the shared message — share the India Post SMS that has the article number.",
      );
      return;
    }
    if (!ids.length) {
      showToast(`Already on the list — ${all.length} tracking ID${all.length === 1 ? "" : "s"}, no duplicates added`, "success");
      return;
    }
    addTrackingBatch(ids.join("\n"));
    showToast(
      `${ids.length} tracking ID${ids.length === 1 ? "" : "s"} from today's SMS` +
        (all.length > ids.length ? ` · ${all.length - ids.length} already listed` : "") +
        (skippedOld ? ` · ${skippedOld} older message${skippedOld === 1 ? "" : "s"} skipped` : ""),
      "success",
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders]);
  // SMS from the app (?sms=…, or a shared SMS): delivered / out-for-delivery
  // messages → a one-tap prompt to update those orders' status. Never moves an
  // order backwards, and skips cancelled / returned ones.
  const [smsStatus, setSmsStatus] = useState(null); // { items:[{oid,sid,name,cur,target}] }
  const [smsStatusBusy, setSmsStatusBusy] = useState(false);
  const smsStatusRef = useRef(false);
  // Delivered / out-for-delivery SMS → orders that still need that status.
  const smsItemsFrom = (raw) => {
    const found = smsStatuses(raw);
    const items = [];
    found.forEach((st, sid) => {
      const o =
        orders.find((x) => sidUp(x.shippingId || x["Shipping ID"]) === sid) ||
        (() => {
          const r = trackList.find((x) => sidUp(x["Shipping ID"]) === sid);
          return r && orders.find((x) => x["Order ID"] === r["Order ID"]);
        })();
      if (!o) return;
      const cur = String(o["Order Status"] || o.status || "");
      if (/cancel|return|refund/i.test(cur)) return;
      if (/delivered|money\s*received/i.test(cur)) return;
      if (st === "ofd" && /out\s*for\s*delivery/i.test(cur)) return;
      if (items.some((i) => i.oid === o["Order ID"])) return;
      items.push({
        oid: o["Order ID"],
        sid,
        name: String(o["Customer Name"] || "").trim() || "—",
        cur: cur || "—",
        target: st === "delivered" ? "Delivered" : "Out for Delivery",
      });
    });
    return items;
  };
  // App launch (v3+): the app reads today's SMS and passes ?smsauto=… →
  // a small banner above the bottom bar. ?smsperm=0 → SMS not allowed yet.
  const [smsAuto, setSmsAuto] = useState(null); // { items } | { perm:false }
  const [smsAutoBusy, setSmsAutoBusy] = useState("");
  const [smsAutoOpen, setSmsAutoOpen] = useState(false);
  const [smsAutoProg, setSmsAutoProg] = useState(null); // { done, total } while Update all runs
  useEffect(() => {
    if (smsStatusRef.current || !orders.length) return;
    const q = new URLSearchParams(window.location.search);
    if (!q.has("sms") && !q.has("text") && !q.has("smsauto") && !q.has("smsperm")) return;
    smsStatusRef.current = true;
    const url = new URL(window.location.href);
    ["sms", "smsauto", "smsperm"].forEach((k) => url.searchParams.delete(k));
    window.history.replaceState(window.history.state, "", url);
    if (q.get("smsperm") === "0") {
      setSmsAuto({ perm: false, items: [] });
      return;
    }
    if (q.has("smsauto")) {
      const items = smsItemsFrom(q.get("smsauto") || "");
      if (items.length) setSmsAuto({ items });
      return;
    }
    const items = smsItemsFrom([q.get("sms"), q.get("text")].filter(Boolean).join("\n\n"));
    if (items.length) setSmsStatus({ items });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders]);
  // One tap: status → emails → WhatsApp Business auto-send (in the app).
  const applySmsAuto = async () => {
    const items = smsAuto?.items || [];
    if (!items.length || smsAutoBusy) return;
    const byOid = new Map(orders.map((o) => [o["Order ID"], o]));
    const list = (await guardCancelled(
      items.map((i) => ({ ...i, o: byOid.get(i.oid) })).filter((i) => i.o),
    ));
    if (!list.length) {
      setSmsAuto(null);
      setSmsAutoOpen(false);
      return;
    }
    // Progress: one step per status write + one per email, filled as each finishes.
    const mailable = list.filter((i) => String(i.o["Email"] || "").trim()).length;
    let done = 0;
    let total = list.length + mailable;
    const tick = () => {
      done += 1;
      setSmsAutoProg({ done, total });
    };
    setSmsAutoProg({ done: 0, total });
    setSmsAutoBusy("Updating status…");
    const failed = await saveSmsStatuses(list, tick);
    const ok = list.filter((i) => !failed.includes(i.oid));
    // Emails: the matching template, never twice to the same order.
    setSmsAutoBusy("Sending emails…");
    let mailed = 0;
    const mailList = ok.filter((i) => String(i.o["Email"] || "").trim());
    total -= mailable - mailList.length; // failed rows get no email
    setSmsAutoProg({ done, total });
    const sentKeys = {};
    for (let k = 0; k < mailList.length; k += 5) {
      // eslint-disable-next-line no-await-in-loop
      await Promise.all(
        mailList.slice(k, k + 5).map(async (i) => {
          const key = i.target === "Delivered" ? "delivered" : "ofd";
          if (emailSentAt(i.o, key)) return;
          const tpl = emailStatusTemplates(i.o).find((t) => t.key === key);
          if (!tpl) return;
          const books = (i.o.parsedBooks || []).map((b) => ({
            name: b.name,
            qty: Number(b.quantity) || 1,
            price: Number(b.total) || (Number(b.price) || 0) * (Number(b.quantity) || 1),
          }));
          const sent = await sendOrderStatusEmail({
            to: String(i.o["Email"]).trim(),
            order: orderEmailFromRow(i.o, books),
            status: tpl.status,
            tracking: String(i.o.shippingId || i.o["Shipping ID"] || i.sid || "").trim(),
            heading: tpl.heading,
            subheading: tpl.subheading,
            reviewBooks: tpl.review ? reviewBooksFor(books) : undefined,
          }).catch(() => false);
          if (sent) {
            mailed += 1;
            (sentKeys[key] = sentKeys[key] || []).push(String(i.oid));
          }
        }).map((p) => p.finally(tick)),
      );
    }
    Object.entries(sentKeys).forEach(([key, oids]) => markEmailSent(oids, key));
    // Let the bar glide to 100%, then buzz + chime.
    setSmsAutoProg({ done: total, total });
    setSmsAutoBusy("Done ✓");
    await new Promise((r) => setTimeout(r, 650));
    doneBuzz(!failed.length);
    setSmsAutoProg(null);
    setSmsAutoBusy("");
    setSmsAuto(null);
    setSmsAutoOpen(false);
    showToast(
      `${ok.length} updated · ${mailed} email${mailed === 1 ? "" : "s"} sent` +
        (failed.length ? ` · ${failed.length} failed` : ""),
      failed.length ? "error" : "success",
    );
    setTimeout(fetchOrders, 1300);
    // Status + email only: Update all never opens WhatsApp.
  };
  // Writes each item's status (optimistic); returns the Order IDs that failed.
  const saveSmsStatuses = async (items, onEach) => {
    const byOid = Object.fromEntries(items.map((i) => [i.oid, i.target]));
    setOrders((prev) =>
      prev.map((o) =>
        byOid[o["Order ID"]] ? { ...o, "Order Status": byOid[o["Order ID"]], status: byOid[o["Order ID"]] } : o,
      ),
    );
    setTrackList((prev) => {
      const next = prev.map((r) => (byOid[r["Order ID"]] ? { ...r, status: byOid[r["Order ID"]] } : r));
      persistTrackList(next);
      return next;
    });
    const failed = [];
    await Promise.all(
      items.map((i) =>
        updateOrderRow(i.oid, { "Order Status": i.target })
          .catch((e) => {
            failed.push(i.oid);
            console.error("SMS status save failed:", i.oid, e);
          })
          .finally(() => onEach?.()),
      ),
    );
    return failed;
  };
  const applySmsStatus = async () => {
    const items = (await guardCancelled(smsStatus?.items || []));
    if (!items.length) {
      setSmsStatus(null);
      return;
    }
    setSmsStatusBusy(true);
    const failed = (await saveSmsStatuses(items)).length;
    setSmsStatusBusy(false);
    setSmsStatus(null);
    showToast(
      failed
        ? `${items.length - failed} updated · ${failed} failed, try again`
        : `${items.length} order${items.length === 1 ? "" : "s"} updated from SMS ✓`,
      failed ? "error" : "success",
    );
    setTimeout(fetchOrders, 1300);
  };
  // Something was done for these orders (message sent, status saved): their
  // parcels move to "Already actioned" on Track, with a line saying what.
  const noteTrack = (oids, label) => {
    const ids = new Set(oids.map(String));
    setTrackList((prev) => {
      if (!prev.some((r) => ids.has(String(r["Order ID"])))) return prev;
      const at = Date.now();
      const next = prev.map((r) =>
        ids.has(String(r["Order ID"]))
          ? {
              ...r,
              // Asking for a review keeps a finished parcel where it is in the
              // list, so the next one to ask stays right under it.
              doneAt: (/trustpilot/i.test(label) && r.doneAt) || at,
              acts: [...(r.acts || []), { l: label, at }].slice(-8),
            }
          : r,
      );
      persistTrackList(next);
      return next;
    });
  };
  const removeTracking = (sid) => {
    setTrackList((prev) => {
      const next = prev.filter((r) => sidUp(r["Shipping ID"]) !== sidUp(sid));
      persistTrackList(next);
      return next;
    });
  };
  // Pasted IDs that were already listed: open their date group, scroll to
  // the first, and pulse those cards for a moment so they're easy to find.
  const [trackFlash, setTrackFlash] = useState([]);
  const flashTrackCards = (ids) => {
    if (!ids.length) return;
    setTrackFlash(ids);
    setTimeout(() => {
      document
        .getElementById(`trk-${ids[0]}`)
        ?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);
    setTimeout(() => setTrackFlash([]), 2600);
  };
  // These tracking IDs → their orders (with this tracking ID), one per order,
  // in the WhatsApp sheet.
  const messageTracked = (keys, stage = "ofd") => {
    const seen = new Set();
    const pool = trackList
      .filter((r) => keys.includes(String(r["Shipping ID"])))
      .map((r) => {
        const full = orders.find((o) => o["Order ID"] === r["Order ID"]);
        const draft = trackStatusDrafts[String(r["Shipping ID"])];
        return {
          ...(full || r),
          "Shipping ID": r["Shipping ID"],
          shippingId: r["Shipping ID"],
          // Status changed here but not saved yet.
          ...(draft && { "Order Status": draft }),
        };
      })
      .filter((o) => {
        const id = String(o["Order ID"] || "");
        if (!id || seen.has(id)) return false;
        seen.add(id);
        return true;
      });
    if (!pool.length) {
      showToast("No orders linked to these tracking IDs", "error");
      return;
    }
    setBulkPool(pool);
    setBulkSent([]);
    if (stage === TP_KEY) setTpForce([]);
    setBulkStage(stage);
  };
  const clearTracking = () => {
    setTrackList([]);
    setTrackFailed([]);
    setTrackSummary(null);
    persistTrackList([]);
  };
  // Change an order's status right from a Track & notify card and save it to
  // the sheet (Apps Script) — plus optimistically reflect it in the list.
  const updateTrackStatus = (sid, val) => {
    const key = String(sid);
    // Reflect locally + persist the list, but DON'T push to the sheet yet —
    // stage it so all changes push together from the top button.
    setTrackList((prev) => {
      const next = prev.map((r) =>
        sidUp(r["Shipping ID"]) === sidUp(sid) ? { ...r, status: val } : r,
      );
      persistTrackList(next);
      return next;
    });
    setTrackStatusDrafts((prev) => {
      const next = { ...prev, [key]: val };
      const oid = trackList.find((r) => sidUp(r["Shipping ID"]) === sidUp(key))?.["Order ID"];
      if (oid && sheetStatusOf(oid).toLowerCase() === val.toLowerCase()) delete next[key];
      persistStatusDrafts(next);
      return next;
    });
  };

  // Bulk-change status for the selected matched-tracking rows, writing each to
  // the sheet in one batch (matched by Order ID), then refetch once.
  const applyTrackBulkStatus = async () => {
    const val = trackBulkStat;
    if (!trackSel.length || !val) return;
    const oidOfSid = (k) =>
      trackList.find((r) => sidUp(r["Shipping ID"]) === sidUp(k))?.["Order ID"];
    const tbOk = new Set(
      (await guardCancelled(
        trackSel.map((k) => ({ oid: oidOfSid(k), target: val })).filter((i) => i.oid),
      )).map((i) => String(i.oid)),
    );
    const keys = trackSel.filter((k) => {
      const oid = oidOfSid(k);
      return !oid || tbOk.has(String(oid));
    });
    if (!keys.length) return;
    setTrackBulkBusy(true);
    const isSel = (r) => keys.some((k) => sidUp(k) === sidUp(r["Shipping ID"]));
    setTrackList((prev) => {
      const next = prev.map((r) => (isSel(r) ? { ...r, status: val } : r));
      persistTrackList(next);
      return next;
    });
    const oids = keys
      .map(
        (k) =>
          trackList.find((r) => sidUp(r["Shipping ID"]) === sidUp(k))?.[
            "Order ID"
          ],
      )
      .filter(Boolean);
    setOrders((prev) =>
      prev.map((o) =>
        oids.includes(o["Order ID"])
          ? { ...o, "Order Status": val, status: val }
          : o,
      ),
    );
    try {
      await Promise.all(
        oids.map((oid) =>
          updateOrderRow(oid, { "Order Status": val }).catch((e) =>
            console.error("Bulk track status save failed:", oid, e),
          ),
        ),
      );
    } finally {
      setTrackBulkBusy(false);
      setTrackSel([]);
      setTrackSelectMode(false);
      setTimeout(fetchOrders, 1300);
    }
  };

  const isCodOrder = (o) => /cash|cod/i.test(String(o?.["Payment Type"] || ""));
  // COD delivered → Money Received; online-paid delivered → Delivered.
  const targetDeliveredStatus = (o) =>
    isCodOrder(o) ? "Money Received" : "Delivered";

  // ── Live tracking status (India Post booking-report export) ──
  // Pushes each article's live status (event-description) onto the matching
  // order's "Tracking detail" column + a "Tracking Updated" timestamp. Shown to
  // customers instead of our manual status when present.
  const [liveBusy, setLiveBusy] = useState(false);
  const [liveResult, setLiveResult] = useState(null);
  const handleLiveStatusFile = async (e) => {
    const file = e?.target?.files?.[0];
    if (!file) return;
    if (e.target) e.target.value = "";
    setLiveBusy(true);
    setLiveResult(null);
    try {
      const rows = await parseBookingReportFile(file);
      const now = new Date().toISOString();
      const seen = new Set();
      let unmatched = 0;
      const pending = [];
      for (const r of rows) {
        let o =
          r.orderId &&
          orders.find(
            (ord) => String(ord["Order ID"] || "").trim() === r.orderId,
          );
        if (!o && r.article)
          o = orders.find(
            (ord) => sidUp(ord["Shipping ID"]) === sidUp(r.article),
          );
        if (!o) {
          unmatched += 1;
          continue;
        }
        const oid = o["Order ID"];
        if (!oid || seen.has(oid)) continue;
        seen.add(oid);
        // Status + upload time encoded into the single "Tracking detail" column
        // ("<status>||<ISO time>") so only one new sheet column is needed.
        const fields = { "Tracking detail": `${r.status}||${now}` };
        patchLocalOrder(oid, fields); // instant UI update
        pending.push({ oid, fields });
      }
      const updated = pending.length;
      // Show the result immediately (local state is already patched), then push
      // all rows to the sheet in parallel batches instead of one-by-one.
      setLiveResult({ total: rows.length, updated, unmatched });
      showToast(
        `Live tracking pushed to ${updated} order(s)${unmatched ? ` · ${unmatched} unmatched` : ""} ✓`,
        "success",
      );
      const CH = 12;
      for (let i = 0; i < pending.length; i += CH) {
        // eslint-disable-next-line no-await-in-loop
        await Promise.all(
          pending
            .slice(i, i + CH)
            .map((u) =>
              updateOrderRow(u.oid, u.fields).catch((err) =>
                console.error("Tracking detail update failed for", u.oid, err),
              ),
            ),
        );
      }
      setTimeout(fetchOrders, 1300);
    } catch (err) {
      console.error("Live status update failed:", err);
      showToast(err.message || "Couldn't read that file.", "error");
    } finally {
      setLiveBusy(false);
    }
  };

  const handleDelivFile = async (e) => {
    const file = e?.target?.files?.[0];
    if (!file) return;
    setDelivBusy(true);
    try {
      const rows = await parseTrackingStatusFile(file);
      setDelivDates(
        new Map(rows.filter((r) => r.article).map((r) => [sidUp(r.article), { eventAt: r.eventAt || 0, bookedAt: r.bookedAt || 0 }])),
      );
      // "Item Delivered (Returned to Sender)" / "Item Delivered(Sender)" — the
      // parcel came back to us, so the order is returned → CANCELLED even
      // though the file's Status says "Delivered". (Addressee = the customer.)
      const RETURNED_RE =
        /return(?:ed)?\s*to\s*sender|deliver(?:ed)?\s*\(\s*sender\s*\)/i;
      const isReturned = (r) =>
        RETURNED_RE.test(String(r.lastEvent || "")) ||
        RETURNED_RE.test(String(r.status || ""));
      // Only true "Delivered" — exclude "Not Delivered" / "Undelivered" and
      // returned-to-sender, which also contain "deliver".
      const isDelivered = (s) => {
        const t = String(s || "")
          .trim()
          .toLowerCase();
        // "Out for delivery" is not delivered yet.
        if (/not\s*deliver|un\s*deliver|return|out\s*for/i.test(t)) return false;
        if (RETURNED_RE.test(t)) return false;
        return /deliver/i.test(t);
      };
      // "Item Kept on Hold" (or any hold event) — the parcel is sitting with
      // India Post, neither delivered nor lost.
      const isHold = (r) =>
        /\bhold\b/i.test(String(r.lastEvent || "")) ||
        /\bhold\b/i.test(String(r.status || ""));
      const isOfd = (r) =>
        !isDelivered(r.status) && !isReturned(r) && !isHold(r) &&
        /out\s*for\s*deliver/i.test(`${r.status} ${r.lastEvent}`);
      const delivered = rows.filter(
        (r) => isDelivered(r.status) && !isReturned(r),
      );
      let unmatched = 0;
      let already = 0;
      const seen = new Set();
      const matches = [];
      // Match a file row to an order: prefer the booking-report Order ID
      // (customer-bulk-reference), then fall back to the India Post article
      // number vs the order's saved Shipping ID.
      const findOrderForRow = (r) => {
        const sid = (ord) => sidUp(ord["Shipping ID"]) === sidUp(r.article);
        if (r.orderId) {
          const byId = orders.find(
            (ord) => String(ord["Order ID"] || "").trim() === r.orderId,
          );
          if (byId) return byId;
        }
        // A live order first, when a cancelled one has the same tracking ID.
        if (r.article)
          return orders.find((ord) => sid(ord) && !isOffTrack(ord["Order Status"])) || orders.find(sid);
        return null;
      };
      delivered.forEach((r) => {
        const o = findOrderForRow(r);
        if (!o) {
          unmatched += 1;
          return;
        }
        const oid = o["Order ID"];
        if (!oid || seen.has(oid)) return;
        const newStatus = targetDeliveredStatus(o);
        const cur = String(o["Order Status"] || "").trim();
        seen.add(oid);
        // Already there: nothing to save, only counted.
        if (cur.toLowerCase() === newStatus.toLowerCase()) {
          already += 1;
          return;
        }
        matches.push({
          order: o,
          article: r.article,
          isCOD: isCodOrder(o),
          newStatus,
          currentStatus: cur || "—",
          lastEvent: r.lastEvent,
          // COD that is already "Delivered" was most likely paid out by a COD
          // bill. Shown, but not ticked, so it isn't moved back by accident.
          paidOut: isCodOrder(o) && /^delivered$/i.test(cur),
        });
      });
      // Reverse case: file NOT delivered, but order marked Delivered / Money
      // Received → propose reverting to "In Transit". Returned-to-sender rows
      // aren't "wrongly delivered" — they go to Cancelled below, whatever the
      // order's current status.
      const revSeen = new Set();
      const reverts = [];
      rows
        .filter((r) => !isDelivered(r.status) && !isHold(r) && !isReturned(r))
        .forEach((r) => {
          const o = findOrderForRow(r);
          if (!o) return;
          const oid = o["Order ID"];
          if (!oid || revSeen.has(oid)) return;
          const cur = String(o["Order Status"] || "").trim();
          if (!/^delivered|money\s*received/i.test(cur)) return;
          revSeen.add(oid);
          reverts.push({
            order: o,
            article: r.article,
            currentStatus: cur,
            fileStatus: r.status || "Not delivered",
            ofd: isOfd(r),
          });
        });

      // Out for delivery → OFD_STATUS and Track. Orders marked delivered are in
      // "Wrongly delivered" above; cancelled ones are only counted. One that is
      // already set is listed only while it is missing from Track.
      const onTrack = new Set(trackList.map((r) => sidUp(r["Shipping ID"])));
      const ofdSeen = new Set();
      const ofds = [];
      let ofdCancelled = 0;
      const midnight = new Date().setHours(0, 0, 0, 0);
      rows.filter(isOfd).forEach((r) => {
        const o = findOrderForRow(r);
        if (!o) {
          unmatched += 1;
          return;
        }
        const oid = o["Order ID"];
        if (!oid || ofdSeen.has(oid)) return;
        ofdSeen.add(oid);
        const cur = String(o["Order Status"] || "").trim();
        if (isOffTrack(cur)) {
          ofdCancelled += 1;
          return;
        }
        if (/^delivered|money\s*received/i.test(cur)) return;
        const isSet = /out\s*for\s*deliver/i.test(cur);
        if (isSet && onTrack.has(sidUp(r.article || o["Shipping ID"]))) {
          already += 1;
          return;
        }
        ofds.push({
          order: o,
          article: r.article,
          currentStatus: cur || "—",
          lastEvent: r.lastEvent || r.status,
          isSet,
          // Went out on an earlier day and no news since: customers would be
          // told "arriving today", so it isn't ticked.
          old: r.eventAt > 0 && r.eventAt < midnight,
        });
      });

      // Returned-to-sender → propose "Cancelled" (skip already-cancelled).
      const cancSeen = new Set();
      const cancels = [];
      rows
        .filter((r) => isReturned(r))
        .forEach((r) => {
          const o = findOrderForRow(r);
          if (!o) return;
          const oid = o["Order ID"];
          if (!oid || cancSeen.has(oid)) return;
          const cur = String(o["Order Status"] || "").trim();
          if (/cancel|return/i.test(cur)) return;
          cancSeen.add(oid);
          cancels.push({
            order: o,
            article: r.article,
            currentStatus: cur || "—",
            lastEvent: r.lastEvent,
            fileStatus: r.status,
          });
        });

      // On hold → HOLD_STATUS (skip cancelled/returned and already-held; a
      // parcel wrongly marked delivered moves to on-hold, not back to transit).
      const holdSeen = new Set();
      const holds = [];
      rows
        .filter((r) => isHold(r) && !isDelivered(r.status) && !isReturned(r))
        .forEach((r) => {
          const o = findOrderForRow(r);
          if (!o) return;
          const oid = o["Order ID"];
          if (!oid || holdSeen.has(oid)) return;
          const cur = String(o["Order Status"] || "").trim();
          if (cur.toLowerCase() === HOLD_STATUS.toLowerCase()) return;
          if (/cancel|return/i.test(cur)) return;
          holdSeen.add(oid);
          holds.push({
            order: o,
            article: r.article,
            currentStatus: cur || "—",
            lastEvent: r.lastEvent || r.status || "Item kept on hold",
          });
        });

      setDelivMatches(matches);
      setOfdMatches(ofds);
      setOfdSel(ofds.filter((m) => !m.old).map((m) => m.order["Order ID"]));
      setOfdDone(0);
      setHoldMatches(holds);
      setHoldSel(holds.map((m) => m.order["Order ID"]));
      setDelivSel(matches.filter((m) => !m.paidOut).map((m) => m.order["Order ID"]));
      setRevertMatches(reverts);
      setRevertSel(reverts.map((m) => m.order["Order ID"]));
      setCancelMatches(cancels);
      setCancelSel(cancels.map((m) => m.order["Order ID"]));
      setDelivFileName(file.name);
      setDelivSkipped({
        unmatched,
        already,
        cancelled: ofdCancelled,
        notDelivered: rows.filter((r) => !isDelivered(r.status) && !isReturned(r) && !isHold(r) && !isOfd(r)).length,
        returned: rows.filter((r) => isReturned(r)).length,
      });
      if (!matches.length && !ofds.length && !reverts.length && !cancels.length && !holds.length) {
        showToast(
          delivered.length || ofdSeen.size
            ? "Everything in this file is already up to date ✓"
            : "Nothing delivered or out for delivery in this file",
          "info",
        );
      } else {
        const parts = [];
        if (matches.length) parts.push(`${matches.length} to mark delivered`);
        if (ofds.length) parts.push(`${ofds.length} out for delivery`);
        if (cancels.length) parts.push(`${cancels.length} returned → cancel`);
        if (holds.length) parts.push(`${holds.length} on hold`);
        if (reverts.length) parts.push(`${reverts.length} to revert`);
        showToast(`${parts.join(" · ")} ready`, "success");
      }
    } catch (err) {
      console.error("Delivered reconcile failed:", err);
      showToast(`Import failed: ${err?.message || "unreadable file"}`, "error");
    } finally {
      setDelivBusy(false);
    }
  };
  const clearDeliv = () => {
    setDelivMatches([]);
    setDelivSel([]);
    setOfdMatches([]);
    setOfdSel([]);
    setOfdDone(0);
    setRevertMatches([]);
    setRevertSel([]);
    setCancelMatches([]);
    setCancelSel([]);
    setHoldMatches([]);
    setHoldSel([]);
    setDelivFileName("");
    setDelivSkipped({ unmatched: 0, already: 0, notDelivered: 0, returned: 0 });
  };
  // Push the selected returned-to-sender orders → "Cancelled".
  const pushCancelUpdates = async () => {
    const picked = cancelMatches.filter((m) =>
      cancelSel.includes(m.order["Order ID"]),
    );
    if (!picked.length) return;
    setDelivBusy(true);
    setOrders((prev) =>
      prev.map((o) =>
        picked.some((x) => x.order["Order ID"] === o["Order ID"])
          ? { ...o, "Order Status": "Cancelled", status: "Cancelled" }
          : o,
      ),
    );
    try {
      await Promise.all(
        picked.map((m) =>
          updateOrderRow(m.order["Order ID"], {
            "Order Status": "Cancelled",
          }).catch((err) =>
            console.error("Cancel push failed:", m.order["Order ID"], err),
          ),
        ),
      );
      const ids = new Set(picked.map((m) => m.order["Order ID"]));
      setCancelMatches((prev) =>
        prev.filter((m) => !ids.has(m.order["Order ID"])),
      );
      setCancelSel([]);
      showToast(`${picked.length} returned order(s) cancelled ✓`, "success");
      setTimeout(fetchOrders, 1300);
    } finally {
      setDelivBusy(false);
    }
  };

  // Selected parcels → OFD_STATUS in the sheet, then onto Track to tell the
  // customers. Ones that couldn't be saved stay in the list, still ticked.
  const pushOfdUpdates = async () => {
    const picked = (await guardCancelled(
      ofdMatches
        .filter((m) => ofdSel.includes(m.order["Order ID"]))
        .map((m) => ({ ...m, oid: m.order["Order ID"], target: OFD_STATUS })),
    ));
    if (!picked.length) return;
    setDelivBusy(true);
    try {
      const failed = new Set();
      const todo = picked.filter((m) => !m.isSet);
      for (let i = 0; i < todo.length; i += 8) {
        // eslint-disable-next-line no-await-in-loop
        await Promise.all(
          todo.slice(i, i + 8).map(async ({ oid, order }) => {
            // An older live status ("Dispatched") would hide the new one on the
            // customer's order page, so it is cleared.
            const fields = {
              "Order Status": OFD_STATUS,
              ...(String(order["Tracking detail"] || "").trim() ? { "Tracking detail": "" } : {}),
            };
            try {
              await updateOrderRow(oid, fields);
              patchLocalOrder(oid, { ...fields, status: OFD_STATUS });
            } catch (e) {
              failed.add(oid);
              console.error("Out for delivery push failed:", oid, e);
            }
          }),
        );
      }
      const ok = picked.filter((m) => !failed.has(m.oid));
      const ids = new Set(ok.map((m) => m.oid));
      trackOutForDelivery(ok);
      setOfdMatches((prev) => prev.filter((m) => !ids.has(m.order["Order ID"])));
      setOfdSel((prev) => prev.filter((id) => !ids.has(id)));
      setOfdDone(ok.length);
      showToast(
        failed.size
          ? `${ok.length} saved, ${failed.size} failed. Press Save again to retry.`
          : `${ok.length} out for delivery, now on Track ✓`,
        failed.size ? "error" : "success",
      );
      if (todo.length) setTimeout(fetchOrders, 1300);
    } finally {
      setDelivBusy(false);
    }
  };

  // Push the selected held parcels → HOLD_STATUS.
  const pushHoldUpdates = async () => {
    const picked = (await guardCancelled(
      holdMatches
        .filter((m) => holdSel.includes(m.order["Order ID"]))
        .map((m) => ({ ...m, oid: m.order["Order ID"], target: HOLD_STATUS })),
    ));
    if (!picked.length) return;
    setDelivBusy(true);
    setOrders((prev) =>
      prev.map((o) =>
        picked.some((x) => x.order["Order ID"] === o["Order ID"])
          ? { ...o, "Order Status": HOLD_STATUS, status: HOLD_STATUS }
          : o,
      ),
    );
    try {
      await Promise.all(
        picked.map((m) =>
          updateOrderRow(m.order["Order ID"], { "Order Status": HOLD_STATUS }, m.lastEvent).catch((err) =>
            console.error("Hold push failed:", m.order["Order ID"], err),
          ),
        ),
      );
      const ids = new Set(picked.map((m) => m.order["Order ID"]));
      setHoldMatches((prev) =>
        prev.filter((m) => !ids.has(m.order["Order ID"])),
      );
      setHoldSel([]);
      showToast(`${picked.length} order(s) marked on hold by India Post`, "success");
      setTimeout(fetchOrders, 1300);
    } finally {
      setDelivBusy(false);
    }
  };

  const pushCodBillUpdates = async (list) => {
    const picked = await guardCancelled(
      list.map((m) => ({ ...m, oid: m.order["Order ID"], target: m.newStatus })),
    );
    if (!picked.length) return;
    setCbBusy(true);
    try {
      const failed = new Set();
      for (let i = 0; i < picked.length; i += 8) {
        // eslint-disable-next-line no-await-in-loop
        await Promise.all(
          picked.slice(i, i + 8).map(async ({ oid, target }) => {
            try {
              await updateOrderRow(oid, { "Order Status": target });
              patchLocalOrder(oid, { "Order Status": target, status: target });
            } catch (err) {
              failed.add(oid);
              console.error("COD bill push failed:", oid, err);
            }
          }),
        );
      }
      const ok = picked.length - failed.size;
      showToast(
        failed.size
          ? `${ok} saved, ${failed.size} failed. Press Mark again to retry.`
          : `${ok} order${ok === 1 ? "" : "s"} marked Delivered ✓`,
        failed.size ? "error" : "success",
      );
      setTimeout(fetchOrders, 1300);
    } finally {
      setCbBusy(false);
    }
  };
  // Push the selected reverts → the picked status, or what the file says.
  const pushRevertUpdates = async () => {
    const picked = (await guardCancelled(
      revertMatches
        .filter((m) => revertSel.includes(m.order["Order ID"]))
        .map((m) => ({ ...m, oid: m.order["Order ID"], target: revertTo(m) })),
    ));
    if (!picked.length) return;
    setDelivBusy(true);
    setOrders((prev) =>
      prev.map((o) => {
        const m = picked.find((x) => x.oid === o["Order ID"]);
        return m ? { ...o, "Order Status": m.target, status: m.target } : o;
      }),
    );
    try {
      await Promise.all(
        picked.map((m) =>
          updateOrderRow(m.order["Order ID"], {
            "Order Status": m.target,
          }).catch((err) =>
            console.error("Revert push failed:", m.order["Order ID"], err),
          ),
        ),
      );
      const ids = new Set(picked.map((m) => m.order["Order ID"]));
      setRevertMatches((prev) =>
        prev.filter((m) => !ids.has(m.order["Order ID"])),
      );
      setRevertSel([]);
      trackOutForDelivery(picked.filter((m) => m.target === OFD_STATUS));
      showToast(`${picked.length} order${picked.length === 1 ? "" : "s"} moved back ✓`, "success");
      setTimeout(fetchOrders, 1300);
    } finally {
      setDelivBusy(false);
    }
  };
  // Push every selected delivered-status change to the sheet in one batch.
  // Verify click → copy the tracking ID so it can be pasted on India Post, then
  // let the link open the site (no preventDefault).
  const copyTrackingOnVerify = (e, article) => {
    e.stopPropagation();
    const id = String(article || "").trim();
    if (!id) return;
    try {
      navigator.clipboard?.writeText(id);
      showToast(`Tracking ID ${id} copied`, "success");
    } catch {}
  };

  const pushDelivUpdates = async () => {
    // When the "mark as Delivered" toggle is on, everything (incl. COD) goes to
    // "Delivered" instead of the default "Money Received".
    const effStatus = (m) => (delivForceDelivered ? "Delivered" : m.newStatus);
    const picked = (await guardCancelled(
      delivMatches
        .filter((m) => delivSel.includes(m.order["Order ID"]))
        .map((m) => ({ ...m, oid: m.order["Order ID"], target: effStatus(m) })),
    ));
    if (!picked.length) return;
    setDelivBusy(true);
    setOrders((prev) =>
      prev.map((o) => {
        const m = picked.find((x) => x.order["Order ID"] === o["Order ID"]);
        return m
          ? { ...o, "Order Status": effStatus(m), status: effStatus(m) }
          : o;
      }),
    );
    try {
      await Promise.all(
        picked.map((m) =>
          updateOrderRow(m.order["Order ID"], {
            "Order Status": effStatus(m),
          }).catch((err) =>
            console.error("Delivered push failed:", m.order["Order ID"], err),
          ),
        ),
      );
      const pickedIds = new Set(picked.map((m) => m.order["Order ID"]));
      setDelivMatches((prev) =>
        prev.filter((m) => !pickedIds.has(m.order["Order ID"])),
      );
      setDelivSel([]);
      showToast(`${picked.length} status update(s) pushed ✓`, "success");
      setTimeout(fetchOrders, 1300);
    } finally {
      setDelivBusy(false);
    }
  };

  useEffect(() => {
    try {
      const raw = localStorage.getItem("manage_orders_picks");
      if (raw) setPickChecked(JSON.parse(raw) || {});
      const rawP = localStorage.getItem("manage_orders_packed");
      if (rawP) setPackedOrders(JSON.parse(rawP) || {});
      const rawA = localStorage.getItem("manage_orders_accordions");
      if (rawA) setAccOpen((prev) => ({ ...prev, ...JSON.parse(rawA) }));
    } catch (_) {}
    setPickHydrated(true);
  }, []);
  useEffect(() => {
    if (!pickHydrated) return;
    try {
      localStorage.setItem("manage_orders_picks", JSON.stringify(pickChecked));
      localStorage.setItem(
        "manage_orders_packed",
        JSON.stringify(packedOrders),
      );
      localStorage.setItem("manage_orders_accordions", JSON.stringify(accOpen));
    } catch (_) {}
  }, [pickChecked, packedOrders, accOpen, pickHydrated]);

  const togglePacked = (orderId) => {
    setPackedOrders((prev) => {
      const next = { ...prev };
      if (next[orderId]) delete next[orderId];
      else next[orderId] = true;
      return next;
    });
  };

  const bookKey = (orderId, idx) => `${orderId}::${idx}`;
  const toggleBook = (orderId, idx) => {
    setPickChecked((prev) => {
      const k = bookKey(orderId, idx);
      const next = { ...prev };
      if (next[k]) delete next[k];
      else next[k] = true;
      return next;
    });
  };

  // Edit order: the form as it opened, to show what changed before saving.
  const editSnapRef = useRef(null);
  const [formData, setFormData] = useState({
    orderId: "",
    customerName: "",
    phoneNumber: "",
    pincode: "",
    city: "",
    state: "",
    address: "",
    booksList: "",
    totalAmount: "",
    paymentType: "",
    deliveryType: "",
    deliveryCharge: "",
    giftWrap: "No",
    giftWrapCharge: "0",
    offerApplied: "",
    tinyUrl: "",
    orderStatus: "Processing",
    shippingId: "",
    timestamp: "",
  });

  // Fetch orders from Google Sheet
  const sheetStatusRef = useRef(new Map()); // order ID → status on the sheet
  // Orders are on screen: fetch the other pages one by one while the browser
  // is idle, so opening one is instant. Not on a data-saver connection.
  useEffect(() => {
    if (loading || navigator.connection?.saveData) return;
    let stop = false;
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
    const next = (i) => {
      if (stop || i >= LATER.length) return;
      idle(() => {
        if (stop) return;
        LATER[i]().catch(() => {}).finally(() => next(i + 1));
      });
    };
    const t = setTimeout(() => next(0), 1500);
    return () => {
      stop = true;
      clearTimeout(t);
    };
  }, [loading]);
  const fetchOrders = useCallback(async (opts) => {
    // `silent` refreshes in place (analytics live mode) without the
    // full-page loader.
    const silent = opts?.silent === true;
    if (!silent) setLoading(true);
    try {
      const { text, at: fetchedAt, cached } = await cachedText("orders", SHEET_API_URL, {
        force: opts?.force === true,
      });
      setOrdersFromCache(cached);
      if (cached && !opts?.silent && Date.now() - lastCacheToastAt > 4000) {
        lastCacheToastAt = Date.now();
        const ttl = cacheMinutes() * 60000;
        const left = Math.max(0, ttl - (Date.now() - fetchedAt));
        const fmt = (ms) => {
          const sec = Math.ceil(ms / 1000);
          return sec >= 60 ? `${Math.floor(sec / 60)}m ${String(sec % 60).padStart(2, "0")}s` : `${sec}s`;
        };
        showToast(
          `Saved data · refreshes in ${fmt(left)}`,
          "info",
        );
      }
      const jsonString = text.substring(47, text.length - 2);
      const data = JSON.parse(jsonString);

      const headers = data.table.cols.map((col) => col.label);
      const rows = data.table.rows;
      hasDeliveryDateCol.current = headers.includes(DELIVERY_DATE_COL);
      hasHoldReasonCol.current = headers.includes(HOLD_REASON_COL);
      // Guard: if the sheet's "Order Status" header cell gets overwritten
      // (e.g. someone typed "In Transit" into it), find the status column by
      // its values so every order doesn't fall into "Pending".
      if (!headers.includes("Order Status")) {
        const STATUS_RE = /^(processing|in transit|out for delivery|delivered|cancelled|pre-?cancellation|unconfirmed|pending|payment pending|on hold|refund|money received|returned|rto)/i;
        let best = -1;
        let bestHits = 0;
        headers.forEach((_, ci) => {
          let hits = 0;
          for (let ri = Math.max(0, rows.length - 200); ri < rows.length; ri++) {
            if (STATUS_RE.test(String(rows[ri]?.c?.[ci]?.v ?? "").trim())) hits++;
          }
          if (hits > bestHits) {
            bestHits = hits;
            best = ci;
          }
        });
        if (best >= 0 && bestHits >= 10) {
          console.warn(`Order Status header missing; using column "${headers[best]}" (#${best + 1})`);
          headers[best] = "Order Status";
          showToast(
            `The sheet's "Order Status" header was changed to "${data.table.cols[best].label}". Statuses are read anyway; please rename that header back to "Order Status".`,
            "error",
          );
        }
      }

      const parsedOrders = rows.map((row, index) => {
        const order = {};
        row.c.forEach((cell, idx) => {
          // Two columns share a header ("Timestamp" in A and B): edits write
          // the first, so keep the first non-empty value.
          if (headers[idx] && !(order[headers[idx]] && headers.indexOf(headers[idx]) !== idx)) {
            let value = cell?.v;
            if (
              value &&
              typeof value === "object" &&
              value.hasOwnProperty("value")
            ) {
              value = value.value;
            }
            order[headers[idx]] = value || "";
          }
        });
        order._rowIndex = index;
        order.parsedBooks = parseBooksList(order["Books List"]);
        order.shippingId = order["Shipping ID"] || "";
        order.status = order["Order Status"] || "Processing";
        order.revenue = parseFloat(order["Total Amount"]) || 0;
        // Source cost + weight from the catalogue (matched by book name) so
        // profit and India Post delivery cost are computed, not read from the
        // sheet. totalCost = cost of goods + weight-based delivery charge.
        const econ = orderEconomics(order.parsedBooks);
        order.booksCost = econ.booksCost;
        order.weight = econ.weight;
        order.deliveryCost = econ.deliveryCost;
        order.totalCost = econ.booksCost + econ.deliveryCost;
        order.pnl = order.revenue - order.totalCost;
        return order;
      });

      // Only keep rows that have a customer name — drop nameless/incomplete
      // rows entirely. Exception: wallet-ledger rows (phone + Wallet, no name,
      // no Order ID) are retained so wallet balances stay correct; they never
      // surface in the orders list (they carry no Order ID).
      const named = parsedOrders.filter((o) => {
        const name = String(o["Customer Name"] || "").trim();
        if (name) return true;
        const w = o["Wallet"];
        return w !== "" && w != null && !isNaN(parseFloat(w));
      });

      // Initial sort, the filter useEffect immediately re-sorts using the
      // current sortOrder, so this is just a placeholder.
      const sorted = sortByDateDesc(named);

      sheetStatusRef.current = new Map(
        sorted.filter((o) => o["Order ID"]).map((o) => [String(o["Order ID"]), String(o["Order Status"] || "").trim()]),
      );
      setOrders(sorted);
      setOrdersFetchedAt(fetchedAt);
      fetchedRef.current = true;
      // Note: we intentionally DON'T seed filteredOrders with the full list —
      // the filter effect below runs immediately and populates it per the
      // active filter. Seeding here caused a flash where the unfiltered list
      // (and the merge strip) briefly rendered, then collapsed to the filter.

      // Cache a lightweight, de-duplicated customer list for the money
      // manager's @-mention feature (keyed by name, latest order kept).
      try {
        const byName = new Map();
        sorted.forEach((o) => {
          const name = String(o["Customer Name"] || "").trim();
          if (!name || byName.has(name)) return;
          byName.set(name, {
            name,
            phone: o["Phone Number"] || "",
            address: o["Address"] || "",
            city: o["City"] || "",
            state: o["State"] || "",
            pincode: o["Pincode"] || "",
            orderId: o["Order ID"] || "",
            lastAmount: o.revenue || 0,
            status: o["Order Status"] || "",
          });
        });
        localStorage.setItem(
          "mo_customers",
          JSON.stringify([...byName.values()]),
        );
      } catch {}
    } catch (error) {
      console.error("Error fetching orders:", error);
      // On failure, stop the loader so the empty/error state can show.
      fetchedRef.current = true;
      setLoading(false);
    }
    // On success we leave `loading` true — the filter effect turns it off once
    // the first filtered result is ready, so the list appears already filtered.
  }, []);

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  // Return/refund requests — map by Order ID so each card can show its status.
  const fetchReturns = useCallback(async (opts) => {
    try {
      const json = JSON.parse(
        (await cachedText("returns", "/api/returns?all=1", { force: opts?.force === true, init: { cache: "no-store" } })).text,
      );
      const reqs = Array.isArray(json.requests) ? json.requests : [];
      const map = {};
      reqs.forEach((r) => {
        const oid = String(r.orderId || "").trim();
        if (!oid) return;
        // Prefer an active (not-yet-refunded) request per order.
        if (!map[oid] || (!r.moneyReleased && map[oid].moneyReleased))
          map[oid] = r;
      });
      setReturnsByOrder(map);
    } catch {
      /* no-op */
    }
  }, []);
  useEffect(() => {
    fetchReturns();
  }, [fetchReturns]);

  // Analytics live mode — refresh the sheet in place every 2 minutes while
  // the Analytics tab is open and visible. Skipped while status edits are
  // queued (a refetch would drop those local, unpushed changes).
  const liveRefresh = useCallback(async () => {
    setAnLiveBusy(true);
    try {
      await fetchOrders({ silent: true, force: true });
    } finally {
      setAnLiveBusy(false);
    }
  }, [fetchOrders]);
  useEffect(() => {
    if (activeTab !== "analytics") return;
    const id = setInterval(() => {
      setLiveNow(Date.now());
      if (document.visibilityState !== "visible") return;
      if (Object.keys(pendingStatus).length) return;
      if (Date.now() - ordersFetchedAt >= 120000) liveRefresh();
    }, 15000);
    return () => clearInterval(id);
  }, [activeTab, pendingStatus, ordersFetchedAt, liveRefresh]);
  // Publish the sticky topbar's height so the analytics view switcher can
  // stick right beneath it (the topbar wraps taller on phones).
  useEffect(() => {
    if (activeTab !== "analytics" || typeof ResizeObserver === "undefined") return;
    const bar = document.querySelector(".af-top");
    const root = bar?.closest(".my-orders-page");
    if (!bar || !root) return;
    const ro = new ResizeObserver(() =>
      root.style.setProperty("--mo-topbar-h", `${bar.offsetHeight}px`),
    );
    ro.observe(bar);
    return () => ro.disconnect();
  }, [activeTab, loading]);

  // Reset the card view to the first page when the pick filter changes.
  useEffect(() => {
    setVisibleCount(ORDERS_PAGE);
  }, [orderPickFilter]);

  const openReceiveReturn = (req) => {
    setRxReq(req);
    setRxAmount(
      String(req.approvedRefund || req.estimatedRefund || ""),
    );
  };
  const closeReceiveReturn = () => {
    setRxReq(null);
    setRxAmount("");
  };
  const confirmReceiveReturn = async () => {
    if (!rxReq) return;
    const amount = Math.max(0, Math.round(Number(rxAmount) || 0));
    if (amount <= 0) {
      showToast("Enter the approved refund amount first.", "warning");
      return;
    }
    setRxBusy(true);
    try {
      invalidateCache("returns");
      const res = await fetch("/api/returns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "receive",
          requestId: rxReq.requestId,
          amount,
        }),
      });
      const json = await res.json();
      if (json.success) {
        showToast(
          json.already
            ? "Already refunded — no double credit."
            : `₹${amount} refunded to the customer's wallet ✓`,
          "success",
        );
        closeReceiveReturn();
        fetchReturns({ force: true });
        fetchWalletSheet?.({ force: true });
      } else {
        showToast(json.error || "Couldn't complete the refund.", "error");
      }
    } catch {
      showToast("Something went wrong. Please try again.", "error");
    } finally {
      setRxBusy(false);
    }
  };

  // Wallet balances now live in the dedicated Wallet tab. Read it and aggregate
  // a signed balance per phone (+ earliest credit time for holding-days).
  const [walletMap, setWalletMap] = useState({}); // phone -> { balance, firstCreditT }
  const fetchWalletSheet = useCallback(async (opts) => {
    try {
      const { text } = await cachedText("wallet", WALLET_SHEET_API_URL, { force: opts?.force === true });
      const data = JSON.parse(text.substring(text.indexOf("{"), text.lastIndexOf("}") + 1));
      const headers = (data.table.cols || []).map((c) => c.label);
      const idx = (label) => headers.indexOf(label);
      const iPhone = idx("Phone Number");
      const iAmt = idx("Amount");
      const iType = idx("Type");
      const iTs = idx("Timestamp");
      const iReason = idx("Reason");
      const iOid = idx("Order ID");
      const map = {};
      // Admin corrections ("Void" rows) cancel one earlier entry each, so read
      // every row first, drop the cancelled ones, then add up.
      const byPh = {};
      const voidsByPh = {};
      (data.table.rows || []).forEach((row) => {
        const cells = row.c || [];
        const val = (i) => {
          const cell = i >= 0 ? cells[i] : null;
          let v = cell?.v;
          if (v && typeof v === "object" && v.hasOwnProperty("value")) v = v.value;
          return v;
        };
        const ph = String(val(iPhone) || "").replace(/\D/g, "").slice(-10);
        if (ph.length !== 10) return;
        if (/^void/i.test(String(val(iType) || "").trim())) {
          const v = parseWalletVoid(String(val(iOid) || ""));
          if (v) (voidsByPh[ph] = voidsByPh[ph] || []).push(v);
          return;
        }
        (byPh[ph] = byPh[ph] || []).push({ cells, val });
      });
      Object.keys(byPh).forEach((ph) => {
        if (!voidsByPh[ph]) return;
        const rows = byPh[ph].map((r) => {
          let a = parseFloat(r.val(iAmt));
          const ty = String(r.val(iType) || "").toLowerCase();
          if (a > 0 && ty.startsWith("deb")) a = -a;
          const raw = r.val(iTs);
          const cf = iTs >= 0 ? r.cells[iTs]?.f : "";
          const tt = parseSheetTime(raw) || parseSheetTime(cf) || (raw ? new Date(raw).getTime() : 0);
          return { r, amount: a, reason: String(r.val(iReason) || ""), t: tt };
        });
        byPh[ph] = applyWalletVoids(rows, voidsByPh[ph], (e) => e.t).map((x) => x.r);
      });
      Object.keys(byPh).forEach((ph) => byPh[ph].forEach(({ cells, val }) => {
        let amt = parseFloat(val(iAmt));
        if (isNaN(amt) || amt === 0) return;
        const type = String(val(iType) || "").toLowerCase();
        if (amt > 0 && type.startsWith("deb")) amt = -amt;
        const tsRaw = val(iTs);
        const t = tsRaw ? new Date(tsRaw).getTime() : 0;
        if (!map[ph]) map[ph] = { balance: 0, firstCreditT: Infinity, credits: [], entries: [] };
        map[ph].balance += amt;
        // Every entry, for the Customer lookup wallet history.
        const cellF = iTs >= 0 ? cells[iTs]?.f : "";
        const entryT = parseSheetTime(tsRaw) || parseSheetTime(cellF) || (Number.isFinite(t) ? t : 0);
        map[ph].entries.push({ amount: amt, reason: String(val(iReason) || ""), orderId: String(val(iOid) || "").trim(), t: entryT });
        // Kept so the refund dialog can flag a book that was already refunded.
        if (amt > 0)
          map[ph].credits.push({ amount: amt, reason: String(val(iReason) || ""), orderId: String(val(iOid) || "").trim() });
        if (amt > 0 && t > 0 && t < map[ph].firstCreditT) map[ph].firstCreditT = t;
      }));
      setWalletMap(map);
    } catch (e) {
      console.error("Wallet sheet read failed:", e);
    }
  }, []);
  useEffect(() => {
    fetchWalletSheet();
  }, [fetchWalletSheet]);

  // Load the set of order IDs seen on the last visit
  useEffect(() => {
    try {
      const raw = localStorage.getItem("manage_orders_seen_ids");
      setSeenIds(raw ? JSON.parse(raw) : null);
    } catch (_) {
      setSeenIds(null);
    }
  }, []);

  // First ever visit set a baseline so we don't flag every order as new
  useEffect(() => {
    if (!orders.length || seenIds !== null) return;
    const ids = orders.map((o) => o["Order ID"]).filter(Boolean);
    try {
      localStorage.setItem("manage_orders_seen_ids", JSON.stringify(ids));
    } catch (_) {}
    setSeenIds(ids);
  }, [orders, seenIds]);

  // Orders present now that weren't there on the last visit
  const newOrders = useMemo(() => {
    if (!seenIds) return [];
    const set = new Set(seenIds);
    return orders.filter(
      (o) =>
        o["Order ID"] &&
        !set.has(o["Order ID"]) &&
        // Skip unconfirmed / drop-off rows — surface confirmed orders only
        !/unconfirmed/i.test(o["Order Status"] || ""),
    );
  }, [orders, seenIds]);
  const newOrderCount = newOrders.length;


  // Play a chime once when new orders are detected on this visit.
  const newOrderAudioRef = useRef(null);
  const soundPlayedRef = useRef(false);
  useEffect(() => {
    if (newOrderCount > 0 && !soundPlayedRef.current) {
      soundPlayedRef.current = true;
      newOrderAudioRef.current?.play?.().catch(() => {});
    }
  }, [newOrderCount]);

  // ── Admin notifications (Settings → Preferences) ──
  // While the console is open — also in a background tab — re-check the sheet
  // every minute and alert on each new order (to confirm) and on new / open
  // team notes. Tapping an alert opens that order or the notes page.
  const [notifyOn, setNotifyOn] = useState(false);
  const [notifyPerm, setNotifyPerm] = useState("default");
  useEffect(() => {
    setNotifyOn(isNotifyOn());
    setNotifyPerm(notifyPermission());
    ensureServerPush();
  }, []);
  const toggleNotify = async () => {
    if (notifyOn) {
      setNotifyOff();
      setNotifyOn(false);
      showToast("Notifications off on this device", "success");
      return;
    }
    const r = await enableNotify();
    setNotifyPerm(notifyPermission());
    if (r === "granted") {
      setNotifyOn(true);
      showToast("Notifications on — you'll be alerted for new orders and notes", "success");
    } else if (r === "denied") {
      showToast("Notifications are blocked — allow them for this site in the browser settings", "error");
    } else if (r === "unsupported") {
      showToast("This browser can't show notifications", "error");
    }
  };
  const openFromAlert = useCallback(
    (url) => {
      try {
        const q = new URL(url, window.location.origin).searchParams;
        const id = q.get("order");
        if (id) {
          const o = ordersRef.current.find((x) => String(x["Order ID"]) === id);
          if (o) {
            setActiveTab("orders");
            setDetailOrder(o);
            return;
          }
        }
        if (q.get("view") === "notes") {
          goToTab("notes");
          return;
        }
      } catch {}
      window.location.href = url;
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );
  const ordersRef = useRef([]);
  ordersRef.current = orders;
  // Cancelled orders keep their status. Every bulk / automatic status change
  // runs through guardCancelled: it asks first, and unless the operator says
  // OK, the cancelled ones are left as they are and the rest go ahead.
  const isCancelledSt = (s) => /cancel/i.test(String(s || ""));
  // Refund / return / another cancel status just closes a cancelled order
  // out, so those don't need the warning.
  const closesCancelled = (s) => /cancel|refund|return|rto/i.test(String(s || ""));
  // Status as the sheet has it (a queued edit may already show on screen).
  const sheetStatusOf = (oid) => {
    const id = String(oid || "");
    const known = sheetStatusRef.current.get(id);
    if (known) return known;
    const o = (ordersRef.current || []).find((x) => String(x["Order ID"]) === id);
    return String(o?.["Order Status"] || o?.status || "");
  };
  // items: [{ oid, target }] → the items allowed to change.
  const guardCancelled = async (items) => {
    const hit = items.filter(
      (i) => isCancelledSt(sheetStatusOf(i.oid)) && !closesCancelled(i.target),
    );
    if (!hit.length) return items;
    const ids = [...new Set(hit.map((i) => String(i.oid)))];
    const k = ids.length;
    const one = k === 1;
    const list = ids.slice(0, 8).join(", ") + (k > 8 ? ` +${k - 8} more` : "");
    const ok = await ask(
      items.length === 1
        ? {
            title: `This order is ${sheetStatusOf(ids[0]) || "Cancelled"}`,
            body: `${ids[0]}\nChange it to "${hit[0].target}" anyway?`,
            yes: "Change it",
            no: "Leave it",
          }
        : {
            title: `${k} of these order${one ? " is" : "s are"} cancelled`,
            body: `${list}\n\nThe other ${items.length - hit.length} can be updated without touching ${one ? "it" : "them"}.`,
            yes: `Change ${one ? "it" : "them"} too`,
            no: "Skip cancelled",
          },
    );
    if (ok === null) return []; // closed without choosing: change nothing
    if (ok) return items;
    const skip = new Set(ids);
    showToast(
      `Kept ${k} cancelled order${one ? "" : "s"} unchanged`,
      "info",
    );
    return items.filter((i) => !skip.has(String(i.oid)));
  };
  const alertUrl = (params) => {
    const u = new URL(window.location.href);
    u.search = "";
    Object.entries(params).forEach(([k, v]) => u.searchParams.set(k, v));
    return u.pathname + u.search;
  };
  // Re-fetch orders every minute (skipped while unpushed status edits wait).
  const pendingStatusRef = useRef({});
  pendingStatusRef.current = pendingStatus;
  useEffect(() => {
    if (!notifyOn) return;
    const id = setInterval(() => {
      if (Object.keys(pendingStatusRef.current).length) return;
      fetchOrders({ silent: true, force: true });
    }, 60000);
    return () => clearInterval(id);
  }, [notifyOn, fetchOrders]);
  // Alert on orders not seen before on this device.
  useEffect(() => {
    if (!notifyOn || !orders.length) return;
    const fresh = new Set(newOrderIds(orders.map((o) => o["Order ID"]).filter(Boolean)));
    if (!fresh.size) return;
    const list = orders.filter((o) => fresh.has(String(o["Order ID"])));
    const inr = (v) => `₹${Math.round(Number(v) || 0).toLocaleString("en-IN")}`;
    if (list.length > 3) {
      showAdminNotification(
        {
          title: `${list.length} new orders`,
          body: list.slice(0, 4).map((o) => `${o["Customer Name"] || "Customer"} · ${inr(o.revenue)}`).join("\n"),
          url: alertUrl({ view: "confirm" }),
          tag: "mo-new-orders",
        },
        (u) => {
          const q = new URL(u, window.location.origin).searchParams;
          if (q.get("view")) goToTab(q.get("view"));
        },
      );
      return;
    }
    list.forEach((o) => {
      const oid = String(o["Order ID"]);
      const toConfirm = /unconfirmed|pending\s*payment/i.test(o["Order Status"] || "");
      const cod = /cash|cod/i.test(o["Payment Type"] || "");
      showAdminNotification(
        {
          title: toConfirm ? "New order to confirm" : "New order",
          body: [
            `${o["Customer Name"] || "Customer"} · ${inr(o.revenue)} ${cod ? "COD" : "Prepaid"}`,
            [o["City"], o["State"]].filter(Boolean).join(", "),
            oid,
          ]
            .filter(Boolean)
            .join("\n"),
          url: alertUrl({ order: oid }),
          tag: `mo-order-${oid}`,
        },
        openFromAlert,
      );
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [orders, notifyOn]);
  // Team notes: alert on new notes, and remind about open ones every 4 hours.
  useEffect(() => {
    if (!notifyOn) return;
    let stop = false;
    const check = async () => {
      try {
        const res = await fetch("/api/notes", { cache: "no-store" });
        const json = await res.json();
        if (stop || !Array.isArray(json.notes)) return;
        const open = json.notes.filter((n) => !/done/i.test(n.status || ""));
        const fresh = new Set(newNoteIds(json.notes.map((n) => n.id).filter(Boolean)));
        const newOpen = open.filter((n) => fresh.has(String(n.id)));
        const notesUrl = alertUrl({ view: "notes" });
        if (newOpen.length) {
          const n = newOpen[0];
          showAdminNotification(
            {
              title: newOpen.length > 1 ? `${newOpen.length} new team notes` : "New team note",
              body: newOpen.length > 1
                ? newOpen.slice(0, 4).map((x) => x.title || x.note).join("\n")
                : [n.title, n.note].filter(Boolean).join(" — ").slice(0, 180),
              url: newOpen.length === 1 && n.orderId ? alertUrl({ order: n.orderId }) : notesUrl,
              tag: "mo-notes-new",
            },
            openFromAlert,
          );
          markNotesReminded();
        } else if (open.length && notesReminderDue()) {
          markNotesReminded();
          showAdminNotification(
            {
              title: `${open.length} open note${open.length > 1 ? "s" : ""} to review`,
              body: open.slice(0, 4).map((x) => `• ${x.title || x.note}`).join("\n"),
              url: notesUrl,
              tag: "mo-notes-remind",
            },
            openFromAlert,
          );
        }
      } catch {}
    };
    check();
    const id = setInterval(check, 3 * 60000);
    return () => {
      stop = true;
      clearInterval(id);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notifyOn]);






  // Shipping-form payload for one order (India Post + address label).
  const orderFormData = (o) => {
    const rev = Number(o.revenue) || 0;
    const isCOD = /cash|cod/i.test(o["Payment Type"] || "");
    // Amount to collect at the door — the same figure as the order card and the
    // customer's order page: the "COD Collectible" column, else the total minus
    // any ₹99 advance already paid online. No 1.5% taken off.
    const num = (v) => parseFloat(String(v ?? "").replace(/[^\d.]/g, "")) || 0;
    const advancePaid = /^\s*yes/i.test(String(o["Advance Paid"] || ""));
    const advanceAmt = advancePaid ? num(o["Advance Amount"]) || 99 : 0;
    const grandAmt = num(o["Total Amount"]) || rev;
    const codAmount = isCOD
      ? Math.round(num(o["COD Collectible"]) || Math.max(0, grandAmt - advanceAmt))
      : rev;
    // Order note: packer's comment (local edits win) or the customer's note.
    const note =
      String(orderNotes[o["Order ID"]] ?? o["Comment"] ?? "").trim() ||
      String(o["Order Comment"] || "").trim();
    // Gift orders: the message is NOT printed as text — it's encoded into a QR
    // that the recipient scans. Reseller lines are stripped from the message.
    const gift = isGiftOrder(o);
    const giftQrUrl = gift
      ? giftLink(
          o,
          "https://www.thebookx.in",
          giftMessageFor(o, orderNotes[o["Order ID"]]),
        )
      : "";
    return {
      orderId: o["Order ID"],
      customerName: o["Customer Name"],
      customerAddress: o["Address"],
      // Customer's pinned map: the "Location URL" column, else a "Pinned
      // location: <url>" line inside the address. The label prints it as a QR.
      locationUrl: pinnedMapOf(o),
      addressType: addrTypeOf(o),
      customerCity: o["City"],
      customerState: o["State"],
      customerPincode: o["Pincode"],
      // Label numbers: receiver (when different from login) + alternate,
      // else login + alternate.
      customerPhone: phonesOfOrder(o).labelMain || o["Phone Number"],
      customerAltPhone: phonesOfOrder(o).labelAlt,
      // Resold orders: the reseller's price goes on the label (COD collects
      // it via "COD Collectible"; prepaid shows it as the order value).
      totalValueRs: resellOf(o).price || rev,
      isCOD,
      codAmount,
      // ₹99 advance already paid online (COD orders) — printed on the label.
      advanceAmt: isCOD ? advanceAmt : 0,
      note: gift ? "" : cleanNote(note),
      isGift: gift,
      // Faster / express orders get the "Priority Express" label variant.
      // Tracking ID decides when present (E… Speed, C… Contractual).
      isFaster: (() => {
        const byTrk = productFromTracking(o.shippingId || o["Shipping ID"]);
        return byTrk
          ? byTrk === "speed"
          : /faster|express/i.test(String(o["Delivery Type"] || ""));
      })(),
      // Thunder (24/48 Speed Post, metros) gets the storm label template.
      isThunder: isThunderOrder(o),
      bookmarkQty: parseAddonsField(String(o["Gift Wrap"] || "")).bookmarkQty || 0,
      books: (o.parsedBooks || parseBooksList(o["Books List"])).map((b) => ({
        name: b.name,
        qty: b.quantity,
      })),
      deliveryType: String(o["Delivery Type"] || ""),
      giftQrUrl,
    };
  };

  // Each order ONE combined frame (India Post CDF + From/To label together).
  // "format" is "pdf" (all frames in one ordered file, best for printing) or
  // "png" (one image per order).
  // "format" is "pdf" or "png". "labelOnly" exports just the bottom From/To
  // address label (no India Post CDF declaration section).
  const downloadFormsFor = (orders, format, filename, labelOnly = false) => {
    if (!orders.length) return;
    const payloads = orders.map(orderFormData);
    if (labelOnly) {
      if (format === "pdf") downloadAddressLabelsPDF(payloads, filename);
      else downloadAddressLabelsPNGs(payloads);
      return;
    }
    if (format === "pdf") {
      downloadCombinedFormsPDF(payloads, filename);
    } else {
      downloadCombinedFormsPNGs(payloads);
    }
  };

  // Selected rows (table view) combined shipping form(s).
  const downloadSelectedForms = (format, labelOnly = false) => {
    const chosen = filteredOrders.filter((o) =>
      selectedIds.includes(o["Order ID"]),
    );
    downloadFormsFor(
      chosen,
      format,
      `${labelOnly ? "address_labels" : "shipping_forms"}_selected_${new Date().toISOString().slice(0, 10)}.pdf`,
      labelOnly,
    );
  };


  // Colorful gift labels PDF — only gift-wrap orders. Same 3-per-page footprint
  // as the address-label PDF, but festive (stripes, confetti, lit emojis) with
  // the message hidden behind a QR. Prices (COD) show only for cash orders.
  const downloadGiftCards = () => {
    const base = selectedIds.length
      ? filteredOrders.filter((o) => selectedIds.includes(o["Order ID"]))
      : filteredOrders;
    const gifts = base.filter(isGiftOrder);
    if (!gifts.length) {
      showToast(
        selectedIds.length
          ? "No gift-wrap orders in your selection."
          : "No gift-wrap orders to export.",
        "info",
      );
      return;
    }
    downloadGiftLabelsPDF(
      gifts.map(orderFormData),
      `gift_labels_${new Date().toISOString().slice(0, 10)}.pdf`,
    );
  };

  // Template label sets: "gift" → gift-wrap orders, "speed" → express /
  // Speed Post orders. Printed 4 per A4 landscape page in colour or B&W.
  // "p24": orders whose pincode is inside an India Post 24/48h Speed Post
  // zone (Delhi, Mumbai, Kolkata, Chennai, Bengaluru, Hyderabad).
  const labelSetOf = (list, kind) =>
    kind === "gift"
      ? list.filter(isGiftOrder)
      : kind === "speed"
        ? list.filter((o) => orderFormData(o).isFaster)
        : kind === "p24"
          ? list.filter((o) => thunderCity(o["Pincode"]))
          : list;
  const downloadLabelSet = (list, kind, mono) => {
    const all = labelSetOf(list, kind);
    if (!all.length) {
      showToast(
        kind === "p24"
          ? "No orders in a 24h Speed Post zone in this selection."
          : `No ${kind === "gift" ? "gift" : "express"} orders in this selection.`,
        "info",
      );
      return;
    }
    const name =
      kind === "gift" ? "Gift labels"
      : kind === "speed" ? "Express labels"
      : kind === "p24" ? "24h Speed Post labels"
      : "Address labels";
    setLabelPick({
      list: all,
      kind: kind === "all" ? "addr" : kind,
      title: `${name} · ${mono ? "black & white" : "colour"}`,
      run: (pick, opt) => downloadLabelGridPDF(
      pick.map((o) => ({
        ...orderFormData(o),
        // 24h zone orders print on the Express template (Thunder orders
        // still get the Thunder template).
        variant: kind === "all" ? undefined : kind === "p24" ? "speed" : kind,
      })),
      `${kind === "speed" ? "express" : kind === "p24" ? "24h_speedpost" : kind}_labels_${mono ? "bw" : "color"}_${new Date().toISOString().slice(0, 10)}.pdf`,
      { mono, perPage: opt?.perPage },
    ),
    });
  };

  // Black & white labels with a Code 128 of the order ID in the footer, for
  // the Settings → Scan orders page. Same label picker as the other sets.
  const downloadBarcodeLabels = (list) => {
    if (!list.length) {
      showToast("Select orders first.", "error");
      return;
    }
    setLabelPick({
      list,
      kind: "addr",
      title: "Labels · with barcode",
      run: (pick, opt) =>
        downloadLabelGridPDF(
          pick.map((o) => orderFormData(o)),
          `labels_barcode_${new Date().toISOString().slice(0, 10)}.pdf`,
          { mono: true, perPage: opt?.perPage, barcode: true },
        ),
    });
  };

  // One order's label straight from its card menu (no picker). Same decorated
  // template as Dispatch — Thunder / Express / gift variants come from the order.
  const downloadSingleLabel = (o, mono = false) => {
    const id = String(o["Order ID"] || "").trim();
    try {
      downloadDecoratedAddressLabelsPDF(
        [orderFormData(o)],
        `label_${id || "order"}_${mono ? "bw" : "color"}.pdf`,
        { mono },
      );
      if (id) markLabelDl("addr", [id]);
      showToast("Label downloaded.", "success");
    } catch {
      showToast("Couldn’t make the label.", "error");
    }
  };

  // Gift note to print & tuck in the parcel: the note saved with the Gift Wrap
  // add-on, else the order comment (reseller lines stripped). Gift orders only.
  const giftNoteOf = (o) => {
    if (!isGiftOrder(o)) return "";
    const fromAddon = parseAddonsField(o["Gift Wrap"]).message;
    return String(
      fromAddon || giftMessageFor(o, orderNotes[o["Order ID"]]) || "",
    ).trim();
  };
  const downloadGiftNotes = (list) => {
    const notes = list
      .map((o) => ({
        to: o["Customer Name"],
        message: giftNoteOf(o),
        orderId: o["Order ID"],
      }))
      .filter((n) => n.message);
    if (!notes.length) {
      showToast("No gift notes in this selection.", "info");
      return;
    }
    downloadGiftNotesPDF(
      notes,
      `gift_notes_${new Date().toISOString().slice(0, 10)}.pdf`,
    );
  };

  // Same count as the Orders filter chips (badge on the bottom Filters button).
  const filterChipCount = (() => {
    const st = Array.isArray(statusFilter) ? statusFilter : [statusFilter];
    let c = st.length === 1 && STATUS_TAB.test(st[0]) ? 0 : st.length;
    if (paymentFilter !== "all") c += 1;
    if (dateFrom) c += 1;
    if (dateTo) c += 1;
    if (selectedDate) c += 1;
    return c;
  })();

  // Phone bottom search: Orders searches every order, Dispatch searches the
  // queue. null on other tabs (no bar).
  const logOnly = activeTab === "orders" && logFor === statusFilter;
  const notesOpen = activeTab === "orders" && notesFor === statusFilter;
  // Either side view replaces the order list, search and day range.
  const logOpen = logOnly || notesOpen;
  const bottomSearch = logOpen
    ? null
    : activeTab === "orders"
      ? {
          value: searchQuery,
          set: setSearchQuery,
          placeholder: "Search name, pincode, book…",
          count: filteredOrders.length,
          actions: (
            <>
              <button
              type="button"
              className={`mo-bottomsearch-btn mo-pack-toggle${packOpen ? " on" : ""}`}
              onClick={togglePackOpen}
              aria-pressed={packOpen}
              aria-label={packOpen ? "Hide packing" : "Show packing"}
              title={packOpen ? "Hide packing" : "Show packing"}
            >
              <Package size={17} />
              {packFilter && !packOpen && <i className="mo-pack-dot" aria-hidden="true" />}
            </button>
              <button
                type="button"
                className={`mo-bottomsearch-btn${filterChipCount ? " set" : ""}`}
                onClick={() => setShowFilters(true)}
                aria-label="Filters"
                aria-haspopup="dialog"
              >
                <SlidersHorizontal size={17} />
                {filterChipCount > 0 && <b>{filterChipCount}</b>}
              </button>
              {orderView === "cards" && (
                <button
                  type="button"
                  className={`mo-bottomsearch-btn${cardSelectMode ? " on" : ""}`}
                  onClick={() =>
                    setCardSelectMode((v) => {
                      if (v) setSelectedIds([]);
                      return !v;
                    })
                  }
                  aria-pressed={cardSelectMode}
                  aria-label={cardSelectMode ? "Exit select mode" : "Select orders"}
                >
                  <CheckSquare size={17} />
                </button>
              )}
            </>
          ),
        }
      : activeTab === "book" && bookSubTab === "queue"
        ? {
            value: dispatchQuery,
            set: setDispatchQuery,
            placeholder: "Search queue: name, pincode, book…",
            count: orders.filter(
              (o) =>
                dispatchIds.includes(o["Order ID"]) &&
                orderMatchesQuery(o, dispatchQuery),
            ).length,
          }
        : null;
  // The select bar sits above the search bar when both show.
  useEffect(() => {
    try {
      document.documentElement.style.setProperty(
        "--mo-bottomsearch-h",
        bottomSearch ? "60px" : "0px",
      );
    } catch {}
  }, [!!bottomSearch]);

  // Whether every book in an order has been picked (touched).
  const isOrderFullyPicked = (o) => {
    const oid = o["Order ID"] || o._rowIndex;
    const bks = o.parsedBooks || [];
    return bks.length > 0 && bks.every((_b, i) => pickChecked[bookKey(oid, i)]);
  };

  // Books in an order the operator has NOT marked picked = treated as the
  // out-of-stock / unavailable books for the "notify unavailable" flow.
  const unavailBooksFor = (o) => {
    const oid = o["Order ID"] || o._rowIndex;
    const bks = o.parsedBooks || [];
    return bks.filter((_b, i) => !pickChecked[bookKey(oid, i)]);
  };
  // Message a customer when some of their books are unavailable. Paid orders are
  // offered a swap or refund; COD orders a swap or cancellation.
  const unavailMessage = (o) => {
    const name =
      String(o["Customer Name"] || "")
        .replace(/\s*\(unconfirmed\)\s*/i, "")
        .trim()
        .split(/\s+/)[0] || "there";
    const oid = o["Order ID"] || "";
    const list = unavailBooksFor(o)
      .map((b) => b.name)
      .filter(Boolean)
      .join(", ");
    const isCODo = /cash|cod/i.test(o["Payment Type"] || "");
    const choice = isCODo
      ? "we can *swap* it with another book of your choice (same value), or *cancel* this order for you"
      : "we can *swap* it with another book of your choice (same value), or *refund* you for it";
    return (
      `Hi ${name} 👋\nWe're really sorry — *${list}* from your order ${oid} is *currently out of stock*.\n\n` +
      `No worries though — ${choice}. Just reply here and we'll sort it out right away. 📚\n\n— Team *TheBookX*`
    );
  };
  const [unavailOpen, setUnavailOpen] = useState(false);
  const [unavailTab, setUnavailTab] = useState("whatsapp"); // whatsapp | email
  const [unavailBulkProgress, setUnavailBulkProgress] = useState(null);
  // Orders (in the current filter) with at least one un-picked (unavailable)
  // book — candidates for a stock-unavailable notification.
  const unavailCandidates = filteredOrders.filter(
    (o) => (o.parsedBooks || []).length > 0 && unavailBooksFor(o).length > 0,
  );
  const sendUnavailEmailAll = async () => {
    const scope = unavailCandidates.filter((o) =>
      String(o["Email"] || "").trim(),
    );
    if (!scope.length) {
      showToast("None of these orders have an email.", "error");
      return;
    }
    setUnavailBulkProgress({ done: 0, total: scope.length });
    let ok = 0;
    const CH = 5;
    for (let i = 0; i < scope.length; i += CH) {
      const batch = scope.slice(i, i + CH);
      // eslint-disable-next-line no-await-in-loop
      const res = await Promise.all(
        batch.map((o) => {
          const items = (o.parsedBooks || []).map((b) => ({
            name: b.name,
            qty: Number(b.quantity) || 1,
            price:
              Number(b.total) ||
              (Number(b.price) || 0) * (Number(b.quantity) || 1),
          }));
          const isCODo = /cash|cod/i.test(o["Payment Type"] || "");
          const list = unavailBooksFor(o)
            .map((b) => b.name)
            .filter(Boolean)
            .join(", ");
          return sendOrderStatusEmail({
            to: String(o["Email"]).trim(),
            order: orderEmailFromRow(o, items),
            status: "Books unavailable",
            heading: `${list} is currently unavailable`,
            subheading: isCODo
              ? "We can swap it with another book of the same value, or cancel this order — just reply and let us know."
              : "We can swap it with another book of the same value, or refund you for it — just reply and let us know.",
          }).catch(() => false);
        }),
      );
      ok += res.filter(Boolean).length;
      setUnavailBulkProgress({ done: Math.min(i + CH, scope.length), total: scope.length });
    }
    setUnavailBulkProgress(null);
    showToast(`Unavailable-book email sent to ${ok}/${scope.length} ✓`, "success");
  };

  // Global single-frame PNG grid of every un-picked book cover (dense grid,
  // fits many covers per sheet). Async: waits for images to load.
  const downloadCoversPNG = async (mode = "unpicked", orderList = null) => {
    if (coversBusyRef.current) return;
    const wantPicked = mode === "picked";
    const items = [];
    // When an explicit order list is passed (e.g. the Dispatch queue), export
    // EVERY cover in those orders, ignoring the pick state.
    const src0 = orderList || filteredOrders;
    // Same covers grouped per order, for the second (by-order) PDF.
    const byOrder = [];
    src0.forEach((o) => {
      const oid = o["Order ID"] || o._rowIndex;
      const grp = { order: o, books: [] };
      byOrder.push(grp);
      (o.parsedBooks || []).forEach((b, i) => {
        if (!orderList) {
          const isPicked = !!pickChecked[bookKey(oid, i)];
          // unpicked mode → skip picked; picked mode → skip unpicked.
          if (wantPicked ? !isPicked : isPicked) return;
        }
        const qty = Math.max(1, b.quantity || 1);
        const src = getBookImage(b.name);
        for (let k = 0; k < qty; k++) {
          items.push({ src, name: b.name });
          grp.books.push({ src, name: b.name });
        }
      });
    });
    const orderGroups = byOrder.filter((g) => g.books.length);
    if (!items.length) {
      showToast(wantPicked
          ? "No books are checked yet — nothing to export."
          : "All books are already checked — nothing to export.", "error");
      return;
    }
    // Show every copy as its own cover, grouped so identical books cluster;
    // the title with the most copies comes first, then the next, down to 1.
    const titleKey = (n) => String(n || "").trim().toLowerCase();
    const copiesOf = {};
    items.forEach((it) => {
      const k = titleKey(it.name);
      copiesOf[k] = (copiesOf[k] || 0) + 1;
    });
    const allBooks = [...items].sort(
      (a, b) =>
        copiesOf[titleKey(b.name)] - copiesOf[titleKey(a.name)] ||
        String(a.name || "").localeCompare(String(b.name || "")),
    );
    const uniqueTitles = new Set(items.map((it) => it.name || it.src)).size;
    // Progress: one step per cover loaded for the sheets, one per order box,
    // and one per finished PDF.
    coversBusyRef.current = true;
    const totalUnits = items.length + orderGroups.length + 2;
    let doneUnits = 0;
    const step = (label) => {
      doneUnits += 1;
      setCoversProg({
        pct: Math.min(99, Math.round((doneUnits / totalUnits) * 100)),
        label,
      });
    };
    setCoversProg({ pct: 0, label: "Loading covers…" });
    const totalCopies = items.length;

    // Each PNG holds at most 20 covers; split into multiple parts if needed.
    const BATCH = 20;
    const parts = [];
    for (let i = 0; i < allBooks.length; i += BATCH)
      parts.push(allBooks.slice(i, i + BATCH));
    const totalParts = parts.length;

    const dateStr = new Date().toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

    const load = (src) =>
      new Promise((res) => {
        if (!src) return res(null);
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => res(img);
        img.onerror = () => res(null);
        img.src = src;
      });

    // Render + download one PNG sheet for a batch of up to 20 covers.
    const renderPart = async (books, part) => {
      const SC = 2; // hi-dpi crisp render
      const COLS = Math.min(5, Math.max(2, books.length));
      const CW = 200;
      const CH = 280;
      const CAP = 30;
      const GAP = 22;
      const PAD = 28;
      const HEAD = 96;
      const cellH = CH + CAP;
      const rows = Math.ceil(books.length / COLS);
      const W = PAD * 2 + COLS * CW + (COLS - 1) * GAP;
      const H = HEAD + rows * cellH + (rows - 1) * GAP + PAD;
      const canvas = document.createElement("canvas");
      canvas.width = W * SC;
      canvas.height = H * SC;
      const ctx = canvas.getContext("2d");
      ctx.scale(SC, SC);

      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#ffffff");
      bg.addColorStop(1, "#f4f4f6");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      ctx.fillStyle = "#0a0a0a";
      ctx.font = "800 26px Poppins, system-ui, sans-serif";
      ctx.fillText(wantPicked ? "Picked books" : "Books to pack", PAD, 46);
      ctx.fillStyle = "#6b7280";
      ctx.font = "500 14px Poppins, system-ui, sans-serif";
      const partTxt = totalParts > 1 ? ` · Part ${part}/${totalParts}` : "";
      ctx.fillText(
        `${uniqueTitles} title${uniqueTitles === 1 ? "" : "s"} · ${totalCopies} cop${totalCopies === 1 ? "y" : "ies"} · ${dateStr}${partTxt}`,
        PAD,
        70,
      );
      ctx.textAlign = "right";
      ctx.fillStyle = "#fb8500";
      ctx.font = "800 18px Poppins, system-ui, sans-serif";
      ctx.fillText("TheBookX", W - PAD, 46);
      ctx.textAlign = "left";
      ctx.strokeStyle = "rgba(0,0,0,0.08)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(PAD, HEAD - 14);
      ctx.lineTo(W - PAD, HEAD - 14);
      ctx.stroke();

      const roundRect = (x, y, w, h, r) => {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
      };

      const imgs = await Promise.all(
        books.map((it) =>
          load(it.src).then((img) => {
            step(
              totalParts > 1
                ? `Loading covers · sheet ${part} of ${totalParts}`
                : "Loading covers…",
            );
            return img;
          }),
        ),
      );
      imgs.forEach((img, idx) => {
        const r = Math.floor(idx / COLS);
        const c = idx % COLS;
        const dx = PAD + c * (CW + GAP);
        const dy = HEAD + r * (cellH + GAP);

        ctx.save();
        ctx.shadowColor = "rgba(0,0,0,0.18)";
        ctx.shadowBlur = 16;
        ctx.shadowOffsetY = 7;
        ctx.fillStyle = "#fff";
        roundRect(dx, dy, CW, CH, 14);
        ctx.fill();
        ctx.restore();

        ctx.save();
        roundRect(dx, dy, CW, CH, 14);
        ctx.clip();
        if (img) {
          ctx.drawImage(img, dx, dy, CW, CH);
        } else {
          ctx.fillStyle = "#ececec";
          ctx.fillRect(dx, dy, CW, CH);
          ctx.fillStyle = "#888";
          ctx.font = "600 13px Poppins, system-ui, sans-serif";
          ctx.fillText(
            (books[idx].name || "").slice(0, 22),
            dx + 12,
            dy + CH / 2,
          );
        }
        ctx.restore();

        const nm = books[idx].name || "";
        const label = nm.length > 26 ? nm.slice(0, 25) + "…" : nm;
        ctx.fillStyle = "#374151";
        ctx.font = "600 12px Poppins, system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(label, dx + CW / 2, dy + CH + 20);
        ctx.textAlign = "left";
      });

      return canvas;
    };

    // PDF 1: every cover sheet as one page each, in a single file.
    const sheets = [];
    try {
      for (let p = 0; p < parts.length; p++) {
        // eslint-disable-next-line no-await-in-loop
        sheets.push(await renderPart(parts[p], p + 1));
      }
    } catch (err) {
      console.error(err);
      coversBusyRef.current = false;
      setCoversProg(null);
      showToast("Couldn't make the cover PDFs, try again", "error");
      return;
    }

    // PDF 2: A4 pages, one bordered box per order with the customer's name,
    // phone and order ID, and that order's covers inside it.
    const renderOrderPages = async () => {
      const SC = 2;
      const PW = 595;
      const PH = 842;
      const M = 26;
      const BP = 10; // box padding
      const CW = 68;
      const CH = 96;
      const CAP = 24;
      const G = 9;
      const BOXHEAD = 36;
      const innerW = PW - M * 2 - BP * 2;
      const COLS = Math.max(1, Math.floor((innerW + G) / (CW + G)));
      const imgCache = new Map();
      const loadC = (src) => {
        if (!imgCache.has(src)) imgCache.set(src, load(src));
        return imgCache.get(src);
      };
      const pages = [];
      let ctx = null;
      let y = 0;
      let pageNo = 0;
      const newPage = () => {
        const c = document.createElement("canvas");
        c.width = PW * SC;
        c.height = PH * SC;
        ctx = c.getContext("2d");
        ctx.scale(SC, SC);
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, PW, PH);
        pageNo += 1;
        ctx.fillStyle = "#0a0a0a";
        ctx.font = "800 16px Poppins, system-ui, sans-serif";
        ctx.fillText("Covers by order", M, M + 12);
        ctx.fillStyle = "#6b7280";
        ctx.font = "500 10px Poppins, system-ui, sans-serif";
        ctx.fillText(`${orderGroups.length} order${orderGroups.length === 1 ? "" : "s"} · ${totalCopies} books · ${dateStr}`, M, M + 28);
        ctx.textAlign = "right";
        ctx.fillStyle = "#fb8500";
        ctx.font = "800 13px Poppins, system-ui, sans-serif";
        ctx.fillText("TheBookX", PW - M, M + 12);
        ctx.fillStyle = "#9ca3af";
        ctx.font = "500 9px Poppins, system-ui, sans-serif";
        ctx.fillText(`Page ${pageNo}`, PW - M, M + 28);
        ctx.textAlign = "left";
        pages.push(c);
        y = M + 44;
      };
      const fit = (txt, maxW) => {
        let t = String(txt || "");
        if (ctx.measureText(t).width <= maxW) return t;
        while (t.length > 1 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1);
        return t + "…";
      };
      newPage();
      for (let gi = 0; gi < orderGroups.length; gi++) {
        step(`Covers by order · ${gi + 1} of ${orderGroups.length}`);
        const { order: o, books } = orderGroups[gi];
        const maxRowsPerPage = Math.max(1, Math.floor((PH - M - (M + 44) - BOXHEAD - BP * 2 + G) / (CH + CAP + G)));
        // Split a very large order across boxes so nothing is cut off.
        for (let start = 0; start < books.length; ) {
          const avail = PH - M - y - BOXHEAD - BP * 2 + G;
          let rowsFit = Math.floor(avail / (CH + CAP + G));
          const rowsNeed = Math.ceil((books.length - start) / COLS);
          if (rowsFit < Math.min(rowsNeed, maxRowsPerPage)) {
            if (y > M + 44) {
              newPage();
              continue;
            }
          }
          rowsFit = Math.max(1, Math.min(rowsFit, rowsNeed));
          const chunk = books.slice(start, start + rowsFit * COLS);
          const rows = Math.ceil(chunk.length / COLS);
          const boxH = BOXHEAD + BP * 2 + rows * (CH + CAP) + (rows - 1) * G;
          const bx = M;
          const bw = PW - M * 2;
          // Border box
          ctx.strokeStyle = "#111827";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(bx, y, bw, boxH, 8) : ctx.rect(bx, y, bw, boxH);
          ctx.stroke();
          // Header strip
          ctx.fillStyle = "#f3f4f6";
          ctx.fillRect(bx + 1, y + 1, bw - 2, BOXHEAD - 2);
          ctx.strokeStyle = "#d1d5db";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(bx, y + BOXHEAD);
          ctx.lineTo(bx + bw, y + BOXHEAD);
          ctx.stroke();
          const cont = start > 0 ? " (contd.)" : "";
          ctx.fillStyle = "#0a0a0a";
          ctx.font = "700 13px Poppins, system-ui, sans-serif";
          ctx.fillText(fit(`${gi + 1}. ${o["Customer Name"] || "Customer"}${cont}`, bw * 0.55), bx + BP, y + 15);
          ctx.fillStyle = "#374151";
          ctx.font = "600 11px Poppins, system-ui, sans-serif";
          const phone = String(o["Phone Number"] || "").trim();
          ctx.fillText(phone ? `📞 ${phone}` : "", bx + BP, y + 29);
          ctx.textAlign = "right";
          ctx.fillStyle = "#111827";
          ctx.font = "700 11px Poppins, system-ui, sans-serif";
          ctx.fillText(String(o["Order ID"] || ""), bx + bw - BP, y + 15);
          ctx.fillStyle = "#6b7280";
          ctx.font = "500 10px Poppins, system-ui, sans-serif";
          ctx.fillText(`${books.length} book${books.length === 1 ? "" : "s"}${o["City"] ? ` · ${o["City"]}` : ""}`, bx + bw - BP, y + 29);
          ctx.textAlign = "left";
          // Covers
          // eslint-disable-next-line no-await-in-loop
          const imgs = await Promise.all(chunk.map((b) => loadC(b.src)));
          chunk.forEach((b, i) => {
            const r = Math.floor(i / COLS);
            const c = i % COLS;
            const dx = bx + BP + c * (CW + G);
            const dy = y + BOXHEAD + BP + r * (CH + CAP + G);
            ctx.strokeStyle = "#e5e7eb";
            ctx.lineWidth = 1;
            if (imgs[i]) ctx.drawImage(imgs[i], dx, dy, CW, CH);
            else {
              ctx.fillStyle = "#ececec";
              ctx.fillRect(dx, dy, CW, CH);
            }
            ctx.strokeRect(dx, dy, CW, CH);
            ctx.fillStyle = "#374151";
            ctx.font = "600 8px Poppins, system-ui, sans-serif";
            ctx.textAlign = "center";
            const nm = String(b.name || "");
            // Two short lines under each cover.
            let l1 = nm;
            let l2 = "";
            if (ctx.measureText(nm).width > CW) {
              const words = nm.split(/\s+/);
              l1 = "";
              let k = 0;
              while (k < words.length && ctx.measureText((l1 ? l1 + " " : "") + words[k]).width <= CW) {
                l1 = (l1 ? l1 + " " : "") + words[k];
                k += 1;
              }
              if (!l1) {
                l1 = fit(nm, CW);
              } else {
                l2 = fit(words.slice(k).join(" "), CW);
              }
            }
            ctx.fillText(l1, dx + CW / 2, dy + CH + 10);
            if (l2) ctx.fillText(l2, dx + CW / 2, dy + CH + 20);
            ctx.textAlign = "left";
          });
          y += boxH + 10;
          start += chunk.length;
        }
      }
      return pages;
    };

    try {
      const stamp = new Date().toISOString().slice(0, 10);
      const pdf1 = await canvasesToPdfBlob(sheets);
      downloadBlob(pdf1, `${mode}-book-covers-${stamp}.pdf`);
      step("Cover sheets PDF saved · making covers by order…");
      const orderPages = await renderOrderPages();
      const pdf2 = await canvasesToPdfBlob(orderPages);
      // Small gap so the browser treats them as two separate downloads.
      await new Promise((r) => setTimeout(r, 600));
      downloadBlob(pdf2, `${mode}-covers-by-order-${stamp}.pdf`);
      setCoversProg({ pct: 100, label: "Downloaded 2 PDFs ✓" });
      setTimeout(() => setCoversProg(null), 1400);
      showToast(
        `Downloaded 2 PDFs · ${totalCopies} covers, ${orderGroups.length} order${orderGroups.length === 1 ? "" : "s"}`,
        "success",
      );
    } catch (err) {
      console.error(err);
      setCoversProg(null);
      showToast("Couldn't make the cover PDFs, try again", "error");
    } finally {
      coversBusyRef.current = false;
    }
  };
  // Distinct list PDF: every title once with how many copies are needed,
  // most first. Page 1 is a text list with the total; the next pages show
  // each distinct cover with a ×count badge.
  // Checked / unchecked books grouped by title → [{ name, src, count, orders }],
  // most copies first.
  const distinctCoverRows = (mode) => {
    const wantPicked = mode === "picked";
    const byTitle = new Map();
    filteredOrders.forEach((o) => {
      const oid = o["Order ID"] || o._rowIndex;
      (o.parsedBooks || []).forEach((b, i) => {
        const isPicked = !!pickChecked[bookKey(oid, i)];
        if (wantPicked ? !isPicked : isPicked) return;
        const name = String(b.name || "").trim() || "Untitled";
        const k = name.toLowerCase();
        const cur = byTitle.get(k) || { name, src: getBookImage(b.name), count: 0, orders: new Set() };
        cur.count += Math.max(1, Number(b.quantity) || 1);
        cur.orders.add(String(o["Order ID"] || oid));
        byTitle.set(k, cur);
      });
    });
    return [...byTitle.values()].sort(
      (a, b) => b.count - a.count || a.name.localeCompare(b.name),
    );
  };
  // Plain-text list to copy / send on WhatsApp: just "Book name - count".
  const distinctCoverText = (mode) =>
    distinctCoverRows(mode)
      .map((r) => `${r.name} - ${r.count}`)
      .join("\n");
  const downloadCoversCSV = (mode) => {
    const rows = distinctCoverRows(mode);
    if (!rows.length) {
      showToast("Nothing to export.", "error");
      return;
    }
    const q = (v) => `"${String(v).replace(/"/g, '""')}"`;
    const total = rows.reduce((t, r) => t + r.count, 0);
    const lines = [
      ["#", "Title", "Copies", "Orders", "Order IDs"].map(q).join(","),
      ...rows.map((r, i) => [i + 1, r.name, r.count, r.orders.size, [...r.orders].join(" ")].map(q).join(",")),
      ["", "Total", total, "", ""].map(q).join(","),
    ];
    // BOM so Excel opens ₹ / non-English titles correctly.
    const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    downloadBlob(blob, `${mode === "picked" ? "checked" : "unchecked"}-books-distinct-${new Date().toISOString().slice(0, 10)}.csv`);
    showToast(`CSV downloaded · ${rows.length} titles, ${total} copies`, "success");
  };
  const copyCoversText = async (mode) => {
    const text = distinctCoverText(mode);
    if (!text) {
      showToast("Nothing to copy.", "error");
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      showToast("List copied · paste it in WhatsApp or anywhere", "success");
    } catch {
      showToast("Couldn't copy — use the WhatsApp button instead", "error");
    }
  };
  const whatsappCoversText = (mode) => {
    const text = distinctCoverText(mode);
    if (!text) {
      showToast("Nothing to send.", "error");
      return;
    }
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank", "noopener");
  };
  const downloadCoversDistinct = async (mode = "picked") => {
    if (coversBusyRef.current) return;
    const wantPicked = mode === "picked";
    const rows = distinctCoverRows(mode);
    if (!rows.length) {
      showToast(wantPicked ? "No books are checked yet." : "All books are already checked.", "error");
      return;
    }
    const total = rows.reduce((t, r) => t + r.count, 0);
    const label = wantPicked ? "Checked books" : "Unchecked books";
    const dateStr = new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    const summary = `${rows.length} distinct title${rows.length === 1 ? "" : "s"} · ${total} cop${total === 1 ? "y" : "ies"} · ${dateStr}`;

    coversBusyRef.current = true;
    const units = rows.length + 2;
    let done = 0;
    const step = (txt) => {
      done += 1;
      setCoversProg({ pct: Math.min(99, Math.round((done / units) * 100)), label: txt });
    };
    setCoversProg({ pct: 0, label: "Making the distinct list…" });

    const SC = 2;
    const PW = 595;
    const PH = 842;
    const M = 32;
    const FONT = "Poppins, system-ui, sans-serif";
    const newPage = (title, sub) => {
      const c = document.createElement("canvas");
      c.width = PW * SC;
      c.height = PH * SC;
      const ctx = c.getContext("2d");
      ctx.scale(SC, SC);
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, PW, PH);
      ctx.fillStyle = "#0a0a0a";
      ctx.font = `800 18px ${FONT}`;
      ctx.fillText(title, M, M + 14);
      ctx.fillStyle = "#6b7280";
      ctx.font = `500 10.5px ${FONT}`;
      ctx.fillText(sub, M, M + 32);
      ctx.textAlign = "right";
      ctx.fillStyle = "#fb8500";
      ctx.font = `800 13px ${FONT}`;
      ctx.fillText("TheBookX", PW - M, M + 14);
      ctx.textAlign = "left";
      ctx.strokeStyle = "rgba(0,0,0,0.12)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(M, M + 44);
      ctx.lineTo(PW - M, M + 44);
      ctx.stroke();
      return { c, ctx };
    };
    const fit = (ctx, txt, maxW) => {
      let t = String(txt || "");
      if (ctx.measureText(t).width <= maxW) return t;
      while (t.length > 1 && ctx.measureText(t + "…").width > maxW) t = t.slice(0, -1);
      return t + "…";
    };
    const load = (src) =>
      new Promise((res) => {
        if (!src) return res(null);
        const img = new Image();
        img.crossOrigin = "anonymous";
        img.onload = () => res(img);
        img.onerror = () => res(null);
        img.src = src;
      });

    try {
      const pages = [];
      // ---- Text list ----
      const ROW = 22;
      const top = M + 70;
      const perPage = Math.floor((PH - top - M - 40) / ROW);
      for (let start = 0; start < rows.length; start += perPage) {
        const { c, ctx } = newPage(`${label} · distinct list`, summary);
        ctx.fillStyle = "#6b7280";
        ctx.font = `700 9.5px ${FONT}`;
        ctx.fillText("#", M + 4, top - 10);
        ctx.fillText("TITLE", M + 30, top - 10);
        ctx.textAlign = "right";
        ctx.fillText("ORDERS", PW - M - 64, top - 10);
        ctx.fillText("COPIES", PW - M - 4, top - 10);
        ctx.textAlign = "left";
        const slice = rows.slice(start, start + perPage);
        slice.forEach((r, j) => {
          const y = top + j * ROW;
          if (j % 2 === 0) {
            ctx.fillStyle = "#f6f6f7";
            ctx.fillRect(M, y - 4, PW - M * 2, ROW);
          }
          ctx.fillStyle = "#6b7280";
          ctx.font = `600 10.5px ${FONT}`;
          ctx.fillText(String(start + j + 1), M + 4, y + 11);
          ctx.fillStyle = "#0a0a0a";
          ctx.font = `600 11px ${FONT}`;
          ctx.fillText(fit(ctx, r.name, PW - M * 2 - 150), M + 30, y + 11);
          ctx.textAlign = "right";
          ctx.fillStyle = "#6b7280";
          ctx.font = `600 10.5px ${FONT}`;
          ctx.fillText(String(r.orders.size), PW - M - 64, y + 11);
          ctx.fillStyle = "#0a0a0a";
          ctx.font = `800 12px ${FONT}`;
          ctx.fillText(`×${r.count}`, PW - M - 4, y + 11);
          ctx.textAlign = "left";
        });
        // Total under the last row of the list.
        if (start + perPage >= rows.length) {
          const y = top + slice.length * ROW + 8;
          ctx.strokeStyle = "#0a0a0a";
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(M, y);
          ctx.lineTo(PW - M, y);
          ctx.stroke();
          ctx.fillStyle = "#0a0a0a";
          ctx.font = `800 12.5px ${FONT}`;
          ctx.fillText(`Total · ${rows.length} distinct title${rows.length === 1 ? "" : "s"}`, M + 4, y + 20);
          ctx.textAlign = "right";
          ctx.fillText(`${total} cop${total === 1 ? "y" : "ies"}`, PW - M - 4, y + 20);
          ctx.textAlign = "left";
        }
        pages.push(c);
      }
      step("Text list ready · loading covers…");

      // ---- Distinct covers with counts ----
      const COLS = 4;
      const G = 14;
      const CW = (PW - M * 2 - G * (COLS - 1)) / COLS;
      const CH = CW * 1.4;
      const CAP = 30;
      const gridTop = M + 60;
      const perRow = Math.max(1, Math.floor((PH - gridTop - M + G) / (CH + CAP + G)));
      const perSheet = COLS * perRow;
      const imgs = await Promise.all(
        rows.map((r) =>
          load(r.src).then((img) => {
            step("Loading covers…");
            return img;
          }),
        ),
      );
      for (let start = 0; start < rows.length; start += perSheet) {
        const { c, ctx } = newPage(`${label} · covers`, summary);
        rows.slice(start, start + perSheet).forEach((r, j) => {
          const img = imgs[start + j];
          const x = M + (j % COLS) * (CW + G);
          const y = gridTop + Math.floor(j / COLS) * (CH + CAP + G);
          ctx.save();
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(x, y, CW, CH, 8) : ctx.rect(x, y, CW, CH);
          ctx.clip();
          if (img) ctx.drawImage(img, x, y, CW, CH);
          else {
            ctx.fillStyle = "#ececec";
            ctx.fillRect(x, y, CW, CH);
            ctx.fillStyle = "#6b7280";
            ctx.font = `600 10px ${FONT}`;
            ctx.textAlign = "center";
            ctx.fillText(fit(ctx, r.name, CW - 10), x + CW / 2, y + CH / 2);
            ctx.textAlign = "left";
          }
          ctx.restore();
          ctx.strokeStyle = "rgba(0,0,0,0.15)";
          ctx.lineWidth = 0.8;
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(x, y, CW, CH, 8) : ctx.rect(x, y, CW, CH);
          ctx.stroke();
          // ×count badge
          const badge = `×${r.count}`;
          ctx.font = `800 13px ${FONT}`;
          const bw = ctx.measureText(badge).width + 14;
          ctx.fillStyle = "#fb8500";
          ctx.beginPath();
          ctx.roundRect ? ctx.roundRect(x + 6, y + 6, bw, 22, 11) : ctx.rect(x + 6, y + 6, bw, 22);
          ctx.fill();
          ctx.fillStyle = "#fff";
          ctx.fillText(badge, x + 13, y + 22);
          ctx.fillStyle = "#0a0a0a";
          ctx.font = `600 9.5px ${FONT}`;
          ctx.textAlign = "center";
          ctx.fillText(fit(ctx, r.name, CW), x + CW / 2, y + CH + 14);
          ctx.fillStyle = "#6b7280";
          ctx.font = `500 8.5px ${FONT}`;
          ctx.fillText(`${r.orders.size} order${r.orders.size === 1 ? "" : "s"}`, x + CW / 2, y + CH + 26);
          ctx.textAlign = "left";
        });
        pages.push(c);
      }
      const pdf = await canvasesToPdfBlob(pages);
      const stamp = new Date().toISOString().slice(0, 10);
      downloadBlob(pdf, `${mode === "picked" ? "checked" : "unchecked"}-books-distinct-${stamp}.pdf`);
      setCoversProg({ pct: 100, label: `Downloaded · ${rows.length} titles, ${total} copies ✓` });
      setTimeout(() => setCoversProg(null), 1400);
    } catch (err) {
      console.error(err);
      setCoversProg(null);
      showToast("Couldn't make the distinct list, try again", "error");
    } finally {
      coversBusyRef.current = false;
    }
  };
  // Progress bar shown while the cover PDFs are being made.
  const coversProgBar = (extra = "") =>
    coversProg && (
      <div
        className={`covers-prog${coversProg.pct >= 100 ? " done" : ""}${extra}`}
        role="progressbar"
        aria-label="Making cover PDFs"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={coversProg.pct}
      >
        <div className="covers-prog-top">
          <span className="covers-prog-label">{coversProg.label}</span>
          <b className="covers-prog-pct">{coversProg.pct}%</b>
        </div>
        <div className="covers-prog-track">
          <div className="covers-prog-fill" style={{ width: `${coversProg.pct}%` }} />
        </div>
      </div>
    );

  // Restore saved filter/search preferences on mount
  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem("manage_orders_prefs") || "{}");
      if (p.searchQuery) setSearchQuery(p.searchQuery);
      if (p.statusFilter)
        setStatusFilter(
          Array.isArray(p.statusFilter) ? p.statusFilter : [p.statusFilter],
        );
      if (p.paymentFilter) setPaymentFilter(p.paymentFilter);
      if (p.dateFrom) setDateFrom(p.dateFrom);
      if (p.dateTo) setDateTo(p.dateTo);
      if (p.sortOrder) setSortOrder(p.sortOrder);
      if (p.fastFirst === false) setFastFirst(false);
    } catch (_) {}
    setPrefsLoaded(true);
  }, []);

  // Persist filter/search preferences whenever they change (after load)
  useEffect(() => {
    if (!prefsLoaded) return;
    try {
      localStorage.setItem(
        "manage_orders_prefs",
        JSON.stringify({
          searchQuery,
          statusFilter,
          paymentFilter,
          dateFrom,
          dateTo,
          sortOrder,
          fastFirst,
        }),
      );
    } catch (_) {}
  }, [
    prefsLoaded,
    searchQuery,
    statusFilter,
    paymentFilter,
    dateFrom,
    dateTo,
    sortOrder,
    fastFirst,
  ]);

  // Apply filters, re-sort at the end so search/filter results stay newest-first
  useEffect(() => {
    let filtered = [...dueOrders];

    if (searchQuery) {
      const qq = searchQuery.trim().toLowerCase();
      const qDigits = searchQuery.replace(/\D/g, ""); // for phone / pincode
      filtered = filtered.filter((order) => {
        const name = String(order["Customer Name"] || "").toLowerCase();
        const oid = String(order["Order ID"] || "").toLowerCase();
        const phone = String(order["Phone Number"] || "").replace(/\D/g, "");
        const ship = String(order["Shipping ID"] || "").toLowerCase();
        const pin = String(order["Pincode"] || "");
        const addr = String(order["Address"] || "").toLowerCase();
        const city = String(order["City"] || "").toLowerCase();
        const books = (order.parsedBooks || [])
          .map((b) => String(b.name || "").toLowerCase())
          .join(" | ");
        return (
          books.includes(qq) ||
          city.includes(qq) ||
          name.includes(qq) ||
          oid.includes(qq) ||
          (qDigits.length > 0 && phone.includes(qDigits)) ||
          ship.includes(qq) ||
          (qDigits.length > 0 && pin.includes(qDigits)) ||
          addr.includes(qq)
        );
      });
    }

    const statusSel = Array.isArray(statusFilter)
      ? statusFilter
      : [statusFilter];
    // Confirmed/Unconfirmed act as an AND modifier ON TOP of the status
    // selection (not a separate OR clause), so "In Transit no-tracking" +
    // "Confirmed only" returns only confirmed in-transit-no-tracking orders.
    const confSel = statusSel.filter(
      (f) => f === "confirmed" || f === "unconfirmed",
    );
    const statusOnly = statusSel.filter(
      (f) => f !== "confirmed" && f !== "unconfirmed",
    );
    if (statusSel.length) {
      filtered = filtered.filter((order) => {
        const s = order["Order Status"] || "";
        const hasTracking = String(order["Shipping ID"] || "").trim() !== "";
        const isUnconfirmed = /unconfirmed/i.test(
          String(order["Order Status"] || ""),
        );
        // Status match (OR across the chosen statuses; "all"/none = any).
        const statusPass =
          !statusOnly.length || statusOnly.includes("all")
            ? true
            : statusOnly.some((f) => {
                if (f === "active") return isActiveOrder(order);
                if (f === "intransit-notrack") {
                  return s === "In Transit" && !hasTracking;
                }
                if (String(f).startsWith("phase:")) {
                  return phaseOf(order) === f.slice(6);
                }
                if (f === "refunds") {
                  // Refund in process: the status, or a return request whose
                  // money hasn't been released yet.
                  if (isRefundInProcess(s)) return true;
                  const req =
                    returnsByOrder[String(order["Order ID"] || "").trim()];
                  return !!req && !req.moneyReleased;
                }
                if (f === "refunds-done") {
                  // Money sent back: the status, or a paid-out return request.
                  const req =
                    returnsByOrder[String(order["Order ID"] || "").trim()];
                  return isRefundDone(s) || !!req?.moneyReleased;
                }
                if (f === "returns") {
                  // Orders with a return request still awaiting refund — shown
                  // regardless of their delivery status.
                  const req =
                    returnsByOrder[String(order["Order ID"] || "").trim()];
                  return !!req && !req.moneyReleased;
                }
                return s.toLowerCase() === String(f).toLowerCase();
              });
        // Confirmation match (AND): confirmed hides "(unconfirmed)" rows.
        const confPass = !confSel.length
          ? true
          : confSel.some((f) =>
              f === "confirmed" ? !isUnconfirmed : isUnconfirmed,
            );
        return statusPass && confPass;
      });
    }

    if (paymentFilter !== "all") {
      filtered = filtered.filter(
        (order) => paymentBucket(order["Payment Type"]) === paymentFilter,
      );
    }

    // Date-range filter (inclusive) on the order date
    if (dateFrom) {
      const from = new Date(dateFrom);
      from.setHours(0, 0, 0, 0);
      filtered = filtered.filter((o) => {
        const d = getOrderDate(o);
        return d && d >= from;
      });
    }
    if (dateTo) {
      const to = new Date(dateTo);
      to.setHours(23, 59, 59, 999);
      filtered = filtered.filter((o) => {
        const d = getOrderDate(o);
        return d && d <= to;
      });
    }

    // The 14-day chart reads the list as filtered so far (status, payment,
    // search, date range) — everything except the single-day pick, so tapping
    // a bar narrows the list without collapsing the chart to one bar.
    setChartBaseOrders(filtered);

    // Calendar day filter — show only orders received on the clicked date
    if (selectedDate) {
      filtered = filtered.filter((o) => {
        const d = getOrderDate(o);
        return d && dayKey(d) === selectedDate;
      });
    }

    // State / city filter (case-insensitive).
    setPlaceBase(filtered);
    if (placeFilter.state || placeFilter.city) {
      const st = placeFilter.state.toLowerCase();
      const ct = placeFilter.city.toLowerCase();
      filtered = filtered.filter((o) => {
        const { state, city } = placeOf(o);
        return (!st || state.toLowerCase() === st) && (!ct || city.toLowerCase() === ct);
      });
    }

    setFilteredOrders(sortByDate(filtered, sortOrder));
    // Any filter/search/sort change resets the card view to the first page.
    setVisibleCount(ORDERS_PAGE);
    // First filtered result after the fetch is ready — now reveal the list
    // (this keeps the loader up until content is already filtered, no flash).
    if (fetchedRef.current) setLoading(false);
  }, [
    searchQuery,
    dueOrders,
    statusFilter,
    paymentFilter,
    sortOrder,
    dateFrom,
    dateTo,
    selectedDate,
    returnsByOrder,
    placeFilter,
  ]);

  // Distinct Order Status / Payment Type values actually present in the sheet,
  // so the filter dropdowns only offer what really exists (no dead options).
  const distinctStatuses = useMemo(() => {
    const set = new Set();
    orders.forEach((o) => {
      const v = String(o["Order Status"] || "").trim();
      if (v) set.add(v);
    });
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [orders]);

  // Case-insensitive dedupe for the quick status dropdown, and drop every
  // "Unconfirmed" variant — those are offered as ONE option that uses the
  // dedicated unconfirmed filter (so it actually shows unconfirmed orders).
  // Live count per fulfilment phase (all real orders, ignoring list filters).
  const phaseCounts = useMemo(() => {
    const c = Object.fromEntries(ORDER_PHASES.map((p) => [p.key, 0]));
    c.active = 0;
    c.refunds = 0;
    c.refundsDone = 0;
    // The day tabs (dateFrom / dateTo) narrow the tab counts too.
    const lo = dateFrom ? new Date(`${dateFrom}T00:00:00`).getTime() : null;
    const hi = dateTo ? new Date(`${dateTo}T23:59:59.999`).getTime() : null;
    dueOrders.forEach((o) => {
      const oid = String(o["Order ID"] || "").trim();
      if (!oid) return;
      if (lo != null || hi != null) {
        const d = getOrderDate(o);
        const t = d ? d.getTime() : NaN;
        if (isNaN(t) || (lo != null && t < lo) || (hi != null && t > hi)) return;
      }
      c[phaseOf(o)] += 1;
      if (isActiveOrder(o)) c.active += 1;
      const req = returnsByOrder[oid];
      if (isRefundInProcess(o["Order Status"]) || (req && !req.moneyReleased))
        c.refunds += 1;
      if (isRefundDone(o["Order Status"]) || req?.moneyReleased) c.refundsDone += 1;
    });
    return c;
  }, [dueOrders, returnsByOrder, dateFrom, dateTo]);

  const quickStatuses = useMemo(() => {
    const seen = new Set();
    const out = [];
    distinctStatuses.forEach((s) => {
      const lc = s.toLowerCase();
      if (/unconfirmed/.test(lc)) return;
      if (seen.has(lc)) return;
      seen.add(lc);
      out.push(s);
    });
    return out;
  }, [distinctStatuses]);


  // Orders tab → "Copy IDs": tracking IDs of the selected cards, else of every
  // order in the current view (status tab + filters + search), newest first.
  const orderTidPool = (list) =>
    list
      .map((o) => String(o["Shipping ID"] || "").trim())
      .filter(Boolean);
  const [tidsCopied, setTidsCopied] = useState(0); // shows "copied, open India Post"
  useEffect(() => {
    if (!tidsCopied) return undefined;
    const t = setTimeout(() => setTidsCopied(0), 20000);
    return () => clearTimeout(t);
  }, [tidsCopied]);
  useEffect(() => setTidsCopied(0), [selectedIds, statusFilter, activeTab]);
  const copyOrderTids = () => {
    const sel = selectedIds.length
      ? filteredOrders.filter((o) => selectedIds.includes(o["Order ID"]))
      : filteredOrders;
    const ids = [...new Set(orderTidPool(sel))];
    if (!ids.length) {
      showToast("No tracking IDs in this view.", "info");
      return;
    }
    navigator.clipboard
      .writeText(ids.join(" "))
      .then(() => setTidsCopied(ids.length))
      .catch(() => showToast("Couldn't copy. Try again.", "error"));
  };

  // Common payment buckets actually present in the orders (keeps the filter
  // short: UPI/Online, ₹99 advance, COD, Other cards/gift, WhatsApp).
  const distinctPayments = useMemo(() => {
    const present = new Set();
    orders.forEach((o) => {
      const b = paymentBucket(o["Payment Type"]);
      if (b) present.add(b);
    });
    return PAYMENT_BUCKETS.filter((b) => present.has(b));
  }, [orders]);



  // The navigable window (start/end/label) for the chosen period + offset.
  const periodWindow = useMemo(() => {
    const now = new Date();
    if (analyticsPeriod === "all") {
      return { start: null, end: null, label: "All time", canNext: false };
    }
    if (analyticsPeriod === "day") {
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      start.setDate(start.getDate() + periodOffset);
      const end = new Date(start);
      end.setDate(start.getDate() + 1);
      return {
        start,
        end,
        label: start.toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        }),
        canNext: periodOffset < 0,
      };
    }
    if (analyticsPeriod === "week") {
      const dow = (now.getDay() + 6) % 7; // Monday = 0
      const monday = new Date(now);
      monday.setHours(0, 0, 0, 0);
      monday.setDate(now.getDate() - dow + periodOffset * 7);
      const end = new Date(monday);
      end.setDate(monday.getDate() + 7);
      const weekEnd = new Date(monday);
      weekEnd.setDate(monday.getDate() + 6);
      const fmt = (d) =>
        d.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
      return {
        start: monday,
        end,
        label: `${fmt(monday)} – ${fmt(weekEnd)}`,
        canNext: periodOffset < 0,
      };
    }
    if (analyticsPeriod === "year") {
      const y = new Date(now.getFullYear() + periodOffset, 0, 1);
      const end = new Date(y.getFullYear() + 1, 0, 1);
      return {
        start: y,
        end,
        label: String(y.getFullYear()),
        canNext: periodOffset < 0,
      };
    }
    // month
    const m = new Date(now.getFullYear(), now.getMonth() + periodOffset, 1);
    const end = new Date(m.getFullYear(), m.getMonth() + 1, 1);
    return {
      start: m,
      end,
      label: m.toLocaleDateString("en-IN", { month: "long", year: "numeric" }),
      canNext: periodOffset < 0,
    };
  }, [analyticsPeriod, periodOffset]);

  // The exact dates the analytics cover, e.g. "1 Dec – 3 Dec 2026 · so far".
  const fmtRangeDay = (d, withYear) =>
    d.toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) });
  const fmtSpan = (a, b) =>
    a.toDateString() === b.toDateString()
      ? a.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" })
      : `${fmtRangeDay(a, a.getFullYear() !== b.getFullYear())} – ${fmtRangeDay(b, true)}`;
  const periodRangeText = useMemo(() => {
    const now = new Date();
    if (!periodWindow.start) {
      let first = null;
      orders.forEach((o) => {
        const d = getOrderDate(o);
        if (d && (!first || d < first)) first = d;
      });
      return first ? `${fmtSpan(first, now)} · all time` : "All time";
    }
    const lastDay = new Date(periodWindow.end.getTime() - 1);
    const live = periodWindow.end > now;
    return `${fmtSpan(periodWindow.start, live ? now : lastDay)}${live && analyticsPeriod !== "day" ? " · so far" : ""}`;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [periodWindow, orders, analyticsPeriod]);

  // Analytics are independent of the list's search/status/payment filters.
  // They scope to the selected, navigable period window (or all orders).
  // Every order in the period (any status) — used only where lost /
  // cancelled orders must be counted (cancel rate, status breakdown).
  const analyticsOrdersAll = useMemo(() => {
    if (analyticsPeriod === "all" || !periodWindow.start) return orders;
    return orders.filter((o) => {
      const d = getOrderDate(o);
      return d && d >= periodWindow.start && d < periodWindow.end;
    });
  }, [orders, analyticsPeriod, periodWindow]);
  // What analytics counts: real orders only. Stale / not-real statuses
  // (Unconfirmed, Pending / Payment pending, Pre-cancellation, Cancelled,
  // Refund, On hold, Returned, RTO, Lost, Failed) are left out so revenue,
  // books, customers and trends reflect orders that actually went through.
  // Rows without an Order ID (wallet-ledger entries) pass through unchanged.
  const analyticsOrders = useMemo(
    () =>
      analyticsOrdersAll.filter(
        (o) => !String(o["Order ID"] || "").trim() || isCountedStatus(o["Order Status"]),
      ),
    [analyticsOrdersAll],
  );


  // Rich insights derived from the current period's orders.
  const insights = useMemo(() => {
    const src = analyticsOrders;
    const bookMap = {};
    const catMap = {};
    const weekday = [0, 0, 0, 0, 0, 0, 0];
    const hourArr = new Array(24).fill(0);
    const pinMap = {};
    const custMap = {};
    let hasTime = false;
    let delivered = 0;
    let cancelled = 0;
    let tracked = 0;
    let codN = 0;
    let upiN = 0;
    let codV = 0;
    let upiV = 0;

    src.forEach((o) => {
      (o.parsedBooks || []).forEach((b) => {
        const key = b.name;
        if (!bookMap[key]) bookMap[key] = { units: 0, revenue: 0 };
        bookMap[key].units += b.quantity || 1;
        bookMap[key].revenue += b.total || 0;
        const bk = BOOK_BY_NAME[key.toLowerCase().trim()];
        const cat = (bk?.catalogue && bk.catalogue[0]) || "other";
        catMap[cat] = (catMap[cat] || 0) + (b.total || 0);
      });
      const d = getOrderDate(o);
      if (d) {
        weekday[(d.getDay() + 6) % 7] += 1;
        hourArr[d.getHours()] += 1;
        if (d.getHours() !== 0 || d.getMinutes() !== 0) hasTime = true;
      }
      const pin = String(o["Pincode"] || "").trim();
      if (pin) pinMap[pin] = (pinMap[pin] || 0) + 1;
      const ph = String(o["Phone Number"] || "").trim();
      if (ph) custMap[ph] = (custMap[ph] || 0) + 1;
      const st = String(o["Order Status"] || "").toLowerCase();
      if (st.includes("delivered")) delivered += 1;
      if (isLostStatus(st)) cancelled += 1;
      if (String(o["Shipping ID"] || "").trim()) tracked += 1;
      const isCod = /cash|cod/i.test(String(o["Payment Type"] || ""));
      if (isCod) {
        codN += 1;
        codV += o.revenue || 0;
      } else {
        upiN += 1;
        upiV += o.revenue || 0;
      }
    });

    const topBooks = Object.entries(bookMap)
      .map(([name, v]) => ({ name, ...v }))
      .sort((a, b) => b.units - a.units)
      .slice(0, 8);
    const topCats = Object.entries(catMap)
      .map(([c, rev]) => ({ c, rev }))
      .sort((a, b) => b.rev - a.rev)
      .slice(0, 6);
    const topPins = Object.entries(pinMap)
      .map(([p, c]) => ({ p, c }))
      .sort((a, b) => b.c - a.c)
      .slice(0, 6);
    const uniqueCustomers = Object.keys(custMap).length;
    const repeat = Object.values(custMap).filter((c) => c > 1).length;
    const n = src.length;
    const revenue = src.reduce((s, o) => s + (o.revenue || 0), 0);
    // Cancel rate is measured on every order in the period (lost orders are
    // excluded from the analytics set itself).
    const allReal = analyticsOrdersAll.filter((o) => String(o["Order ID"] || "").trim());
    const allN = allReal.length;
    const lostAll = allReal.filter((o) => isLostStatus(String(o["Order Status"] || ""))).length;

    return {
      topBooks,
      topCats,
      topPins,
      weekday,
      hourArr,
      hasTime,
      delivered,
      cancelled: lostAll,
      tracked,
      uniqueCustomers,
      repeat,
      codN,
      upiN,
      codV,
      upiV,
      count: n,
      aov: n ? Math.round(revenue / n) : 0,
      deliveredPct: n ? Math.round((delivered / n) * 100) : 0,
      cancelPct: allN ? Math.round((lostAll / allN) * 100) : 0,
      trackedPct: n ? Math.round((tracked / n) * 100) : 0,
      repeatPct: uniqueCustomers
        ? Math.round((repeat / uniqueCustomers) * 100)
        : 0,
    };
  }, [analyticsOrders, analyticsOrdersAll]);

  // ─────────────────────────────────────────────────────────────────────
  // Curated analytics data layer (rebuilt dashboard). Everything below only
  // counts orders that actually carry an Order ID, and scopes to the period
  // filter (Week / Month / Year / …) chosen in the Filters panel.
  // ─────────────────────────────────────────────────────────────────────
  const hasOrderId = (o) => !!String(o["Order ID"] || "").trim();
  const anOrders = useMemo(
    () => analyticsOrders.filter(hasOrderId),
    [analyticsOrders],
  );
  const anOrdersAll = useMemo(() => analyticsOrdersAll.filter(hasOrderId), [analyticsOrdersAll]);
  const homePeriod = useMemo(() => ({ kind: analyticsPeriod, window: periodWindow }), [analyticsPeriod, periodWindow]);

  // From a Home number to the orders behind it, for the same dates.
  const openPeriodOrders = (statuses, query) => {
    if (periodWindow.start && periodWindow.end) {
      setDateFrom(dayKey(periodWindow.start));
      setDateTo(dayKey(new Date(Math.min(periodWindow.end.getTime() - 1, Date.now()))));
    } else {
      setDateFrom("");
      setDateTo("");
    }
    setSelectedDate("");
    setPaymentFilter("all");
    setPlaceFilter({ state: "", city: "" });
    setOrderPickFilter("all");
    setSearchQuery(query);
    setStatusFilter(statuses);
    goToTab("orders");
  };
  const openPeriodStatuses = (statuses) => openPeriodOrders(statuses, "");
  const openPeriodSearch = (q) => openPeriodOrders(["all"], q);

  // 1 — Top overview stats for the selected period, plus the previous period
  // clipped to the same elapsed span while this one is still running, so the
  // KPI deltas compare like with like ("vs same point last month").
  // ── Today: live totals + predictions (independent of the period filter) ──
  // Window for the first analytics section: 1 / 7 / 14 / 30 days ending now.
  const [tdRange, setTdRange] = useState(1);
  const [profitOpen, setProfitOpen] = useState(false); // Gross profit → per-book sheet
  // The section follows the period picked above (Day / Week / Month / Year and
  // the ‹ › arrows). Only "All time" uses its own Today / 7D / 14D / 30D chips.
  const tdWindow = useMemo(() => {
    if (analyticsPeriod === "all" || !periodWindow.start) return null;
    const now = new Date();
    const { start, end: endFull } = periodWindow;
    const current = now >= start && now < endFull;
    return {
      kind: analyticsPeriod,
      start,
      endFull,
      end: current ? new Date(now.getTime() + 1) : endFull,
      current,
      label: periodWindow.label,
    };
  }, [analyticsPeriod, periodWindow]);
  const todayInsights = useMemo(() => {
    const W = tdWindow;
    const real = orders.filter(
      (o) => String(o["Order ID"] || "").trim() && isCountedStatus(o["Order Status"]),
    );
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    // Days in the window (a running period counts the days so far).
    const N = W
      ? Math.max(1, Math.ceil((Math.min(W.end.getTime(), W.endFull.getTime()) - W.start.getTime()) / 864e5))
      : [1, 7, 14, 30].includes(tdRange)
        ? tdRange
        : 1;
    const isToday = W ? W.kind === "day" && W.current : N === 1;
    // Averages / usual-hour marks are taken from the 14 days before this
    // anchor: today when live, else the start of the chosen window.
    const dayStart = W && !W.current ? new Date(W.start) : todayStart;
    const sum = (list) => {
      const revenue = list.reduce((s, o) => s + (Number(o.revenue) || 0), 0);
      const cost = list.reduce((s, o) => s + (Number(o.totalCost) || 0), 0);
      const books = list.reduce(
        (s, o) => s + (o.parsedBooks || []).reduce((t, b) => t + (Number(b.quantity) || 1), 0),
        0,
      );
      const cod = list.filter((o) => /cash|cod/i.test(String(o["Payment Type"] || ""))).length;
      return { n: list.length, revenue, profit: revenue - cost, books, cod, prepaid: list.length - cod };
    };
    const onDay = (d0) => {
      const d1 = new Date(d0);
      d1.setDate(d1.getDate() + 1);
      return real.filter((o) => {
        const d = getOrderDate(o);
        return d && d >= d0 && d < d1;
      });
    };
    // Window: the last N days up to now; compared with the N days before it.
    const winStart = new Date(dayStart);
    winStart.setDate(winStart.getDate() - (N - 1));
    const prevStart = new Date(winStart);
    prevStart.setDate(prevStart.getDate() - N);
    const inRange = (a, b) =>
      real.filter((o) => {
        const d = getOrderDate(o);
        return d && d >= a && d < b;
      });
    const winList = W
      ? inRange(W.start, W.end)
      : N === 1
        ? onDay(dayStart)
        : inRange(winStart, new Date(now.getTime() + 1));
    const today = sum(winList);
    // Comparison window: the same span one period earlier (a running period
    // is compared up to the same point, e.g. 1–6 Nov vs 1–6 Dec).
    let cmpStart = null;
    let cmpEnd = null;
    if (W && !isToday) {
      cmpStart = new Date(W.start);
      if (W.kind === "day") cmpStart.setDate(cmpStart.getDate() - 1);
      else if (W.kind === "week") cmpStart.setDate(cmpStart.getDate() - 7);
      else if (W.kind === "month") cmpStart.setMonth(cmpStart.getMonth() - 1);
      else cmpStart.setFullYear(cmpStart.getFullYear() - 1);
      cmpEnd = new Date(Math.min(W.start.getTime(), cmpStart.getTime() + (W.end.getTime() - W.start.getTime())));
    }
    // Yesterday up to the same time of day, so the comparison is fair.
    const yStart = new Date(dayStart);
    yStart.setDate(yStart.getDate() - 1);
    const ySame = new Date(now);
    ySame.setDate(ySame.getDate() - 1);
    const yesterday = cmpStart
      ? sum(inRange(cmpStart, cmpEnd))
      : N === 1
        ? sum(
            onDay(yStart).filter((o) => {
              const d = getOrderDate(o);
              return d && d <= ySame;
            }),
          )
        : sum(inRange(prevStart, winStart));
    // Last 14 full days: daily average, and what share of a day's orders
    // usually arrive before this time of day (to project today's close).
    const past = [];
    for (let i = 1; i <= 14; i++) {
      const d0 = new Date(dayStart);
      d0.setDate(d0.getDate() - i);
      past.push(onDay(d0));
    }
    const pastAll = past.flat();
    const avg = sum(pastAll);
    const days = 14;
    const avgDay = {
      n: avg.n / days,
      revenue: avg.revenue / days,
      profit: avg.profit / days,
      books: avg.books / days,
    };
    const minsNow = now.getHours() * 60 + now.getMinutes();
    const before = pastAll.filter((o) => {
      const d = getOrderDate(o);
      return d && d.getHours() * 60 + d.getMinutes() <= minsNow;
    }).length;
    const share = pastAll.length ? before / pastAll.length : minsNow / 1440;
    // Blend pace with the 14-day average so an early quiet hour doesn't
    // project zero and an early spike doesn't project the moon.
    const proj = (so, av) => {
      if (!isToday) return so;
      if (share < 0.08) return Math.max(so, av);
      const pace = so / share;
      const w = Math.min(1, share * 1.4);
      return Math.max(so, pace * w + av * (1 - w));
    };
    const projected = {
      n: Math.round(proj(today.n, avgDay.n)),
      revenue: Math.round(proj(today.revenue, avgDay.revenue)),
      profit: Math.round(proj(today.profit, avgDay.profit)),
      books: Math.round(proj(today.books, avgDay.books)),
    };
    // Tomorrow: weighted last 7 days (recent days count more).
    let wSum = 0;
    let wN = 0;
    let wRev = 0;
    past.slice(0, 7).forEach((list, i) => {
      const w = 7 - i;
      const t = sum(list);
      wSum += w;
      wN += t.n * w;
      wRev += t.revenue * w;
    });
    const tomorrow = { n: wSum ? Math.round(wN / wSum) : 0, revenue: wSum ? Math.round(wRev / wSum) : 0 };
    // Best day in the last 30 days, for context.
    let best = { n: 0, revenue: 0, date: null, inWindow: false };
    if (W && !isToday && N > 1) {
      // Best day inside the chosen window.
      for (let d0 = new Date(W.start); d0 < W.end; d0.setDate(d0.getDate() + 1)) {
        const t = sum(onDay(new Date(d0)));
        if (t.revenue > best.revenue) best = { n: t.n, revenue: t.revenue, date: new Date(d0), inWindow: true };
      }
    } else {
      for (let i = 0; i <= 30; i++) {
        const d0 = new Date(todayStart);
        d0.setDate(d0.getDate() - i);
        const t = sum(onDay(d0));
        if (t.revenue > best.revenue) best = { n: t.n, revenue: t.revenue, date: d0, inWindow: false };
      }
    }
    // A running week / month / year: where it should land at this pace.
    const daysTotal = W ? Math.round((W.endFull.getTime() - W.start.getTime()) / 864e5) : N;
    const landing =
      W && W.current && !isToday && N > 0
        ? { n: Math.round((today.n / N) * daysTotal), revenue: Math.round((today.revenue / N) * daysTotal) }
        : null;
    // Hourly orders today (24 buckets) for the mini chart.
    const hours = Array.from({ length: 24 }, () => 0);
    const hoursRev = Array.from({ length: 24 }, () => 0);
    winList.forEach((o) => {
      const d = getOrderDate(o);
      if (!d) return;
      hours[d.getHours()] += 1;
      hoursRev[d.getHours()] += Number(o.revenue) || 0;
    });
    // The day before, by hour: today's chart shows its last hours too.
    const prevHours = Array.from({ length: 24 }, () => 0);
    const prevRev = Array.from({ length: 24 }, () => 0);
    past[0].forEach((o) => {
      const d = getOrderDate(o);
      prevHours[d.getHours()] += 1;
      prevRev[d.getHours()] += Number(o.revenue) || 0;
    });
    // Usual orders per hour (14-day average) for the faint "typical" marks.
    const usual = Array.from({ length: 24 }, () => 0);
    pastAll.forEach((o) => {
      const d = getOrderDate(o);
      if (d) usual[d.getHours()] += N / 14;
    });
    return {
      winList,
      today,
      yesterday,
      avgDay,
      projected,
      tomorrow,
      best,
      hours,
      hoursRev,
      prevHours,
      prevRev,
      usual,
      share,
      hourNow: now.getHours(),
      minNow: now.getMinutes(),
      isToday,
      dayStart,
      N,
      W,
      cmpStart,
      cmpEnd,
      landing,
      daysTotal,
      perDay: {
        n: today.n / N,
        revenue: today.revenue / N,
        profit: today.profit / N,
        books: today.books / N,
      },
    };
  }, [orders, tdRange, tdWindow]);

  // Cancel rate and delivery success always come from EVERY order in the
  // period — with only "real" orders they'd read 0% cancelled / 100% success.
  const overview = useMemo(() => {
    const base = summarizeOrders(anOrders);
    const all = summarizeOrders(analyticsOrdersAll.filter((o) => String(o["Order ID"] || "").trim()));
    return {
      ...base,
      cancelled: all.cancelled,
      preCancelled: all.preCancelled,
      cancelRate: all.cancelRate,
      successRate: all.successRate,
    };
  }, [anOrders, analyticsOrdersAll]);
  const prevOverview = useMemo(() => {
    const { start, end } = periodWindow;
    if (analyticsPeriod === "all" || !start || !end) return null;
    const prevStart = new Date(start);
    if (analyticsPeriod === "day") prevStart.setDate(prevStart.getDate() - 1);
    else if (analyticsPeriod === "week") prevStart.setDate(prevStart.getDate() - 7);
    else if (analyticsPeriod === "year") prevStart.setFullYear(prevStart.getFullYear() - 1);
    else prevStart.setMonth(prevStart.getMonth() - 1);
    const now = new Date();
    const elapsed = now < end ? now - start : end - start;
    const prevEnd = new Date(
      Math.min(prevStart.getTime() + elapsed, start.getTime()),
    );
    const list = orders.filter((o) => {
      if (!hasOrderId(o)) return false;
      const d = getOrderDate(o);
      return d && d >= prevStart && d < prevEnd;
    });
    // Same rule as `overview`: money from real orders, rates from every order.
    // Mixing the two made last month look bigger than it was.
    const all = summarizeOrders(list);
    return {
      ...summarizeOrders(list.filter((o) => isCountedStatus(o["Order Status"]))),
      cancelled: all.cancelled,
      preCancelled: all.preCancelled,
      cancelRate: all.cancelRate,
      successRate: all.successRate,
      label: now < end
        ? analyticsPeriod === "day" ? "vs this time yesterday" : `vs same point last ${analyticsPeriod}`
        : analyticsPeriod === "day" ? "vs the day before" : `vs previous ${analyticsPeriod}`,
    };
  }, [orders, analyticsPeriod, periodWindow]);

  // Daily series behind the KPI sparklines (period start → today), and how
  // far through the period we are vs the whole of the previous period.
  const pulseSeries = useMemo(() => {
    const now = new Date();
    let start = periodWindow.start ? new Date(periodWindow.start) : null;
    if (analyticsPeriod === "all" || !start) {
      start = new Date(now);
      start.setDate(start.getDate() - 29);
    }
    start.setHours(0, 0, 0, 0);
    const endCap = periodWindow.end && periodWindow.end < now ? periodWindow.end : now;
    const days = [];
    const idx = {};
    for (let d = new Date(start); d <= endCap && days.length < 400; d.setDate(d.getDate() + 1)) {
      idx[dayKey(d)] = days.length;
      days.push({
        label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        revenue: 0,
        orders: 0,
        cost: 0,
      });
    }
    const list = analyticsPeriod === "all" ? orders.filter(hasOrderId) : anOrders;
    list.forEach((o) => {
      const i = idx[dayKey(getOrderDate(o))];
      if (i == null) return;
      days[i].revenue += o.revenue || 0;
      days[i].orders += 1;
      days[i].cost += o.totalCost || 0;
    });
    // A year view reads better by week than by 365 tiny points.
    let pts = days;
    if (days.length > 60) {
      pts = [];
      for (let i = 0; i < days.length; i += 7) {
        const wk = days.slice(i, i + 7);
        pts.push({
          label: `wk of ${wk[0].label}`,
          revenue: wk.reduce((t, d) => t + d.revenue, 0),
          orders: wk.reduce((t, d) => t + d.orders, 0),
          cost: wk.reduce((t, d) => t + d.cost, 0),
        });
      }
    }
    // Pace: share of the period gone vs share of last period's total reached.
    let pace = null;
    const { start: ps, end: pe } = periodWindow;
    if (analyticsPeriod !== "all" && analyticsPeriod !== "day" && ps && pe && now < pe) {
      const prevStart = new Date(ps);
      if (analyticsPeriod === "week") prevStart.setDate(prevStart.getDate() - 7);
      else if (analyticsPeriod === "year") prevStart.setFullYear(prevStart.getFullYear() - 1);
      else prevStart.setMonth(prevStart.getMonth() - 1);
      const prev = orders.filter((o) => {
        if (!hasOrderId(o) || !isCountedStatus(o["Order Status"])) return false;
        const d = getOrderDate(o);
        return d && d >= prevStart && d < ps;
      });
      const msDay = 86400000;
      const totalDays = Math.max(1, Math.round((pe - ps) / msDay));
      const dayNo = Math.min(totalDays, Math.floor((now - ps) / msDay) + 1);
      pace = {
        dayNo,
        totalDays,
        timePct: Math.round((dayNo / totalDays) * 100),
        prevRev: prev.reduce((t, o) => t + (o.revenue || 0), 0),
        prevN: prev.length,
        prevLabel:
          analyticsPeriod === "month"
            ? MONTH_LABELS[prevStart.getMonth()]
            : `last ${analyticsPeriod}`,
      };
    }
    return {
      labels: pts.map((d) => d.label),
      revenue: pts.map((d) => d.revenue),
      orders: pts.map((d) => d.orders),
      profit: pts.map((d) => d.revenue - d.cost),
      cost: pts.map((d) => d.cost),
      pace,
    };
  }, [anOrders, orders, analyticsPeriod, periodWindow]);

  // 2 — Distinct customers (all-time) who currently hold wallet balance.
  const walletUsers = useMemo(() => {
    const latest = {};
    orders.forEach((o) => {
      const ph = String(o["Phone Number"] || "")
        .replace(/\D/g, "")
        .slice(-10);
      if (!ph) return;
      const wRaw = o["Wallet"] ?? o["wallet"];
      if (wRaw === "" || wRaw == null) return;
      const w = parseFloat(wRaw);
      if (isNaN(w)) return;
      const d = getOrderDate(o);
      const t = d ? d.getTime() : 0;
      if (!latest[ph] || t >= latest[ph].t) latest[ph] = { t, w };
    });
    const holders = Object.values(latest).filter((x) => x.w > 0);
    return {
      count: holders.length,
      total: holders.reduce((s, x) => s + x.w, 0),
    };
  }, [orders]);

  // Projection & run rate — extrapolate the period's pace to its full length.
  const projection = useMemo(() => {
    const now = new Date();
    const msDay = 86400000;
    const start = periodWindow.start;
    const end = periodWindow.end;
    // No bounded window (all-time / day) report the observed daily pace only.
    if (analyticsPeriod === "all" || !start || !end) {
      const activeDays = Math.max(
        1,
        new Set(anOrders.map((o) => dayKey(getOrderDate(o))).filter(Boolean))
          .size,
      );
      return {
        hasForecast: false,
        revPerDay: Math.round(overview.revenue / activeDays),
        ordPerDay: Math.round((overview.n / activeDays) * 10) / 10,
        totalDays: activeDays,
        elapsedDays: activeDays,
        daysLeft: 0,
        actualRev: overview.revenue,
        projectedRev: overview.revenue,
        projectedOrders: overview.n,
        progressPct: 100,
      };
    }
    const totalDays = Math.max(1, Math.round((end - start) / msDay));
    const complete = now >= end;
    let elapsedDays;
    if (complete) elapsedDays = totalDays;
    else if (now < start) elapsedDays = 0;
    else
      elapsedDays = Math.min(totalDays, Math.floor((now - start) / msDay) + 1);
    const eDays = Math.max(1, elapsedDays);
    const revPerDay = overview.revenue / eDays;
    const ordPerDay = overview.n / eDays;
    const daysLeft = Math.max(0, totalDays - elapsedDays);
    const hasForecast = !complete && totalDays > 1 && daysLeft > 0;
    const projectedRev = hasForecast
      ? Math.round(revPerDay * totalDays)
      : overview.revenue;
    const projectedOrders = hasForecast
      ? Math.round(ordPerDay * totalDays)
      : overview.n;
    const progressPct =
      projectedRev > 0
        ? Math.min(100, Math.round((overview.revenue / projectedRev) * 100))
        : 0;
    return {
      hasForecast,
      revPerDay: Math.round(revPerDay),
      ordPerDay: Math.round(ordPerDay * 10) / 10,
      totalDays,
      elapsedDays,
      daysLeft,
      actualRev: overview.revenue,
      projectedRev,
      projectedOrders,
      progressPct,
    };
  }, [anOrders, overview, analyticsPeriod, periodWindow]);

  // Monthly run rate — one line per month of the CURRENT year, plotted by
  // day-of-month (x = 1…31). Each point is the running cumulative order count
  // for that month through that day. Past months run to their last day; the
  // current month stops at today (blinking dot, no line beyond). Only valid IDs.
  const monthlyRunRate = useMemo(() => {
    const y = new Date().getFullYear();
    const now = new Date();
    const curMonth = now.getMonth();
    const curDay = now.getDate();
    // daily[m][day] = orders placed on that calendar day (day is 1-indexed).
    // dailyRev[m][day] = revenue collected on that day.
    const daily = Array.from({ length: 12 }, (_, m) =>
      new Array(new Date(y, m + 1, 0).getDate() + 1).fill(0),
    );
    const dailyRev = Array.from({ length: 12 }, (_, m) =>
      new Array(new Date(y, m + 1, 0).getDate() + 1).fill(0),
    );
    orders.forEach((o) => {
      if (!hasOrderId(o) || !isCountedStatus(o["Order Status"])) return;
      const d = getOrderDate(o);
      if (!d || d.getFullYear() !== y) return;
      daily[d.getMonth()][d.getDate()] += 1;
      dailyRev[d.getMonth()][d.getDate()] += o.revenue || 0;
    });
    const months = daily
      .map((arr, m) => {
        const daysInMonth = arr.length - 1;
        const lastDay =
          m < curMonth ? daysInMonth : m === curMonth ? curDay : 0;
        let run = 0;
        let runRev = 0;
        const pts = [];
        for (let day = 1; day <= lastDay; day++) {
          run += arr[day] || 0;
          runRev += dailyRev[m][day] || 0;
          pts.push({ day, value: run, rev: Math.round(runRev) });
        }
        // Forecast the rest of the CURRENT month: continue from today at the
        // recent daily run-rate (average of the last up-to-7 days). Dashed line.
        let predicted = null;
        if (m === curMonth && curDay >= 1 && curDay < daysInMonth) {
          const win = Math.min(7, curDay);
          let sumO = 0;
          let sumR = 0;
          for (let day = curDay - win + 1; day <= curDay; day++) {
            sumO += arr[day] || 0;
            sumR += dailyRev[m][day] || 0;
          }
          const rateO = sumO / win;
          const rateR = sumR / win;
          let pv = run;
          let pr = runRev;
          predicted = [{ day: curDay, value: run, rev: Math.round(runRev) }];
          for (let day = curDay + 1; day <= daysInMonth; day++) {
            pv += rateO;
            pr += rateR;
            predicted.push({
              day,
              value: Math.round(pv),
              rev: Math.round(pr),
            });
          }
        }
        const projEnd = predicted ? predicted[predicted.length - 1] : null;
        return {
          month: m,
          label: MONTH_LABELS[m],
          color: m === curMonth ? "var(--rr-now)" : m === curMonth - 1 ? "var(--rr-prev)" : "var(--rr-old)",
          pts,
          predicted,
          total: run,
          totalRev: Math.round(runRev),
          projTotal: projEnd ? projEnd.value : run,
          projTotalRev: projEnd ? projEnd.rev : Math.round(runRev),
          isCurrent: m === curMonth,
        };
      })
      .filter((mm) => mm.pts.length > 0 && mm.total > 0);
    const max = Math.max(1, ...months.map((mm) => mm.projTotal));
    const maxRev = Math.max(1, ...months.map((mm) => mm.projTotalRev));
    return { year: y, curMonth, curDay, months, max, maxRev };
  }, [orders]);

  // Run-rate insights: where this month stands against last month and the
  // best month *at the same day*, where it is heading, what it takes to set a
  // record, and short-term momentum. Follows the orders / revenue toggle.
  const runInsights = useMemo(() => {
    const { months, curDay } = monthlyRunRate;
    const isRev = runRateMetric === "revenue";
    const v = (p) => (p ? (isRev ? p.rev : p.value) : 0);
    const cur = months.find((m) => m.isCurrent);
    if (!cur) return null;
    const atDay = (m, day) => v(m.pts[Math.min(day, m.pts.length) - 1]);
    const past = months.filter((m) => !m.isCurrent);
    const prev = past.find((m) => m.month === cur.month - 1) || null;
    const best = past.reduce(
      (b, m) => (!b || (isRev ? m.totalRev : m.total) > (isRev ? b.totalRev : b.total) ? m : b),
      null,
    );
    const now = atDay(cur, curDay);
    const tot = (m) => (m ? (isRev ? m.totalRev : m.total) : 0);
    const proj = isRev ? cur.projTotalRev : cur.projTotal;
    const daysInMonth = new Date(monthlyRunRate.year, cur.month + 1, 0).getDate();
    const daysLeft = Math.max(0, daysInMonth - curDay);
    const pct = (a, b) => (b ? Math.round(((a - b) / b) * 100) : null);
    // Momentum: last 7 days vs the 7 before (orders or revenue per day).
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const sumRange = (from, to) =>
      orders.reduce((s, o) => {
        if (!hasOrderId(o)) return s;
        const d = getOrderDate(o);
        if (!d || d < from || d >= to) return s;
        return s + (isRev ? o.revenue || 0 : 1);
      }, 0);
    const day = 86400000;
    const tomorrow = new Date(today.getTime() + day);
    const last7 = sumRange(new Date(tomorrow - 7 * day), tomorrow);
    const prior7 = sumRange(new Date(tomorrow - 14 * day), new Date(tomorrow - 7 * day));
    const ytd = months.reduce((s, m) => s + tot(m), 0);
    const bestTot = tot(best);
    return {
      isRev,
      cur,
      prev,
      best,
      now,
      curDay,
      daysLeft,
      proj,
      vsPrevSameDay: prev ? pct(now, atDay(prev, curDay)) : null,
      prevSameDay: prev ? atDay(prev, curDay) : 0,
      projVsPrev: prev ? pct(proj, tot(prev)) : null,
      prevTotal: tot(prev),
      bestTotal: bestTot,
      needPerDay:
        best && daysLeft > 0 && bestTot > now ? (bestTot - now) / daysLeft : null,
      runRatePerDay: last7 / 7,
      momentum: pct(last7, prior7),
      ytd,
      avgMonth: months.length ? ytd / months.length : 0,
    };
  }, [monthlyRunRate, runRateMetric, orders]);

  // Adjust a customer's wallet by APPENDING a signed ledger row to the orders
  // sheet (phone + delta + timestamp). The balance is the SUM of every Wallet
  // entry, so a positive delta credits and a negative delta deducts — exactly
  // what the customer profile reads. Never overwrite existing rows.
  const applyWalletChange = async (
    user,
    newBalance,
    reason = "",
    directDelta = null,
    { orderId = "", keepOpen = false, at = null } = {},
  ) => {
    // Add / Deduct pass the exact signed amount to move (directDelta), so the
    // write never depends on a possibly-stale current balance (that bug made
    // deductions silently collapse to ₹0). "Set balance" still diffs against
    // the current balance to reach the target.
    let delta;
    if (directDelta != null) {
      delta = Math.round(directDelta);
    } else {
      const target = Math.max(0, Math.round(newBalance));
      const cur = Math.round(user.wallet || 0);
      delta = target - cur;
    }
    if (delta === 0) {
      setWalletModal(null);
      return false;
    }
    setWalletBusy(true);
    try {
      // Signed transaction to the Wallet tab: +delta credits, −delta deducts.
      const finalReason =
        String(reason || "").trim() ||
        (delta >= 0 ? "Manual credit by admin" : "Manual deduction by admin");
      const ok = await postWalletRow(user.phone, { amount: delta, reason: finalReason, orderId, at });
      if (!ok) throw new Error("Ledger append failed");
      invalidateCache("wallet");
      // Optimistically reflect the new balance in the Wallet map so the Users
      // tab updates immediately, then re-read the Wallet tab to confirm.
      setWalletMap((prev) => {
        const cur2 = prev[user.phone] || { balance: 0, firstCreditT: Infinity };
        const firstCreditT =
          delta > 0
            ? Math.min(cur2.firstCreditT, at ? at.getTime() : Date.now())
            : cur2.firstCreditT;
        return {
          ...prev,
          [user.phone]: {
            balance: cur2.balance + delta,
            firstCreditT,
            credits:
              delta > 0
                ? [...(cur2.credits || []), { amount: delta, reason: finalReason, orderId: String(orderId) }]
                : cur2.credits || [],
            entries: [
              ...(cur2.entries || []),
              { amount: delta, reason: finalReason, orderId: String(orderId), t: at ? at.getTime() : Date.now() },
            ],
          },
        };
      });
      if (!keepOpen) setWalletModal(null);
      setTimeout(() => fetchWalletSheet({ force: true }), 1800);
      return true;
    } catch (e) {
      console.error("Wallet update failed:", e);
      showToast("The wallet was not confirmed as saved. Check the Wallet sheet before trying again.", "error");
      return false;
    } finally {
      setWalletBusy(false);
    }
  };

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  // Edit a row IN PLACE via the Apps Script web app (no new row appended).
  // Refer & Earn payout: when an order is marked Delivered, the referred
  // friend's first delivery qualifies their referrer for ₹50 (and the friend
  // for ₹30). The server verifies delivery + a pending referral, and is
  // idempotent, so firing more than once is safe. Slight delay lets the sheet
  // write propagate before the server re-reads it.
  const fireReferralPayout = (phone, orderId) => {
    const digits = String(phone || "").replace(/\D/g, "").slice(-10);
    if (digits.length !== 10) return;
    setTimeout(() => {
      fetch("/api/referral", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "payout",
          referredPhone: digits,
          orderId: orderId || "",
        }),
        keepalive: true,
      }).catch(() => {});
    }, 3500);
  };

  // Instant browser push to the customer's devices when a status / tracking
  // write is worth telling them about. Batched (1.5 s) so a bulk Push sends
  // one request; each order+message goes out once per browser.
  const orderPushQueue = useRef(new Map());
  const orderPushTimer = useRef(null);
  const flushOrderPushes = async () => {
    const items = [...orderPushQueue.current.values()];
    orderPushQueue.current = new Map();
    if (!items.length) return;
    let code = "";
    try {
      code = localStorage.getItem(ADMIN_CODE_KEY) || "";
    } catch {}
    try {
      const r = await fetch("/api/push/order", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-admin-code": code },
        body: JSON.stringify({ items }),
      });
      const j = await r.json().catch(() => ({}));
      if (j?.ok && j.sent > 0) {
        try {
          const done = new Set(JSON.parse(localStorage.getItem("mo_push_sent") || "[]"));
          items.forEach((it) => j.orders?.includes(it.orderId) && done.add(it.key));
          localStorage.setItem("mo_push_sent", JSON.stringify([...done].slice(-2000)));
        } catch {}
        const n = j.orders?.length || 0;
        showToast(`Push notification sent to ${n} customer${n === 1 ? "" : "s"} 🔔`, "success");
      } else if (!j?.ok && j?.error) {
        console.warn("Order push:", j.error);
      }
    } catch (e) {
      console.warn("Order push failed", e);
    }
  };
  const queueOrderPush = (orderId, fields) => {
    const st = String(fields?.["Order Status"] || "").trim();
    const sid = String(fields?.["Shipping ID"] || "").trim();
    const dd = String(fields?.[DELIVERY_DATE_COL] || "").trim(); // new date + reason
    if (!st && !sid && !dd) return;
    if (st && !sid && !/ship|transit|out\s*for|deliver|dispatch/i.test(st)) return;
    const o = orders.find((x) => String(x["Order ID"]) === String(orderId));
    if (!o) return;
    const curStatus = String(o["Order Status"] || "");
    if (!st && /deliver|cancel|return|refund|rto/i.test(curStatus)) return;
    const prev = orderPushQueue.current.get(String(orderId)) || {};
    const item = {
      orderId: String(orderId),
      phone: String(o["Phone Number"] || o["Phone"] || ""),
      name: String(o["Customer Name"] || ""),
      status: st || prev.status || curStatus,
      shippingId: sid || prev.shippingId || String(o["Shipping ID"] || ""),
      deliveryDate: dd || prev.deliveryDate || "",
    };
    item.key = `${item.orderId}|${item.status.toLowerCase()}|${item.shippingId.toUpperCase()}${item.deliveryDate ? `|${item.deliveryDate}` : ""}`;
    try {
      if (JSON.parse(localStorage.getItem("mo_push_sent") || "[]").includes(item.key)) return;
    } catch {}
    orderPushQueue.current.set(item.orderId, item);
    clearTimeout(orderPushTimer.current);
    orderPushTimer.current = setTimeout(flushOrderPushes, 1500);
  };

  // Status log (this browser): every status write passes through here. The old
  // status comes from the last sheet read or our own last write, because the
  // screen is often updated before the write is sent.
  const logStatus = (orderId, to, name) => {
    const oid = String(orderId || "");
    const next = String(to || "").trim();
    if (!oid || !next) return;
    const known = sheetStatusRef.current.get(oid);
    const ord = orders.find((o) => String(o["Order ID"]) === oid);
    sheetStatusRef.current.set(oid, next);
    recordStatusChange({ oid, name: name || ord?.["Customer Name"], from: known || "", to: next });
  };
  const updateOrderRow = async (orderId, fields, holdHint = "") => {
    const body = new URLSearchParams({
      action: "update",
      orderId,
      data: JSON.stringify(fields),
    });
    invalidateCache("orders", "wallet");
      await sheetFetch(SHEET_EDIT_API_URL, {
      method: "POST",
      mode: "no-cors",
      body,
    });
    if (fields?.["Order Status"]) {
      // Newly held by India Post, from anywhere on this page: ask why.
      if (fields["Order Status"] === HOLD_STATUS && sheetStatusOf(orderId) !== HOLD_STATUS) askHoldReason(orderId, holdHint || fields["Tracking detail"]);
      logStatus(orderId, fields["Order Status"]);
      noteTrack([orderId], `Status saved: ${fields["Order Status"]}`);
    }
    queueOrderPush(orderId, fields);
    // Trigger a referral payout check when this write marks the order Delivered.
    if (/deliver/i.test(String(fields?.["Order Status"] || ""))) {
      const ord = orders.find(
        (o) => String(o["Order ID"]) === String(orderId),
      );
      fireReferralPayout(ord?.["Phone Number"] || ord?.["Phone"] || "", orderId);
      emailWalletTopUp(orderId);
    }
  };

  // Delivered + the order carried a wallet top-up → the wallet is credited now
  // (the store's /api/wallet adds it once the status reads Delivered), so tell
  // the shopper by email if they gave one. Once per order on this device.
  const emailWalletTopUp = (orderId) => {
    const oid = String(orderId);
    const ord = (ordersRef.current || orders).find((o) => String(o["Order ID"]) === oid);
    if (!ord) return;
    const amt = Math.round(parseFloat(ord["Wallet Top-up"] || 0) || 0);
    const to = String(ord["Email"] || "").trim();
    if (!(amt > 0) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return;
    if (emailSentAt(ord, "wallet_topup")) return;
    const flightKey = `${oid}|wallet_topup`;
    if (emailInFlight.current.has(flightKey)) return;
    emailInFlight.current.add(flightKey);
    const items = (ord.parsedBooks || []).map((b) => ({
      name: b.name,
      qty: Number(b.quantity) || 1,
      price: Number(b.total) || (Number(b.price) || 0) * (Number(b.quantity) || 1),
    }));
    const phone = String(ord["Phone Number"] || "").replace(/\D/g, "").slice(-10);
    sendOrderStatusEmail({
      to,
      order: orderEmailFromRow(ord, items),
      status: "Delivered",
      heading: `₹${amt} added to your TheBookX wallet 💰`,
      subheading:
        `Your order ${oid} has been delivered, so the ₹${amt} you added at checkout is now in your TheBookX wallet. ` +
        `It's applied automatically on your next order — just check out with ${phone ? `+91 ${phone}` : "the same phone number"}. Happy reading!`,
    })
      .then((ok) => {
        if (ok) {
          markEmailSent([oid], "wallet_topup");
          showToast(`Wallet ₹${amt} credited · email sent to ${to}`, "success");
        }
      })
      .finally(() => emailInFlight.current.delete(flightKey));
  };

  // Parcel updates page: status + India Post's live status for each order,
  // in small batches. Returns the order IDs that couldn't be sent.
  // event "" clears the live status, so it can't contradict a hand-picked one.
  const applyParcelStatuses = async (all) => {
    const list = (await guardCancelled(all.map((x) => ({ ...x, target: x.status }))));
    const now = new Date().toISOString();
    const failed = [];
    for (let i = 0; i < list.length; i += 8) {
      await Promise.all(
        list.slice(i, i + 8).map(async ({ oid, status, event }) => {
          const fields = { "Order Status": status, "Tracking detail": event ? `${event}||${now}` : "" };
          try {
            await updateOrderRow(oid, fields);
            patchLocalOrder(oid, { ...fields, status });
          } catch (e) {
            failed.push(oid);
            console.error("Parcel status update failed for", oid, e);
          }
        }),
      );
    }
    return failed;
  };

  const closeWeightSize = () => {
    setWsOrder(null);
    setWsInline(false);
  };
  // Most-used weights and box sides across all orders, for one-tap chips in
  // the shipment-details sheet (top 5 each; L, B, H counted separately).
  const shipPresets = useMemo(() => {
    const tally = () => new Map();
    const w = tally();
    const L = tally();
    const B = tally();
    const H = tally();
    const bump = (m, v) => v && m.set(v, (m.get(v) || 0) + 1);
    orders.forEach((o) => {
      const wt = String(o["Weight(gm)"] || "").replace(/[^\d]/g, "");
      if (wt && Number(wt) > 0) bump(w, wt);
      const dims = String(o["Sizes(Lxbxh)"] || "")
        .split(/\s*[xX×*]\s*/)
        .map((d) => String(d).replace(/[^\d.]/g, ""));
      if (dims.length === 3 && dims.every((d) => Number(d) > 0)) {
        bump(L, dims[0]);
        bump(B, dims[1]);
        bump(H, dims[2]);
      }
    });
    const top = (m) =>
      [...m.entries()]
        .sort((a, b) => b[1] - a[1] || Number(a[0]) - Number(b[0]))
        .slice(0, 5)
        .map(([v, n]) => ({ v, n }));
    return { w: top(w), L: top(L), B: top(B), H: top(H) };
  }, [orders]);


  // Status-update email templates — shown in a picker (like the WhatsApp one).
  // Picking one sends a branded email (with tracking + bill) via Resend.
  const [emailTplOrder, setEmailTplOrder] = useState(null); // order for the picker
  const [emailingOrder, setEmailingOrder] = useState(""); // template key being sent
  const emailStatusTemplates = (order) => {
    const faster = isSpeedShip(order);
    const setDate = parseDeliveryDate(order || {}); // a date we set wins
    // Dates from the order's own timestamp.
    const od = (() => {
      try {
        return typeof getOrderDate === "function" ? getOrderDate(order) : null;
      } catch {
        return null;
      }
    })();
    const addDays = (d, n) =>
      d ? new Date(d.getTime() + n * 86400000) : null;
    const fmt = (d) =>
      d
        ? d.toLocaleDateString("en-IN", {
            weekday: "short",
            day: "numeric",
            month: "short",
          })
        : "";
    // The same date as the customer's order page
    const arrival = orderArrival(order || {}, { express: faster, ...(od && { placedMs: od.getTime() }) });
    const eta = arrival.days;
    const expectedBy = setDate.ms ? fmtIstDay(setDate.ms) : arrival.by.replace(/^by /, "");
    const soon = fmt(addDays(new Date(), 1));
    const byLine = expectedBy ? ` — by around ${expectedBy}` : "";
    // COD line (keep the amount ready).
    const isCOD =
      /cash|cod|advance/i.test(String(order?.["Payment Type"] || "")) ||
      /^\s*yes/i.test(String(order?.["Advance Paid"] || ""));
    const collect =
      parseFloat(
        String(
          order?.["COD Collectible"] || order?.["Total Amount"] || "",
        ).replace(/[^\d.]/g, ""),
      ) || 0;
    const codNote =
      isCOD && collect > 0
        ? ` Please keep ₹${collect.toLocaleString("en-IN")} ready for the delivery agent (cash or UPI).`
        : "";

    const amtDue =
      parseFloat(
        String(order?.["Total Amount"] || order?.revenue || "").replace(
          /[^\d.]/g,
          "",
        ),
      ) || 0;
    return [
      ...(setDate.ms
        ? [
            {
              key: `new_date_${setDate.ms}`,
              label: `🗓️ New date · ${expectedBy}`,
              status: String(order?.["Order Status"] || "") || "Processing",
              heading: `New delivery date: ${expectedBy}`,
              subheading: `Your order needs a little more time and should now reach you by ${expectedBy}. We're sorry for the wait.${codNote}`,
            },
          ]
        : []),
      {
        key: "confirm",
        label: "✅ Confirm order",
        status: "Action needed",
        heading: "Your books are reserved — confirm to ship 📚",
        subheading:
          `Great news — we've set aside your copies${amtDue ? ` (₹${amtDue.toLocaleString("en-IN")})` : ""} and they're packed and ready to go. ` +
          `There's just one step left: your order is still unconfirmed, so we haven't dispatched it yet. ` +
          (isCOD
            ? "Simply confirm and we'll ship it on Cash on Delivery — pay only when it reaches your door. Prefer to pay now instead? You can switch to online payment from your order page. "
            : "Tap below to complete your quick payment and we'll dispatch today. Prefer Cash on Delivery? You can switch to COD from your order page. ") +
          "Popular titles sell out fast and we can only hold reserved copies for a little while before they go back on the shelf — confirm now so you don't miss out on your reads! 🧡",
      },
      {
        key: "packed",
        label: "📦 Packed",
        status: "Processing",
        heading: "Your order is packed 📦",
        subheading:
          "Your books are carefully packed, wrapped and ready to leave our shelf. They'll be handed to the courier shortly — we'll email your tracking number the moment they're on the move.",
      },
      {
        key: "about",
        label: "🚀 About to ship",
        status: "Processing",
        heading: "Shipping very soon 🚀",
        subheading:
          "Your order is at our dispatch desk and about to leave with our shipping partner. You'll get the tracking details here within a few hours so you can follow it every step of the way.",
      },
      {
        key: "shipped",
        label: "🚚 Shipped",
        status: "In Transit",
        heading: "Your order has shipped 🚚",
        subheading:
          `Your parcel has been handed to India Post and is officially on its way — ${setDate.ms ? `it should reach you by ${expectedBy}` : `it usually reaches you in ${eta}${byLine}`}. Your tracking ID is below, and your order page shows where the parcel is. If you won't be home when it arrives, please let a neighbour or family member know so it isn't missed.${codNote}`,
      },
      {
        key: "transit",
        label: "📍 In transit",
        status: "In Transit",
        heading: "On the way 📍",
        subheading:
          "Your parcel is moving through our shipping partner's network toward your city. Please keep your phone reachable — the delivery agent may call before arriving. Stepping out? Ask someone at home to receive it for you.",
      },
      {
        key: "transit_eta",
        label: setDate.ms ? `⏳ In transit · by ${expectedBy}` : `⏳ In transit · ~${eta}`,
        status: "In Transit",
        heading: "Almost there 📍",
        subheading: `Your parcel is in your region and should reach you ${setDate.ms ? `by ${expectedBy}` : `in about ${eta}${byLine}`}. Deliveries happen anytime between 8 AM and 9 PM, so please keep someone available to collect it, or let a neighbour accept it so it isn't returned.${codNote}`,
      },
      {
        key: "early",
        label: "⚡ Arriving early",
        status: "In Transit",
        heading: "Good news — arriving early! ⚡",
        subheading: `Your order is running ahead of schedule! It was expected${expectedBy ? ` by ${expectedBy}` : ""}, but it's now set to reach you${soon ? ` around ${soon}` : " soon"}. Deliveries happen anytime between 8 AM and 9 PM — please keep someone available to receive it, or let a neighbour accept it on your behalf.${codNote}`,
      },
      {
        key: "ofd",
        label: "🛵 Out for delivery",
        status: "Out for Delivery",
        heading: "Out for delivery today 🛵",
        subheading: `Your parcel is out for delivery and should arrive within a few hours. Deliveries usually happen anytime between 8 AM and 9 PM, so please keep your phone handy for the agent's call.${codNote} Not at home? Ask a family member or neighbour to collect it for you${isCOD && collect > 0 ? " — they can pay by cash or UPI" : ""}. After delivery, if any book is missing or damaged, just reply to this email — our team will reach out right away to arrange a refund or return, so you're fully covered.`,
      },
      {
        key: "delivered",
        label: "✅ Delivered + review us",
        status: "Delivered",
        heading: "Delivered ✅ — how did we do?",
        subheading:
          "Your order has been delivered — we hope the books are everything you hoped for! If you have a moment, a quick review (tap a book below) means the world to a small bookstore like ours and helps other readers discover these titles.",
        review: true,
      },
      {
        key: "review",
        label: "⭐ Review each book",
        status: "Delivered",
        heading: "Loved your books? Leave a review ⭐",
        subheading:
          "We'd love to hear what you thought! Tap any book below to share a quick review — even a line or two genuinely helps other readers find them and supports us as an independent bookstore.",
        review: true,
      },
    ];
  };
  // Which template went to which order: { [orderId]: { [tplKey]: ts } }.
  // Mirrors localStorage "mo_email_sent" so the Track buttons re-render.
  const [emailSentLog, setEmailSentLog] = useState(() => {
    if (typeof window === "undefined") return {};
    try {
      return JSON.parse(localStorage.getItem("mo_email_sent") || "{}");
    } catch {
      return {};
    }
  });
  const emailInFlight = useRef(new Set()); // "orderId|tplKey" being sent now
  const emailSentAt = (order, key) =>
    emailSentLog[String(order?.["Order ID"] || "")]?.[key] || 0;
  const markEmailSent = (oids, key) => {
    const now = Date.now();
    noteTrack(oids, `Email: ${emailStatusTemplates({}).find((t) => t.key === key)?.label || "sent"}`);
    setEmailSentLog((prev) => {
      const all = { ...prev };
      oids.forEach((oid) => {
        all[oid] = { ...(all[oid] || {}), [key]: now };
      });
      const ids = Object.keys(all);
      if (ids.length > 1500) ids.slice(0, ids.length - 1500).forEach((k) => delete all[k]);
      try {
        localStorage.setItem("mo_email_sent", JSON.stringify(all));
      } catch {}
      return all;
    });
  };
  const sendStatusEmailTemplate = async (order, tpl, { once = false } = {}) => {
    const to = String(order["Email"] || "").trim();
    if (!to) {
      showToast("No email on this order.", "error");
      return;
    }
    const oidKey = String(order["Order ID"] || "");
    const flightKey = `${oidKey}|${tpl.key}`;
    // A double tap fires before React re-renders the disabled button.
    if (emailInFlight.current.has(flightKey)) return;
    if (once && emailSentAt(order, tpl.key)) {
      showToast(`“${tpl.label}” was already emailed to ${to}.`, "error");
      return;
    }
    emailInFlight.current.add(flightKey);
    const items = (order.parsedBooks || []).map((b) => ({
      name: b.name,
      qty: Number(b.quantity) || 1,
      price:
        Number(b.total) || (Number(b.price) || 0) * (Number(b.quantity) || 1),
    }));
    const tracking = String(
      order.shippingId || order["Shipping ID"] || "",
    ).trim();
    setEmailingOrder(tpl.key);
    try {
      const ok = await sendOrderStatusEmail({
        to,
        order: orderEmailFromRow(order, items),
        status: tpl.status,
        tracking,
        heading: tpl.heading,
        subheading: tpl.subheading,
        reviewBooks: tpl.review ? reviewBooksFor(items) : undefined,
      });
      showToast(
        ok ? `“${tpl.label}” email sent to ${to} ✓` : "Couldn't send — try again.",
        ok ? "success" : "error",
      );
      if (ok) {
        // Remember what went to this order (shown as "Sent …" in the sheet).
        markEmailSent([oidKey], tpl.key);
        setEmailTplOrder(null);
      }
    } finally {
      emailInFlight.current.delete(flightKey);
      setEmailingOrder("");
    }
  };

  // Bulk: send one template to every selected order (or all) that has an email.
  const [emailBulkOpen, setEmailBulkOpen] = useState(false);
  // Label download picker (downloaded / not downloaded, see LabelPickSheet).
  const [labelPick, setLabelPick] = useState(null);
  // Optional explicit order list (Dispatch passes its selected queue orders);
  // null → the Orders tab's selection, or every visible order.
  const [emailBulkScope, setEmailBulkScope] = useState(null);
  const [bulkEmailProgress, setBulkEmailProgress] = useState(null); // {done,total}
  const emailBulkOrders = () =>
    (
      emailBulkScope ||
      (selectedIds.length
        ? filteredOrders.filter((o) => selectedIds.includes(o["Order ID"]))
        : filteredOrders)
    ).filter((o) => String(o["Email"] || "").trim());
  const sendBulkStatusEmail = async (tpl) => {
    const scope = emailBulkOrders();
    if (!scope.length) {
      showToast("No selected orders have an email.", "error");
      return;
    }
    setBulkEmailProgress({ done: 0, total: scope.length });
    let ok = 0;
    const CH = 5;
    for (let i = 0; i < scope.length; i += CH) {
      const batch = scope.slice(i, i + CH);
      // eslint-disable-next-line no-await-in-loop
      const res = await Promise.all(
        batch.map((order) => {
          const items = (order.parsedBooks || []).map((b) => ({
            name: b.name,
            qty: Number(b.quantity) || 1,
            price:
              Number(b.total) ||
              (Number(b.price) || 0) * (Number(b.quantity) || 1),
          }));
          const tracking = String(
            order.shippingId || order["Shipping ID"] || "",
          ).trim();
          return sendOrderStatusEmail({
            to: String(order["Email"]).trim(),
            order: orderEmailFromRow(order, items),
            status: tpl.status,
            tracking,
            heading: tpl.heading,
            subheading: tpl.subheading,
            reviewBooks: tpl.review ? reviewBooksFor(items) : undefined,
          }).catch(() => false);
        }),
      );
      ok += res.filter(Boolean).length;
      setBulkEmailProgress({
        done: Math.min(scope.length, i + CH),
        total: scope.length,
      });
    }
    setBulkEmailProgress(null);
    setEmailBulkOpen(false);
    setEmailBulkScope(null);
    showToast(
      `Sent “${tpl.label}” to ${ok}/${scope.length} customer(s) ✓`,
      ok ? "success" : "error",
    );
  };

  // Track tab: email the chosen template to EVERY tracked (pasted & matched)
  // order that carries an email address — actually sent via the branded API,
  // the same template set used by the per-row email picker.
  const sendBulkTrackEmail = async (rows) => {
    const tplKey = trackEmailBulkKey;
    if (trackEmailBulkProgress) return; // already sending
    const withMail = rows.filter((r) => String(r["Email"] || "").trim());
    if (!withMail.length) {
      showToast("No tracked orders have an email.", "error");
      return;
    }
    // Never email the same template to an order twice.
    const scope = withMail.filter((r) => !emailSentAt(r, tplKey));
    if (!scope.length) {
      showToast("Already emailed all tracked orders with this template.", "error");
      return;
    }
    const label = emailStatusTemplates({}).find((t) => t.key === tplKey)?.label || "update";
    if (!(await ask({ title: `Email ${scope.length} customer${scope.length === 1 ? "" : "s"}?`, body: `Each gets the "${label}" email.`, yes: "Send emails" }))) return;
    setTrackEmailBulkProgress({ done: 0, total: scope.length });
    let ok = 0;
    const CH = 5;
    for (let i = 0; i < scope.length; i += CH) {
      const batch = scope.slice(i, i + CH);
      // eslint-disable-next-line no-await-in-loop
      const res = await Promise.all(
        batch.map((row) => {
          const tpl = emailStatusTemplates(row).find((t) => t.key === tplKey);
          if (!tpl) return Promise.resolve(false);
          const items = (row.parsedBooks || []).map((b) => ({
            name: b.name,
            qty: Number(b.quantity) || 1,
            price:
              Number(b.total) ||
              (Number(b.price) || 0) * (Number(b.quantity) || 1),
          }));
          const tracking = String(
            row.shippingId || row["Shipping ID"] || "",
          ).trim();
          return sendOrderStatusEmail({
            to: String(row["Email"]).trim(),
            order: orderEmailFromRow(row, items),
            status: tpl.status,
            tracking,
            heading: tpl.heading,
            subheading: tpl.subheading,
            reviewBooks: tpl.review ? reviewBooksFor(items) : undefined,
          })
            .then((r) => (r ? String(row["Order ID"] || "") : false))
            .catch(() => false);
        }),
      );
      const okIds = res.filter(Boolean);
      if (okIds.length) markEmailSent(okIds, tplKey);
      ok += okIds.length;
      setTrackEmailBulkProgress({
        done: Math.min(scope.length, i + CH),
        total: scope.length,
      });
    }
    setTrackEmailBulkProgress(null);
    const tplLabel =
      emailStatusTemplates({}).find((t) => t.key === tplKey)?.label || "email";
    showToast(
      `Sent “${tplLabel}” to ${ok}/${scope.length} tracked order(s) ✓` +
        (withMail.length > scope.length
          ? ` · skipped ${withMail.length - scope.length} already sent`
          : ""),
      ok ? "success" : "error",
    );
  };
  // Inline weight & size (Dispatch cards): saved locally + queued for the
  // shipment bar's push, exactly like the Parcel sheet does.
  const queueShipSize = (order, w, sizes) => {
    const oid = order["Order ID"];
    const curW = String(order["Weight(gm)"] || "").replace(/[^\d]/g, "");
    const curS = String(order["Sizes(Lxbxh)"] || "").trim();
    if (w === curW && sizes === curS) return;
    patchLocalOrder(oid, { "Weight(gm)": w, "Sizes(Lxbxh)": sizes });
    setPendingShip((p) => ({
      ...p,
      [oid]: { "Weight(gm)": w, "Sizes(Lxbxh)": sizes },
    }));
  };
  // Dispatch-card parcel state (weight, size with 22×16×(2×books) default,
  // tracking) — shared by each card's Save and the queue's "Save all".
  const parcelStateOf = (order) => {
    const oid = order["Order ID"];
    const w = String(order["Weight(gm)"] || "").replace(/[^\d]/g, "");
    const savedS = String(order["Sizes(Lxbxh)"] || "").trim();
    const trk = String(order.shippingId || order["Shipping ID"] || "").trim();
    const saved = savedS.split(/[xX×*]/).map((x) => x.replace(/[^\d]/g, ""));
    const hasSaved = saved.length === 3 && saved.every(Boolean);
    const books = (order.parsedBooks || []).reduce(
      (n, b) => n + (Number(b.quantity) || 1),
      0,
    );
    const base = {
      w,
      l: hasSaved ? saved[0] : "22",
      b: hasSaved ? saved[1] : "16",
      h: hasSaved ? saved[2] : String(Math.max(1, books) * 2),
    };
    const d = { ...base, ...(parcelDrafts[oid] || {}) };
    const t = String(trackDrafts[oid] ?? trk);
    const sizes = [d.l, d.b, d.h].every(Boolean) ? `${d.l}x${d.b}x${d.h}` : "";
    const dirty = d.w !== w || sizes !== savedS || t.trim() !== trk;
    return { oid, w, trk, d, t, sizes, dirty, saveable: dirty && !!d.w };
  };
  // Save one parcel to the sheet right now (weight, size, tracking) — used by
  // the Dispatch queue when a tracking ID is scanned / typed, so nothing waits
  // for Push. A new tracking ID also marks the order booked and (if "email on
  // push" is on) sends the "on its way" email once.
  // Dispatch mode: keep weight / size / tracking on this phone only (the same
  // local queue the Push bar uses). Nothing reaches the sheet until Push.
  const queueParcelLocal = (order, trackingOverride) => {
    const oid = String(order?.["Order ID"] || "");
    if (!oid) return false;
    const st = parcelStateOf(order);
    const tid = String(trackingOverride ?? st.t ?? "").trim().toUpperCase();
    if (!st.d.w && !tid) return false;
    if (st.d.w) queueShipSize(order, st.d.w, st.sizes);
    if (tid && tid !== String(st.trk || "").toUpperCase()) queueTracking(order, tid);
    setParcelDrafts((p) => {
      if (!(oid in p)) return p;
      const n = { ...p };
      delete n[oid];
      return n;
    });
    if (tid) markOrderBooked(oid, tid);
    showToast(`${String(order["Customer Name"] || oid).trim()}${tid ? ` · ${tid}` : ""} saved on this phone`, "success");
    return true;
  };
  const commitParcel = (order, st = parcelStateOf(order)) => {
    queueShipSize(order, st.d.w || "", st.sizes);
    const nt = st.t.trim();
    if (nt && nt !== st.trk) queueTracking(order, nt);
    setParcelDrafts((p) => {
      const n = { ...p };
      delete n[st.oid];
      return n;
    });
  };
  const saveWeightSize = async () => {
    if (!wsOrder) return;
    const oid = wsOrder["Order ID"];
    const w = String(wsWeight).replace(/[^\d]/g, "");
    const dims = [wsL, wsB, wsH].map((s) => String(s).replace(/[^\d]/g, ""));
    // Only store sizes when all three dimensions are present.
    const sizes = dims.every((d) => d) ? dims.join("x") : "";
    // Tracking id entered/scanned on this same sheet (queued for push).
    const trk = String(trackDrafts[oid] || "").trim();
    const curTrk = String(
      wsOrder.shippingId || wsOrder["Shipping ID"] || "",
    ).trim();
    // Saved locally (card updates instantly) and queued — the shipment bar
    // pushes every queued edit to the sheet in one go.
    const curW = String(wsOrder["Weight(gm)"] || "").replace(/[^\d]/g, "");
    const curS = String(wsOrder["Sizes(Lxbxh)"] || "").trim();
    if (w !== curW || sizes !== curS || pendingShip[oid]) {
      patchLocalOrder(oid, { "Weight(gm)": w, "Sizes(Lxbxh)": sizes });
      setPendingShip((p) => ({
        ...p,
        [oid]: { "Weight(gm)": w, "Sizes(Lxbxh)": sizes },
      }));
    }
    if (trk && trk !== curTrk) queueTracking(wsOrder, trk);
    setWsOrder(null);
    showToast("Saved · push to the sheet when you're done", "success");
  };

  // ── Replace-a-book: swap one order line for a catalogue title ──
  const serializeBooksList = (lines) =>
    lines
      .map(
        (b, i) =>
          `${i + 1}. ${b.name} | Qty: ${b.quantity} | ₹${b.price} each | Total: ₹${b.total}`,
      )
      .join("\n");
  const openReplaceBook = (order) => {
    setRbOrder(order);
    setRbLineIdx(0);
    setRbQuery("");
    setRbPick(null);
    setRbRecompute(false);
    resetBookSheet(order);
  };
  const closeReplaceBook = () => {
    setRbOrder(null);
    setRbPick(null);
    setRbQuery("");
  };
  // Economics for the pending swap (nulls until an order + replacement chosen).
  const rbCompute = () => {
    if (!rbOrder) return null;
    const lines =
      rbOrder.parsedBooks || parseBooksList(rbOrder["Books List"]) || [];
    const oldLine = lines[rbLineIdx];
    if (!oldLine) return null;
    const oldTotalPaid =
      Number(rbOrder["Total Amount"]) || Number(rbOrder.revenue) || 0;
    const qty = Number(oldLine.quantity) || 1;
    const newUnit = rbPick
      ? bkEdits.price !== undefined && bkEdits.price !== ""
        ? Math.max(0, Math.round(Number(bkEdits.price) || 0))
        : Math.round(Number(rbPick.discountedPrice ?? rbPick.price ?? 0))
      : oldLine.price;
    const adjust = Math.round(Number(bkEdits.adjust) || 0);
    const newLineTotal = newUnit * qty;
    const newLines = lines.map((b, i) =>
      i === rbLineIdx && rbPick
        ? { name: rbPick.name, quantity: qty, price: newUnit, total: newLineTotal }
        : b,
    );
    const newSubtotal = newLines.reduce((s, b) => s + (b.total || 0), 0);
    let newTotal;
    let rbDelivery = null;
    let rbGift = 0;
    let rbPack = 0;
    if (rbRecompute) {
      // Re-tier delivery on the new subtotal; keep gift/COD fees as recorded.
      const giftFee = parseFloat(rbOrder["Gift Wrap Charge"]) || 0;
      const isFaster = /faster|express/i.test(rbOrder["Delivery Type"] || "");
      const autoDel = orderDeliveryCharge(newSubtotal, isFaster, false, paidOfferDelivery(rbOrder));
      const delivery =
        bkEdits.delivery !== undefined && bkEdits.delivery !== ""
          ? Math.max(0, Math.round(Number(bkEdits.delivery) || 0))
          : autoDel;
      const packFee = safePackOf(rbOrder).fee;
      newTotal = newSubtotal + delivery + giftFee + packFee;
      rbDelivery = delivery;
      rbGift = giftFee;
      rbPack = packFee;
    } else {
      // Price-difference only — keep everything else exactly as it was.
      newTotal = oldTotalPaid + (newLineTotal - (oldLine.total || 0));
    }
    newTotal = Math.max(0, Math.round(newTotal + adjust));
    const delta = newTotal - oldTotalPaid;
    const isCOD = /cash|cod/i.test(rbOrder["Payment Type"] || "");
    return {
      lines,
      newLines,
      oldLine,
      oldName: oldLine.name,
      newName: rbPick?.name || "",
      oldTotalPaid,
      newTotal,
      delta,
      isCOD,
      qty,
      newUnit,
      newLineTotal,
      newSubtotal,
      adjust,
      delivery: rbDelivery,
      giftFee: rbGift,
      packFee: rbPack,
      packOn: safePackOf(rbOrder).on,
    };
  };
  // ── Add / Replace a book: shared settlement ─────────────────────────────
  // Who pays the difference: the wallet first (when ticked), then the rest
  // online or as cash on delivery. A smaller prepaid total refunds the
  // difference to the wallet. Every wallet move is a Wallet-tab row.
  const resetBookSheet = (order) => {
    setBkEdits({});
    setBkUseWallet(true);
    setBkShowAll(false);
    setBkLimit(15);
    const ph = String(order?.["Phone Number"] || "").replace(/\D/g, "").slice(-10);
    const cached = walletMap[ph]?.balance;
    setBkWallet({ phone: ph, bal: Number.isFinite(cached) ? Math.max(0, Math.round(cached)) : null });
    if (ph.length === 10)
      fetchWalletBalance(ph)
        .then((b) =>
          setBkWallet((w) => (w.phone === ph ? { phone: ph, bal: Math.max(0, Math.round(Number(b) || 0)) } : w)),
        )
        .catch(() => {});
  };
  const bkNum = (order, k) => {
    const v = parseFloat(String(order?.[k] ?? "").replace(/[^\d.-]/g, ""));
    return Number.isFinite(v) ? v : 0;
  };
  const settleOf = (order, newTotal) => {
    const isCOD = /cash|cod/i.test(order?.["Payment Type"] || "");
    const advPaid = /^\s*yes/i.test(String(order?.["Advance Paid"] || ""));
    const oldTotal = bkNum(order, "Total Amount") || Number(order?.revenue) || 0;
    // Money already received: the whole order if prepaid, else the advance.
    const paid = isCOD ? (advPaid ? bkNum(order, "Advance Amount") || 99 : 0) : oldTotal;
    const extra = Math.round(newTotal - paid);
    const bal = bkWallet.bal;
    // The wallet only covers what this change adds, not the whole COD amount.
    const increase = Math.max(0, Math.min(extra, Math.round(newTotal - oldTotal)));
    const walletUse = bkUseWallet && increase > 0 && bal > 0 ? Math.min(bal, increase) : 0;
    const remaining = Math.max(0, extra - walletUse);
    const refund = !isCOD && extra < 0 ? -extra : 0;
    return { isCOD, paid, oldTotal, extra, increase, bal, walletUse, remaining, refund, payable: Math.max(0, newTotal - walletUse) };
  };
  const payLinkFor = (order) => goOrder(order?.["Order ID"], order?.["Phone Number"], { pay: true });
  // mode: "online" | "cod" | "none". what: short reason for the Wallet tab.
  const applyBookSettle = async ({ order, newTotal, bookFields, localPatch, mode, what, lead }) => {
    const st = settleOf(order, newTotal);
    const oid = String(order["Order ID"]);
    const ph = String(order["Phone Number"] || "").replace(/\D/g, "").slice(-10);
    const fields = { ...bookFields, "Total Amount": String(Math.round(st.payable)) };
    if (st.walletUse > 0) fields["Wallet Applied"] = String(Math.round(bkNum(order, "Wallet Applied") + st.walletUse));
    if (st.isCOD) fields["COD Collectible"] = String(st.remaining);
    else if (st.remaining > 0)
      Object.assign(fields, {
        "Payment Type": `COD · ₹${Math.round(st.paid)} advance`,
        "Advance Paid": "Yes",
        "Advance Amount": String(Math.round(st.paid)),
        "COD Collectible": String(st.remaining),
      });
    patchLocalOrder(oid, { ...fields, ...localPatch, revenue: st.payable });
    await updateOrderRow(oid, fields);
    const bump = (d) =>
      setWalletMap((prev) => {
        const cur = prev[ph] || { balance: 0, firstCreditT: Infinity };
        return { ...prev, [ph]: { ...cur, balance: (cur.balance || 0) + d } };
      });
    if (st.walletUse > 0) {
      await appendWalletTx(ph, {
        amount: -st.walletUse,
        type: "Debit",
        reason: `${what} · ₹${st.walletUse} used for the extra on order ${oid}`,
        orderId: oid,
      });
      bump(-st.walletUse);
    }
    if (st.refund > 0) {
      await creditWalletReward(ph, st.refund, oid, `${what} · ₹${st.refund} price difference refunded`);
      bump(st.refund);
    }
    const first =
      String(order["Customer Name"] || "").replace(/\(unconfirmed\)/i, "").trim().split(/\s+/)[0] || "there";
    const link = payLinkFor(order);
    const parts = [`Hi ${first}, ${lead} New total: ₹${Math.round(newTotal)}.`];
    if (st.walletUse > 0) parts.push(`₹${st.walletUse} was paid from your TheBookX wallet 💰.`);
    if (st.refund > 0) parts.push(`It's ₹${st.refund} less, so we've added ₹${st.refund} to your TheBookX wallet 🎁 Use it on your next order.`);
    if (st.remaining > 0 && !st.isCOD)
      parts.push(
        mode === "online"
          ? `Please pay the remaining ₹${st.remaining} online here: ${link} 🙏 (or it'll be collected as cash on delivery.)`
          : `The remaining ₹${st.remaining} will be collected as cash on delivery. Prefer to pay online? ${link} 🙏`,
      );
    if (st.isCOD && st.remaining > 0 && (st.walletUse > 0 || mode !== "none"))
      parts.push(`₹${st.remaining} to pay at delivery (cash or UPI).`);
    if (st.walletUse > 0 || st.refund > 0 || (st.remaining > 0 && !st.isCOD)) openWhatsApp(order["Phone Number"], `${parts.join(" ")} Happy reading! 📚`);
    showToast(
      `Order updated · ₹${Math.round(newTotal)}` +
        (st.walletUse ? ` · ₹${st.walletUse} from wallet` : "") +
        (st.refund ? ` · ₹${st.refund} to wallet` : "") +
        (st.remaining ? ` · ₹${st.remaining} to collect` : ""),
      "success",
    );
    setTimeout(fetchOrders, 1300);
    setTimeout(() => fetchWalletSheet({ force: true }), 1800);
  };
  const applyReplace = async (mode = "none") => {
    const c = rbCompute();
    if (!c || !rbPick) return;
    setRbBusy(true);
    try {
      await applyBookSettle({
        order: rbOrder,
        newTotal: c.newTotal,
        bookFields: {
          "Books List": serializeBooksList(c.newLines),
          ...(rbRecompute ? { Subtotal: String(c.newSubtotal), "Delivery Charge": String(c.delivery ?? 0) } : {}),
        },
        localPatch: { parsedBooks: c.newLines },
        mode,
        what: "Book replaced",
        lead: `we replaced "${c.oldName}" with "${c.newName}" in your order ${rbOrder["Order ID"]}.`,
      });
      closeReplaceBook();
    } catch (e) {
      console.error("Replace failed:", e);
      showToast("Couldn't update the order. Try again.", "error");
    } finally {
      setRbBusy(false);
    }
  };

  // ── Add a book to an existing order ──────────────────────────────────────
  const openAddBook = (order) => {
    setAbOrder(order);
    setAbQuery("");
    setAbPick(null);
    setAbQty(1);
    setAbRecalc(true);
    resetBookSheet(order);
  };
  const closeAddBook = () => {
    setAbOrder(null);
    setAbPick(null);
    setAbQuery("");
    setAbQty(1);
  };
  // Recompute the whole bill the way checkout does once the new book is added:
  // subtotal from the full cart, delivery re-tiered on the new subtotal, and the
  // already-recorded gift / bookmark / COD fees + offer / coupon / wallet kept.
  const abCompute = () => {
    if (!abOrder) return null;
    const lines =
      abOrder.parsedBooks || parseBooksList(abOrder["Books List"]) || [];
    const oldTotalPaid =
      Number(abOrder["Total Amount"]) || Number(abOrder.revenue) || 0;
    const qty = Math.max(1, Number(abQty) || 1);
    const ed = (k) => (bkEdits[k] !== undefined && bkEdits[k] !== "" ? Math.round(Number(bkEdits[k]) || 0) : null);
    const catUnit = abPick
      ? Math.round(Number(abPick.discountedPrice ?? abPick.price ?? 0))
      : 0;
    const unit = abPick ? Math.max(0, ed("price") ?? catUnit) : 0;
    const addLineTotal = unit * qty;
    // Merge into an existing identical line, else append a new one.
    let newLines = lines;
    if (abPick) {
      const idx = lines.findIndex(
        (b) =>
          String(b.name || "").toLowerCase() ===
          String(abPick.name || "").toLowerCase(),
      );
      if (idx >= 0) {
        newLines = lines.map((b, i) => {
          if (i !== idx) return b;
          const nq = (Number(b.quantity) || 1) + qty;
          const total = (Number(b.total) || 0) + addLineTotal;
          return { ...b, quantity: nq, price: Math.round(total / nq), total };
        });
      } else {
        newLines = [
          ...lines,
          { name: abPick.name, quantity: qty, price: unit, total: addLineTotal },
        ];
      }
    }
    const newSubtotal = newLines.reduce((s, b) => s + (b.total || 0), 0);
    const num = (k) => bkNum(abOrder, k);
    const giftFee = num("Gift Wrap Charge");
    const bookmarkFee = num("Bookmark Charge");
    const pack = safePackOf(abOrder);
    const packFee = pack.fee;
    const codFee = num("COD Fee");
    const quickReadsTotal = num("QuickReads Total");
    const offerDiscount = Math.max(0, ed("offer") ?? num("Offer Discount"));
    const couponDiscount = Math.max(0, ed("coupon") ?? num("Coupon Discount"));
    const walletApplied = num("Wallet Applied");
    const isFaster = /faster|express/i.test(abOrder["Delivery Type"] || "");
    const autoDelivery = orderDeliveryCharge(newSubtotal, isFaster, false, paidOfferDelivery(abOrder));
    const delivery = Math.max(0, ed("delivery") ?? autoDelivery);
    const freeDelivery = delivery === 0;
    const adjust = ed("adjust") ?? 0;
    const isCOD = /cash|cod/i.test(abOrder["Payment Type"] || "");
    const advancePaid = /^\s*yes/i.test(String(abOrder["Advance Paid"] || ""));
    const oldMrp = num("Total MRP");
    const addMrpUnit = Math.round(
      Number(abPick?.originalPrice ?? abPick?.price ?? unit) || 0,
    );
    const newMrp = oldMrp > 0 && abPick ? oldMrp + addMrpUnit * qty : oldMrp;
    const itemDiscount = newMrp > 0 ? Math.max(0, newMrp - newSubtotal) : 0;

    // Recalculate = the full checkout bill on the new cart. Off = keep the
    // order's bill as it was and only add the book's price.
    let newTotal = abRecalc
      ? newSubtotal +
        delivery +
        giftFee +
        bookmarkFee +
        packFee +
        codFee +
        quickReadsTotal -
        offerDiscount -
        couponDiscount -
        walletApplied
      : oldTotalPaid + addLineTotal;
    newTotal = Math.max(0, Math.round(newTotal + adjust));
    const delta = newTotal - oldTotalPaid;
    return {
      lines,
      newLines,
      oldTotalPaid,
      newSubtotal,
      newMrp,
      itemDiscount,
      delivery,
      autoDelivery,
      freeDelivery,
      giftFee,
      bookmarkFee,
      packFee,
      packOn: pack.on,
      codFee,
      quickReadsTotal,
      offerDiscount,
      couponDiscount,
      walletApplied,
      adjust,
      newTotal,
      delta,
      isCOD,
      advancePaid,
      qty,
      addName: abPick?.name || "",
      addUnit: unit,
      catUnit,
      addLineTotal,
    };
  };
  const applyAddBook = async (mode = "none") => {
    const c = abCompute();
    if (!c || !abPick) return;
    setAbBusy(true);
    try {
      await applyBookSettle({
        order: abOrder,
        newTotal: c.newTotal,
        bookFields: {
          "Books List": serializeBooksList(c.newLines),
          Subtotal: String(c.newSubtotal),
          ...(abRecalc
            ? {
                "Delivery Charge": String(c.delivery),
                "Coupon Discount": String(c.couponDiscount),
                "Offer Discount": String(c.offerDiscount),
                ...(c.newMrp > 0 ? { "Total MRP": String(c.newMrp), "Item Discount": String(c.itemDiscount) } : {}),
              }
            : {}),
        },
        localPatch: { parsedBooks: c.newLines },
        mode,
        what: "Book added",
        lead: `we added "${c.addName}"${c.qty > 1 ? ` ×${c.qty}` : ""} to your order ${abOrder["Order ID"]}.`,
      });
      closeAddBook();
    } catch (e) {
      console.error("Add book failed:", e);
      showToast("Couldn't update the order. Try again.", "error");
    } finally {
      setAbBusy(false);
    }
  };


  // ── Shared pieces of the Add / Replace sheets ───────────────────────────
  const bkSet = (k, v) => setBkEdits((e) => ({ ...e, [k]: v }));
  const bkFilter = (q) => {
    const t = q.trim().toLowerCase();
    return t ? ALL_BOOKS.filter((b) => String(b.name || "").toLowerCase().includes(t)) : [];
  };
  // Load 15 more results when the body is scrolled near its end.
  const bkOnScroll = (e) => {
    const el = e.currentTarget;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 120) setBkLimit((n) => n + 15);
  };
  const bkLines = (lines, { pickIdx, onPick } = {}) => {
    const LIM = 4;
    // Keep the picked line visible even when the list is collapsed.
    const shown = bkShowAll || lines.length <= LIM ? lines.map((b, i) => [b, i]) : lines.map((b, i) => [b, i]).filter(([, i]) => i < LIM || i === pickIdx);
    return (
      <div className="mo-rb-lines">
        {shown.map(([b, i]) => {
          const inner = (
            <>
              <span className="mo-rb-line-name">{b.name}</span>
              <span className="mo-rb-line-meta">×{b.quantity} · ₹{b.total}</span>
            </>
          );
          return onPick ? (
            <button key={i} type="button" className={`mo-rb-line${pickIdx === i ? " on" : ""}`} onClick={() => onPick(i)}>
              {inner}
            </button>
          ) : (
            <div key={i} className="mo-rb-line" aria-disabled>
              {inner}
            </div>
          );
        })}
        {lines.length > LIM && (
          <button type="button" className="mo-rb-more" onClick={() => setBkShowAll((v) => !v)}>
            {bkShowAll ? "Show less" : `Show all ${lines.length} books`}
          </button>
        )}
      </div>
    );
  };
  const bkResults = (results, onPick) =>
    results.length > 0 && (
      <div className="mo-rb-results">
        <div className="mo-rb-results-count">
          {results.length} match{results.length === 1 ? "" : "es"}
        </div>
        {results.slice(0, bkLimit).map((b) => (
          <button key={b.id || b.name} type="button" className="mo-rb-result" onClick={() => onPick(b)}>
            <span className="mo-rb-result-name">{b.name}</span>
            <span className="mo-rb-result-price">₹{Math.round(b.discountedPrice ?? b.price ?? 0)}</span>
          </button>
        ))}
        {results.length > bkLimit && (
          <button type="button" className="mo-rb-more" onClick={() => setBkLimit((n) => n + 15)}>
            Show more ({results.length - bkLimit} left)
          </button>
        )}
      </div>
    );
  // One editable bill line: label + ₹ input (blank = the automatic value).
  const bkField = (k, label, auto, { sign = "", hint } = {}) => (
    <label className="mo-rb-edit" key={k}>
      <span>
        {label}
        {hint && <em>{hint}</em>}
      </span>
      <span className="mo-rb-edit-in">
        {sign && <i>{sign}</i>}₹
        <input
          type="number"
          inputMode="numeric"
          value={bkEdits[k] ?? ""}
          placeholder={String(auto ?? 0)}
          onChange={(e) => bkSet(k, e.target.value)}
        />
      </span>
    </label>
  );
  // Settlement: wallet, already paid, what's left to collect or refund.
  const bkSettle = (order, newTotal) => {
    const st = settleOf(order, newTotal);
    return (
      <div className="mo-rb-settle">
        <div className="mo-rb-prow">
          <span>{st.isCOD ? (st.paid > 0 ? "Advance already paid" : "Paid so far") : "Already paid"}</span>
          <span>₹{Math.round(st.paid)}</span>
        </div>
        {st.increase > 0 && (bkWallet.bal ?? 0) > 0 && (
          <label className="mo-rb-wallet">
            <input type="checkbox" checked={bkUseWallet} onChange={(e) => setBkUseWallet(e.target.checked)} />
            <Wallet size={15} />
            <span>
              Use wallet balance
              <em>₹{bkWallet.bal} available{bkUseWallet && st.walletUse ? ` · ₹${bkWallet.bal - st.walletUse} left after` : ""}</em>
            </span>
            {bkUseWallet && st.walletUse > 0 && <b>−₹{st.walletUse}</b>}
          </label>
        )}
        {bkWallet.bal === null && bkWallet.phone.length === 10 && st.increase > 0 && (
          <div className="mo-rb-note">
            <Loader2 size={12} className="mo-spin" /> Checking wallet balance…
          </div>
        )}
        <div className={`mo-rb-prow mo-rb-delta ${st.refund > 0 ? "down" : st.remaining > 0 ? "up" : ""}`}>
          <span>
            {st.refund > 0
              ? "Refund to wallet"
              : st.remaining > 0
                ? st.isCOD
                  ? "Collect at delivery"
                  : "Balance due"
                : "Nothing to collect"}
          </span>
          <span>₹{st.refund > 0 ? st.refund : st.remaining}</span>
        </div>
      </div>
    );
  };
  const bkActions = ({ order, newTotal, busy, ready, onApply, onCancel }) => {
    const spin = <Loader2 size={15} className="mo-spin" />;
    if (!ready)
      return (
        <>
          <button type="button" className="mo-ws-cancel" onClick={onCancel}>Cancel</button>
          <button type="button" className="mo-ws-save" disabled>Pick a book</button>
        </>
      );
    const st = settleOf(order, newTotal);
    return (
      <>
        <button type="button" className="mo-ws-cancel" onClick={onCancel} disabled={busy}>Cancel</button>
        {!st.isCOD && st.remaining > 0 ? (
          <div className="mo-rb-costlier-btns">
            <button type="button" className="mo-rb-online-btn" onClick={() => onApply("online")} disabled={busy}>
              <ExternalLink size={14} /> Pay online
            </button>
            <button type="button" className="mo-ws-save" onClick={() => onApply("cod")} disabled={busy}>
              {busy ? spin : <Truck size={15} />} Add as COD
            </button>
          </div>
        ) : (
          <button type="button" className="mo-ws-save" onClick={() => onApply("none")} disabled={busy}>
            {busy ? spin : st.refund > 0 ? <Wallet size={15} /> : <Check size={15} />}
            {st.refund > 0
              ? `Update & refund ₹${st.refund}`
              : st.isCOD && st.remaining > 0
                ? `Update · collect ₹${st.remaining}`
                : "Update order"}
          </button>
        )}
      </>
    );
  };

  // ── Remove a book from an existing order ─────────────────────────────────
  const openRemoveBook = (order) => {
    setRmOrder(order);
    setRmLineIdx(-1);
  };
  const closeRemoveBook = () => {
    setRmOrder(null);
    setRmLineIdx(-1);
  };
  // Recompute the whole bill the way checkout does once the line is removed:
  // subtotal from the remaining cart, delivery re-tiered, recorded gift /
  // bookmark / COD fees + offer / coupon / wallet kept.
  const rmCompute = () => {
    if (!rmOrder) return null;
    const lines =
      rmOrder.parsedBooks || parseBooksList(rmOrder["Books List"]) || [];
    const oldTotalPaid =
      Number(rmOrder["Total Amount"]) || Number(rmOrder.revenue) || 0;
    const removeLine = rmLineIdx >= 0 ? lines[rmLineIdx] : null;
    const newLines = lines.filter((_, i) => i !== rmLineIdx);
    const newSubtotal = newLines.reduce((s, b) => s + (b.total || 0), 0);
    const num = (k) => {
      const v = parseFloat(String(rmOrder[k] ?? "").replace(/[^\d.-]/g, ""));
      return Number.isFinite(v) ? v : 0;
    };
    const giftFee = num("Gift Wrap Charge");
    const bookmarkFee = num("Bookmark Charge");
    const pack = safePackOf(rmOrder);
    const packFee = newLines.length ? pack.fee : 0;
    const codFee = num("COD Fee");
    const quickReadsTotal = num("QuickReads Total");
    const offerDiscount = num("Offer Discount");
    const couponDiscount = num("Coupon Discount");
    const walletApplied = num("Wallet Applied");
    const isFaster = /faster|express/i.test(rmOrder["Delivery Type"] || "");
    const delivery = newLines.length
      ? orderDeliveryCharge(newSubtotal, isFaster, false, paidOfferDelivery(rmOrder))
      : 0;
    const freeDelivery = delivery === 0;
    const isCOD = /cash|cod/i.test(rmOrder["Payment Type"] || "");
    const advancePaid = /^\s*yes/i.test(String(rmOrder["Advance Paid"] || ""));
    const oldMrp = num("Total MRP");
    // Drop the removed line's MRP from the recorded total so Item Discount stays
    // consistent. Resolve the book's true MRP from the catalogue when possible,
    // else fall back to a ×1.5 heuristic on its selling price.
    const bk = removeLine
      ? ALL_BOOKS.find(
          (b) =>
            String(b.name || "").toLowerCase() ===
            String(removeLine.name || "").toLowerCase(),
        )
      : null;
    const removeMrp = removeLine
      ? (Math.round(Number(bk?.originalPrice ?? 0)) ||
          Math.round((removeLine.price || 0) * 1.5)) *
        (Number(removeLine.quantity) || 1)
      : 0;
    const newMrp =
      oldMrp > 0 ? Math.max(newSubtotal, oldMrp - removeMrp) : 0;
    const itemDiscount = newMrp > 0 ? Math.max(0, newMrp - newSubtotal) : 0;

    let newTotal =
      newSubtotal +
      delivery +
      giftFee +
      bookmarkFee +
      packFee +
      codFee +
      quickReadsTotal -
      offerDiscount -
      couponDiscount -
      walletApplied;
    newTotal = Math.max(0, Math.round(newTotal));
    const delta = newTotal - oldTotalPaid; // negative when something is removed
    const advanceAmount = advancePaid ? 99 : 0;
    const codCollectible = Math.max(0, newTotal - advanceAmount);
    return {
      lines,
      newLines,
      removeLine,
      removeName: removeLine?.name || "",
      oldTotalPaid,
      newSubtotal,
      newMrp,
      itemDiscount,
      delivery,
      freeDelivery,
      giftFee,
      bookmarkFee,
      packFee,
      packOn: pack.on && newLines.length > 0,
      codFee,
      quickReadsTotal,
      offerDiscount,
      couponDiscount,
      walletApplied,
      newTotal,
      delta,
      isCOD,
      advancePaid,
      advanceAmount,
      codCollectible,
      emptied: newLines.length === 0,
      removeMrp,
    };
  };
  const rmFirstName = () =>
    String(rmOrder?.["Customer Name"] || "")
      .replace(/\(unconfirmed\)/i, "")
      .trim()
      .split(/\s+/)[0] || "there";
  const rmSaveOrder = async (c, extraFields = {}) => {
    const oid = rmOrder["Order ID"];
    const fields = {
      "Books List": serializeBooksList(c.newLines),
      "Total Amount": String(extraFields["Total Amount"] ?? c.newTotal),
      Subtotal: String(c.newSubtotal),
      "Delivery Charge": String(c.delivery),
      ...(c.newMrp > 0 ? { "Total MRP": String(c.newMrp) } : {}),
      ...(c.newMrp > 0 ? { "Item Discount": String(c.itemDiscount) } : {}),
      "COD Collectible": String(
        extraFields["Total Amount"] != null
          ? extraFields["Total Amount"]
          : c.codCollectible,
      ),
      ...extraFields,
    };
    patchLocalOrder(oid, {
      ...fields,
      revenue: Number(fields["Total Amount"]) || c.newTotal,
      parsedBooks: c.newLines,
    });
    await updateOrderRow(oid, fields);
  };
  // COD order: just update the books + the new (lower) collectible total.
  const applyRemoveBookUpdate = async () => {
    const c = rmCompute();
    if (!c || !c.removeLine) return;
    setRmBusy(true);
    try {
      await rmSaveOrder(c);
      showToast(
        `Removed "${c.removeName}" · new total ₹${c.newTotal}`,
        "success",
      );
      setTimeout(fetchOrders, 1300);
      closeRemoveBook();
    } finally {
      setRmBusy(false);
    }
  };
  // Prepaid order: removing a book lowers the bill → refund the difference to
  // the customer's wallet and notify them.
  const applyRemoveBookRefund = async () => {
    const c = rmCompute();
    if (!c || !c.removeLine) return;
    const refund = Math.abs(Math.min(0, c.delta));
    setRmBusy(true);
    try {
      await rmSaveOrder(c);
      if (refund > 0) {
        await creditWalletReward(
          rmOrder["Phone Number"],
          refund,
          rmOrder["Order ID"],
          "Book removal refund",
        );
      }
      const msg = `Hi ${rmFirstName()}, we've updated your order ${rmOrder["Order ID"]} — "${c.removeName}" was removed. We've added ₹${refund} back to your TheBookX wallet 🎁 Use it on your next order. Happy reading! 📚`;
      openWhatsApp(rmOrder["Phone Number"], msg);
      showToast(`₹${refund} refunded to wallet ✓`, "success");
      setTimeout(fetchOrders, 1300);
      closeRemoveBook();
    } finally {
      setRmBusy(false);
    }
  };

  // Append a NEW order row via the Apps Script (action=append). `fields` is
  // keyed by sheet-column header (e.g. { "Order ID": "...", ... }). Used instead
  // of the Google Form, which rejects submissions when a question is Required.
  const appendOrderRow = async (fields) => {
    const body = new URLSearchParams({
      action: "append",
      data: JSON.stringify(fields),
    });
    invalidateCache("orders", "wallet");
      await sheetFetch(SHEET_EDIT_API_URL, {
      method: "POST",
      mode: "no-cors",
      body,
    });
  };

  // ── Inline row edits from the order card (all write in place via the Apps
  // Script). Each does an optimistic local update so the card reflects the
  // change immediately, then re-fetches to reconcile with the sheet.
  // ── Delivery date: set by hand on open orders, else the estimate ─────────
  const [ddOrders, setDdOrders] = useState(null); // orders in the sheet
  const [ddBusy, setDdBusy] = useState(false);
  const deliveryOf = (o) =>
    currentDelivery(o, getOrderDate(o)?.getTime() || 0, isSpeedShip(o));
  const ddItem = (o) => ({ order: o, now: deliveryOf(o) });
  const canSetDelivery = (o) =>
    !!o["Order ID"] && !["delivered", "closed", "issues"].includes(phaseOf(o)) && !isDeliveredOrder(o);
  const saveDeliveryDate = async (cell) => {
    const list = ddOrders || [];
    // Writing to a column that isn't there would be lost without a word.
    if (!hasDeliveryDateCol.current) {
      showToast(`Add a "${DELIVERY_DATE_COL}" column to the orders sheet, then refresh`, "error");
      return;
    }
    setDdBusy(true);
    const failed = [];
    for (let i = 0; i < list.length; i += 8) {
      await Promise.all(
        list.slice(i, i + 8).map(async (o) => {
          const id = o["Order ID"];
          try {
            await updateOrderRow(id, { [DELIVERY_DATE_COL]: cell });
            patchLocalOrder(id, { [DELIVERY_DATE_COL]: cell });
          } catch (e) {
            console.error("Delivery date save failed for", id, e);
            failed.push(o);
          }
        }),
      );
    }
    setDdBusy(false);
    if (failed.length) {
      setDdOrders(failed); // keep only what still needs saving
      showToast(`${failed.length} of ${list.length} not saved. Try again.`, "error");
      return;
    }
    setDdOrders(null);
    showToast(
      cell
        ? `Delivery date saved${list.length > 1 ? ` for ${list.length} orders` : ""}. Customers will see it.`
        : "Back to the estimated date",
      "success",
    );
  };
  // ── On hold by India Post: why? Saved in the "Hold Reason" column ────────
  const [holdAsk, setHoldAsk] = useState([]); // [{ id, hint }] still to answer
  const askHoldReason = (orderId, hint = "") =>
    setHoldAsk((prev) => (prev.some((x) => x.id === String(orderId)) ? prev : [...prev, { id: String(orderId), hint: String(hint || "") }]));
  const holdItems = holdAsk
    .map((x) => ({ order: orders.find((o) => String(o["Order ID"]) === x.id), hint: x.hint }))
    .filter((x) => x.order);
  const saveHoldReasons = async (list) => {
    if (!hasHoldReasonCol.current) {
      showToast(`Add a "${HOLD_REASON_COL}" column to the orders sheet, then refresh`, "error");
      return;
    }
    setDdBusy(true);
    const failed = new Set();
    for (let i = 0; i < list.length; i += 8) {
      await Promise.all(
        list.slice(i, i + 8).map(async ({ order, fields }) => {
          const id = String(order["Order ID"]);
          try {
            await updateOrderRow(id, fields);
            patchLocalOrder(id, fields);
          } catch (e) {
            console.error("Hold reason save failed for", id, e);
            failed.add(id);
          }
        }),
      );
    }
    setDdBusy(false);
    setHoldAsk((prev) => prev.filter((x) => failed.has(x.id)));
    showToast(
      failed.size
        ? `${failed.size} of ${list.length} not saved. Try again.`
        : `Reason saved${list.length > 1 ? ` for ${list.length} orders` : ""}. Customers will see it.`,
      failed.size ? "error" : "success",
    );
  };
  const patchLocalOrder = (orderId, patch) => {
    setOrders((prev) =>
      prev.map((o) =>
        String(o["Order ID"]) === String(orderId) ? { ...o, ...patch } : o,
      ),
    );
  };

  const saveTrackingId = async (order, value) => {
    const orderId = order["Order ID"];
    const tid = String(value || "").trim();
    if (!tid) return;
    setRowSaving((p) => ({ ...p, [orderId]: "tracking" }));
    try {
      await updateOrderRow(orderId, { "Shipping ID": tid });
      patchLocalOrder(orderId, { "Shipping ID": tid, shippingId: tid });
      setTrackDrafts((p) => {
        const n = { ...p };
        delete n[orderId];
        return n;
      });
      setTimeout(fetchOrders, 1300);
    } catch (e) {
      console.error("Tracking save failed:", e);
      showToast("Couldn't save the tracking ID. Try again.", "error");
    } finally {
      setRowSaving((p) => {
        const n = { ...p };
        delete n[orderId];
        return n;
      });
    }
  };

  const saveAddress = async (order) => {
    const orderId = order["Order ID"];
    const draft = addrEdit[orderId];
    if (!draft) return;
    setRowSaving((p) => ({ ...p, [orderId]: "address" }));
    try {
      const fields = {
        Address: draft.address || "",
        City: draft.city || "",
        State: draft.state || "",
        Pincode: draft.pincode || "",
      };
      await updateOrderRow(orderId, fields);
      patchLocalOrder(orderId, {
        Address: fields.Address,
        City: fields.City,
        State: fields.State,
        Pincode: fields.Pincode,
      });
      setAddrEdit((p) => {
        const n = { ...p };
        delete n[orderId];
        return n;
      });
      setTimeout(fetchOrders, 1300);
    } catch (e) {
      console.error("Address save failed:", e);
      showToast("Couldn't save the address. Try again.", "error");
    } finally {
      setRowSaving((p) => {
        const n = { ...p };
        delete n[orderId];
        return n;
      });
    }
  };

  // Permanently remove a row (user-triggered, confirmed).
  // Raw delete POST only — no confirm, no refetch, no local mutation. Returns
  // true on success. Callers decide how to refresh (once, after a batch).
  //
  // Deletes run ONE AT A TIME. The Apps Script finds a row number and then
  // deletes it; two deletes running together shift each other's rows, so the
  // second one removed whatever order had moved into that row. Chaining them
  // (plus a short settle gap) means each delete sees the sheet as it is now.
  const deleteChain = useRef(Promise.resolve());
  const deleteOrderRequest = (orderId) => {
    if (!orderId || !SHEET_EDIT_API_URL) return Promise.resolve(false);
    const run = async () => {
      try {
        const body = new URLSearchParams({ action: "delete", orderId });
        invalidateCache("orders", "wallet");
        await sheetFetch(SHEET_EDIT_API_URL, {
          method: "POST",
          mode: "no-cors",
          body,
        });
        logStatus(orderId, "Deleted");
        await new Promise((r) => setTimeout(r, 600));
        return true;
      } catch (e) {
        console.error("Delete failed:", e);
        return false;
      }
    };
    const p = deleteChain.current.then(run, run);
    deleteChain.current = p.catch(() => {});
    return p;
  };

  // ── Confirm queue: every Accept / Reject / status change is written to the
  // sheet straight away. Each one is kept in an "undo" list (localStorage, so
  // a refresh keeps it) until you undo it or confirm to keep it for good.
  // Delete keeps the whole row in the list, so Undo can add it back.
  const CQ_KEY = "mo_cq_done";
  const [cqStaged, setCqStaged] = useState(() => {
    if (typeof window === "undefined") return [];
    try {
      const l = JSON.parse(localStorage.getItem(CQ_KEY) || "[]");
      return Array.isArray(l) ? l.filter((x) => x && x.oid && x.act) : [];
    } catch {
      return [];
    }
  });
  const [cqBusy, setCqBusy] = useState({}); // { oid: true } while writing
  // Changes queued by the old "review & apply" flow that were never applied.
  const [cqOld, setCqOld] = useState(() => {
    if (typeof window === "undefined") return [];
    try {
      const l = JSON.parse(localStorage.getItem("mo_cq_staged") || "[]");
      return Array.isArray(l) ? l.filter((x) => x && x.oid && x.act) : [];
    } catch {
      return [];
    }
  });
  const clearCqOld = () => {
    try {
      localStorage.removeItem("mo_cq_staged");
    } catch {}
    setCqOld([]);
  };
  const writeCq = (fn) =>
    setCqStaged((prev) => {
      const list = typeof fn === "function" ? fn(prev) : fn;
      try {
        localStorage.setItem(CQ_KEY, JSON.stringify(list));
      } catch {}
      return list;
    });
  const setBusy = (oid, on) =>
    setCqBusy((p) => {
      const n = { ...p };
      if (on) n[oid] = true;
      else delete n[oid];
      return n;
    });
  // Snapshot of the sheet columns only (drops parsed/derived objects).
  const cqRowOf = (order) => {
    const row = {};
    Object.entries(order || {}).forEach(([k, v]) => {
      if (v == null) return;
      if (typeof v === "string" || typeof v === "number" || typeof v === "boolean")
        row[k] = v;
    });
    return row;
  };
  // Email the customer when an Accept / Reject is applied (on by default).
  const [cqEmail, setCqEmail] = useState(() => {
    if (typeof window === "undefined") return true;
    try {
      return localStorage.getItem("mo_cq_email") !== "0";
    } catch {
      return true;
    }
  });
  const toggleCqEmail = (on) => {
    setCqEmail(on);
    try {
      localStorage.setItem("mo_cq_email", on ? "1" : "0");
    } catch {}
  };
  const cqMailTpl = (act, row) => {
    const amt = parseFloat(String(row?.["Total Amount"] || "").replace(/[^\d.]/g, "")) || 0;
    const cod = /cash|cod|advance/i.test(String(row?.["Payment Type"] || ""));
    return act === "accept"
      ? {
          key: "cq_accepted",
          status: "Processing",
          heading: "Your order is confirmed ✅",
          subheading:
            `Thank you! We've confirmed your order${amt ? ` (₹${Math.round(amt).toLocaleString("en-IN")})` : ""} and our team is packing your books now. ` +
            (cod ? "You'll pay when it reaches your door (cash or UPI). " : "") +
            "We'll email your India Post tracking number as soon as it ships.",
        }
      : {
          key: "cq_rejected",
          status: "Cancelled",
          heading: "Your order has been cancelled",
          subheading:
            "We couldn't confirm this order, so it has been cancelled and nothing will be shipped. " +
            "If you paid online, the amount will be refunded to your original payment method. " +
            "Still want the books? Just reply to this email or place a new order on thebookx.in — we'd love to send them your way.",
        };
  };
  // Customers of these applied entries who have an email (and weren't mailed this template before).
  const cqMailTargets = (list) =>
    list
      .filter((x) => x.act === "accept" || x.act === "reject")
      .map((x) => {
        const live = orders.find((o) => String(o["Order ID"]) === x.oid);
        const row = { ...(x.row || {}), ...(live ? cqRowOf(live) : {}) };
        const to = String(row["Email"] || "").trim();
        const tpl = cqMailTpl(x.act, row);
        if (!to || emailSentLog[x.oid]?.[tpl.key]) return null;
        const items = (live?.parsedBooks || []).map((b) => ({
          name: b.name,
          qty: Number(b.quantity) || 1,
          price: Number(b.total) || (Number(b.price) || 0) * (Number(b.quantity) || 1),
        }));
        return { oid: x.oid, to, tpl, row, items };
      })
      .filter(Boolean);
  const sendCqMail = async (entry) => {
    const [m] = cqMailTargets([entry]);
    if (!m) return false;
    try {
      const ok = await sendOrderStatusEmail({
        to: m.to,
        order: orderEmailFromRow(m.row, m.items),
        status: m.tpl.status,
        heading: m.tpl.heading,
        subheading: m.tpl.subheading,
      });
      if (ok) markEmailSent([m.oid], m.tpl.key);
      return ok ? m.to : false;
    } catch {
      return false;
    }
  };
  // opts.bulk: already confirmed once for the whole selection; no per-order
  // confirm or toast, returns true/false so the caller can sum up.
  const doCq = async (order, act, status, opts = {}) => {
    const oid = String(order?.["Order ID"] || "");
    if (!oid || cqBusy[oid]) return false;
    const nm = String(order["Customer Name"] || oid).replace(/\s*\(unconfirmed\)\s*/i, "");
    if (act === "delete") {
      const gone = {
        oid,
        act,
        status: "Deleted",
        prev: String(order["Order Status"] || order.status || "Unconfirmed"),
        ts: Date.now(),
        row: cqRowOf(order),
      };
      setBusy(oid, true);
      // Save the row first: if the tab closes mid-delete, Undo still has it.
      writeCq((l) => [...l.filter((x) => x.oid !== oid), gone]);
      try {
        const ok = await deleteOrderRequest(oid);
        if (!ok) throw new Error("delete failed");
        setOrders((prev) => prev.filter((o) => String(o["Order ID"]) !== oid));
        if (!opts.bulk) showToast(`Deleted ${nm}'s order. Undo is below the list.`, "success");
        return true;
      } catch (e) {
        console.error("Delete failed for", oid, e);
        writeCq((l) => l.filter((x) => x.oid !== oid));
        if (!opts.bulk) showToast("Couldn't delete. Try again.", "error");
        return false;
      } finally {
        setBusy(oid, false);
      }
    }
    const st = act === "accept" ? "Processing" : act === "reject" ? "Cancelled" : status;
    if (!st) return;
    if (!(await guardCancelled([{ oid, target: st }])).length) return false;
    const prev = String(order["Order Status"] || order.status || "Unconfirmed");
    setBusy(oid, true);
    try {
      await updateOrderRow(oid, { "Order Status": st });
      patchLocalOrder(oid, { "Order Status": st, status: st });
      const entry = { oid, act, status: st, prev, ts: Date.now(), row: cqRowOf(order) };
      writeCq((l) => [...l.filter((x) => x.oid !== oid), entry]);
      showToast(`${nm} → ${st} ✓`, "success");
      if (cqEmail && (act === "accept" || act === "reject")) {
        const to = await sendCqMail(entry);
        if (to) {
          writeCq((l) => l.map((x) => (x.oid === oid && x.ts === entry.ts ? { ...x, mailed: to } : x)));
          showToast(`${nm} → ${st} · emailed ${to} ✓`, "success");
        }
      }
    } catch (e) {
      console.error("Status update failed for", oid, e);
      showToast(`Couldn't update ${nm} — try again.`, "error");
    } finally {
      setBusy(oid, false);
    }
  };
  const acceptOrder = (order) => doCq(order, "accept");
  const rejectOrder = (order) => doCq(order, "reject");
  const deleteQueuedOrder = (order) => doCq(order, "delete");
  const setQueuedStatus = (order, st) => st && doCq(order, "status", st);
  // Is this order's row on the sheet right now? (never from the cache)
  const orderOnSheet = async (oid) => {
    const { text } = await cachedText("orders", SHEET_API_URL, { force: true });
    if (!text || text.length < 200) throw new Error("Couldn't read the sheet");
    return text.includes(`"${oid}"`);
  };
  // Orders → Paste order: add a row read from a pasted order message. Checks
  // the live sheet first so the same order is never added twice.
  const addPastedOrder = async (row) => {
    const oid = String(row["Order ID"] || "");
    const name = row["Customer Name"] || oid;
    if (await orderOnSheet(oid)) {
      fetchOrders({ silent: true, force: true });
      throw new Error(`${oid} is already on the sheet, so it wasn't added again. The list is refreshing.`);
    }
    const res = await fetch("/api/order-write", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "append", data: row }),
    });
    const json = await res.json().catch(() => null);
    if (!res.ok || json?.success !== true) throw new Error("The sheet didn't take it. Try again.");
    logStatus(oid, row["Order Status"], name);
    invalidateCache("orders", "wallet");
    setOrders((prev) =>
      prev.some((o) => String(o["Order ID"]) === oid)
        ? prev
        : sortByDateDesc([
            ...prev,
            { ...row, status: row["Order Status"], parsedBooks: parseBooksList(row["Books List"]) },
          ]),
    );
    showToast(`${name} added to orders ✓`, "success");
  };
  // Undo a delete: add the saved row back as it was.
  const restoreDeleted = async (x) => {
    setBusy(x.oid, true);
    try {
      await deleteChain.current; // let a delete that is still running finish
      // If the delete never reached the sheet the row is still there, and adding
      // it again would make a copy. The sheet can lag, so look more than once.
      let there = await orderOnSheet(x.oid);
      for (let i = 0; there && i < 3; i++) {
        // eslint-disable-next-line no-await-in-loop
        await new Promise((r) => setTimeout(r, 2500));
        // eslint-disable-next-line no-await-in-loop
        there = await orderOnSheet(x.oid);
      }
      if (!there) {
        const res = await fetch("/api/order-write", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "append", data: sheetRowFrom(x.row) }),
        });
        const json = await res.json().catch(() => null);
        if (!res.ok || json?.success !== true) throw new Error("restore failed");
        logStatus(x.oid, x.prev, x.row?.["Customer Name"]);
        invalidateCache("orders", "wallet");
        setOrders((prev) =>
          prev.some((o) => String(o["Order ID"]) === x.oid)
            ? prev
            : sortByDateDesc([...prev, { ...x.row, parsedBooks: parseBooksList(x.row["Books List"]) }]),
        );
      } else {
        fetchOrders({ silent: true, force: true });
      }
      writeCq((l) => l.filter((y) => y.oid !== x.oid));
      showToast("Order restored ✓", "success");
    } catch (e) {
      console.error("Restore failed for", x.oid, e);
      showToast("Couldn't restore it. The order is still saved here, so try Undo again.", "error");
    } finally {
      setBusy(x.oid, false);
    }
  };
  // Put the previous status back on the sheet.
  const undoCq = async (x) => {
    if (cqBusy[x.oid]) return;
    if (x.act === "delete") return restoreDeleted(x);
    setBusy(x.oid, true);
    try {
      await updateOrderRow(x.oid, { "Order Status": x.prev });
      patchLocalOrder(x.oid, { "Order Status": x.prev, status: x.prev });
      writeCq((l) => l.filter((y) => y.oid !== x.oid));
      showToast(
        `Undone — back to ${x.prev}` +
          (x.mailed ? ` · note: ${x.mailed} was already emailed` : ""),
        "success",
      );
    } catch (e) {
      console.error("Undo failed for", x.oid, e);
      showToast("Couldn't undo — try again.", "error");
    } finally {
      setBusy(x.oid, false);
    }
  };
  // Drop the undo option for good (asks first).
  const keepCq = async (list) => {
    if (!list.length) return;
    const dels = list.filter((x) => x.act === "delete").length;
    const one = list.length === 1;
    const msg = {
      title: one ? (dels ? "Remove it from this list?" : "Keep this change?") : `Keep all ${list.length} changes?`,
      body: `${one ? (dels ? `${list[0].oid} is already deleted from the sheet.` : `${list[0].oid} → ${list[0].status}`) : dels ? `${dels} of them ${dels === 1 ? "is a deleted order" : "are deleted orders"}.` : ""}\nYou won't be able to undo ${one ? "it" : "them"} from here.`.trim(),
      yes: one && dels ? "Remove" : "Keep",
    };
    if (!(await ask(msg))) return;
    const ids = new Set(list.map((x) => x.oid));
    writeCq((l) => l.filter((x) => !ids.has(x.oid)));
  };

  const deleteOrderRow = async (order, { skipConfirm = false } = {}) => {
    const orderId = order["Order ID"];
    if (!SHEET_EDIT_API_URL) {
      showToast("Delete needs the Sheet edit endpoint. Deploy docs/sheet-edit-apps-script.gs and set SHEET_EDIT_API_URL.", "error");
      return;
    }
    if (
      !skipConfirm &&
      !(await ask({ title: "Delete this order?", body: `${orderId} is removed from the sheet, with any wallet reward credited for it. This can't be undone.`, yes: "Delete order", danger: true }))
    )
      return;
    const ok = await deleteOrderRequest(orderId);
    if (ok) {
      setDetailOrder(null);
      // Drop it locally right away so the UI updates without a full reload.
      setOrders((prev) => prev.filter((o) => o["Order ID"] !== orderId));
    } else {
      showToast("Failed to delete order", "error");
    }
  };

  // Cancel an order by setting its sheet status (not a hard delete):
  //  • "Cancelled"        — a full cancellation
  //  • "Pre-cancellation" — cancelled before it shipped (recoverable state)
  const setOrderCancelStatus = async (order, status) => {
    const orderId = order?.["Order ID"];
    if (!orderId) return;
    setCancelBusy(true);
    try {
      await updateOrderRow(orderId, { "Order Status": status });
      patchLocalOrder(orderId, { "Order Status": status, status });
    } catch (e) {
      console.error("Cancel status update failed:", e);
      showToast("Couldn't update the order status. Please try again.", "error");
    } finally {
      setCancelBusy(false);
      setCancelChoiceOrder(null);
      setTimeout(fetchOrders, 1300);
    }
  };

  // Pay part of an order from the wallet: debit the Wallet tab first (that
  // write is confirmed), then lower the order's total and amount to collect.
  const applyWalletUse = async (order, use) => {
    const bill = walletBill(order);
    const amt = Math.round(Number(use) || 0);
    if (!bill || amt <= 0 || amt > bill.toPay) return false;
    const oid = String(order["Order ID"]);
    const phone = String(order["Phone Number"] || "").replace(/\D/g, "").slice(-10);
    setWalletUseBusy(true);
    try {
      const p = { phone, wallet: walletMap[phone]?.balance || 0 };
      const ok = await applyWalletChange(p, p.wallet - amt, `Used on order ${oid}`, -amt, { orderId: oid, keepOpen: true });
      if (!ok) return false;
      const fields = {
        "Total Amount": String(Math.max(0, bill.total - amt)),
        "Wallet Applied": String(bill.used + amt),
      };
      if (bill.cod) fields["COD Collectible"] = String(Math.max(0, bill.toPay - amt));
      patchLocalOrder(oid, { ...fields, revenue: Math.max(0, bill.total - amt) });
      try {
        await updateOrderRow(oid, fields);
      } catch (e) {
        console.error("Wallet use: order update failed", e);
        showToast(`₹${amt} was taken from the wallet, but the order total wasn't saved. Set it to ₹${bill.total - amt} by hand.`, "error");
        return true;
      }
      showToast(`₹${amt} used from wallet · new total ₹${bill.total - amt}`, "success");
      setTimeout(fetchOrders, 1300);
      return true;
    } finally {
      setWalletUseBusy(false);
    }
  };

  const openPayRefund = (order) => {
    const st = String(order?.["Order Status"] || "");
    setRefundAmt(String(refundDue(order).amount || ""));
    setRefundFlow({ order, step: isRefundStatus(st) ? "done" : "start" });
  };
  // Refund sheet: credit the wallet, then save the status it was given.
  const creditRefund = (order, phone, amount) => {
    const p = { phone, wallet: walletMap[phone]?.balance || 0 };
    return applyWalletChange(p, p.wallet + amount, `Refund for order ${order["Order ID"]}`, amount, {
      orderId: String(order["Order ID"]),
      keepOpen: true,
    });
  };
  const saveRefundStatus = async (order, status, amount) => {
    const data = { "Order Status": status, "Refund Amount": String(amount) };
    setPayRefundBusy(true);
    try {
      await updateOrderRow(order["Order ID"], data);
      patchLocalOrder(order["Order ID"], { ...data, status });
      showToast(`Saved as ${status}`, "success");
      setTimeout(fetchOrders, 1300);
      return true;
    } catch (e) {
      console.error("Refund status update failed:", e);
      showToast("The refund went through, but the status wasn't saved. Please try again.", "error");
      return false;
    } finally {
      setPayRefundBusy(false);
    }
  };
  const submitPayRefund = async () => {
    const order = refundFlow?.order;
    const orderId = order?.["Order ID"];
    if (!orderId) return;
    const status = REFUND_IN_PROCESS;
    const amt = String(refundAmt || "").replace(/[^\d.]/g, "");
    const data = { "Order Status": status };
    if (amt) data["Refund Amount"] = amt;
    // The customer page offers WhatsApp if it's still not done 72 h later.
    data["Refund Started At"] = fmtTs(new Date());
    setPayRefundBusy(true);
    try {
      await updateOrderRow(orderId, data);
      patchLocalOrder(orderId, { ...data, status });
      showToast("Refund started — customer sees “Refund processing”", "success");
      setRefundFlow(null);
      setTimeout(fetchOrders, 1300);
    } catch (e) {
      console.error("Refund status update failed:", e);
      showToast("Couldn't update the refund status. Please try again.", "error");
    } finally {
      setPayRefundBusy(false);
    }
  };

  // Recompute the full bill breakdown for the edit modal from the current form
  // inputs, preserving the per-order components that aren't edited here
  // (bookmarks, QuickReads, offer/coupon/wallet discounts, MRP). Delivery and
  // COD fee follow the same checkout tiers, so switching Standard ↔ Faster (or
  // changing books/gift) updates the total live.
  // fd.billMode "keep": every line and the total stay as saved on the order, and
  // only the amounts typed over (or a gift wrap change) move the total.
  const computeEditBreakdown = (fd, baseOrder = {}) => {
    const num = (k) => {
      const v = parseFloat(String(baseOrder[k] ?? "").replace(/[^\d.-]/g, ""));
      return Number.isFinite(v) ? v : 0;
    };
    const lines = parseBooksList(fd.booksList || "");
    const parsedSubtotal = lines.reduce((s, b) => s + (b.total || 0), 0);
    const savedTotal = num("Total Amount");
    const keep = fd.billMode === "keep" && savedTotal > 0;
    const savedSubtotal =
      num("Subtotal") ||
      (keep ? parseBooksList(baseOrder["Books List"] || "").reduce((s, b) => s + (b.total || 0), 0) : 0) ||
      savedTotal;
    const subtotalAuto = !keep && parsedSubtotal > 0 ? parsedSubtotal : savedSubtotal;
    const isFaster = /faster|express/i.test(fd.deliveryType || "");
    const hasOneRupee = lines.some((b) => Number(b.price) === 1);
    // Manual overrides from the Edit order modal ("" = use the automatic value).
    const ovr = (v) =>
      v === "" || v == null || !Number.isFinite(Number(v))
        ? null
        : Math.max(0, Math.round(Number(v)));
    // Every bill line can be typed over; blank keeps the saved / automatic value.
    const over = fd.billOver || {};
    const pick = (k, auto) => {
      const v = ovr(over[k]);
      return v == null ? auto : v;
    };
    const subtotal = pick("subtotal", subtotalAuto);
    // Thunder = Standard delivery + the weight-based Speed Post fee.
    const isThunder = isFaster && /thunder/i.test(fd.deliveryType || "");
    const thunderGrams = isThunder ? orderEconomics(lines).weight || lines.reduce((g, b) => g + 250 * (Number(b.quantity) || 1), 0) : 0;
    const offerClaimed = fd.offerClaimed ?? paidOfferDelivery(baseOrder);
    const deliveryAuto = keep
      ? num("Delivery Charge")
      : isThunder
        ? orderDeliveryCharge(subtotal, false, hasOneRupee, offerClaimed) + thunderFee(thunderGrams)
        : orderDeliveryCharge(subtotal, isFaster, hasOneRupee, offerClaimed);
    const deliveryOverridden = ovr(fd.deliveryOverride) != null;
    const delivery = deliveryOverridden ? ovr(fd.deliveryOverride) : deliveryAuto;
    // In the care band (above ₹1000; from ₹409 with a ₹1 book) the delivery
    // line is the "Handling & Care" fee.
    const isHandling =
      isCareFeeBand(subtotal, hasOneRupee) || /handling/i.test(fd.deliveryType || "");
    const giftFee = /^yes/i.test(fd.giftWrap || "")
      ? parseFloat(fd.giftWrapCharge) || 0
      : 0;
    const bookmarkFee = pick("bookmark", num("Bookmark Charge"));
    // Safe packaging add-on, as charged at checkout ("Safe Packaging" column).
    const pack = safePackOf(baseOrder);
    const packFee = pack.fee;
    const quickReadsTotal = pick("quickreads", num("QuickReads Total"));
    const offerDiscount = pick("offer", num("Offer Discount"));
    const couponDiscount = pick("coupon", num("Coupon Discount"));
    const walletApplied = pick("wallet", num("Wallet Applied"));
    // Mirrors checkout: plain COD pays the COD fee; the ₹99-advance COD
    // pays no fee and collects (total − ₹99) at the door; prepaid collects 0.
    const mode =
      fd.payMode || payModeOf(fd.paymentType, baseOrder["Advance Paid"]);
    const advancePaid = mode === "advance";
    const isCOD = mode === "cod" || advancePaid;
    // Keep: whatever the saved lines don't explain (older orders, manual totals)
    // stays in the total as an adjustment.
    const savedGift = /^yes/i.test(baseOrder["Gift Wrap"] || "") ? num("Gift Wrap Charge") : 0;
    const adjust = keep
      ? savedTotal -
        (savedSubtotal + num("Delivery Charge") + savedGift + num("Bookmark Charge") + packFee +
          num("QuickReads Total") + num("COD Fee") - num("Offer Discount") - num("Coupon Discount") - num("Wallet Applied"))
      : 0;
    const preCod =
      adjust +
      subtotal +
      delivery +
      giftFee +
      bookmarkFee +
      packFee +
      quickReadsTotal -
      offerDiscount -
      couponDiscount -
      walletApplied;
    // Same fee as checkout: ₹29 minimum, or 5.9% of the bill when higher.
    const codFeeAuto = keep ? num("COD Fee") : mode === "cod" ? Math.max(29, Math.round(Math.max(0, preCod) * 0.059)) : 0;
    const codFeeOverridden = (mode === "cod" || codFeeAuto > 0) && ovr(fd.codFeeOverride) != null;
    const codFee = codFeeOverridden ? ovr(fd.codFeeOverride) : codFeeAuto;
    // The total itself can be typed too; it then wins over the lines.
    const totalAuto = Math.max(0, Math.round(preCod + codFee));
    const total = pick("total", totalAuto);
    const mrp = pick("mrp", num("Total MRP"));
    const itemDiscount = mrp > 0 ? Math.max(0, mrp - subtotal) : 0;
    const advanceAuto = advancePaid ? num("Advance Amount") || 99 : 0;
    const advanceAmount = advancePaid ? Math.min(total, pick("advance", advanceAuto)) : 0;
    // Keep: the saved door amount stays too, moved only by what was changed.
    const savedCollect = num("COD Collectible");
    const sameMode = mode === payModeOf(baseOrder["Payment Type"], baseOrder["Advance Paid"]);
    const doorGap =
      keep && sameMode && savedCollect > 0
        ? savedCollect - Math.max(0, savedTotal - (advancePaid ? Math.min(savedTotal, advanceAuto) : 0))
        : 0;
    const codCollectible = isCOD ? Math.max(0, total - advanceAmount + doorGap) : 0;
    return {
      lines,
      keep,
      sameMode,
      savedTotal,
      totalAuto,
      adjust: Math.round(adjust),
      booksSum: parsedSubtotal,
      offerClaimed,
      offerBand: inOfferBand(subtotal, hasOneRupee) && !(isFaster && !isThunder && expressReplacesStandard(subtotal, hasOneRupee)),
      subtotal,
      subtotalAuto,
      advanceAuto,
      autoOf: {
        subtotal: subtotalAuto,
        mrp: num("Total MRP"),
        bookmark: num("Bookmark Charge"),
        quickreads: num("QuickReads Total"),
        offer: num("Offer Discount"),
        coupon: num("Coupon Discount"),
        wallet: num("Wallet Applied"),
        advance: advanceAuto,
      },
      overridden: (k) => ovr(over[k]) != null,
      isFaster,
      isThunder,
      preCod,
      codBlocked: preCod >= 1000,
      delivery,
      deliveryAuto,
      deliveryOverridden,
      isHandling,
      giftFee,
      bookmarkFee,
      packFee,
      packOn: pack.on,
      quickReadsTotal,
      offerDiscount,
      couponDiscount,
      walletApplied,
      mode,
      advancePaid,
      isCOD,
      codFee,
      codFeeAuto,
      codFeeOverridden,
      total,
      mrp,
      itemDiscount,
      advanceAmount,
      codCollectible,
    };
  };

  const handleEditOrder = async () => {
    if (!selectedOrder) return;
    if (!SHEET_EDIT_API_URL) {
      showToast("Editing needs the Sheet edit endpoint. Deploy the Apps Script and set SHEET_EDIT_API_URL.", "error");
      return;
    }
    // Moving a cancelled order to another status asks first.
    if (
      String(formData.orderStatus || "") !==
        String(selectedOrder["Order Status"] || selectedOrder.status || "") &&
      !(await guardCancelled([{ oid: selectedOrder["Order ID"], target: formData.orderStatus }])).length
    )
      return;

    // Recompute the bill from the current inputs so the breakdown columns stay
    // correct after an edit. The Apps Script patches only the given columns,
    // so anything not listed here is left exactly as checkout wrote it.
    const b = computeEditBreakdown(formData, selectedOrder);
    const modeDef = PAY_MODES.find((m) => m.k === b.mode) || PAY_MODES[0];
    // Keep a specific UPI label ("GPay (UPI)") when the mode didn't change.
    const origMode = payModeOf(
      selectedOrder["Payment Type"],
      selectedOrder["Advance Paid"],
    );
    const paymentLabel =
      b.mode === origMode && selectedOrder["Payment Type"]
        ? selectedOrder["Payment Type"]
        : modeDef.sheet;
    // Date only written when it was actually changed.
    const newDate =
      formData.orderDateLocal &&
      formData.orderDateLocal !== formData.origDateLocal
        ? new Date(formData.orderDateLocal)
        : null;
    const fields = {
      "Customer Name": formData.customerName,
      "Phone Number": formData.phoneNumber,
      Pincode: formData.pincode,
      City: formData.city,
      State: formData.state,
      Address: formData.address,
      "Books List": formData.booksList,
      "Payment Type": paymentLabel,
      "Delivery Type": formData.deliveryType,
      "Order Status": formData.orderStatus,
      "Shipping ID": formData.shippingId,
      TinyURL: formData.tinyUrl,
      "Offer Applied": formData.offerApplied,
      "Gift Wrap": formData.giftWrap,
      "Gift Wrap Charge": String(b.giftFee),
      // Bill kept: a line is written only when it was typed over, so the bill
      // the customer ordered with stays as it is on the sheet.
      ...(!b.keep || b.overridden("subtotal") ? { Subtotal: String(b.subtotal) } : {}),
      ...(!b.keep || b.deliveryOverridden
        ? {
            "Delivery Charge": String(b.delivery),
            // Keep the Handling & Care column in step with the delivery line so
            // every bill shows the same figure the total was built from.
            "Handling & Care": String(b.isHandling ? b.delivery : 0),
          }
        : {}),
      ...(!b.keep || b.codFeeOverridden ? { "COD Fee": String(b.codFee) } : {}),
      ...(!b.keep || b.total !== Math.round(b.savedTotal) ? { "Total Amount": String(b.total) } : {}),
      // Same payment columns checkout writes for each method.
      ...(!b.keep || !b.sameMode || b.total !== Math.round(b.savedTotal) || b.overridden("advance")
        ? {
            "Advance Paid": b.advancePaid ? "Yes" : "",
            "Advance Amount": String(b.advanceAmount),
            "COD Collectible": String(b.isCOD ? b.codCollectible : 0),
          }
        : {}),
      ...(newDate && !Number.isNaN(newDate.getTime())
        ? {
            Timestamp: formatDateForSheet(newDate),
            // Only touch "Timestamp (D)" when the row already has that column.
            ...("Timestamp (D)" in selectedOrder
              ? { "Timestamp (D)": formatDateForSheet(newDate) }
              : {}),
          }
        : {}),
      ...(b.mrp > 0 && (!b.keep || b.overridden("mrp") || b.overridden("subtotal"))
        ? { "Total MRP": String(b.mrp), "Item Discount": String(b.itemDiscount) }
        : {}),
      // Lines typed over in the bill: only those are written.
      ...(b.overridden("bookmark") ? { "Bookmark Charge": String(b.bookmarkFee) } : {}),
      ...(b.overridden("quickreads") ? { "QuickReads Total": String(b.quickReadsTotal) } : {}),
      // A lower total typed by hand is saved as discount too, so the customer's
      // bill says where the difference went.
      ...(b.overridden("offer") || b.total < b.totalAuto
        ? { "Offer Discount": String(b.offerDiscount + Math.max(0, b.totalAuto - b.total)) }
        : {}),
      ...(b.overridden("coupon") ? { "Coupon Discount": String(b.couponDiscount) } : {}),
      ...(b.overridden("wallet") ? { "Wallet Applied": String(b.walletApplied) } : {}),
    };
    try {
      patchLocalOrder(formData.orderId, {
        ...fields,
        revenue: b.total,
        parsedBooks: b.lines,
      });
      // Posts no-cors to the Apps Script (no readable response), so a thrown
      // network error is the only failure we can detect here.
      await updateOrderRow(formData.orderId, fields);
      showToast("Order updated", "success");
      setShowEditModal(false);
      setTimeout(fetchOrders, 1300);
    } catch (e) {
      console.error("Update failed:", e);
      showToast("Failed to update order", "error");
    }
  };

  // Anything changed since Edit order opened? Closing asks first.
  const editTouched = showEditModal && Object.keys(formData).some((k) => k !== "billShow" && JSON.stringify(formData[k] ?? "") !== JSON.stringify(editSnapRef.current?.[k] ?? ""));

  const openEditModal = (order, opts = {}) => {
    setSelectedOrder(order);
    const fd0 = {
      orderId: order["Order ID"] || "",
      customerName: order["Customer Name"] || "",
      phoneNumber: order["Phone Number"] || "",
      pincode: order["Pincode"] || "",
      city: order["City"] || "",
      state: order["State"] || "",
      address: order["Address"] || "",
      booksList: order["Books List"] || "",
      totalAmount: order["Total Amount"] || "",
      paymentType: order["Payment Type"] || "",
      deliveryType: order["Delivery Type"] || "",
      deliveryCharge: order["Delivery Charge"] || "",
      giftWrap: order["Gift Wrap"] || "No",
      giftWrapCharge: order["Gift Wrap Charge"] || "0",
      offerApplied: order["Offer Applied"] || "",
      tinyUrl: order["TinyURL"] || "",
      orderStatus: order["Order Status"] || "Processing",
      shippingId: order["Shipping ID"] || "",
      timestamp: order["Timestamp"] || order["Timestamp (D)"] || "",
      payMode: payModeOf(order["Payment Type"], order["Advance Paid"]),
      billOver: {},
      billShow: [],
      billMode: "keep",
      offerClaimed: paidOfferDelivery(order),
      orderDateLocal: toLocalInput(getOrderDate(order)),
      origDateLocal: toLocalInput(getOrderDate(order)),
    };
    setFormData(fd0);
    editSnapRef.current = fd0;
    setShowEditModal(true);
    // "Edit charges" from the bill → jump to the Bill section and focus the
    // delivery / handling box.
    if (opts.focus === "address") {
      setTimeout(() => {
        document.getElementById("mo-ef-s-customer")?.scrollIntoView({ behavior: "smooth", block: "start" });
        document.querySelector('.mo-edit-modal textarea[name="address"]')?.focus({ preventScroll: true });
      }, 380);
    }
    if (opts.focus === "bill") {
      setTimeout(() => {
        const sec = document.querySelector(".mo-ef-bill");
        if (!sec) return;
        sec.scrollIntoView({ behavior: "smooth", block: "start" });
        sec.classList.remove("mo-ef-flash");
        void sec.offsetWidth;
        sec.classList.add("mo-ef-flash");
        sec.querySelector('input[aria-label="Delivery / handling charge"]')?.focus({ preventScroll: true });
      }, 380);
    }
  };

  const copyToClipboard = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // The customer's own order page, copied from beside their name.
  const copyOrderLink = async (link, id) => {
    try {
      if (!copyNow(link)) await navigator.clipboard.writeText(link);
      setCopiedId(id);
      setTimeout(() => setCopiedId((c) => (c === id ? null : c)), 2000);
      showToast("Order link copied", "success");
    } catch {
      showToast("Could not copy the link. Try again.", "error");
    }
  };
  const orderLinkButton = (order) => {
    const phone = String(order["Phone Number"] || "").replace(/\D/g, "").slice(-10);
    const oid = String(order["Order ID"] || "").trim();
    if (phone.length !== 10 || !oid) return null;
    const id = `link-${oid}`;
    return (
      <button
        type="button"
        className="odc-link"
        title="Copy order link"
        aria-label={`Copy order link for ${String(order["Customer Name"] || "").replace(/\s*\(unconfirmed\)/i, "").trim() || oid}`}
        onClick={(e) => {
          e.stopPropagation();
          copyOrderLink(`https://thebookx.in/profile/${phone}/orders/${encodeURIComponent(oid)}`, id);
        }}
      >
        {copiedId === id ? <Check size={15} /> : <Copy size={15} />}
      </button>
    );
  };

  const handleTrackPackage = (shippingId) => {
    const id = String(shippingId || "").trim();
    if (!id) return;
    try {
      navigator.clipboard.writeText(id);
    } catch (_) {}
    window.open(trackingUrl(id), "_blank", "noopener,noreferrer");
  };


  // Full CSV of every "Getting Shipped" order (all columns incl. address +
  // pincode) — for shipping/booking workflows.
  const exportGettingShippedCSV = () => {
    const headers = [
      "Sr",
      "Order ID",
      "Name",
      "Phone",
      "Address",
      "City",
      "State",
      "Pincode",
      "Payment Type",
      "Amount",
      "Shipping ID",
      "Books Count",
      "Book Titles",
      "Order Date",
    ];
    // If orders are selected, export exactly those (in the selected order);
    // otherwise fall back to every "Getting Shipped" order.
    const shipping =
      selectedIds.length > 0
        ? selectedIds
            .map((id) => orders.find((o) => o["Order ID"] === id))
            .filter(Boolean)
        : dueOrders.filter((o) =>
            /getting shipped/i.test(o["Order Status"] || ""),
          );
    const rows = shipping.map((o, i) => [
      i + 1,
      o["Order ID"] || "",
      o["Customer Name"] || "",
      o["Phone Number"] || "",
      o["Address"] || "",
      o["City"] || "",
      o["State"] || "",
      o["Pincode"] || "",
      o["Payment Type"] || "",
      o["Total Amount"] || "",
      o["Shipping ID"] || "",
      (o.parsedBooks || []).length,
      (o.parsedBooks || []).map((b) => `${b.name} x${b.quantity}`).join("; "),
      formatDate(o["Timestamp"] || o["Timestamp(D)"]),
    ]);
    let csvContent = headers.join(",") + "\n";
    rows.forEach((row) => {
      csvContent +=
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",") +
        "\n";
    });
    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${
      selectedIds.length > 0 ? "selected-orders" : "getting-shipped"
    }_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Unconfirmed orders (by status OR the legacy "(unconfirmed)" name tag) are
  // hidden from the list unless the admin explicitly filters for them — they're
  // handled through the unconfirmed-orders modal instead.
  // Unconfirmed orders stay out of the cards unless asked for — by the
  // "Unconfirmed" status, the pipeline's "To confirm" step, or "All".
  const wantUnconfirmed =
    Array.isArray(statusFilter) &&
    statusFilter.some(
      (f) =>
        /unconfirmed/i.test(String(f)) || f === "phase:confirm" || f === "all",
    );
  const isUnconfirmedOrder = (o) =>
    /unconfirmed/i.test(o["Order Status"] || "") ||
    /\(unconfirmed\)/i.test(o["Customer Name"] || "");

  // Orders shown in the list/table, optionally narrowed by pick status
  const listOrders = filteredOrders.filter((o) => {
    if (dismissedIds.includes(o["Order ID"])) return false; // hidden this session
    if (!wantUnconfirmed && isUnconfirmedOrder(o)) return false; // hidden unless filtered
    if (orderPickFilter === "picked") return isOrderFullyPicked(o);
    if (orderPickFilter === "pending") return !isOrderFullyPicked(o);
    if (orderPickFilter === "noted")
      return !!(orderNotes[o["Order ID"]] || o["Comment"]);
    return true;
  });
  // `visibleOrders` stays the FULL filtered list (bulk actions / IP pools rely
  // on it). The card grid renders only `renderedOrders` (first N) for perf; a
  // "Load more" button reveals the rest in pages.
  const pickStateOf = (o) => {
    const bk = o.parsedBooks || [];
    if (!bk.length) return "";
    const got = bk.filter((_, i) => pickChecked[bookKey(o["Order ID"], i)]).length;
    return got === bk.length ? "ready" : got > 0 ? "partial" : "none";
  };
  // ── Today checklist (Home): one row per stage, worked top to bottom ──
  const todoHasW = (o) => {
    const id = String(o["Order ID"]);
    return !!(
      String(o["Weight(gm)"] || "").replace(/[^\d]/g, "") ||
      String(o["Sizes(Lxbxh)"] || "").trim() ||
      pendingShip[id]
    );
  };
  const todoHasT = (o) =>
    !!String(pendingTracking[String(o["Order ID"])] || o.shippingId || o["Shipping ID"] || "").trim();
  const todoIsCod = (o) => /cash|cod|advance/i.test(String(o["Payment Type"] || ""));
  const todoAgeDays = (o) => {
    const d = getOrderDate(o);
    return d ? (Date.now() - d.getTime()) / 86400000 : 0;
  };
  const TODO_STEPS = [
    { k: "confirm", label: "To confirm", hint: "Accept, reject or hold" },
    { k: "pack", label: "To pack", hint: "Confirmed · no weight or size yet", test: (o) => ["pack", "ship"].includes(phaseOf(o)) && !todoHasT(o) && !todoHasW(o) },
    { k: "notrack", label: "Packed, no tracking", hint: "Weight saved · add the India Post ID", test: (o) => ["pack", "ship"].includes(phaseOf(o)) && !todoHasT(o) && todoHasW(o) },
    { k: "stuck", label: "Shipped, not delivered", hint: "In transit 8+ days after ordering — check tracking", test: (o) => ["transit", "ofd", "ship"].includes(phaseOf(o)) && todoHasT(o) && todoAgeDays(o) >= 8 },
    { k: "codpay", label: "COD delivered, not received", hint: "Last 30 days · mark Money received when India Post pays", test: (o) => phaseOf(o) === "delivered" && todoIsCod(o) && todoAgeDays(o) <= 30 },
  ];
  const [todoFilter, setTodoFilter] = useState("");
  // Picking a phase / status filter replaces the checklist filter.
  useEffect(() => {
    setTodoFilter("");
  }, [statusFilter]);
  const todoCounts = useMemo(() => {
    const c = {};
    TODO_STEPS.forEach((t) => {
      if (t.test) c[t.k] = dueOrders.filter((o) => o["Order ID"] && t.test(o)).length;
    });
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dueOrders, pendingShip, pendingTracking]);
  const todoStep = TODO_STEPS.find((t) => t.k === todoFilter && t.test);
  const openTodo = (k) => {
    if (k === "confirm") return goToTab("confirm");
    setTodoFilter(k);
    goToTab("orders");
  };
  const visibleOrdersBase = todoStep
    ? sortByDate(dueOrders.filter((o) => o["Order ID"] && todoStep.test(o)), "asc")
    : packFilter
      ? listOrders.filter((o) => pickStateOf(o) === packFilter)
      : listOrders;
  // Thunder first, then Express, keeping the date order inside each group.
  // Delivered and closed orders have nothing left to rush, so they don't move.
  const fastRank = (o) =>
    isDeliveredOrder(o) || phaseOf(o) === "issues" ? 2 : isThunderOrder(o) ? 0 : isSpeedShip(o) ? 1 : 2;
  const visibleOrdersRaw = fastFirst
    ? [0, 1, 2].flatMap((k) => visibleOrdersBase.filter((o) => fastRank(o) === k))
    : visibleOrdersBase;
  // Pinned cards first (in pin order), then the rest as sorted.
  const visibleOrders = pinnedIds.length
    ? [
        ...pinnedIds
          .map((id) => visibleOrdersRaw.find((o) => String(o["Order ID"]) === id))
          .filter(Boolean),
        ...visibleOrdersRaw.filter((o) => !pinnedIds.includes(String(o["Order ID"]))),
      ]
    : visibleOrdersRaw;
  const ordersPageCount = Math.max(1, Math.ceil(visibleOrders.length / ordersPageSize));
  const ordersPageSafe = Math.min(ordersPage, ordersPageCount - 1);
  const ordersPageStart = ordersPageSafe * ordersPageSize;
  const renderedOrders = visibleOrders.slice(ordersPageStart, ordersPageStart + ordersPageSize);
  const goOrdersPage = (pg) => {
    setOrdersPage(Math.max(0, Math.min(ordersPageCount - 1, pg)));
    requestAnimationFrame(() => {
      const el = document.querySelector(".admin-orders-grid, .mo-table-wrap");
      if (el) window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 140, behavior: "smooth" });
    });
  };
  const ordersPager = visibleOrders.length > 0 && (
    <div className="mo-pager">
      <label className="mo-pager-size">
        <span>Show</span>
        <select
          value={ordersPageSize}
          onChange={(e) => pickOrdersPageSize(Number(e.target.value))}
          aria-label="Orders per page"
        >
          {[12, 24, 48, 96].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
        <span>per page</span>
      </label>
      <span className="mo-pager-info">
        {ordersPageStart + 1}–{Math.min(ordersPageStart + ordersPageSize, visibleOrders.length)} of{" "}
        {visibleOrders.length}
      </span>
      <span className="mo-pager-nav">
        <button
          type="button"
          onClick={() => goOrdersPage(ordersPageSafe - 1)}
          disabled={ordersPageSafe === 0}
          aria-label="Previous page"
        >
          <ChevronLeft size={16} />
        </button>
        <span className="mo-pager-page">
          {ordersPageSafe + 1} / {ordersPageCount}
        </span>
        <button
          type="button"
          onClick={() => goOrdersPage(ordersPageSafe + 1)}
          disabled={ordersPageSafe >= ordersPageCount - 1}
          aria-label="Next page"
        >
          <ChevronRight size={16} />
        </button>
      </span>
    </div>
  );


  // Book tab — resolve the pasted order IDs to actual orders (match by full ID
  // or the last digits, case-insensitive), preserving paste order.
  const bookMatchedOrders = (() => {
    const tokens = String(bookIdsRaw || "")
      .split(/[\s,;\n\r]+/)
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean);
    if (!tokens.length) return [];
    const seen = new Set();
    const out = [];
    tokens.forEach((tok) => {
      const hit = orders.find((o) => {
        const id = String(o["Order ID"] || "").toLowerCase();
        if (!id) return false;
        return id === tok || id.endsWith(tok) || tok.endsWith(id);
      });
      if (hit && !seen.has(hit["Order ID"])) {
        seen.add(hit["Order ID"]);
        out.push(hit);
      }
    });
    return out;
  })();
  const hasMoreOrders = false;

  // Orders still awaiting confirmation (by status OR legacy name tag).
  // Same set as the "To confirm" tab: unconfirmed + pending payment.
  const unconfirmedOrders = orders.filter(
    (o) => o["Order ID"] && (isUnconfirmedOrder(o) || phaseOf(o) === "confirm"),
  );
  // Newest first, grouped by day for the queue page.
  // Orders with a staged decision drop out of the queue until applied/undone.
  const cqStagedIds = new Set(cqStaged.map((x) => x.oid));
  // Customer history for the Confirm cards: every other order from the same
  // phone (last 10 digits), or the same email when there's no phone match.
  // A cancelled order that had a tracking ID was shipped and came back (RTO);
  // if it was COD the customer refused to pay at the door.
  const custHistory = useMemo(() => {
    const byPhone = new Map();
    const byEmail = new Map();
    const add = (m, k, o) => {
      if (!k) return;
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(o);
    };
    orders.forEach((o) => {
      add(byPhone, String(o["Phone Number"] || "").replace(/\D/g, "").slice(-10), o);
      add(byEmail, String(o["Email"] || "").trim().toLowerCase(), o);
    });
    return { byPhone, byEmail };
  }, [orders]);
  const customerRisk = (order) => {
    const oid = String(order["Order ID"] || "");
    const ph = String(order["Phone Number"] || "").replace(/\D/g, "").slice(-10);
    const em = String(order["Email"] || "").trim().toLowerCase();
    const seen = new Set([oid]);
    const past = [];
    [ph.length === 10 ? custHistory.byPhone.get(ph) : null, em ? custHistory.byEmail.get(em) : null].forEach((l) =>
      (l || []).forEach((o) => {
        const id = String(o["Order ID"] || "");
        if (!id || seen.has(id)) return;
        seen.add(id);
        past.push(o);
      }),
    );
    let delivered = 0, cancelled = 0, returned = 0, refusedCod = 0, open = 0, unconfirmed = 0, spent = 0;
    const rows = past
      .map((o) => {
        const st = String(o["Order Status"] || o.status || "");
        const trk = String(o.shippingId || o["Shipping ID"] || "").trim();
        const cod = /cash|cod|advance/i.test(String(o["Payment Type"] || ""));
        let k;
        if (/deliver|money received/i.test(st) && !/return/i.test(st)) k = "delivered";
        else if (/return|\brto\b/i.test(st) || (/cancel/i.test(st) && trk)) k = cod ? "refused" : "returned";
        else if (/cancel/i.test(st)) k = "cancelled";
        else if (/unconfirm|pending payment/i.test(st)) k = "unconfirmed";
        else k = "open";
        if (k === "delivered") {
          delivered += 1;
          spent += parseFloat(o["Total Amount"]) || 0;
        } else if (k === "refused") {
          refusedCod += 1;
          returned += 1;
        } else if (k === "returned") returned += 1;
        else if (k === "cancelled") cancelled += 1;
        else if (k === "unconfirmed") unconfirmed += 1;
        else open += 1;
        const d = getOrderDate(o);
        return { id: String(o["Order ID"]), k, st: st || "—", d, amt: parseFloat(o["Total Amount"]) || 0, cod };
      })
      .sort((a, b) => (b.d?.getTime() || 0) - (a.d?.getTime() || 0));
    // Tag: red if they ever refused / returned, green if they've received orders
    // with no returns, amber if they only cancel, grey when new.
    let tone, label;
    if (refusedCod) {
      tone = "bad";
      label = `Refused COD${refusedCod > 1 ? ` ×${refusedCod}` : ""}`;
    } else if (returned) {
      tone = "bad";
      label = `Returned${returned > 1 ? ` ×${returned}` : ""}`;
    } else if (delivered) {
      tone = "good";
      label = delivered >= 2 ? `Trusted · ${delivered} delivered` : "Trusted · 1 delivered";
    } else if (cancelled >= 2 || (cancelled && !open)) {
      tone = "warn";
      label = `Cancelled ${cancelled} before`;
    } else if (past.length) {
      tone = "neutral";
      label = `${past.length} earlier order${past.length === 1 ? "" : "s"}`;
    } else {
      tone = "new";
      label = "New customer";
    }
    return { tone, label, rows, total: past.length, delivered, cancelled, returned, refusedCod, open, unconfirmed, spent };
  };
  const cqSorted = sortByDate(
    unconfirmedOrders.filter((o) => !cqStagedIds.has(String(o["Order ID"]))),
    "desc",
  );
  const cqGroups = (() => {
    const today = new Date(liveNow);
    today.setHours(0, 0, 0, 0);
    const out = [];
    const byKey = {};
    cqSorted.forEach((o) => {
      const d = getOrderDate(o);
      let key = "Earlier";
      let label = "Earlier";
      if (d) {
        const day = new Date(d);
        day.setHours(0, 0, 0, 0);
        const diff = Math.round((today - day) / 86400000);
        key = day.toISOString();
        label =
          diff <= 0
            ? "Today"
            : diff === 1
              ? "Yesterday"
              : day.toLocaleDateString("en-IN", {
                  weekday: "short",
                  day: "numeric",
                  month: "short",
                });
      }
      if (!byKey[key]) {
        byKey[key] = { key, label, list: [] };
        out.push(byKey[key]);
      }
      byKey[key].list.push(o);
    });
    return out;
  })();

  // ── Confirm: multi-select + bulk status, and desktop keyboard shortcuts ──
  const [cqSel, setCqSel] = useState([]); // selected order IDs
  const [cqFocus, setCqFocus] = useState(""); // keyboard-focused card
  const [cqBulkBusy, setCqBulkBusy] = useState(false);
  const [cqKeysOpen, setCqKeysOpen] = useState(false);
  const cqFlat = cqGroups.flatMap((g) => g.list);
  const cqFlatIds = cqFlat.map((o) => String(o["Order ID"]));
  // Drop selections / focus for cards that left the queue.
  const cqSelLive = cqSel.filter((id) => cqFlatIds.includes(id));
  const toggleCqSel = (oid) =>
    setCqSel((p) => (p.includes(oid) ? p.filter((x) => x !== oid) : [...p, oid]));
  const isPrepaid = (o) => cqPay(o).k === "paid";
  const cqBulk = async (act, status) => {
    const list = cqFlat.filter((o) => cqSelLive.includes(String(o["Order ID"])));
    if (!list.length || cqBulkBusy) return;
    if (act === "delete") {
      const names = list
        .slice(0, 8)
        .map((o) => `• ${String(o["Customer Name"] || "—").replace(/\s*\(unconfirmed\)\s*/i, "")} · ${o["Order ID"]}`)
        .join("\n");
      if (
        !(await ask({ title: `Delete ${list.length} order${list.length === 1 ? "" : "s"}?`, body: `${names}${list.length > 8 ? `\n…and ${list.length - 8} more` : ""}\n\nYou can undo each one from the list below.`, yes: "Delete", danger: true }))
      )
        return;
      setCqBulkBusy(true);
      let done = 0;
      try {
        for (const o of list) {
          // eslint-disable-next-line no-await-in-loop
          if (await doCq(o, "delete", null, { bulk: true })) done += 1;
        }
        setCqSel([]);
      } finally {
        setCqBulkBusy(false);
      }
      const failed = list.length - done;
      showToast(
        failed ? `Deleted ${done} · ${failed} couldn't be deleted — try again.` : `Deleted ${done} order${done === 1 ? "" : "s"} ✓`,
        failed ? "error" : "success",
      );
      return;
    }
    const st = act === "accept" ? "Processing" : act === "reject" ? "Cancelled" : status;
    if (
      (act === "reject" || list.length > 3) &&
      !(await ask({ title: `Move ${list.length} order${list.length === 1 ? "" : "s"} to ${st}?`, body: `${cqEmail && (act === "accept" || act === "reject") ? "Customers with an email will be notified. " : ""}Each one can still be undone from the list below.`, yes: "Move", danger: act === "reject" }))
    )
      return;
    setCqBulkBusy(true);
    try {
      for (const o of list) {
        // eslint-disable-next-line no-await-in-loop
        await doCq(o, act, status);
      }
      setCqSel([]);
    } finally {
      setCqBulkBusy(false);
    }
  };
  const cqKeyRef = useRef(null);
  cqKeyRef.current = (e) => {
    if (activeTab !== "confirm") return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (document.querySelector(".bill-modal-overlay, dialog[open]")) return; // a pop-up is open
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
    const k = e.key;
    const ids = cqFlatIds;
    const idx = ids.indexOf(cqFocus);
    const focusAt = (i) => {
      const id = ids[Math.max(0, Math.min(ids.length - 1, i))];
      if (!id) return;
      setCqFocus(id);
      document
        .querySelector(`[data-cq-oid="${id}"]`)
        ?.scrollIntoView({ block: "center", behavior: "smooth" });
    };
    const cur = cqFlat[idx];
    const sel = cqSelLive.length > 0;
    const run = (fn) => {
      e.preventDefault();
      fn();
    };
    if (k === "j" || k === "ArrowDown") return run(() => focusAt(idx < 0 ? 0 : idx + 1));
    if (k === "k" || k === "ArrowUp") return run(() => focusAt(idx < 0 ? 0 : idx - 1));
    if (k === "?") return run(() => setCqKeysOpen((v) => !v));
    if (k === "Escape") return run(() => (cqKeysOpen ? setCqKeysOpen(false) : setCqSel([])));
    if (k === "x" && cur) return run(() => toggleCqSel(String(cur["Order ID"])));
    if (k === "p") return run(() => setCqSel(cqFlat.filter(isPrepaid).map((o) => String(o["Order ID"]))));
    if (k === "s") return run(() => setCqSel(cqSelLive.length === ids.length ? [] : ids));
    const act = k === "a" ? "accept" : k === "r" ? "reject" : k === "h" ? "hold" : "";
    if (!act) return;
    if (sel) return run(() => (act === "hold" ? cqBulk("status", "On hold") : cqBulk(act)));
    if (!cur) return;
    run(() => {
      focusAt(idx + 1 < ids.length ? idx + 1 : idx - 1);
      if (act === "hold") setQueuedStatus(cur, "On hold");
      else if (act === "reject") rejectOrder(cur);
      else acceptOrder(cur);
    });
  };
  useEffect(() => {
    const f = (e) => cqKeyRef.current?.(e);
    window.addEventListener("keydown", f);
    return () => window.removeEventListener("keydown", f);
  }, []);


  // ── Merge orders of the same customer into one ──────────────────────────
  // Groups the current (filtered) order list by phone number. Any customer
  // with 2+ live (non-cancelled) orders can be merged into a single order:
  // book lines are combined, the subtotal is summed, and delivery + COD
  // handling (₹29) are recomputed on the merged total via the same checkout
  // tiers used on the bag page.
  const normMergePhone = (p) => String(p || "").replace(/\D/g, "").slice(-10);
  const isMergeableOrder = (o) =>
    !/cancel|return|merged/i.test(String(o["Order Status"] || ""));

  const mergeGroups = (() => {
    const byPhone = {};
    // Group strictly within the current filtered result set so a customer only
    // appears when 2+ of their orders actually match the active filters.
    filteredOrders.forEach((o) => {
      if (!isMergeableOrder(o)) return;
      const key = normMergePhone(o["Phone Number"]);
      if (!key || key.length < 10) return;
      (byPhone[key] = byPhone[key] || []).push(o);
    });
    return Object.entries(byPhone)
      .filter(([, arr]) => arr.length >= 2)
      .map(([phone, arr]) => ({ phone, orders: arr }));
  })();

  const computeMergedOrder = (group) => {
    const grpOrders = group.orders;
    // Combine identical books (same name + unit price) across all orders.
    const map = new Map();
    grpOrders.forEach((o) => {
      (o.parsedBooks || []).forEach((b) => {
        const key = `${b.name}__${b.price}`;
        const prev =
          map.get(key) ||
          { name: b.name, price: b.price, quantity: 0, total: 0 };
        prev.quantity += b.quantity || 0;
        prev.total += b.total || b.price * (b.quantity || 0) || 0;
        map.set(key, prev);
      });
    });
    const books = Array.from(map.values());
    const subtotal = books.reduce((s, b) => s + (b.total || 0), 0);
    const numOf = (o, k) => {
      const v = parseFloat(String(o[k] ?? "").replace(/[^\d.-]/g, ""));
      return Number.isFinite(v) ? v : 0;
    };
    const sumCol = (k) => grpOrders.reduce((s, o) => s + numOf(o, k), 0);
    const isCodOrder = (o) => /cash|cod/i.test(o["Payment Type"] || "");
    const isCOD = grpOrders.some(isCodOrder);

    // Every charge is carried over exactly as each order was billed — nothing
    // is recalculated on the combined amount, so merging never changes what
    // the customer pays (no new Handling fee, no bigger COD fee).
    const mrpTotal = sumCol("Total MRP");
    const itemDiscount = sumCol("Item Discount") || (mrpTotal > 0 ? Math.max(0, mrpTotal - subtotal) : 0);
    const deliveryCharge = sumCol("Delivery Charge");
    const handlingCare = sumCol("Handling & Care");
    const giftFee = sumCol("Gift Wrap Charge");
    const bookmarkFee = sumCol("Bookmark Charge");
    const packFee = grpOrders.reduce((t, o) => t + safePackOf(o).fee, 0);
    const packOn = grpOrders.some((o) => safePackOf(o).on);
    const quickReadsTotal = sumCol("QuickReads Total");
    const offerDiscount = sumCol("Offer Discount");
    const couponDiscount = sumCol("Coupon Discount");
    const walletApplied = sumCol("Wallet Applied");
    const codFee = sumCol("COD Fee");

    // Each order's own bill total (the column, else rebuilt from its parts).
    const orderTotal = (o) => {
      const t = numOf(o, "Total Amount");
      if (t > 0) return t;
      const sub = numOf(o, "Subtotal") || (o.parsedBooks || []).reduce((s, b) => s + (b.total || 0), 0);
      return Math.max(
        0,
        sub + numOf(o, "Delivery Charge") + numOf(o, "Gift Wrap Charge") + numOf(o, "Bookmark Charge") +
          safePackOf(o).fee + numOf(o, "QuickReads Total") + numOf(o, "COD Fee") -
          numOf(o, "Offer Discount") - numOf(o, "Coupon Discount") - numOf(o, "Wallet Applied"),
      );
    };
    // What is still to be collected at the door for each order: prepaid
    // orders 0; COD orders their COD Collectible (already net of any advance).
    const advanceOf = (o) =>
      /^\s*yes/i.test(String(o["Advance Paid"] || "")) ? numOf(o, "Advance Amount") || 99 : 0;
    const collectOf = (o) => {
      if (!isCodOrder(o)) return 0;
      const col = numOf(o, "COD Collectible");
      return col > 0 ? col : Math.max(0, orderTotal(o) - advanceOf(o));
    };
    const total = Math.round(grpOrders.reduce((s, o) => s + orderTotal(o), 0));
    const codCollectible = Math.round(grpOrders.reduce((s, o) => s + collectOf(o), 0));
    // Already paid = prepaid orders in full + advances paid on COD orders.
    const paidAlready = Math.max(0, total - codCollectible);

    // Most-recent order supplies the address / name for the merged order.
    const primary = grpOrders.reduce((a, b) => {
      const ta = getOrderDate(a)?.getTime() || 0;
      const tb = getOrderDate(b)?.getTime() || 0;
      return tb > ta ? b : a;
    }, grpOrders[0]);
    // Delivery: Thunder beats Faster beats Standard — keep that order's label.
    const delivOf = (o) => String(o["Delivery Type"] || "");
    const deliveryType =
      delivOf(grpOrders.find((o) => /thunder/i.test(delivOf(o))) || {}) ||
      delivOf(grpOrders.find((o) => /faster|express/i.test(delivOf(o))) || {}) ||
      delivOf(primary) ||
      "Standard Delivery";
    const isFaster = /thunder|faster|express/i.test(deliveryType);

    // Add-ons: gift wrap if any order had it; bookmarks added up.
    const addons = grpOrders.map((o) => parseAddonsField(String(o["Gift Wrap"] || "")));
    const bookmarkQty = addons.reduce((n, a) => n + (a.bookmarkQty || 0), 0) || sumCol("Bookmark Qty");
    const bookmarkFree = addons.reduce((n, a) => n + (a.bookmarkFree || 0), 0);
    const giftMsg = [...new Set(addons.map((a) => a.message).filter(Boolean))].join(" / ");
    const giftFieldStr = encodeAddonsField({
      giftOn: addons.some((a) => a.giftOn),
      bookmarkQty,
      bookmarkFree: Math.min(bookmarkFree || bookmarkQty, bookmarkQty),
      message: giftMsg,
    });

    // First non-empty value of a column, most-recent order first.
    const byRecent = [primary, ...grpOrders.filter((o) => o !== primary)];
    const firstOf = (k) => {
      for (const o of byRecent) {
        const v = String(o[k] ?? "").trim();
        if (v) return v;
      }
      return "";
    };
    const joinOf = (k, sep = " | ") =>
      [...new Set(grpOrders.map((o) => String(o[k] ?? "").trim()).filter(Boolean))].join(sep);

    const booksListStr = books
      .map(
        (b, i) =>
          `${i + 1}. ${b.name} | Qty: ${b.quantity} | ₹${b.price} each | Total: ₹${b.total}`,
      )
      .join("\n");
    return {
      orders: grpOrders,
      books,
      subtotal,
      isCOD,
      isFaster,
      deliveryType,
      deliveryCharge,
      handlingCare,
      codFee,
      giftFee,
      bookmarkFee,
      packFee,
      packOn,
      bookmarkQty,
      giftFieldStr,
      quickReadsTotal,
      offerDiscount,
      couponDiscount,
      walletApplied,
      mrpTotal,
      itemDiscount,
      codCollectible,
      paidAlready,
      total,
      primary,
      booksListStr,
      firstOf,
      joinOf,
    };
  };

  const performMerge = async () => {
    if (!mergeGroup) return;
    if (!SHEET_EDIT_API_URL) {
      showToast("Merge needs the Sheet edit endpoint. Deploy docs/sheet-edit-apps-script.gs and set SHEET_EDIT_API_URL.", "error");
      return;
    }
    const m = computeMergedOrder(mergeGroup);
    const primary = m.primary;
    const newId = `MRG${Date.now()}`;
    setMerging(true);
    try {
      // 1 — Append the new merged order (header-keyed, via Apps Script).
      const now = new Date();
      // Every column filled the way checkout fills a single order.
      const phone = primary["Phone Number"] || "";
      const allPrepaid = !m.isCOD;
      await appendOrderRow({
        Timestamp: formatDateForSheet(now),
        "Order ID": newId,
        "Phone Number": phone,
        "Alternate number": m.firstOf("Alternate number"),
        "Receiver Number": m.firstOf("Receiver Number"),
        Email: m.firstOf("Email"),
        "Total Amount": String(m.total),
        "Gift Wrap Note": m.joinOf("Gift Wrap Note", " / "),
        "Customer Name": primary["Customer Name"] || "",
        "Shipping ID": "",
        Pincode: primary["Pincode"] || "",
        City: primary["City"] || "",
        Address: primary["Address"] || "",
        "Books List": m.booksListStr,
        "Payment Type": allPrepaid
          ? primary["Payment Type"] || "Prepaid"
          : m.orders.find((o) => /cash|cod/i.test(o["Payment Type"] || ""))["Payment Type"],
        "Order Status": "Processing",
        "Delivery Type": m.deliveryType,
        "Total MRP": m.mrpTotal > 0 ? String(m.mrpTotal) : "",
        "Item Discount": String(m.itemDiscount),
        Subtotal: String(m.subtotal),
        "Offer Discount": String(m.offerDiscount),
        "Coupon Discount": String(m.couponDiscount),
        "Wallet Applied": String(m.walletApplied),
        "Handling & Care": String(m.handlingCare),
        "Bookmark Qty": String(m.bookmarkQty),
        "Bookmark Charge": String(m.bookmarkFee),
        // Keep the safe packaging add-on on the merged parcel.
        ...(m.packOn
          ? { "Safe Packaging": m.packFee > 0 ? `Yes · ₹${m.packFee}` : "Yes · Free" }
          : {}),
        "QuickReads Total": String(m.quickReadsTotal),
        "COD Fee": String(m.codFee),
        // Money already paid online (prepaid orders + ₹99 advances) rides as
        // the advance, so the door only collects the COD balance.
        "Advance Amount": m.isCOD ? String(m.paidAlready) : "0",
        "COD Collectible": String(m.isCOD ? m.codCollectible : 0),
        Comment: m.joinOf("Comment"),
        "Advance Paid": m.isCOD && m.paidAlready > 0 ? "Yes" : "",
        TinyURL: phone ? `https://www.thebookx.in/profile/${phone}/orders/${newId}` : "",
        "Delivery Charge": String(m.deliveryCharge),
        State: primary["State"] || "",
        "Gift Wrap": m.giftFieldStr,
        "Gift Wrap Charge": String(m.giftFee),
        "Offer Applied": `Merged from ${m.orders.length} orders: ${m.orders
          .map((o) => o["Order ID"])
          .join(", ")}${m.joinOf("Offer Applied") ? ` · ${m.joinOf("Offer Applied")}` : ""}`,
        "User Agent": primary["User Agent"] || "",
        "Order Comment": m.joinOf("Order Comment"),
        Coupons: m.joinOf("Coupons", ", "),
      });

      // 2 — Cancel each original order, noting where it went.
      for (const o of m.orders) {
        await updateOrderRow(o["Order ID"], {
          "Order Status": "Cancelled",
          Comment: `Merged into ${newId}`,
        });
      }

      showToast(
        `Merged ${m.orders.length} orders into ${newId} · ₹${m.total}`,
        "success",
      );
      setMergeGroup(null);
      setTimeout(fetchOrders, 1500);
    } catch (e) {
      console.error("Merge failed:", e);
      showToast("Merge failed. Please try again.", "error");
    } finally {
      setMerging(false);
    }
  };

  // Reset the lazy window whenever the filtered set / pick-tab / sort changes.
  useEffect(() => {
    setOrdersVisible(ORDERS_BATCH);
  }, [
    searchQuery,
    statusFilter,
    paymentFilter,
    dateFrom,
    dateTo,
    selectedDate,
    orderPickFilter,
    sortOrder,
  ]);

  // Grow the window by a batch when the sentinel scrolls into view.
  useEffect(() => {
    const el = ordersSentinelRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting)
          setOrdersVisible((v) => v + ORDERS_BATCH);
      },
      { rootMargin: "320px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ordersVisible, listOrders.length, activeTab, orderView]);

  if (loading) {
    return <OrdersLoader />;
  }

  // Shared order-card renderer — used by BOTH the Orders grid and the
  // Dispatch queue so the dispatch list shows the exact same cards.
  // Tiny collapsed card — name, status, price, books only. Click opens the full
  // bill/details; the whole card is clickable to the order's detail flow.
  // Collapsed card: one tidy row (delivery-app style). Tap → it opens as the
  // full card with its details; the pin keeps it on top.
  const renderCompactCard = (order, idx) => {
    const orderId = order["Order ID"];
    if (openCardId === orderId) return renderOrderCard(order, idx);
    const books = order.parsedBooks || [];
    const status = String(order["Order Status"] || "").trim() || "—";
    const total = Number(order.revenue || 0);
    const name = String(order["Customer Name"] || "")
      .replace(/\s*\(unconfirmed\)\s*/i, "")
      .trim();
    const pay = payModeOf(order["Payment Type"], order["Advance Paid"]);
    const payT = pay === "cod" ? "COD" : pay === "advance" ? "₹99 paid" : "Paid";
    const pinned = pinnedIds.includes(String(orderId));
    const d = getOrderDate(order);
    const when = d ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "";
    const place = [order["City"], order["State"]].map((x) => String(x || "").trim()).filter(Boolean).join(", ");
    const nBooks = books.reduce((n, b) => n + (Number(b.quantity) || 1), 0);
    const tid = String(order.shippingId || "").trim().toUpperCase();
    const dl = canSetDelivery(order) ? deliveryOf(order) : null;
    return (
      <motion.div
        key={`crow-${orderId}`}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.18 }}
        className="odr"
        onClick={(e) => {
          if (e.target.closest("button, a")) return;
          setOpenCardId(orderId);
        }}
        role="button"
        tabIndex={0}
        aria-expanded={false}
        aria-label={`Open order ${orderId}`}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            setOpenCardId(orderId);
          }
        }}
      >
        <span className="odr-cover" aria-hidden="true">
          {books[0] && <BookCoverImg thumb src={getBookImage(books[0].name)} name={books[0].name} author={books[0].author} loading="lazy" />}
          {nBooks > 1 && <em>{nBooks}</em>}
        </span>
        <span className="odr-who">
          <span className="odc-nameline">
            <b>
              {pinned && <Pin size={13} aria-label="Pinned" />}
              {name || "Customer"}
            </b>
            {orderLinkButton(order)}
          </span>
          <small>{[place, when].filter(Boolean).join(" · ")}</small>
        </span>
        <span className="odr-books">{books.map((b) => b.name).join(", ") || "No books listed"}</span>
        <span className="odr-ship">
          <b className={tid ? "" : "none"}>{tid || "No tracking"}</b>
          <small className={dl?.late ? "bad" : ""}>{dl?.by ? `${dl.late ? "Overdue since" : "Deliver by"} ${fmtIstDay(dl.by)}` : ""}</small>
        </span>
        <span className="odr-st" style={{ "--st": moStatusColor(status) }}>
          <i aria-hidden="true" /> {status}
        </span>
        <span className="odr-amt">
          <b>₹{total.toLocaleString("en-IN")}</b>
          <small className={pay}>{payT}</small>
        </span>
        <button type="button" className="odr-more" aria-label={`More actions for ${name || "this order"}`} aria-haspopup="dialog" onClick={() => setCardMenuId(orderId)}>
          <MoreVertical size={18} />
        </button>
      </motion.div>
    );
  };

  // Everything else you can do with an order, grouped, in one sheet.
  const renderOrderMenu = (order) => {
    const orderId = order["Order ID"];
    const books = order.parsedBooks || [];
    const isCOD = /cash|cod/i.test(order["Payment Type"] || "");
    const phone = String(order["Phone Number"] || "").replace(/\D/g, "").slice(-10);
    const pinned = pinnedIds.includes(String(orderId));
    const close = () => setCardMenuId(null);
    return (
      <AdminSheet
        className="odc-menu"
        side
        title={String(order["Customer Name"] || "").replace(/\s*\(unconfirmed\)/i, "").trim() || "Order"}
        sub={`${orderId} · ${order["Order Status"] || "Processing"}`}
        onClose={close}
      >
          <section>
            <h4>Order</h4>
        <button type="button" className="odc-mi" onClick={() => { close(); openEditModal(order); }}>
          <Edit size={18} /> Edit order
        </button>
                                      <button
                                        type="button"
                                                                                className="odc-mi"
                                        onClick={() => {
                                          setBillOrderId(orderId);
                                          setCardMenuId(null);
                                        }}
                                      >
                                        <Receipt size={18} /> Order bill
                                      </button>
        <button type="button" className="odc-mi" onClick={() => { close(); togglePin(orderId); }}>
          <Pin size={18} /> {pinned ? "Unpin" : "Pin to top"}
        </button>
                                      <button
                                        type="button"
                                                                                className="odc-mi"
                                        onClick={() => {
                                          setHistoryOrder(order);
                                          setCardMenuId(null);
                                        }}
                                      >
                                        <History size={18} /> Status history
                                      </button>
          </section>
          <section>
            <h4>Books</h4>
                                      <button
                                        type="button"
                                                                                className="odc-mi"
                                        onClick={() => {
                                          openReplaceBook(order);
                                          setCardMenuId(null);
                                        }}
                                      >
                                        <RefreshCw size={18} /> Replace a book
                                      </button>
                                      <button
                                        type="button"
                                                                                className="odc-mi"
                                        onClick={() => {
                                          openAddBook(order);
                                          setCardMenuId(null);
                                        }}
                                      >
                                        <Plus size={18} /> Add a book
                                      </button>
                                      <button
                                        type="button"
                                                                                className="odc-mi"
                                        onClick={() => {
                                          openRemoveBook(order);
                                          setCardMenuId(null);
                                        }}
                                      >
                                        <Minus size={18} /> Remove a book
                                      </button>
          </section>
          <section>
            <h4>Customer</h4>
        {phone.length === 10 && (
          <a className="odc-mi" href={`tel:+91${phone}`}>
            <Phone size={18} /> Call {phone}
          </a>
        )}
        {String(order["Email"] || "").trim() && (
          <button type="button" className="odc-mi" onClick={() => { close(); setEmailTplOpen(null); setEmailTplOrder(order); }}>
            <Mail size={18} /> Email
          </button>
        )}
        <button type="button" className="odc-mi" onClick={() => { close(); openCustomerLookup(order["Phone Number"]); }}>
          <User size={18} /> Profile and past orders
        </button>
        <a className="odc-mi" href={`/profile/${phone}/orders/${encodeURIComponent(orderId)}`} target="_blank" rel="noopener noreferrer">
          <ExternalLink size={18} /> See their order page
        </a>
                                      <button
                                        type="button"
                                                                                className="odc-mi"
                                        onClick={() => {
                                          const first =
                                            String(order["Customer Name"] || "").replace(/\(unconfirmed\)/i, "").trim().split(/\s+/)[0] || "there";
                                          openWhatsApp(
                                            order["Phone Number"],
                                            `Hi ${first}, see and track your TheBookX order ${orderId} here: ${goOrder(orderId, order["Phone Number"])} 📦📚`,
                                          );
                                          setCardMenuId(null);
                                        }}
                                      >
                                        <Send size={18} /> Send order link
                                      </button>
                                      <button
                                        type="button"
                                                                                className="odc-mi"
                                        onClick={() => {
                                          const url = goOrder(orderId, order["Phone Number"]);
                                          navigator.clipboard?.writeText(url).then(
                                            () => showToast("Order page link copied", "success"),
                                            () => showToast(url, "info"),
                                          );
                                          setCardMenuId(null);
                                        }}
                                      >
                                        <Route size={18} /> Copy order link
                                      </button>
          </section>
          <section>
            <h4>Shipping</h4>
        <button type="button" className="odc-mi" onClick={() => { close(); setParcelOpenId(orderId); }}>
          <Package size={18} /> Weight, size and tracking ID
        </button>
        <button type="button" className="odc-mi" onClick={() => { close(); toggleDispatch(orderId); }}>
          <ListPlus size={18} /> {dispatchIds.includes(orderId) ? "Remove from dispatch" : "Add to dispatch"}
        </button>
        <button type="button" className="odc-mi" onClick={() => { close(); setBookOrder(order); }}>
          <Truck size={18} /> {bookedOrders[orderId] ? "Booked on India Post" : "Book on India Post"}
        </button>
                                                                            {[false, true].map((mono) => (
                                        <button
                                          key={mono ? "bw" : "col"}
                                          type="button"
                                                                                    className="odc-mi"
                                          onClick={() => {
                                            downloadSingleLabel(order, mono);
                                            setCardMenuId(null);
                                          }}
                                        >
                                          {mono ? <Printer size={18} /> : <Download size={18} />}{" "}
                                          {mono ? "Label · black & white" : "Download label"}
                                        </button>
                                      ))}
        <a className="odc-mi" href={`https://tracking.thebookx.in/?id=${encodeURIComponent(orderId)}`} target="_blank" rel="noreferrer">
          <Route size={18} /> Customer&apos;s tracking page
        </a>
        {pinnedMapOf(order) && (
          <a className="odc-mi" href={pinnedMapOf(order)} target="_blank" rel="noopener noreferrer">
            <MapPin size={18} /> Pinned map{addrTypeOf(order) ? ` · ${addrTypeOf(order)}` : ""}
          </a>
        )}
                                                                            <button
                                        type="button"
                                                                                className="odc-mi"
                                        onClick={() => {
                                          copyToClipboard(
                                            buildIpAutofillJson(order, books, isCOD),
                                            `cardjson-${orderId}`,
                                          );
                                          setCardMenuId(null);
                                        }}
                                      >
                                        <Copy size={18} /> Copy JSON
                                      </button>
          </section>
          <section>
            <h4>Money and cancelling</h4>
                                      {walletBill(order) && (
                                        <button
                                          type="button"
                                                                                    className="odc-mi"
                                          onClick={async () => {
                                            setCardMenuId(null);
                                            const ph = String(order["Phone Number"] || "").replace(/\D/g, "").slice(-10);
                                            showToast("Fetching wallet balance…", "info");
                                            try {
                                              const bal = await readWalletBalance(ph);
                                              if (bal > 0) setWalletUse({ order, balance: bal });
                                              else showToast("Wallet is empty for this customer", "info");
                                            } catch {
                                              showToast("Couldn't read the wallet, try again", "error");
                                            }
                                          }}
                                        >
                                          <Wallet size={18} /> Wallet balance · use on this order
                                        </button>
                                      )}
                                                                            <button
                                        type="button"
                                                                                className="odc-mi"
                                        onClick={() => {
                                          openPayRefund(order);
                                          setCardMenuId(null);
                                        }}
                                      >
                                        {isRefundDone(order["Order Status"]) ? (
                                          <>
                                            <CheckCircle size={18} /> Refund done · message
                                          </>
                                        ) : isRefundInProcess(order["Order Status"]) ? (
                                          <>
                                            <Wallet size={18} /> Refund now
                                          </>
                                        ) : (
                                          <>
                                            <RotateCcw size={18} /> Process refund
                                          </>
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                                                                className="odc-mi"
                                        onClick={() => {
                                          setCancelChoiceOrder(order);
                                          setCardMenuId(null);
                                        }}
                                      >
                                        <X size={18} /> Cancel order
                                      </button>
                                                                            <button
                                        type="button"
                                                                                className="odc-mi danger"
                                        onClick={() => { close(); confirmDeleteOrder(order); }}
                                      >
                                        <Trash2 size={18} /> Delete permanently
                                      </button>
          </section>
      </AdminSheet>
    );
  };

  const renderOrderCard = (order, idx, selCtx = null) => {
                        const orderId = order["Order ID"];
                        const held = String(order["Order Status"] || "").toLowerCase() === HOLD_STATUS.toLowerCase();
                        const heldNote = held ? holdNoteOf(order) : "";
                        const holdWhy = holdReasonOf(heldNote)?.label || heldNote;
                        const books = order.parsedBooks || [];
                        const pnl = order.pnl;
                        const hasTracking =
                          order.shippingId &&
                          String(order.shippingId).trim() !== "";
                        const tinyUrl = order["TinyURL"];
                        const hasTinyUrl =
                          tinyUrl && String(tinyUrl).trim() !== "";
                        const fullAddress = [
                          order["Address"],
                          order["City"],
                          order["State"],
                        ]
                          .filter(Boolean)
                          .join(", ");
                        const addressLine = order["Pincode"]
                          ? `${fullAddress} - ${order["Pincode"]}`
                          : fullAddress;

                        const isPacked = !!packedOrders[orderId];
                        const pickedCount = books.reduce(
                          (n, _b, i) =>
                            n + (pickChecked[bookKey(orderId, i)] ? 1 : 0),
                          0,
                        );
                        // Relative age of the order for the card badge.
                        // Counted in CALENDAR days (not rolling 24h): an order
                        // placed at 1:21 PM is "Today" until midnight, then
                        // becomes 1 day old at 12:00 AM the next calendar day.
                        const orderDate = getOrderDate(order);
                        const startOfDay = (dt) => {
                          const x = new Date(dt);
                          x.setHours(0, 0, 0, 0);
                          return x.getTime();
                        };
                        const calDaysAgo = orderDate
                          ? Math.round(
                              (startOfDay(new Date()) - startOfDay(orderDate)) /
                                86400000,
                            )
                          : 0;
                        let agoLabel = "";
                        if (orderDate) {
                          agoLabel =
                            calDaysAgo <= 0
                              ? "Today"
                              : calDaysAgo === 1
                                ? "1 day"
                                : `${calDaysAgo} days`;
                        }
                        const isCOD = /cash|cod/i.test(
                          order["Payment Type"] || "",
                        );
                        // "Prepaid" = a COD order whose ₹99 advance is already
                        // paid online (partial prepaid) — coloured distinctly
                        // from plain COD and full-online (UPI) orders.
                        const advancePaid = /^\s*yes/i.test(
                          String(order["Advance Paid"] || ""),
                        );
                        // Terminal orders (Delivered / Cancelled) collapse to a
                        // 2-line summary — no covers, tracking or actions needed.
                        const isTerminal = /delivered|cancel/i.test(
                          String(order.status || order["Order Status"] || ""),
                        );
                        // Urgency — an order must not sit "In Transit" WITHOUT a
                        // tracking ID for more than a calendar day. Once it does,
                        // it turns into a red high-priority card so the operator
                        // adds the tracking ID immediately.
                        const inTransit = /in\s*transit/i.test(
                          String(order.status || order["Order Status"] || ""),
                        );
                        const isUrgentNoTrack =
                          !isTerminal &&
                          inTransit &&
                          !hasTracking &&
                          calDaysAgo >= 1;
                        const oidStr = String(orderId || "");

                        // Selection can be driven by the global card-select mode
                        // (Orders tab) or by an injected context (Dispatch queue),
                        // so the same card shows one inline checkbox in both.
                        const selMode = selCtx ? selCtx.mode : cardSelectMode;
                        const isSelected = selCtx
                          ? selCtx.selected
                          : cardSelectMode && selectedIds.includes(orderId);
                        const toggleCardSelect = selCtx
                          ? selCtx.toggle
                          : () =>
                              setSelectedIds((prev) =>
                                prev.includes(orderId)
                                  ? prev.filter((x) => x !== orderId)
                                  : [...prev, orderId],
                              );

                        return (
                          <motion.div
                            key={orderId || idx}
                            initial={{ opacity: 0, y: 18, scale: 0.985 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{
                              duration: 0.36,
                              ease: EASE_OUT,
                              delay: Math.min((idx % ORDERS_BATCH) * 0.035, 0.32),
                            }}
                            className={`odc${isThunderOrder(order) ? " is-thunder" : ""}${isSelected ? " selected" : ""}${
                              pendingTracking[orderId] || pendingStatus[orderId] ? " is-unsaved" : ""
                            }${openCardId === orderId && !selMode ? " is-open" : ""}`}
                            style={{ "--st": moStatusColor(order.status) }}
                            // Long-press to select is off: select only via
                            // the select button / checkbox.
                            // Tap anywhere that isn't a control → open the
                            // order detail (deep-linked as ?order=ID).
                            onClick={(e) => {
                              if (selMode) return;
                              // Portaled sheets (bill, menus) still bubble here
                              // through React — only real taps on the card count.
                              if (!e.currentTarget.contains(e.target)) return;
                              if (
                                e.target.closest(
                                  "button, a, input, select, textarea, label, summary, details, [role='button'], .mo2-parcel, .mo-card-inline",
                                )
                              )
                                return;
                              // Expand / collapse the card in place.
                              setOpenCardId((id) => (id === orderId ? null : orderId));
                            }}
                            // WCAG 2.1.1: the card opens from the keyboard too
                            // (Enter / Space on the card itself, not its controls).
                            tabIndex={selMode ? undefined : 0}
                            aria-expanded={selMode ? undefined : openCardId === orderId}
                            aria-label={`Order ${orderId}${order["Customer Name"] ? `, ${order["Customer Name"]}` : ""}`}
                            onKeyDown={(e) => {
                              if (selMode || e.target !== e.currentTarget) return;
                              if (e.key === "Enter" || e.key === " ") {
                                e.preventDefault();
                                setOpenCardId((id) => (id === orderId ? null : orderId));
                              }
                            }}
                          >
                            {/* Who and where · where the order stands */}
                            <div
                              className="odc-head"
                              onClick={(e) => {
                                if (selMode) {
                                  e.stopPropagation();
                                  toggleCardSelect();
                                }
                              }}
                              style={selMode ? { cursor: "pointer" } : undefined}
                            >
                              {selMode && (
                                <button
                                  type="button"
                                  className={`odc-check${isSelected ? " on" : ""}`}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleCardSelect();
                                  }}
                                  aria-pressed={isSelected}
                                  aria-label={isSelected ? "Deselect" : "Select"}
                                >
                                  {isSelected && <Check size={14} strokeWidth={3} />}
                                </button>
                              )}
                              <div className="odc-who">
                                <span className="odc-nameline">
                                <span className="odc-name" title={order["Customer Name"] || ""}>
                                  {pinnedIds.includes(String(orderId)) && <Pin size={14} aria-label="Pinned" />}
                                  {String(order["Customer Name"] || "").replace(/\s*\(unconfirmed\)/i, "").trim() || "—"}
                                </span>
                                {orderLinkButton(order)}
                                </span>
                                <span className="odc-line">
                                  <button
                                    type="button"
                                    className="odc-copy"
                                    title="Copy number"
                                    onClick={() => copyToClipboard(String(order["Phone Number"] || ""), `phone-${idx}`)}
                                  >
                                    {order["Phone Number"] || "No number"}
                                    {copiedId === `phone-${idx}` ? <Check size={13} /> : <Copy size={13} />}
                                  </button>
                                  <button
                                    type="button"
                                    className="odc-copy odc-id"
                                    title={`Copy order ID ${orderId}`}
                                    onClick={() => copyToClipboard(oidStr, `oid-${idx}`)}
                                  >
                                    {copiedId === `oid-${idx}` ? "Copied" : `#${oidStr.slice(-6)}`}
                                  </button>
                                </span>
                              </div>
                              <div className="odc-state">
                                <div className="odc-status">
                                  <i aria-hidden="true" />
                                  <select
                                      className="odc-status-sel"
                                      aria-label="Order status"
                                      value={order.status || "Processing"}
                                      title="Change status (queued — push to save)"
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        patchLocalOrder(orderId, { "Order Status": val, status: val });
                                        setPendingStatus((prev) => ({ ...prev, [orderId]: val }));
                                      }}
                                    >
                                      {order.status && !TRACK_STATUS_OPTIONS.includes(order.status) && (
                                        <option value={order.status}>{order.status}</option>
                                      )}
                                      {TRACK_STATUS_OPTIONS.map((s) => (
                                        <option key={s} value={s}>
                                          {s}
                                        </option>
                                      ))}
                                    </select>
                                  <ChevronDown size={15} aria-hidden="true" />
                                </div>
                                {orderDate && (
                                  <span
                                    className={`odc-age${calDaysAgo >= 3 && !isTerminal ? " warn" : ""}`}
                                    title={orderDate.toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })}
                                  >
                                    {calDaysAgo <= 0
                                      ? orderDate.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit", hour12: true })
                                      : `${orderDate.toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · ${calDaysAgo}d`}
                                  </span>
                                )}
                                <StatusHistoryButton oid={orderId} onOpen={() => setHistoryOrder(order)} />
                              </div>
                                <span className="odc-line odc-place" title={[order["City"], order["State"], order["Pincode"]].filter(Boolean).join(", ")}>
                                <span>{[order["City"], order["State"]].map((x) => String(x || "").trim()).filter(Boolean).join(", ") || "No address"}</span>
                                {order["Pincode"] ? <b>{order["Pincode"]}</b> : null}
                              </span>
                            </div>

                            {longAddressLen(order) > 0 && (
                              <button
                                type="button"
                                className="mo2-longaddr"
                                title={String(order["Address"] || "")}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openEditModal(order, { focus: "address" });
                                }}
                              >
                                <AlertTriangle size={15} aria-hidden="true" />
                                <span>
                                  <b>Address is too long</b>
                                  <em>{longAddressLen(order)} characters, so it prints small on the label</em>
                                </span>
                                <i>Shorten</i>
                              </button>
                            )}

                            {/* Held by India Post — why it usually happens and
                                what to do. Collapsed to one line until opened. */}
                            {held && (
                              <details
                                className="mo2-hold"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <summary>
                                  <AlertTriangle size={15} />
                                  <span>
                                    <b>On hold by India Post</b>
                                    <em>{holdWhy || "No reason added yet"}</em>
                                  </span>
                                  <span className="mo2-hold-why">Why?</span>
                                </summary>
                                <div className="mo2-hold-body">
                                  <button type="button" className="mo2-hold-set" onClick={() => askHoldReason(orderId)}>
                                    {holdWhy ? "Change the reason" : "Add the reason"}
                                  </button>
                                  <p>India Post usually holds a parcel when:</p>
                                  <ul>
                                    <li>The address is incomplete, or the pincode doesn&apos;t match the area</li>
                                    <li>The customer wasn&apos;t reachable, or the door was locked on delivery attempts</li>
                                    <li>The customer asked the post office to hold it, or refused it</li>
                                    <li>There&apos;s a COD amount or paperwork query at the delivery office</li>
                                  </ul>
                                  <p className="mo2-hold-next">
                                    <b>Next:</b> call the customer to confirm the
                                    address and a good time, then ask them to
                                    collect it from their post office or request
                                    redelivery
                                    {order["Shipping ID"]
                                      ? ` (tracking ${order["Shipping ID"]})`
                                      : ""}
                                    . Unclaimed parcels are returned to sender
                                    after the holding period.
                                  </p>
                                </div>
                              </details>
                            )}

                            {/* What's in it, and anything special about packing it.
                                Tap a cover when that book is picked. */}
                            {books.length === 0 && <p className="odc-none">No books listed on this order</p>}
                            {books.length > 0 && (
                              <div className="odc-what">
                                <div className="odc-books">
                                  {books.map((b, ci) => {
                                    const picked = !!pickChecked[bookKey(orderId, ci)];
                                    return (
                                      <button
                                        type="button"
                                        key={ci}
                                        className={`odc-book${picked ? " picked" : ""}`}
                                        role="checkbox"
                                        aria-checked={picked}
                                        aria-label={`${b.name} picked`}
                                        title={`${b.name} · ${picked ? "picked, tap to undo" : "tap when picked"}`}
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          toggleBook(orderId, ci);
                                        }}
                                      >
                                        <BookCoverImg thumb src={getBookImage(b.name)} name={b.name} author={b.author} loading="lazy" />
                                        {b.quantity > 1 && <em>×{b.quantity}</em>}
                                        {picked && (
                                          <i>
                                            <Check size={15} strokeWidth={3} />
                                          </i>
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                                {(() => {
                                  const add = parseAddonsField(String(order["Gift Wrap"] || ""));
                                  const deliv = String(order["Delivery Type"] || "");
                                  const tags = [
                                    isThunderOrder(order)
                                      ? ["thunder", <Zap key="i" size={13} />, thunderLabel(deliv).split(" · ")[0]]
                                      : isSpeedShip(order) && ["express", <Zap key="i" size={13} />, "Express"],
                                    (add.giftOn || isGiftOrder(order)) && ["gift", <Gift key="i" size={13} />, "Gift wrap"],
                                    add.bookmarkQty > 0 && ["", <Bookmark key="i" size={13} />, `${add.bookmarkQty} bookmark${add.bookmarkQty > 1 ? "s" : ""}`],
                                    safePackOf(order).on && ["", <ShieldCheck key="i" size={13} />, "Safe packaging"],
                                  ].filter(Boolean);
                                  return tags.length > 0 ? (
                                    <span className="odc-tags">
                                      {tags.map(([k, ic, t]) => (
                                        <span key={t} className={`odc-tag ${k}`}>
                                          {ic} {t}
                                        </span>
                                      ))}
                                    </span>
                                  ) : null;
                                })()}
                                <p className="odc-titles">
                                  <b>
                                    {pickedCount > 0
                                      ? `${pickedCount} of ${books.length} picked`
                                      : `${books.reduce((n, b) => n + (Number(b.quantity) || 1), 0)} book${books.length === 1 && !(books[0].quantity > 1) ? "" : "s"}`}
                                  </b>{" "}
                                  {books.map((b) => b.name).join(", ")}
                                </p>
                              </div>
                            )}


                            {/* Pay part of it from their wallet (balance read on click) */}
                            {/* Wallet balance moved to the card's ⋮ menu. */}

                            {/* Return/refund request for this order, if any */}
                            {returnsByOrder[orderId] && (
                              <div
                                className={`mo2-return${returnsByOrder[orderId].moneyReleased ? " done" : ""}`}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <div className="mo2-return-top">
                                  <RotateCcw size={13} />
                                  <span>
                                    {returnsByOrder[orderId].moneyReleased
                                      ? `Return refunded · ₹${returnsByOrder[orderId].approvedRefund}`
                                      : "Return requested"}
                                  </span>
                                </div>
                                <div className="mo2-return-books">
                                  {[
                                    returnsByOrder[orderId].returnBooks,
                                    returnsByOrder[orderId].extraBooks,
                                  ]
                                    .filter(Boolean)
                                    .join(" · ") || "—"}
                                </div>
                                {!returnsByOrder[orderId].moneyReleased && (
                                  <button
                                    type="button"
                                    className="mo2-return-btn"
                                    onClick={() =>
                                      openReceiveReturn(returnsByOrder[orderId])
                                    }
                                  >
                                    <PackageCheck size={13} /> Mark received &amp;
                                    refund
                                  </button>
                                )}
                              </div>
                            )}

                            {/* Key details: how it's paid + what it's worth (tap for the
                                bill), then the two things packing needs — weight & size
                                and tracking. The customer's note only when there is one. */}
                            {(() => {
                              const w = String(order["Weight(gm)"] || "").replace(/[^\d]/g, "");
                              const sz = String(order["Sizes(Lxbxh)"] || "")
                                .trim()
                                .replace(/[xX×*]/g, "×");
                              const trk = String(
                                order.shippingId || order["Shipping ID"] || "",
                              ).trim();
                              const custNote = isGiftOrder(order)
                                ? ""
                                : cleanNote(
                                    orderNotes[orderId] ||
                                      order["Order Comment"],
                                  );
                              if (!w && !sz && !custNote && !selCtx && parcelOpenId !== orderId) return null;
                              return (
                                <div className="odc-more">
                                  {selCtx && giftNoteOf(order) && (
                                    <div className="mo2-giftnote">
                                      <span className="mo2-giftnote-h">
                                        <Gift size={14} aria-hidden="true" /> Gift note · attach to parcel
                                      </span>
                                      <p>“{giftNoteOf(order)}”</p>
                                    </div>
                                  )}
                                  {(selCtx || parcelOpenId === orderId) && (() => {
                                    // Dispatch cards, and Orders cards when the Parcel
                                    // icon is tapped: the same compact parcel row.
                                    const st = parcelStateOf(order);
                                    const { d, t, sizes, dirty } = st;
                                    const setD = (k, v) =>
                                      setParcelDrafts((p) => ({
                                        ...p,
                                        [orderId]: { ...(p[orderId] || {}), [k]: String(v).replace(/[^\d]/g, "") },
                                      }));
                                    // Tracking ID decides first (E… Speed, C… Contractual),
                                    // then express opted, then weight.
                                    const byTrk = productFromTracking(String(t || trk || "").trim());
                                    const faster = /faster|express/i.test(String(order["Delivery Type"] || ""));
                                    const wn = parseInt(d.w, 10);
                                    const kind = byTrk
                                      ? byTrk === "speed" ? "speed" : "contract"
                                      : faster
                                        ? "speed"
                                        : wn > 0
                                          ? wn < SPEED_MAX_GRAMS ? "speed" : "contract"
                                          : null;
                                    const est = estimateWeight(order);
                                    const save = () => {
                                      commitParcel(order, st);
                                      showToast("Parcel saved · push to the sheet when you're done", "success");
                                    };
                                    const ready = d.w && sizes && trk && !dirty;
                                    return (
                                      <motion.div
                                        className={`mo2-parcel${ready ? " ok" : ""}${selCtx ? "" : " mo2-parcel-card"}`}
                                        initial={selCtx ? false : { height: 0, opacity: 0 }}
                                        animate={{ height: "auto", opacity: 1 }}
                                        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                                        onKeyDown={(e) => {
                                          if (e.key === "Enter" && dirty) save();
                                        }}
                                      >
                                        <div className="mo2-parcel-h">
                                          <span className="mo2-parcel-t">
                                            <Package size={14} aria-hidden="true" /> Parcel
                                          </span>
                                          {kind ? (
                                            <span className={`mo2-kind ${kind}`}>
                                              {kind === "speed" ? "Speed Post" : "Contractual"}
                                              <em>
                                                {byTrk
                                                  ? `${byTrk === "speed" ? "E" : "C"}… tracking ID`
                                                  : faster
                                                    ? "express opted"
                                                    : `${wn < SPEED_MAX_GRAMS ? "under" : "≥"} ${SPEED_MAX_GRAMS} g`}
                                              </em>
                                            </span>
                                          ) : (
                                            <span className="mo2-kind none">Enter weight</span>
                                          )}
                                        </div>
                                        <div className="mo2-parcel-grid">
                                          <label className="mo2-pf mo2-pf-w">
                                            <span className="mo2-pf-l">Weight</span>
                                            <span className="mo2-pf-box">
                                              <input
                                                inputMode="numeric"
                                                value={d.w}
                                                placeholder={`~${est}`}
                                                onChange={(e) => setD("w", e.target.value)}
                                                aria-label="Weight in grams"
                                              />
                                              <small>g</small>
                                            </span>
                                          </label>
                                          <div className="mo2-pf mo2-pf-d">
                                            <span className="mo2-pf-l">Size · cm</span>
                                            <span className="mo2-pf-box">
                                              {["l", "b", "h"].map((k, i) => (
                                                <Fragment key={k}>
                                                  {i > 0 && <i aria-hidden="true">×</i>}
                                                  <input
                                                    inputMode="numeric"
                                                    value={d[k]}
                                                    placeholder={k.toUpperCase()}
                                                    onChange={(e) => setD(k, e.target.value)}
                                                    aria-label={["Length", "Breadth", "Height"][i] + " in cm"}
                                                  />
                                                </Fragment>
                                              ))}
                                            </span>
                                          </div>
                                          <div className="mo2-pf mo2-pf-t">
                                            <span className="mo2-pf-l">Tracking ID</span>
                                            <span className="mo2-pf-box">
                                              <input
                                                value={t}
                                                placeholder="Scan or type"
                                                onChange={(e) =>
                                                  setTrackDrafts((p) => ({ ...p, [orderId]: e.target.value.toUpperCase() }))
                                                }
                                                aria-label="Tracking ID"
                                                autoCapitalize="characters"
                                                spellCheck={false}
                                              />
                                              <button
                                                type="button"
                                                className="mo2-pf-scan"
                                                onClick={() => setTrackScanFor(orderId)}
                                                title="Scan tracking barcode"
                                                aria-label="Scan tracking barcode"
                                              >
                                                <Camera size={15} />
                                              </button>
                                            </span>
                                          </div>
                                          <button
                                            type="button"
                                            className="mo2-parcel-save"
                                            onClick={save}
                                            disabled={!dirty}
                                          >
                                            <Check size={15} />
                                            {dirty ? "Save" : "Saved"}
                                          </button>
                                        </div>
                                      {kind &&
                                        postageBoth(
                                          { grams: d.w, pincode: order["Pincode"], state: order["State"], l: d.l, b: d.b, h: d.h },
                                          kind === "speed" ? "speed" : "contractual",
                                          "mo-est mo2-parcel-est",
                                        )}
                                      </motion.div>
                                    );
                                  })()}
                                  {!selCtx && (w || sz) && (
                                    <p className="mo2-shipline">
                                      {(w || sz) && (
                                        <span>
                                          {[w && `${w} g`, sz].filter(Boolean).join(" · ")}
                                        </span>
                                      )}
                                      {w &&
                                        (() => {
                                          const dims = String(order["Sizes(Lxbxh)"] || "").split(/[xX×*]/);
                                          const pp = { grams: w, pincode: order["Pincode"], state: order["State"], l: dims[0], b: dims[1], h: dims[2] };
                                          const sp = estimatePostage({ ...pp, product: "speed" });
                                          const ct = estimatePostage({ ...pp, product: "contractual" });
                                          if (!sp || !ct) return null;
                                          const act = classifyOrderProduct(order);
                                          return (
                                            <span className="mo-est-inline">
                                              <span className={act === "speed" ? "on" : ""} title={estTip(sp)}>
                                                Speed {fmtRs(sp.total)} <small>({sp.eta})</small>
                                              </span>
                                              {" · "}
                                              <span className={act !== "speed" ? "on" : ""} title={estTip(ct)}>
                                                Contr. {fmtRs(ct.total)} <small>({ct.eta})</small>
                                              </span>
                                            </span>
                                          );
                                        })()}
                                      {/* Tracking ID has its own strip (with Track order) above. */}
                                    </p>
                                  )}
                                  {custNote && (
                                    <p className="mo2-note" title={custNote}>
                                      “{custNote}”
                                    </p>
                                  )}
                                </div>
                              );
                            })()}

                            {/* Receiver / alternate numbers: one row of chips. Tap a
                                chip to copy, the phone icon to call. The login
                                number is already in the header. */}
                            {(() => {
                              const ph = phonesOfOrder(order);
                              const rows = [
                                ph.receiver && { k: "recv", tag: "Receiver", n: ph.receiver },
                                ph.alt && { k: "alt", tag: "Alt", n: ph.alt },
                              ].filter((x) => x && x.n);
                              if (!rows.length) return null;
                              return (
                                <div className="mo2-ctrow" onClick={(e) => e.stopPropagation()}>
                                  {rows.map((x) => {
                                    const d = String(x.n).replace(/\D/g, "").slice(-10);
                                    const cid = `ct-${x.k}-${idx}`;
                                    return (
                                      <span key={x.k} className={`mo2-ctc is-${x.k}`}>
                                        <button
                                          type="button"
                                          className="mo2-ctc-copy"
                                          aria-label={`Copy ${x.tag} number ${d}`}
                                          onClick={() => {
                                            copyToClipboard(d || x.n, cid);
                                            showToast(`${x.tag} number copied`, "success");
                                          }}
                                        >
                                          <i>{x.tag}</i>
                                          <b>{d || x.n}</b>
                                          {copiedId === cid ? <Check size={13} /> : <Copy size={13} />}
                                        </button>
                                        {d.length === 10 && (
                                          <a className="mo2-ctc-call" href={`tel:+91${d}`} aria-label={`Call ${x.tag} number`}>
                                            <Phone size={13} />
                                          </a>
                                        )}
                                      </span>
                                    );
                                  })}
                                </div>
                              );
                            })()}

                            {/* Money and shipping: same three cells on every card */}
                            {(() => {
                              const num = (v) => parseFloat(String(v ?? "").replace(/[^\d.]/g, "")) || 0;
                              const total = num(order["Total Amount"]);
                              const collect = isCOD
                                ? num(order["COD Collectible"]) ||
                                  Math.max(0, total - (advancePaid ? num(order["Advance Amount"]) || 99 : 0))
                                : 0;
                              const over = /cancel|return|refund/i.test(String(order["Order Status"] || order.status || "")) || isDeliveredOrder(order);
                              const dl = canSetDelivery(order) ? deliveryOf(order) : null;
                              const live = String(order["Tracking detail"] || "").split("||")[0].trim();
                              const tid = hasTracking ? String(order.shippingId).trim().toUpperCase() : "";
                              const kindT = tid && productFromTracking(tid);
                              return (
                                <div className="odc-facts">
                                  <button
                                    type="button"
                                    title="Show the bill and details"
                                    onClick={() => setOpenCardId((id) => (id === orderId ? null : orderId))}
                                  >
                                    <small>{over ? "Order total" : isCOD ? "Collect" : "Paid online"}</small>
                                    <b className={over ? "" : isCOD ? "cod" : "paid"}>
                                      ₹{Number((isCOD && !over ? collect : order.revenue) || 0).toLocaleString("en-IN")}
                                    </b>
                                    <em>{over ? (isCOD ? "COD" : "Paid online") : isCOD ? (advancePaid ? "₹99 paid" : "On delivery") : "Nothing due"}</em>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!dl}
                                    title={dl ? "Change the delivery date" : undefined}
                                    onClick={() => setDdOrders([order])}
                                  >
                                    <small>{dl ? "Deliver by" : "Ordered"}</small>
                                    <b>{dl ? (dl.by ? fmtIstDay(dl.by) : "No date") : orderDate ? orderDate.toLocaleDateString("en-IN", { day: "numeric", month: "short" }) : "—"}</b>
                                    <em className={dl?.late ? "bad" : ""}>
                                      {dl ? (dl.late ? "Overdue" : dl.isSet ? "Set by you" : "Estimated") : calDaysAgo > 1 ? `${calDaysAgo} days ago` : calDaysAgo === 1 ? "Yesterday" : "Today"}
                                    </em>
                                  </button>
                                  <button
                                    type="button"
                                    title={tid ? "Copy tracking ID" : "Add weight, size and tracking"}
                                    disabled={(!!selCtx || over) && !tid}
                                    onClick={() => {
                                      if (!tid) return setParcelOpenId((id) => (id === orderId ? null : orderId));
                                      copyToClipboard(tid, `trk-${orderId}`);
                                      return showToast("Tracking ID copied", "success");
                                    }}
                                  >
                                    <small>{kindT === "speed" ? "Speed Post" : tid ? "India Post" : "Tracking"}</small>
                                    <b className={tid ? "tid" : ""}>{tid || (selCtx || over ? "None" : "Add ID")}</b>
                                    <em className={isUrgentNoTrack ? "bad" : ""} title={live || undefined}>
                                      {live || (tid ? (copiedId === `trk-${orderId}` ? "Copied" : "Tap to copy") : isUrgentNoTrack ? "Missing in transit" : bookedOrders[orderId] ? "Booked online" : "Not added yet")}
                                    </em>
                                  </button>
                                </div>
                              );
                            })()}

                            {/* The next thing this order needs, then the four
                                everyday actions. Everything else is in More. */}
                            {(() => {
                              const st = String(order["Order Status"] || order.status || "");
                              const inQueue = dispatchIds.includes(orderId);
                              const hasBox = !!(String(order["Weight(gm)"] || "").replace(/[^\d]/g, "") || String(order["Sizes(Lxbxh)"] || "").trim());
                              const parcel = () => setParcelOpenId((id) => (id === orderId ? null : orderId));
                              const message = () => {
                                pendingPickerChannel.current = "wa";
                                setWaPickerOrder(order);
                              };
                              const asked = tpAsked[phone10Of(order)];
                              const next = selCtx
                                ? null
                                : isUnconfirmedOrder(order)
                                  ? ["Confirm order", ClipboardCheck, () => frame.go("confirm")]
                                  : isRefundStatus(st)
                                    ? isRefundDone(st)
                                      ? ["Message about refund", MessageCircle, () => openPayRefund(order)]
                                      : [`Refund ₹${Math.round(refundDue(order).amount || 0).toLocaleString("en-IN")}`, IndianRupee, () => openPayRefund(order)]
                                    : /cancel|return/i.test(st)
                                      ? ["Message", MessageCircle, message]
                                      : isDeliveredOrder(order)
                                        ? [asked ? "Ask again for review" : "Ask for a review", Star, () => {
                                            pendingWaSel.current = TP_KEY;
                                            message();
                                          }]
                                        : hasTracking
                                          ? ["Track parcel", Truck, () => {
                                              copyToClipboard(String(order.shippingId).trim().toUpperCase(), `trk-${orderId}`);
                                              window.open(INDIA_POST_TRACK_URL, "_blank", "noopener,noreferrer");
                                              showToast("Tracking ID copied · paste it on India Post", "success");
                                            }]
                                          : !hasBox
                                            ? ["Add parcel size", Package, parcel]
                                            : !inQueue
                                              ? ["Add to dispatch", ListPlus, () => toggleDispatch(orderId)]
                                              : ["Add tracking ID", ScanLine, parcel];
                              const NextIcon = next?.[1];
                              // Nothing to pack or send yet, or any more
                              const early = !selCtx && (isUnconfirmedOrder(order) || isDeliveredOrder(order) || /cancel|return|refund/i.test(st));
                              const parcelDone = hasBox && hasTracking;
                              return (
                                <div className="odc-foot">
                                  {next && (
                                    <button type="button" className="odc-next" onClick={next[2]}>
                                      <NextIcon size={17} aria-hidden="true" /> {next[0]}
                                    </button>
                                  )}
                                  <button type="button" className="odc-ic wa" onClick={message} title="WhatsApp or email the customer" aria-label="Message the customer">
                                    <FaWhatsapp size={19} />
                                  </button>
                                  {!selCtx && !early && next?.[2] !== parcel && (
                                    <button
                                      type="button"
                                      className={`odc-ic pk${parcelDone ? " done" : ""}${parcelOpenId === orderId ? " on" : ""}`}
                                      aria-expanded={parcelOpenId === orderId}
                                      onClick={parcel}
                                      title={parcelDone ? "Edit weight, size and tracking" : "Add weight, size and tracking"}
                                      aria-label="Weight, size and tracking"
                                    >
                                      {parcelDone ? <PackageCheck size={18} /> : <Package size={18} />}
                                    </button>
                                  )}
                                  {!early && next?.[1] !== ListPlus && (
                                  <button
                                    type="button"
                                    className={`odc-ic${selCtx ? " out" : inQueue ? " done" : ""}`}
                                    onClick={() => {
                                      if (selCtx?.selected) selCtx.toggle();
                                      toggleDispatch(orderId);
                                    }}
                                    title={inQueue ? "In the dispatch queue, tap to remove" : "Add to the dispatch queue"}
                                    aria-label={inQueue ? "Remove from dispatch queue" : "Add to dispatch queue"}
                                    aria-pressed={inQueue}
                                  >
                                    {selCtx ? "Remove" : inQueue ? <ListChecks size={18} /> : <ListPlus size={18} />}
                                  </button>
                                  )}
                                  <button
                                    type="button"
                                    className="odc-ic"
                                    title="More actions"
                                    aria-label="More actions"
                                    aria-haspopup="dialog"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setCardMenuId(orderId);
                                    }}
                                  >
                                    <MoreVertical size={18} />
                                  </button>
                                </div>
                              );
                            })()}

                            {/* Tap the card → all details open in place. */}
                            <AnimatePresence initial={false}>
                              {openCardId === orderId && !selMode && (
                                <motion.div
                                  key="detail-inline"
                                  className="mo-card-inline mo-card-detail"
                                  initial={{ height: 0, opacity: 0 }}
                                  animate={{ height: "auto", opacity: 1 }}
                                  exit={{ height: 0, opacity: 0 }}
                                  transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                                >
                                  <div className="mo-card-inline-in">
                                    <div className="mo-card-detail-h">
                                      <b>Address and bill</b>
                                      <button
                                        type="button"
                                        className="mo-card-detail-x"
                                        onClick={() => setOpenCardId(null)}
                                        aria-label="Collapse details"
                                      >
                                        <ChevronUp size={16} /> Collapse
                                      </button>
                                    </div>
                                    {renderOrderQuick(order)}
                                  </div>
                                </motion.div>
                              )}
                            </AnimatePresence>


                            {billOrderId === orderId &&
                              typeof document !== "undefined" &&
                              createPortal(
                                // Bill — the same slide-up sheet as Filters / Actions.
                                <AdminSheet className="mo-bill" title="Order bill" sub={`${String(order["Customer Name"] || "").replace(/\s*\(unconfirmed\)/i, "").trim() || "Customer"} · #${oidStr.slice(-6)}`} action={<button type="button" className="mo-bill-editbtn" onClick={() => { setBillOrderId(null); openEditModal(order); }}><Edit size={15} /> Edit</button>} fill onClose={() => setBillOrderId(null)}>
                                    
                                    
                                    <div className="mo-sheet-body mo-bill-body">
                                      {books.length > 0 && (
                                        <div className="mo-bill-sec">
                                          <div className="mo-bill-sec-t">
                                            Items · {books.length}
                                          </div>
                                          <div className="mo-bill-items">
                                            {books.map((b, bi) => {
                                              const price =
                                                b.total > 0
                                                  ? b.total
                                                  : b.price > 0
                                                    ? b.price
                                                    : 0;
                                              const bimg = getBookImage(
                                                b.name,
                                              );
                                              return (
                                                <div
                                                  className="mo-bill-item"
                                                  key={bi}
                                                >
                                                  <span className="mo-bill-item-thumb">
                                                    {bimg ? (
                                                      // eslint-disable-next-line @next/next/no-img-element
                                                      <img
                                                        src={bimg}
                                                        alt={b.name}
                                                        loading="lazy"
                                                      />
                                                    ) : (
                                                      <Package size={16} />
                                                    )}
                                                  </span>
                                                  <span className="mo-bill-item-nm">
                                                    {b.name}
                                                    {b.quantity > 1
                                                      ? ` ×${b.quantity}`
                                                      : ""}
                                                  </span>
                                                  <span className="mo-bill-item-pr">
                                                    {price > 0
                                                      ? `₹${price.toLocaleString()}`
                                                      : "—"}
                                                  </span>
                                                </div>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      )}

                                      {(() => {
                                        // Customer bill breakdown from the
                                        // itemised columns (clear, Flipkart-
                                        // style). Hidden for old orders lacking
                                        // the columns.
                                        const bn = (k) => {
                                          const v = parseFloat(
                                            String(order[k] ?? "").replace(
                                              /[^\d.-]/g,
                                              "",
                                            ),
                                          );
                                          return Number.isFinite(v) ? v : 0;
                                        };
                                        const mrp = bn("Total MRP");
                                        const sub = bn("Subtotal");
                                        const itemDisc = bn("Item Discount");
                                        const deliv = bn("Delivery Charge");
                                        // "Delivery Charge" is what the order total was
                                        // built from, so it wins; the separate
                                        // "Handling & Care" column is only a fallback
                                        // (they can disagree after edits).
                                        const isHandlingBand =
                                          /handling/i.test(order["Delivery Type"] || "") ||
                                          bn("Handling & Care") > 0;
                                        const hc = isHandlingBand
                                          ? deliv || bn("Handling & Care")
                                          : 0;
                                        const gift = bn("Gift Wrap Charge");
                                        const bm = bn("Bookmark Charge");
                                        const pack = safePackOf(order);
                                        const qr = bn("QuickReads Total");
                                        const offer = bn("Offer Discount");
                                        const coup = bn("Coupon Discount");
                                        const wal = bn("Wallet Applied");
                                        const cFee = bn("COD Fee");
                                        const grand = bn("Total Amount");
                                        const adv = bn("Advance Amount");
                                        const collect =
                                          bn("COD Collectible") ||
                                          Math.max(0, grand - adv);
                                        if (!(mrp || sub || offer || coup || wal))
                                          return null;
                                        const R = (label, val, cls) => (
                                          <div
                                            className={`mo-bill-row ${cls || ""}`}
                                            key={label}
                                          >
                                            <span>{label}</span>
                                            <b>{val}</b>
                                          </div>
                                        );
                                        return (
                                          <div className="mo-bill-sec">
                                            <div className="mo-bill-sec-t mo-bill-sec-t-row">
                                              <span>Bill breakdown</span>
                                              <button
                                                type="button"
                                                className="mo-bill-editcharges"
                                                onClick={() => {
                                                  setBillOrderId(null);
                                                  openEditModal(order, { focus: "bill" });
                                                }}
                                              >
                                                <Edit size={13} /> Edit charges
                                              </button>
                                            </div>
                                            <div className="mo-bill-rows">
                                              {mrp > 0 && R("Total MRP", `₹${mrp}`)}
                                              {itemDisc > 0 &&
                                                R(
                                                  "Item discount",
                                                  `−₹${itemDisc}`,
                                                  "muted",
                                                )}
                                              {sub > 0 && R("Subtotal", `₹${sub}`)}
                                              {hc > 0
                                                ? R(
                                                    "Handling & Care",
                                                    `+₹${hc}`,
                                                    "muted",
                                                  )
                                                : R(
                                                    "Delivery",
                                                    deliv > 0
                                                      ? `+₹${deliv}`
                                                      : "FREE",
                                                    "muted",
                                                  )}
                                              {gift > 0 &&
                                                R("Gift wrap", `+₹${gift}`, "muted")}
                                              {bm > 0 &&
                                                R("Bookmarks", `+₹${bm}`, "muted")}
                                              {pack.on &&
                                                R(
                                                  "Safe packaging",
                                                  pack.fee > 0 ? `+₹${pack.fee}` : "FREE",
                                                  "muted",
                                                )}
                                              {qr > 0 &&
                                                R("QuickReads", `+₹${qr}`, "muted")}
                                              {offer > 0 &&
                                                R(
                                                  "Offer discount",
                                                  `−₹${offer}`,
                                                  "muted",
                                                )}
                                              {coup > 0 &&
                                                R("Coupon", `−₹${coup}`, "muted")}
                                              {wal > 0 &&
                                                R("Wallet", `−₹${wal}`, "muted")}
                                              {cFee > 0 &&
                                                R("COD fee", `+₹${cFee}`, "muted")}
                                              {R("Total", `₹${grand}`, "total")}
                                              {adv > 0 &&
                                                R(
                                                  "Paid online (advance)",
                                                  `−₹${adv}`,
                                                  "muted",
                                                )}
                                              {adv > 0 &&
                                                R(
                                                  "Collect at door",
                                                  `₹${collect}`,
                                                  "total",
                                                )}
                                            </div>
                                          </div>
                                        );
                                      })()}

                                      {(() => {
                                        const rev = Number(order.revenue) || 0;
                                        const ad = parseAddonsField(
                                          order["Gift Wrap"],
                                        );
                                        const giftChg = ad.giftOn
                                          ? parseFloat(
                                              order["Gift Wrap Charge"],
                                            ) || 0
                                          : 0;
                                        return (
                                          <div className="mo-bill-sec">
                                            <div className="mo-bill-sec-t">
                                              Payment
                                            </div>
                                            <div className="mo-bill-rows">
                                              <div className="mo-bill-row">
                                                <span>Order value</span>
                                                <b>₹{rev.toLocaleString()}</b>
                                              </div>
                                              {ad.bookmarkQty > 0 && (
                                                <div className="mo-bill-row muted">
                                                  <span>
                                                    Bookmarks · {ad.bookmarkQty}{" "}
                                                    ({ad.bookmarkCharged} paid
                                                    {ad.bookmarkFree > 0
                                                      ? `, ${ad.bookmarkFree} free`
                                                      : ""}
                                                    )
                                                  </span>
                                                  <b>
                                                    {ad.bookmarkCharge > 0
                                                      ? `+₹${ad.bookmarkCharge}`
                                                      : "FREE"}
                                                  </b>
                                                </div>
                                              )}
                                              {giftChg > 0 && (
                                                <div className="mo-bill-row muted">
                                                  <span>Gift wrap</span>
                                                  <b>+₹{giftChg}</b>
                                                </div>
                                              )}
                                              {safePackOf(order).on && (
                                                <div className="mo-bill-row muted">
                                                  <span>Safe packaging</span>
                                                  <b>
                                                    {safePackOf(order).fee > 0
                                                      ? `+₹${safePackOf(order).fee}`
                                                      : "FREE"}
                                                  </b>
                                                </div>
                                              )}
                                              <div className="mo-bill-row muted">
                                                <span>Cost</span>
                                                <b>
                                                  ₹
                                                  {order.totalCost.toLocaleString()}
                                                </b>
                                              </div>
                                              <div
                                                className={`mo-bill-row total ${pnl >= 0 ? "pos" : "neg"}`}
                                              >
                                                <span>Profit</span>
                                                <b>
                                                  {pnl >= 0 ? "+" : "−"}₹
                                                  {Math.abs(
                                                    pnl,
                                                  ).toLocaleString()}
                                                </b>
                                              </div>
                                            </div>
                                          </div>
                                        );
                                      })()}
                                    {(() => {
                                      // India Post autofill payload — identical
                                      // shape to the "Book online" modal copy.
                                      const jsonPayload = buildIpAutofillJson(
                                        order,
                                        books,
                                        isCOD,
                                      );
                                      const editing = !!addrEdit[orderId];
                                      const draft = addrEdit[orderId] || {
                                        address: order["Address"] || "",
                                        city: order["City"] || "",
                                        state: order["State"] || "",
                                        pincode: order["Pincode"] || "",
                                      };
                                      const setDraft = (patch) =>
                                        setAddrEdit((p) => ({
                                          ...p,
                                          [orderId]: { ...draft, ...patch },
                                        }));
                                      const savingRow = rowSaving[orderId];
                                      return (
                                        <div className="aoc-section">
                                          <div className="aoc-section-title">
                                            <MapPin size={13} /> Shipping address
                                            <button
                                              type="button"
                                              className="aoc-json-btn"
                                              title="Copy India Post autofill JSON"
                                              onClick={() =>
                                                copyToClipboard(
                                                  jsonPayload,
                                                  `json-${idx}`,
                                                )
                                              }
                                            >
                                              {copiedId === `json-${idx}` ? (
                                                <>
                                                  <Check size={12} /> Copied
                                                </>
                                              ) : (
                                                <>
                                                  <Copy size={12} /> Copy JSON
                                                </>
                                              )}
                                            </button>
                                          </div>

                                          {!editing ? (
                                            <div className="aoc-addr">
                                              <div className="aoc-addr-line">
                                                {addrTypeOf(order) && (
                                                  <span className="mo-addr-type">{addrTypeOf(order)}</span>
                                                )}
                                                {personAgeOf(order) > 0 && (
                                                  <span className="mo-addr-type">{personAgeOf(order)} yrs</span>
                                                )}
                                                {order["Address"] || "—"}
                                              </div>
                                              <div className="aoc-addr-grid">
                                                <span>
                                                  <b>City</b>{" "}
                                                  {order["City"] || "—"}
                                                </span>
                                                <span>
                                                  <b>State</b>{" "}
                                                  {order["State"] || "—"}
                                                </span>
                                                <span>
                                                  <b>Pincode</b>{" "}
                                                  {order["Pincode"] || "—"}
                                                </span>
                                              </div>
                                              <div className="aoc-addr-actions">
                                                <button
                                                  type="button"
                                                  className="aoc-mini-btn"
                                                  onClick={() =>
                                                    copyToClipboard(
                                                      addressLine,
                                                      `address-${idx}`,
                                                    )
                                                  }
                                                >
                                                  {copiedId ===
                                                  `address-${idx}` ? (
                                                    <>
                                                      <Check size={12} /> Copied
                                                    </>
                                                  ) : (
                                                    <>
                                                      <Copy size={12} /> Copy
                                                    </>
                                                  )}
                                                </button>
                                                <button
                                                  type="button"
                                                  className="aoc-mini-btn"
                                                  onClick={() =>
                                                    setAddrEdit((p) => ({
                                                      ...p,
                                                      [orderId]: {
                                                        address:
                                                          order["Address"] || "",
                                                        city:
                                                          order["City"] || "",
                                                        state:
                                                          order["State"] || "",
                                                        pincode:
                                                          order["Pincode"] || "",
                                                      },
                                                    }))
                                                  }
                                                >
                                                  <Edit size={12} /> Edit
                                                </button>
                                                {pinnedMapOf(order) ? (
                                                  <a
                                                    className="aoc-mini-btn"
                                                    href={pinnedMapOf(order)}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    title={pinnedMapOf(order)}
                                                  >
                                                    <MapPin size={12} /> Customer map
                                                  </a>
                                                ) : null}
                                              </div>
                                            </div>
                                          ) : (
                                            <div className="aoc-addr-edit">
                                              <textarea
                                                className="admin-input aoc-addr-input"
                                                rows={2}
                                                value={draft.address}
                                                placeholder="Address"
                                                onChange={(e) =>
                                                  setDraft({
                                                    address: e.target.value,
                                                  })
                                                }
                                              />
                                              <div className="aoc-addr-edit-row">
                                                <input
                                                  className="admin-input"
                                                  value={draft.city}
                                                  placeholder="City"
                                                  onChange={(e) =>
                                                    setDraft({
                                                      city: e.target.value,
                                                    })
                                                  }
                                                />
                                                <input
                                                  className="admin-input"
                                                  value={draft.state}
                                                  placeholder="State"
                                                  onChange={(e) =>
                                                    setDraft({
                                                      state: e.target.value,
                                                    })
                                                  }
                                                />
                                                <input
                                                  className="admin-input"
                                                  value={draft.pincode}
                                                  placeholder="Pincode"
                                                  onChange={(e) =>
                                                    setDraft({
                                                      pincode: e.target.value,
                                                    })
                                                  }
                                                />
                                              </div>
                                              <div className="aoc-addr-actions">
                                                <button
                                                  type="button"
                                                  className="aoc-mini-btn primary"
                                                  disabled={
                                                    savingRow === "address"
                                                  }
                                                  onClick={() =>
                                                    saveAddress(order)
                                                  }
                                                >
                                                  {savingRow === "address" ? (
                                                    "Saving…"
                                                  ) : (
                                                    <>
                                                      <Check size={12} /> Save to
                                                      sheet
                                                    </>
                                                  )}
                                                </button>
                                                <button
                                                  type="button"
                                                  className="aoc-mini-btn"
                                                  onClick={() =>
                                                    setAddrEdit((p) => {
                                                      const n = { ...p };
                                                      delete n[orderId];
                                                      return n;
                                                    })
                                                  }
                                                >
                                                  Cancel
                                                </button>
                                              </div>
                                            </div>
                                          )}

                                          {/* Tracking ID — show if set, always
                                          allow add/replace pushed to the sheet. */}
                                          <div className="aoc-track-edit">
                                            {hasTracking && (
                                              <div className="aoc-track-cur">
                                                <span className="aoc-track-id">
                                                  Tracking:{" "}
                                                  <strong>
                                                    {order.shippingId}
                                                  </strong>
                                                </span>
                                                <button
                                                  type="button"
                                                  className="track-btn-small flex flex-row items-center gap-4"
                                                  onClick={() =>
                                                    handleTrackPackage(
                                                      order.shippingId,
                                                    )
                                                  }
                                                >
                                                  <Truck size={12} /> Track
                                                </button>
                                              </div>
                                            )}
                                            <div className="aoc-track-add">
                                              <input
                                                className="admin-input"
                                                placeholder={
                                                  hasTracking
                                                    ? "Replace tracking ID…"
                                                    : "Add tracking ID (e.g. CX…IN)"
                                                }
                                                value={
                                                  trackDrafts[orderId] ?? ""
                                                }
                                                onChange={(e) =>
                                                  setTrackDrafts((p) => ({
                                                    ...p,
                                                    [orderId]: e.target.value,
                                                  }))
                                                }
                                                onKeyDown={(e) => {
                                                  if (e.key === "Enter")
                                                    saveTrackingId(
                                                      order,
                                                      trackDrafts[orderId],
                                                    );
                                                }}
                                              />
                                              <button
                                                type="button"
                                                className="aoc-mini-btn primary"
                                                disabled={
                                                  !String(
                                                    trackDrafts[orderId] || "",
                                                  ).trim() ||
                                                  savingRow === "tracking"
                                                }
                                                onClick={() =>
                                                  saveTrackingId(
                                                    order,
                                                    trackDrafts[orderId],
                                                  )
                                                }
                                              >
                                                {savingRow === "tracking" ? (
                                                  "Saving…"
                                                ) : (
                                                  <>
                                                    <Check size={12} /> Save
                                                  </>
                                                )}
                                              </button>
                                            </div>
                                            {hasTinyUrl && (
                                              <button
                                                type="button"
                                                className="aoc-orderlink"
                                                title="Open the customer's order link"
                                                onClick={() =>
                                                  window.open(
                                                    tinyUrl,
                                                    "_blank",
                                                    "noopener,noreferrer",
                                                  )
                                                }
                                              >
                                                <ExternalLink size={12} /> Order{" "}
                                                {oidStr} link
                                              </button>
                                            )}
                                          </div>
                                        </div>
                                      );
                                    })()}

                                    <div className="mo-bill-sec">
                                      <div className="mo-bill-sec-t">Status</div>
                                    <div className="aoc-status-row">
                                      <select
                                        className="bulk-wa-select aoc-status-select"
                                        value={order.status || "Processing"}
                                        title="Change & save order status"
                                        onChange={async (e) => {
                                          const val = e.target.value;
                                          if (!(await guardCancelled([{ oid: orderId, target: val }])).length) return;
                                          patchLocalOrder(orderId, {
                                            "Order Status": val,
                                            status: val,
                                          });
                                          updateOrderRow(orderId, {
                                            "Order Status": val,
                                          }).then(() =>
                                            setTimeout(fetchOrders, 1300),
                                          );
                                        }}
                                      >
                                        {TRACK_STATUS_OPTIONS.map((s) => (
                                          <option key={s} value={s}>
                                            {s}
                                          </option>
                                        ))}
                                      </select>
                                      <button
                                        type="button"
                                        className={`aoc-pack-btn${isPacked ? " done" : ""}`}
                                        onClick={() => togglePacked(orderId)}
                                      >
                                        {isPacked ? (
                                          <>
                                            <CheckCircle size={14} /> Packed
                                          </>
                                        ) : (
                                          <>
                                            <Package size={14} /> Mark as packed
                                          </>
                                        )}
                                      </button>
                                    </div>
                                    </div>

                                    <div className="mo-bill-sec">
                                      <div className="mo-bill-sec-t">
                                        Actions
                                      </div>
                                      <div className="mo-bill-actions">
                                        {(() => {
                                          const cmt =
                                            orderNotes[orderId] ??
                                            (order["Comment"] || "");
                                          return (
                                            <button
                                              type="button"
                                              className="sec-big-btn mo-note-add"
                                              onClick={() =>
                                                setNoteEditor({
                                                  orderId,
                                                  draft: cmt,
                                                })
                                              }
                                            >
                                              <MessageCircle size={14} />{" "}
                                              {cmt ? "Edit comment" : "Comment"}
                                            </button>
                                          );
                                        })()}
                                        <button
                                          type="button"
                                          className={`sec-big-btn mo-book-btn${bookedOrders[orderId] ? " done" : ""}`}
                                          onClick={() => setBookOrder(order)}
                                          title={
                                            bookedOrders[orderId]
                                              ? "Booked with India Post"
                                              : "Book online with India Post"
                                          }
                                        >
                                          {bookedOrders[orderId] ? (
                                            <>
                                              <CheckCircle size={14} /> Booked
                                            </>
                                          ) : (
                                            <>
                                              <Truck size={14} /> Book online
                                            </>
                                          )}
                                        </button>
                                      </div>
                                    </div>

                                    <div className="aoc-foot">
                                      <div className="aoc-meta">
                                        <span>
                                          {order["Payment Type"] || "—"}
                                        </span>
                                        <span className="aoc-dot">·</span>
                                        <span>
                                          {cleanDeliveryType(order["Delivery Type"])}
                                        </span>
                                      </div>
                                      <button
                                        type="button"
                                        className="aoc-edit"
                                        onClick={() => openEditModal(order)}
                                      >
                                        <Edit size={14} /> Edit
                                      </button>
                                    </div>
                                    </div>
                                  </AdminSheet>,
                                moPortalTarget(),
                              )}
                          </motion.div>
                        );
  };

  // Shipment details editor (weight, sizes, tracking). Rendered in the
  // slide-up sheet, or inline inside an order card when opened from it.
  const renderShipEditor = () =>
    wsOrder ? (
      <>
                    <div className="mo-ws-head">
                      <div className="mo-ws-head-txt">
                        <span className="mo-ws-title">
                          <Package size={16} /> Shipment details
                        </span>
                        <span className="mo-ws-sub">
                          {wsOrder["Customer Name"] || wsOrder["Order ID"]}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="mo-ws-close"
                        onClick={closeWeightSize}
                        aria-label="Close"
                      >
                        <X size={18} />
                      </button>
                    </div>

                    <div className="mo-ws-body">
                      <label className="mo-ws-field">
                        <span className="mo-ws-label">Weight (grams)</span>
                        <input
                          type="number"
                          inputMode="numeric"
                          className="mo-ws-input"
                          placeholder="e.g. 400"
                          value={wsWeight}
                          onChange={(e) => setWsWeight(e.target.value)}
                          autoFocus
                        />
                      </label>
                      {shipPresets.w.length > 0 && (
                        <div className="mo-ws-chips" aria-label="Most used weights">
                          {shipPresets.w.map(({ v, n }) => (
                            <button
                              key={v}
                              type="button"
                              className={`mo-ws-chip${String(wsWeight) === v ? " on" : ""}`}
                              onClick={() => setWsWeight(v)}
                              title={`Used on ${n} order${n === 1 ? "" : "s"}`}
                            >
                              {v} g<em>×{n}</em>
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Live India Post bucket — Express-opted orders are
                          always Speed; otherwise under SPEED_MAX_GRAMS = Speed,
                          at or over it = Standard (Contractual). */}
                      {(() => {
                        // Tracking ID (typed/scanned here or saved) decides
                        // first: E… = Speed, C… = Contractual.
                        const byTrk = productFromTracking(
                          String(
                            trackDrafts[wsOrder["Order ID"]] ??
                              (wsOrder.shippingId || wsOrder["Shipping ID"] || ""),
                          ).trim(),
                        );
                        const faster = /faster|express/i.test(
                          String(wsOrder["Delivery Type"] || ""),
                        );
                        const w = parseInt(
                          String(wsWeight).replace(/[^\d]/g, ""),
                          10,
                        );
                        const hasW = Number.isFinite(w) && w > 0;
                        let kind = null;
                        let reason = "";
                        if (byTrk) {
                          kind = byTrk === "speed" ? "speed" : "standard";
                          reason = `${byTrk === "speed" ? "E" : "C"}… tracking ID${hasW && (byTrk === "speed") !== (w < SPEED_MAX_GRAMS) ? ` (overrides ${w} g)` : ""}`;
                        } else if (faster) {
                          kind = "speed";
                          reason = "Express delivery opted";
                        } else if (hasW) {
                          kind = w < SPEED_MAX_GRAMS ? "speed" : "standard";
                          reason = `${w} g · ${w < SPEED_MAX_GRAMS ? "under" : "at or over"} ${SPEED_MAX_GRAMS} g`;
                        }
                        return (
                          <div
                            className={`mo-ws-kind${kind ? ` ${kind}` : " none"}`}
                          >
                            {kind === "speed" ? (
                              <span className="mo-ws-kind-l">
                                🚚 <b>Speed Post</b>
                              </span>
                            ) : kind === "standard" ? (
                              <span className="mo-ws-kind-l">
                                📦 <b>Standard (Contractual)</b>
                              </span>
                            ) : (
                              <span className="mo-ws-kind-l muted">
                                Enter weight to classify
                              </span>
                            )}
                            {reason && (
                              <span className="mo-ws-kind-r">{reason}</span>
                            )}
                            {kind &&
                              hasW &&
                              postageBoth(
                                { grams: w, pincode: wsOrder["Pincode"], state: wsOrder["State"], l: wsL, b: wsB, h: wsH },
                                kind === "speed" ? "speed" : "contractual",
                                "mo-est mo-ws-est",
                              )}
                          </div>
                        );
                      })()}

                      <div className="mo-ws-field">
                        <span className="mo-ws-label">Sizes (L × B × H, cm)</span>
                        <div className="mo-ws-dims2">
                          {[
                            ["L", wsL, setWsL, shipPresets.L],
                            ["B", wsB, setWsB, shipPresets.B],
                            ["H", wsH, setWsH, shipPresets.H],
                          ].map(([k, val, set, list], i) => (
                            <Fragment key={k}>
                              {i > 0 && <span className="mo-ws-x">×</span>}
                              <div className="mo-ws-dimcol">
                                <input
                                  type="number"
                                  inputMode="numeric"
                                  className="mo-ws-input"
                                  placeholder={k}
                                  aria-label={k === "L" ? "Length (cm)" : k === "B" ? "Breadth (cm)" : "Height (cm)"}
                                  value={val}
                                  onChange={(e) => set(e.target.value)}
                                />
                                {list.length > 0 && (
                                  <div className="mo-ws-chips col" aria-label={`Most used ${k}`}>
                                    {list.slice(0, 4).map(({ v, n }) => (
                                      <button
                                        key={v}
                                        type="button"
                                        className={`mo-ws-chip${String(val) === v ? " on" : ""}`}
                                        onClick={() => set(v)}
                                        title={`Used on ${n} order${n === 1 ? "" : "s"}`}
                                      >
                                        {v}
                                      </button>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </Fragment>
                          ))}
                        </div>
                      </div>
                      <div className="mo-ws-field">
                        <span className="mo-ws-label">Tracking ID</span>
                        <div className="mo-ws-trk">
                          <input
                            className="mo-ws-input"
                            placeholder="e.g. CX123456789IN"
                            value={trackDrafts[wsOrder["Order ID"]] ?? ""}
                            onChange={(e) =>
                              setTrackDrafts((p) => ({
                                ...p,
                                [wsOrder["Order ID"]]: e.target.value,
                              }))
                            }
                          />
                          <button
                            type="button"
                            className="mo-ws-scan"
                            title="Scan tracking barcode"
                            aria-label="Scan tracking barcode"
                            onClick={() => setTrackScanFor(wsOrder["Order ID"])}
                          >
                            <Camera size={16} />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="mo-ws-foot">
                      <button
                        type="button"
                        className="mo-ws-cancel"
                        onClick={closeWeightSize}
                        disabled={wsSaving}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="mo-ws-save"
                        onClick={saveWeightSize}
                        disabled={wsSaving}
                      >
                        {wsSaving ? (
                          <Loader2 size={15} className="mo-spin" />
                        ) : (
                          <Check size={15} />
                        )}
                        Save
                      </button>
                    </div>
      </>
    ) : null;

  // Short, simple details for an expanded Orders card (Dispatch style):
  // who, where, what, money, and one row of actions. "All details" opens the
  // full sheet for the rarer extras (message templates etc.).
  const renderOrderQuick = (order) => {
    const oid = order["Order ID"];
    const ph = String(order["Phone Number"] || "").replace(/\D/g, "").slice(-10);
    const email = String(order["Email"] || "").trim();
    const addr = [order["Address"], order["City"], order["State"]]
      .filter(Boolean)
      .join(", ");
    const addrLine = order["Pincode"] ? `${addr} - ${order["Pincode"]}` : addr;
    const books = order.parsedBooks || [];
    const pnl = Number(order.pnl) || 0;
    const packed = !!packedOrders[oid];
    const inr = (v) => `₹${Math.round(Number(v) || 0).toLocaleString("en-IN")}`;
    const copy = (text, key, label) => {
      copyToClipboard(text, key);
      showToast(`${label} copied ✓`, "success");
    };
    return (
      <div className="moq">
        {email && (
          <div className="moq-row">
            <span className="moq-ic"><Mail size={16} /></span>
            <span className="moq-main"><span className="moq-addr">{email}</span></span>
            <button type="button" className="moq-mini" onClick={() => copy(email, `em-${oid}`, "Email")} aria-label="Copy email">
              <Copy size={15} />
            </button>
          </div>
        )}
        {addrLine && (
          <div className="moq-row">
            <span className="moq-ic"><MapPin size={14} /></span>
            <span className="moq-main">
              {addrTypeOf(order) && <span className="mo-addr-type">{addrTypeOf(order)}</span>}
              {personAgeOf(order) > 0 && <span className="mo-addr-type">{personAgeOf(order)} yrs</span>}
              <span className="moq-addr">{addrLine}</span>
              {pinnedMapOf(order) && (
                <a className="mo-map-link" href={pinnedMapOf(order)} target="_blank" rel="noopener noreferrer">
                  <MapPin size={12} /> Open customer map
                </a>
              )}
            </span>
            <button type="button" className="moq-mini" onClick={() => copy(addrLine, `ad-${oid}`, "Address")} aria-label="Copy address">
              <Copy size={13} />
            </button>
          </div>
        )}
        {books.length > 0 && (
          <ul className="moq-books">
            {books.map((b, i) => (
              <li key={i}>
                <span>{b.name}{Number(b.quantity) > 1 ? ` ×${b.quantity}` : ""}</span>
                <em>{inr(b.total || (Number(b.price) || 0) * (Number(b.quantity) || 1))}</em>
              </li>
            ))}
          </ul>
        )}
        {(() => {
          // The saved bill, line by line, as the customer was charged.
          const n = (k) => {
            const v = parseFloat(String(order[k] ?? "").replace(/[^\d.-]/g, ""));
            return Number.isFinite(v) ? v : 0;
          };
          const booksSum = books.reduce((s, b) => s + (Number(b.total) || (Number(b.price) || 0) * (Number(b.quantity) || 1)), 0);
          const sub = n("Subtotal") || booksSum;
          const mrp = n("Total MRP");
          const itemDisc = n("Item Discount") || (mrp > sub ? mrp - sub : 0);
          const deliv = n("Delivery Charge");
          const handling = /handling/i.test(order["Delivery Type"] || "") || n("Handling & Care") > 0;
          const gift = n("Gift Wrap Charge");
          const bm = n("Bookmark Charge");
          const pack = safePackOf(order);
          const qr = n("QuickReads Total");
          const offer = n("Offer Discount");
          const coup = n("Coupon Discount");
          const wal = n("Wallet Applied");
          const cfee = n("COD Fee");
          const total = n("Total Amount") || Number(order.revenue) || 0;
          const advYes = /^\s*yes/i.test(String(order["Advance Paid"] || ""));
          const adv = advYes ? n("Advance Amount") || 99 : 0;
          const cod = /cash on delivery|\bcod\b/i.test(String(order["Payment Type"] || "")) || advYes;
          const collect = cod ? n("COD Collectible") || Math.max(0, total - adv) : 0;
          const rows = [
            mrp > 0 && ["Total MRP", inr(mrp)],
            itemDisc > 0 && ["Item discount", `−${inr(itemDisc)}`, "minus"],
            ["Books", inr(sub)],
            [handling ? "Handling & Care" : "Delivery", deliv > 0 ? `+${inr(deliv)}` : "Free", deliv > 0 ? "" : "free"],
            gift > 0 && ["Gift wrap", `+${inr(gift)}`],
            bm > 0 && ["Bookmarks", `+${inr(bm)}`],
            pack.on && ["Safe packaging", pack.fee > 0 ? `+${inr(pack.fee)}` : "Free", pack.fee > 0 ? "" : "free"],
            qr > 0 && ["QuickReads", `+${inr(qr)}`],
            offer > 0 && ["Offer discount", `−${inr(offer)}`, "minus"],
            coup > 0 && [`Coupon${order["Coupon"] ? ` · ${order["Coupon"]}` : ""}`, `−${inr(coup)}`, "minus"],
            wal > 0 && ["Wallet used", `−${inr(wal)}`, "minus"],
            cfee > 0 && ["COD fee", `+${inr(cfee)}`],
          ].filter(Boolean);
          return (
            <div className="moq-bill">
              <div className="moq-bill-h">
                <b>Bill</b>
                <button type="button" className="moq-bill-edit" onClick={() => openEditModal(order, { focus: "bill" })}>
                  <Edit size={13} /> Edit bill
                </button>
              </div>
              {rows.map(([l, v, c]) => (
                <div key={l} className={`moq-bill-row ${c || ""}`}>
                  <span>{l}</span>
                  <b>{v}</b>
                </div>
              ))}
              <div className="moq-bill-row total">
                <span>Total</span>
                <b>{inr(total)}</b>
              </div>
              {adv > 0 && (
                <div className="moq-bill-row minus">
                  <span>Paid online (advance)</span>
                  <b>−{inr(adv)}</b>
                </div>
              )}
              {cod ? (
                <div className="moq-bill-row collect">
                  <span>Collect at door</span>
                  <b>{inr(collect)}</b>
                </div>
              ) : (
                <div className="moq-bill-row paid">
                  <span>Paid online</span>
                  <b>{inr(total)}</b>
                </div>
              )}
            </div>
          );
        })()}
        <div className="moq-money">
          <span><small>Revenue</small><b>{inr(order.revenue)}</b></span>
          <span><small>Cost</small><b>{inr(order.totalCost)}</b></span>
          <span className={pnl >= 0 ? "pos" : "neg"}>
            <small>Profit</small>
            <b>{pnl >= 0 ? "+" : "−"}{inr(Math.abs(pnl))}</b>
          </span>
        </div>
        <div className="moq-meta">
          {order["Payment Type"] || "—"} · {cleanDeliveryType(order["Delivery Type"])}
        </div>
        <div className="moq-acts">
          {ph && (
            <a className="moq-act" href={`tel:+91${ph}`}>
              <Phone size={16} /><small>Call</small>
            </a>
          )}
          <button type="button" className={`moq-act${packed ? " on" : ""}`} onClick={() => togglePacked(oid)}>
            {packed ? <PackageCheck size={16} /> : <Package size={16} />}
            <small>{packed ? "Packed" : "Pack"}</small>
          </button>
          <button type="button" className="moq-act" onClick={() => openEditModal(order)}>
            <Edit size={16} /><small>Edit</small>
          </button>
          <button type="button" className="moq-act" onClick={() => setDetailOrder(order)}>
            <Maximize2 size={16} /><small>Full view</small>
          </button>
        </div>
      </div>
    );
  };

  // Full order details — used by the detail sheet (deep links, table).
  const renderOrderDetailBody = (order) => {
            const oid = order["Order ID"];
            const dbooks = order.parsedBooks || [];
            const dpnl = order.pnl;
            // Books not yet picked (checked) offer an out-of-stock hold message
            const dUnpicked = dbooks.filter(
              (_b, i) => !pickChecked[bookKey(oid, i)],
            );
            const dCustName = order["Customer Name"]
              ? String(order["Customer Name"]).trim()
              : "there";
            const oosMany = dUnpicked.length > 1;
            const oosMessage =
              `Hi ${dCustName}, this is TheBookX \n\n` +
              `A quick update on your order${
                oid ? ` (Order ${oid})` : ""
              } — the following ${dUnpicked.length} book${
                oosMany ? "s are" : " is"
              } *temporarily out of stock*:\n\n` +
              `${dUnpicked.map((b) => `• ${b.name}`).join("\n")}\n\n` +
              `We're restocking ${
                oosMany ? "them" : "it"
              } and will *inform you the moment ${
                oosMany ? "they're" : "it's"
              } back*. Until then we're *holding your order as Processing* so your ${
                oosMany ? "copies are" : "copy is"
              } reserved for you. \n\n` +
              `Thank you for your patience! \n\n` +
              ` View your order anytime: ${goOrder(oid, order["Phone Number"])}\n— Team TheBookX `;
            const dHasTracking =
              order.shippingId && String(order.shippingId).trim() !== "";
            const dTiny = order["TinyURL"];
            const dHasTiny = dTiny && String(dTiny).trim() !== "";
            const dAddr = [order["Address"], order["City"], order["State"]]
              .filter(Boolean)
              .join(", ");
            const dAddrLine = order["Pincode"]
              ? `${dAddr} - ${order["Pincode"]}`
              : dAddr;
            const dPacked = !!packedOrders[oid];
    return (
      <>
                    <div className="mo-modal-status">
                      <div
                        className={`order-status-badge ${getStatusColor(order.status)}`}
                      >
                        {getStatusIcon(order.status)}
                        <span>{order.status}</span>
                      </div>
                      <span className="aoc-rev-pill">
                        ₹{order.revenue.toLocaleString()}
                      </span>
                      <button
                        type="button"
                        className={`mo-pack-btn lg${dPacked ? " on" : ""}`}
                        onClick={() => togglePacked(oid)}
                      >
                        {dPacked ? (
                          <>
                            <Check size={16} /> Packed
                          </>
                        ) : (
                          <>
                            <Package size={16} /> Mark as packed
                          </>
                        )}
                      </button>
                    </div>

                    <div className="aoc-chips" style={{ marginTop: 12 }}>
                      <button
                        type="button"
                        className="aoc-chip"
                        onClick={() =>
                          copyToClipboard(
                            order["Customer Name"] || "",
                            "m-name",
                          )
                        }
                        title="Copy name"
                      >
                        <User size={13} />
                        <span>{order["Customer Name"] || "—"}</span>
                        {copiedId === "m-name" ? (
                          <Check size={12} className="text-green" />
                        ) : (
                          <Copy size={12} className="gray-500" />
                        )}
                      </button>
                      <button
                        type="button"
                        className="aoc-chip"
                        onClick={() =>
                          copyToClipboard(
                            String(order["Phone Number"] || ""),
                            "m-phone",
                          )
                        }
                        title="Copy phone"
                      >
                        <Phone size={13} />
                        <span>+91 {order["Phone Number"]}</span>
                        {copiedId === "m-phone" ? (
                          <Check size={12} className="text-green" />
                        ) : (
                          <Copy size={12} className="gray-500" />
                        )}
                      </button>
                    </div>

                    <div className="aoc-section">
                      <div className="aoc-section-title">
                        <MapPin size={13} /> Shipping
                      </div>
                      {dAddrLine && (
                        <div className="aoc-rowline aoc-rowline-static">
                          <span className="aoc-rowline-text mo-meta-val">
                            {addrTypeOf(order) && <span className="mo-addr-type">{addrTypeOf(order)}</span>}
              {personAgeOf(order) > 0 && <span className="mo-addr-type">{personAgeOf(order)} yrs</span>}
                            {dAddrLine}
                            {pinnedMapOf(order) && (
                              <a className="mo-map-link" href={pinnedMapOf(order)} target="_blank" rel="noopener noreferrer">
                                <MapPin size={12} /> Open customer map
                              </a>
                            )}
                          </span>
                        </div>
                      )}
                      {(dHasTracking || dHasTiny) && (
                        <div className="aoc-track">
                          {dHasTracking ? (
                            <span className="aoc-track-id">
                              Tracking: <strong>{order.shippingId}</strong>
                            </span>
                          ) : (
                            <span className="aoc-track-id">
                              Order link ready
                            </span>
                          )}
                          <div className="flex flex-row gap-8">
                            {dHasTracking && (
                              <button
                                type="button"
                                className="track-btn-small flex flex-row items-center gap-4"
                                onClick={() =>
                                  handleTrackPackage(order.shippingId)
                                }
                              >
                                <Truck size={12} /> Track
                              </button>
                            )}
                            {dHasTiny && (
                              <button
                                type="button"
                                className="track-btn-small flex flex-row items-center gap-4"
                                onClick={() =>
                                  window.open(
                                    dTiny,
                                    "_blank",
                                    "noopener,noreferrer",
                                  )
                                }
                              >
                                <ShoppingBag size={12} /> User bag{" "}
                                <ExternalLink size={10} />
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="aoc-section">
                      <div className="aoc-section-title">
                        <MessageCircle size={13} /> WhatsApp the customer
                      </div>
                      <div className="aoc-wa-grid">
                        {waMessages(order).map((m) => (
                          <button
                            key={m.key}
                            type="button"
                            className="aoc-wa-btn"
                            title={m.text}
                            onClick={() =>
                              openWhatsApp(order["Phone Number"], m.text)
                            }
                          >
                            {m.label}
                          </button>
                        ))}
                        {dUnpicked.length > 0 && (
                          <button
                            type="button"
                            className="aoc-wa-btn aoc-wa-oos"
                            title={oosMessage}
                            onClick={() =>
                              openWhatsApp(order["Phone Number"], oosMessage)
                            }
                          >
                            Out of stock ({dUnpicked.length}) · hold
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="aoc-section">
                      <div className="aoc-section-title">
                        <Package size={13} /> Items ({dbooks.length})
                      </div>
                      <div className="aoc-books-row">
                        {dbooks.length > 0 ? (
                          dbooks.map((b, bi) => {
                            const img = getBookImage(b.name);
                            return (
                              <div key={bi} className="aoc-book">
                                <div className="aoc-book-thumb">
                                  {img ? (
                                    <img
                                      src={img}
                                      alt={b.name}
                                      className="aoc-book-img"
                                      loading="lazy"
                                    />
                                  ) : (
                                    <div className="aoc-book-ph">
                                      <Package size={20} />
                                    </div>
                                  )}
                                  {b.quantity > 1 && (
                                    <span className="aoc-book-qty">
                                      ×{b.quantity}
                                    </span>
                                  )}
                                </div>
                                <span className="aoc-book-name" title={b.name}>
                                  {b.name}
                                </span>
                                <span className="aoc-book-price">
                                  {b.total > 0
                                    ? `₹${b.total}`
                                    : b.price > 0
                                      ? `₹${b.price}`
                                      : "—"}
                                </span>
                              </div>
                            );
                          })
                        ) : (
                          <div className="aoc-book aoc-book-empty">
                            Books not listed
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="aoc-money">
                      <div className="aoc-money-cell">
                        <span>Revenue</span>
                        <strong>₹{order.revenue.toLocaleString()}</strong>
                      </div>
                      <div className="aoc-money-cell">
                        <span>Cost</span>
                        <strong>₹{order.totalCost.toLocaleString()}</strong>
                      </div>
                      <div
                        className={`aoc-money-cell ${dpnl >= 0 ? "pos" : "neg"}`}
                      >
                        <span>Profit</span>
                        <strong>
                          {dpnl >= 0 ? "+" : "−"}₹
                          {Math.abs(dpnl).toLocaleString()}
                        </strong>
                      </div>
                    </div>

                    <div className="aoc-foot">
                      <div className="aoc-meta">
                        <span>{order["Payment Type"] || "—"}</span>
                        <span className="aoc-dot">·</span>
                        <span>{cleanDeliveryType(order["Delivery Type"])}</span>
                      </div>
                      <div className="aoc-edit-row">
                        <button
                          type="button"
                          className="aoc-edit"
                          onClick={() => {
                            setDetailOrder(null);
                            openEditModal(order);
                          }}
                        >
                          <Edit size={14} /> Edit
                        </button>
                        <button
                          type="button"
                          className="aoc-delete"
                          onClick={() => deleteOrderRow(order)}
                        >
                          <Trash2 size={14} /> Delete
                        </button>
                      </div>
                    </div>
      </>
    );
  };

  // Create product and UTM links are their own pages now (from Settings); the
  // Dispatch page shows the queue (and scan / paste when opened by link).
  const bookSub =
    activeTab === "product"
      ? "product"
      : activeTab === "utm"
        ? "utm"
        : bookSubTab === "product" || bookSubTab === "utm"
          ? "queue"
          : bookSubTab;
  return (
    <div className={`my-orders-page mo-glass${anSwitching ? " an-loading" : ""}${darkMode ? " mo-dark" : ""}${bottomSearch ? " has-bsearch" : ""}${pendingShipIds.length ? " has-shipbar" : ""}${activeTab === "book" && bookSubTab === "queue" ? " mo-in-dispatch" : ""}`}>
      {/* New-order chime (drop the audio file at /public/sounds/new-order.mp3) */}
      <audio
        ref={newOrderAudioRef}
        src="/sounds/new-order.mp3"
        preload="auto"
      />

      <div className={`mo-shell${railCollapsed ? " is-collapsed" : ""}`}>
        {/* ===== Left navigation rail (desktop) ===== */}
        <AdminRail
          tabs={FRAME_TABS}
          current={frameTab}
          orders={filteredOrders.length}
          toConfirm={cqSorted.length}
          collapsed={railCollapsed}
          dark={darkMode}
          syncedAt={ordersFetchedAt}
          onGo={frame.go}
          onCollapse={frame.rail}
          onTheme={frame.theme}
        />

        {/* ===== Main column ===== */}
        <div className="mo-main">
          {/* Top bar (styles: AdminFrame.css) */}
          <header className="af-top">
            {!MAIN_TABS.includes(activeTab) && (
              <button
                type="button"
                className="af-btn back"
                onClick={goBack}
                aria-label="Back"
                title="Back"
              >
                <ArrowLeft size={20} />
              </button>
            )}
            <div className="af-title">
              <h1>
                {SECTION_TABS.find((t) => t.key === activeTab)?.label ||
                  "Manage Orders"}
              </h1>
              <p>
                {activeTab === "analytics"
                  ? periodRangeText.replace(" · so far", "").replace(new RegExp(`,? ${new Date().getFullYear()}`), "") || "All time"
                  : activeTab === "book"
                    ? `${dispatchIds.length} in the dispatch queue`
                    : activeTab === "users"
                      ? "Customers, wallets and reviews"
                      : activeTab === "track"
                        ? "Paste tracking IDs, match and notify"
                        : activeTab === "timers"
                          ? "What people leave in their bags"
                          : activeTab === "rewards"
                          ? "Scratches, skips and gift claims"
                          : activeTab === "confirm"
                            ? cqSorted.length
                              ? `${cqSorted.length} waiting to confirm`
                              : "All caught up"
                            : activeTab === "settings"
                              ? "Pages, tools and preferences"
                              : activeTab === "live"
                                ? "Live India Post status for shipped orders"
                                : activeTab === "paid"
                                  ? "Mark COD orders as paid"
                                  : activeTab === "deliv"
                                    ? "Mark orders as delivered"
                                    : activeTab === "carts"
                                      ? "Shoppers' bags, with a WhatsApp nudge"
                                      : activeTab === "notes"
                                        ? "Notes saved to the sheet"
                              : activeTab === "batch"
                                ? "Labels for a list of order IDs"
                                : activeTab === "postbook"
                                ? "What India Post charged, by day, city and weight"
                                : activeTab === "parcel"
                                ? "Where each parcel has reached, with a WhatsApp update"
                                : activeTab === "collect"
                                ? "Money received, COD due and cheques"
                                : activeTab === "lookup"
                                ? "Every order and wallet entry for a number"
                                : activeTab === "slog"
                                ? "Every status change, day by day"
                                : activeTab === "scan"
                                ? "Scan, weigh, save, next"
                                : activeTab === "ipmerge"
                                ? "One file from the ones saved on each device"
                                : activeTab === "product"
                                ? "A price link for one customer"
                                : activeTab === "utm"
                                ? "Campaign links for ads and posts"
                                : ((n) => `${n} ${n === 1 ? "order" : "orders"} in view`)(todoStep ? visibleOrdersRaw.length : filteredOrders.length)}
              </p>
            </div>

            {/* Analytics section tabs live in the top bar (jump + scroll spy). */}
            {activeTab === "analytics" && (
              <nav className="af-tabs" aria-label="Analytics sections">
                {AN_VIEWS.map((v) => {
                  const on = anView === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      aria-current={on ? "true" : undefined}
                      className={`af-tab${on ? " on" : ""}`}
                      onClick={() => pickAnView(v.id)}
                    >
                      <span>{v.label}</span>
                    </button>
                  );
                })}
              </nav>
            )}

          <div className="af-tools">
            <FindButton onClick={() => setFinding(true)} />
            {/* Home: one period for every section, ‹ Month › */}
            {activeTab === "analytics" && (
          <>
            {analyticsPeriod !== "all" && (
              <button
                type="button"
                className="af-btn af-arrow"
                onClick={() => setPeriodOffset((o) => o - 1)}
                aria-label={`Previous ${analyticsPeriod}`}
              >
                <ChevronLeft size={16} />
              </button>
            )}
            <label className="af-pick">
              <select
                value={analyticsPeriod}
                onChange={(e) => selectPeriod(e.target.value)}
                aria-label="Period"
              >
                <option value="day">Day</option>
                <option value="week">Week</option>
                <option value="month">Month</option>
                <option value="year">Year</option>
                <option value="all">All</option>
              </select>
              <ChevronDown size={14} aria-hidden="true" />
            </label>
            {analyticsPeriod !== "all" && (
              <button
                type="button"
                className={`af-btn af-arrow${periodWindow.canNext ? "" : " off"}`}
                onClick={() => setPeriodOffset((o) => Math.min(0, o + 1))}
                disabled={!periodWindow.canNext}
                aria-label={`Next ${analyticsPeriod}`}
              >
                <ChevronRight size={16} />
              </button>
            )}
            {periodOffset !== 0 && (
              <button type="button" className="af-btn now af-desk" onClick={() => setPeriodOffset(0)}>
                Now
              </button>
            )}
          </>
            )}
            <button
              type="button"
              className={`af-btn${refreshBusy ? " busy" : ""}`}
              disabled={refreshBusy}
              onClick={async () => {
                setRefreshBusy(true);
                try {
                  await invalidateCache();
                  await Promise.all([
                    fetchOrders({ silent: true, force: true }),
                    fetchReturns({ force: true }),
                    fetchWalletSheet({ force: true }),
                  ]);
                  showToast("Orders refreshed ✓", "success");
                } catch {
                  showToast("Couldn't refresh — try again.", "error");
                } finally {
                  setRefreshBusy(false);
                }
              }}
              title="Refresh orders from the sheet"
              aria-label="Refresh orders"
            >
              <RefreshCw size={20} />
            </button>
            <label
              className={`af-pick clock af-desk${ordersFromCache ? " cached" : ""}`}
              title={`Reuse loaded data for this long before calling the sheet again${
                ordersFetchedAt ? ` · data from ${new Date(ordersFetchedAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}${ordersFromCache ? " (cached)" : ""}` : ""
              }`}
            >
              <Clock size={13} aria-hidden="true" />
              <select
                value={cacheMin}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  setCacheMin(n);
                  setCacheMinutes(n);
                  showToast(n ? `Data reused for ${n} min before reloading` : "Cache off — every load reads the sheet", "info");
                }}
                aria-label="Cache time"
              >
                {CACHE_OPTIONS.map((m) => (
                  <option key={m} value={m}>
                    {m ? `${m} min` : "Off"}
                  </option>
                ))}
              </select>
            </label>
            {/* Phones: on Settings, and in Quick find; other pages need the room. */}
            {activeTab === "settings" && (
            <button
              type="button"
              className="af-btn af-phone"
              onClick={toggleDark}
              title={darkMode ? "Switch to light" : "Switch to dark"}
              aria-label={darkMode ? "Switch to light mode" : "Switch to dark mode"}
            >
              {darkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            )}
          </div>
          <OfflineNote />
        </header>

        {/* Section content — re-enters whenever the active tab changes */}
        <motion.div
          key={activeTab}
          className="mo-section"
          initial={SECTION_MOTION.initial}
          animate={SECTION_MOTION.animate}
          transition={SECTION_MOTION.transition}
        >

        {/* ===== Analytics (accordion) ===== */}
        {/* ===== Analytics (curated dashboard) ===== */}
        {activeTab === "analytics" && (
          <div
            className="an2"
            onMouseMove={onChartMove}
            onMouseLeave={onChartLeave}
            onPointerDown={onChartTap}
          >
            {chartTip &&
              typeof document !== "undefined" &&
              createPortal(
                <EdgeSafeTip
                  className={`an2-tip${chartTip.below ? " below" : ""}${darkMode ? " mo-dark" : ""}`}
                  x={chartTip.x}
                  y={chartTip.y}
                >
                  {chartTip.text}
                </EdgeSafeTip>,
                moPortalTarget(),
              )}

            {/* Which orders the numbers are built from. */}
            {/* View switcher + live status — sticky, one view at a time. */}
            <div className="an3-bar">
              <div className="an3-tabs" role="tablist" aria-label="Analytics views">
                {AN_VIEWS.map((v) => {
                  const on = anView === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      className={`an3-tab${on ? " on" : ""}`}
                      onClick={() => pickAnView(v.id)}
                    >
                      {on && (
                        <motion.span
                          layoutId="an3-tab-pill"
                          className="an3-tab-pill"
                          transition={PILL_SPRING}
                        />
                      )}
                      <span className="an3-tab-t">{v.label}</span>
                    </button>
                  );
                })}
              </div>
              <button
                type="button"
                className={`an3-live${anLiveBusy ? " busy" : ""}`}
                onClick={liveRefresh}
                disabled={anLiveBusy}
                title="Live from the orders sheet · refreshes every 2 min · tap to refresh now"
              >
                <span className="an3-live-dot" aria-hidden="true" />
                <span className="an3-live-t">
                  {anLiveBusy
                    ? "Refreshing…"
                    : (() => {
                        const m = ordersFetchedAt
                          ? Math.floor((liveNow - ordersFetchedAt) / 60000)
                          : null;
                        return m == null
                          ? "Live"
                          : m < 1
                            ? "Live · just now"
                            : `Live · ${m}m ago`;
                      })()}
                </span>
                <RefreshCw size={13} className="an3-live-ic" />
              </button>
            </div>

            <AnViewCtx.Provider value={anView}>
            <AnRangeCtx.Provider value={periodRangeText}>

            {/* Phone only: a calm first screen with the few numbers that
                matter; the detailed cards follow as you scroll. */}
            {anView === "1" && (
              <PhoneHero t={todayInsights} range={periodRangeText} />
            )}

            {SHOW_TODO_NOW && anView === "1" && !(loading && !orders.length) && (
              <TodoNow
                steps={TODO_STEPS.map((x) => ({ ...x, n: x.k === "confirm" ? cqSorted.length : todoCounts[x.k] || 0 }))}
                onOpen={openTodo}
              />
            )}

            {/* ===== Today: live totals and predictions ===== */}
            {anView === "1" && (<>
            {(() => {
              const t = todayInsights;
              const rs = (v) => `₹${Math.round(v).toLocaleString("en-IN")}`;
              const delta = (cur, base) => {
                if (!base) return null;
                const p = Math.round(((cur - base) / base) * 100);
                return p;
              };
              const tiles = [
                { k: "Orders", Ic: ShoppingBag, v: t.today.n, f: (x) => Math.round(x).toLocaleString("en-IN"), p: t.projected.n, pd: t.perDay.n, a: t.avgDay.n, y: t.yesterday.n },
                { k: "Revenue", Ic: IndianRupee, v: t.today.revenue, f: rs, p: t.projected.revenue, pd: t.perDay.revenue, a: t.avgDay.revenue, y: t.yesterday.revenue },
                { k: "Gross profit", Ic: TrendingUp, v: t.today.profit, f: rs, p: t.projected.profit, pd: t.perDay.profit, a: t.avgDay.profit, y: t.yesterday.profit },
                { k: "Books", Ic: BookOpen, v: t.today.books, f: (x) => Math.round(x).toLocaleString("en-IN"), p: t.projected.books, pd: t.perDay.books, a: t.avgDay.books, y: t.yesterday.books },
              ];
              const W = t.W;
              const kindWord = W ? { day: "day", week: "week", month: "month", year: "year" }[W.kind] : "";
              const dayName = (d) => d.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "short" });
              // Heading + comparison wording for whatever window is showing.
              const head = !W
                ? t.N === 1
                  ? "Today"
                  : `Last ${t.N} days`
                : t.isToday
                  ? "Today"
                  : W.kind === "day"
                    ? dayName(W.start)
                    : W.current
                      ? `This ${kindWord} so far`
                      : W.label;
              const cmpLong = !W
                ? t.N === 1
                  ? "vs this time yesterday"
                  : `vs previous ${t.N} days`
                : t.isToday
                  ? "vs this time yesterday"
                  : W.kind === "day"
                    ? "vs the day before"
                    : W.current
                      ? `vs same point last ${kindWord}`
                      : `vs previous ${kindWord}`;
              // Card header: dates, how far into the period, what the change compares to.
              const DAYMS = 86400000;
              const hdr = (() => {
                if (!W) {
                  const end = new Date();
                  const start = new Date(end);
                  start.setDate(end.getDate() - (t.N - 1));
                  return { dates: fmtSpan(start, end), pace: t.N === 1 ? "Live" : `${t.N} days` };
                }
                const endShown = new Date(Math.min(W.end.getTime(), W.endFull.getTime()) - 1);
                const total = Math.round((W.endFull.getTime() - W.start.getTime()) / DAYMS);
                const done = Math.min(total, Math.floor((Date.now() - W.start.getTime()) / DAYMS) + 1);
                const pace = t.isToday
                  ? "Live"
                  : W.kind === "day"
                    ? ""
                    : W.current
                      ? `Day ${done} of ${total}`
                      : `${total} days`;
                return { dates: fmtSpan(W.start, endShown), pace };
              })();
              const cmpName = t.cmpStart
                ? W.kind === "day"
                  ? t.cmpStart.toLocaleDateString("en-IN", { day: "numeric", month: "short" })
                  : fmtSpan(t.cmpStart, new Date(t.cmpEnd.getTime() - 1))
                : `Previous ${t.N} days`;
              return (
                <An2Group step="0" headless title={head}>
                  <div className="sx-card">
                    <header className="sx-head">
                      <div className="sx-head-t">
                        <h2>{head}</h2>
                        <p>
                          {hdr.dates}
                          {hdr.pace ? <span className="sx-pace">{hdr.pace}</span> : null}
                          {W ? <span className="sx-cmp">{cmpLong}</span> : null}
                        </p>
                      </div>
                      {/* Period for the whole Home page: one word + ‹ › */}
                      <div className="sx-period">
                        {analyticsPeriod !== "all" && (
                          <button
                            type="button"
                            className="sx-arrow"
                            onClick={() => setPeriodOffset((o) => o - 1)}
                            aria-label={`Previous ${analyticsPeriod}`}
                          >
                            <ChevronLeft size={16} />
                          </button>
                        )}
                        <label className="sx-sel">
                          <select
                            value={analyticsPeriod}
                            onChange={(e) => selectPeriod(e.target.value)}
                            aria-label="Period"
                          >
                            <option value="day">Day</option>
                            <option value="week">Week</option>
                            <option value="month">Month</option>
                            <option value="year">Year</option>
                            <option value="all">All</option>
                          </select>
                          <ChevronDown size={14} aria-hidden="true" />
                        </label>
                        {analyticsPeriod !== "all" && (
                          <button
                            type="button"
                            className="sx-arrow"
                            onClick={() => setPeriodOffset((o) => Math.min(0, o + 1))}
                            disabled={!periodWindow.canNext}
                            aria-label={`Next ${analyticsPeriod}`}
                          >
                            <ChevronRight size={16} />
                          </button>
                        )}
                        {periodOffset !== 0 && (
                          <button type="button" className="sx-now" onClick={() => setPeriodOffset(0)}>
                            Now
                          </button>
                        )}
                      </div>
                      {!W && (
                        <div className="td-range" role="radiogroup" aria-label="Days">
                          {[1, 7, 14, 30].map((d) => (
                            <button
                              key={d}
                              type="button"
                              role="radio"
                              aria-checked={t.N === d}
                              className={`td-range-b${t.N === d ? " on" : ""}`}
                              onClick={() => setTdRange(d)}
                            >
                              {d === 1 ? "Today" : `${d}D`}
                            </button>
                          ))}
                        </div>
                      )}
                    </header>
                    {tiles.map((x) => {
                      const dy = delta(x.v, x.y);
                      return (
                        <div
                          className="sx-stat"
                          key={x.k}
                          title={
                            t.isToday
                              ? `14-day average ${x.f(x.a)} · yesterday by now ${x.f(x.y)}`
                              : `${cmpName}: ${x.f(x.y)}`
                          }
                        >
                          <span className="sx-k">
                            <x.Ic size={14} aria-hidden="true" />
                            {x.k === "Gross profit" ? (
                              <button
                                type="button"
                                className="sx-k-link"
                                onClick={() => setProfitOpen(true)}
                                aria-label="See profit by book"
                              >
                                {x.k}
                              </button>
                            ) : (
                              x.k
                            )}
                          </span>
                          <span className="sx-v">{x.f(x.v)}</span>
                          <span className="sx-foot">
                            {dy != null && (
                              <span className={`sx-d ${dy >= 0 ? "up" : "down"}`}>
                                {dy >= 0 ? "↑" : "↓"} {Math.abs(dy)}%
                              </span>
                            )}
                            <span className="sx-note">
                              {t.isToday ? "Close ~" : t.N === 1 ? "Usual " : ""}
                              <b>{t.isToday ? x.f(x.p) : t.N === 1 ? x.f(x.a) : x.f(x.pd)}</b>
                              {t.isToday || t.N === 1 ? "" : " / day"}
                            </span>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                  {profitOpen && (
                    <GrossProfitSheet
                      orders={t.winList}
                      title={`Profit by book · ${head}`}
                      total={t.today.profit}
                      onClose={() => setProfitOpen(false)}
                    />
                  )}
                  <div className="sx-pair sx-pair-stack">
                    <HourPanel
                      hours={t.hours}
                      hoursRev={t.hoursRev}
                      prevHours={t.prevHours}
                      prevRev={t.prevRev}
                      usual={t.usual}
                      isToday={t.isToday}
                      hourNow={t.hourNow}
                      minNow={t.minNow}
                      label={
                        t.isToday
                          ? "Today"
                          : W
                            ? W.kind === "day"
                              ? W.start.toLocaleDateString("en-IN", { day: "numeric", month: "short" })
                              : `${hdr.dates} · ${t.N} days`
                            : `Last ${t.N} days`
                      }
                      visitorDays={!W || W.current ? t.N : 0}
                    />
                    <SxKvList
                      loading={loading && !orders.length}
                      title={t.isToday ? "Forecast" : "Compared"}
                      info="Predicted from this period's pace blended with the last 14 days"
                      bars
                      sub={t.isToday ? "Today against the usual day" : "Revenue"}
                      rows={
                        t.isToday
                          ? [
                              { k: "Today, by midnight", v: `${t.projected.n} orders`, sub: rs(t.projected.revenue), hi: true, bar: t.projected.revenue },
                              { k: "Tomorrow", v: `${t.tomorrow.n} orders`, sub: rs(t.tomorrow.revenue), bar: t.tomorrow.revenue },
                              { k: "Day so far", v: `${Math.round(t.share * 100)}%`, sub: "of usual orders are in", pct: Math.round(t.share * 100) },
                              ...(t.best.date
                                ? [{ k: t.best.inWindow ? "Best day this period" : "Best day (30 days)", v: rs(t.best.revenue), sub: `${t.best.n} orders · ${t.best.date.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`, bar: t.best.revenue }]
                                : []),
                            ]
                          : [
                              { k: W ? (W.kind === "day" ? head : W.current ? `This ${kindWord} so far` : W.label) : `Last ${t.N} days`, v: rs(t.today.revenue), sub: `${t.today.n} orders`, hi: true, bar: t.today.revenue },
                              { k: cmpName, v: rs(t.yesterday.revenue), sub: `${t.yesterday.n} orders`, bar: t.yesterday.revenue },
                              ...(t.N > 1 ? [{ k: "Per day", v: rs(t.perDay.revenue), sub: `${t.perDay.n.toFixed(1)} orders` }] : []),
                              ...(t.landing ? [{ k: `By end of ${kindWord}`, v: rs(t.landing.revenue), sub: `${t.landing.n} orders at this pace`, bar: t.landing.revenue }] : []),
                              ...(!W || W.current ? [{ k: "Tomorrow (forecast)", v: rs(t.tomorrow.revenue), sub: `${t.tomorrow.n} orders` }] : []),
                              ...(t.best.date
                                ? [{ k: t.best.inWindow ? (W?.current ? `Best day this ${kindWord}` : `Best day in ${W?.label || "range"}`) : "Best day (30 days)", v: rs(t.best.revenue), sub: `${t.best.n} orders · ${t.best.date.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` }]
                                : []),
                            ]
                      }
                    />
                  </div>
                </An2Group>
              );
            })()}

            <An2Group step="1" headless title="Overview">
              {/* Overview: what the month card above doesn't show — money
                  quality and order health — as two short lists. */}
              <div className="sx-card sx-list">
                <header className="sx-head">
                  <div className="sx-head-t">
                    <h2>Overview</h2>
                    <p>
                      {periodRangeText}
                      {prevOverview ? <span className="sx-cmp">{prevOverview.label}</span> : null}
                    </p>
                  </div>
                </header>
                <section className="sx-sec" aria-label="Money">
                  <h3>Money</h3>
                  {analyticsPeriod === "all" && (
                    <>
                      <SxRow icon={IndianRupee} label="Revenue" value={`₹${overview.revenue.toLocaleString()}`} note={`${overview.n.toLocaleString()} orders`} />
                      <SxRow icon={TrendingUp} label={overview.profit >= 0 ? "Gross profit" : "Gross loss"} value={`${overview.profit >= 0 ? "" : "−"}₹${Math.abs(overview.profit).toLocaleString()}`} />
                    </>
                  )}
                  <SxRow
                    icon={ShoppingBag}
                    label="Avg order"
                    value={`₹${overview.aov.toLocaleString()}`}
                    note={`${overview.unitsPerOrder} books per order`}
                    delta={kpiDelta(overview.aov, prevOverview?.aov)}
                  />
                  <SxRow
                    icon={overview.profit >= 0 ? TrendingUp : TrendingDown}
                    label="Gross margin"
                    value={`${overview.margin}%`}
                    note={`${overview.profit >= 0 ? "" : "−"}₹${Math.abs(overview.profit).toLocaleString()} gross profit`}
                    delta={kpiDelta(overview.margin, prevOverview?.margin, { unit: "pts" })}
                  />
                  <SxRow
                    icon={Package}
                    label="Total cost"
                    value={`₹${overview.cost.toLocaleString()}`}
                    note={`incl. ₹${overview.delivery.toLocaleString()} postage`}
                    delta={kpiDelta(overview.cost, prevOverview?.cost, { lowerIsBetter: true })}
                  />
                  <SxRow
                    icon={Wallet}
                    label="Wallet outstanding"
                    value={`₹${walletUsers.total.toLocaleString()}`}
                    note={`${walletUsers.count} customer${walletUsers.count === 1 ? "" : "s"} hold balance`}
                  />
                </section>
                <section className="sx-sec" aria-label="Order health">
                  <h3>Order health</h3>
                  <SxRow
                    icon={CheckCircle}
                    label="Delivered"
                    value={overview.delivered + overview.cancelled ? `${overview.successRate}%` : "–"}
                    note={`${overview.delivered} delivered · ${overview.openN} still open`}
                    delta={overview.delivered + overview.cancelled ? kpiDelta(overview.successRate, prevOverview?.successRate, { unit: "pts" }) : null}
                    meter={{ pct: overview.successRate, tone: "good" }}
                  />
                  <SxRow
                    icon={RotateCcw}
                    label="Cancel & return"
                    value={`${overview.cancelRate}%`}
                    note={`${overview.cancelled} order${overview.cancelled === 1 ? "" : "s"} lost`}
                    delta={kpiDelta(overview.cancelRate, prevOverview?.cancelRate, { unit: "pts", lowerIsBetter: true })}
                    meter={{ pct: overview.cancelRate, tone: "bad" }}
                  />
                  <SxRow
                    icon={ShieldCheck}
                    label="Prepaid"
                    value={`${overview.prepaidRate}%`}
                    note={`${overview.upiN} UPI · ${overview.advN} ₹99 advance`}
                    delta={kpiDelta(overview.prepaidRate, prevOverview?.prepaidRate, { unit: "pts" })}
                    meter={{ pct: overview.prepaidRate, tone: "c1" }}
                  />
                </section>
              </div>

              <div className="an3-main">
              {/* Monthly run rate — one line per month, plotted by day-of-month */}
              <An2Section
                wide
                className="rr-card"
                range={`Jan – Dec ${monthlyRunRate.year} · by month`}
                title={`Live month · run rate ${monthlyRunRate.year}`}
                sub={`Cumulative ${
                  runRateMetric === "revenue" ? "revenue" : "orders"
                } by day of month · dashed = forecast`}
              >
                {/* Orders / revenue — drives both the insights and the chart. */}
                {(() => {
                  // Segmented switch: each option shows this month's figure.
                  const curM = monthlyRunRate.months.find((m) => m.isCurrent);
                  const opts = [
                    {
                      k: "orders",
                      Icon: ShoppingBag,
                      label: "Orders",
                      v: curM ? curM.total.toLocaleString("en-IN") : "—",
                    },
                    {
                      k: "revenue",
                      Icon: IndianRupee,
                      label: "Revenue",
                      v: curM ? `₹${Math.round(curM.totalRev).toLocaleString("en-IN")}` : "—",
                    },
                  ];
                  return (
                    <div className="an2-mrr-seg" role="tablist" aria-label="Run-rate metric">
                      {opts.map(({ k, Icon, label, v }) => {
                        const on = (runRateMetric === "revenue") === (k === "revenue");
                        return (
                          <button
                            key={k}
                            type="button"
                            role="tab"
                            aria-selected={on}
                            className={`an2-mrr-seg-btn${on ? " on" : ""}`}
                            onClick={() => setRunRateMetric(k)}
                          >
                            {on && (
                              <motion.span
                                layoutId="an2-mrr-seg-pill"
                                className="an2-mrr-seg-pill"
                                transition={PILL_SPRING}
                              />
                            )}
                            <span className="an2-mrr-seg-ic">
                              <Icon size={15} />
                            </span>
                            <span className="an2-mrr-seg-t">
                              <span className="an2-mrr-seg-l">{label}</span>
                              <b className="an2-mrr-seg-v">
                                {v}
                                <em> this month</em>
                              </b>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })()}
                {/* Insights first: the questions an owner asks of this chart,
                    answered in words — ahead or behind, where it lands, what a
                    record takes, and which way it is trending. */}
                {runInsights &&
                  (() => {
                    const r = runInsights;
                    const f = (n) =>
                      r.isRev
                        ? `₹${Math.round(n).toLocaleString("en-IN")}`
                        : Math.round(n).toLocaleString("en-IN");
                    const fd = (n) =>
                      r.isRev
                        ? `₹${Math.round(n).toLocaleString("en-IN")}/day`
                        : `${(Math.round(n * 10) / 10).toLocaleString("en-IN")}/day`;
                    const tone = (n) => (n == null || n === 0 ? "" : n > 0 ? " up" : " down");
                    const unit = r.isRev ? "revenue" : "orders";
                    let headline;
                    if (r.vsPrevSameDay == null) {
                      headline = `${r.cur.label}: ${f(r.now)} ${unit} in ${r.curDay} days, heading for about ${f(r.proj)}.`;
                    } else {
                      headline = `${r.cur.label} is ${Math.abs(r.vsPrevSameDay)}% ${r.vsPrevSameDay >= 0 ? "ahead of" : "behind"} ${r.prev.label} at day ${r.curDay} and on track for about ${f(r.proj)} ${unit}.`;
                    }
                    const target = r.best ? Math.max(r.bestTotal, r.proj) : r.proj;
                    const nowPct = target ? (r.now / target) * 100 : 0;
                    const projPct = target ? (r.proj / target) * 100 : 0;
                    const bestPct = target && r.best ? (r.bestTotal / target) * 100 : null;
                    const beat = r.best && r.proj >= r.bestTotal;
                    const delta = (n, extra) =>
                      n == null ? null : (
                        <span className={`sx-d${tone(n)}`}>
                          {n > 0 ? "↑" : n < 0 ? "↓" : ""} {Math.abs(n)}%{extra ? ` ${extra}` : ""}
                        </span>
                      );
                    return (
                      <div className="rr-sx">
                        <div className="sx-hero rr-sx-hero">
                          <span className="sx-hero-k">{r.cur.label} should end at</span>
                          <b className="sx-hero-v">
                            {f(r.proj)}
                            <small> {unit}</small>
                          </b>
                          <span className="sx-hero-sub">
                            {r.vsPrevSameDay != null
                              ? `${Math.abs(r.vsPrevSameDay)}% ${r.vsPrevSameDay >= 0 ? "ahead of" : "behind"} ${r.prev.label} at day ${r.curDay}`
                              : `${f(r.now)} in ${r.curDay} days`}
                          </span>
                          <motion.span
                            className="rr-track"
                            initial="hide"
                            whileInView="show"
                            viewport={{ once: true, amount: 0.5 }}
                            aria-label={`${f(r.now)} so far, ${f(r.proj)} projected${r.best ? `, best month ${f(r.bestTotal)}` : ""}`}>
                            <motion.i
                              className="proj"
                              variants={{ hide: { width: "0%" }, show: { width: `${Math.min(100, projPct)}%`, transition: { duration: 0.9, delay: 0.2, ease: [0.22, 1, 0.36, 1] } } }}
                            />
                            <motion.i
                              className="now"
                              variants={{ hide: { width: "0%" }, show: { width: `${Math.min(100, nowPct)}%`, transition: { duration: 0.8, ease: [0.22, 1, 0.36, 1] } } }}
                            />
                            {bestPct != null && <b style={{ left: `${Math.min(100, bestPct)}%` }} />}
                          </motion.span>
                          <span className="rr-track-key">
                            <span><i className="now" /> So far {f(r.now)}</span>
                            <span><i className="proj" /> Projected</span>
                            {r.best && (
                              <span><i className="best" /> Best: {r.best.label} {f(r.bestTotal)}</span>
                            )}
                          </span>
                        </div>
                        <section className="sx-sec">
                          <SxRow
                            icon={CalendarDays}
                            label={`So far · day ${r.curDay}`}
                            note={r.prev ? `${r.prev.label} had ${f(r.prevSameDay)} by now` : null}
                            value={f(r.now)}
                            delta={delta(r.vsPrevSameDay)}
                          />
                          <SxRow
                            icon={Trophy}
                            label={r.best && r.now >= r.bestTotal ? `Beat ${r.best.label}` : beat ? `On course to beat ${r.best.label}` : r.best ? `To beat ${r.best.label}` : "Best month"}
                            note={
                              r.best && r.now >= r.bestTotal
                                ? `Your best month so far. ${r.best.label} ended on ${f(r.bestTotal)}`
                                : r.needPerDay != null
                                  ? `Need ${fd(r.needPerDay)} for ${r.daysLeft} day${r.daysLeft === 1 ? "" : "s"} · doing ${fd(r.runRatePerDay)}`
                                  : null
                            }
                            value={r.best ? f(Math.abs(r.bestTotal - r.now)) : f(r.bestTotal)}
                            delta={r.best ? <span className="sx-d">{r.now >= r.bestTotal ? "ahead" : "to go"}</span> : null}
                            meter={r.best ? { pct: (r.now / r.bestTotal) * 100, tone: beat ? "good" : "warn" } : null}
                          />
                          <SxRow
                            icon={Activity}
                            label="Last 7 days"
                            note="vs the 7 days before"
                            value={fd(r.runRatePerDay)}
                            delta={delta(r.momentum)}
                          />
                          <SxRow
                            icon={BarChart3}
                            label="Year to date"
                            note={`avg ${f(r.avgMonth)} a month`}
                            value={f(r.ytd)}
                          />
                        </section>
                      </div>
                    );
                  })()}
                {(() => {
                  const { months, max, maxRev, year } = monthlyRunRate;
                  const isRev = runRateMetric === "revenue";
                  const maxV = isRev ? maxRev : max;
                  const valOf = (p) => (isRev ? p.rev : p.value);
                  const totOf = (m) => (isRev ? m.totalRev : m.total);
                  const fmtV = (v) =>
                    isRev ? `₹${Number(v).toLocaleString("en-IN")}` : v;
                  const W = 700;
                  const H = 220;
                  const padL = 6;
                  const padR = 6;
                  const padT = 8;
                  const padB = 2;
                  const iW = W - padL - padR;
                  const iH = H - padT - padB;
                  // Y axis: 4 steps on a round number (1, 2, 2.5, 5 × 10ⁿ).
                  const rawStep = Math.max(1, maxV) / 4;
                  const mag = 10 ** Math.floor(Math.log10(rawStep));
                  const yStep = ([1, 2, 2.5, 5, 10].find((k) => k * mag >= rawStep) || 10) * mag;
                  const yTop = yStep * Math.max(1, Math.ceil(maxV / yStep));
                  const yTicks = [];
                  for (let v = 0; v <= yTop + 1e-9; v += yStep) yTicks.push(v);
                  const fmtAxis = (v) => {
                    if (!isRev) return Math.round(v).toLocaleString("en-IN");
                    if (v >= 1e5) return `₹${+(v / 1e5).toFixed(1)}L`;
                    if (v >= 1e3) return `₹${+(v / 1e3).toFixed(v >= 1e4 ? 0 : 1)}k`;
                    return `₹${Math.round(v)}`;
                  };
                  const xOf = (day) => padL + iW * ((day - 1) / 30);
                  const yOf = (v) => padT + iH - (v / yTop) * iH;
                  const linePath = (pts) =>
                    pts
                      .map(
                        (p, i) =>
                          `${i === 0 ? "M" : "L"}${xOf(p.day)},${yOf(valOf(p))}`,
                      )
                      .join(" ");
                  // Playing: cut each line at the play day (interpolating the
                  // last segment) and report where its tip is.
                  const playing = mrrPlayDay != null;
                  const clipAt = (pts, d) => {
                    const out = [];
                    for (let i = 0; i < pts.length; i++) {
                      const p = pts[i];
                      if (p.day <= d) {
                        out.push({ day: p.day, v: valOf(p) });
                        continue;
                      }
                      const prev = pts[i - 1];
                      if (prev && prev.day < d) {
                        const f = (d - prev.day) / (p.day - prev.day);
                        out.push({ day: d, v: valOf(prev) + (valOf(p) - valOf(prev)) * f });
                      }
                      break;
                    }
                    return out;
                  };
                  const playLines = playing
                    ? months.map((m) => {
                        const c = clipAt(m.pts, mrrPlayDay);
                        return {
                          m,
                          d: c.map((q, i) => `${i === 0 ? "M" : "L"}${xOf(q.day)},${yOf(q.v)}`).join(" "),
                          tip: c.length ? c[c.length - 1] : null,
                        };
                      })
                    : [];
                  const cur = months.find((m) => m.isCurrent);
                  let blink = null;
                  if (cur && cur.pts.length) {
                    const last = cur.pts[cur.pts.length - 1];
                    blink = {
                      leftPct: (xOf(last.day) / W) * 100,
                      topPct: (yOf(valOf(last)) / H) * 100,
                      color: cur.color,
                    };
                  }
                  const hoverDay = mrrTip?.day;
                  const hoverRows = hoverDay
                    ? months
                        .map((m) => {
                          const p = m.pts.find((pt) => pt.day === hoverDay);
                          return p
                            ? { label: m.label, color: m.color, value: valOf(p) }
                            : null;
                        })
                        .filter(Boolean)
                        .sort((a, b) => b.value - a.value)
                    : [];
                  // Forecast for the live month on days it hasn't reached yet.
                  const fcPt =
                    hoverDay && cur?.predicted
                      ? cur.predicted.find(
                          (pt) => pt.day === hoverDay && !cur.pts.some((q) => q.day === hoverDay),
                        )
                      : null;
                  const fcRow = fcPt
                    ? { label: `${cur.label} forecast`, color: cur.color, value: valOf(fcPt), fc: true }
                    : null;
                  // Dots where each line crosses the hovered day.
                  const hoverDots = [
                    ...hoverRows.map((r) => ({ color: r.color, v: r.value, key: r.label })),
                    ...(fcRow ? [{ color: fcRow.color, v: fcRow.value, key: "fc", fc: true }] : []),
                  ];
                  // Keep the tooltip inside the card: right of the cursor on
                  // the left half, left of it on the right half.
                  const boxW = mrrRef.current?.clientWidth || 0;
                  const flip = boxW && mrrTip ? mrrTip.x > boxW / 2 : false;
                  if (!months.length)
                    return (
                      <p className="an2-bp-empty">No orders yet this year.</p>
                    );
                  const dayNow = playing ? Math.floor(mrrPlayDay) : null;
                  // The day the chart is "at": the play head, or today.
                  const refDay = playing ? dayNow : cur?.pts?.[cur.pts.length - 1]?.day || 0;
                  const tipOf = Object.fromEntries(
                    playLines.filter((l) => l.tip).map((l) => [l.m.month, l.tip.v]),
                  );
                  const xPct = (d) => (xOf(d) / W) * 100;
                  // Fixed day ticks, minus any that would collide with the marker.
                  const xTicks = [1, 5, 10, 15, 20, 25, 31].filter(
                    (d) => !refDay || Math.abs(d - refDay) > 2,
                  );
                  return (
                    <>
                      <div className="mrr-bar">
                        <button
                          type="button"
                          className={`mrr-play${playing ? " on" : ""}`}
                          onClick={playing ? stopMrr : playMrr}
                          aria-label={playing ? "Stop the animation" : "Play the month race"}
                        >
                          {playing ? <Pause size={14} /> : <Play size={14} />}
                          {playing ? "Stop" : "Play"}
                        </button>
                        {refDay > 0 && (
                          <span className="mrr-daynow">
                            {playing ? "Replaying" : "Today"} · day <b>{refDay}</b> of 31
                          </span>
                        )}
                        <span className="mrr-unit">{isRev ? "Revenue (₹)" : "Orders"} · cumulative</span>
                      </div>
                      <div className="mrr-chart">
                        <div className="mrr-y" aria-hidden="true">
                          <span className="mrr-y-sizer">{fmtAxis(yTop)}</span>
                          {yTicks.map((v) => (
                            <span key={v} style={{ top: `${(yOf(v) / H) * 100}%` }}>
                              {fmtAxis(v)}
                            </span>
                          ))}
                        </div>
                        <div className="mrr-plotcol">
                      <div
                        className="an2-mrr"
                        ref={mrrRef}
                        onMouseMove={playing ? undefined : onMrrMove}
                        onMouseLeave={playing ? undefined : onMrrLeave}
                      >
                        <svg
                          className="an2-mrr-svg"
                          viewBox={`0 0 ${W} ${H}`}
                          preserveAspectRatio="none"
                          role="img"
                          aria-label="Monthly run-rate lines"
                        >
                          {yTicks.map((v) => (
                            <line
                              key={`g${v}`}
                              className={`mrr-grid${v === 0 ? " base" : ""}`}
                              x1={0}
                              x2={W}
                              y1={yOf(v)}
                              y2={yOf(v)}
                              vectorEffect="non-scaling-stroke"
                            />
                          ))}
                          {refDay > 0 && !hoverDay && (
                            <line
                              className="mrr-now"
                              x1={xOf(refDay)}
                              x2={xOf(refDay)}
                              y1={padT}
                              y2={padT + iH}
                              vectorEffect="non-scaling-stroke"
                            />
                          )}
                          {hoverDay && (
                            <line
                              x1={xOf(hoverDay)}
                              y1={padT}
                              x2={xOf(hoverDay)}
                              y2={padT + iH}
                              stroke="var(--dark-20, #cbd5e1)"
                              strokeWidth="1"
                              strokeDasharray="3 3"
                              vectorEffect="non-scaling-stroke"
                            />
                          )}
                          {playing && playLines.map(({ m, d }) => (
                            <path
                              key={`play-${m.month}`}
                              d={d}
                              fill="none"
                              stroke={m.color}
                              strokeWidth="2.5"
                              vectorEffect="non-scaling-stroke"
                              strokeLinejoin="round"
                              strokeLinecap="round"
                            />
                          ))}
                          {!playing && months.map((m) => (
                            <path
                              key={m.month}
                              d={linePath(m.pts)}
                              fill="none"
                              stroke={m.color}
                              strokeWidth="2"
                              vectorEffect="non-scaling-stroke"
                              strokeLinejoin="round"
                              strokeLinecap="round"
                              opacity={
                                hoverDay
                                  ? m.pts.some((p) => p.day === hoverDay)
                                    ? 1
                                    : 0.25
                                  : 0.9
                              }
                            />
                          ))}
                          {/* Dashed forecast for the rest of the current month */}
                          {!playing && months
                            .filter((m) => m.predicted && m.predicted.length > 1)
                            .map((m) => (
                              <path
                                key={`pred-${m.month}`}
                                d={linePath(m.predicted)}
                                fill="none"
                                stroke={m.color}
                                strokeWidth="2"
                                strokeDasharray="5 5"
                                vectorEffect="non-scaling-stroke"
                                strokeLinejoin="round"
                                strokeLinecap="round"
                                opacity={hoverDay ? 0.25 : 0.55}
                              />
                            ))}
                        </svg>

                        {playing &&
                          playLines
                            .filter((l) => l.tip)
                            .map(({ m, tip }) => (
                              <span
                                key={`tip-${m.month}`}
                                style={{
                                  position: "absolute",
                                  left: `${(xOf(tip.day) / W) * 100}%`,
                                  top: `${(yOf(tip.v) / H) * 100}%`,
                                  transform: "translate(-50%, -50%)",
                                  pointerEvents: "none",
                                  zIndex: 2,
                                }}
                              >
                                <i
                                  style={{
                                    display: "block",
                                    width: 10,
                                    height: 10,
                                    borderRadius: "50%",
                                    background: m.color,
                                    boxShadow: "0 0 0 3px #fff",
                                  }}
                                />
                              </span>
                            ))}

                        {blink && !playing && (
                          <span
                            className="an2-mrr-blink"
                            style={{
                              left: `${blink.leftPct}%`,
                              top: `${blink.topPct}%`,
                              "--bc": blink.color,
                            }}
                            title="Today"
                          />
                        )}

                        {hoverDay &&
                          hoverDots.map((d) => (
                            <span
                              key={d.key}
                              className={`an2-mrr-hdot${d.fc ? " fc" : ""}`}
                              style={{
                                left: `${(xOf(hoverDay) / W) * 100}%`,
                                top: `${(yOf(d.v) / H) * 100}%`,
                                "--bc": d.color,
                              }}
                            />
                          ))}

                        {hoverDay && (hoverRows.length > 0 || fcRow) && (
                          <div
                            className={`an2-mrr-tip v2${flip ? " flip" : ""}`}
                            style={
                              flip
                                ? { left: "auto", right: boxW - mrrTip.x + 14 }
                                : { left: mrrTip.x + 14 }
                            }
                          >
                            <div className="an2-mrr-tip-day">
                              Day {hoverDay} · {year}
                            </div>
                            {fcRow && (
                              <div className="an2-mrr-tip-row fc">
                                <i
                                  className="an2-mrr-tip-dot fc"
                                  style={{ borderColor: fcRow.color }}
                                />
                                <span className="an2-mrr-tip-m">{fcRow.label}</span>
                                <span className="an2-mrr-tip-v">
                                  ~{fmtV(fcRow.value)}
                                </span>
                              </div>
                            )}
                            {hoverRows.map((r) => (
                              <div className="an2-mrr-tip-row" key={r.label}>
                                <i
                                  className="an2-mrr-tip-dot"
                                  style={{ background: r.color }}
                                />
                                <span className="an2-mrr-tip-m">{r.label}</span>
                                <span className="an2-mrr-tip-v">
                                  {fmtV(r.value)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                          <div className="mrr-x" aria-hidden="true">
                            {xTicks.map((d) => (
                              <span key={d} style={{ left: `${xPct(d)}%` }} className={d === 1 ? "first" : d === 31 ? "last" : ""}>
                                {d}
                              </span>
                            ))}
                            {refDay > 0 && (
                              <span
                                className="mrr-x-now"
                                style={{ left: `${xPct(refDay)}%`, "--bc": cur?.color || "#16a34a" }}
                              >
                                {refDay}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="mrr-x-title">Day of the month</div>

                      <div className="an2-mrr-legend">
                        {months.map((m) => (
                          <span className="an2-mrr-leg" key={m.month}>
                            <i style={{ background: m.color }} />
                            {m.label}
                            <b>
                              {fmtV(Math.round(playing ? tipOf[m.month] ?? 0 : totOf(m)))}
                            </b>
                            {m.isCurrent && (
                              <span className="an2-mrr-leg-live">live</span>
                            )}
                          </span>
                        ))}
                      </div>
                    </>
                  );
                })()}
              </An2Section>

                <div className="an3-side">
              {/* Projection: where the period should land at today's pace */}
              {(() => {
                const unitWord =
                  analyticsPeriod === "week" ? "week" : analyticsPeriod === "year" ? "year" : analyticsPeriod === "month" ? "month" : "period";
                const left = Math.max(0, projection.projectedRev - projection.actualRev);
                const pct = Math.max(0, Math.min(100, projection.progressPct || 0));
                const pace = pulseSeries.pace;
                const prevRev = pace?.prevRev || 0;
                // What the numbers count: going-ahead orders only. The rest of
                // this period's orders, grouped by why they're left out.
                const outGroups = [
                  ["Unconfirmed", /unconfirm/i],
                  ["Pending", /pending/i],
                  ["Pre-cancelled", /pre[\s-]*cancel/i],
                  ["Cancelled", /cancel/i],
                  ["Refund", /refund/i],
                  ["On hold", /hold/i],
                  ["Returned / RTO", /return|\brto\b/i],
                  ["Lost / failed", /lost|fail/i],
                ];
                const excluded = {};
                analyticsOrdersAll.forEach((o) => {
                  if (!hasOrderId(o) || isCountedStatus(o["Order Status"])) return;
                  const st = String(o["Order Status"] || "");
                  const g = (outGroups.find(([, re]) => re.test(st)) || ["Other"])[0];
                  const e = (excluded[g] = excluded[g] || { n: 0, rev: 0, sts: new Set() });
                  e.n += 1;
                  e.sts.add(st);
                  e.rev += parseFloat(o["Total Amount"]) || o.revenue || 0;
                });
                const excludedList = outGroups.map(([g]) => g).concat("Other").filter((g) => excluded[g]);
                // Chip → Orders, filtered to those statuses for this period.
                const openLeftOut = (g) => {
                  setStatusFilter([...excluded[g].sts]);
                  if (periodWindow.start && periodWindow.end) {
                    const endD = new Date(Math.min(periodWindow.end.getTime() - 1, Date.now()));
                    setDateFrom(dayKey(periodWindow.start));
                    setDateTo(dayKey(endD));
                  } else {
                    setDateFrom("");
                    setDateTo("");
                  }
                  setSelectedDate("");
                  goToTab("orders");
                };
                const prevPct = prevRev ? Math.round((projection.actualRev / prevRev) * 100) : null;
                // Cumulative chart: solid = so far, dashed = projected to the
                // end, faint line = last period's whole total.
                const chart = (() => {
                  const daily = pulseSeries.revenue || [];
                  if (!projection.hasForecast || daily.length < 2) return null;
                  const Wd = 320;
                  const Ht = 120;
                  const pad = { l: 2, r: 2, t: 10, b: 4 };
                  const top = Math.max(projection.projectedRev, prevRev, 1) * 1.08;
                  const doneFrac = Math.min(1, projection.elapsedDays / Math.max(1, projection.totalDays));
                  const xs = (f) => pad.l + f * (Wd - pad.l - pad.r);
                  const ys = (v) => pad.t + (1 - v / top) * (Ht - pad.t - pad.b);
                  let run = 0;
                  const pts = daily.map((v, i) => {
                    run += v || 0;
                    return [xs(((i + 1) / daily.length) * doneFrac), ys(run)];
                  });
                  pts.unshift([xs(0), ys(0)]);
                  const line = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join("");
                  const last = pts[pts.length - 1];
                  const area = `${line}L${last[0].toFixed(1)},${ys(0).toFixed(1)}L${xs(0)},${ys(0).toFixed(1)}Z`;
                  const end = [xs(1), ys(projection.projectedRev)];
                  return (
                    <figure className="sx-chart" aria-label={`Revenue so far ₹${projection.actualRev.toLocaleString("en-IN")}, projected ₹${projection.projectedRev.toLocaleString("en-IN")}`}>
                      <div className="sx-chart-plot">
                      <svg viewBox={`0 0 ${Wd} ${Ht}`} preserveAspectRatio="none" aria-hidden="true">
                        <defs>
                          <linearGradient id="sxProjFill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#ea580c" stopOpacity="0.22" />
                            <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
                          </linearGradient>
                        </defs>
                        {prevRev > 0 && (
                          <line className="sx-chart-prev" x1={xs(0)} x2={xs(1)} y1={ys(prevRev)} y2={ys(prevRev)} />
                        )}
                        <line className="sx-chart-base" x1={xs(0)} x2={xs(1)} y1={ys(0)} y2={ys(0)} />
                        <path d={area} fill="url(#sxProjFill)" />
                        <path className="sx-chart-line" d={line} />
                        <path className="sx-chart-proj" d={`M${last[0].toFixed(1)},${last[1].toFixed(1)}L${end[0].toFixed(1)},${end[1].toFixed(1)}`} />
                        <circle className="sx-chart-dot" cx={last[0]} cy={last[1]} r="3.5" />
                        <circle className="sx-chart-end" cx={end[0] - 3} cy={end[1]} r="3" />
                      </svg>
                      {/* Value labels (HTML, so the stretched SVG never distorts text) */}
                      <span
                        className={`sx-chart-tag now${last[0] / Wd > 0.6 ? " left" : ""}`}
                        style={{ left: `${(last[0] / Wd) * 100}%`, top: `${(last[1] / Ht) * 100}%` }}
                      >
                        <b>₹{projection.actualRev.toLocaleString("en-IN")}</b>
                        <small>today</small>
                      </span>
                      <span
                        className="sx-chart-tag end"
                        style={{ top: `${(end[1] / Ht) * 100}%` }}
                      >
                        <b>₹{projection.projectedRev.toLocaleString("en-IN")}</b>
                        <small>projected</small>
                      </span>
                      {prevRev > 0 && (
                        <span className="sx-chart-tag prev" style={{ top: `${(ys(prevRev) / Ht) * 100}%` }}>
                          {pace.prevLabel} ₹{prevRev.toLocaleString("en-IN")}
                        </span>
                      )}
                      </div>
                      <figcaption>
                        <span><i className="k-now" /> So far</span>
                        <span><i className="k-proj" /> Projected</span>
                        {prevRev > 0 && <span><i className="k-prev" /> {pace.prevLabel} total</span>}
                      </figcaption>
                    </figure>
                  );
                })();
                return (
                  <div className="sx-card sx-list sx-proj">
                    <header className="sx-head">
                      <div className="sx-head-t">
                        <h2>{projection.hasForecast ? "Projection" : "Run rate"}</h2>
                        <p>
                          {periodRangeText}
                          {projection.hasForecast ? (
                            <span className="sx-pace">
                              {projection.daysLeft} day{projection.daysLeft === 1 ? "" : "s"} left
                            </span>
                          ) : null}
                        </p>
                      </div>
                    </header>
                    <div className="sx-hero">
                      <small>{projection.hasForecast ? `This ${unitWord} should close at` : `Total this ${unitWord}`}</small>
                      <strong>₹{projection.projectedRev.toLocaleString("en-IN")}</strong>
                      <span>
                        ~{projection.projectedOrders} orders
                        {projection.hasForecast ? " at today\u2019s pace" : ""}
                      </span>
                      {projection.hasForecast && (
                        <>
                          <span className="sx-hero-bar" aria-hidden="true">
                            <i style={{ width: `${pct}%` }} />
                          </span>
                          <span className="sx-hero-foot">
                            <span>
                              <b>{pct}%</b> done
                            </span>
                            <span>₹{left.toLocaleString("en-IN")} to go</span>
                          </span>
                        </>
                      )}
                    </div>
                    {chart}
                    <div className="sx-legend" aria-label="What these numbers count">
                      <p>
                        <b>Counts</b> confirmed → delivered orders
                        {excludedList.length > 0 ? <> · <b>left out</b> (tap to see):</> : " · nothing left out"}
                      </p>
                      {excludedList.length > 0 && (
                        <ul className="sx-chips-scroll">
                          {excludedList.map((g) => (
                            <li key={g}>
                              <button type="button" onClick={() => openLeftOut(g)} aria-label={`Show ${excluded[g].n} ${g} orders in Orders`}>
                                <span>{g}</span>
                                <em>
                                  {excluded[g].n} · ₹{Math.round(excluded[g].rev).toLocaleString("en-IN")}
                                </em>
                                <ChevronRight size={13} aria-hidden="true" />
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                    <section className="sx-sec" aria-label="Pace">
                      {prevPct != null && (
                        <SxRow
                          icon={BarChart3}
                          label={`vs ${pace.prevLabel} total`}
                          value={`${prevPct}%`}
                          note={`₹${projection.actualRev.toLocaleString("en-IN")} of ₹${prevRev.toLocaleString("en-IN")}`}
                          meter={{ pct: prevPct, tone: prevPct >= (pace.timePct || 0) ? "good" : "c1" }}
                        />
                      )}
                      <SxRow
                        icon={TrendingUp}
                        label="Run rate"
                        value={`₹${projection.revPerDay.toLocaleString("en-IN")}/day`}
                        note={`${projection.ordPerDay} orders a day`}
                      />
                      <SxRow
                        icon={IndianRupee}
                        label="So far"
                        value={`₹${projection.actualRev.toLocaleString("en-IN")}`}
                        note={`${overview.n} orders · day ${projection.elapsedDays} of ${projection.totalDays}`}
                      />
                    </section>
                  </div>
                );
              })()}
                  {pulseSeries.pace && (
                    <PaceCard pace={pulseSeries.pace} revenue={overview.revenue} orders={overview.n} range={periodRangeText} />
                  )}
                </div>
              </div>

              {/* Mix at a glance — status, payment, and where revenue goes. */}
              <div className="an2-donuts sx-mixes">
                <SxMix
                  title="Order status"
                  sub={periodRangeText}
                  hero={overview.delivered + overview.cancelled ? `${overview.successRate}%` : "–"}
                  heroLabel={overview.delivered + overview.cancelled ? "of finished orders delivered" : "nothing finished yet"}
                  delta={overview.delivered + overview.cancelled ? kpiDelta(overview.successRate, prevOverview?.successRate, { unit: "pts" }) : null}
                  deltaLabel={prevOverview?.label}
                  slices={[
                    { label: "Delivered", value: overview.delivered, cls: "s-good" },
                    { label: "In progress", value: overview.openN, cls: "s-open" },
                    { label: "Cancelled / returned", value: overview.cancelled, cls: "s-bad" },
                    ...(overview.preCancelled
                      ? [{ label: "Pre-cancelled", value: overview.preCancelled, cls: "s-pre" }]
                      : []),
                  ]}
                />
                <SxMix
                  title="Payment mix"
                  sub="How customers paid"
                  hero={`${overview.prepaidRate}%`}
                  heroLabel="paid something upfront"
                  delta={kpiDelta(overview.prepaidRate, prevOverview?.prepaidRate, { unit: "pts" })}
                  deltaLabel={prevOverview?.label}
                  slices={[
                    { label: "Paid online", value: overview.upiN, cls: "p-upi" },
                    { label: "COD + ₹99 advance", value: overview.advN, cls: "p-adv" },
                    { label: "Cash on delivery", value: overview.codN - overview.advN, cls: "p-cod" },
                  ]}
                />
                <SxMix
                  title="Where revenue goes"
                  sub={`₹${overview.revenue.toLocaleString("en-IN")} revenue`}
                  hero={`${overview.margin}%`}
                  heroLabel="kept as profit"
                  delta={kpiDelta(overview.margin, prevOverview?.margin, { unit: "pts" })}
                  deltaLabel={prevOverview?.label}
                  fmt={(v) => `₹${Math.round(v).toLocaleString("en-IN")}`}
                  slices={[
                    { label: "Books & packing", value: Math.max(0, overview.cost - overview.delivery), cls: "c-cost" },
                    { label: "Postage", value: overview.delivery, cls: "c-post" },
                    { label: "Profit", value: Math.max(0, overview.profit), cls: "s-good" },
                  ]}
                  note={
                    overview.profit < 0
                      ? `Running at a loss of ₹${Math.abs(overview.profit).toLocaleString("en-IN")}: costs are more than revenue.`
                      : null
                  }
                />
              </div>

              {/* Orders left out of the numbers above, with cancellations. */}
              {(() => {
                const withId = analyticsOrdersAll.filter((o) => String(o["Order ID"] || "").trim());
                const out = withId.filter((o) => !isCountedStatus(o["Order Status"]));
                const realN = withId.length - out.length;
                const rev = (o) => Number(o.revenue) || parseFloat(String(o["Total Amount"] || "").replace(/[^\d.]/g, "")) || 0;
                // Not-counted orders grouped by status, biggest first.
                const groups = {};
                out.forEach((o) => {
                  const k = String(o["Order Status"] || "No status").trim() || "No status";
                  (groups[k] = groups[k] || { n: 0, v: 0 }).n += 1;
                  groups[k].v += rev(o);
                });
                const gList = Object.entries(groups).sort((a, b) => b[1].n - a[1].n);
                const lost = withId
                  .filter((o) => isLostStatus(o["Order Status"]) || isPreCancelStatus(o["Order Status"]))
                  .sort((a, b) => (getOrderDate(b)?.getTime() || 0) - (getOrderDate(a)?.getTime() || 0));
                const lostV = lost.reduce((s, o) => s + rev(o), 0);
                // Tone per status: red = lost, teal = refund, amber = waiting.
                const toneCls = (st) =>
                  /cancel|return|rto|lost|fail/i.test(st) ? "o-bad" : /refund/i.test(st) ? "o-ref" : "o-wait";
                const outV = out.reduce((s, o) => s + rev(o), 0);
                const nTotal = out.length;
                const openStatus = (st) => {
                  setStatusFilter([st]);
                  if (periodWindow.start && periodWindow.end) {
                    const endD = new Date(Math.min(periodWindow.end.getTime() - 1, Date.now()));
                    setDateFrom(dayKey(periodWindow.start));
                    setDateTo(dayKey(endD));
                  } else {
                    setDateFrom("");
                    setDateTo("");
                  }
                  setSelectedDate("");
                  goToTab("orders");
                };
                return out.length ? (
                  <An2Section
                    wide
                    className="rr-card ox-card"
                    title="Other orders & cancellations"
                    sub="Orders whose status keeps them out of the totals above. Tap a status to see them."
                  >
                    <div className="sx-mix-hero">
                      <b>{nTotal.toLocaleString("en-IN")}</b>
                      <span>
                        orders not counted · ₹{Math.round(outV).toLocaleString("en-IN")}
                      </span>
                      <small>
                        {realN.toLocaleString("en-IN")} of {withId.length.toLocaleString("en-IN")} orders are in the totals
                        {lost.length ? ` · ₹${Math.round(lostV).toLocaleString("en-IN")} lost to cancellations` : ""}
                      </small>
                    </div>
                    <div className="sx-mix-bar" aria-hidden="true">
                      {/* Grouped by tone so each colour is one run: waiting, refunds, lost. */}
                      {[...gList]
                        .sort(([a], [b]) => ["o-wait", "o-ref", "o-bad"].indexOf(toneCls(a)) - ["o-wait", "o-ref", "o-bad"].indexOf(toneCls(b)))
                        .map(([st, g]) => (
                          <i key={st} className={toneCls(st)} style={{ flexGrow: g.n }} />
                        ))}
                    </div>
                    <ul className="sx-mix-list ox-list">
                      {gList.map(([st, g]) => (
                        <li key={st}>
                          <button type="button" onClick={() => openStatus(st)}>
                            <i className={toneCls(st)} aria-hidden="true" />
                            <span>{st}</span>
                            <b>{g.n}</b>
                            <em>₹{Math.round(g.v).toLocaleString("en-IN")}</em>
                            <ChevronRight size={15} className="ox-go" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                    {lost.length > 0 && (
                      <details className="ox-lost">
                        <summary>
                          <span>Cancellation details</span>
                          <em>
                            {lost.length} order{lost.length === 1 ? "" : "s"} · ₹{Math.round(lostV).toLocaleString("en-IN")}
                          </em>
                          <ChevronDown size={15} aria-hidden="true" />
                        </summary>
                        <ul>
                          {lost.map((o) => {
                            const d = getOrderDate(o);
                            const why = String(o["Comment"] || o["Order Comment"] || "").trim();
                            return (
                              <li key={o["Order ID"]}>
                                <span className="ox-who">
                                  <b>{o["Customer Name"] || "—"}</b>
                                  <small>
                                    {o["Order ID"]}
                                    {d ? ` · ${d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}` : ""}
                                  </small>
                                </span>
                                <span className="ox-amt">
                                  <b>₹{Math.round(rev(o)).toLocaleString("en-IN")}</b>
                                  <small className={toneCls(o["Order Status"])}>{o["Order Status"]}</small>
                                </span>
                                {why && <p className="ox-why">{why}</p>}
                              </li>
                            );
                          })}
                        </ul>
                      </details>
                    )}
                  </An2Section>
                ) : null;
              })()}


            </An2Group>
            </>)}

            {/* Only the open tab is built, so the others cost nothing. */}
            <div className="hm-tab">
              {anView === "2" && (
                <SalesTab orders={orders} counted={anOrders} period={homePeriod} overview={overview} prevOverview={prevOverview} delta={heroDelta} range={periodRangeText} lib={HOME_LIB} />
              )}
              {anView === "3" && (
                <FulfilmentTab orders={orders} all={anOrdersAll} counted={anOrders} overview={overview} prevOverview={prevOverview} delta={heroDelta} range={periodRangeText} lib={HOME_LIB} onOpenStatus={openPeriodStatuses} onSearch={openPeriodSearch} />
              )}
              {anView === "4" && (
                <ProductsTab orders={orders} counted={anOrders} insights={insights} overview={overview} prevOverview={prevOverview} delta={heroDelta} range={periodRangeText} lib={HOME_LIB} toast={showToast} />
              )}
              {anView === "5" && (
                <CustomersTab orders={orders} counted={anOrders} leads={leads} leadsLoading={leadsLoading} period={homePeriod} range={periodRangeText} lib={HOME_LIB} onOpenCustomer={openCustomerLookup} />
              )}
            </div>
            </AnRangeCtx.Provider>
            </AnViewCtx.Provider>
          </div>
        )}

        {/* Fulfilment pipeline — the order flow as a stepper. Each step
            filters the list to that phase; tapping it again goes back to the
            default Active view. Always rendered, so a phase with no orders
            never strands the user without a way back. */}
        {/* Day range first — it narrows the phase tabs, totals and list. */}
        {activeTab === "orders" && todoStep && (
          <div className="td-banner" role="status">
            <span>
              <b>Checklist · {todoStep.label}</b>
              <small>
                {visibleOrdersRaw.length} order{visibleOrdersRaw.length === 1 ? "" : "s"} · {todoStep.hint}
              </small>
            </span>
            <button type="button" onClick={() => setTodoFilter("")}>
              <X size={14} /> Clear
            </button>
          </div>
        )}
        {activeTab === "orders" && (
          <div className="mo-phasebar">
          <nav className="mo-phases" aria-label="Order phases">
            {(() => {
              // "All" — every order across the flow; tap again for Active.
              const on =
                !logOpen &&
                Array.isArray(statusFilter) &&
                statusFilter.length === 1 &&
                statusFilter[0] === "all";
              const total = ORDER_PHASES.reduce((t, p) => t + phaseCounts[p.key], 0);
              return (
                <button
                  type="button"
                  className={`mo-phase mo-phase-all${on ? " on" : ""}`}
                  onClick={() => setStatusFilter(on ? ["active"] : ["all"])}
                  aria-pressed={on}
                  title="Every order"
                >
                  <span className="mo-phase-top">
                    <span className="mo-phase-step">≡</span>
                    <span className="mo-phase-n">{total.toLocaleString()}</span>
                  </span>
                  <span className="mo-phase-label">All</span>
                  <span className="mo-phase-hint">Every order</span>
                </button>
              );
            })()}
            {(() => {
              // "Refunds" — refund in process (status or unpaid return request).
              const on =
                !logOpen &&
                Array.isArray(statusFilter) &&
                statusFilter.length === 1 &&
                statusFilter[0] === "refunds";
              return (
                <button
                  type="button"
                  className={`mo-phase mo-phase-all is-refunds${on ? " on" : ""}${phaseCounts.refunds ? "" : " empty"}`}
                  onClick={() => setStatusFilter(on ? ["active"] : ["refunds"])}
                  aria-pressed={on}
                  title="Refund in process · return requests awaiting payout"
                >
                  <span className="mo-phase-top">
                    <span className="mo-phase-step">₹</span>
                    <span className="mo-phase-n">{phaseCounts.refunds.toLocaleString()}</span>
                  </span>
                  <span className="mo-phase-label">Refunds</span>
                  <span className="mo-phase-hint">In process · awaiting payout</span>
                </button>
              );
            })()}
            {(() => {
              // "Refund done" — money already sent back to the customer.
              const on =
                !logOpen &&
                Array.isArray(statusFilter) &&
                statusFilter.length === 1 &&
                statusFilter[0] === "refunds-done";
              return (
                <button
                  type="button"
                  className={`mo-phase mo-phase-all is-refunds-done${on ? " on" : ""}${phaseCounts.refundsDone ? "" : " empty"}`}
                  onClick={() => setStatusFilter(on ? ["active"] : ["refunds-done"])}
                  aria-pressed={on}
                  title="Refunds already sent to the customer"
                >
                  <span className="mo-phase-top">
                    <span className="mo-phase-step">✓</span>
                    <span className="mo-phase-n">{phaseCounts.refundsDone.toLocaleString()}</span>
                  </span>
                  <span className="mo-phase-label">Refund done</span>
                  <span className="mo-phase-hint">Money sent back</span>
                </button>
              );
            })()}
            {(() => {
              // "Active" — the default working view (confirmed, not yet shipped).
              const on =
                !logOpen &&
                Array.isArray(statusFilter) &&
                statusFilter.length === 1 &&
                statusFilter[0] === "active";
              return (
                <button
                  type="button"
                  className={`mo-phase mo-phase-all mo-phase-active${on ? " on" : ""}${phaseCounts.active ? "" : " empty"}`}
                  onClick={() => setStatusFilter(["active"])}
                  aria-pressed={on}
                  title="Confirmed orders still being worked on"
                >
                  <span className="mo-phase-top">
                    <span className="mo-phase-step">●</span>
                    <span className="mo-phase-n">{phaseCounts.active.toLocaleString()}</span>
                  </span>
                  <span className="mo-phase-label">Active</span>
                  <span className="mo-phase-hint">Confirmed · in progress</span>
                </button>
              );
            })()}
            {(() => {
              // "Notes" — the device notepad (photos, files, orders, reminders).
              const open = notesStore.notes.filter((n) => !n.done).length;
              const due = notesStore.dueCount;
              return (
                <button
                  type="button"
                  className={`mo-phase mo-phase-all mo-phase-notes${notesOpen ? " on" : ""}${open ? "" : " empty"}${due ? " is-due" : ""}`}
                  onClick={() => setNotesFor(notesOpen ? null : statusFilter)}
                  aria-pressed={notesOpen}
                  title="Notes on this device · photos, files, orders, reminders"
                >
                  <span className="mo-phase-top">
                    <span className="mo-phase-step">✎</span>
                    <span className="mo-phase-n">{due ? `${due} due` : open.toLocaleString()}</span>
                  </span>
                  <span className="mo-phase-label">Notes</span>
                  <span className="mo-phase-hint">Photos · orders · reminders</span>
                </button>
              );
            })()}
            {ORDER_PHASES.map((p, i) => {
              const val = `phase:${p.key}`;
              const on =
                !logOpen &&
                Array.isArray(statusFilter) &&
                statusFilter.length === 1 &&
                statusFilter[0] === val;
              return (
                <button
                  key={p.key}
                  type="button"
                  className={`mo-phase${on ? " on" : ""}${p.key === "issues" ? " is-issues" : ""}${phaseCounts[p.key] ? "" : " empty"}`}
                  onClick={() => setStatusFilter(on ? ["active"] : [val])}
                  aria-pressed={on}
                  title={p.hint}
                >
                  <span className="mo-phase-top">
                    <span className="mo-phase-step">
                      {p.key === "issues" ? "!" : i + 1}
                    </span>
                    <span className="mo-phase-n">
                      {phaseCounts[p.key].toLocaleString()}
                    </span>
                  </span>
                  <span className="mo-phase-label">{p.label}</span>
                  <span className="mo-phase-hint">{p.hint}</span>
                </button>
              );
            })}
          </nav>
          {/* Day range — right side of the tabs row on desktop (segmented),
              a compact dropdown on phones. Narrows tabs, totals and list. */}
          {(() => {
            const ymd = (d) =>
              `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
            const today = new Date();
            const ago = (n) => {
              const d = new Date(today);
              d.setDate(d.getDate() - n);
              return ymd(d);
            };
            const tabs = [
              { k: "all", label: "All time", from: "", to: "" },
              { k: "1", label: "Today", from: ymd(today), to: ymd(today) },
              { k: "7", label: "7 days", from: ago(6), to: ymd(today) },
              { k: "14", label: "14 days", from: ago(13), to: ymd(today) },
              { k: "30", label: "30 days", from: ago(29), to: ymd(today) },
            ];
            const cur = tabs.find((t) => t.from === (dateFrom || "") && t.to === (dateTo || ""));
            const pick = (t) => {
              setDateFrom(t.from);
              setDateTo(t.to);
              setVisibleCount();
            };
            if (logOpen) return null; // the log has its own date filter
            return (
              <div className="mo-dayctl">
                <div className="mo-daytabs" role="group" aria-label="Orders by date">
                  {tabs.map((t) => {
                    const on = cur?.k === t.k;
                    return (
                      <button
                        key={t.k}
                        type="button"
                        aria-pressed={on}
                        className={`mo-daytab${on ? " on" : ""}`}
                        onClick={() => pick(t)}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                  {!cur && <span className="mo-daytab on custom">Custom</span>}
                </div>
                <label className={`mo-daysel${cur && cur.k !== "all" ? " is-set" : ""}`}>
                  <Calendar size={14} aria-hidden="true" />
                  <select
                    aria-label="Orders by date"
                    value={cur ? cur.k : "custom"}
                    onChange={(e) => {
                      const t = tabs.find((x) => x.k === e.target.value);
                      if (t) pick(t);
                    }}
                  >
                    {tabs.map((t) => (
                      <option key={t.k} value={t.k}>{t.label}</option>
                    ))}
                    {!cur && <option value="custom" disabled>Custom range</option>}
                  </select>
                  <ChevronDown size={14} aria-hidden="true" />
                </label>
              </div>
            );
          })()}
          </div>
        )}

        {/* Search + Filter row — inside the Orders tab only */}
        {notesOpen && (
          <NotesPanel
            store={notesStore}
            orders={orders}
            showToast={showToast}
            onOpenOrder={showOrder}
          />
        )}
        {logOnly && (
          <StatusLogPanel
            showToast={showToast}
            onOpenOrder={showOrder}
          />
        )}
        {historyOrder && <StatusHistorySheet order={historyOrder} onClose={() => setHistoryOrder(null)} />}
        {activeTab === "orders" && !logOpen && (
          <div className="admin-search mo-tools-card">
            {(() => {
              const chips = [];
              const statusSel = Array.isArray(statusFilter)
                ? statusFilter
                : [statusFilter];
              const statusLabel = (v) =>
                v === "all"
                  ? "All"
                  : v === "active"
                    ? "Active"
                    : v === "refunds"
                      ? "Refund in process"
                    : v === "refunds-done"
                      ? "Refund done"
                    : v === "intransit-notrack"
                      ? "In Transit · no tracking"
                      : String(v).startsWith("phase:")
                        ? ORDER_PHASES.find((p) => `phase:${p.key}` === v)
                            ?.label || v
                      : v === "confirmed"
                        ? "Confirmed only"
                        : v === "unconfirmed"
                          ? "Unconfirmed only"
                          : v;
              // A chip per selected status, unless it's just the default "active".
              if (!(statusSel.length === 1 && STATUS_TAB.test(statusSel[0]))) {
                statusSel.forEach((v) =>
                  chips.push({
                    key: `status-${v}`,
                    label: `Status: ${statusLabel(v)}`,
                    clear: () => toggleStatusFilter(v),
                  }),
                );
              }
              if (paymentFilter !== "all")
                chips.push({
                  key: "pay",
                  label: `Payment: ${paymentFilter}`,
                  clear: () => setPaymentFilter("all"),
                });
              if (dateFrom)
                chips.push({
                  key: "from",
                  label: `From: ${dateFrom}`,
                  clear: () => setDateFrom(""),
                });
              if (dateTo)
                chips.push({
                  key: "to",
                  label: `To: ${dateTo}`,
                  clear: () => setDateTo(""),
                });
              if (selectedDate)
                chips.push({
                  key: "date",
                  label: `Date: ${selectedDate}`,
                  clear: () => setSelectedDate(""),
                });
              const clearAll = () => {
                setStatusFilter(["active"]);
                setPaymentFilter("all");
                setDateFrom("");
                setDateTo("");
                setSelectedDate("");
              };
              // Compact stats for the currently-filtered orders (real orders
              // only — rows with an Order ID).
              const realOrders = filteredOrders.filter((o) => o["Order ID"]);
              const fRevenue = realOrders.reduce(
                (s, o) => s + (Number(o.revenue) || 0),
                0,
              );
// pure COD (no advance)
              const fBooks = realOrders.reduce(
                (s, o) =>
                  s +
                  (o.parsedBooks || []).reduce(
                    (a, b) => a + (Number(b.quantity) || 1),
                    0,
                  ),
                0,
              );
              return (
                <>
                  {/* Row 1 — only what is used every time: search, the
                      Filters & view sheet (badge = filters applied) and, in
                      card view, bulk select. Everything else slides in. */}
                  <div className="admin-search-bar mo-toolbar">
                    <div className="admin-search-input">
                      <Search size={16} />
                      <DebouncedInput
                        type="text"
                        className="admin-input mo-search-field"
                        placeholder="Search name, order ID, phone or tracking ID"
                        value={searchQuery}
                        onChange={setSearchQuery}
                        aria-label="Search orders"
                      />
                      {searchQuery && (
                        <button
                          type="button"
                          className="admin-search-x"
                          onClick={() => setSearchQuery("")}
                          aria-label="Clear search"
                        >
                          <X size={15} />
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      className={`mo-tb-btn${chips.length ? " set" : ""}`}
                      onClick={() => setShowFilters(true)}
                      aria-haspopup="dialog"
                      aria-expanded={showFilters}
                    >
                      <SlidersHorizontal size={16} />
                      <span className="mo-tb-btn-label">Filters</span>
                      {chips.length > 0 && (
                        <b className="mo-tb-badge">{chips.length}</b>
                      )}
                    </button>
                    {orderView === "cards" && (
                      <button
                        type="button"
                        className={`mo-tb-btn icon${cardSelectMode ? " on" : ""}`}
                        onClick={() =>
                          setCardSelectMode((v) => {
                            if (v) setSelectedIds([]);
                            return !v;
                          })
                        }
                        aria-pressed={cardSelectMode}
                        aria-label={cardSelectMode ? "Exit select mode" : "Select orders"}
                        title={cardSelectMode ? "Exit select mode" : "Select orders"}
                      >
                        <CheckSquare size={16} />
                      </button>
                    )}
                    {(() => {
                      const pool = selectedIds.length
                        ? filteredOrders.filter((o) => selectedIds.includes(o["Order ID"]))
                        : filteredOrders;
                      const n = new Set(orderTidPool(pool)).size;
                      return (
                        <button
                          type="button"
                          className="mo-tb-btn mo-tb-copyids"
                          onClick={copyOrderTids}
                          disabled={!n}
                          title={
                            selectedIds.length
                              ? `Copy tracking IDs of the ${selectedIds.length} selected order(s)`
                              : "Copy tracking IDs of every order in this view"
                          }
                        >
                          <Copy size={16} />
                          <span className="mo-tb-btn-label">Copy {n} ID{n === 1 ? "" : "s"}</span>
                        </button>
                      );
                    })()}
                  </div>

                  {/* Row 2 — what is applied, removable one by one. */}
                  {chips.length > 0 && (
                    <div className="admin-chips-row">
                      <div className="admin-chips-scroll">
                        {chips.map((c) => (
                          <span className="admin-chip" key={c.key}>
                            {c.label}
                            <button
                              type="button"
                              onClick={c.clear}
                              aria-label={`Remove ${c.label}`}
                            >
                              <X size={12} />
                            </button>
                          </span>
                        ))}
                      </div>
                      <button
                        type="button"
                        className="admin-chips-clear"
                        onClick={clearAll}
                      >
                        Clear all
                      </button>
                    </div>
                  )}

                  {/* Overview accordion — headline numbers, last-14-days chart and
                      the order map in one group. Closed by default; the head
                      line is the short version. */}
                  {/* Stats for this view as one compact label row, apart
                      from the tabs above and the analytics card below. */}
                  {/* One slim summary line: totals for this view + the
                      Insights toggle (analytics and the order map). */}
                  <section className="mo-sumbar" aria-label="Totals">
                    <div className="mo-sumbar-stats" role="list" aria-label="This view">
                      <span className="mo-sum" role="listitem">
                        <b>{realOrders.length.toLocaleString()}</b> orders
                      </span>
                      <span className="mo-sum-dot" aria-hidden="true" />
                      <span className="mo-sum" role="listitem">
                        <b>₹{fRevenue.toLocaleString("en-IN")}</b>
                      </span>
                      <span className="mo-sum-dot" aria-hidden="true" />
                      <span className="mo-sum" role="listitem">
                        <b>{fBooks.toLocaleString()}</b> books
                      </span>
                      {unconfirmedOrders.length > 0 && (
                        <button
                          type="button"
                          role="listitem"
                          className="mo-sum-att"
                          onClick={() => goToTab("confirm")}
                          title="Open the confirm queue"
                          aria-label={`${unconfirmedOrders.length} to confirm`}
                        >
                          <AlertCircle size={12} />
                          {unconfirmedOrders.length}
                          <span className="mo-sum-att-t"> to confirm</span>
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      className={`mo-sum-toggle${insightsOpen ? " open" : ""}`}
                      aria-expanded={insightsOpen}
                      onClick={toggleInsights}
                      title={insightsOpen ? "Hide analytics and map" : "Show analytics and map"}
                    >
                      <BarChart3 size={14} aria-hidden="true" />
                      <span>Insights</span>
                      <ChevronDown size={14} className="mo-sum-chev" aria-hidden="true" />
                    </button>
                  </section>

                  {futureOrders.length > 0 && (
                    <button
                      type="button"
                      className="fo-badge"
                      onClick={() => setFutureOpen(true)}
                      title="Dated ahead: hidden here until their date and time"
                    >
                      <CalendarClock size={14} aria-hidden="true" />
                      <b>
                        {futureOrders.length} future order{futureOrders.length === 1 ? "" : "s"}
                      </b>
                      <span>
                        next{" "}
                        {getOrderDate(futureOrders[0]).toLocaleString("en-IN", {
                          day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true,
                        })}
                      </span>
                    </button>
                  )}

                  {insightsOpen && (
                  <DayInsights
                    p={{
                      OrdersInsights, SLIDE, chartBaseOrders, chips, dateFrom, dateTo,
                      dayChartOpen, dayHover, dayKey, dayRange, dayRangeDraft, dayRangeSheet,
                      filteredOrders, getOrderDate, isSpeedShip, moPortalTarget, payModeOf,
                      placeBase, placeFilter, placeOf, selectedDate, setDayHover, setDayRange,
                      setDayRangeDraft, setDayRangeSheet, setOrdersPage, setPlaceFilter,
                      setSelectedDate, toggleDayChart,
                    }}
                  />
                  )}

                  {/* Filters & view — slide-over sheet: from the right on
                      desktop, up from the bottom on phones. Changes apply
                      live; the footer button just closes it. */}
                  {typeof document !== "undefined" &&
                    createPortal(
                      <AnimatePresence>
                        {showFilters &&
                          <FilterSheet
                            p={{
                              ORDER_PHASES, chips, clearAll, compactCards, dateFrom, dateTo,
                              distinctPayments, exportGettingShippedCSV, fastFirst, orderView,
                              paymentFilter, quickStatuses, realOrders, setCompactCards,
                              setCoversModalOpen, setDateFrom, setDateTo, setFastFirst,
                              setOrderView, setOrdersPage, setPaymentFilter, setSelectedDate,
                              setShowFilters, setSortOrder, setStatusFilter, sortOrder,
                              statusFilter,
                            }}
                          />}
                      </AnimatePresence>,
                      moPortalTarget(),
                    )}
                </>
              );
            })()}
          </div>
        )}

        {/* ===== Book (paste order IDs → inline India Post booking) ===== */}
        {(activeTab === "book" || activeTab === "product" || activeTab === "utm") && (
          <DispatchPage
            p={{
              BarcodeScanner, DispatchSwipe, IndiaPostSheet, ProductLink, UtmLinks, addScanId,
              applyDispatchPaste, bookIdsRaw, bookKey, bookMatchedOrders, bookPushBusy, bookSub,
              bookWeights, bookedImporting, bookedInfo, bookedOrders, commitParcel, copiedId,
              copyDispatchLink, copyToClipboard, darkMode, discardPendingShipments, dispGroup,
              dispLinkCopied, dispPaste, dispShareOpen, dispSheetOpen, dispatchIds, dispatchQuery,
              dispatchSel, downloadBarcodeLabels, downloadCoversPNG,
              downloadDecoratedAddressLabelsPDF, downloadGiftNotes, downloadLabelSet, dqOpen,
              dqSaving, dqView, editScanId, emailOnPush, getBookImage, getOrderDate, giftNoteOf,
              importBookWeights, importBookedTracking, ipHasWeightSizes, ipProduct, isPhone,
              isSpeedShip, isThunderOrder, labelSetOf, markOrderBooked, moPortalTarget,
              onScanDetect, openIpBulkForOrders, openScanUpload, orderFormData, orderMatchesQuery,
              orderNotes, orders, parcelStateOf, pendingShipIds, pendingTracking, persistDispatch,
              pickChecked, pickDispGroup, pushBookTracking, pushEmailTargets, pushPendingShipments,
              pushScanIds, pushingTracking, queueParcelLocal, railCollapsed, removeScanId,
              renderOrderCard, scanBusy, scanIds, scanOpen, scanProgress, scanPushing, scannerOpen,
              setBookIdsRaw, setBookWeights, setDispPaste, setDispShareOpen, setDispSheetOpen,
              setDispatchQuery, setDispatchSel, setDqOpen, setDqView, setEmailBulkOpen,
              setEmailBulkScope, setLabelPick, setParcelDrafts, setScanOpen, setScannerOpen,
              setTrackDrafts, setTrackScanFor, toggleEmailOnPush, unmarkOrderBooked,
            }}
          />
        )}

        {/* ===== Users (customer management) ===== */}
        {activeTab === "users" && (
          <>
            <CustomersPanel
              orders={orders}
              walletMap={walletMap}
              sub={userSubTab}
              onSub={setUserSubTab}
              reviewReasons={REVIEW_REASONS}
              getOrderDate={getOrderDate}
              counts={isCountedStatus}
              openWallet={setWalletModal}
              openWhatsApp={openWhatsApp}
              onWalletSaved={() => fetchWalletSheet({ force: true })}
              showToast={showToast}
            />
            {walletModal && (
              <WalletModal
                user={walletModal}
                orders={sortByDate(
                  orders.filter(
                    (o) => hasOrderId(o) && String(o["Phone Number"] || "").replace(/\D/g, "").slice(-10) === walletModal.phone,
                  ),
                )}
                credits={walletMap[walletModal.phone]?.credits || []}
                busy={walletBusy}
                onClose={() => setWalletModal(null)}
                onApply={applyWalletChange}
                getOrderDate={getOrderDate}
                openWhatsApp={openWhatsApp}
              />
            )}
          </>
        )}

        {/* ===== Visitors: devices joined across tabs + offer timers ===== */}
        {activeTab === "timers" && <VisitorsPanel onOpenCarts={() => goToTab("carts")} />}

        {/* ===== Scratch and gifts: wallet card answers + gift claims ===== */}
        {activeTab === "rewards" && <RewardsPanel orders={orders} orderDate={getOrderDate} onOpenOrder={showOrder} onOpenCustomer={openCustomerLookup} />}

        {/* ===== Post bookings: India Post charges per parcel ===== */}
        {activeTab === "postbook" && <PostBookingsPanel orders={orders} showToast={showToast} />}

        {/* ===== Parcel updates: India Post scans → map link on WhatsApp ===== */}
        {activeTab === "parcel" && (
          <ParcelUpdatesPanel
            orders={orders}
            holdStatus={HOLD_STATUS}
            statusOptions={TRACK_STATUS_OPTIONS}
            statusColor={moStatusColor}
            bookImage={getBookImage}
            orderDate={getOrderDate}
            onRefund={(order) => setRefundFlow({ order, step: "done" })}
            showToast={showToast}
            openWhatsApp={openWhatsApp}
            onApply={applyParcelStatuses}
          />
        )}

        {/* ===== Status log (Settings page): every status change, by day ===== */}
        {activeTab === "slog" && (
          <StatusLogPanel
            showToast={showToast}
            onOpenOrder={showOrder}
          />
        )}

        {/* ===== Merge India Post files (Settings page) ===== */}
        {activeTab === "ipmerge" && <MergeIpFiles showToast={showToast} />}

        {/* ===== Scan orders (Settings page): label barcode → tracking → parcel ===== */}
        {activeTab === "scan" && (
          <ScanOrders
            orders={orders}
            showToast={showToast}
            defaultsOf={parcelStateOf}
            estimateWeight={estimateWeight}
            coverOf={getBookImage}
            kindOf={(o, w, t) => {
              const byTrk = productFromTracking(String(t || "").trim());
              if (byTrk) return { k: byTrk === "speed" ? "speed" : "contract", why: `${byTrk === "speed" ? "E" : "C"}… tracking ID` };
              if (/faster|express/i.test(String(o["Delivery Type"] || ""))) return { k: "speed", why: "express opted" };
              const wn = parseInt(w, 10);
              if (wn > 0) return wn < SPEED_MAX_GRAMS ? { k: "speed", why: `under ${SPEED_MAX_GRAMS} g` } : { k: "contract", why: `${SPEED_MAX_GRAMS} g or more` };
              return null;
            }}
            onSave={(o, v) => {
              // Same on-phone queue as the Dispatch card's Save: the shipment
              // bar below pushes it (and has the Speed / Contractual files).
              const sizes = [v.l, v.b, v.h].every(Boolean) ? `${v.l}x${v.b}x${v.h}` : "";
              if (v.w) queueShipSize(o, v.w, sizes);
              const curT = String(o.shippingId || o["Shipping ID"] || "").trim().toUpperCase();
              if (v.t && v.t !== curT) {
                queueTracking(o, v.t);
                markOrderBooked(o["Order ID"], v.t);
              }
              setParcelDrafts((p) => {
                if (!(o["Order ID"] in p)) return p;
                const n = { ...p };
                delete n[o["Order ID"]];
                return n;
              });
              showToast(`#${String(o["Order ID"]).replace(/\D/g, "").slice(-4)} saved on this phone · push when done`, "success");
            }}
            labelCount={dispatchIds.length}
            onLabels={() => downloadBarcodeLabels(orders.filter((o) => dispatchIds.includes(o["Order ID"])))}
          />
        )}

        {/* ===== Collections: money by status, COD due, cheques ===== */}
        {activeTab === "collect" && <CollectionsPanel orders={orders} showToast={showToast} />}

        {/* ===== Customer lookup: number / order ID → whole history, editable ===== */}
        {activeTab === "lookup" && (
          <>
            <CustomerLookup
              orders={orders}
              walletMap={walletMap}
              getOrderDate={getOrderDate}
              getBookImage={getBookImage}
              statusOptions={TRACK_STATUS_OPTIONS}
              statusColor={moStatusColor}
              pendingStatus={pendingStatus}
              onQueueStatus={(o, val) => {
                const id = o["Order ID"];
                patchLocalOrder(id, { "Order Status": val, status: val });
                setPendingStatus((prev) => ({ ...prev, [id]: val }));
              }}
              onPushStatus={pushPendingStatus}
              pushingStatus={pushingStatus}
              onEditOrder={(o) => openEditModal(o)}
              onWallet={(u) => setWalletModal(u)}
              openWhatsApp={openWhatsApp}
              showToast={showToast}
            />
            {walletModal && (
              <WalletModal
                user={walletModal}
                orders={sortByDate(
                  orders.filter(
                    (o) => hasOrderId(o) && String(o["Phone Number"] || "").replace(/\D/g, "").slice(-10) === walletModal.phone,
                  ),
                )}
                credits={walletMap[walletModal.phone]?.credits || []}
                busy={walletBusy}
                onClose={() => setWalletModal(null)}
                onApply={applyWalletChange}
                getOrderDate={getOrderDate}
                openWhatsApp={openWhatsApp}
              />
            )}
          </>
        )}

        {/* ===== Track orders ===== */}
        {TRACK_PAGES[activeTab] && (
          <TrackPages
            p={{
              BILLS_LINK, dropBillsLink, CartsPanel, HOLD_STATUS, INDIA_POST_TRACK, TRACK_STATUS_OPTIONS, TeamNotes, addTrackingBatch,
              applySmsStatus, applyTrackBulkStatus, askToCollect, cancelMatches, cancelSel, cbBusy,
              clearDeliv, clearPasteHistory,
              clearTracking, copyTrackingOnVerify, delivBusy, delivDays, delivFileName,
              delivForceDelivered, delivMatches, delivSel, delivSkipped, delivWhenText,
              emailSentAt, emailStatusTemplates, emailingOrder, extractArticleNumbers,
              getBookImage, handleDelivFile, handleLiveStatusFile,
              handleTrackPackage, holdMatches, holdSel, inApp, liveBusy, liveResult, markTpAsked,
              messageTracked, moPortalTarget, moStatusColor, nativeFetchSms, noteTrack, openRefund,
              openWhatsApp, orders, pasteFromClipboard, pasteHistOpen, pasteHistShow, pasteHistory,
              persistStatusDrafts, persistTrackList, phistSel, pushCancelUpdates,
              pushCodBillUpdates, pushDelivUpdates, pushHoldUpdates, pushRevertUpdates,
              pushTrackStatusUpdates, railCollapsed, removeTracking, revertMatches, revertSel,
              revertStatus, sendBulkTrackEmail, sendStatusEmailTemplate, setCancelSel,               setDelivForceDelivered, setDelivSel, setDetailOrder, setHoldSel, setPasteHistOpen,
              setPasteHistShow, setPhistSel, setRevertSel, setRevertStatus, setSmsFrom,
              setSmsRange, setSmsStatus, setSmsTo, setTrackBulkStat, setTrackEmailBulkKey,
              setTrackInput, setTrackList, setTrackSel, setTrackSelectMode, setTrackStatusDrafts,
              setViewerImg, sidUp, smsFrom, smsRange, smsStatus, smsStatusBusy, smsTo, tpAskRow,
              tpAsked, tpSplit, trackBulkBusy, trackBulkStat, trackEmailBulkKey,
              trackEmailBulkProgress, trackError, trackFailed, trackFlash, trackInput,
              trackList: trackShown, trackHidden: trackList.length - trackShown.length,
              ofdDone, ofdMatches, ofdSel, setOfdSel, pushOfdUpdates, OFD_STATUS, revertTo, goToTab,
              trackPushBusy, trackSel, trackSelectMode, trackStatusDrafts, trackSubTab,
              trackSummary, trackWa, updateTrackStatus, waMessages,
            }}
          />
        )}

        {activeTab === "orders" && !logOpen && (
          <>
              {filteredOrders.length > 0 ? (
                <div className="flex flex-col gap-12">
            {/* View controls now live in the toolbar above the list. */}


                  {Object.keys(pendingStatus).length > 0 && (
                    <div className="mo-status-pushbar">
                      <span className="mo-status-pushbar-lbl">
                        {Object.keys(pendingStatus).length} status change
                        {Object.keys(pendingStatus).length === 1 ? "" : "s"}{" "}
                        queued
                      </span>
                      <div className="mo-status-pushbar-actions">
                        <button
                          type="button"
                          className="mo-status-discard"
                          onClick={discardPendingStatus}
                          disabled={pushingStatus}
                        >
                          Discard
                        </button>
                        <button
                          type="button"
                          className="mo-status-push"
                          onClick={pushPendingStatus}
                          disabled={pushingStatus}
                        >
                          {pushingStatus
                            ? "Pushing…"
                            : `Push ${Object.keys(pendingStatus).length} to sheet`}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Always-visible colorful gift-cards download — exports only
                      gift-wrap orders (selected ones if any, else all in view).
                      Prices show only for COD gift orders. */}
                  {/* (Removed the top "Gift cards PDF" stripe — the same
                      download lives in the select bulk bar below.) */}

                  {/* Select mode — a slim selection bar pinned to the bottom
                      (above the tab bar on phones) and an Actions sheet that
                      slides up with everything you can do to the selection.
                      Nothing pushes the cards down any more. */}
                  {/* Portaled: the section's entrance transform would
                      otherwise pin a fixed bar to the section, not the screen. */}
                  {orderView === "cards" &&
                    cardSelectMode &&
                    typeof document !== "undefined" &&
                    createPortal(
                      <motion.div
                        className={`mo-selbar${railCollapsed ? " rail-collapsed" : ""}`}
                        role="toolbar"
                        aria-label="Selected orders"
                        initial={{ y: 24, opacity: 0 }}
                        animate={{ y: 0, opacity: 1 }}
                        transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                      >
                        <button
                          type="button"
                          className="mo-selbar-x"
                          onClick={() => {
                            setSelectedIds([]);
                            setCardSelectMode(false);
                            setBulkSheetOpen(false);
                          }}
                          aria-label="Exit select mode"
                        >
                          <X size={18} />
                        </button>
                        <span className="mo-selbar-count">
                          <b>{selectedIds.length}</b> selected
                        </span>
                        {(() => {
                          const allIds = visibleOrders
                            .map((o) => o["Order ID"])
                            .filter(Boolean);
                          const allSel =
                            allIds.length > 0 &&
                            allIds.every((id) => selectedIds.includes(id));
                          return (
                            <button
                              type="button"
                              className="mo-selbar-link"
                              onClick={() =>
                                setSelectedIds(allSel ? [] : allIds)
                              }
                            >
                              {allSel ? "Clear" : <><span className="mo-selbar-w">Select </span>all {allIds.length}</>}
                            </button>
                          );
                        })()}
                        <button
                          type="button"
                          className="mo-selbar-copy"
                          title="Copy the tracking IDs of the selected orders"
                          aria-label="Copy the tracking IDs of the selected orders"
                          disabled={!orderTidPool(bulkOrders()).length}
                          onClick={copyOrderTids}
                        >
                          <Copy size={17} /> <span>Copy<span className="mo-selbar-w"> IDs</span></span>
                        </button>
                        {bulkOrders().some(isDeliveredOrder) && (
                          <button
                            type="button"
                            className="mo-selbar-wa"
                            title="Ask for a Trustpilot review on WhatsApp"
                            aria-label="Ask selected delivered customers for a Trustpilot review on WhatsApp"
                            onClick={openTrustpilotAsk}
                          >
                            <FaWhatsapp size={18} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="mo-selbar-primary"
                          onClick={() => setBulkSheetOpen(true)}
                          aria-haspopup="dialog"
                        >
                          Actions <ChevronUp size={16} />
                        </button>
                      </motion.div>,
                      moPortalTarget(),
                    )}

                  {/* Tracking IDs copied → straight to India Post to paste them. */}
                  {tidsCopied > 0 &&
                    typeof document !== "undefined" &&
                    createPortal(
                      <div className={`mo-copied${orderView === "cards" && cardSelectMode ? " is-up" : ""}${railCollapsed ? " rail-collapsed" : ""}`} role="status">
                        <Check size={18} />
                        <b>{tidsCopied} <span className="mo-copied-w">tracking </span>ID{tidsCopied === 1 ? "" : "s"} copied</b>
                        <a href={INDIA_POST_TRACK} target="_blank" rel="noopener noreferrer" onClick={() => setTidsCopied(0)}>
                          Open India Post <ExternalLink size={15} />
                        </a>
                        <button type="button" aria-label="Close" onClick={() => setTidsCopied(0)}><X size={17} /></button>
                      </div>,
                      moPortalTarget(),
                    )}

                  {typeof document !== "undefined" &&
                    createPortal(
                      <AnimatePresence>
                        {orderView === "cards" &&
                          cardSelectMode &&
                          bulkSheetOpen &&
                          <OrdersBulkSheet
                            p={{
                              INDIA_POST_TRACK, copyOrderTids, orderTidPool,
                              TRACK_STATUS_OPTIONS, applyCardBulkStatus, bulkOrders,
                              canSetDelivery, cardBulkBusy, cardBulkStatus, dispatchIds,
                              downloadBarcodeLabels, downloadCoversPNG, downloadGiftNotes,
                              downloadLabelSet, filteredOrders, giftNoteOf, ipHasWeightSizes,
                              ipProduct, labelSetOf, openIpBulkPreview, openIpImport,
                              openTrustpilotAsk, persistDispatch, selectedIds, setActiveTab,
                              setBookSubTab, setBulkSent, setBulkSheetOpen, setBulkStage,
                              setCardBulkStatus, setDdOrders, setEmailBulkOpen, setSelectedIds,
                              setWaPick, tpSplit, trkProduct, visibleOrders, waMessages, waPick,
                            }}
                          />}
                      </AnimatePresence>,
                      moPortalTarget(),
                    )}

                  {orderView === "table" && selectedIds.length > 0 && (
                    <div className="orders-bulk-bar">
                      <div className="bulk-head">
                        <span className="bulk-count">
                          {selectedIds.length} selected
                        </span>
                        <button
                          type="button"
                          className="mo-view-btn bulk-clear"
                          onClick={() => setSelectedIds([])}
                        >
                          Clear
                        </button>
                      </div>

                      {/* Download section — combined shipping form for selected */}
                      <div className="bulk-section">
                        <div className="mo-dl-group">
                          <span className="mo-dl-group-label">
                            <span className="mo-dl-icon">
                              <Download size={20} />
                            </span>
                            <span className="mo-dl-text">
                              Shipping form
                              <em>India Post + From/To in one frame</em>
                            </span>
                          </span>
                          <button
                            type="button"
                            className="mo-form-btn mo-dl-pdf"
                            onClick={() => downloadSelectedForms("pdf")}
                            title="All selected orders in one printable PDF (one order per page)"
                          >
                            PDF
                          </button>
                          <button
                            type="button"
                            className="mo-form-btn mo-dl-png"
                            onClick={() => downloadSelectedForms("png")}
                            title="One PNG image per selected order"
                          >
                            PNG
                          </button>
                        </div>

                        {/* Address label only — the bottom From/To section,
                            without the India Post declaration */}
                        <div className="mo-dl-group">
                          <span className="mo-dl-group-label">
                            <span className="mo-dl-icon">
                              <MapPin size={20} />
                            </span>
                            <span className="mo-dl-text">
                              Address label only
                              <em>From/To section, no India Post form</em>
                            </span>
                          </span>
                          <button
                            type="button"
                            className="mo-form-btn mo-dl-pdf"
                            onClick={() => downloadSelectedForms("pdf", true)}
                            title="Selected orders' address labels in one PDF"
                          >
                            PDF
                          </button>
                          <button
                            type="button"
                            className="mo-form-btn mo-dl-png"
                            onClick={() => downloadSelectedForms("png", true)}
                            title="One address-label PNG per selected order"
                          >
                            PNG
                          </button>
                        </div>

                        {/* Gift cards — colorful festive PDF, gift orders only.
                            Prices appear only for COD orders. */}
                        <div className="mo-dl-group mo-dl-gift">
                          <span className="mo-dl-group-label">
                            <span className="mo-dl-icon">🎁</span>
                            <span className="mo-dl-text">
                              Gift cards
                              <em>Colorful, gift orders only · COD shows price</em>
                            </span>
                          </span>
                          <button
                            type="button"
                            className="mo-form-btn mo-dl-pdf"
                            onClick={downloadGiftCards}
                            title="Download/print only gift-wrap orders as a colorful gift-card PDF"
                          >
                            PDF
                          </button>
                        </div>
                      </div>

                      <div className="bulk-divider" />

                      {/* Bulk WhatsApp — choose a stage from the dropdown, then hit
                      the arrow to message all selected readers */}
                      <div className="bulk-wa-row">
                        <span className="bulk-wa-label">
                          <MessageCircle size={13} /> Message all on WhatsApp:
                        </span>
                        <div className="bulk-wa-picker">
                          <select
                            className="bulk-wa-select"
                            value={waPick}
                            onChange={(e) => setWaPick(e.target.value)}
                          >
                            <option value="">Choose a message…</option>
                            {waMessages({}).map((m) => (
                              <option key={m.key} value={m.key}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                          {waPick && (
                            <button
                              type="button"
                              className="bulk-wa-go"
                              title="Send this message to all selected"
                              onClick={() => {
                                setBulkStage(waPick);
                                setBulkSent([]);
                              }}
                            >
                              <ArrowRight size={18} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  )}

                  {mergeOpen && mergeGroups.length > 0 && (
                    <div className="ov-merge">
                      <p>Tap a customer to merge their orders into one parcel</p>
                      <div>
                        {mergeGroups.map((g) => (
                          <button key={g.phone} type="button" onClick={() => setMergeGroup(g)}>
                            {g.orders[0]["Customer Name"] || g.phone} <b>{g.orders.length}</b>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Picking progress (sticky): tap covers on the cards to mark
                      books picked — all picked = ready to dispatch. */}
                  {(() => {
                    let ready = 0;
                    let partial = 0;
                    let none = 0;
                    let booksDone = 0;
                    let booksAll = 0;
                    filteredOrders.forEach((o) => {
                      const bk = o.parsedBooks || [];
                      if (!bk.length) return;
                      const got = bk.filter((_, i) => pickChecked[bookKey(o["Order ID"], i)]).length;
                      booksDone += got;
                      booksAll += bk.length;
                      if (got === bk.length) ready += 1;
                      else if (got > 0) partial += 1;
                      else none += 1;
                    });
                    const total = ready + partial + none;
                    if (!total && paymentFilter === "all") return null;
                    // Payment-type counts for the chips (same buckets as the
                    // Filters sheet; tap to filter, tap again to clear).
                    const payCount = { "UPI / Online": 0, "₹99 advance": 0, "Cash on Delivery": 0 };
                    filteredOrders.forEach((o) => {
                      if (!o["Order ID"]) return;
                      const b = paymentBucket(o["Payment Type"]);
                      if (b in payCount) payCount[b] += 1;
                    });
                    // Phones: the packing row floats above the search bar, so it
                    // is portaled out of the (transformed) list container.
                    const phonePack =
                      packOpen &&
                      typeof window !== "undefined" &&
                      window.matchMedia("(max-width: 1023px)").matches;
                    const bar = (
                      <div className={`mo-pickbar mo-pickbar-merged${ovOpen ? "" : " is-folded"}${packOpen ? " is-open" : ""}`} role="status" aria-label="Picking progress">
                        <div className="mo-pickbar-row mo-payrow">
                          {[
                            ["UPI / Online", "upi", "Online"],
                            ["₹99 advance", "adv", "₹99 adv"],
                            ["Cash on Delivery", "cod", "COD"],
                          ].map(([bucket, k, label]) => (
                            <button
                              key={k}
                              type="button"
                              className={`mo-pick-f pay-${k}${paymentFilter === bucket ? " on" : ""}`}
                              aria-pressed={paymentFilter === bucket}
                              title={paymentFilter === bucket ? "Show all payment types" : `Show only ${label} orders`}
                              onClick={() => {
                                setPaymentFilter((f) => (f === bucket ? "all" : bucket));
                                setVisibleCount(ORDERS_PAGE);
                              }}
                            >
                              <i /> <b>{payCount[bucket]}</b> <span className="mo-pick-t">{label}</span>
                            </button>
                          ))}
                          {paymentFilter !== "all" && (
                            <button
                              type="button"
                              className="mo-pick-clear"
                              onClick={() => {
                                setPaymentFilter("all");
                                setVisibleCount(ORDERS_PAGE);
                              }}
                              aria-label="Clear payment filter"
                              title="Clear payment filter"
                            >
                              <X size={15} />
                            </button>
                          )}
                        </div>
                        <div className="mo-pickbar-row">
                          {[
                            ["ready", ready, "ready to dispatch", "Ready"],
                            ["partial", partial, "partly picked", "Partly"],
                            ["none", none, "not picked", "To pick"],
                          ].map(([k, n, label, short]) => (
                            <button
                              key={k}
                              type="button"
                              className={`mo-pick-f ${k}${packFilter === k ? " on" : ""}`}
                              aria-pressed={packFilter === k}
                              title={packFilter === k ? "Show all orders" : `Show only ${label}`}
                              onClick={() => {
                                setPackFilter((f) => (f === k ? "" : k));
                                setVisibleCount(ORDERS_PAGE);
                              }}
                            >
                              <i /> <b>{n}</b> <span className="mo-pick-l">{label}</span>
                              <span className="mo-pick-s">{short}</span>
                            </button>
                          ))}
                          {packFilter && (
                            <button
                              type="button"
                              className="mo-pick-clear"
                              onClick={() => {
                                setPackFilter("");
                                setVisibleCount(ORDERS_PAGE);
                              }}
                            >
                              Clear
                            </button>
                          )}
                        </div>
                        <div className="mo-pickbar-books">
                          <div
                            className="mo-pickbar-track"
                            role="progressbar"
                            aria-valuemin={0}
                            aria-valuemax={booksAll}
                            aria-valuenow={booksDone}
                            aria-label="Books picked"
                          >
                            <span className="ready" style={{ width: `${booksAll ? (booksDone / booksAll) * 100 : 0}%` }} />
                          </div>
                          <em>
                            <b>{booksDone}</b>/{booksAll} books picked
                          </em>
                        </div>
                      </div>
                    );
                    return phonePack ? createPortal(bar, moPortalTarget()) : bar;
                  })()}

                  {orderView === "cards" ? (
                    <>
                      <div className="mo-viewbar">
                        <span className="mo-viewbar-t">
                      {mergeGroups.length > 0 && (
                          <button
                            type="button"
                            className={`ov-repeat${mergeOpen ? " on" : ""}`}
                            onClick={() => setMergeOpen((v) => !v)}
                            aria-expanded={mergeOpen}
                            title="Customers with more than one order here, ready to merge"
                          >
                            <Users size={13} aria-hidden="true" /> {mergeGroups.length.toLocaleString()} repeat customer{mergeGroups.length === 1 ? "" : "s"}
                          </button>
                        )}
                          {visibleOrders.length !== filteredOrders.filter((o) => o["Order ID"]).length &&
                            `${visibleOrders.length.toLocaleString()} shown`}
                          {(() => {
                            const n = pinnedIds.filter((id) =>
                              visibleOrders.some((o) => String(o["Order ID"]) === id),
                            ).length;
                            return n ? (
                              <em>
                                <Pin size={11} /> {n} pinned
                              </em>
                            ) : null;
                          })()}
                        </span>
                        <div className="mo-viewbar-r">
                        {(() => {
                          // Bookmarks to pack in this list (Gift Wrap add-on field).
                          const bm = visibleOrders.reduce(
                            (t, o) => t + (Number(parseAddonsField(String(o["Gift Wrap"] || "")).bookmarkQty) || 0),
                            0,
                          );
                          return bm > 0 ? (
                            <span className="mo-bm-badge" title={`${bm} bookmark${bm === 1 ? "" : "s"} to pack`} aria-label={`${bm} bookmarks to pack`}>
                              <Bookmark size={14} />
                              <b>{bm}</b>
                            </span>
                          ) : null;
                        })()}
                        {(placeFilter.state || placeFilter.city) && (
                          <button
                            type="button"
                            className="mo-place-chip"
                            onClick={() => setPlaceFilter({ state: "", city: "" })}
                            aria-label="Clear state and city filter"
                          >
                            {placeFilter.city || placeFilter.state}
                            <X size={12} />
                          </button>
                        )}
                        <button
                          type="button"
                          className="mo-place-btn"
                          onClick={() => setPasteOpen(true)}
                          aria-label="Add an order"
                          title="Add order (fill in or paste)"
                        >
                          <Plus size={15} />
                          <span>Add</span>
                        </button>
                        <button
                          type="button"
                          className={`mo-place-btn${placeFilter.state || placeFilter.city ? " on" : ""}`}
                          onClick={() => setPlaceOpen(true)}
                          aria-label="Filter by state and city"
                          title="State & city"
                        >
                          <MapPin size={15} />
                          <span>Place</span>
                        </button>
                        <div className="mo-viewbar-seg mo-viewbar-ic" role="group" aria-label="Card size">
                          <button
                            type="button"
                            aria-pressed={compactCards && !swipeOrders}
                            className={compactCards && !swipeOrders ? "on" : ""}
                            onClick={() => {
                              setCompactCards(true);
                              setSwipeOrders(false);
                              setOpenCardId(null);
                            }}
                            aria-label="Collapse all cards"
                            title="Collapse all"
                          >
                            <List size={15} />
                          </button>
                          <button
                            type="button"
                            aria-pressed={!compactCards && !swipeOrders}
                            className={!compactCards && !swipeOrders ? "on" : ""}
                            onClick={() => {
                              setCompactCards(false);
                              setSwipeOrders(false);
                            }}
                            aria-label="Expand all cards"
                            title="Expand all"
                          >
                            <LayoutGrid size={15} />
                          </button>
                          <button
                            type="button"
                            aria-pressed={swipeOrders}
                            className={swipeOrders ? "on" : ""}
                            onClick={() => setSwipeOrders(true)}
                            aria-label="Swipe through orders one by one"
                            title="Swipe"
                          >
                            <Layers size={15} />
                          </button>
                        </div>
                        </div>
                      </div>
                      {pasteOpen && (
                        <PasteOrder
                          open
                          onClose={() => setPasteOpen(false)}
                          orders={orders}
                          existingIds={new Set(orders.map((o) => String(o["Order ID"]).toUpperCase()))}
                          onAdd={addPastedOrder}
                        />
                      )}
                      {placeOpen && (
                        <PlaceFilterSheet
                          orders={placeBase}
                          value={placeFilter}
                          onChange={(v) => {
                            setPlaceFilter(v);
                            setOrdersPage(0);
                          }}
                          onClose={() => setPlaceOpen(false)}
                        />
                      )}
                      {swipeOrders && (
                        <OrdersSwipe
                          orders={visibleOrders}
                          getDate={getOrderDate}
                          portalTarget={moPortalTarget}
                          renderCard={(order, idx) => renderOrderCard(order, idx)}
                          selectedIds={selectedIds}
                          setSelectedIds={(fn) => {
                            setCardSelectMode(true);
                            setSelectedIds(fn);
                          }}
                          onListView={() => setSwipeOrders(false)}
                        />
                      )}
                      <div
                        className={`admin-orders-grid mo-orders-list${compactCards ? " mo-compact-grid" : ""}`}
                      >
                        {renderedOrders.map((order, idx) =>
                          compactCards
                            ? renderCompactCard(order, idx)
                            : renderOrderCard(order, idx),
                        )}
                      </div>
                      {ordersPager}
                    </>
                  ) : (
                    <div className="mo-table-wrap">
                      <table className="mo-table">
                        <thead>
                          <tr>
                            <th className="mo-th-check">
                              <input
                                type="checkbox"
                                checked={
                                  listOrders.length > 0 &&
                                  listOrders.every((o) =>
                                    selectedIds.includes(o["Order ID"]),
                                  )
                                }
                                onChange={(e) =>
                                  setSelectedIds(
                                    e.target.checked
                                      ? listOrders.map((o) => o["Order ID"])
                                      : [],
                                  )
                                }
                                aria-label="Select all"
                              />
                            </th>
                            <th>#</th>
                            <th>Name</th>
                            <th>Phone</th>
                            <th>Order</th>
                            <th>Amount</th>
                            <th>Status</th>
                          </tr>
                        </thead>
                        <tbody>
                          {renderedOrders.map((order, i) => {
                            const oid = order["Order ID"];
                            const sel = selectedIds.includes(oid);
                            return (
                              <tr
                                key={oid || i}
                                className={`mo-trow${sel ? " sel" : ""}`}
                              >
                                <td
                                  className="mo-td-check"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <input
                                    type="checkbox"
                                    checked={sel}
                                    onChange={(e) =>
                                      setSelectedIds((prev) =>
                                        e.target.checked
                                          ? [...prev, oid]
                                          : prev.filter((x) => x !== oid),
                                      )
                                    }
                                    aria-label="Select order"
                                  />
                                </td>
                                <td onClick={() => setDetailOrder(order)}>
                                  {i + 1}
                                </td>
                                <td
                                  className="mo-td-name"
                                  onClick={() => setDetailOrder(order)}
                                >
                                  {order["Customer Name"] || "—"}
                                </td>
                                <td className="mo-td-mono">
                                  {order["Phone Number"]}
                                </td>
                                <td className="mo-td-mono">
                                  …{String(oid || "").slice(-6)}
                                </td>
                                <td
                                  className="mo-td-amt"
                                  onClick={() => setDetailOrder(order)}
                                >
                                  ₹{(order.revenue || 0).toLocaleString()}
                                </td>
                                <td>
                                  <span className="mo-status-pill sm">
                                    {order.status}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      {ordersPager}
                    </div>
                  )}

                  {hasMoreOrders && (
                    <div
                      ref={ordersSentinelRef}
                      className="admin-orders-more"
                    >
                      <button
                        type="button"
                        className="admin-orders-more-btn"
                        onClick={() =>
                          setOrdersVisible((v) => v + ORDERS_BATCH)
                        }
                      >
                        Load more · {listOrders.length - visibleOrders.length}{" "}
                        remaining
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="error-state">
                  <div className="error-icon"></div>
                  <p>No orders found</p>
                  <span className="font-12 gray-500">
                    Try adjusting your search or filters
                  </span>
                </div>
              )}
          </>
        )}

        {activeTab === "confirm" && (
          <ConfirmPage
            p={{
              TRACK_STATUS_OPTIONS, acceptOrder, clearCqOld, copiedId, copyToClipboard, cqBulk,
              cqBulkBusy, cqBusy, cqElapsed, cqEmail, cqFlat, cqFlatIds, cqFocus, cqGroups,
              cqKeysOpen, cqOld, cqPay, cqSelLive, cqSorted, cqStaged, cqTone, customerRisk,
              deleteQueuedOrder, doCq, emailSentAt, emailStatusTemplates, emailingOrder,
              getBookImage, getOrderDate, goBack, isPrepaid, keepCq, liveNow, openWhatsApp, orders,
              rejectOrder, sendStatusEmailTemplate, setCqFocus, setCqKeysOpen, setCqSel,
              setQueuedStatus, toggleCqEmail, toggleCqSel, undoCq, waMessages,
            }}
          />
        )}

        {activeTab === "settings" && (
          <SettingsList
            onOpen={(tab, sub) => goToTab(tab, sub)}
            onTool={(t) => {
              if (t === "calc") return setShowCalc(true);
              goToTab("orders");
              return setNotesFor(statusFilter);
            }}
            counts={{ dispatch: dispatchIds.length, notes: notesStore.notes.filter((n) => !n.done).length }}
            dark={darkMode}
            onDark={toggleDark}
            notify={notifyOn}
            notifyBlocked={notifyPerm === "denied"}
            onNotify={toggleNotify}
            onLock={() => ask({ title: "Lock the console?", body: "This device will need the code to open it again.", yes: "Lock" }).then((ok) => ok && window.__adminLogout?.())}
          />
        )}

        {activeTab === "batch" && (
          <BatchPage
            p={{
              batchDetail, batchInput, batchLinkCopied, batchOff, batchSharing, dispatchIds,
              downloadFormsFor, extractOrderIds, getBookImage, moPortalTarget, openWhatsApp,
              orders, setBatchDetail, setBatchInput, setBatchLinkCopied, setBatchOff,
              setBatchSharing,
            }}
          />
        )}
        </motion.div>
        </div>
        {/* ===== /mo-main ===== */}

        {/* Weight & sizes entry — slide-up sheet (portaled, no blur). */}
        {typeof document !== "undefined" &&
          createPortal(
            <AnimatePresence>
              {wsOrder && !wsInline && (
                <AdminSheet className="mo-ws-sheet" title="Shipment details" sub={wsOrder["Customer Name"] || wsOrder["Order ID"]} icon={<Package />} size="s" fill guard onClose={closeWeightSize}>
                    {renderShipEditor()}
                  </AdminSheet>
              )}
            </AnimatePresence>,
            moPortalTarget(),
          )}

        {/* Replace-a-book — slide-up sheet (portaled, no blur). */}
        {typeof document !== "undefined" &&
          createPortal(
            <AnimatePresence>
              {rbOrder &&
                <ReplaceBookSheet
                  p={{
                    applyReplace, bkActions, bkField, bkFilter, bkLimit, bkLines, bkOnScroll,
                    bkResults, bkSettle, closeReplaceBook, orderDeliveryCharge, paidOfferDelivery,
                    rbBusy, rbCompute, rbLineIdx, rbOrder, rbPick, rbQuery, rbRecompute,
                    setBkEdits, setBkLimit, setRbLineIdx, setRbPick, setRbQuery, setRbRecompute,
                  }}
                />}
            </AnimatePresence>,
            moPortalTarget(),
          )}

        {/* Add-a-book — slide-up sheet (portaled, no blur). */}
        {typeof document !== "undefined" &&
          createPortal(
            <AnimatePresence>
              {abOrder &&
                <AddBookSheet
                  p={{
                    abBusy, abCompute, abOrder, abPick, abQty, abQuery, abRecalc, applyAddBook,
                    bkActions, bkField, bkFilter, bkLimit, bkLines, bkNum, bkOnScroll, bkResults,
                    bkSettle, closeAddBook, setAbPick, setAbQty, setAbQuery, setAbRecalc,
                    setBkEdits, setBkLimit,
                  }}
                />}
            </AnimatePresence>,
            moPortalTarget(),
          )}

        {/* Remove-a-book — slide-up sheet (portaled, no blur). */}
        {typeof document !== "undefined" &&
          createPortal(
            <AnimatePresence>
              {rmOrder &&
                <RemoveBookSheet
                  p={{
                    applyRemoveBookRefund, applyRemoveBookUpdate, closeRemoveBook, rmBusy,
                    rmCompute, rmLineIdx, rmOrder, setRmLineIdx,
                  }}
                />}
            </AnimatePresence>,
            moPortalTarget(),
          )}

        {/* Notify customers about unavailable (un-picked) books — portaled. */}
        {typeof document !== "undefined" &&
          createPortal(
            <AnimatePresence>
              {unavailOpen && (
                <AdminSheet className="mo-unavail-sheet" title="Unavailable books" sub={`${unavailCandidates.length} order${unavailCandidates.length === 1 ? "" : "s"} with books not picked yet. Tell these customers so they can swap, refund or cancel.`} icon={<AlertTriangle />} onClose={() => setUnavailOpen(false)}>
                    

                    <div className="mo-unavail-tabs">
                      <button
                        type="button"
                        className={`mo-unavail-tab${unavailTab === "whatsapp" ? " on" : ""}`}
                        onClick={() => setUnavailTab("whatsapp")}
                      >
                        <FaWhatsapp size={15} /> WhatsApp
                      </button>
                      <button
                        type="button"
                        className={`mo-unavail-tab${unavailTab === "email" ? " on" : ""}`}
                        onClick={() => setUnavailTab("email")}
                      >
                        <Mail size={15} /> Email
                      </button>
                    </div>

                    {unavailTab === "email" && (
                      <button
                        type="button"
                        className="mo-unavail-sendall"
                        disabled={!!unavailBulkProgress}
                        onClick={sendUnavailEmailAll}
                      >
                        {unavailBulkProgress
                          ? `Sending… ${unavailBulkProgress.done}/${unavailBulkProgress.total}`
                          : `Send email to all with email (${unavailCandidates.filter((o) => String(o["Email"] || "").trim()).length})`}
                      </button>
                    )}

                    <div className="mo-unavail-list">
                      {unavailCandidates.map((o) => {
                        const oid = o["Order ID"];
                        const name = String(o["Customer Name"] || "")
                          .replace(/\s*\(unconfirmed\)\s*/i, "")
                          .trim();
                        const isCODo = /cash|cod/i.test(
                          o["Payment Type"] || "",
                        );
                        const email = String(o["Email"] || "").trim();
                        const books = unavailBooksFor(o)
                          .map((b) => b.name)
                          .filter(Boolean)
                          .join(", ");
                        return (
                          <div className="mo-unavail-row" key={oid}>
                            <div className="mo-unavail-row-main">
                              <span className="mo-unavail-name">
                                {name || "Customer"}
                                <span className="mo-unavail-pay">
                                  {isCODo ? "COD" : "Paid"}
                                </span>
                              </span>
                              <span className="mo-unavail-books">{books}</span>
                            </div>
                            {unavailTab === "whatsapp" ? (
                              <button
                                type="button"
                                className="mo-unavail-send"
                                onClick={() =>
                                  openWhatsApp(
                                    o["Phone Number"],
                                    unavailMessage(o),
                                  )
                                }
                              >
                                <FaWhatsapp size={14} /> Send
                              </button>
                            ) : (
                              <span
                                className={`mo-unavail-email${email ? "" : " none"}`}
                              >
                                {email || "No email"}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </AdminSheet>
              )}
            </AnimatePresence>,
            moPortalTarget(),
          )}

        {/* Mark return received & refund — centered modal (portaled). */}
        {typeof document !== "undefined" &&
          createPortal(
            <AnimatePresence>
              {rxReq && (
                <AdminSheet className="mo-rx-sheet" title="Mark received & refund" sub={`${rxReq.customerName} · Order ${rxReq.orderId}`} icon={<PackageCheck />} busy={!!rxBusy} fill onClose={() => !rxBusy && closeReceiveReturn()}>
                    
                    <div className="mo-rx-body">
                      <div className="mo-rx-row">
                        <span>Books returned</span>
                        <b>
                          {[rxReq.returnBooks, rxReq.extraBooks]
                            .filter(Boolean)
                            .join(" · ") || "—"}
                        </b>
                      </div>
                      {rxReq.estimatedRefund > 0 && (
                        <div className="mo-rx-row">
                          <span>Customer estimate (50%)</span>
                          <b>₹{rxReq.estimatedRefund}</b>
                        </div>
                      )}
                      <label className="mo-rx-amt-label">
                        Approved refund amount (to wallet)
                      </label>
                      <div className="mo-rx-amt">
                        <span>₹</span>
                        <input
                          type="number"
                          min="0"
                          value={rxAmount}
                          onChange={(e) => setRxAmount(e.target.value)}
                          placeholder="0"
                          autoFocus
                        />
                      </div>
                      <p className="mo-rx-note">
                        This credits the amount to the customer&apos;s TheBookX
                        wallet (once only) and marks the request refunded.
                      </p>
                    </div>
                    <div className="mo-ws-foot mo-rb-foot">
                      <button
                        type="button"
                        className="mo-ws-cancel"
                        onClick={() => !rxBusy && closeReceiveReturn()}
                        disabled={rxBusy}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="mo-ws-save"
                        onClick={confirmReceiveReturn}
                        disabled={rxBusy}
                      >
                        {rxBusy ? (
                          <Loader2 size={15} className="mo-spin" />
                        ) : (
                          <Wallet size={15} />
                        )}
                        Refund ₹
                        {Math.max(0, Math.round(Number(rxAmount) || 0))} to wallet
                      </button>
                    </div>
                  </AdminSheet>
              )}
            </AnimatePresence>,
            moPortalTarget(),
          )}

        {/* ===== Unsaved parcel drafts — "Save all" on every page except the
            Dispatch queue (which has its own Save all in its header) ===== */}
        {(() => {
          if (activeTab === "book" && bookSubTab === "queue") return null;
          const ids = [...new Set([...Object.keys(parcelDrafts), ...Object.keys(trackDrafts)])];
          if (!ids.length) return null;
          const drafts = ids
            .map((id) => orders.find((o) => String(o["Order ID"]) === String(id)))
            .filter(Boolean)
            .map((o) => [o, parcelStateOf(o)])
            .filter(([, st]) => st.dirty && (st.d.w || st.t.trim() !== st.trk));
          if (!drafts.length) return null;
          const n = drafts.length;
          const selbarUp =
            (activeTab === "orders" && cardSelectMode) ||
            (activeTab === "book" && bookSubTab === "queue" && dispatchSel.length > 0);
          return (
            <div
              className={`mo-draftbar${pendingShipIds.length ? " stack" : ""}${selbarUp ? " above-sel" : ""}${railCollapsed ? " rail-collapsed" : ""}`}
              role="region"
              aria-label="Unsaved weight, size and tracking"
            >
              <span className="mo-draftbar-info">
                <Package size={16} aria-hidden="true" />
                <span>
                  <b>{n}</b> unsaved parcel{n === 1 ? "" : "s"}<span className="mo-draftbar-long"> · weight / size / tracking</span>
                </span>
              </span>
              <span className="mo-draftbar-acts">
                <button
                  type="button"
                  className="mo-draftbar-discard"
                  onClick={() => {
                    const drop = (p) => {
                      const x = { ...p };
                      drafts.forEach(([, st]) => delete x[st.oid]);
                      return x;
                    };
                    setParcelDrafts(drop);
                    setTrackDrafts(drop);
                  }}
                >
                  Discard
                </button>
                <button
                  type="button"
                  className="mo-draftbar-save"
                  onClick={() => {
                    drafts.forEach(([o, st]) => commitParcel(o, st));
                    showToast(
                      `Saved ${n} parcel${n === 1 ? "" : "s"} · push to the sheet when you're done`,
                      "success",
                    );
                  }}
                >
                  <Check size={15} /> Save all <b>{n}</b>
                </button>
              </span>
            </div>
          );
        })()}

        {/* ===== Shipment queue bar — global, every tab ===== */}
        {pendingShipIds.length > 0 &&
          (() => {
            const pend = orders.filter((o) =>
              pendingShipIds.includes(String(o["Order ID"])),
            );
            const ready = pend.filter(ipHasWeightSizes);
            const speedN = ready.filter((o) => ipProduct(o) === "speed").length;
            const contractN = ready.length - speedN;
            const selbarUp =
              (activeTab === "orders" && cardSelectMode) ||
              (activeTab === "book" && bookSubTab === "queue" && dispatchSel.length > 0);
            const n = pendingShipIds.length;
            return (
              <div
                className={`mo-shipbar${selbarUp ? " above-sel" : ""}${railCollapsed ? " rail-collapsed" : ""}`}
                role="region"
                aria-label="Unsaved shipment details"
              >
                <div className="mo-shipbar-info">
                  <span className="mo-shipbar-dot" aria-hidden="true" />
                  <span>
                    <b>{n}</b> order{n === 1 ? "" : "s"} with new weight / tracking
                    <em> · not in the sheet yet</em>
                  </span>
                </div>
                <div className="mo-shipbar-acts">
                  {(() => {
                    const mailN = pushEmailTargets().length;
                    return mailN > 0 ? (
                      <label
                        className={`mo-shipbar-mail${emailOnPush ? " on" : ""}`}
                        title="After pushing, email these customers that their order is on its way, with the Track91 link"
                      >
                        <input
                          type="checkbox"
                          checked={emailOnPush}
                          onChange={(e) => toggleEmailOnPush(e.target.checked)}
                          disabled={pushingTracking}
                        />
                        <Mail size={14} /> Email <b>{mailN}</b>
                      </label>
                    ) : null;
                  })()}
                  <button
                    type="button"
                    className="mo-shipbar-ip"
                    disabled={!speedN}
                    onClick={() => openIpBulkForOrders("speed", pend)}
                    title="Download the India Post Speed Post file"
                  >
                    <Truck size={14} /> Speed <b>{speedN}</b>
                  </button>
                  <button
                    type="button"
                    className="mo-shipbar-ip"
                    disabled={!contractN}
                    onClick={() => openIpBulkForOrders("contractual", pend)}
                    title="Download the India Post Contractual file"
                  >
                    <Package size={14} /> Contractual <b>{contractN}</b>
                  </button>
                  <button
                    type="button"
                    className="mo-shipbar-discard"
                    onClick={discardPendingShipments}
                    disabled={pushingTracking}
                  >
                    Discard
                  </button>
                  <button
                    type="button"
                    className="mo-shipbar-push"
                    onClick={pushPendingShipments}
                    disabled={pushingTracking}
                  >
                    {pushingTracking ? (
                      <Loader2 size={14} className="mo-spin" />
                    ) : (
                      <UploadCloud size={14} />
                    )}
                    {pushingTracking ? "Pushing…" : `Push ${n}`}
                  </button>
                </div>
              </div>
            );
          })()}

        <AnimatePresence>
          {scrollActive && scrollAt != null && renderedOrders[scrollAt] && (() => {
            const o = renderedOrders[scrollAt];
            const n = ordersPageStart + scrollAt + 1;
            const total = visibleOrders.length;
            const d = getOrderDate(o);
            const when =
              d && !Number.isNaN(d.getTime())
                ? d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })
                : "";
            const first = String(o["Customer Name"] || "").replace(/\(unconfirmed\)/i, "").trim().split(/\s+/)[0];
            return (
              <motion.div
                key="scrollpos"
                className="mo-scrollpos"
                role="status"
                aria-live="off"
                initial={{ opacity: 0, y: -8, x: "-50%" }}
                animate={{ opacity: 1, y: 0, x: "-50%" }}
                exit={{ opacity: 0, y: -8, x: "-50%" }}
                transition={{ duration: 0.18 }}
              >
                <span className="mo-scrollpos-n">
                  <b>{n}</b> of {total}
                </span>
                {(first || when) && (
                  <span className="mo-scrollpos-m">
                    {[first, when].filter(Boolean).join(" · ")}
                  </span>
                )}
                <i className="mo-scrollpos-bar" aria-hidden="true">
                  <i style={{ width: `${Math.min(100, (n / Math.max(1, total)) * 100)}%` }} />
                </i>
              </motion.div>
            );
          })()}
        </AnimatePresence>
        <AnimatePresence>
          {showToTop && (
            <motion.button
              type="button"
              className="mo-totop"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
              aria-label="Back to top"
              title="Back to top"
              initial={{ opacity: 0, y: 12, scale: 0.9 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.9 }}
              transition={{ duration: 0.18 }}
            >
              <ArrowUp size={18} />
            </motion.button>
          )}
        </AnimatePresence>

        {/* ===== Mobile bottom search — Orders & Dispatch queue ===== */}
        {bottomSearch && (
          <div className="mo-bottomsearch" role="search">
            <Search size={17} aria-hidden="true" />
            <DebouncedInput
              type="search"
              enterKeyHint="search"
              value={bottomSearch.value}
              onChange={(v) => bottomSearch.set(v)}
              placeholder={bottomSearch.placeholder}
              aria-label={bottomSearch.placeholder}
            />
            {bottomSearch.value ? (
              <>
                <span className="mo-bottomsearch-n">
                  {bottomSearch.count}
                  <span className="mo-bottomsearch-nw"> found</span>
                </span>
                <button
                  type="button"
                  className="mo-bottomsearch-x"
                  onClick={() => bottomSearch.set("")}
                  aria-label="Clear search"
                >
                  <X size={16} />
                </button>
              </>
            ) : null}
            {bottomSearch.actions}
          </div>
        )}

        {/* ===== SMS on app open: statuses waiting for an update ===== */}
        {smsAuto && (smsAuto.perm === false || smsAuto.items.length > 0) && (
          <div className="mo-sms-auto" role="status">
            {smsAuto.perm === false ? (
              <>
                <span className="mo-sms-auto-txt">📩 Allow SMS so the app can spot deliveries when it opens</span>
                <button type="button" className="mo-sms-auto-go" onClick={() => { setSmsAuto(null); nativeFetchSms(); }}>
                  Allow
                </button>
                <button type="button" className="mo-sms-auto-x" aria-label="Dismiss" onClick={() => setSmsAuto(null)}>×</button>
              </>
            ) : (
              (() => {
                const del = smsAuto.items.filter((i) => i.target === "Delivered").length;
                const ofd = smsAuto.items.length - del;
                return (
                  <>
                    {smsAutoOpen && (
                      <ul className="mo-sms-auto-list">
                        {smsAuto.items.map((i) => (
                          <li key={i.oid}>
                            <b>{i.name}</b> <span>{i.sid}</span> → {i.target === "Delivered" ? "✅ Delivered" : "🛵 Out for delivery"}
                          </li>
                        ))}
                      </ul>
                    )}
                    <button type="button" className="mo-sms-auto-txt" onClick={() => setSmsAutoOpen((v) => !v)}>
                      📩 <b>{smsAuto.items.length}</b> from today&apos;s SMS
                      {del ? ` · ✅ ${del} delivered` : ""}
                      {ofd ? ` · 🛵 ${ofd} out for delivery` : ""}
                      <small>{smsAutoBusy || (smsAutoOpen ? "Hide list" : "Status + email · see list")}</small>
                    </button>
                    <button type="button" className="mo-sms-auto-go" disabled={!!smsAutoBusy} onClick={applySmsAuto}>
                      {smsAutoBusy ? "…" : "Update all"}
                    </button>
                    <button type="button" className="mo-sms-auto-x" aria-label="Dismiss" disabled={!!smsAutoBusy} onClick={() => setSmsAuto(null)}>×</button>
                    {smsAutoProg && (
                      <div
                        className="mo-sms-prog"
                        role="progressbar"
                        aria-label="Update all progress"
                        aria-valuemin={0}
                        aria-valuemax={smsAutoProg.total}
                        aria-valuenow={smsAutoProg.done}
                      >
                        <span
                          style={{ transform: `scaleX(${smsAutoProg.total ? Math.min(1, smsAutoProg.done / smsAutoProg.total) : 1})` }}
                        />
                        <em>
                          {smsAutoProg.done}/{smsAutoProg.total}
                        </em>
                      </div>
                    )}
                  </>
                );
              })()
            )}
          </div>
        )}

        {/* ===== Mobile bottom navigation ===== */}
        <AdminBottomNav
          tabs={FRAME_TABS}
          current={frameTab}
          toConfirm={cqSorted.length}
          onGo={frame.go}
        />
      </div>
      {/* ===== /mo-shell ===== */}

      {finding && (
        <QuickFind
          pages={SECTION_TABS}
          orders={orders}
          dateOf={getOrderDate}
          todo={[
            { key: "confirm", label: "Orders to confirm", n: cqSorted.length, Icon: ClipboardCheck },
            { key: "book", label: "In the dispatch queue", n: dispatchIds.length, Icon: Package },
          ]}
          actions={[
            { label: "Calculator", Icon: Calculator, run: () => setShowCalc(true) },
            { label: darkMode ? "Switch to light mode" : "Switch to dark mode", Icon: darkMode ? Sun : Moon, run: toggleDark },
          ]}
          onPage={goToTab}
          onOrder={showOrder}
          onCustomer={openCustomerLookup}
          onClose={() => setFinding(false)}
        />
      )}

      <AskHost />

      {/* ===== Calculator ===== */}
      <AnimatePresence>
        {showCalc && <CalculatorModal onClose={() => setShowCalc(false)} />}
      </AnimatePresence>

      {/* ===== India Post booking (modal) ===== */}
      

      {/* ===== Book online with India Post (paginated) ===== */}
      <AnimatePresence>
        {bookOrder &&
          <OrderBooksSheet
            p={{
              IndiaPostSheet, bookKey, bookOrder, bookedOrders, copiedId, copyToClipboard,
              listOrders, markOrderBooked, orderNotes, pendingTracking, pickChecked, queueTracking,
              rowSaving, setBookOrder, setTrackDrafts, trackDrafts, unmarkOrderBooked,
            }}
          />}
      </AnimatePresence>

      {/* ===== Email status-template picker (Resend, per order) ===== */}
      <AnimatePresence>
        {emailTplOrder && (
          <EmailSheet
            p={{
              emailSentLog, emailStatusTemplates, emailTplOpen, emailTplOrder, emailingOrder,
              pendingPickerChannel, phaseOf, sendStatusEmailTemplate, setEmailTplOpen,
              setEmailTplOrder, setWaPickerOrder, splitLeadEmoji,
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {cardMenuId && (() => {
          const o = orders.find((x) => x["Order ID"] === cardMenuId);
          return o ? renderOrderMenu(o) : null;
        })()}
      </AnimatePresence>

      {labelPick && (
        <LabelPickSheet pick={labelPick} onClose={() => setLabelPick(null)} />
      )}

      {/* ===== Bulk email status-template picker ===== */}
      <AnimatePresence>
        {emailBulkOpen && (
          <AdminSheet className="mo-emailtpl-modal" title={`Email ${emailBulkOrders().length} customer${emailBulkOrders().length === 1 ? "" : "s"}`} sub={`The one you pick goes to every ${emailBulkScope ? "selected dispatch" : selectedIds.length ? "selected" : "visible"} order with an email, with tracking and bill.`} icon={<MailCheck />} size="s" busy={!!bulkEmailProgress} onClose={() => {
              if (bulkEmailProgress) return;
              setEmailBulkOpen(false);
              setEmailBulkScope(null);
            }}>
              
              {bulkEmailProgress ? (
                <div className="mo-emailtpl-progress">
                  <Loader2 size={22} className="mo-spin" />
                  <span>
                    Sending… {bulkEmailProgress.done}/{bulkEmailProgress.total}
                  </span>
                </div>
              ) : (
                <div className="mo-emailtpl-list">
                  {emailStatusTemplates(null).map((tpl) => (
                    <button
                      key={tpl.key}
                      type="button"
                      className="mo-emailtpl-row"
                      onClick={() => sendBulkStatusEmail(tpl)}
                    >
                      <span className="mo-emailtpl-emo" aria-hidden="true">
                        {splitLeadEmoji(tpl.label)[0]}
                      </span>
                      <span className="mo-emailtpl-l">
                        <span className="mo-emailtpl-label">{splitLeadEmoji(tpl.label)[1]}</span>
                        <span className="mo-emailtpl-sub">{tpl.subheading}</span>
                      </span>
                      <span className="mo-emailtpl-go">
                        <Send size={13} /> Send
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </AdminSheet>
        )}
      </AnimatePresence>

      {/* ===== WhatsApp message picker (per order) ===== */}
      <AnimatePresence>
        {waPickerOrder && (
          <MessageSheet
            p={{
              bookKey, booksUnavailableMessage, deleteWaTemplate, emailBody, emailMessages,
              emailSubject, markTpAsked, openGmailCompose, openWhatsApp, pickChecked,
              saveWaTemplate, setEmailBody, setEmailSubject, setShowWaTplForm, setWaPickerChannel,
              setWaPickerOrder, setWaSel, setWaTplBody, setWaTplTitle, showWaTplForm, tpAsked,
              waMessages, waPickerChannel, waPickerOrder, waSel, waTemplates, waTplBody,
              waTplTitle,
            }}
          />
        )}
      </AnimatePresence>

      {/* Cover PDFs started from Dispatch / labels: floating progress. */}
      {!coversModalOpen && coversProgBar(" covers-prog-float")}

      {/* ===== Covers picker — tap covers to check, then download ===== */}
      <AnimatePresence>
        {coversModalOpen && (
          <CoversSheet
            p={{
              bookKey, copyCoversText, coversProg, coversProgBar, downloadCoversCSV,
              downloadCoversDistinct, downloadCoversPNG, filteredOrders, getBookImage, pickChecked,
              setCoversModalOpen, setPickChecked, toggleBook, whatsappCoversText,
            }}
          />
        )}
      </AnimatePresence>

      {/* ===== Cancel order — choose Cancelled vs Pre-cancellation ===== */}
      <AnimatePresence>
        {cancelChoiceOrder && (
          <AdminSheet className="mo-cancel-modal" title="Cancel this order?" sub={`${String(cancelChoiceOrder["Customer Name"] || "").replace(/\s*\(unconfirmed\)/i, "").trim() || "Customer"} · ${cancelChoiceOrder["Order ID"]}`} icon={<AlertCircle />} size="s" busy={cancelBusy} onClose={() => !cancelBusy && setCancelChoiceOrder(null)}>
              

              <p className="mo-cancel-note">
                Choose how to cancel. This updates the order status in the sheet
                — it doesn&apos;t delete the row.
              </p>

              <div className="mo-cancel-actions">
                <button
                  type="button"
                  className="mo-cancel-pre"
                  disabled={cancelBusy}
                  onClick={() =>
                    setOrderCancelStatus(cancelChoiceOrder, "Pre-cancellation")
                  }
                >
                  <span className="mo-cancel-lbl">Pre-cancel</span>
                  <span className="mo-cancel-sub">
                    Cancelled before shipment (recoverable)
                  </span>
                </button>
                <button
                  type="button"
                  className="mo-cancel-full"
                  disabled={cancelBusy}
                  onClick={() =>
                    setOrderCancelStatus(cancelChoiceOrder, "Cancelled")
                  }
                >
                  <span className="mo-cancel-lbl">Cancelled</span>
                  <span className="mo-cancel-sub">Full cancellation</span>
                </button>
              </div>
            </AdminSheet>
        )}
      </AnimatePresence>

      {/* ===== Use wallet on an order ===== */}
      {walletUse && (
        <WalletUseSheet
          key={walletUse.order["Order ID"]}
          order={walletUse.order}
          balance={walletUse.balance}
          busy={walletUseBusy || walletBusy}
          onClose={() => setWalletUse(null)}
          onApply={applyWalletUse}
          openWhatsApp={openWhatsApp}
        />
      )}

      {/* ===== Refund — finish: wallet credit, message, status ===== */}
      {refundFlow?.step === "done" && (
        <RefundSheet
          key={refundFlow.order["Order ID"]}
          order={refundFlow.order}
          credits={walletMap[String(refundFlow.order["Phone Number"] || "").replace(/\D/g, "").slice(-10)]?.credits || []}
          busy={walletBusy || payRefundBusy}
          onClose={() => setRefundFlow(null)}
          onCredit={creditRefund}
          onStatus={saveRefundStatus}
          openWhatsApp={openWhatsApp}
        />
      )}

      {/* ===== Refund — start (Refund in process) ===== */}
      <AnimatePresence>
        {refundFlow?.step === "start" && (
          <AdminSheet className="mo-refund-modal" title="Process refund" sub={`${String(refundFlow.order["Customer Name"] || "").replace(/\s*\(unconfirmed\)/i, "").trim() || "Customer"} · ${refundFlow.order["Order ID"]} · ${refundFlow.order["Payment Type"] || "—"}`} icon={<RotateCcw />} size="s" busy={payRefundBusy} onClose={() => !payRefundBusy && setRefundFlow(null)}>
              

              {/* Two-step progress */}
              <ol className="mo-refund-steps" aria-label="Refund progress">
                <li className="on">
                  <span>1</span> Refund in process
                </li>
                <li>
                  <span>2</span> Refund done
                </li>
              </ol>

                <label className="mo-refund-amt">
                  <span>Refund amount</span>
                  <span className="mo-refund-amt-in">
                    ₹
                    <input
                      inputMode="decimal"
                      value={refundAmt}
                      onChange={(e) => setRefundAmt(e.target.value.replace(/[^\d.]/g, ""))}
                      aria-label="Refund amount in rupees"
                    />
                  </span>
                </label>

              <div className="mo-refund-preview">
                <span className="mo-refund-preview-k">Customer&apos;s order page will show</span>
                <b>Refund processing</b>
                <span>It will be credited to your original payment source within the next 48–72 hours.</span>
              </div>

              <div className="mo-refund-acts">
                <button type="button" className="mo-refund-ghost" disabled={payRefundBusy} onClick={() => setRefundFlow(null)}>
                  Not now
                </button>
                <button type="button" className="mo-refund-go" disabled={payRefundBusy} onClick={submitPayRefund}>
                  {payRefundBusy ? (
                    <Loader2 size={15} className="animate-spin" />
                  ) : (
                    "Start refund"
                  )}
                </button>
              </div>
            </AdminSheet>
        )}
      </AnimatePresence>

      {/* ===== On hold by India Post: why? ===== */}
      <AnimatePresence>
        {holdItems.length > 0 && !ddOrders && (
          <AdminSheet title="Why is it on hold?" sub={holdItems.length === 1 ? `${String(holdItems[0].order["Customer Name"] || "").replace(/\s*\(unconfirmed\)/i, "").trim() || "Customer"} · ${holdItems[0].order["Order ID"]}` : `${holdItems.length} orders held by India Post`} icon={<AlertTriangle />} size="s" busy={ddBusy} fill guard onClose={() => !ddBusy && setHoldAsk([])}>
            <HoldReasonSheet key={holdItems.map((x) => x.order["Order ID"]).join()} items={holdItems} busy={ddBusy} onSave={saveHoldReasons} onLater={() => setHoldAsk([])} />
          </AdminSheet>
        )}
      </AnimatePresence>

      {/* ===== Delivery date (one order or many) ===== */}
      <AnimatePresence>
        {ddOrders && (
          <AdminSheet title={ddOrders.length === 1 && ddItem(ddOrders[0]).now.isSet ? "Change delivery date" : "Extend delivery date"} sub={ddOrders.length === 1 ? `${String(ddOrders[0]["Customer Name"] || "").replace(/\s*\(unconfirmed\)/i, "").trim() || "Customer"} · ${ddOrders[0]["Order ID"]}` : `${ddOrders.length} orders`} icon={<CalendarClock />} size="s" busy={ddBusy} fill guard onClose={() => !ddBusy && setDdOrders(null)}>
              <DeliveryDateSheet
                key={ddOrders.map((o) => o["Order ID"]).join()}
                items={ddOrders.map(ddItem)}
                busy={ddBusy}
                onSave={saveDeliveryDate}
                onClose={() => setDdOrders(null)}
              />
            </AdminSheet>
        )}
      </AnimatePresence>

      {/* ===== Per-order note editor ===== */}
      <AnimatePresence>
        {noteEditor && (
          <AdminSheet className="note-editor-modal" title="Order comment" icon={<MessageCircle />} size="s" dirty={noteEditor.draft !== (orderNotes[noteEditor.orderId] || "")} onClose={() => setNoteEditor(null)}>
              
              <textarea
                className="sec-mid-btn textarea note-editor-input"
                placeholder="e.g. Call before dispatch · address needs confirming · hold till 5th…"
                value={noteEditor.draft}
                autoFocus
                rows={4}
                onChange={(e) =>
                  setNoteEditor((n) => ({ ...n, draft: e.target.value }))
                }
              />
              <div className="note-editor-actions">
                {orderNotes[noteEditor.orderId] && (
                  <button
                    type="button"
                    className="sec-mid-btn note-del"
                    onClick={() => saveOrderNote(noteEditor.orderId, "")}
                  >
                    <Delete size={15} /> Remove
                  </button>
                )}
                <button
                  type="button"
                  className="pri-big-btn note-save"
                  onClick={() =>
                    saveOrderNote(noteEditor.orderId, noteEditor.draft)
                  }
                >
                  <Send size={15} /> Save comment
                </button>
              </div>
            </AdminSheet>
        )}
      </AnimatePresence>

      {/* Order-card tracking scanner — single capture fills the card's tracking
          input (saved to the order only; NOT the tracking_ids pool). */}
      <BarcodeScanner
        open={!!trackScanFor}
        single
        autoTorch
        title="Scan tracking ID"
        onClose={() => setTrackScanFor(null)}
        onDetect={(code) => {
          if (!trackScanFor) return;
          const tid = String(code || "").trim().toUpperCase();
          setTrackDrafts((p) => ({ ...p, [trackScanFor]: tid }));
          // Dispatch queue: a scan is kept on this phone (pushed at the end).
          if (dispatchIds.includes(trackScanFor)) {
            const o = orders.find((x) => x["Order ID"] === trackScanFor);
            if (o) setTimeout(() => queueParcelLocal(o, tid), 0);
          }
        }}
      />

      {/* India Post bulk — scan a barcode straight into a row's article field. */}
      <BarcodeScanner
        open={ipScanRow != null}
        single
        autoTorch
        title="Scan article barcode"
        onClose={() => setIpScanRow(null)}
        onDetect={(code) => {
          if (ipScanRow != null) updateIpRow(ipScanRow, "barcode", code);
        }}
      />

      {/* ===== Notes (chat-style, slide-up) ===== */}
      

      {/* ===== Unconfirmed orders — confirm to protect conversion (slide-up) ===== */}
      <AnimatePresence>
        {ipBulk && (
          <IpBulkSheet
            p={{
              downloadIpBulk, fillIpBarcodes, ipBulk, ipDownloading, ipFilling, ipNewFormat,
              ipPushResult, ipPushing, ipSender, ipSenderOpen, openIpImport, pushIpBulk,
              removeIpRow, saveIpSender, setIpBulk, setIpScanRow, setIpSender, setIpSenderOpen,
              toggleIpNewFormat, updateIpRow,
            }}
          />
        )}


      </AnimatePresence>

      {/* ===== Orders dated ahead (slide-up) ===== */}
      <AnimatePresence>
        {futureOpen && <FutureOrdersSheet p={{ futureOrders, getOrderDate, openEditModal, setFutureOpen }} />}
      </AnimatePresence>

      {/* ===== Merge customer orders (slide-up) ===== */}
      <AnimatePresence>
        {mergeGroup && (
          <MergeOrdersSheet
            p={{
              TRACK_STATUS_OPTIONS, computeMergedOrder, fetchOrders, getBookImage, guardCancelled,
              mergeGroup, mergeStatusDrafts, merging, patchLocalOrder, performMerge, setMergeGroup,
              setMergeStatusDrafts, updateOrderRow,
            }}
          />
        )}
      </AnimatePresence>

      {/* ===== Bulk WhatsApp send (slide-up) ===== */}
      <AnimatePresence>
        {bulkStage && (
          <BulkMessagesSheet
            p={{
              bulkAuto, bulkAwayRef, bulkBlocked, bulkOpenChat, bulkOrders, bulkSent, bulkStage,
              inApp, markTpAsked, nativeWaSendAll, noteTrack, openWhatsApp, setBulkBlocked,
              setBulkSent, setBulkStage, setTpForce, toggleBulkAuto, tpSplit, waMessages,
            }}
          />
        )}
      </AnimatePresence>

      {/* ===== New orders modal (slide-up) ===== */}
      

      {/* ===== Order detail modal (slide-up, bill-modal style) ===== */}
      <AnimatePresence>
        {detailOrder &&
          (() => {
            const order = detailOrder;
            const oid = order["Order ID"];
            return (
              <AdminSheet title={order["Customer Name"] || "Order"} sub={oid} size="l" onClose={() => setDetailOrder(null)}>
                  

                  <div
                    className="mo-od"
                  >
                    {renderOrderDetailBody(order)}
                  </div>
                </AdminSheet>
            );
          })()}
      </AnimatePresence>

      {/* Add / Edit order — same sheet pattern as the storefront's phone /
          scratch-card modal (bottom sheet on phones, centred dialog on
          desktop), with the form grouped into sections and a fixed footer. */}
      <AnimatePresence>
        {showEditModal && (
          <EditOrderSheet
            p={{
              PAY_MODES, TRACK_STATUS_OPTIONS, cleanDeliveryType, computeEditBreakdown,
              editSnapRef, editTouched, formData, handleEditOrder, handleInputChange,
              moStatusColor, orderEconomics, parseBooksList, selectedOrder, setFormData,
              setShowEditModal, showEditModal, thunderLabel,
            }}
          />
        )}
      </AnimatePresence>

      {typeof document !== "undefined" &&
        confBursts.length > 0 &&
        createPortal(
          <>
            {confBursts.map((id) => (
              <ConfettiFall key={id} once seed={id} count={34} />
            ))}
          </>,
          document.body,
        )}

      {/* Refund missing books → credit to wallet (slide-up bill modal). */}
      <AnimatePresence>
        {refundOrder && (
          <RefundBooksSheet
            p={{
              getBookImage, refundBusy, refundChecks, refundOrder, refundPrices, refundTotal,
              setRefundChecks, setRefundOrder, setRefundPrices, submitRefund,
            }}
          />
        )}
      </AnimatePresence>

      {/* Book-cover lightbox — tap a compact-card cover to enlarge it. */}
      <AnimatePresence>
        {viewerImg && (
          <motion.div
            className="mo-img-viewer"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setViewerImg(null)}
          >
            <button
              type="button"
              className="mo-img-viewer-x"
              onClick={() => setViewerImg(null)}
              aria-label="Close"
            >
              <X size={20} />
            </button>
            <motion.div
              className="mo-img-viewer-body"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              transition={{ duration: 0.22, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={viewerImg.src} alt={viewerImg.name} />
              {viewerImg.name && (
                <span className="mo-img-viewer-cap">{viewerImg.name}</span>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
