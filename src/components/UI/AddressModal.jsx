"use client";
import "./AddressModal.styles.css";
import "@/components/checkout/Checkout.styles.css";

import PlacingOrder from "@/components/UI/PlacingOrder";
import { expressFee, expressWas, isCareFeeBand } from "@/utils/cartOffers";
import GiftCardPay from "@/components/UI/GiftCardPay";
import CheckoutAddMore from "@/components/UI/CheckoutAddMore";
import CheckoutHelp from "@/components/UI/CheckoutHelp";
import { motion, AnimatePresence } from "framer-motion";
import { useEffect, useLayoutEffect, useState, useRef, useMemo, Fragment } from "react";
import { createPortal } from "react-dom";
import { readBagCoupon, saveBagCoupon } from "@/utils/bagCoupon";
import { useStore } from "@/context/StoreContext";
import { buildRecommendations } from "@/utils/recoEngine";
import { books as ALL_BOOKS } from "@/utils/book";
import LoadingButton from "./LoadingButton";
import MapPinPicker from "./MapPinPicker";
import {
  AddrTypeChips,
  AddressFields,
  AreaChips,
  LocateFirst,
  MapPinField,
  StepCard,
  appendAddrPart,
  useReverseGeoState,
} from "./AddressBits";
import {
  EMPTY_PARTS,
  addressProblem,
  cleanStreet,
  joinParts,
  parseParts,
  streetFromPin,
} from "@/utils/addressParts";
import { needsEnglish, toEnglish } from "@/utils/toEnglish";
import {
  INDIAN_STATES,
  isForeignPlace,
  isIndianState,
  mapsLinkFor,
} from "@/lib/indiaAddress";
import {
  Copy,
  Download,
  Phone,
  ShieldCheck,
  Truck,
  RefreshCw,
  Info,
  Tag,
  X,
  MapPin,
  AlertCircle,
  BadgeCheck,
  User,
  Home,
  Zap,
  Clock,
  ChevronDown,
  Package,
  CheckCircle2,
  Sparkles,
  Bookmark,
  Gift,
  PackageCheck,
  Smartphone,
  QrCode,
  Headphones,
  Loader2,
  Mail,
  Wallet,
  Check,
  MessageSquare,
  ArrowRight,
  ArrowLeft,
  ChevronRight,
  CreditCard,
  TrendingDown,
  Banknote,
  Receipt,
  CloudLightning,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { FaWhatsapp } from "react-icons/fa";
import { EVENTS } from "@/lib/trackingEvents";
import { trackFunnelEvent } from "@/lib/analytics";
import { trackPurchase, trackBeginCheckout } from "@/lib/ga";
import {
  trackOrderToGoogleForm,
  creditWalletReward,
  orderWalletReward,
  fetchOrderStatusById,
  fetchWalletBalance,
  savedOk,
  updateOrderRow,
  deliveryTypeValue,
} from "@/utils/googleFormOrder";
import { lookupPincode, cachedPincode, stripePincode } from "@/lib/pincodeLookup";
import ScratchRewardSheet from "./ScratchRewardSheet";
import CartSupportSheet from "./CartSupportSheet";
import { showToast } from "@/context/ToastContext";
import { sendOrderConfirmationEmail } from "@/utils/orderEmail";
import UpiAppLaunchRow from "./UpiAppLaunchRow";
import { UpiPayOptions } from "./UpiPayGuide";
import UpiPayToCard from "./UpiPayToCard";
import DeliveryEtaStripe from "@/components/DeliveryEtaStripe";
import { saveLastOrder } from "@/components/HomeResumeStrip";
import { trackEvent } from "@/lib/ga";
import { askNotifyPermission, copyUpiId } from "@/utils/upiApps";
import { CodLimitSheet, CodRequest } from "@/components/UI/CodApproval";
import { clearCodPending, codSignature, readCodPending, saveCodPending } from "@/utils/codPending";
import { savePendingUpi, clearPendingUpi } from "@/utils/pendingUpi";
import { rewardNote } from "@/utils/orderRewards";
import { PAYMENT_PENDING_STATUS, markPaymentPending } from "@/lib/paymentPending";
import { deliveryWindows, windowText, etaRangeFor, getDeliveryEta, fmtEtaDate, fmtEtaRange, orderEtaWindow, placedFromOrderId, toIst } from "@/lib/deliveryEta";
import { isThunderPincode, thunderCharge, thunderEta, thunderDeliveryType } from "@/lib/thunderDelivery";

// WhatsApp buttons on the UPI QR screen are hidden for now; the order page
// offers WhatsApp once a pending payment is 15+ minutes old.
const SHOW_UPI_WHATSAPP = false;
import { encodeAddonsField } from "@/utils/addonsField";

const PINCODE_DATA_KEY = "user_pincode";
// Orders at or above this value can't be placed as full Cash on Delivery.
const COD_MAX_ORDER = 1000;
// Faster / Thunder delivery are online-only (pay in full, or ₹99 now + rest at
// delivery): full Cash on Delivery always ships Standard.
const COD_FASTER_MAX_BOOKS = 0;
// UPI apps on the Payment options sheet.
const UPI_APPS = [
  { k: "Google Pay", c: "#1a73e8" },
  { k: "PhonePe", c: "#5f259f" },
  { k: "Paytm", c: "#00baf2" },
  { k: "Other UPI apps", c: "#fb8500" },
];


const CITIES = [
  "Mumbai",
  "Navi Mumbai",
  "Thane",
  "Kalyan",
  "Dombivli",
  "Virar",
  "Vasai",
  "Panvel",
  "Bhiwandi",
  "Ulhasnagar",
];

function normalizePhone(raw = "") {
  if (!raw) return "";
  let digits = String(raw).replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  if (digits.length > 10) digits = digits.slice(-10);
  return digits;
}

// Wallet: customers can apply store-credit balance at checkout, capped per
// order. Balance is read via the /api/wallet server route (by phone).
const WALLET_MAX_PER_ORDER = 399;

// Full address just needs to be longer than this (no format checks).


// "Faster checkout" reassurance label shown in every checkout step header.
// Bag → Address → Pay progress strip shown under the checkout headers.
// One fluid progress bar for the whole checkout (fills as each box is done).
function FlowBar({ pct = 0, label = "" }) {
  return (
    <div className="ck-flow" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Checkout progress">
      <span className="ck-flow-row">
        <span className="ck-flow-lbl">{label}</span>
        <span className="ck-flow-pct">{pct}%</span>
      </span>
      <span className="ck-flow-track">
        <i style={{ width: `${Math.max(3, pct)}%` }} />
      </span>
    </div>
  );
}

function SwSteps({ at = 1 }) {
  const steps = ["Bag", "Address", "Payment"];
  return (
    <div className="sw-steps" role="list" aria-label={`Checkout step ${at + 1} of 3`}>
      {steps.map((t, i) => (
        <Fragment key={t}>
          {i > 0 && (
            <span className={`sw-link${i <= at ? " full" : ""}`} aria-hidden="true">
              <i />
            </span>
          )}
          <span role="listitem" className={`sw-step ${i < at ? "done" : i === at ? "on" : "todo"}`}>
            <span className="sw-dot">{i < at ? "✓" : i + 1}</span>
            <span className="sw-name">{t}</span>
          </span>
        </Fragment>
      ))}
    </div>
  );
}

export const FastCheckout = () => (
  <span className="fc-badge">
    <Zap size={11} strokeWidth={2.6} /> Faster checkout
  </span>
);

// The shopper's number if this device knows it (logged in, or a saved draft).
function knownPhoneOnDevice() {
  try {
    const p = String(localStorage.getItem("track_orders_phone") || "").replace(/\D/g, "").slice(-10);
    if (p.length === 10) return p;
    const d = JSON.parse(localStorage.getItem("checkoutAddress") || "null");
    return String(d?.phone || "").replace(/\D/g, "").slice(-10);
  } catch {
    return "";
  }
}
const useIsoLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

// Safe packaging price for a books subtotal: free from ₹599 to ₹899, ₹29
// above ₹1000, else ₹19.
export function safePackPrice(subtotal) {
  const t = Number(subtotal) || 0;
  if (t >= 599 && t <= 899) return 0;
  if (t > 1000) return 29;
  return 19;
}
// "Safe Packaging" sheet value: "Yes · ₹19", "Yes · Free" or "No".
const safePackLabel = (on, charge) => (on ? (charge > 0 ? `Yes · ₹${charge}` : "Yes · Free") : "No");
const PACK_INFO =
  "Extra bubble wrap, corner guards and a rigid box so your books reach you without dents or bent corners. Untick for our normal packaging.";

// Reselling: on Cash on Delivery orders the parcel label collects the
// reseller's price. TheBookX keeps the order total + a 10% fee on the margin
// and sends the rest (margin − fee, plus any ₹99 advance they paid) to them.
export const RESELL_FEE_RATE = 0.1;
export function resellPayout({ finalPrice, base, codish, advance = 0 }) {
  const margin = Math.max(0, Math.round(finalPrice - base));
  const fee = codish ? Math.round(margin * RESELL_FEE_RATE) : 0;
  return {
    margin,
    fee,
    payout: codish ? margin - fee + advance : 0,
    collect: codish ? Math.round(finalPrice) : 0,
  };
}

// Sample parcel label (Swiggy-style card) so resellers see what their
// customer sees: the amount to collect (COD) or PREPAID with their price.
function ResellLabelPreview({ finalPrice, codish, name, address, city, pincode, phone }) {
  return (
    <div className="rlp" aria-label="Sample parcel label">
      <div className="rlp-top">
        <span className="rlp-brand">India Post · Speed Post</span>
        <span className="rlp-sample">Sample</span>
      </div>
      <div className={`rlp-amt${codish ? " is-cod" : " is-pre"}`}>
        {codish ? (
          <>
            <small>COD · collect</small>
            <b>₹{finalPrice}</b>
          </>
        ) : (
          <>
            <small>Prepaid · order value</small>
            <b>₹{finalPrice}</b>
          </>
        )}
      </div>
      <div className="rlp-to">
        <small>Deliver to</small>
        <b>{name || "Your customer's name"}</b>
        <span>
          {[address, city].filter(Boolean).join(", ") || "Their full address"}
          {pincode ? ` - ${pincode}` : ""}
        </span>
        <span>+91 {phone || "98XXXXXXXX"}</span>
      </div>
      <div className="rlp-bar" aria-hidden="true">
        {Array.from({ length: 34 }, (_, k) => (
          <i key={k} style={{ width: k % 3 === 0 ? 3 : k % 5 === 0 ? 2 : 1 }} />
        ))}
      </div>
      <div className="rlp-foot">
        <span>EX000000000IN</span>
        <span>No TheBookX prices on the parcel</span>
      </div>
    </div>
  );
}

// Small (i) button that opens a one-line explanation under the label.
function InfoTip({ text, label }) {
  const [on, setOn] = useState(false);
  return (
    <span className="addr-info-wrap">
      <button
        type="button"
        className={`addr-info${on ? " on" : ""}`}
        aria-label={label}
        aria-expanded={on}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOn((v) => !v);
        }}
      >
        <Info size={13} />
      </button>
      <AnimatePresence>
        {on && (
          <motion.span
            className="addr-info-pop"
            role="tooltip"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
            onClick={() => setOn(false)}
          >
            {text}
          </motion.span>
        )}
      </AnimatePresence>
    </span>
  );
}

const LOGIN_INFO =
  "Used to log in to TheBookX and to find and track your orders. Order updates come here.";
const RECV_INFO =
  "The person receiving the parcel gets the delivery call from the courier on this number.";

// Receiver number: "Same as login number" tick, or their own number.
// Used in the contact step and again in the gift wrap editor to double-check.
function ReceiverField({ same, onSame, value, onChange, onBlur, err, login, inputRef, compact, title = "Receiver number" }) {
  const ok = same ? /^[6-9]\d{9}$/.test(login) : /^[6-9]\d{9}$/.test(value);
  return (
    <div className={`addr-recv${compact ? " is-compact" : ""}`}>
      <span className="addr-recv-head">
        <label>
          {title} <span className="red">*</span>
        </label>
        <InfoTip text={RECV_INFO} label="What is the receiver number?" />
      </span>
      <span className={`dd-field dd-field-phone${same ? " is-same" : ""}`}>
        <span className="dd-prefix" aria-hidden="true">
          +91
        </span>
        <input
          ref={inputRef}
          className={`sec-mid-btn width100${err ? " error-border" : ""}`}
          placeholder={same ? "Your login number" : "Receiver's 10-digit mobile"}
          value={same ? login : value}
          readOnly={same}
          tabIndex={same ? -1 : 0}
          maxLength={15}
          inputMode="numeric"
          autoComplete="off"
          aria-invalid={!!err}
          aria-label={title}
          onChange={(e) => onChange(normalizePhone(e.target.value))}
          onBlur={onBlur}
        />
        <AnimatePresence>
          {ok && (
            <motion.span className="dd-tick" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
              <Check size={12} strokeWidth={3.5} />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      <label className="addr-recv-same">
        <input
          type="checkbox"
          checked={same}
          onChange={(e) => {
            onSame(e.target.checked);
            if (!e.target.checked) setTimeout(() => inputRef?.current?.focus(), 60);
          }}
        />
        <span className="addr-recv-box" aria-hidden="true">
          {same && <Check size={11} strokeWidth={3.5} />}
        </span>
        Same as login number
      </label>
      {err && <span className="dd-err">{err}</span>}
    </div>
  );
}

export default function AddressModal({
  open,
  autoPayStep = false, // opened from an AI/shared order link with details filled
  onClose,
  onOrderPlaced,
  proActive = false,
  finalPayable,
  totalDiscounted,
  couponDeliveryFee = 0,
  handleWhatsAppCheckout,
  handleCODCheckout,
  handleUPICheckout,
  notifyTelegram,
  standardDeliveryCharge = 0,
  fasterDeliveryCharge = 119,
  // Small orders: Faster is charged instead of Standard, not on top of it.
  fasterReplacesStandard = false,
  walletTopUp = 0,
  fasterUnavailable = false,
  totalWithStandardDelivery = 0,
  giftWrapCharge = 0,
  giftWrapSelected = false,
  cartBooks = [],
  offerDiscount = 0,
  offerLabel = "",
  unlockedOffer = null,
  onApplyOffer,
  generateViewBagLinkWithDetails,
  shortenUrl,
  codHandlingFee = 29, // NEW
  onUpsellAccept,
  // QuickReads riding on this same bill (flat add-on, no delivery/offer).
  quickReadItems = [],
  quickReadUnitPrice = 0,
  quickReadTotal = 0,
  onViewBill,
  // Lift add-on selections up so the shared Bill modal reflects them.
  onDeliveryChoiceChange,
  onGiftWrapChange,
  // Add-ons already picked in the bag — the modal opens with them.
  initialFaster = false,
  initialThunder = false,
  initialBookmarks = 0,
  onBookmarksChange,
}) {
  // Typed in any Indian script; `name` is the English-letter version that is
  // checked, shown to the courier and saved.
  const [nameTyped, setName] = useState("");
  const name = toEnglish(nameTyped);
  const [phone, setPhone] = useState("");
  // Optional alternate contact number → saved to its own "Alternate number"
  // sheet column (revealed only when the shopper taps "Add alternate number").
  const [altPhone, setAltPhone] = useState("");
  const [altModalOpen, setAltModalOpen] = useState(false);
  // Optional email → saved to the order's "Email" column (tracking + comms).
  const [email, setEmail] = useState("");
  // Optional birthday → "Date of Birth" + "Person Age" columns (birthday
  // discounts + age-group insights). Day / month / year boxes.
  const [dob, setDob] = useState({ d: "", m: "", y: "" });
  const dobDayRef = useRef(null);
  const dobMonRef = useRef(null);
  const dobYearRef = useRef(null);
  const dobInfo = useMemo(() => {
    const { d, m, y } = dob;
    if (!d && !m && !y) return { state: "empty" };
    if (!(d && m && y.length === 4)) return { state: "partial" };
    const dd = Number(d), mm = Number(m), yy = Number(y);
    const dt = new Date(yy, mm - 1, dd);
    if (dt.getFullYear() !== yy || dt.getMonth() !== mm - 1 || dt.getDate() !== dd)
      return { state: "bad", msg: "That date doesn't exist" };
    const now = new Date();
    let age = now.getFullYear() - yy;
    if (now.getMonth() < mm - 1 || (now.getMonth() === mm - 1 && now.getDate() < dd)) age -= 1;
    if (age < 5 || age > 100) return { state: "bad", msg: "Please check the year" };
    const iso = `${yy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    const label = dt.toLocaleDateString("en-IN", { day: "numeric", month: "long" });
    return { state: "ok", iso, age, label };
  }, [dob]);
  const setDobPart = (k, raw, max, nextRef) => {
    const v = String(raw || "").replace(/\D/g, "").slice(0, max);
    setDob((x) => ({ ...x, [k]: v }));
    if (v.length === max && nextRef?.current) nextRef.current.focus();
  };
  // Birthday (optional): plain DD / MM / YYYY under the address.
  const dobField = (
    <div className="dob-plain">
      <label className="dob-lbl">
        Date of birth <span>(optional)</span>
      </label>
      <div className="dob-row" role="group" aria-label="Date of birth">
        <input
          ref={dobDayRef}
          className="sec-mid-btn dob-in"
          inputMode="numeric"
          autoComplete="bday-day"
          placeholder="DD"
          aria-label="Day"
          value={dob.d}
          onChange={(e) => setDobPart("d", e.target.value, 2, dobMonRef)}
        />
        <input
          ref={dobMonRef}
          className="sec-mid-btn dob-in"
          inputMode="numeric"
          autoComplete="bday-month"
          placeholder="MM"
          aria-label="Month"
          value={dob.m}
          onChange={(e) => setDobPart("m", e.target.value, 2, dobYearRef)}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !dob.m) dobDayRef.current?.focus();
          }}
        />
        <input
          ref={dobYearRef}
          className="sec-mid-btn dob-in dob-in-y"
          inputMode="numeric"
          autoComplete="bday-year"
          placeholder="YYYY"
          aria-label="Year"
          value={dob.y}
          onChange={(e) => setDobPart("y", e.target.value, 4, null)}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !dob.y) dobMonRef.current?.focus();
          }}
        />
      </div>
      {dobInfo.state === "bad" ? (
        <span className="dd-err">{dobInfo.msg}</span>
      ) : (
        <small className="dob-note">🎂 Get a special surprise from us on your birthday.</small>
      )}
    </div>
  );
  useEffect(() => {
    if (dobInfo.state !== "ok") return;
    try {
      localStorage.setItem("checkoutDob", dobInfo.iso);
    } catch {
      /* ignore */
    }
  }, [dobInfo]);
  // Wallet balance (looked up by the phone entered below)
  const [walletBalance, setWalletBalance] = useState(0);
  const [walletChecked, setWalletChecked] = useState(false);
  const [walletChecking, setWalletChecking] = useState(false);
  const [walletError, setWalletError] = useState("");
  const [walletEnabled, setWalletEnabled] = useState(false);
  const [walletCheckedPhone, setWalletCheckedPhone] = useState("");
  const [city, setCity] = useState("");
  const [pincode, setPincode] = useState("");
  // House · street · landmark. `address` is the one English line built from
  // them, which the order, messages and labels all use.
  const [addrParts, setAddrParts] = useState(EMPTY_PARTS);
  const partsEn = {
    ...addrParts,
    house: toEnglish(addrParts.house),
    street: toEnglish(addrParts.street),
    mark: toEnglish(addrParts.mark),
  };
  const address = joinParts(partsEn);
  const setPart = (patch) => setAddrParts((p) => ({ ...p, ...patch }));
  // Apply a saved/prefilled address: strip any legacy "Pinned location: <url>"
  // token left in older saved/past-order addresses, keep the rest as visible.
  const applySavedAddress = (raw, overwrite) => {
    const s = String(raw || "");
    const clean = s
      .replace(/(?:[,\s·]*)Pinned location:\s*https?:\/\/\S+/i, "")
      .replace(/(\s*,\s*){2,}/g, ", ")
      .replace(/^[\s,·]+|[\s,·]+$/g, "")
      .trim();
    if (clean)
      setAddrParts((prev) => (overwrite || !joinParts(prev) ? { ...EMPTY_PARTS, noHouse: true, street: clean } : prev));
  };
  // Optional map pin → the shopper opens our map (MapPinPicker), drags the
  // pin onto their door, and we save a Google Maps link for those exact
  // coordinates to its own "Location URL" column for the delivery partner.
  // Never cached: a stale pin would send the courier to the wrong place.
  const [geoPos, setGeoPos] = useState(null); // { lat, lng }
  // Road / locality around the map pin (house no. is never trusted — see
  // /api/geocode POST) → offered as tap-to-add badges.
  const { res: pinAddr, loading: pinReading } = useReverseGeoState(geoPos);
  // Location-first step: skipped → the typed form.
  const [locSkipped, setLocSkipped] = useState(false);
  const [gpsPos, setGpsPos] = useState(null); // where the map opens
  // Pinned from that step → the pin fills pincode and street ("wait" → "done").
  const [pinFill, setPinFill] = useState("");
  // Localities under the pincode (India Post) → tap-to-add badges.
  const [pinAreas, setPinAreas] = useState([]);
  // Home / Office / Other → "Address Type" column (optional).
  const [addrType, setAddrType] = useState("");
  // Returning shopper: "loading" (skeleton while their details load) →
  // "form" (the step cards, all folded when everything is already known).
  const [returning, setReturning] = useState("form");
  const [prefillDone, setPrefillDone] = useState(false);
  const prefillPromiseRef = useRef(null);
  // Keyboard "Next" order: pincode → address → name → phone → email.
  const pinInputRef = useRef(null);
  const houseRef = useRef(null);
  const streetRef = useRef(null);
  const markRef = useRef(null);
  const nameInputRef = useRef(null);
  const phoneInputRef = useRef(null);
  const recvInputRef = useRef(null);
  const emailInputRef = useRef(null);
  const goNext = (e, nextRef) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent?.isComposing) return;
    e.preventDefault();
    const el = nextRef?.current;
    if (el) el.focus();
    else e.currentTarget.blur(); // last box → close the keyboard
  };
  // Append a locality / road to the typed address (skips one already there).
  const addAddrPart = (part) => {
    const p = String(part || "").trim();
    if (!p) return;
    setPart({ street: appendAddrPart(addrParts.street, p) });
    requestAnimationFrame(() => houseRef.current?.focus());
  };
  const [mapPickOpen, setMapPickOpen] = useState(false);
  const geoUrl = mapsLinkFor(geoPos);
  const [district, setDistrict] = useState("");
  const [area, setArea] = useState("");
  const [state, setState] = useState("");
  // True when the State was auto-filled from the pincode lookup → locked. When
  // the lookup can't determine it, this stays false so the shopper can type it.
  const [stateAutoFilled, setStateAutoFilled] = useState(false);
  const [fasterDelivery, setFasterDelivery] = useState(false);
  // Thunder (24/48 Speed Post, metro pincodes only) is the faster speed with
  // its own price: on only while fasterDelivery is on too.
  const [thunderPick, setThunderPick] = useState(false);
  const [fasterTip, setFasterTip] = useState(false); // "What's Faster delivery?"
  const [thunderTip, setThunderTip] = useState(false); // "What's Thunder delivery?"
  const [billItemsOpen, setBillItemsOpen] = useState(false); // book summary accordion
  const [isValidPincode, setIsValidPincode] = useState(true);
  const [isFetchingLocation, setIsFetchingLocation] = useState(false);
  const [locEditing, setLocEditing] = useState(false);
  const [pincodeError, setPincodeError] = useState("");
  // Delivery windows depend on the region (fast lane vs rest of India).
  const dWin = deliveryWindows({ state, city, district, pincode });
  const fasterDays = windowText(dWin.faster);
  // Thunder: only for metro pincodes covered by India Post 24/48 Speed Post.
  const thunderOk = isThunderPincode(pincode);
  const thunderOn = fasterDelivery && thunderPick && thunderOk;
  const tEta = thunderEta();
  const thunderDeliveryCharge = thunderCharge(standardDeliveryCharge, cartBooks);
  const activeFasterCharge = thunderOn ? thunderDeliveryCharge : fasterDeliveryCharge;
  const fasterOnly = fasterReplacesStandard && !thunderOn; // when Faster is the pick
  const standardDays = windowText(dWin.standard);
  const [showContactFields, setShowContactFields] = useState(false);
  const [showFasterDeliveryModal, setShowFasterDeliveryModal] = useState(false);
  // Delivery-speed step shown after "Choose payment method" (replaces the inline
  // speed card in the address step).
  const [showSpeedModal, setShowSpeedModal] = useState(false);
  // Full-page payment selection sheet (UPI / COD / WhatsApp + coins toggle).
  const [showPaySelect, setShowPaySelect] = useState(false);
  // One-page checkout: the add-ons / delivery / payment part shows inline
  // once the address and contact are done, and stays for this opening.
  const [payShown, setPayShown] = useState(false);
  const [payStarted, setPayStarted] = useState(false);
  const payBlockRef = useRef(null);
  // Safe packaging: off until the payment screen first opens, then ticked by
  // default. Once the shopper changes it, their choice stays.
  const [packOn, setPackOn] = useState(false);
  const packTouchedRef = useRef(false);
  useEffect(() => {
    if (showPaySelect && !packTouchedRef.current) setPackOn(true);
  }, [showPaySelect]);
  // "Order on WhatsApp" tip on the payment step — only while the WhatsApp
  // icon is hovered / focused (never pops up on its own).
  const [payWaHint, setPayWaHint] = useState(false);
  const payTappedRef = useRef(false);
  useEffect(() => {
    if (!showPaySelect) setPayWaHint(false);
  }, [showPaySelect]);
  // Which UPI app the shopper picked (Paytm / PhonePe / Google Pay / Other) —
  // used to show an "Open <app> app" button on the QR screen.
  const [chosenUpiApp, setChosenUpiApp] = useState("");
  // Address review + confirm sheet — shown after "Choose payment method".
  // A 3-second review lock keeps the confirm button disabled so the shopper
  // actually checks their details before continuing.
  const [addrConfirmOpen, setAddrConfirmOpen] = useState(false);
  const [addrConfirmReady, setAddrConfirmReady] = useState(false);
  const [addrConfirmCount, setAddrConfirmCount] = useState(3);
  const addrConfirmTimer = useRef(null);
  const addrConfirmTick = useRef(null);
  const openAddrConfirm = () => {
    setAddrConfirmReady(false);
    setAddrConfirmCount(3);
    setAddrConfirmOpen(true);
    if (addrConfirmTimer.current) clearTimeout(addrConfirmTimer.current);
    if (addrConfirmTick.current) clearInterval(addrConfirmTick.current);
    addrConfirmTick.current = setInterval(() => {
      setAddrConfirmCount((c) => {
        if (c <= 1) {
          clearInterval(addrConfirmTick.current);
          return 0;
        }
        return c - 1;
      });
    }, 1000);
    addrConfirmTimer.current = setTimeout(() => setAddrConfirmReady(true), 3000);
  };
  const closeAddrConfirm = () => {
    if (addrConfirmTimer.current) clearTimeout(addrConfirmTimer.current);
    if (addrConfirmTick.current) clearInterval(addrConfirmTick.current);
    setAddrConfirmOpen(false);
  };
  // Pro-membership add-on — default ON for non-members; adds ₹99 to the bill and
  // registers a pending membership when the order is placed.
  // Coupons — slide-up list + code entry; applied coupon discounts the order.
  const [showCouponSheet, setShowCouponSheet] = useState(false);
  // Lets the shopper decline (un-opt) the automatic cart-reward discount.
  const [offerOptedOut, setOfferOptedOut] = useState(false);
  const [coupons, setCoupons] = useState([]);
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponCode, setCouponCode] = useState("");
  const [couponApplying, setCouponApplying] = useState(false);
  const [couponErr, setCouponErr] = useState(""); // inline error on the coupon page
  const [appliedCoupon, setAppliedCoupon] = useState(null); // {code,title,discount}
  const couponRedeemedRef = useRef(false);
  // Which method is currently highlighted on the "Choose payment method" sheet.
  // Defaults to none — the shopper must pick, then confirm with the button below.
  const [paySel, setPaySel] = useState("ADV"); // "Pay in two parts" by default
  // Default payment choice when the payment step opens: Pay in two parts (₹99
  // now + rest at delivery) — it beats plain COD on AOV and cancellations.
  // Falls back to full online when the whole bill is ₹99 or less.
  const defaultPaySel = () => (upiTotalForFlow > codAdvanceAmount ? "ADV" : "UPI");
  // Books in the order (by quantity). Faster delivery works with Cash on
  // Delivery only on small orders (1–2 books); bigger COD orders ship Standard.
  const codBookCount = cartBooks.reduce((n, b) => n + (Number(b?.qty ?? b?.quantity) || 1), 0);
  const codFasterOk = codBookCount <= COD_FASTER_MAX_BOOKS;
  const codFaster = fasterDelivery && codFasterOk;
  // Faster + COD on a 3+ book order → flip back to Pay Online.
  useEffect(() => {
    if (fasterDelivery && paySel === "COD" && !codFasterOk) setPaySel("UPI");
  }, [fasterDelivery, paySel, codFasterOk]);
  // Which delivery speed is highlighted in the chooser (tap to select).
  const [deliverySel, setDeliverySel] = useState("standard");
  const [tempPaymentMethod, setTempPaymentMethod] = useState(null);
  // ₹99-advance COD flow: pay ₹99 online now via the UPI QR, rest at delivery.
  const [advanceMode, setAdvanceMode] = useState(false);
  // Reselling: shopper adds a margin; their preferred final price is saved to
  // the Order Comment column (printed on the invoice). Order total is unchanged.
  const [resellOpen, setResellOpen] = useState(false);
  const [resellOn, setResellOn] = useState(false);
  const [resellFinal, setResellFinal] = useState("");
  const [resellNote, setResellNote] = useState("");
  const [resellPrice, setResellPrice] = useState(0); // saved final price (0 = off)
  const [resellPreview, setResellPreview] = useState(false);
  const [addressFormStartTime, setAddressFormStartTime] = useState(null);
  // Tracks the last logged-in phone we prefilled from, so we re-prefill when a
  // shopper logs in as a different number but don't clobber active editing.
  const loginPrefillRef = useRef("");

  // ── Upsell: "The Art of Clarity" add-on before payment ──
  const ART_ID = "bk-002";
  const { cart, addToCart, clearCart } = useStore();
  // Checkout recommendations: ranked by similarity to the bag (₹1 books and
  // out-of-stock excluded). Recomputed only when the bag's books change.
  const cartIdsKey = cart.map((i) => i.id).join(",");
  const checkoutRecos = useMemo(
    () => {
      if (!cartIdsKey) return [];
      const seen = new Set();
      return buildRecommendations(cartIdsKey.split(",")).filter((b) => {
        if (b.discountedPrice === 1 || !b.image || seen.has(b.id)) return false;
        seen.add(b.id);
        return true;
      });
    },
    [cartIdsKey],
  );
  const artBook = ALL_BOOKS.find((b) => b.id === ART_ID);
  const hasArtInCart = (cart || []).some((i) => i.id === ART_ID);
  const [showUpsell, setShowUpsell] = useState(false);
  const [pendingMethod, setPendingMethod] = useState(null);

  const [showUPIPayment, setShowUPIPayment] = useState(false);
  const [showCODSuccess, setShowCODSuccess] = useState(false);
  // Real order id of the just-placed confirmed order (for the success modal's
  // note + faster-delivery upgrade writes).
  const [placedOrderId, setPlacedOrderId] = useState("");
  const [supportOpen, setSupportOpen] = useState(false); // "Need support?" sheet
  const [successPayment, setSuccessPayment] = useState("COD");
  // "Pay online" method chooser (UPI apps + Cards/gift-card for overseas users)
  const [showPayMethod, setShowPayMethod] = useState(false);
  const [payMethodStage, setPayMethodStage] = useState("choose"); // choose|giftcard
  // Payment options: preferred UPI app (remembered) and the picked one.
  const [prefUpi, setPrefUpi] = useState("Google Pay");
  const [selUpi, setSelUpi] = useState("");
  // One selection across "Preferred" and "Any UPI app" (starts on preferred).
  const activeUpi = selUpi || prefUpi;
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const p = localStorage.getItem("tbx_pref_upi");
        if (p && UPI_APPS.some((a) => a.k === p)) setPrefUpi(p);
      } catch {
        /* ignore */
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);
  const [giftMethod, setGiftMethod] = useState(""); // selected card/voucher label
  const [giftCode, setGiftCode] = useState("");
  const [successPaymentLabel, setSuccessPaymentLabel] = useState("");
  const [showCODFeeModal, setShowCODFeeModal] = useState(false); // NEW
  // COD review+confirm sheet — the order is written as "(unconfirmed)" when it
  // opens, then flipped to Processing only when the shopper confirms here.
  const [showCodConfirm, setShowCodConfirm] = useState(false);
  // "Cash on Delivery ships Standard" sheet when COD is picked with Faster /
  // Thunder on: "select" (payment card) or "place" (from the UPI QR screen).
  const [codSwitch, setCodSwitch] = useState(null);
  const codPlaceRef = useRef(false);
  // COD above the limit: "limit" (offer ₹99 now) → "check" (bill) → "wait" for
  // the team's approval → placed, or "no". See components/UI/CodApproval.
  const [codAsk, setCodAsk] = useState("");
  const [codAskOid, setCodAskOid] = useState("");
  const codAskBefore = useRef(null); // speed + gift wrap to put back if they pay online
  // Gift wrap is prepaid-only: picking full COD with gift wrap on opens a
  // sheet ("select" = from the payment cards, "place" = from the UPI screen).
  const [giftCod, setGiftCod] = useState(null);
  const giftCodPlaceRef = useRef(false);
  const codConfirmRef = useRef({ oid: "", isFaster: false });
  const [qrUnlocked, setQrUnlocked] = useState(false);
  const [upiCopied, setUpiCopied] = useState(false);

  const [verifyTimer, setVerifyTimer] = useState(30);
  const [canVerify, setCanVerify] = useState(false);
  // UPI confirmation flow:
  // "await" — QR revealed, waiting for the shopper to tap Verify
  // "verifying" — 30s auto-check, polling the sheet every 10s
  // "timeout" — no confirmation in 30s; offer a WhatsApp verify fallback
  const [upiPhase, setUpiPhase] = useState("await");
  const [verifyCountdown, setVerifyCountdown] = useState(30);
  // Desktop (no UPI app on this device): no "Open app" button and no
  // auto-started countdown; the timer starts when they tap "I've paid".
  const [upiDesk, setUpiDesk] = useState(false);
  const upiDeskTimedRef = useRef(false);
  const [upiOrderRef, setUpiOrderRef] = useState("");
  const upiPollRef = useRef({ poll: null, tick: null });
  // Once the shopper taps "Check again"/"I've paid", we optimistically flip
  // their order to Processing so they see it's confirmed (no WhatsApp bounce,
  // no fear of a lost payment). Guarded so we only write once.
  const [upiReassured, setUpiReassured] = useState(false);
  const processingMarkedRef = useRef(false);

  // "Verify status" — a single manual check (loader in the button). It NEVER
  // places/auto-verifies the order: it only reflects what our team has already
  // confirmed on the sheet. If still pending, we just tell the shopper.
  const handleVerifyStatus = async () => {
    if (upiPhase === "rechecking") return;
    // Poll the sheet for ~30s with a live countdown shown INSIDE the button.
    // The WhatsApp verify button stays visible & clickable the whole time. The
    // moment our team confirms (removes the "(unconfirmed)" tag) → success.
    clearUpiTimers();
    setVerifyCountdown(30);
    setUpiPhase("rechecking");
    const check = async () => {
      try {
        if (upiOrderRef) {
          const r = await fetchOrderStatusById(upiOrderRef);
          // Admin tapped Passed → success. Admin tapped Failed → show the
          // failed screen (don't keep polling). Otherwise stay pending.
          if (r?.confirmed) {
            finalizeUPISuccess();
            return true;
          }
          if (r?.failed) {
            triggerUpiFailed();
            return true;
          }
        }
      } catch {}
      return false;
    };
    const tick = setInterval(() => {
      setVerifyCountdown((p) => (p <= 1 ? 0 : p - 1));
    }, 1000);
    const poll = setInterval(check, 5000);
    const to = setTimeout(() => {
      clearUpiTimers();
      setUpiPhase((ph) => (ph === "rechecking" ? "ready" : ph));
      showToast(
        "Still not confirmed — our team will verify your payment shortly.",
        "info",
      );
    }, 30500);
    upiPollRef.current = { poll, tick, to };
    check(); // immediate first check
  };

  const [giftWrap, setGiftWrap] = useState(giftWrapSelected);
  // The modal stays mounted, so keep the internal gift-wrap flag in sync with
  // the bag's selection — otherwise the +₹25 never reflects in the totals.
  useEffect(() => {
    setGiftWrap(giftWrapSelected);
  }, [giftWrapSelected]);

  // Optional gift-wrap message — shown when gift wrap is on, saved to the order
  // (Gift Wrap column) and surfaced on the order details page.
  const [giftMessage, setGiftMessage] = useState("");
  // Receiver number: who the courier calls. "Same as login number" by default;
  // untick to give the receiver's own number. Saved to "Receiver Number".
  const [recvSame, setRecvSame] = useState(true);
  const [recvPhone, setRecvPhone] = useState("");
  const [giftMsgOpen, setGiftMsgOpen] = useState(false);
  // Clear the message if gift wrap is turned off.
  useEffect(() => {
    if (!giftWrap) {
      setGiftMessage("");
      setGiftMsgOpen(false);
    }
  }, [giftWrap]);

  // Keep the parent (and the shared Bill modal) in sync with add-on choices.
  // Only while open: the modal is always mounted, and its defaults must not
  // overwrite what the shopper picked in the bag.
  useEffect(() => {
    if (open && onDeliveryChoiceChange) onDeliveryChoiceChange(fasterDelivery, thunderOn);
  }, [open, fasterDelivery, thunderOn, onDeliveryChoiceChange]);
  useEffect(() => {
    if (onGiftWrapChange) onGiftWrapChange(giftWrap);
  }, [giftWrap, onGiftWrapChange]);

  // Bookmark add-on: one free bookmark on every order, then ₹5 each.
  //   below ₹500  → 2 free · ₹500–999 → 3 free · ₹1000+ → 4 free
  const [bookmarkQty, setBookmarkQty] = useState(0);
  const BOOKMARK_UNIT = 5;
  // Open with the bag's add-on choices (bookmarks + delivery speed).
  useEffect(() => {
    if (!open) return;
    setBookmarkQty(Math.max(0, Math.min(10, Number(initialBookmarks) || 0)));
    setFasterDelivery(!!initialFaster);
    setThunderPick(!!initialThunder);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  useEffect(() => {
    if (open && onBookmarksChange) onBookmarksChange(bookmarkQty);
  }, [open, bookmarkQty, onBookmarksChange]);
  // Switching to Cash on Delivery caps bookmarks at 1 — trim any extra.
  useEffect(() => {
    const cap = paySel === "COD" ? 1 : 2;
    setBookmarkQty((q) => (q > cap ? cap : q));
  }, [paySel]);

  const UPI_ID = "7977960242-1@okbizaxis";
  const formCompletedSentRef = useRef(false);

  useEffect(() => {
    if (open) {
      trackFunnelEvent(EVENTS.ADDRESS_MODAL_OPENED, {
        cart_total: finalPayable,
        has_gift_wrap: giftWrapSelected,
      });
      setAddressFormStartTime(Date.now());
      formCompletedSentRef.current = false;
      try {
        trackBeginCheckout(
          cartBooks.map((b) => ({ ...b, qty: b.qty || b.quantity || 1 })),
          finalPayable,
        );
      } catch (_) {}
    }
  }, [open]);

  useEffect(() => {
    if (
      showContactFields &&
      name &&
      phone.length === 10 &&
      address &&
      city &&
      pincode &&
      !formCompletedSentRef.current
    ) {
      formCompletedSentRef.current = true;
      const timeSpent = addressFormStartTime
        ? Math.round((Date.now() - addressFormStartTime) / 1000)
        : null;
      trackFunnelEvent(EVENTS.ADDRESS_FORM_COMPLETED, {
        has_name: !!name,
        has_phone: !!phone,
        has_address: !!address,
        has_city: !!city,
        time_to_complete_seconds: timeSpent,
      });
    }
  }, [showContactFields, name, phone, address, city, pincode]);

  useEffect(() => {
    if (open) {
      // No pincode yet → use the one entered in the navbar delivery stripe.
      const fromStripe = stripePincode();
      if (fromStripe && !pincode && !localStorage.getItem(PINCODE_DATA_KEY)) {
        let draftPin = "";
        try {
          draftPin = JSON.parse(localStorage.getItem("checkoutAddress") || "null")?.pincode || "";
        } catch {
          /* ignore */
        }
        if (!draftPin) setPincode(fromStripe);
      }
      const savedPincodeData = localStorage.getItem(PINCODE_DATA_KEY);
      if (savedPincodeData) {
        try {
          const parsedData = JSON.parse(savedPincodeData);
          if (parsedData.pincode && !pincode) {
            trackFunnelEvent(EVENTS.PINCODE_AUTO_POPULATED, {
              pincode: parsedData.pincode,
              source: "localStorage",
            });
            setPincode(parsedData.pincode);
          }
          // City / state are never taken from saved data — they always come
          // fresh from the pincode lookup (see the open-time refresh below).
        } catch (error) {
          console.error("Error loading saved pincode data:", error);
        }
      }
    }
  }, [open]);

  const handlePincodeChange = (e) => {
    const newPincode = e.target.value.replace(/\D/g, "");
    if (newPincode.length === 6 && pincode.length !== 6) {
      trackFunnelEvent(EVENTS.PINCODE_MANUAL_ENTRY, { pincode: newPincode });
    }
    if (newPincode !== pincode) setLocEditing(false);
    setPincode(newPincode);
  };

  const handlePhoneChange = (e) => {
    setPhone(normalizePhone(e.target.value));
  };

  const handlePhonePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData("text");
    setPhone(normalizePhone(pasted));
  };

  const isCartBelow399 = totalDiscounted < 399;

  // Look up wallet balance from the orders sheet for the entered phone.
  const checkWallet = async (digits) => {
    setWalletChecking(true);
    setWalletError("");
    try {
      // Reads the sheet server-side and returns only this phone's balance.
      const bal = await fetchWalletBalance(digits);
      setWalletBalance(bal);
      setWalletChecked(true);
      setWalletCheckedPhone(digits);
      setWalletEnabled(false); // coins off by default; user opts in at payment
    } catch (e) {
      console.error("Wallet check failed:", e);
      setWalletBalance(0);
    } finally {
      setWalletChecking(false);
    }
  };

  // Auto-search the wallet the moment a valid 10-digit number is entered.
  useEffect(() => {
    const digits = phone.replace(/\D/g, "");
    if (digits.length === 10 && digits !== walletCheckedPhone) {
      checkWallet(digits);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phone]);

  // Order placed → snapshot the order and hand it straight to the interactive
  // success card (which shows its own animated tick). No separate splash.
  // Called DIRECTLY (synchronously) from each success point so it always runs.
  const successHandedRef = useRef(false);
  // What the success card shows for this order
  const orderCtx = (oid, pay, pending) => ({
    orderId: oid,
    phone: String(phone || "").replace(/\D/g, "").slice(-10),
    name,
    // What they gave at checkout — the success card asks for any missing.
    email: String(email || "").trim(),
    altPhone: String(altPhone || "").replace(/\D/g, "").slice(-10),
    address: { address, city, state, pincode },
    books: (cartBooks || []).map((b) => ({
      id: b.id,
      name: b.name,
      image: b.image,
      qty: b.qty || 1,
      price: b.discountedPrice,
    })),
    baseTotal:
      pay === "COD"
        ? codTotalWithFee
        : pay === "ADV"
          ? advanceOrderTotal
          : upiTotalForFlow,
    faster: fasterDelivery,
    bookmarkQty,
    freeBookmarks,
    // Payment not verified yet: the success card shows its "Order placed ·
    // processing in a few minutes" variant (no second loader).
    pending,
  });
  const finishToSuccess = (oidArg, payment, { pending = false } = {}) => {
    if (successHandedRef.current) return;
    successHandedRef.current = true;
    clearPendingUpi(); // order handed off: nothing to resume after a reload
    clearCodPending();
    const digits = String(phone || "").replace(/\D/g, "").slice(-10);
    const oid = oidArg || placedOrderId || upiOrderRef || "";
    const pay = payment || paySel || "COD";
    const ctx = orderCtx(oid, pay, pending);
    // NOTE: do NOT clear the cart here — the bag early-returns an empty-bag view
    // when the cart is empty, which would unmount the success card before it can
    // show. The bag clears the cart when the success modal is dismissed instead.
    try {
      if (digits.length === 10)
        localStorage.setItem("track_orders_phone", digits);
    } catch {}
    // Remember the order on this device for the homepage "Track" strip.
    if (oid) {
      saveLastOrder({
        orderId: oid,
        phone: digits,
        pending,
        books: ctx.books.map((b) => ({
          name: b.name,
          qty: b.qty || 1,
          cover: typeof b.image === "string" ? b.image : b.image?.src || "",
        })),
      });
    }
    // Order-confirmation email (with the full bill breakdown) — only when the
    // shopper entered a valid email. Fire-and-forget so it never blocks success.
    try {
      const em = String(email || "").trim();
      // No confirmation email while the payment is still being verified.
      if (!pending && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em)) {
        const isCODish = pay === "COD" || pay === "ADV";
        const advAmt = pay === "ADV" ? codAdvanceAmount : 0;
        const grand = ctx.baseTotal;
        const deliv = getDeliveryCharge(fasterDelivery);
        const gw = giftWrap || giftWrapSelected ? giftWrapCharge : 0;
        const mrp = (cartBooks || []).reduce(
          (s, b) =>
            s +
            Number(b.originalPrice || b.price || b.discountedPrice || 0) *
              (b.qty || 1),
          0,
        );
        sendOrderConfirmationEmail({
          to: em,
          order: {
            orderId: oid,
            name,
            items: (cartBooks || []).map((b) => ({
              name: b.name,
              qty: b.qty || 1,
              price: (b.discountedPrice || b.price || 0) * (b.qty || 1),
            })),
            isCOD: isCODish,
            paymentType:
              pay === "COD"
                ? "Cash on Delivery"
                : pay === "ADV"
                  ? "COD · ₹99 advance"
                  : "UPI",
            phone: digits,
            altPhone: altPhone || "",
            address: { line: address, city, state, pincode },
            delivery: { text: etaTextFor(fasterDelivery) },
            orderUrl:
              digits.length === 10
                ? `https://thebookx.in/profile/${digits}/orders/${encodeURIComponent(oid)}`
                : "",
            bill: {
              mrp,
              itemDiscount: Math.max(0, mrp - totalDiscounted),
              subtotal: totalDiscounted,
              delivery: deliv,
              giftWrap: gw,
              bookmarks: bookmarkCharge,
              packaging: packCharge,
              quickReads: qrAddOn,
              walletTopUp: topUp,
              offerDiscount: activeOfferDiscount,
              couponDiscount: appliedCoupon ? couponDiscount : 0,
              wallet: walletApplied,
              codFee: pay === "COD" ? codFeeAmount : 0,
              grand,
              advanceAmount: advAmt,
              payOnDelivery: isCODish ? Math.max(0, grand - advAmt) : 0,
            },
          },
        });
      }
    } catch (_) {}
    setShowCODSuccess(false);
    if (onOrderPlaced) onOrderPlaced(ctx);
    if (onClose) onClose();
  };

  // Prefill the checkout from a logged-in shopper's past orders (same orders
  // sheet as the wallet): their newest row with a complete address,
  // and fill name / address / city / pincode. When `overwrite` is true we
  // replace existing values (used when loading a logged-in user's profile);
  // otherwise we only fill blanks.
  const prefillFromOrders = async (digits, overwrite = false) => {
    try {
      // Server route returns only this phone's own order rows.
      const res = await fetch(
        `/api/orders?phone=${encodeURIComponent(digits.slice(-10))}`,
      );
      const json = await res.json();
      const matches = Array.isArray(json.orders) ? json.orders : [];
      if (!matches.length) return;
      // Newest order with a complete address, else just the newest one.
      const recent = [...matches].reverse();
      const first =
        recent.find(
          (o) =>
            String(o["Pincode"] ?? "").trim() &&
            !addressProblem(parseParts(o["Address"]), { city: String(o["City"] ?? "") }),
        ) ||
        recent.find((o) => String(o["Address"] ?? "").trim()) ||
        recent[0];
      const nm = String(first["Customer Name"] ?? "")
        .replace(/\(.*?\)/g, "")
        .trim();
      const addr = String(first["Address"] ?? "").trim();
      const pin = String(first["Pincode"] ?? "")
        .replace(/\D/g, "")
        .slice(0, 6);
      const put = (setter, val) => {
        if (!val) return;
        setter((prev) => (overwrite ? val : prev || val));
      };
      put(setName, nm);
      applySavedAddress(addr, overwrite);
      // City / state come fresh from this pincode's lookup, not the old row.
      if (pin) put(setPincode, pin);
    } catch (e) {
      console.error("Prefill from orders failed:", e);
    }
  };

  // When a shopper has "logged in" via their number (track_orders_phone saved on
  // the profile/track page), reuse it at checkout: whenever the modal opens and
  // the form isn't already showing that number, load it — set the phone (which
  // triggers the wallet lookup) and pull their first past order to prefill the
  // address. Keyed on the phone so a fresh login after logout re-prefills, but a
  // shopper actively editing their own logged-in number is left untouched.
  useEffect(() => {
    if (!open) return;
    let loginPhone = "";
    try {
      loginPhone = normalizePhone(
        localStorage.getItem("track_orders_phone") || "",
      );
    } catch (_) {}
    if (loginPhone.length !== 10) return;
    const current = phone.replace(/\D/g, "");
    if (current === loginPhone || loginPrefillRef.current === loginPhone)
      return;
    loginPrefillRef.current = loginPhone;
    setPhone(loginPhone); // drives the wallet lookup + marks this profile loaded
    // overwrite with their profile address
    prefillPromiseRef.current = prefillFromOrders(loginPhone, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Returning shopper (number known on this device): show a skeleton while
  // their details load, then one "Deliver to" card to confirm. Anyone else —
  // or if loading stalls — gets the normal form. Layout effect: decided before
  // the first paint, so the full form never flashes in first.
  useIsoLayoutEffect(() => {
    if (!open) return;
    if (knownPhoneOnDevice().length === 10) {
      setReturning("loading");
      setPrefillDone(false);
    } else {
      setReturning("form");
    }
  }, [open]);
  // Wait for the profile prefill started above (normal effect → runs after
  // the login effect has set prefillPromiseRef), capped so it never hangs.
  useEffect(() => {
    if (!open || knownPhoneOnDevice().length !== 10) return undefined;
    let dead = false;
    Promise.race([
      Promise.resolve(prefillPromiseRef.current),
      new Promise((r) => setTimeout(r, 5000)),
    ]).finally(() => {
      if (!dead) setPrefillDone(true);
    });
    const giveUp = setTimeout(() => {
      if (!dead) setReturning((r) => (r === "loading" ? "form" : r));
    }, 8000);
    return () => {
      dead = true;
      clearTimeout(giveUp);
    };
  }, [open]);

  // How much wallet (coins) can be applied to THIS order, by order value:
  // ₹151–300 up to ₹15
  // ₹300–500 up to ₹30
  // > ₹500 full available balance
  // (always capped by the actual balance and the goods total.)
  // Special coupon: "100% Use of wallet" unlocks the FULL wallet balance (the
  // normal cap is 50% for balances above ₹100). Detected by its title/code so
  // it never acts as an order discount — it only lifts the wallet cap.
  const isWalletCoupon =
    !!appliedCoupon &&
    (/wallet/i.test(appliedCoupon.title || "") ||
      /full\s*use/i.test(appliedCoupon.code || ""));

  // Coins redemption: if the wallet balance is above ₹100 they can redeem up
  // to 50% of it; ₹100 or below can be used in full. The wallet coupon lifts
  // this to 100% of the balance.
  // A coupon and the automatic cart-offer are MUTUALLY EXCLUSIVE — only one
  // discount applies. When a (non-wallet) coupon is active we undo the cart
  // offer so the coupon replaces it; the coupon then applies on the pre-offer
  // bill. `basePayable` is the item bill before whichever discount is active.
  // Active unless replaced by a (non-wallet) coupon OR the shopper opted out.
  const offerActive = (!appliedCoupon || isWalletCoupon) && !offerOptedOut;
  const activeOfferDiscount = offerActive ? offerDiscount : 0;
  const basePayable = offerActive ? finalPayable : finalPayable + offerDiscount;

  const walletCapForOrder = isWalletCoupon
    ? walletBalance
    : walletBalance > 100
      ? Math.floor(walletBalance * 0.5)
      : walletBalance;
  const maxWalletUsable = Math.min(
    walletBalance,
    walletCapForOrder,
    Math.max(0, basePayable),
  );
  const walletApplied =
    walletEnabled && walletBalance > 0 ? maxWalletUsable : 0;
  // QuickReads add-on rides on the same bill (flat, no delivery/offer applied).
  const qrAddOn = quickReadTotal || 0;
  // Pro-membership add-on removed — no longer offered, so it never bills. Totals
  // now match the bag exactly (no hidden +₹99).
  const proAddonCharge = 0;

  // Coupon applies to the ENTIRE pre-coupon bill (items after offer + QuickReads
  // + Pro add-on + delivery + gift/bookmark add-ons), not just the item subtotal.
  // Computed from the coupon's rule each render (so it's exactly 10% of the bill).
  const _netNoCoupon = Math.max(0, basePayable) + qrAddOn + proAddonCharge;
  const _proFreeDeliv = proActive && _netNoCoupon > 400;
  const _delivForCoupon = _proFreeDeliv
    ? 0
    : fasterDelivery
      ? fasterDeliveryCharge
      : standardDeliveryCharge;
  const _bmFreeForCoupon =
    1 /* one free bookmark per order; extras ₹5 */;
  const _addOnsForCoupon =
    (giftWrap ? giftWrapCharge : 0) +
    Math.max(0, bookmarkQty - _bmFreeForCoupon) * BOOKMARK_UNIT;
  const couponBaseTotal =
    _netNoCoupon + _delivForCoupon + _addOnsForCoupon;
  // Coupon picked in the bag (WELCOME10 popup) → applied here too, as long as
  // the order still meets its minimum.
  useEffect(() => {
    if (!open || appliedCoupon) return;
    const c = readBagCoupon();
    // Only when it meets the minimum AND beats the cart offer it replaces
    // (same rule the bag shows).
    const est =
      c && c.type === "percent"
        ? Math.min(Math.round(((finalPayable + (offerDiscount || 0) + (standardDeliveryCharge || 0)) * (c.value || 0)) / 100), c.maxDiscount > 0 ? c.maxDiscount : Infinity)
        : Number(c?.value) || 0;
    if (c && !(c.minOrder > 0 && finalPayable < c.minOrder) && est - couponDeliveryFee > (offerDiscount || 0)) {
      setAppliedCoupon(c);
      couponRedeemedRef.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, finalPayable, offerDiscount, standardDeliveryCharge, couponDeliveryFee]);

  const couponDiscount = (() => {
    if (!appliedCoupon) return 0;
    // Wallet-unlock coupon isn't a price discount — it only lifts the cap.
    if (isWalletCoupon) return 0;
    const base = Math.max(0, couponBaseTotal);
    let d =
      appliedCoupon.type === "flat"
        ? Math.min(appliedCoupon.value || 0, base)
        : Math.round((base * (appliedCoupon.value || 0)) / 100);
    if (appliedCoupon.type === "percent" && appliedCoupon.maxDiscount > 0)
      d = Math.min(d, appliedCoupon.maxDiscount);
    return Math.max(0, Math.min(d, base));
  })();

  const netPayable =
    Math.max(0, basePayable - walletApplied - couponDiscount) +
    qrAddOn +
    proAddonCharge;

  // Applying the wallet-unlock coupon turns the wallet on automatically so the
  // full balance is deducted and only the remainder shows as payable.
  useEffect(() => {
    if (isWalletCoupon && walletBalance > 0) setWalletEnabled(true);
  }, [isWalletCoupon, walletBalance]);

  // ── Coupons ──────────────────────────────────────────────────────────────
  const loadCoupons = async () => {
    setCouponLoading(true);
    try {
      const res = await fetch(
        `/api/coupons?cartValue=${Math.round(finalPayable)}`,
      );
      const json = await res.json();
      setCoupons(Array.isArray(json.coupons) ? json.coupons : []);
    } catch {
      setCoupons([]);
    } finally {
      setCouponLoading(false);
    }
  };
  const openCouponSheet = () => {
    setCouponErr("");
    setShowCouponSheet(true);
    loadCoupons();
  };
  const applyCoupon = async (rawCode) => {
    const code = String(rawCode || "").trim().toUpperCase();
    if (!code || couponApplying) return;
    setCouponApplying(true);
    setCouponErr("");
    try {
      const res = await fetch("/api/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "validate",
          code,
          cartValue: Math.round(finalPayable),
        }),
      });
      if (res.status === 429) {
        setCouponErr("Too many tries. Please wait a minute and try again.");
        return;
      }
      const j = await res.json();
      if (j.ok && j.discount > 0) {
        // Store the coupon's RULE (type/value/cap) so the discount is recomputed
        // against the full bill, not just the item subtotal.
        setAppliedCoupon({
          code: j.code,
          title: j.title,
          type: j.type,
          value: j.value,
          maxDiscount: j.maxDiscount || 0,
          minOrder: j.minOrder || 0,
        });
        couponRedeemedRef.current = false;
        showToast(`Coupon ${j.code} applied 🎉`, "success");
        setShowCouponSheet(false);
        setCouponCode("");
      } else {
        // Show it on the page (a toast hides behind the full-screen sheet).
        const why = String(j.reason || "");
        setCouponErr(
          /expired|limit/i.test(why)
            ? `${code} has expired or is fully used`
            : why || `${code} can't be applied to this order`,
        );
      }
    } catch {
      setCouponErr("Couldn't check the coupon. Try again.");
    } finally {
      setCouponApplying(false);
    }
  };
  const removeCoupon = () => {
    setAppliedCoupon(null);
    saveBagCoupon(null);
    showToast("Coupon removed", "info");
  };

  // Members ("TheBookX Exclusive") get free delivery on orders above ₹400.
  const proFreeDelivery = proActive && netPayable > 400;
  // Free delivery from ₹179 is a cart offer: a (non-wallet) coupon replaces
  // it, so ₹179–₹248 orders pay the ₹69 delivery again with a coupon.
  const freeDelOfferLost = !!appliedCoupon && !isWalletCoupon && couponDeliveryFee > 0;
  const getDeliveryCharge = (isFaster) =>
    proFreeDelivery
      ? 0
      : (isFaster ? activeFasterCharge : standardDeliveryCharge) +
        (freeDelOfferLost && !(isFaster && fasterOnly) ? couponDeliveryFee : 0);

  // Payment-step micro-interactions: light haptics + a bookmark that pops out
  // of (or tucks back into) the Bookmarks card on each +/−.
  const buzz = (ms) => {
    try {
      navigator.vibrate?.(ms);
    } catch {}
  };
  const [bmFx, setBmFx] = useState(null); // { k, dir: "up" | "down" }

  // "More below" hints: true while a sheet's scroll area has hidden content
  // further down. Polled lightly while open so expanding sections count too.
  const paySelRef = useRef(null);
  const addrBodyRef = useRef(null);
  const [payMore, setPayMore] = useState(false);
  useEffect(() => {
    if (!open) return;
    // Only when a meaningful amount is hidden (not a stray line or margin).
    const more = (el) =>
      !!el && el.scrollHeight - el.scrollTop - el.clientHeight > 64;
    const run = () => {
      setPayMore(more(paySelRef.current));
    };
    run();
    const id = setInterval(run, 350);
    return () => clearInterval(id);
  }, [open]);
  const scrollMore = (ref) => {
    const el = ref.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  };

  // Payment options: once per opening, glide slowly from the top to the
  // bottom so the shopper sees every section (add-ons → wallet → delivery →
  // payment). Any touch / wheel / key stops it.
  useEffect(() => {
    if (!showPaySelect) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let stopped = false;
    const stop = () => {
      stopped = true;
      cancelAnimationFrame(raf);
    };
    const start = setTimeout(() => {
      const el = paySelRef.current;
      if (!el || stopped) return;
      const to = el.scrollHeight - el.clientHeight;
      if (to < 40) return;
      el.scrollTop = 0;
      const dur = Math.min(5200, Math.max(3200, to * 4.5)); // slow & steady
      const t0 = performance.now();
      const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
      const step = (now) => {
        if (stopped) return;
        const t = Math.min(1, (now - t0) / dur);
        el.scrollTop = to * ease(t);
        if (t < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
      el.addEventListener("pointerdown", stop, { once: true });
      el.addEventListener("wheel", stop, { once: true, passive: true });
      el.addEventListener("touchstart", stop, { once: true, passive: true });
      window.addEventListener("keydown", stop, { once: true });
    }, 700);
    return () => {
      clearTimeout(start);
      stop();
      window.removeEventListener("keydown", stop);
    };
  }, [showPaySelect]);

  // What Faster costs on top of Standard (the priority fee).
  const fasterExtra = fasterOnly
    ? fasterDeliveryCharge || 0
    : Math.max(0, (activeFasterCharge || 0) - (standardDeliveryCharge || 0));
  // Standard as this order pays it (₹69 on small orders, else free).
  const stdPrice = proFreeDelivery || isCareFeeBand(totalDiscounted, (cartBooks || []).some((b) => Number(b.discountedPrice) === 1))
    ? 0
    : getDeliveryCharge(false);
  // Thunder's extra over Standard (shown on its row even while not picked).
  const thunderExtra = Math.max(0, thunderDeliveryCharge - (standardDeliveryCharge || 0));
  const regularFasterExtra = fasterReplacesStandard
    ? fasterDeliveryCharge || 0
    : Math.max(0, (fasterDeliveryCharge || 0) - (standardDeliveryCharge || 0));

  const getTotalWithDelivery = (isFaster) =>
    netPayable + getDeliveryCharge(isFaster);

  const totalWithDelivery = getTotalWithDelivery(fasterDelivery);
  const codAdvanceAmount = 99;

  // One bookmark is free on every order; each extra the shopper adds is ₹5.
  const freeBookmarks =
    1 /* one free bookmark per order; extras ₹5 */;
  const bookmarkExtra = Math.max(0, bookmarkQty - freeBookmarks);
  const bookmarkCharge = bookmarkExtra * BOOKMARK_UNIT;
  // Safe packaging add-on (extra padding + rigid box). Ticked by default when
  // the payment screen opens; ₹19, ₹29 above ₹1000, free from ₹599 to ₹899.
  const packPrice = safePackPrice(totalDiscounted);
  const packCharge = packOn ? packPrice : 0;
  // Small-gap wallet top-up chosen in the bag: paid with this order, credited
  // to the shopper's wallet (once the order qualifies) for their next order.
  const topUp = Math.max(0, Math.round(Number(walletTopUp) || 0));
  // Bookmark cap by payment type — 1 on Cash on Delivery orders; online orders
  // can add up to 10 (the first one free, then ₹5 each).
  const maxBookmarks = paySel === "COD" ? 1 : 10;

  // Add-ons that ride on the bill. Gift wrap + chargeable bookmarks both apply
  // to EVERY flow (online, two-parts, COD) as real line items — never folded
  // into a discount. Free-tier bookmarks add ₹0.
  const bookmarkFreeApplied = Math.min(bookmarkQty, freeBookmarks);
  const addOnsCharge = (giftWrap ? giftWrapCharge : 0) + bookmarkCharge + packCharge + topUp;

  // Raw UPI bill (goods after wallet-on-goods + delivery + add-ons), BEFORE the
  // full-use wallet coupon covers the remaining charges.
  const upiRawTotal = getTotalWithDelivery(fasterDelivery) + addOnsCharge;
  // COD handling fee: a minimum of ₹29, or 5.9% of the bill when that exceeds
  // ₹29 (whichever is higher). Members ("TheBookX Exclusive") pay NO COD fee.
  // Computed on the pre-wallet-coupon bill so the fee itself is consistent.
  const codFeeAmount = proActive
    ? 0
    : Math.max(29, Math.round(upiRawTotal * 0.059));

  // ── Full-use wallet coupon ("100% Use of wallet") ──────────────────────────
  // The normal wallet only offsets the goods (finalPayable). With this coupon
  // the wallet also covers ALL other charges — QuickReads, delivery, gift wrap,
  // bookmarks and the COD fee. `couponWalletExtra(raw)` is how much of the
  // balance left after the goods a given flow total consumes. Non-coupon orders
  // get 0 here, so their totals are unchanged.
  const walletExtraBalance = isWalletCoupon
    ? Math.max(0, walletBalance - walletApplied)
    : 0;
  const couponWalletExtra = (raw) =>
    Math.min(walletExtraBalance, Math.max(0, raw));

  const upiTotalForFlow = Math.max(0, upiRawTotal - couponWalletExtra(upiRawTotal));
  const codRawTotal = upiRawTotal + codFeeAmount;
  const codTotalWithFee = Math.max(0, codRawTotal - couponWalletExtra(codRawTotal));

  // ₹99-advance ("Pay in two parts"): NO COD / handling fee — priced the same
  // as full online payment. The customer prepays ₹99 online and pays the rest
  // at delivery, with no extra charge on the balance.
  const advanceHandlingFee = 0;
  const advanceOrderTotal = Math.max(
    0,
    upiRawTotal + advanceHandlingFee - couponWalletExtra(upiRawTotal),
  );
  const advanceRemaining = Math.max(0, advanceOrderTotal - codAdvanceAmount);
  // What the customer actually hands over at the door on a two-part order:
  // the balance (same as the order page and out-for-delivery messages; no
  // extra COD % on top).
  const advanceAtDoor = Math.round(advanceRemaining);
  // COD ships Standard (Faster only on 1–2 books), so its card is priced on that bill —
  // switching delivery type above doesn't change the COD card.
  const codStdRaw = getTotalWithDelivery(codFaster) + addOnsCharge;
  const codFeeStd = proActive ? 0 : Math.max(29, Math.round(codStdRaw * 0.059));
  const codStdTotal = Math.max(0, codStdRaw + codFeeStd - couponWalletExtra(codStdRaw + codFeeStd));
  // Full Cash on Delivery is off for orders of ₹1,000 and above (big COD
  // parcels get refused / marked "door locked" and come back). Those shoppers
  // pay ₹99 now + rest at delivery, or pay in full online.
  const codBlocked = codStdRaw >= COD_MAX_ORDER;
  // Pick Faster (thunder=false) or Thunder. Both are online-only, so a COD
  // selection moves to Pay in two parts (₹99 now) / Pay online.
  const pickFastSpeed = (thunder) => {
    const label = thunder ? tEta.name : "Faster delivery";
    if (paySel === "COD") {
      const next = defaultPaySel();
      setPaySel(next);
      showToast(
        next === "ADV"
          ? `Switched to Pay in two parts: ₹${codAdvanceAmount} now, the rest at delivery. ${label} needs an online payment.`
          : `Switched to Pay Online. ${label} needs an online payment.`,
        "info",
        { title: `${label} on` },
      );
    }
    setFasterDelivery(true);
    setThunderPick(!!thunder);
    buzz(8);
  };
  // Faster's dates on its row
  const fastEtaText = (() => {
    const e = getDeliveryEta({ range: etaRangeFor({ pincode, state, city, faster: true }) });
    return fmtEtaRange(e.from, e.to);
  })();
  // Standard window shown on its row and the "COD ships Standard" sheet.
  const stdEtaText = (() => {
    const e = getDeliveryEta({ range: etaRangeFor({ pincode, state, city, faster: false }) });
    return fmtEtaRange(e.from, e.to);
  })();

  useEffect(() => {
    if (codBlocked && paySel === "COD") setPaySel(defaultPaySel());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codBlocked, paySel]);
  // Full wallet actually used (goods + charges it covers for the standard flow)
  // — used for display and when storing the order.
  const walletAppliedTotal =
    (walletApplied || 0) + couponWalletExtra(upiRawTotal);

  // Payment options sheet: amount due now, and what "pay on delivery" costs
  // (Standard delivery + COD fee — the same sum the COD order records).
  const payNowAmount = advanceMode ? codAdvanceAmount : getTotalWithDelivery(fasterDelivery) + addOnsCharge;
  const codPayLaterRaw = netPayable + getDeliveryCharge(codFaster) + addOnsCharge + codFeeAmount;
  const codPayLaterAmount = Math.max(0, codPayLaterRaw - couponWalletExtra(codPayLaterRaw));

  // Only ONE ₹1 book is allowed per order. Count the total quantity of
  // ₹1-priced books; if it's more than one, checkout is blocked.
  const oneRupeeQty = (cartBooks || []).reduce(
    (sum, b) => sum + (Number(b.discountedPrice) === 1 ? b.qty || 1 : 0),
    0,
  );
  const tooManyOneRupee = oneRupeeQty > 1;

  // Cached, de-duplicated pincode lookup (shared with the delivery stripe).
  // A pincode is fetched from India Post once per browser; repeat lookups are
  // instant and show no loader.
  const lastPinRef = useRef("");
  const [pinRefresh, setPinRefresh] = useState(0);
  const applyPincodeResult = (pin, r) => {
    if (r.ok) {
      setCity(r.city);
      setDistrict(r.district);
      setArea(r.area);
      setState(r.state || "");
      setStateAutoFilled(!!r.state);
      setPinAreas(Array.isArray(r.areas) ? r.areas : []);
      setIsValidPincode(true);
      setPincodeError("");
      // Keep the navbar stripe and book pages on the same pincode.
      try {
        localStorage.setItem("delivery_pincode", pin);
        localStorage.setItem("delivery_city", r.city || "");
        localStorage.setItem("delivery_state", r.state || "");
        window.dispatchEvent(new Event("tbx:pincode-set"));
      } catch {
        /* ignore */
      }
    } else if (r.ok === false) {
      setIsValidPincode(true);
      setPincodeError("Pincode could not be verified — please type your city and state.");
      setPinAreas([]);
      setArea("");
      setCity("");
      setDistrict("");
      setState("");
      setStateAutoFilled(false);
    } else {
      setIsValidPincode(true);
      setPincodeError("Unable to verify pincode — please type your city and state.");
      // Don't keep a previous pincode's location: the shopper types it fresh.
      if (stateAutoFilled) {
        setCity("");
        setDistrict("");
        setArea("");
        setState("");
      }
      setStateAutoFilled(false);
    }
  };
  const fetchLocationByPincode = async (pincodeValue) => {
    if (!pincodeValue || pincodeValue.length !== 6) return;
    if (lastPinRef.current === pincodeValue) return; // already applied
    lastPinRef.current = pincodeValue;
    setPincodeError("");
    const hit = cachedPincode(pincodeValue);
    if (hit) {
      applyPincodeResult(pincodeValue, hit);
      return;
    }
    setIsFetchingLocation(true);
    const r = await lookupPincode(pincodeValue);
    if (r.ok === null) lastPinRef.current = ""; // allow a retry later
    // Ignore a late answer if the shopper has typed another pincode meanwhile.
    if (lastPinRef.current === pincodeValue || r.ok === null) applyPincodeResult(pincodeValue, r);
    setIsFetchingLocation(false);
  };

  useEffect(() => {
    if (pincode.length === 6) {
      fetchLocationByPincode(pincode);
    } else if (pincode.length > 0 && pincode.length < 6) {
      lastPinRef.current = "";
      setPincodeError("Please enter a complete 6-digit pincode");
      setIsValidPincode(true);
    } else {
      setIsValidPincode(true);
      setPincodeError("");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pincode, pinRefresh]);

  // Each time checkout opens: drop any city / state held from before and
  // look the pincode up again, so the location always matches the pincode.
  useEffect(() => {
    if (!open) return;
    setCity("");
    setDistrict("");
    setArea("");
    setState("");
    setStateAutoFilled(false);
    lastPinRef.current = "";
    setPinRefresh((n) => n + 1);
  }, [open]);

  useEffect(() => {
    if (address && city) setShowContactFields(true);
    else setShowContactFields(false);
  }, [address, city]);

  // Initial 30s counter after the QR appears. It now ALSO polls the sheet every
  // 5s: the moment our team / the Telegram Passed button confirms this order
  // (removes the "(unconfirmed)" tag) we jump straight to the success screen —
  // the shopper doesn't have to wait out the countdown or tap "Verify status".
  // A Failed mark jumps to the failed screen. When the 30s elapse with no
  // verdict, we reveal the "Verify status" + WhatsApp buttons.
  useEffect(() => {
    if (upiPhase !== "counting") return;
    const check = async () => {
      try {
        if (!upiOrderRef) return;
        const r = await fetchOrderStatusById(upiOrderRef);
        if (r?.confirmed) finalizeUPISuccess();
        else if (r?.failed) triggerUpiFailed();
      } catch {}
    };
    const tick = setInterval(() => {
      setVerifyCountdown((p) => (p <= 1 ? 0 : p - 1));
    }, 1000);
    const poll = setInterval(check, 5000);
    upiPollRef.current = { poll, tick };
    const to = setTimeout(() => {
      clearInterval(tick);
      clearInterval(poll);
      setUpiPhase((ph) => (ph === "counting" ? "ready" : ph));
    }, 30500);
    check(); // immediate first check
    return () => {
      clearInterval(tick);
      clearInterval(poll);
      clearTimeout(to);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [upiPhase]);

  // UPI modal: show a 2s "generating QR" loader (QR blurred), then reveal the
  // sharp QR and run a 30s counter (polling the sheet in case we confirm fast).
  // Only AFTER the counter do we show the "Verify status" + WhatsApp buttons.
  // No status is ever auto-changed — confirmation comes from our team.
  useEffect(() => {
    if (!showUPIPayment) {
      upiQrNotifiedRef.current = ""; // allow a fresh buttoned message next open
      return;
    }
    setQrUnlocked(false);
    setUpiPhase("await");
    setUpiReassured(false);
    processingMarkedRef.current = false;
    const desk = isUpiDesktop();
    setUpiDesk(desk);
    upiDeskTimedRef.current = false;
    const t = setTimeout(() => {
      setQrUnlocked(true);
      setVerifyCountdown(30);
      setUpiPhase(desk ? "ready" : "counting");
      // QR is live and the 30s counter has started → post the order to Telegram
      // with the Passed/Failed buttons so the team can mark it from the chat.
      notifyUpiQrToTelegram();
    }, 2000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showUPIPayment]);

  // "Verify status" — manually re-check this order's status (5s poll for 20s),
  // showing a loader inside the button while the WhatsApp option stays visible.
  const handleCheckUPIStatus = () => {
    setVerifyCountdown(20);
    setUpiPhase("rechecking");
  };

  // "Pay by UPI app" tapped on the QR screen → reveal the app picker AND start
  // the verifying countdown (the behaviour we used to run automatically).
  // Prefill from the saved draft — on mount and each time the modal (re)opens,
  // so resuming a pending checkout restores the shopper's entered details.
  useEffect(() => {
    if (!open) return;
    const saved = JSON.parse(localStorage.getItem("checkoutAddress") || "null");
    if (saved) {
      setName(saved.nameTyped || saved.name || "");
      setPhone(normalizePhone(saved.phone || ""));
      setRecvSame(saved.recvSame !== false);
      setRecvPhone(normalizePhone(saved.recvPhone || ""));
      setPincode(saved.pincode || stripePincode() || "");
      // The draft keeps its parts; older drafts and shared links are one line.
      if (saved.parts && joinParts(saved.parts)) setAddrParts({ ...EMPTY_PARTS, noHouse: true, street: joinParts(saved.parts) });
      else applySavedAddress(saved.address || "", true);
      setAddrType(saved.addrType || "");
      // City / district / state: filled fresh from the pincode lookup.
      // Delivery speed comes from the bag's add-on choice (Standard by default).
      setFasterDelivery(!!initialFaster);
    setThunderPick(!!initialThunder);
      try {
        const em = localStorage.getItem("checkoutEmail");
        if (em && !email) setEmail(em);
        const bd = String(localStorage.getItem("checkoutDob") || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
        if (bd && !dob.y) setDob({ d: bd[3], m: bd[2], y: bd[1] });
      } catch {
        /* ignore */
      }
      // Order link with every detail present → skip to "Choose payment method".
      const ok =
        autoPayStep &&
        String(saved.name || "").trim().length >= 3 &&
        /^[6-9]\d{9}$/.test(normalizePhone(saved.phone || "")) &&
        /^\d{6}$/.test(String(saved.pincode || "")) &&
        !addressProblem(parseParts(saved.address), { city: saved.city || "" });
      if (ok) {
        setPaySel(defaultPaySel());
        setFasterDelivery(!!initialFaster);
    setThunderPick(!!initialThunder);
        setTimeout(() => setShowPaySelect(true), 250);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  useEffect(() => {
    if (showContactFields) {
      localStorage.setItem(
        "checkoutAddress",
        JSON.stringify({
          name,
          ...(needsEnglish(nameTyped) ? { nameTyped } : {}),
          phone,
          recvSame,
          recvPhone,
          city,
          pincode,
          address,
          parts: addrParts,
          district,
          area,
          state,
          fasterDelivery,
          addrType,
        }),
      );
    }
  }, [
    nameTyped,
    phone,
    city,
    pincode,
    addrParts,
    district,
    area,
    state,
    fasterDelivery,
    addrType,
    showContactFields,
  ]);

  const buildShortLink = async (
    paymentTypeLabel,
    isFaster = fasterDelivery,
  ) => {
    if (typeof generateViewBagLinkWithDetails !== "function") return "";
    try {
      const longUrl = generateViewBagLinkWithDetails(
        { name, phone, address, area, city, district, pincode },
        paymentTypeLabel,
        isFaster,
        giftWrap || giftWrapSelected,
      );
      if (!longUrl) return "";
      if (typeof shortenUrl === "function") {
        try {
          const short = await shortenUrl(longUrl);
          return short || longUrl;
        } catch {
          return longUrl;
        }
      }
      return longUrl;
    } catch (e) {
      console.error("buildShortLink failed:", e);
      return "";
    }
  };

  // One order id per checkout session, so the draft (Unconfirmed) row written
  // when the shopper proceeds and the confirmed write at payment target the
  // SAME row — no duplicate orders. Reset when a new checkout opens.
  const checkoutOidRef = useRef("");
  const draftedOidsRef = useRef(new Set());
  const ensureCheckoutOid = () => {
    // The same books they already asked COD for → that same order row, so
    // paying ₹99 instead never makes a second order.
    const asked = checkoutOidRef.current ? null : readCodPending();
    if (asked && asked.sig === codSignature(cartBooks, fullAddress, pincode)) {
      checkoutOidRef.current = asked.oid;
      draftedOidsRef.current.add(asked.oid);
    }
    if (!checkoutOidRef.current) checkoutOidRef.current = `ORD${Date.now()}`;
    return checkoutOidRef.current;
  };
  // A fresh checkout session each time the address modal opens → a brand-new
  // order id (so a later order never updates a previously completed one).
  useEffect(() => {
    if (open) {
      checkoutOidRef.current = "";
      draftedOidsRef.current = new Set();
      // Each checkout gets its own success screen. Without this, a second
      // order in the same visit (the bag keeps this modal mounted) was placed
      // but its success summary never showed.
      successHandedRef.current = false;
    }
  }, [open]);

  // "Tue 29 Dec – Sat 2 Jan" for the chosen speed (alerts and the email).
  const etaTextFor = (isFaster) => {
    if (isFaster && thunderOn) return `By ${tEta.dateText}`;
    const w = orderEtaWindow({ placedMs: Date.now(), addr: { state, city, district, pincode }, express: isFaster });
    return fmtEtaRange(toIst(w.from), toIst(w.by));
  };

  // Submit to Google Form (the sheet's source of truth).
  // IMPORTANT: `isFaster` must be passed explicitly when the caller knows the
  // user's delivery-speed choice, because `setFasterDelivery` is async and
  // reading from `fasterDelivery` state inside this function can return the
  // pre-selection default. The default arg falls back to state for safety.
  // One bill snapshot for notifications (Telegram / WhatsApp), computed with
  // exactly the same rules as the order row written below — so alerts always
  // match the order. Handling & Care and the Faster priority fee are separate.
  const buildBillSnapshot = (
    paymentType,
    isFaster = fasterDelivery,
    advance = false,
    paymentLabel = "",
  ) => {
    const n0 = (v) => Math.max(0, Math.round(Number(v) || 0));
    const mrp = (cartBooks || []).reduce((sum, b) => {
      const q = Number(b?.qty ?? b?.quantity ?? 1) || 1;
      const unit = Number(
        b?.originalPrice ?? b?.mrp ?? b?.price ?? b?.discountedPrice ?? 0,
      );
      return sum + unit * q;
    }, 0);
    const big = isCareFeeBand(totalDiscounted, oneRupeeQty > 0);
    const handling = proFreeDelivery ? 0 : big ? standardDeliveryCharge : 0;
    const deliveryStd = proFreeDelivery || big || (isFaster && fasterOnly) ? 0 : standardDeliveryCharge;
    const priority = proFreeDelivery || !isFaster ? 0 : fasterExtra;
    const gift = giftWrap || giftWrapSelected ? giftWrapCharge : 0;
    const codFee = advance ? 0 : paymentType === "COD" ? codFeeAmount : 0;
    const raw =
      netPayable + getDeliveryCharge(isFaster) + gift + bookmarkCharge + packCharge + topUp + codFee;
    const extraWallet = couponWalletExtra(raw);
    const total = Math.max(0, raw - extraWallet);
    const advanceAmt = advance ? 99 : 0;
    return {
      mrp: n0(mrp),
      subtotal: n0(totalDiscounted),
      itemDiscount: n0(mrp - totalDiscounted),
      offerLabel: offerActive ? offerLabel : "",
      offer: n0(activeOfferDiscount),
      coupon: appliedCoupon?.code || "",
      couponDiscount: n0(appliedCoupon ? couponDiscount : 0),
      wallet: n0((walletApplied || 0) + extraWallet),
      deliveryStd: n0(deliveryStd),
      handling: n0(handling),
      priority: n0(priority),
      faster: !!isFaster,
      thunder: !!isFaster && thunderOn,
      thunderName: isFaster && thunderOn ? `${tEta.name} · by ${tEta.dateText}` : "",
      gift: n0(gift),
      bookmarkQty: n0(bookmarkQty),
      bookmarkCharge: n0(bookmarkCharge),
      packOn: !!packOn,
      packCharge: n0(packCharge),
      walletTopUp: n0(topUp),
      codFee: n0(codFee),
      total: n0(total),
      advance: n0(advanceAmt),
      codCollect:
        paymentType === "COD" || advance ? n0(total - advanceAmt) : 0,
      paymentLabel,
      note: resellNote || "",
    };
  };

  const redeemCoupon = () => {
    if (!appliedCoupon?.code || couponRedeemedRef.current) return;
    couponRedeemedRef.current = true;
    saveBagCoupon(null); // used up — don't carry it to the next order
    fetch("/api/coupons", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "redeem", code: appliedCoupon.code }),
    }).catch(() => {});
  };

  const submitToGoogleForm = async (
    paymentType,
    isFaster = fasterDelivery,
    confirmed = false,
    orderId = undefined,
    paymentLabel = "",
    advance = false,
  ) => {
    // Always ride on the single checkout order id so draft + confirm share a row.
    if (!orderId) orderId = ensureCheckoutOid();
    if (confirmed) setPlacedOrderId(orderId);

    // Count the coupon redemption once, only when the order is actually placed.
    if (confirmed) redeemCoupon();

    // UPSERT: if a row for this checkout id was already written (a draft, or an
    // earlier method the shopper switched away from), UPDATE it in place instead
    // of appending a duplicate order. The very first write falls through to the
    // append path below.
    if (draftedOidsRef.current.has(orderId)) {
      const deliveryChargeForOrder = getDeliveryCharge(isFaster);
      const giftWrapAmt = giftWrap || giftWrapSelected ? giftWrapCharge : 0;
      const feeForThisOrder = advance
        ? 0
        : paymentType === "COD"
          ? codFeeAmount
          : 0;
      const rawTotalForOrder =
        netPayable +
        deliveryChargeForOrder +
        giftWrapAmt +
        bookmarkCharge +
        packCharge +
        topUp +
        feeForThisOrder;
      // Full-use wallet coupon: the wallet also covers these charges.
      const extraWalletForOrder = couponWalletExtra(rawTotalForOrder);
      const totalForOrder = Math.max(0, rawTotalForOrder - extraWalletForOrder);
      let resolvedPay =
        paymentLabel ||
        (paymentType === "COD"
          ? "Cash on Delivery"
          : paymentType === "WhatsApp"
            ? "WhatsApp"
            : "UPI Payment");
      // An advance ("pay in two parts") order must always read as a ₹99-advance
      // in the Payment Type — never bare "Cash on Delivery" — so it's instantly
      // distinguishable from a full-COD order.
      if (advance && !/advance/i.test(resolvedPay)) {
        resolvedPay = /cash on delivery/i.test(resolvedPay)
          ? "COD · ₹99 advance"
          : `${resolvedPay} · ₹99 advance`;
      }
      // Keep the itemised billing columns in sync on the confirmed/updated row
      // too — otherwise wallet (only known on confirm) and the final amounts
      // would be lost, since the first (draft) write recorded wallet as 0.
      const n0 = (v) => Math.max(0, Math.round(Number(v) || 0));
      const mrpTotal = (cartBooks || []).reduce((s, b) => {
        const q = Number(b?.qty ?? b?.quantity ?? 1) || 1;
        const unit = Number(
          b?.originalPrice ?? b?.mrp ?? b?.price ?? b?.discountedPrice ?? 0,
        );
        return s + unit * q;
      }, 0);
      // Persist the applied wallet amount on the row from the start (even while
      // "Unconfirmed"). The server debits it ONLY once the order is confirmed
      // (reconcileOrderWalletDebit, gated on status), so an abandoned/unpaid UPI
      // draft never deducts — but a UPI order confirmed LATER by an admin or the
      // Telegram button (no client present) still has the amount to debit. This
      // is what closes the "wallet used but never deducted" loophole.
      const walletForOrder = (walletApplied || 0) + extraWalletForOrder;
      const advanceAmt = advance ? 99 : 0;
      // Reselling on a COD-type order: the label collects the reseller's price.
      const rsU = resellPrice > 0
        ? resellPayout({
            finalPrice: resellPrice,
            base: totalForOrder,
            codish: paymentType === "COD" || !!advance,
            advance: advanceAmt,
          })
        : null;
      const codCollectForOrder =
        paymentType === "COD" || advance
          ? rsU
            ? rsU.collect
            : Math.max(0, totalForOrder - advanceAmt)
          : 0;
      const updates = {
        "Order Status": confirmed ? "Processing" : "Unconfirmed",
        "Payment Type": resolvedPay,
        "Total Amount": String(totalForOrder),
        // Always written, so switching a ₹99-advance draft to full COD clears
        // the old "Yes" (otherwise the row keeps reading as "₹99 paid").
        "Advance Paid": advance ? "Yes" : "No",
        ...(appliedCoupon?.code ? { Coupon: appliedCoupon.code } : {}),
        // Itemised billing
        "Total MRP": String(n0(mrpTotal)),
        "Item Discount": String(n0(mrpTotal - totalDiscounted)),
        Subtotal: String(n0(totalDiscounted)),
        "Offer Discount": String(n0(activeOfferDiscount)),
        "Coupon Discount": String(
          n0(appliedCoupon ? couponDiscount : 0),
        ),
        "Wallet Applied": String(n0(walletForOrder)),
        "Bookmark Qty": String(n0(bookmarkQty)),
        "Bookmark Charge": String(n0(bookmarkCharge)),
        "Wallet Top-up": String(n0(topUp)),
        "QuickReads Total": String(n0((quickReadItems || []).length * 19)),
        "COD Fee": String(n0(feeForThisOrder)),
        // Handling & Care fee — the Standard charge once the cart is in the care
        // band (above ₹1000; from ₹409 with a ₹1 book). Not the express fee.
        "Handling & Care": String(
          !proFreeDelivery && isCareFeeBand(totalDiscounted, oneRupeeQty > 0)
            ? n0(standardDeliveryCharge)
            : 0,
        ),
        "Advance Amount": String(n0(advanceAmt)),
        "COD Collectible": String(n0(codCollectForOrder)),
        // Speed can change between writes (e.g. UPI draft → COD ships Standard).
        "Delivery Type": deliveryTypeValue(
          totalDiscounted,
          isFaster,
          isFaster && thunderOn ? thunderDeliveryType(tEta) : "",
        ),
        "Delivery Charge": String(n0(deliveryChargeForOrder)),
        "Safe Packaging": safePackLabel(packOn, packCharge),
        "Reseller Price": rsU ? String(resellPrice) : "",
        "Reseller Payout": rsU ? String(rsU.payout) : "",
        // Who the courier calls (login number when "Same as login" is ticked).
        "Receiver Number": /^[6-9]\d{9}$/.test(recvNumber) ? recvNumber : "",
        // Gift-wrap note → appended into the encoded Gift Wrap column (keeps the
        // gift/bookmark code intact; the note rides as a decoder-safe suffix).
        ...((giftWrap || giftWrapSelected) && giftMessage.trim()
          ? {
              "Gift Wrap": encodeAddonsField({
                giftOn: giftWrap || giftWrapSelected,
                bookmarkQty,
                bookmarkFree: Math.min(bookmarkQty, freeBookmarks),
                message: giftMessage.trim(),
              }),
            }
          : {}),
      };
      updateOrderRow(orderId, updates).catch((e) =>
        console.error("Order upsert update failed:", e),
      );
      // Wallet spend is debited server-side & idempotently by /api/order-write
      // (reconcileOrderWalletDebit) once this row is confirmed — no client-side
      // debit, so nothing is dropped on navigation and nothing double-counts.
      return;
    }
    // First write for this checkout id → append below and remember it so any
    // later write (draft re-submit or confirm) updates this same row.
    draftedOidsRef.current.add(orderId);
    try {
      // Build the link SYNCHRONOUSLY (no await on the URL shortener). Awaiting
      // a slow shortener here used to delay the sheet POST — if the shopper
      // abandoned before it resolved, the "(unconfirmed)" row never got written.
      let shortLink = "";
      try {
        if (typeof generateViewBagLinkWithDetails === "function") {
          shortLink =
            generateViewBagLinkWithDetails(
              { name, phone, address, area, city, district, pincode },
              paymentType,
              isFaster,
              giftWrap || giftWrapSelected,
            ) || "";
        }
      } catch (_) {}
      const deliveryChargeForOrder = getDeliveryCharge(isFaster);
      const giftWrapOn = giftWrap || giftWrapSelected;
      const giftWrapAmountForOrder = giftWrapOn ? giftWrapCharge : 0;
      // Bookmarks: free up to the tier, ₹9 for each extra (same on all flows).
      const bookmarkAmountForOrder = bookmarkCharge;
      // Fee: normal COD → COD fee. Advance ("Pay in two parts") → NO fee at all
      // (priced the same as full online payment).
      const onlineBase =
        netPayable +
        deliveryChargeForOrder +
        giftWrapAmountForOrder +
        bookmarkAmountForOrder +
        packCharge +
        topUp;
      const feeForThisOrder = advance
        ? 0
        : paymentType === "COD"
          ? codFeeAmount
          : 0;
      // Full-use wallet coupon: wallet also covers delivery / add-ons / COD fee.
      const rawTotalAppend = onlineBase + feeForThisOrder;
      const extraWalletAppend = couponWalletExtra(rawTotalAppend);

      // Names are always stored clean + Title-Cased (each word capitalised) so
      // the order page and shipping labels show them consistently regardless of
      // how the customer typed it (e.g. "testing" → "Testing").
      const displayName = String(name || "")
        .trim()
        .replace(/\s+/g, " ")
        .replace(/\b\p{L}[\p{L}'’-]*/gu, (w) =>
          w.charAt(0).toUpperCase() + w.slice(1).toLowerCase(),
        );

      trackOrderToGoogleForm({
        addressData: {
          name: displayName,
          phone,
          altPhone: altPhone && altPhone.length === 10 ? altPhone : "",
          recvPhone: /^[6-9]\d{9}$/.test(recvNumber) ? recvNumber : "",
          email: email.trim(),
          locationUrl: geoUrl,
          addressType: addrType,
          dob: dobInfo.state === "ok" ? dobInfo.iso : "",
          personAge: dobInfo.state === "ok" ? String(dobInfo.age) : "",
          pincode,
          city,
          state,
          address: fullAddress,
        },
        paymentType,
        paymentLabel,
        fasterDeliveryChoice: isFaster,
        giftWrapSelected: giftWrapOn,
        giftMessage: giftWrapOn ? giftMessage.trim() : "",
        shortLink,
        totalWithDelivery: Math.max(0, rawTotalAppend - extraWalletAppend),
        bookmarkSelected: bookmarkQty > 0,
        bookmarkCharge: bookmarkAmountForOrder,
        safePackaging: safePackLabel(packOn, packCharge),
        packagingCharge: packCharge,
        ...(() => {
          if (!(resellPrice > 0)) return {};
          const codish = paymentType === "COD" || !!advance;
          const r = resellPayout({
            finalPrice: resellPrice,
            base: Math.max(0, rawTotalAppend - extraWalletAppend),
            codish,
            advance: advance ? 99 : 0,
          });
          return {
            resellerPrice: resellPrice,
            resellerPayout: r.payout,
            ...(codish ? { codCollectible: r.collect } : {}),
          };
        })(),
        walletTopUp: topUp,
        bookmarkQty,
        bookmarkFree: bookmarkFreeApplied,
        // Itemised values, match what the user sees in the success modal
        subtotal: totalDiscounted,
        finalPayable: netPayable,
        totalDiscounted,
        offerDiscount: activeOfferDiscount,
        offerLabel: offerActive ? offerLabel : "",
        // Store the applied wallet amount on the row from the start so a later
        // server-side confirm (admin / Telegram button, no client present) can
        // deduct it. The server only debits once the order is confirmed, so the
        // unpaid draft never reduces the balance.
        walletUsed: (walletApplied || 0) + extraWalletAppend,
        walletPhone: walletApplied > 0 ? walletCheckedPhone : "",
        deliveryCharge: deliveryChargeForOrder,
        deliveryType: isFaster ? "Faster" : "Standard",
        thunderType: isFaster && thunderOn ? thunderDeliveryType(tEta) : "",
        giftWrapCharge: giftWrapAmountForOrder,
        codHandlingFee: feeForThisOrder,
        advancePaid: advance,
        orderComment: [
          resellNote,
          rewardNote(totalDiscounted),
          topUp ? `Wallet top-up ₹${topUp} (credit to wallet)` : "",
        ]
          .filter(Boolean)
          .join(" · "),
        coupon: appliedCoupon?.code || "",
        couponDiscount: appliedCoupon ? couponDiscount : 0,
        confirmed,
        cartBooks,
        quickReadItems,
        orderId,
      }).catch((err) => console.error("Google Form submit failed:", err));
    } catch (err) {
      console.error("Google Form submit threw:", err);
    }
  };

  // After delivery-speed selection, UPI users go straight to UPI modal,
  // COD users now go through the COD fee disclosure modal first.
  const handleProceedWithFasterDelivery = () => {
    setFasterDelivery(true);
    setShowFasterDeliveryModal(false);
    trackFunnelEvent(EVENTS.DELIVERY_SPEED_SELECTED, {
      choice: "faster",
      delivery_charge: fasterDeliveryCharge,
      cart_total: finalPayable,
    });
    // Sheet write happens HERE, after user has picked delivery speed.
    // Passing `true` explicitly because setFasterDelivery is async.
    if (tempPaymentMethod === "UPI") {
      const ref = ensureCheckoutOid();
      setUpiOrderRef(ref);
      setUpiPhase("await");
      setQrUnlocked(false);
      submitToGoogleForm("UPI", true, false, ref);
      setShowUPIPayment(true);
    } else {
      submitToGoogleForm(tempPaymentMethod, true);
      if (tempPaymentMethod === "COD") setShowCODFeeModal(true);
    }
  };

  const handleProceedWithoutFasterDelivery = () => {
    setFasterDelivery(false);
    setShowFasterDeliveryModal(false);
    trackFunnelEvent(EVENTS.DELIVERY_SPEED_SELECTED, {
      choice: "standard",
      delivery_charge: standardDeliveryCharge,
      cart_total: finalPayable,
    });
    if (tempPaymentMethod === "UPI") {
      const ref = ensureCheckoutOid();
      setUpiOrderRef(ref);
      setUpiPhase("await");
      setQrUnlocked(false);
      submitToGoogleForm("UPI", false, false, ref);
      setShowUPIPayment(true);
    } else {
      submitToGoogleForm(tempPaymentMethod, false);
      if (tempPaymentMethod === "COD") setShowCODFeeModal(true);
    }
  };

  // Persist the shopper's number so their profile is auto-logged-in. Always
  // overrides any previously saved number with the one entered at checkout.
  const persistLogin = () => {
    const digits = normalizePhone(phone);
    if (digits.length !== 10) return;
    try {
      localStorage.setItem("track_orders_phone", digits);
      if (name) localStorage.setItem("track_orders_name", name);
      let list = [];
      try {
        list = JSON.parse(
          localStorage.getItem("track_orders_saved_phones") || "[]",
        );
      } catch (_) {}
      if (!Array.isArray(list)) list = [];
      list = [digits, ...list.filter((x) => x !== digits)].slice(0, 5);
      localStorage.setItem("track_orders_saved_phones", JSON.stringify(list));
    } catch (_) {}
  };

  // Navigate to the (now auto-logged-in) profile.
  const goToProfile = () => {
    persistLogin();
    if (typeof window !== "undefined") window.location.assign("/profile");
  };

  const triggerCODSuccess = (isFasterDeliverySelected, oid) => {
    setFasterDelivery(isFasterDeliverySelected);
    persistLogin();
    setSuccessPayment("COD");
    finishToSuccess(oid, "COD");
  };

  // Finalise a UPI order after the shopper closes the success screen (mirrors
  // the COD flow — the order row was already logged on Verify).
  const handleUPISuccessContinue = () => {
    setShowCODSuccess(false);
    if (handleUPICheckout) {
      handleUPICheckout(
        {
          name,
          phone,
          city,
          pincode,
          address,
          district,
          area,
          ...contactExtra(),
          fasterDelivery,
          giftWrap,
          orderId: placedOrderId || upiOrderRef,
          bill: advanceMode
            ? buildBillSnapshot("COD", fasterDelivery, true)
            : buildBillSnapshot("UPI", fasterDelivery),
        },
        fasterDelivery,
        giftWrap,
      );
    }
    onClose();
  };

  // NEW, user confirmed they'll pay the COD fee
  const handleConfirmCODWithFee = () => {
    setShowCODFeeModal(false);
    trackFunnelEvent(EVENTS.PAYMENT_METHOD_SELECTED, {
      method: "COD_confirmed_with_fee",
      cart_total: finalPayable,
      cod_fee: codFeeAmount,
    });
    const oid = ensureCheckoutOid();
    // GA purchase — only counted here, at the COD success point.
    trackPurchase({
      cartItems: cartBooks,
      totalAmount: netPayable,
      paymentId: oid,
    });
    // Now log the CONFIRMED order (plain name, no "(unconfirmed)" tag).
    // COD ships Standard, except Faster on 1–2 book orders.
    if (!codFaster) setFasterDelivery(false);
    submitToGoogleForm("COD", codFaster, true, oid);
    triggerCODSuccess(codFaster, oid);
    // Push the COD order to Telegram (previously only UPI notified — the COD
    // success modal never invoked its onContinue handler). Fire-and-forget so
    // it never blocks the success screen.
    notifyCODToTelegram(false);
  };

  // Extra details for the shop's alerts.
  const contactExtra = (isFaster = fasterDelivery) => ({
    state,
    altPhone,
    email,
    receiver: /^[6-9]\d{9}$/.test(recvNumber) ? recvNumber : "",
    etaText: etaTextFor(isFaster),
  });

  // Sends the Telegram notification for a COD order (no WhatsApp redirect).
  const notifyCODToTelegram = async (isFaster, opts) => {
    if (!notifyTelegram) return;
    try {
      const addressData = {
        name,
        phone,
        city,
        pincode,
        address: fullAddress,
        district,
        area,
        ...contactExtra(isFaster),
        fasterDelivery: isFaster,
        giftWrap,
        orderId: codConfirmRef.current?.oid || placedOrderId || "",
        bill: buildBillSnapshot("COD", isFaster),
      };
      let shortLink = "";
      if (generateViewBagLinkWithDetails && shortenUrl) {
        const link = generateViewBagLinkWithDetails(
          addressData,
          "COD",
          isFaster,
          giftWrap,
        );
        shortLink = await shortenUrl(link);
      }
      await notifyTelegram(addressData, "COD", isFaster, giftWrap, shortLink, opts);
    } catch (e) {
      console.error("COD Telegram notification failed:", e);
    }
  };

  // When the UPI QR screen opens (and its 30s counter starts), ask the journalx
  // Telegram bot to post this order WITH "✅ Passed / ❌ Failed" inline buttons.
  // Tapping Passed sets the sheet status to Processing (which the shopper's
  // verify-poll then detects → success); Failed sets it back to Unconfirmed.
  // We only fire once per QR open.
  const upiQrNotifiedRef = useRef("");
  const notifyUpiQrToTelegram = async () => {
    if (!notifyTelegram) return;
    const oid = String(upiOrderRef || "").trim();
    if (!oid || upiQrNotifiedRef.current === oid) return; // once per order
    upiQrNotifiedRef.current = oid;
    try {
      const addressData = {
        name,
        phone,
        city,
        pincode,
        address: fullAddress,
        district,
        area,
        ...contactExtra(),
        fasterDelivery,
        giftWrap,
        orderId: oid,
        bill: advanceMode
          ? buildBillSnapshot("COD", fasterDelivery, true)
          : buildBillSnapshot("UPI", fasterDelivery),
      };
      await notifyTelegram(
        addressData,
        advanceMode ? "ADV" : "UPI",
        fasterDelivery,
        giftWrap,
        "",
        { verifyButtons: true, afterCodAsk: codAskOid === oid },
      );
    } catch (e) {
      console.error("UPI QR Telegram (buttons) notification failed:", e);
    }
  };

  // NEW, user switched to UPI from the COD fee modal (the deflection success path)
  const handleSwitchToUPIFromCODFee = () => {
    setShowCODFeeModal(false);
    trackFunnelEvent(EVENTS.PAYMENT_METHOD_SELECTED, {
      method: "UPI_switched_from_COD",
      cart_total: finalPayable,
      saved_amount: codFeeAmount,
    });
    // Re-submit Google Form as UPI (overrides the earlier COD submission).
    // By this point delivery speed has already been picked, so state is correct.
    submitToGoogleForm("UPI", fasterDelivery);
    setTempPaymentMethod("UPI");
    setShowUPIPayment(true);
  };

  const handleCODSuccessContinue = () => {
    setShowCODSuccess(false);
    if (handleCODCheckout) {
      handleCODCheckout(
        {
          name,
          phone,
          city,
          pincode,
          address,
          district,
          area,
          ...contactExtra(),
          fasterDelivery,
          giftWrap,
          orderId: placedOrderId,
          bill: buildBillSnapshot("COD", fasterDelivery),
        },
        fasterDelivery,
        giftWrap,
      );
    }
    onClose();
  };

  // NEW consolidated flow: delivery speed + coins are chosen before this, so
  // routing goes straight to the payment step (no speed modal). `isFaster`
  // comes from the add-on checkbox in the address form.
  const submitAndRoute = (method, isFaster) => {
    if (method === "UPI") {
      // "Pay online" → open the method chooser (UPI apps + Cards/gift-card).
      // The order row is written only once the shopper picks a real method.
      setAdvanceMode(false);
      setPayMethodStage("choose");
      setGiftMethod("");
      setGiftCode("");
      setShowPayMethod(true);
    } else if (method === "ADV") {
      // ₹99 advance → same UPI app chooser, but only ₹99 is collected online.
      setAdvanceMode(true);
      setPayMethodStage("choose");
      setGiftMethod("");
      setGiftCode("");
      setShowPayMethod(true);
    } else if (method === "COD") {
      if (codBlocked) {
        setPaySel(defaultPaySel());
        return;
      }
      setAdvanceMode(false); // a ₹99-advance attempt is now a plain COD order
      const oid = ensureCheckoutOid();
      // COD ships Standard, except Faster on 1–2 book orders.
      codConfirmRef.current = { oid, isFaster: codFaster };
      // --- COD confirmation / review sheet DISABLED for a smoother,
      //     block-free checkout. Previously we wrote the order as
      //     "(unconfirmed)" and showed the COD review sheet, flipping it to
      //     Processing only on confirm. Now we place the order straight away.
      //     Re-enable later by restoring the two commented lines below and
      //     removing the direct handleConfirmCodOrder() call. ---
      // submitToGoogleForm("COD", isFaster, false, oid);
      // setShowCodConfirm(true);
      handleConfirmCodOrder();
    }
  };

  // Shopper confirmed the COD order on the review sheet → flip to Processing
  // (confirmed), notify, and run the success flow.
  const handleConfirmCodOrder = () => {
    const { oid, isFaster } = codConfirmRef.current;
    setShowCodConfirm(false);
    trackPurchase({
      cartItems: cartBooks,
      totalAmount: netPayable,
      paymentId: oid,
    });
    submitToGoogleForm("COD", isFaster, true, oid);
    notifyCODToTelegram(isFaster);
    triggerCODSuccess(isFaster, oid);
  };

  // ── COD above the limit: ask the team first ────────────────────────────────
  const openCodCheck = () => {
    if (!isFormValid()) {
      setCodAsk("");
      showToast(validationMessage(), "error");
      return;
    }
    codAskBefore.current = { faster: fasterDelivery, thunder: thunderPick, gift: giftWrap || giftWrapSelected };
    // COD ships Standard, without gift wrap (same as every COD order)
    setFasterDelivery(false);
    setThunderPick(false);
    setGiftWrap(false);
    setAdvanceMode(false);
    setCodAsk("check");
    trackEvent("cod_ask_opened", { amount: codStdTotal });
  };
  const leaveCodAsk = () => {
    const b = codAskBefore.current;
    if (b) {
      setFasterDelivery(b.faster);
      setThunderPick(b.thunder);
      setGiftWrap(b.gift);
    }
    codAskBefore.current = null;
    setCodAsk("");
  };
  const codOrder = () => ({
    oid: codAskOid,
    phone: String(phone || "").replace(/\D/g, "").slice(-10),
    name,
    address: [fullAddress, city, state, pincode].filter(Boolean).join(", "),
    books: (cartBooks || []).map((b) => ({ id: b.id, name: b.name, qty: b.qty || 1, price: b.discountedPrice, image: typeof b.image === "string" ? b.image : b.image?.src || "" })),
    bill: buildBillSnapshot("COD", false),
  });
  // The row is saved as Unconfirmed; the team's yes turns it into Processing.
  const sendCodAsk = () => {
    const oid = ensureCheckoutOid();
    codConfirmRef.current = { oid, isFaster: false };
    submitToGoogleForm("COD", false, false, oid);
    notifyCODToTelegram(false, { codAsk: true });
    persistLogin();
    const ctx = orderCtx(oid, "COD", false);
    saveCodPending({ ...codOrder(), oid, ctx, sig: codSignature(cartBooks, fullAddress, pincode) });
    setCodAskOid(oid);
    setCodAsk("wait");
    trackEvent("cod_ask_sent", { amount: codTotalWithFee });
  };
  const codAskAnswered = (a) => {
    if (a === "no") {
      clearCodPending();
      // A rejected row is closed: the next try is a new order.
      checkoutOidRef.current = "";
      setCodAsk("no");
      return;
    }
    trackPurchase({ cartItems: cartBooks, totalAmount: netPayable, paymentId: codAskOid });
    redeemCoupon();
    setCodAsk("");
    setShowPaySelect(false);
    triggerCODSuccess(false, codAskOid);
  };
  const codAskToAdvance = () => {
    const asked = readCodPending();
    if (asked) saveCodPending({ ...asked, switched: true });
    leaveCodAsk();
    setPaySel("ADV");
    beginPayment("ADV");
  };

  // Chose a specific UPI app (Paytm / PhonePe / GPay / Other) → log the order
  // with that app as the source, then show the existing UPI QR modal.
  const chooseUpiApp = (app) => {
    // Copy the UPI ID inside this tap (clipboard needs a user gesture): the
    // pay guide opens straight away and says it's already copied.
    copyUpiId(UPI_ID);
    askNotifyPermission();
    try {
      localStorage.setItem("tbx_pref_upi", app);
    } catch {
      /* ignore */
    }
    const ref = ensureCheckoutOid();
    setChosenUpiApp(app);
    setUpiOrderRef(ref);
    setUpiPhase("await");
    setQrUnlocked(false);
    if (advanceMode) {
      // ₹99 advance → record as a COD order with Advance Paid = Yes (no COD
      // fee). Merchant confirms once the ₹99 lands, just like a UPI order.
      const label = `${app} · ₹${codAdvanceAmount} advance (COD)`;
      submitToGoogleForm("COD", fasterDelivery, false, ref, label, true);
      setSuccessPayment("UPI");
      setSuccessPaymentLabel(label);
      setShowPayMethod(false);
      setShowUPIPayment(true);
      return;
    }
    const label = `${app} (UPI)`;
    submitToGoogleForm("UPI", fasterDelivery, false, ref, label);
    setSuccessPayment("UPI");
    setSuccessPaymentLabel(label);
    setShowPayMethod(false);
    setShowUPIPayment(true);
  };

  // Chose a card / net-banking method → show the gift-card instruction step.
  const chooseGiftMethod = (label) => {
    setGiftMethod(label);
    setGiftCode("");
    setPayMethodStage("giftcard");
  };

  // Submit the pasted gift-card code → record the confirmed order with the
  // method + code as the payment source, then show the success receipt.
  const submitGiftCard = () => {
    const code = giftCode.trim();
    if (code.length < 4) {
      showToast("Please paste a valid gift-card code.", "error");
      return;
    }
    const label = `${giftMethod} · Gift card: ${code}`;
    const oid = ensureCheckoutOid();
    try {
      trackPurchase({
        cartItems: cartBooks,
        totalAmount: netPayable,
        paymentId: oid,
      });
    } catch (_) {}
    submitToGoogleForm(giftMethod, fasterDelivery, true, oid, label);
    setShowPayMethod(false);
    setFasterDelivery(fasterDelivery);
    persistLogin();
    setSuccessPayment("UPI");
    setSuccessPaymentLabel(label);
    finishToSuccess(oid, advanceMode ? "ADV" : "UPI");
  };

  // Inline UPI-app pick (from under the Pay Online card) → straight to the QR.
  const selectUpiAppInline = (app) => {
    if (!isFormValid()) {
      showToast(validationMessage(), "error");
      return;
    }
    setAdvanceMode(false);
    setShowPaySelect(false);
    chooseUpiApp(app);
  };

  // Nothing left to pay (wallet / coupon covers it all) → place the order as
  // confirmed right away — no QR, no payment step.
  const isZeroPayable = upiTotalForFlow <= 0;
  const placeZeroOrder = () => {
    const label = "Wallet (fully paid)";
    const oid = ensureCheckoutOid();
    try {
      trackPurchase({
        cartItems: cartBooks,
        totalAmount: 0,
        paymentId: oid,
      });
    } catch (_) {}
    submitToGoogleForm("Wallet", fasterDelivery, true, oid, label);
    if (notifyTelegram) {
      notifyTelegram(
        {
          name,
          phone,
          city,
          pincode,
          address: fullAddress,
          district,
          area,
          ...contactExtra(),
          fasterDelivery,
          giftWrap,
          orderId: oid,
          bill: buildBillSnapshot("UPI", fasterDelivery, false, label),
        },
        "Wallet",
        fasterDelivery,
        giftWrap,
        "",
      ).catch?.(() => {});
    }
    setShowPayMethod(false);
    persistLogin();
    setSuccessPayment("UPI");
    setSuccessPaymentLabel(label);
    finishToSuccess(oid, "UPI");
  };

  const beginPayment = (method) => {
    if (!isFormValid()) {
      showToast(validationMessage(), "error");
      nudgeNext();
      return;
    }
    setPayStarted(true);
    setShowPaySelect(false);
    if (isZeroPayable && method !== "WhatsApp") {
      placeZeroOrder();
      return;
    }
    trackFunnelEvent(EVENTS.PAYMENT_METHOD_SELECTED, {
      method,
      cart_total: finalPayable,
    });
    if (method === "WhatsApp") {
      handleWhatsAppOrderClick();
      return;
    }
    submitAndRoute(method, fasterDelivery);
  };

  const handleCODClick = () => {
    if (codBlocked) return;
    if (!isFormValid()) return;
    // NOTE: Form submission is intentionally NOT here, it now fires inside
    // handleProceedWithFasterDelivery / handleProceedWithoutFasterDelivery
    // so that the sheet captures the user's actual delivery-speed choice.
    setTempPaymentMethod("COD");
    setShowFasterDeliveryModal(true);
    trackFunnelEvent(EVENTS.PAYMENT_METHOD_SELECTED, {
      method: "COD",
      cart_total: finalPayable,
    });
  };

  const handleUPIClick = () => {
    if (!isFormValid()) return;
    // NOTE: Form submission is intentionally NOT here, see handleCODClick.
    setTempPaymentMethod("UPI");
    setShowFasterDeliveryModal(true);
    trackFunnelEvent(EVENTS.PAYMENT_METHOD_SELECTED, {
      method: "UPI",
      cart_total: finalPayable,
    });
  };

  const handleWhatsAppOrderClick = () => {
    if (!isFormValid()) return;
    // WhatsApp-button orders are logged as unconfirmed (name keeps the
    // "(unconfirmed)" tag) until we confirm the chat/payment manually.
    // Generate ONE order id and use it for both the sheet row and the WhatsApp
    // message link (thebookx.in?orderID=…), so the link resolves to this order.
    const orderId = ensureCheckoutOid();
    submitToGoogleForm("WhatsApp", fasterDelivery, false, orderId);
    trackFunnelEvent(EVENTS.PAYMENT_METHOD_SELECTED, {
      method: "WhatsApp",
      cart_total: finalPayable,
    });
    if (handleCODCheckout) {
      handleCODCheckout(
        {
          name,
          phone,
          city,
          pincode,
          address,
          district,
          area,
          ...contactExtra(),
          fasterDelivery,
          giftWrap,
          orderId,
          bill: buildBillSnapshot("WhatsApp", fasterDelivery),
        },
        fasterDelivery,
        giftWrap,
        "WhatsApp",
      );
    }
    onClose();
  };

  // Keep a live reference to the payment handlers so the upsell can proceed
  // with fresh state (e.g. correct totals after adding the upsell book).
  const paymentHandlersRef = useRef({});
  paymentHandlersRef.current = {
    COD: handleCODClick,
    UPI: handleUPIClick,
    WhatsApp: handleWhatsAppOrderClick,
  };

  // Intercept a payment button: if the address is valid and the shopper
  // hasn't already added "The Art of Clarity", show the upsell first.
  // Specific reason the checkout can't proceed, shown as a toast on click.
  const validationMessage = () => {
    if (pincode.length !== 6) return "Please enter a valid 6-digit pincode";
    if (!city.trim()) return "Please enter your city";
    if (!state.trim()) return "Please select your state";
    if (!locInIndia) return "We deliver only within India — please enter an Indian city and state";
    if (addrIssue) return addrIssue.msg;
    if (name.trim().length < 3) return "Please enter the receiver's full name";
    if (!/^[6-9]\d{9}$/.test(phone))
      return "Please enter a valid 10-digit mobile number";
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()))
      return "Please check your email address";
    if (!recvSame && !/^[6-9]\d{9}$/.test(recvPhone))
      return "Please add the receiver's 10-digit number";
    return "Please complete your details to proceed";
  };

  // Address step → "Choose payment method" sheet.
  const goToPaySelect = () => {
    setPaySel(defaultPaySel()); // Pay in two parts by default
    // Delivery speed as picked in the bag (Standard unless the shopper chose
    // Faster there); changeable on that sheet.
    setFasterDelivery(!!initialFaster);
    setThunderPick(!!initialThunder);
    setShowPaySelect(true);
  };

  // Email + alternate-number sheet: slides up once per checkout when either is
  // missing, so most orders carry both. Always skippable.
  const [extraOpen, setExtraOpen] = useState(false);
  const [extraAsk, setExtraAsk] = useState({ email: false, alt: false });
  const [extraErr, setExtraErr] = useState({});
  const extraAskedRef = useRef(false);
  useEffect(() => {
    if (open) extraAskedRef.current = false;
  }, [open]);
  const maybeAskExtraContact = () => {
    if (extraAskedRef.current) return false;
    const ask = {
      email: !email.trim(),
      alt: String(altPhone || "").length !== 10,
    };
    if (!ask.email && !ask.alt) return false;
    extraAskedRef.current = true;
    setExtraAsk(ask);
    setExtraErr({});
    setExtraOpen(true);
    return true;
  };
  const saveExtraContact = () => {
    const em = email.trim();
    const alt = String(altPhone || "");
    const err = {};
    if (em && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em))
      err.email = "That email doesn't look right";
    if (alt && !/^[6-9]\d{9}$/.test(alt))
      err.alt = alt.length < 10 ? "Enter all 10 digits" : "Indian mobile numbers start with 6, 7, 8 or 9";
    else if (alt && alt === phone) err.alt = "Use a different number from your main one";
    if (err.email || err.alt) {
      setExtraErr(err);
      return;
    }
    if (em) {
      try {
        localStorage.setItem("checkoutEmail", em);
      } catch {
        /* ignore */
      }
    }
    setExtraOpen(false);
    setTimeout(goToPaySelect, 220);
  };
  const skipExtraContact = () => {
    // Drop half-typed values so they can't block or end up on the order.
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) setEmail("");
    if (altPhone && !/^[6-9]\d{9}$/.test(altPhone)) setAltPhone("");
    setExtraOpen(false);
    setTimeout(goToPaySelect, 220);
  };

  const attemptPayment = (method) => {
    if (!isFormValid()) {
      showToast(validationMessage(), "error");
      return;
    }
    // The Art of Clarity checkout upsell is disabled — go straight to payment.
    paymentHandlersRef.current[method]?.();
  };

  const proceedPendingPayment = () => {
    const method = pendingMethod;
    setShowUpsell(false);
    setPendingMethod(null);
    // Defer so any cart/total change from accepting the upsell is applied first
    setTimeout(() => paymentHandlersRef.current[method]?.(), 60);
  };

  const acceptUpsell = () => {
    if (artBook) addToCart(ART_ID);
    onUpsellAccept?.(); // tells the bag to apply the ₹40 add-on discount
    trackFunnelEvent(EVENTS.REGULAR_BOOK_ADDED, {
      book: "The Art of Clarity",
      source: "checkout_upsell",
    });
    proceedPendingPayment();
  };

  const declineUpsell = () => {
    trackFunnelEvent(EVENTS.PAYMENT_METHOD_SELECTED, {
      method: pendingMethod,
      upsell: "declined",
    });
    proceedPendingPayment();
  };

  const handleUPIPaymentClick = async () => {
    if (!isFormValid()) return;
    trackFunnelEvent(EVENTS.UPI_PAYMENT_INITIATED, {
      total_amount: finalPayable,
      delivery_type: fasterDelivery ? "faster" : "standard",
    });
    setQrUnlocked(true);
    trackFunnelEvent(EVENTS.UPI_QR_REVEALED, { amount: finalPayable });
  };

  const handleCopyUpiId = () => {
    try {
      navigator.clipboard.writeText(UPI_ID);
    } catch (_) {}
    setUpiCopied(true);
    setTimeout(() => setUpiCopied(false), 3000);
    showToast("UPI ID copied to clipboard", "success");
    trackFunnelEvent(EVENTS.UPI_LINK_COPIED, {});
  };

  const handleDownloadQR = () => {
    const link = document.createElement("a");
    link.href = "/books/uskillbook.png";
    link.download = "thebookx-upi-qr.png";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast("QR code downloaded", "success");
    trackFunnelEvent(EVENTS.UPI_QR_DOWNLOADED, {});
  };

  const clearUpiTimers = () => {
    if (upiPollRef.current.poll) clearInterval(upiPollRef.current.poll);
    if (upiPollRef.current.tick) clearInterval(upiPollRef.current.tick);
    if (upiPollRef.current.to) clearTimeout(upiPollRef.current.to);
    upiPollRef.current = { poll: null, tick: null, to: null };
  };

  // Payment confirmed (admin tapped Passed) → show a success tick INSIDE the
  // UPI modal for ~1.9s, THEN hand off to the order details / success page.
  const finalizeUPISuccess = () => {
    if (successHandedRef.current) return;
    clearUpiTimers();
    // GA purchase — UPI counts only once the payment is confirmed.
    trackPurchase({
      cartItems: cartBooks,
      totalAmount: netPayable,
      paymentId: upiOrderRef || ensureCheckoutOid(),
    });
    persistLogin();
    setSuccessPayment("UPI");
    setUpiPhase("success"); // tick screen renders in the modal
    setTimeout(() => {
      setShowUPIPayment(false);
      finishToSuccess(upiOrderRef, advanceMode ? "ADV" : "UPI");
    }, 1900);
  };

  // The UPI-app verify countdown reached 4:00 → treat the order as confirmed:
  // status → Processing (same as a confirmed order), then the normal success
  // hand-off, which sends the confirmation email (store inbox CC'd).
  // Verifying screen polls this every 5s: a team / Telegram "Passed" mark
  // jumps to success, a "Failed" mark to the failed screen.
  // Remember a UPI payment in progress on this device, so if Chrome reloads
  // the page while the shopper is in their UPI app, the bag can reopen the
  // "Verifying payment" screen (see UpiResume). Cleared when the UPI screen
  // closes for real (paid, switched to COD, or closed): not on a reload.
  const upiWasOpenRef = useRef(false);
  useEffect(() => {
    const oid = String(upiOrderRef || "").trim();
    const ph = String(phone || "").replace(/\D/g, "").slice(-10);
    if (showUPIPayment && oid && ph.length === 10) {
      upiWasOpenRef.current = true;
      savePendingUpi({
        oid,
        phone: ph,
        amount: advanceMode ? codAdvanceAmount : getTotalWithDelivery(fasterDelivery) + addOnsCharge,
        app: chosenUpiApp || "",
        advance: !!advanceMode,
      });
    } else if (!showUPIPayment && upiWasOpenRef.current) {
      upiWasOpenRef.current = false;
      clearPendingUpi();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showUPIPayment, upiOrderRef, chosenUpiApp, advanceMode]);

  const pollUpiStatus = async () => {
    const oid = String(upiOrderRef || "").trim();
    if (!oid || successHandedRef.current) return null;
    try {
      const r = await fetchOrderStatusById(oid);
      if (r?.confirmed) finalizeUPISuccess();
      else if (r?.failed) triggerUpiFailed();
      return r;
    } catch {
      return null;
    }
  };

  const autoConfirmUpi = () => {
    if (successHandedRef.current) return;
    const oid = String(upiOrderRef || "").trim();
    if (oid) {
      fetch("/api/order-write", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: JSON.stringify({
          action: "update",
          orderId: oid,
          data: { "Order Status": "Processing" },
        }),
      }).catch(() => {});
    }
    try {
      trackEvent("upi_auto_confirmed", { order_id: oid, amount: upiTotalForFlow });
    } catch (_) {}
    finalizeUPISuccess();
  };

  // Admin tapped Failed → the payment didn't go through. Show a "transaction
  // failed" screen (order summary + Try again) instead of the success page.
  const triggerUpiFailed = () => {
    clearUpiTimers();
    setUpiPhase("failed");
  };

  // "I've paid, verify status" (after the 30s counter): show a 3s "Checking
  // payment status" loader with one last check. Confirmed → success, Failed →
  // failed screen. Otherwise the order becomes "Unconfirmed (Payment Pending)"
  // — still unconfirmed everywhere (never treated as paid), but the team sees
  // the shopper says they paid — and we move them to their order page.
  const [verifyLoading, setVerifyLoading] = useState(false);
  const handleVerifyPending = async () => {
    if (upiPhase === "rechecking" || successHandedRef.current) return;
    clearUpiTimers();
    setUpiPhase("rechecking");
    // Same full-screen loader as "Placing your order…", over the QR sheet.
    setVerifyLoading(true);
    const oid = String(upiOrderRef || "").trim();
    const t0 = Date.now();
    let r = null;
    try {
      if (oid) r = await fetchOrderStatusById(oid);
    } catch {}
    await new Promise((res) => setTimeout(res, Math.max(0, 3000 - (Date.now() - t0))));
    if (r?.confirmed) {
      setVerifyLoading(false);
      return finalizeUPISuccess();
    }
    if (r?.failed) {
      setVerifyLoading(false);
      return triggerUpiFailed();
    }
    if (oid) {
      fetch("/api/order-write", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true, // the page navigates right after
        body: JSON.stringify({
          action: "update",
          orderId: oid,
          data: { "Order Status": PAYMENT_PENDING_STATUS },
        }),
      }).catch(() => {});
      markPaymentPending(oid);
    }
    persistLogin();
    setSuccessPayment("UPI");
    setShowUPIPayment(false);
    finishToSuccess(oid, advanceMode ? "ADV" : "UPI", { pending: true });
    // Keep the loader up a beat so it hands straight over to the summary.
    setTimeout(() => setVerifyLoading(false), 400);
  };

  // From the failed screen: clear the failed tag back to plain "Unconfirmed"
  // (so the fresh poll doesn't immediately re-fail), then restart the QR /
  // payment step — a new QR + a new Passed/Failed message to the team.
  const handleTryAgainUpi = () => {
    const oid = String(upiOrderRef || "").trim();
    if (oid) {
      // Reset the sheet status so the retry starts from a clean pending state.
      fetch("/api/order-write", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "update",
          orderId: oid,
          data: { "Order Status": "Unconfirmed" },
        }),
      }).catch(() => {});
    }
    clearUpiTimers();
    upiQrNotifiedRef.current = ""; // allow a fresh buttoned Telegram message
    // Re-trigger the QR open effect (resets to await → 2s → counting).
    setShowUPIPayment(false);
    setTimeout(() => setShowUPIPayment(true), 60);
  };

  // Shopper taps "I've paid" — instead of bouncing them to WhatsApp (which left
  // them anxious about a lost payment), optimistically mark the order Processing
  // so they immediately see it's confirmed. We keep polling the sheet in the
  // background, and the team still verifies the UPI payment before dispatch.
  const handleUPIWhatsAppVerify = async () => {
    trackFunnelEvent(EVENTS.UPI_PAYMENT_VERIFIED, {
      amount: finalPayable,
      via: "whatsapp_verify",
    });
    // Build a details-rich message to TheBookX so the team can verify the UPI
    // payment: order id, customer, amount paid, and the full item list.
    const oid = upiOrderRef || "";
    const amountPaid = advanceMode
      ? codAdvanceAmount
      : getTotalWithDelivery(fasterDelivery) + addOnsCharge;
    const itemsList = (cartBooks || [])
      .map((b, i) => {
        const qty = b.qty || b.quantity || 1;
        const unit = b.discountedPrice || b.price || 0;
        return `${i + 1}. ${b.name} × ${qty} = ₹${unit * qty}`;
      })
      .join("\n");
    const msg =
      `Hi TheBookX 👋\n\nI've *paid via UPI* — please verify my payment:\n\n` +
      (oid ? `📦 *Order ID:* ${oid}\n` : "") +
      `👤 *Name:* ${name}\n📱 *Phone:* ${phone}\n` +
      `💳 *Paid:* ₹${amountPaid} (UPI${advanceMode ? " advance" : ""})\n` +
      `🚚 *Delivery:* ${fasterDelivery ? "Faster" : "Standard"}\n\n` +
      `*Items:*\n${itemsList}\n\n` +
      `Please confirm once verified. Thank you! 🙏`;
    window.open(
      `https://wa.me/917710892108?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer",
    );
    // Send the message AND kick off the same auto-verify poll as the Verify
    // button (a 30s status check). The order itself is not finalized here — it
    // flips to confirmed only when our team removes the "(unconfirmed)" tag,
    // which the poll then picks up.
    showToast(
      "Payment details sent on WhatsApp — verifying your payment…",
      "success",
    );
    handleVerifyStatus();
  };

  // Shopper taps the Verify button on the QR screen.
  const handleVerifyUPIPayment = () => {
    if (upiPhase === "timeout") {
      handleUPIWhatsAppVerify();
      return;
    }
    if (upiPhase === "verifying") return; // already checking
    trackFunnelEvent(EVENTS.UPI_PAYMENT_VERIFIED, {
      amount: finalPayable,
      verification_time: verifyTimer,
    });
    setVerifyCountdown(30);
    setUpiPhase("verifying");
  };

  // From the UPI page: shopper has no online-payment option switch to COD
  // and place the order directly (skips the fee-disclosure step).
  // "Can't pay online? Continue with Cash on Delivery" on the UPI screen.
  const switchToCODFromUPI = (confirmed = false) => {
    if (codBlocked) return;
    // Faster / Thunder are online-only: confirm the switch to Standard first.
    if (fasterDelivery && confirmed !== true) {
      setCodSwitch("place");
      return;
    }
    // Gift wrap isn't available with full Cash on Delivery.
    if (giftWrap || giftWrapSelected) {
      setGiftCod("place");
      return;
    }
    setShowUPIPayment(false);
    setAdvanceMode(false);
    trackFunnelEvent(EVENTS.PAYMENT_METHOD_SELECTED, {
      method: "COD_from_UPI",
    });
    const oid = ensureCheckoutOid();
    trackPurchase({
      cartItems: cartBooks,
      totalAmount: netPayable,
      paymentId: oid,
    });
    // Faster delivery is online-only: a COD order always ships Standard, so it
    // is placed (and charged) without the Faster fee.
    if (!codFaster) setFasterDelivery(false);
    setPaySel("COD");
    submitToGoogleForm("COD", codFaster, true, oid);
    triggerCODSuccess(codFaster, oid);
    notifyCODToTelegram(codFaster);
  };  // COD confirmed on the "ships by Standard" sheet from the UPI screen →
  // place it now that Faster / Thunder is off.
  // Gift wrap removed on the gift/COD sheet from the UPI screen → place COD.
  const giftIsOn = giftWrap || giftWrapSelected;
  useEffect(() => {
    if (!giftCodPlaceRef.current || giftIsOn) return;
    giftCodPlaceRef.current = false;
    switchToCODFromUPI(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [giftIsOn]);

  useEffect(() => {
    if (!codPlaceRef.current || fasterDelivery) return;
    codPlaceRef.current = false;
    switchToCODFromUPI(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fasterDelivery]);


  // What still stops a courier from finding the door (null = complete).
  const addrIssue = (() => {
    const t = address.trim();
    const letters = (t.match(/\p{L}/gu) || []).length;
    const words = t.split(/[\s,]+/).filter(Boolean).length;
    if (!t) return { field: "street", msg: "Enter your full address" };
    if (city && t.toLowerCase() === city.trim().toLowerCase())
      return { field: "street", msg: "Add your house, street and area too, not just the city" };
    if (letters < 10 || words < 3)
      return { field: "street", msg: "Add a bit more: house / flat no., street and area" };
    return null;
  })();
  const fullAddress = address;
  const tidyStreet = () =>
    setAddrParts((p) => ({ ...p, street: cleanStreet(p.street, { city, state, pincode }) }));
  const pincodeReady = pincode.length === 6 && isValidPincode;
  // City & state found from the pincode → show one confirmation line instead
  // of two inputs (tap Edit to change them).
  const locLocked = pincodeReady && !isFetchingLocation && !locEditing && !!city && !!state && stateAutoFilled;
  // India-only: typed city/state must not be abroad; a typed state must be an
  // Indian state / UT (a pincode-filled one always is).
  const cityAbroad = !!city.trim() && isForeignPlace(city);
  const stateAbroad =
    !!state.trim() &&
    (isForeignPlace(state) || (!stateAutoFilled && !isIndianState(state)));
  const locInIndia = !cityAbroad && !stateAbroad;

  // Accuracy rules for the delivery form (shown inline once a field is left).
  const nameOk =
    name.trim().length >= 3 && /^[A-Za-z][A-Za-z .']+$/.test(name.trim());
  const phoneOk = /^[6-9]\d{9}$/.test(phone);
  const addrOk = !addrIssue;
  const emailOk =
    !email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const addrStepValid =
    pincodeReady && !!city.trim() && !!state.trim() && locInIndia && addrOk;
  const [touched, setTouched] = useState({});
  // One card open at a time: 1 location · 2 address · 3 contact. 0 = all done,
  // every card folded to its summary (a returning shopper just taps Proceed).
  const locOk = pincodeReady && !!city.trim() && !!state.trim() && locInIndia;
  const recvOk = recvSame || /^[6-9]\d{9}$/.test(recvPhone);
  // The number the courier calls (login number when "Same as login" is ticked).
  const recvNumber = recvSame ? phone : recvPhone;
  const contactOk = nameOk && phoneOk && emailOk && recvOk;
  const firstOpen = !locOk ? 1 : !addrOk ? 2 : 3;
  const [step, setStep] = useState(1);
  const [autoStep, setAutoStep] = useState(true); // off once they tap Change
  const [showEmail, setShowEmail] = useState(false);
  const stepMovedRef = useRef(false);
  // Footer "Continue": take them to the first thing still missing, else down
  // to the add-ons and payment.
  const nudgeNext = () => {
    const body = addrBodyRef.current;
    const bring = (el) => el?.scrollIntoView({ behavior: "smooth", block: "center" });
    if (!locOk) {
      bring(pinInputRef.current);
      pinInputRef.current?.focus();
      if (pincode.length === 6) showToast(validationMessage(), "error");
      return;
    }
    if (addrIssue) {
      setTouched((t) => ({ ...t, street: true }));
      bring(streetRef.current);
      streetRef.current?.focus();
      return;
    }
    if (!contactOk) {
      setTouched((t) => ({ ...t, name: true, phone: true, email: true, recv: true }));
      const el = !nameOk
        ? nameInputRef.current
        : !phoneOk
          ? phoneInputRef.current
          : !emailOk
            ? emailInputRef.current
            : recvInputRef.current;
      bring(el);
      el?.focus();
      return;
    }
    if (payBlockRef.current && body) payBlockRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  // Address + contact done → the add-ons / delivery / payment part appears
  // below (once per opening; choices stay if they go back and edit).
  useEffect(() => {
    if (!open) {
      setPayShown(false);
      setPayStarted(false);
      return;
    }
    if (payShown || returning !== "form" || isFetchingLocation) return;
    if (locOk && addrOk && contactOk) {
      tidyStreet();
      goToPaySelect();
      setPayShown(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, payShown, returning, isFetchingLocation, locOk, addrOk, contactOk]);
  // One bar from the first box to placing the order, filling per input.
  const addrLetters = (address.match(/\p{L}/gu) || []).length;
  const flowParts = [
    [15, pincodeReady ? (locOk ? 1 : 0.5) : pincode.length / 12],
    [20, !locOk ? 0 : addrOk ? 1 : Math.min(0.9, addrLetters / 25)],
    [10, nameOk ? 1 : Math.min(0.8, name.trim().length / 8)],
    [10, phoneOk ? 1 : phone.length / 12],
    [5, phoneOk && recvOk ? 1 : 0],
    [15, payShown ? 1 : 0],
    [10, payShown && paySel ? 1 : 0],
    [15, payStarted ? 1 : 0],
  ];
  const flowPct = Math.round(flowParts.reduce((n, [w, f]) => n + w * Math.max(0, Math.min(1, f)), 0));
  const flowLabel = payStarted
    ? "Placing your order"
    : payShown
      ? "Add-ons, delivery & payment"
      : locOk && addrOk
        ? "Contact details"
        : "Delivery address";
  const goStep = (n) => {
    stepMovedRef.current = true;
    setAutoStep(false);
    if (n === 3) setShowEmail(!!email.trim());
    setStep(n);
  };
  const focusStep = (field) => {
    const el = { house: houseRef, street: streetRef, mark: markRef, name: nameInputRef, phone: phoneInputRef, email: emailInputRef }[field]?.current;
    el?.focus();
  };
  // The one footer button: finish this card, or say exactly what it needs.
  const finishStep = () => {
    if (step === 1) {
      if (locOk) goStep(!addrOk ? 2 : contactOk ? 0 : 3);
      return true;
    }
    if (step === 2) {
      if (addrIssue) {
        setTouched((t) => ({ ...t, house: true, street: true, mark: true }));
        focusStep(addrIssue.field);
      } else goStep(!locOk ? 1 : contactOk ? 0 : 3);
      return true;
    }
    if (!locOk || !addrOk) {
      goStep(firstOpen);
      return true;
    }
    if (!contactOk) {
      setTouched((t) => ({ ...t, name: true, phone: true, email: true, recv: true }));
      if (!emailOk) setShowEmail(true);
      if (step !== 3) goStep(3);
      else if (nameOk && phoneOk && emailOk) recvInputRef.current?.focus();
      else focusStep(!nameOk ? "name" : !phoneOk ? "phone" : "email");
      return true;
    }
    return false; // everything checks out → payment
  };
  // Returning shopper: once their details + the pincode lookup have landed,
  // fold everything if it checks out, else open the first card that needs them.
  useEffect(() => {
    if (returning !== "loading" || !prefillDone) return;
    const resolving =
      pincode.length === 6 && (isFetchingLocation || (!city && !pincodeError));
    if (resolving) return;
    setReturning("form");
    setStep(addrStepValid && contactOk ? 0 : firstOpen);
  }, [returning, prefillDone, pincode, isFetchingLocation, city, pincodeError, addrStepValid, contactOk, firstOpen]);
  // Location-first step: shown until they pin, skip, or already have an address.
  const showLocate = false; // map / locate-first step hidden for now
  useEffect(() => {
    if (open) return;
    setLocSkipped(false);
    setPinFill("");
    setGpsPos(null);
    setStep(1);
    setAutoStep(true);
    setTouched({});
    stepMovedRef.current = false;
  }, [open]);
  // Area found (from the pin or a typed pincode) → open the next card.
  useEffect(() => {
    if (!open || returning !== "form" || step !== 1 || !autoStep) return undefined;
    if (showLocate || pinFill === "wait" || !locLocked) return undefined;
    const t = setTimeout(() => {
      stepMovedRef.current = true;
      setStep(firstOpen === 1 ? 2 : firstOpen);
      setShowEmail(!!email.trim());
    }, 500);
    return () => clearTimeout(t);
  }, [open, returning, step, autoStep, showLocate, pinFill, locLocked, firstOpen, email]);
  // Newly opened card: bring it to the top and put the cursor in its first
  // empty box.
  useEffect(() => {
    if (!open || !stepMovedRef.current) return undefined;
    const t = setTimeout(() => {
      const body = addrBodyRef.current;
      const card = body?.querySelector(".stp.is-open:not(.is-plain)");
      if (!card) {
        body?.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const top = card.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 12;
      body.scrollTo({ top, behavior: "smooth" });
      [...card.querySelectorAll("input:not([type=checkbox]):not(:disabled), textarea")]
        .find((el) => !el.value)
        ?.focus({ preventScroll: true });
    }, 60);
    return () => clearTimeout(t);
  }, [open, step]);
  useEffect(() => {
    if ((pinFill !== "wait" && pinFill !== "street") || pinReading || !geoPos) return;
    setPinFill(pinAddr && !pinAddr.abroad && pinAddr.postcode?.length === 6 ? "done" : "nopin");
    if (!pinAddr || pinAddr.abroad) return;
    // Pinned first → the map's pincode. Typed one already → theirs stays.
    if (pinAddr.postcode?.length === 6 && (pinFill === "wait" || pincode.length !== 6)) setPincode(pinAddr.postcode);
    setAddrParts((p) => (p.street.trim() ? p : { ...p, street: streetFromPin(pinAddr, city) }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pinFill, pinReading, pinAddr, geoPos]);
  const touch = (k) => setTouched((t) => (t[k] ? t : { ...t, [k]: true }));
  const fieldErr = {
    name:
      touched.name && !nameOk
        ? "Enter the receiver's full name"
        : "",
    phone:
      touched.phone && !phoneOk
        ? !phone
          ? "Enter a 10-digit mobile number"
          : phone.length < 10
          ? `${10 - phone.length} more digit${10 - phone.length === 1 ? "" : "s"} needed`
          : "Indian mobile numbers start with 6, 7, 8 or 9"
        : "",
    email: touched.email && !emailOk ? "That email doesn't look right" : "",
    addr: touched.street && addrIssue ? addrIssue.msg : "",
    recv:
      touched.recv && !recvOk
        ? !recvPhone
          ? "Enter the receiver's number, or tick Same as login number"
          : recvPhone.length < 10
          ? `${10 - recvPhone.length} more digit${10 - recvPhone.length === 1 ? "" : "s"} needed`
          : "Indian mobile numbers start with 6, 7, 8 or 9"
        : "",
  };
  // What the shopper saves against MRP — shown in the footer when no
  // offer/coupon saving badge is there to show.
  const mrpSaving = Math.max(
    0,
    Math.round(
      (cartBooks || []).reduce((sum, b) => {
        const q = Number(b?.qty ?? b?.quantity ?? 1) || 1;
        const unit = Number(
          b?.originalPrice ?? b?.mrp ?? b?.price ?? b?.discountedPrice ?? 0,
        );
        return sum + unit * q;
      }, 0) - (Number(totalDiscounted) || 0),
    ),
  );
  const offerSaving = activeOfferDiscount + couponDiscount;

  const isFormValid = () =>
    Boolean(
      pincode.length === 6 &&
        state &&
        locInIndia &&
        nameOk &&
        phoneOk &&
        emailOk &&
        recvOk &&
        city &&
        addrOk,
    );

  const phoneError =
    phone.length > 0 && phone.length < 10
      ? `${10 - phone.length} more digit${10 - phone.length === 1 ? "" : "s"} needed`
      : "";

  // Payment parts, shown inline under the contact details (no second sheet).
  const giftConfetti = (
    <>
              {/* Gift wrap on → a light confetti shower; fades out when off. */}
              <AnimatePresence>
                {giftWrap && (
                  <motion.div
                    className="gw-confetti"
                    aria-hidden="true"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1, transition: { duration: 0.25 } }}
                    exit={{ opacity: 0, transition: { duration: 0.6 } }}
                  >
                    {/* Continuous, gentle fall: staggered start times
                        and varied speeds so it streams instead of bursting. */}
                    {Array.from({ length: 24 }).map((_, i) => (
                      <i
                        key={i}
                        style={{
                          left: `${(i * 37) % 100}%`,
                          animationDelay: `${((i * 0.43) % 5).toFixed(2)}s`,
                          animationDuration: `${5 + ((i * 7) % 10) / 3}s`,
                          background: [
                            "#fb8500",
                            "#ffb703",
                            "#16a34a",
                            "#e11d48",
                            "#3b82f6",
                            "#a855f7",
                          ][i % 6],
                          "--rot": `${(i * 53) % 360}deg`,
                          "--drift": `${((i % 5) - 2) * 14}px`,
                        }}
                        className={i % 3 === 0 ? "round" : ""}
                      />
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
    </>
  );
  const paySelBody = (
              <div className="pay-sel" ref={paySelRef}>
                {/* Where it's going — the route strip, like a delivery app */}
                <div className="sw-route">
                  <span className="sw-route-line" aria-hidden="true">
                    <i />
                    <i />
                  </span>
                  <span className="sw-route-txt">
                    <span>
                      <b>TheBookX</b> · ships within a day
                    </span>
                    <span className="sw-route-to">
                      <b>{String(name || "").trim().split(/\s+/)[0] || "Deliver"}</b>
                      {" | "}
                      {[address, city, pincode].filter(Boolean).join(", ")}
                    </span>
                  </span>
                  <button type="button" className="sw-route-edit" onClick={() => setShowPaySelect(false)}>
                    Change
                  </button>
                </div>
                {isZeroPayable && (
                  <div className="pay-zero">
                    <span className="pay-zero-ic">
                      <CheckCircle2 size={22} />
                    </span>
                    <span className="pay-zero-txt">
                      <strong>Nothing to pay — you&apos;re all covered</strong>
                      <span>
                        Your wallet{appliedCoupon ? " and coupon" : ""} cover
                        this whole order. Tap Place order to confirm it.
                      </span>
                    </span>
                  </div>
                )}

                {/* Order-by stripe: dates for this address + delivery type */}
                <DeliveryEtaStripe
                  faster={fasterDelivery}
                  thunder={thunderOn}
                  address={{ pincode, state, city }}
                  className="chk-eta"
                />

                {/* Delivery type: Standard + Faster as rows of one card */}
                <div className="dtype" role="radiogroup" aria-label="Delivery type">
                  <span className="dtype-head">Delivery type</span>
                  {/* Current delivery type — a highlighted stripe above Faster
                      delivery so shoppers always see the included standard option
                      (free). Dims when Faster is the active choice. */}
                  <button
                    type="button"
                    role="radio"
                    aria-checked={!fasterDelivery}
                    className={`dstripe dstripe-pick${fasterDelivery ? " muted" : " on"}`}
                    onClick={() => {
                      if (fasterDelivery) {
                        setFasterDelivery(false);
                        buzz(8);
                      }
                    }}
                    data-no-busy
                  >
                    <span className={`dstripe-radio${!fasterDelivery ? " on" : ""}`} aria-hidden="true">
                      {!fasterDelivery && <Check size={12} strokeWidth={3.5} />}
                    </span>
                    <span className="fdx-txt">
                      <span className="fdx-title">
                        Standard delivery <Truck size={15} className="fdx-zap std" />
                      </span>
                      <span className="fdx-sub">Arrives {stdEtaText}</span>
                    </span>
                    <span className={`fdx-price${stdPrice > 0 ? "" : " std"}`}>{stdPrice > 0 ? `₹${stdPrice}` : "FREE"}</span>
                  </button>

                  {/* Faster delivery — opt-in (Standard by default); ticking it
                      adds the priority fee to the bill live. Online only. */}
                  <div className={`fdx${fasterDelivery && !thunderOn ? " on" : ""}${paySel === "COD" ? " off" : ""}`}>
                    <button
                      type="button"
                      className="fdx-main"
                      role="radio"
                      aria-checked={fasterDelivery && !thunderOn}
                      onClick={() => {
                        if (fasterDelivery && !thunderOn) return;
                        pickFastSpeed(false);
                      }}
                    >
                      <span className={`dstripe-radio fdx-radio${fasterDelivery && !thunderOn ? " on" : ""}`} aria-hidden="true">
                        {fasterDelivery && !thunderOn && <Check size={12} strokeWidth={3.5} />}
                      </span>
                      <span className="fdx-txt">
                        <span className="fdx-title">
                          Faster delivery <Zap size={15} className="fdx-zap" />
                        </span>
                        <span className="fdx-sub">
                          {paySel === "COD"
                            ? `Pay online or ₹${codAdvanceAmount} now · not with Cash on Delivery`
                            : `Arrives ${fastEtaText}`}
                        </span>
                      </span>
                      <span className="fdx-price">
                        {regularFasterExtra > 0 && expressWas(totalDiscounted + (Number(walletTopUp) || 0)) > 0 && (
                          <s>₹{expressWas(totalDiscounted + (Number(walletTopUp) || 0))}</s>
                        )}{" "}
                        {regularFasterExtra > 0 ? `${fasterReplacesStandard ? "" : "+"}₹${regularFasterExtra}` : "Free"}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="fdx-info"
                      aria-label="What is Faster delivery?"
                      aria-expanded={fasterTip}
                      onClick={() => setFasterTip((v) => !v)}
                      onBlur={() => setFasterTip(false)}
                    >
                      <Info size={16} />
                    </button>
                    <AnimatePresence initial={false}>
                      {fasterTip && (
                        <motion.p
                          className="fdx-tip"
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.18 }}
                        >
                          Packed first, sent by priority post. Arrives {fastEtaText}.
                        </motion.p>
                      )}
                    </AnimatePresence>
                  </div>

                  {/* Thunder — India Post 24/48 Speed Post, metro pincodes only */}
                  {thunderOk && (
                    <div className={`fdx thd${thunderOn ? " on" : ""}${paySel === "COD" ? " off" : ""}`}>
                      <button
                        type="button"
                        className="fdx-main"
                        role="radio"
                        aria-checked={thunderOn}
                        onClick={() => {
                          if (thunderOn) return;
                          pickFastSpeed(true);
                        }}
                        data-no-busy
                      >
                        <span className={`dstripe-radio fdx-radio${thunderOn ? " on" : ""}`} aria-hidden="true">
                          {thunderOn && <Check size={12} strokeWidth={3.5} />}
                        </span>
                        <span className="fdx-txt">
                          <span className="fdx-title">
                            {tEta.name}{" "}
                            <span className="thd-badge" aria-hidden="true">
                              <Zap size={13} strokeWidth={2.4} />
                            </span>
                          </span>
                          <span className="fdx-sub">
                            {paySel === "COD"
                              ? `Pay online or ₹${codAdvanceAmount} now · not with Cash on Delivery`
                              : `Arrives ${tEta.days === 1 ? "tomorrow, " : ""}${tEta.dateText}`}
                          </span>
                        </span>
                        <span className="fdx-price">+₹{thunderExtra}</span>
                      </button>
                      <button
                        type="button"
                        className="fdx-info"
                        aria-label="What is Thunder delivery?"
                        aria-expanded={thunderTip}
                        onClick={() => setThunderTip((v) => !v)}
                        onBlur={() => setThunderTip(false)}
                      >
                        <Info size={16} />
                      </button>
                      <AnimatePresence initial={false}>
                        {thunderTip && (
                          <motion.p
                            className="fdx-tip thd-tip"
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -4 }}
                            transition={{ duration: 0.18 }}
                          >
                            Packed first and sent by India Post Speed Post. Arrives {tEta.dateText}
                            {tEta.days === 1 ? " (ordered before 12 noon)" : ""}. If it&apos;s late, we refund your
                            delivery charges back to your account (not if nobody&apos;s available to receive it).
                          </motion.p>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </div>

                {/* Payment methods — full-width selectable cards. */}
                <div className="pay-methods" hidden={isZeroPayable}>
                  <span className="deliv-addon-head pay-methods-head">
                    Payment method
                  </span>
                  {/* Pay Online (recommended, selected by default) */}
                  <button
                    type="button"
                    onClick={() => {
                      setPaySel("UPI");
                    }}
                    className={`pay-method pm2 pm-pop${paySel === "UPI" ? " selected" : ""}`}
                    style={{ "--pm-i": 0 }}
                  >
                    <span className="pm2-main">
                      <span className="pm2-titlerow">
                        <span className="pm2-upi">
                          <svg width="18" height="18" viewBox="0 0 24 24">
                            <path d="M4 4 L13 12 L4 20 Z" fill="#ff8500" />
                            <path d="M9 4 L18 12 L9 20 Z" fill="#0a8f0c" />
                          </svg>
                        </span>
                        <span className="pm2-title">Pay Online</span>
                      </span>
                      <span className="pay-perks">
                        <span className="pay-perk pay-perk-ic pay-perk-bm">
                          <span className="pay-perk-pop" aria-hidden="true"><Bookmark size={12} strokeWidth={2.4} fill="currentColor" /></span>
                          Free bookmark
                        </span>
                        <span className="pay-perk pay-perk-ic">
                          <Banknote size={13} strokeWidth={2.2} aria-hidden="true" />
                          No COD fee
                        </span>
                      </span>
                    </span>
                    <span className="pm2-pricecol">
                      <span className="pm2-strike">₹{codTotalWithFee}</span>
                      <span className="pm2-price">₹{upiTotalForFlow}</span>
                    </span>
                    <span
                      className={`pay-method-radio${paySel === "UPI" ? " on" : ""}`}
                      aria-hidden="true"
                    >
                      {paySel === "UPI" && <Check size={13} strokeWidth={3} />}
                    </span>
                  </button>

                  {/* UPI apps are chosen on the next step (after Continue). */}

                  {/* Pay in two parts — ₹99 online now + rest at delivery */}
                  <div
                    className={`pay-method pay-method-split pm-pop${paySel === "ADV" ? " selected" : ""}`}
                    style={{ "--pm-i": 1 }}
                  >
                    <button
                      type="button"
                      className="pay-method-splittop pm2"
                      onClick={() => setPaySel("ADV")}
                    >
                      <span className="pm2-main">
                        <span className="pm2-titlerow">
                          <span className="pm2-upi">
                            <svg width="18" height="18" viewBox="0 0 24 24">
                              <path d="M4 4 L13 12 L4 20 Z" fill="#ff8500" />
                              <path d="M9 4 L18 12 L9 20 Z" fill="#0a8f0c" />
                            </svg>
                          </span>
                          <span className="pm2-title">Pay in two parts</span>
                        </span>
                        <span className="pay-perks">
                          <span className="pay-perk pay-perk-ic pay-perk-bm">
                            <span className="pay-perk-pop" aria-hidden="true"><Bookmark size={12} strokeWidth={2.4} fill="currentColor" /></span>
                            Free bookmark
                          </span>
                          <span className="pay-perk pay-perk-ic pay-perk-blue">
                            <Truck size={13} strokeWidth={2.2} aria-hidden="true" />
                            Rest at delivery
                          </span>
                        </span>
                      </span>
                      <span className="pm2-pricecol">
                        <span className="pm2-price">₹{codAdvanceAmount}</span>
                        <span className="pm2-pricenote">now</span>
                      </span>
                      <span
                        className={`pay-method-radio${paySel === "ADV" ? " on" : ""}`}
                        aria-hidden="true"
                      >
                        {paySel === "ADV" && <Check size={13} strokeWidth={3} />}
                      </span>
                    </button>
                    {paySel === "ADV" && (
                      <div className="pay-split2" aria-label={`₹${codAdvanceAmount} now with UPI, ₹${advanceAtDoor} at delivery`}>
                        <span className="pay-split2-seg on">
                          <b>₹{codAdvanceAmount}</b>
                          <small>now · UPI</small>
                        </span>
                        <span className="pay-split2-plus" aria-hidden="true">+</span>
                        <span className="pay-split2-seg">
                          <b>₹{advanceAtDoor}</b>
                          <small>at delivery</small>
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Cash on Delivery — unavailable with Faster delivery */}
                  <button
                    type="button"
                    onClick={() => {
                      if (codBlocked) {
                        setCodAsk("limit");
                        trackEvent("cod_limit_shown", { amount: codStdTotal });
                        return;
                      }
                      if (fasterDelivery) {
                        setCodSwitch("select");
                        return;
                      }
                      if (giftWrap || giftWrapSelected) {
                        setGiftCod("select");
                        return;
                      }
                      setPaySel("COD");
                    }}
                    className={`pay-method pm2 pm-pop${paySel === "COD" ? " selected" : ""}${codBlocked ? " pm2-blocked" : ""}`}
                    style={{ "--pm-i": 2 }}
                  >
                    <span className="pm2-main">
                      <span className="pm2-titlerow">
                        <span className="pm2-upi pay-ic-cod">
                          <svg
                            width="18"
                            height="18"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="#0a8f0c"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <rect x="2" y="6" width="20" height="12" rx="2" />
                            <circle cx="12" cy="12" r="2.5" />
                          </svg>
                        </span>
                        <span className="pm2-title">Cash on Delivery</span>
                      </span>
                      <span className="pay-perks">
                        {codBlocked ? (
                          <span className="pay-perk pay-perk-ic pay-perk-red">
                            Needs our approval above ₹{COD_MAX_ORDER - 1}
                          </span>
                        ) : fasterDelivery ? (
                          <span className="pay-perk pay-perk-ic pay-perk-red">
                            Ships by Standard delivery · +₹{codFeeStd} COD fees
                          </span>
                        ) : proActive ? (
                          <span className="pay-perk">No COD fee · Member</span>
                        ) : (
                          <span className="pay-perk pay-perk-ic pay-perk-red">
                            <Banknote size={13} strokeWidth={2.2} aria-hidden="true" />
                            +₹{codFeeStd} COD fees
                          </span>
                        )}
                      </span>
                    </span>
                    {!codBlocked && (
                      <span className="pm2-pricecol">
                        <span className="pm2-price">₹{codStdTotal}</span>
                      </span>
                    )}
                    <span
                      className={`pay-method-radio${paySel === "COD" ? " on" : ""}`}
                      aria-hidden="true"
                    >
                      {paySel === "COD" && <Check size={13} strokeWidth={3} />}
                    </span>
                  </button>
                </div>

                {/* More books like the ones in the bag — 2-row scrolling grid,
                    20 at a time (more load as the row scrolls). */}
                {checkoutRecos.length > 0 && (
                  <CheckoutAddMore
                    list={checkoutRecos}
                    title="Complete your order"
                    subtitle="Picked for your bag · ships in the same parcel"
                  />
                )}

                {/* Coins toggle (default off) */}
                {walletBalance > 0 && (
                  <label className="pay-sel-coins">
                    <span className="wc-icon">
                      <Wallet size={16} />
                    </span>
                    <span className="wc-apply-txt">
                      <span className="wc-bal">
                        Use wallet balance · ₹{walletBalance}
                      </span>
                      <span className="wc-apply-note">
                        {isWalletCoupon
                          ? `Full wallet unlocked — applying ₹${walletAppliedTotal}, rest payable`
                          : walletEnabled
                            ? `Applying ₹${walletApplied} to this order`
                            : `You can use up to ₹${maxWalletUsable} on this order`}
                      </span>
                    </span>
                    <span
                      className={`wc-switch${walletEnabled ? " on" : ""}`}
                      aria-hidden="true"
                    >
                      <span className="wc-knob">
                        {walletEnabled && <Check size={11} strokeWidth={3} />}
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      className="wc-switch-input"
                      checked={walletEnabled}
                      onChange={(e) => setWalletEnabled(e.target.checked)}
                    />
                  </label>
                )}


                {/* Add-ons — 2×2 grid of dashed cards (solid when active). */}
                <div className="pa-grid-block">
                  <span className="deliv-addon-head">Make it special</span>
                  <div className="pa-grid">
                    <div
                      className={`pa-card pa-card-gift${giftWrap ? " on" : ""}`}
                      role="button"
                      tabIndex={0}
                      aria-pressed={giftWrap}
                      onClick={() => {
                        buzz(giftWrap ? 8 : [12, 40, 12]);
                        if (!giftWrap) setGiftMsgOpen(true);
                        setGiftWrap((v) => !v);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          buzz(giftWrap ? 8 : [12, 40, 12]);
                          if (!giftWrap) setGiftMsgOpen(true);
                          setGiftWrap((v) => !v);
                        }
                      }}
                    >
                      <span className="pa-card-top">
                        <span className="pa-card-ic">
                          <Gift size={18} />
                        </span>
                        <span className={`pa-check${giftWrap ? " on" : ""}`}>
                          {giftWrap && <Check size={12} strokeWidth={3} />}
                        </span>
                      </span>
                      <span className="pa-card-name">Gift wrap</span>
                      <span className="pa-card-sub">
                        {giftWrap && giftMessage.trim()
                          ? "Message added ✓"
                          : "Wrapped with a note"}
                      </span>
                      <span className="pa-card-price">+₹{giftWrapCharge}</span>
                      {/* CTA lives inside the card — opens the note editor. */}
                      {giftWrap && (
                        <button
                          type="button"
                          className="pa-gift-cta"
                          onClick={(e) => {
                            e.stopPropagation();
                            setGiftMsgOpen(true);
                          }}
                        >
                          <MessageSquare size={12} />
                          {giftMessage.trim()
                            ? "Edit gift message"
                            : "Add a gift message"}
                        </button>
                      )}
                    </div>

                    <div
                      className={`pa-card pa-card-static${bookmarkQty > 0 ? " on" : ""}`}
                    >
                      <span className="pa-card-top">
                        <span className="pa-card-ic">
                          <Bookmark size={18} />
                        </span>
                        <span
                          className={`pa-card-price${bookmarkCharge > 0 ? "" : " free"}`}
                        >
                          {bookmarkCharge > 0 ? `+₹${bookmarkCharge}` : "FREE"}
                        </span>
                      </span>
                      <span className="pa-card-name">Bookmarks</span>
                      <span className="pa-card-sub">
                        {paySel === "COD"
                          ? "1 free with COD · pay online for 2"
                          : "Free with your order"}
                      </span>
                      <AnimatePresence>
                        {bmFx && (
                          <motion.span
                            key={bmFx.k}
                            className="bm-fly"
                            aria-hidden="true"
                            initial={
                              bmFx.dir === "up"
                                ? { y: 18, opacity: 0, scale: 0.5, rotate: -14 }
                                : { y: -44, opacity: 1, scale: 1, rotate: 10 }
                            }
                            animate={
                              bmFx.dir === "up"
                                ? {
                                    y: [18, -48, -40],
                                    opacity: [0, 1, 0],
                                    scale: [0.5, 1.1, 1],
                                    rotate: [-14, 8, 4],
                                  }
                                : { y: 14, opacity: 0, scale: 0.4, rotate: -8 }
                            }
                            transition={{ duration: 0.75, ease: "easeOut" }}
                            onAnimationComplete={() =>
                              setBmFx((f) => (f && f.k === bmFx.k ? null : f))
                            }
                          >
                            <span className="bm-fly-tassel" />
                            <span className="bm-fly-body" />
                          </motion.span>
                        )}
                      </AnimatePresence>
                      <span className="pa-stepper pa-card-stepper">
                        <button
                          type="button"
                          className="pa-step-btn"
                          onClick={() => {
                            if (bookmarkQty === 0) return;
                            buzz(6);
                            setBmFx({ k: Date.now(), dir: "down" });
                            setBookmarkQty((q) => Math.max(0, q - 1));
                          }}
                          disabled={bookmarkQty === 0}
                          aria-label="Remove a bookmark"
                        >
                          −
                        </button>
                        <motion.span
                          key={bookmarkQty}
                          className="pa-step-n"
                          initial={{ scale: 1.7, color: "#fb8500" }}
                          animate={{ scale: 1, color: "#1c1814" }}
                          transition={{ type: "spring", stiffness: 500, damping: 16 }}
                          aria-live="polite"
                        >
                          {bookmarkQty}
                        </motion.span>
                        <button
                          type="button"
                          className="pa-step-btn"
                          onClick={() => {
                            if (bookmarkQty >= maxBookmarks) {
                              showToast(
                                paySel === "COD"
                                  ? "Only 1 bookmark per Cash on Delivery order. Pay online to add 2."
                                  : "Up to 10 bookmarks per order.",
                                "info",
                              );
                              return;
                            }
                            buzz(12);
                            setBmFx({ k: Date.now(), dir: "up" });
                            setBookmarkQty((q) => Math.min(maxBookmarks, q + 1));
                          }}
                          disabled={bookmarkQty >= maxBookmarks}
                          aria-label="Add a bookmark"
                        >
                          +
                        </button>
                      </span>
                    </div>

                    {appliedCoupon ? (
                      <div className="pa-card pa-card-static on">
                        <span className="pa-card-top">
                          <span className="pa-card-ic">
                            <Tag size={18} />
                          </span>
                          <button
                            type="button"
                            className="pa-card-link"
                            onClick={removeCoupon}
                          >
                            Remove
                          </button>
                        </span>
                        <span className="pa-card-name">{appliedCoupon.code}</span>
                        <span className="pa-card-sub pa-card-save">
                          {isWalletCoupon
                            ? `Wallet unlocked · ₹${walletAppliedTotal}`
                            : `You saved ₹${couponDiscount}`}
                        </span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className={`pa-card${activeOfferDiscount > 0 ? " on pa-card-applied" : ""}`}
                        onClick={openCouponSheet}
                      >
                        <span className="pa-card-top">
                          <span className="pa-card-ic">
                            {activeOfferDiscount > 0 ? (
                              <Check size={18} strokeWidth={3} />
                            ) : (
                              <Tag size={18} />
                            )}
                          </span>
                          <ChevronRight size={16} className="pa-card-chev" />
                        </span>
                        {activeOfferDiscount > 0 ? (
                          <>
                            <span className="pa-card-name">
                              {offerLabel || `₹${activeOfferDiscount} OFF`}{" "}
                              applied
                            </span>
                            <span className="pa-card-sub pa-card-save">
                              Cart reward · tap to try a coupon
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="pa-card-name">Apply coupon</span>
                            <span className="pa-card-sub">
                              Have a code? Save more
                            </span>
                          </>
                        )}
                      </button>
                    )}

                    {/* Safe packaging — ticked by default on this screen. */}
                    <div
                      className={`pa-card pa-card-pack${packOn ? " on" : ""}`}
                      role="checkbox"
                      tabIndex={0}
                      aria-checked={packOn}
                      onClick={() => {
                        packTouchedRef.current = true;
                        buzz(8);
                        setPackOn((v) => !v);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          packTouchedRef.current = true;
                          setPackOn((v) => !v);
                        }
                      }}
                    >
                      <span className="pa-card-top">
                        <span className="pa-card-ic">
                          <PackageCheck size={18} />
                        </span>
                        <span className={`pa-check${packOn ? " on" : ""}`}>
                          {packOn && <Check size={12} strokeWidth={3} />}
                        </span>
                      </span>
                      <span className="pa-card-name pa-card-name-info">
                        Safe packaging
                        <InfoTip text={PACK_INFO} label="What is safe packaging?" />
                      </span>
                      <span className="pa-card-sub">
                        {packPrice === 0
                          ? "Free from ₹599 to ₹899"
                          : packOn
                            ? "Extra padding, no damage"
                            : totalDiscounted < 599
                              ? "Free from ₹599"
                              : "Normal packaging"}
                      </span>
                      <span className={`pa-card-price${packPrice === 0 ? " free" : ""}`}>
                        {packPrice === 0 ? "FREE" : `+₹${packPrice}`}
                      </span>
                    </div>

                    <button
                      type="button"
                      className={`pa-card${resellNote ? " on" : ""}`}
                      onClick={() => setResellOpen(true)}
                    >
                      <span className="pa-card-top">
                        <span className="pa-card-ic">
                          <Receipt size={18} />
                        </span>
                        <ChevronRight size={16} className="pa-card-chev" />
                      </span>
                      <span className="pa-card-name">Reselling?</span>
                      <span className="pa-card-sub">
                        {resellNote || "Add your margin to the invoice"}
                      </span>
                    </button>
                  </div>

                  {/* Gift-note editor — opened from the CTA inside the gift card;
                      saved with the order and shown on the order details page. */}
                  {giftWrap && giftMsgOpen && (
                    <div className="gift-msg">
                      <div className="gift-msg-field gift-msg-ph">
                        <span className="gift-recv-note">
                          The gift goes to this number — check it&apos;s right.
                        </span>
                        <ReceiverField
                          same={recvSame}
                          onSame={setRecvSame}
                          value={recvPhone}
                          onChange={setRecvPhone}
                          onBlur={() => touch("recv")}
                          err={fieldErr.recv}
                          login={phone}
                          compact
                          title="Gift receiver's number"
                        />
                      </div>
                      <div className="gift-msg-field">
                        <span className="gift-msg-label">
                          <span>Gift message</span>
                          <span className="gift-msg-count">
                            {giftMessage.length}/200
                          </span>
                        </span>
                        <textarea
                          className="gift-msg-input"
                          placeholder="Write a short note to include with the gift…"
                          value={giftMessage}
                          maxLength={200}
                          rows={2}
                          autoFocus
                          onChange={(e) => setGiftMessage(e.target.value)}
                        />
                        <button
                          type="button"
                          className="gift-msg-save"
                          onClick={() => {
                            if (!recvOk) {
                              touch("recv");
                              return;
                            }
                            setGiftMsgOpen(false);
                          }}
                        >
                          <Check size={13} strokeWidth={3} />
                          {giftMessage.trim() ? "Save note" : "Done"}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
  );
  const payFooter = (
              <div className="pay-sel-footer">
                <AnimatePresence>
                  {payMore && (
                    <motion.button
                      type="button"
                      className="scroll-more"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      onClick={() => scrollMore(paySelRef)}
                      aria-label="More options below"
                    >
                      More options <ChevronDown size={14} strokeWidth={2.6} />
                    </motion.button>
                  )}
                </AnimatePresence>
                {tooManyOneRupee && (
                  <div className="onerupee-limit-note">
                    Only 1 book at ₹1 is allowed per order. Please remove the
                    extra ₹1 book{oneRupeeQty > 2 ? "s" : ""} to continue.
                  </div>
                )}
                <div className="pay-sel-footer-row af-foot">
                  <span className="af-foot-l">
                    <span className="af-foot-amt">
                      <b>
                        ₹{isZeroPayable ? 0 : paySel === "COD" ? codTotalWithFee : upiTotalForFlow}
                      </b>
                      {(offerSaving > 0 || mrpSaving > 0) && (
                        <small>₹{offerSaving > 0 ? offerSaving : mrpSaving} saved</small>
                      )}
                    </span>
                    {onViewBill && (
                      <button
                        type="button"
                        className="af-foot-bill"
                        onClick={() =>
                          onViewBill(
                            paySel === "COD"
                              ? buildBillSnapshot("COD", codFaster)
                              : paySel === "ADV"
                                ? buildBillSnapshot("COD", fasterDelivery, true)
                                : buildBillSnapshot("UPI", fasterDelivery),
                          )
                        }
                        data-no-busy
                      >
                        View bill <ChevronRight size={14} />
                      </button>
                    )}
                  </span>
                  <span className="pay-wa-wrap">
                    <AnimatePresence>
                      {payWaHint && (
                        <motion.span
                          className="wa-tip pay-wa-tip"
                          role="tooltip"
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: 4 }}
                          transition={{ duration: 0.2 }}
                        >
                          <FaWhatsapp size={16} />
                          <span>
                            Prefer to order on WhatsApp?
                            <small>We&apos;ll help you place it</small>
                          </span>
                        </motion.span>
                      )}
                    </AnimatePresence>
                    <button
                      type="button"
                      className="pay-sel-wa-ic"
                      onMouseEnter={() => setPayWaHint(true)}
                      onMouseLeave={() => setPayWaHint(false)}
                      onFocus={() => setPayWaHint(true)}
                      onBlur={() => setPayWaHint(false)}
                      onClick={() => {
                        setPayWaHint(false);
                        setSupportOpen(true);
                      }}
                      aria-label="Need help? Order on WhatsApp"
                      title="Need support?"
                    >
                      <FaWhatsapp size={20} color="#25D366" />
                    </button>
                  </span>
                  <button
                    type="button"
                    onPointerDown={() => {
                      payTappedRef.current = true;
                      setPayWaHint(false);
                    }}
                    className="pri-mid-btn pay-confirm-btn af-proceed"
                    disabled={(!paySel && !isZeroPayable) || tooManyOneRupee}
                    onClick={() =>
                      (paySel || isZeroPayable) &&
                      !tooManyOneRupee &&
                      beginPayment(paySel || "UPI")
                    }
                  >
                    <span className="flex flex-row items-center justify-center gap-6">
                      {tooManyOneRupee
                        ? "Remove extra ₹1 book to continue"
                        : isZeroPayable
                          ? "Place order · ₹0"
                          : paySel === "UPI"
                          ? `Pay & save ₹${codFeeAmount}`
                          : paySel === "ADV"
                            ? `Pay ₹${codAdvanceAmount} advance`
                            : paySel === "COD"
                              ? "Cash on Delivery"
                              : "Select a payment method"}
                      {(paySel || isZeroPayable) && !tooManyOneRupee && (
                        <ArrowRight size={18} strokeWidth={2.5} />
                      )}
                    </span>
                  </button>
                </div>
              </div>
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="bill-modal-overlay"
          onClick={onClose}
          style={{ maxWidth: "980px", margin: "0 auto" }}
        >
          <motion.div
            className="bill-modal ckm addr-modal"
            onClick={(e) => e.stopPropagation()}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.4, ease: "easeOut" }}
          >
            <div className="bill-header sw-head">
              <button type="button" className="sw-back" aria-label="Back to bag" onClick={onClose}>
                <ArrowLeft size={20} />
              </button>
              <span className="sw-head-txt">
                <b>Checkout</b>
                <small>
                  To pay ₹{payShown ? (isZeroPayable ? 0 : paySel === "COD" ? codTotalWithFee : upiTotalForFlow) : getTotalWithDelivery(false) + addOnsCharge}
                  {(offerSaving > 0 || mrpSaving > 0) && (
                    <em> · ₹{offerSaving > 0 ? offerSaving : mrpSaving} saved</em>
                  )}
                </small>
              </span>
              <FastCheckout />
            </div>
            <FlowBar pct={flowPct} label={flowLabel} />
            {giftConfetti}

            <div className="address-form-content" ref={addrBodyRef}>
              {/* Returning shopper: skeleton while their details load … */}
              {returning === "loading" && (
                <div className="af-card rc-skel" aria-busy="true" aria-label="Loading your details">
                  <span className="rc-sk rc-sk-t" />
                  <span className="rc-sk rc-sk-l" />
                  <span className="rc-sk rc-sk-m" />
                  <span className="rc-sk rc-sk-s" />
                  <span className="rc-sk-chips">
                    <span className="rc-sk" />
                    <span className="rc-sk" />
                    <span className="rc-sk" />
                  </span>
                </div>
              )}
              <div className="af-form" hidden={returning !== "form"}>
              {/* One page, top to bottom: pincode → full address → contact →
                  add-ons, delivery and payment. Each part appears once the one
                  above is done; the bar at the top fills as they go. */}
              <section className="ck-sec">
                <h3 className="ck-h">
                  <MapPin size={16} /> Delivery address
                </h3>
              {/* Pincode → City → State on one equal-width row. City & State
                  stay collapsed until a valid 6-digit pincode, then glide in. */}
              <div className={`addr-loc-row${pincodeReady ? " ready" : ""}${locLocked ? " locked" : ""}`}>
                <div className="input-group addr-loc-cell">
                  <label htmlFor="addr-pin">Pincode</label>
                  <span className="af-pin-field">
                    <input
                      id="addr-pin"
                      className={`sec-mid-btn width100 ${!isValidPincode && pincode ? "error-border" : ""}`}
                      placeholder="6-digit pincode"
                      value={pincode}
                      maxLength={6}
                      onChange={handlePincodeChange}
                      ref={pinInputRef}
                      enterKeyHint="done"
                      onKeyDown={(e) => goNext(e, null)}
                      inputMode="numeric"
                      autoComplete="postal-code"
                      aria-busy={isFetchingLocation}
                    />
                    {isFetchingLocation ? (
                      <Loader2 size={17} className="af-pin-spin" aria-label="Finding your area" />
                    ) : pincodeReady && city ? (
                      <CheckCircle2 size={17} className="af-pin-ok" aria-hidden="true" />
                    ) : null}
                  </span>
                </div>

                <div
                  className={`input-group addr-loc-cell${pincodeReady ? "" : " collapsed"}`}
                  aria-hidden={!pincodeReady}
                >
                  <label>City / District</label>
                  <input
                    list="cities"
                    className={`sec-mid-btn width100${cityAbroad ? " error-border" : ""}${stateAutoFilled && city ? " addr-locked" : ""}`}
                    placeholder="Enter your city"
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    disabled={stateAutoFilled && !!city}
                    tabIndex={pincodeReady ? 0 : -1}
                  />
                  <datalist id="cities">
                    {CITIES.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>

                <div
                  className={`input-group addr-loc-cell${pincodeReady ? "" : " collapsed"}`}
                  aria-hidden={!pincodeReady}
                >
                  <label className="addr-state-label">
                    State
                    {stateAutoFilled && state && (
                      <span className="addr-state-lock">
                        <Check size={11} strokeWidth={3} /> auto-filled
                      </span>
                    )}
                  </label>
                  <input
                    list="states"
                    className={`sec-mid-btn width100 ${!state || stateAbroad ? "error-border" : ""}${stateAutoFilled && state ? " addr-locked" : ""}`}
                    placeholder={
                      isFetchingLocation ? "Fetching…" : "Type your state"
                    }
                    value={state}
                    onChange={(e) => {
                      setState(e.target.value);
                      setStateAutoFilled(false);
                    }}
                    disabled={stateAutoFilled && !!state}
                    tabIndex={pincodeReady ? 0 : -1}
                  />
                  <datalist id="states">
                    {INDIAN_STATES.map((s) => (
                      <option key={s} value={s} />
                    ))}
                  </datalist>
                </div>
              </div>

              <AnimatePresence initial={false}>
                {locLocked && (
                  <motion.div
                    className="af-loc-line"
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.22 }}
                  >
                    <CheckCircle2 size={14} className="af-loc-ic" aria-hidden="true" />
                    <span className="af-loc-txt">
                      Delivering to <b>{city}, {state}</b>
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>
              {pincodeReady && !state && (
                <span className="addr-hint">
                  Please select your state for smooth delivery.
                </span>
              )}
              {pincodeReady && !locInIndia && (
                <span className="dd-err">
                  We deliver only within India. Please enter an Indian city and state.
                </span>
              )}
              {pinFill === "wait" && (
                <span className="lf-note" role="status">
                  <Loader2 size={14} className="lf-spin" /> Reading your area from the map…
                </span>
              )}
              {pinFill === "nopin" && pincode.length !== 6 && (
                <span className="lf-note" role="status">
                  <MapPin size={14} /> Your spot is saved. Please type your pincode.
                </span>
              )}
                <AnimatePresence initial={false}>
                  {locOk && (
                    <motion.div
                      className="input-group ck-addr"
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                    >
                      <label htmlFor="ck-full-addr">
                        Full address <span className="red">*</span>
                      </label>
                      <textarea
                        id="ck-full-addr"
                        ref={streetRef}
                        rows={3}
                        className={`sec-mid-btn width100 ck-addr-input${fieldErr.addr ? " error-border" : ""}`}
                        placeholder="e.g. Flat 101, SD Residency, 2nd Cross, RG Brindavan Layout, near Wipro Gate"
                        value={addrParts.street}
                        autoComplete="street-address"
                        enterKeyHint="next"
                        aria-invalid={!!fieldErr.addr}
                        onChange={(e) =>
                          setAddrParts({ ...EMPTY_PARTS, noHouse: true, street: e.target.value.replace(/\n+/g, ", ") })
                        }
                        onKeyDown={(e) => goNext(e, nameInputRef)}
                        onBlur={() => {
                          tidyStreet();
                          touch("street");
                        }}
                      />
                      {fieldErr.addr ? (
                        <span className="dd-err">{fieldErr.addr}</span>
                      ) : (
                        <span className="ck-addr-hint">
                          House / flat no., building, street and a landmark. We add {city || "your city"}, {state || "state"} and {pincode} for you.
                        </span>
                      )}
                      <MapPinField
                        pinned={!!geoPos}
                        warn={geoPos && pinAddr?.postcode && pincode.length === 6 && pinAddr.postcode !== pincode ? pinAddr.postcode : ""}
                        onOpen={() => {
                          trackEvent("map_pin_open", { source: "checkout" });
                          setMapPickOpen(true);
                        }}
                        onClear={() => setGeoPos(null)}
                      />
                      <MapPinPicker
                        open={mapPickOpen}
                        locate
                        initial={geoPos}
                        searchQuery={[pincode, city, state, "India"].filter(Boolean).join(", ")}
                        onClose={() => setMapPickOpen(false)}
                        onConfirm={(pos) => {
                          setGeoPos(pos);
                          setPinFill("street"); // fills the address only when it is empty
                          setMapPickOpen(false);
                        }}
                      />
                      {needsEnglish(addrParts.street) && (
                        <span className="addr-en">
                          We&apos;ll save this in English as: <b>{address}</b>
                        </span>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </section>

              <AnimatePresence initial={false}>
                {locOk && addrOk && (
                  <motion.section
                    className="ck-sec"
                    initial={{ opacity: 0, y: 14 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 14 }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                  >
                    <h3 className="ck-h">
                      <User size={16} /> Contact details
                    </h3>
                    <div className="flex flex-row justify-between gap-12 addr-contact-row">
                      <div className="input-group">
                        <label>
                          Receiver&apos;s full name <span className="red">*</span>
                        </label>
                        <span className="dd-field">
                          <input
                            className={`sec-mid-btn width100${fieldErr.name ? " error-border" : ""}`}
                            placeholder="Receiver's full name"
                            value={nameTyped}
                            autoComplete="name"
                            autoCapitalize="words"
                            ref={nameInputRef}
                            enterKeyHint="next"
                            onKeyDown={(e) => goNext(e, phoneInputRef)}
                            aria-invalid={!!fieldErr.name}
                            onChange={(e) =>
                              setName(e.target.value.replace(/[^\p{L}\p{M}\u200C\u200D .']/gu, ""))
                            }
                            onBlur={() => touch("name")}
                          />
                          <AnimatePresence>
                            {nameOk && (
                              <motion.span
                                className="dd-tick"
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                exit={{ scale: 0 }}
                              >
                                <Check size={12} strokeWidth={3.5} />
                              </motion.span>
                            )}
                          </AnimatePresence>
                        </span>
                        {fieldErr.name && (
                          <span className="dd-err">{fieldErr.name}</span>
                        )}
                        {needsEnglish(nameTyped) && (
                          <span className="addr-en">
                            Saved in English as: <b>{name}</b>
                          </span>
                        )}
                      </div>

                      <div className="input-group">
                        <span className="addr-recv-head">
                          <label>
                            Login number <span className="red">*</span>
                          </label>
                          <InfoTip text={LOGIN_INFO} label="What is the login number?" />
                        </span>
                        <span className="dd-field dd-field-phone">
                          <span className="dd-prefix" aria-hidden="true">
                            +91
                          </span>
                          <input
                            className={`sec-mid-btn width100${fieldErr.phone ? " error-border" : ""}`}
                            placeholder="10-digit mobile"
                            value={phone}
                            maxLength={15}
                            inputMode="numeric"
                            autoComplete="tel-national"
                            ref={phoneInputRef}
                            enterKeyHint={normalizePhone(phone).length === 10 ? "next" : "done"}
                            onKeyDown={(e) => goNext(e, emailInputRef)}
                            aria-invalid={!!fieldErr.phone}
                            onChange={handlePhoneChange}
                            onPaste={handlePhonePaste}
                            onBlur={() => touch("phone")}
                          />
                          <AnimatePresence>
                            {phoneOk && (
                              <motion.span
                                className="dd-tick"
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                exit={{ scale: 0 }}
                              >
                                <Check size={12} strokeWidth={3.5} />
                              </motion.span>
                            )}
                          </AnimatePresence>
                        </span>
                        {fieldErr.phone ? (
                          <span className="dd-err">{fieldErr.phone}</span>
                        ) : (
                          !phoneOk &&
                          phoneError && (
                            <span className="dd-hint">{phoneError}</span>
                          )
                        )}
                      </div>
                    </div>

                    {/* Receiver number — right under the login number. */}
                    <ReceiverField
                      same={recvSame}
                      onSame={setRecvSame}
                      value={recvPhone}
                      onChange={setRecvPhone}
                      onBlur={() => touch("recv")}
                      err={fieldErr.recv}
                      login={phone}
                      inputRef={recvInputRef}
                    />

                    {/* Alternate number — inline, right under name & phone */}
                    <AnimatePresence initial={false}>
                      {(altModalOpen || altPhone) && (
                        <motion.div
                          className="input-group addr-alt-inline"
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.25, ease: "easeOut" }}
                        >
                          <label>
                            Alternate number{" "}
                            <span className="font-10 gray-500">(optional)</span>
                          </label>
                          <span className="addr-alt-field">
                            <span className="addr-alt-cc">+91</span>
                            <input
                              className="sec-mid-btn width100"
                              placeholder="Second number for delivery"
                              value={altPhone}
                              maxLength={15}
                              inputMode="numeric"
                              autoComplete="tel"
                              onFocus={() => setAltModalOpen(true)}
                              onChange={(ev) => setAltPhone(normalizePhone(ev.target.value))}
                            />
                            <button
                              type="button"
                              className="addr-alt-x"
                              aria-label="Remove alternate number"
                              onClick={() => {
                                setAltPhone("");
                                setAltModalOpen(false);
                              }}
                            >
                              <X size={15} />
                            </button>
                          </span>
                          {altPhone && altPhone.length > 0 && altPhone.length < 10 && (
                            <span className="dd-err">Enter all 10 digits</span>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>

                    {/* Email — here only when we already have one to check. A missing
                        one is asked for once, on the sheet after Proceed. */}
                    {showEmail && (
                      <div className="input-group" style={{ marginTop: 12 }}>
                        <label>
                          Email{" "}
                          <span className="font-10 gray-500">(optional)</span>
                        </label>
                        <input
                          className={`sec-mid-btn width100${fieldErr.email ? " error-border" : ""}`}
                          type="email"
                          placeholder="you@example.com"
                          value={email}
                          inputMode="email"
                          autoComplete="email"
                          autoCapitalize="off"
                          autoCorrect="off"
                          aria-invalid={!!fieldErr.email}
                          ref={emailInputRef}
                          enterKeyHint="done"
                          onKeyDown={(e) => goNext(e, null)}
                          onChange={(e) => setEmail(e.target.value)}
                          onBlur={() => touch("email")}
                        />
                        {fieldErr.email ? (
                          <span className="dd-err">{fieldErr.email}</span>
                        ) : (
                          <span className="font-10 gray-500 mt-4">
                            For order updates &amp; tracking only — no spam.
                          </span>
                        )}
                      </div>
                    )}
                    <div className="ck-dob">{dobField}</div>
                  </motion.section>
                )}
              </AnimatePresence>

              {/* Add-ons, delivery speed and payment — right below, no new sheet. */}
              {payShown && (
                <div className="pay-sel-modal af-inline-pay" ref={payBlockRef}>
                  <h3 className="ck-h ck-h-pay">
                    <Sparkles size={16} /> Add-ons, delivery &amp; payment
                  </h3>
                  {paySelBody}
                </div>
              )}
              </div>
              {/* /af-form */}

              {/* Delivery speed moved to its own step, shown when the shopper
                  taps "Choose payment method" (see showSpeedModal). */}
            </div>


            {/* Fixed footer — total + proceed stay pinned, form scrolls above */}
            <div className={`addr-footer${payShown ? " is-pay" : ""}`}>
              {payShown ? payFooter : (
              <div className="af-foot">
                <span className="af-foot-l">
                  <span className="af-foot-amt">
                    <b>₹{getTotalWithDelivery(false) + addOnsCharge}</b>
                    {(offerSaving > 0 || mrpSaving > 0) && (
                      <small>₹{offerSaving > 0 ? offerSaving : mrpSaving} saved</small>
                    )}
                  </span>
                  {onViewBill && (
                    <button
                      type="button"
                      className="af-foot-bill"
                      onClick={() => onViewBill(buildBillSnapshot("UPI", false))}
                      data-no-busy
                    >
                      View bill <ChevronRight size={14} />
                    </button>
                  )}
                </span>
              {returning !== "loading" && (
                <LoadingButton
                  className="pri-mid-btn af-proceed"
                  disabled={isFetchingLocation}
                  onClick={nudgeNext}
                >
                  <span className="flex flex-row items-center justify-center gap-6">
                    Continue
                    <ArrowRight size={18} strokeWidth={2.5} />
                  </span>
                </LoadingButton>
              )}
              </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}

      {/* ========== Review & confirm address (slide-up) ========== */}
      <AnimatePresence key="ck-sheet-1">
        {addrConfirmOpen && (
          <motion.div
            className="bill-modal-overlay"
            style={{
              zIndex: 2147483000,
              maxWidth: "980px",
              margin: "0 auto",
              background: "rgba(0, 0, 0, 0.55)",
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={closeAddrConfirm}
          >
            <motion.div
              className="bill-modal ckm ac-modal"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bill-header">
                <span className="flex items-center gap-8">
                  <span className="weight-600 font-16">
                    Review your details
                  </span>
                </span>
                <span className="cursor-pointer" onClick={closeAddrConfirm}>
                  <X size={16} />
                </span>
              </div>

              <div className="ac-body">
                <p className="ac-intro">
                  Please double-check everything below — this is where your order
                  will be delivered.
                </p>

                <div className="ac-card">
                  <div className="ac-row">
                    <span className="ac-row-ic">
                      <User size={15} />
                    </span>
                    <span className="ac-row-main">
                      <span className="ac-row-lbl">Name</span>
                      <span className="ac-row-val">{name || "—"}</span>
                    </span>
                  </div>
                  <div className="ac-row">
                    <span className="ac-row-ic">
                      <Phone size={15} />
                    </span>
                    <span className="ac-row-main">
                      <span className="ac-row-lbl">Phone</span>
                      <span className="ac-row-val">
                        {phone}
                        {altPhone && altPhone.length === 10
                          ? ` · Alt ${altPhone}`
                          : ""}
                      </span>
                    </span>
                  </div>
                  {email.trim() && (
                    <div className="ac-row">
                      <span className="ac-row-ic">
                        <Mail size={15} />
                      </span>
                      <span className="ac-row-main">
                        <span className="ac-row-lbl">Email</span>
                        <span className="ac-row-val">{email.trim()}</span>
                      </span>
                    </div>
                  )}
                  <div className="ac-row">
                    <span className="ac-row-ic">
                      <MapPin size={15} />
                    </span>
                    <span className="ac-row-main">
                      <span className="ac-row-lbl">Delivery address</span>
                      <span className="ac-row-val">
                        {address}
                        {address ? ", " : ""}
                        {city}
                        {city ? ", " : ""}
                        {state} — {pincode}
                      </span>
                    </span>
                  </div>
                  <div className="ac-row">
                    <span className="ac-row-ic">
                      {fasterDelivery ? (
                        <Zap size={15} />
                      ) : (
                        <Truck size={15} />
                      )}
                    </span>
                    <span className="ac-row-main">
                      <span className="ac-row-lbl">Delivery speed</span>
                      <span className="ac-row-val">
                        {fasterDelivery
                          ? `Faster delivery · ${fasterDays}`
                          : `Standard delivery · ${standardDays}`}
                      </span>
                    </span>
                  </div>
                  <div className="ac-row ac-row-total">
                    <span className="ac-row-ic">
                      <Tag size={15} />
                    </span>
                    <span className="ac-row-main">
                      <span className="ac-row-lbl">Total payable</span>
                      <span className="ac-row-val green weight-700">
                        ₹{getTotalWithDelivery(fasterDelivery) + addOnsCharge}
                      </span>
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  className="ac-edit-link"
                  onClick={closeAddrConfirm}
                >
                  Need to change something? Edit details
                </button>
              </div>

              <div className="ac-footer">
                <button
                  type="button"
                  className={`pri-big-btn width100 ac-confirm-btn${
                    addrConfirmReady ? "" : " loading"
                  }`}
                  disabled={!addrConfirmReady}
                  onClick={() => {
                    if (!addrConfirmReady) return;
                    closeAddrConfirm();
                    setPaySel(defaultPaySel());
                    setShowPaySelect(true);
                  }}
                >
                  {addrConfirmReady ? (
                    <span className="flex flex-row items-center justify-center gap-6">
                      Confirm &amp; choose payment
                      <ArrowRight size={18} strokeWidth={2.5} />
                    </span>
                  ) : (
                    <span className="flex flex-row items-center justify-center gap-8">
                      <span className="ac-countdown" aria-hidden="true">
                        {addrConfirmCount}
                      </span>
                      Reviewing your details…
                    </span>
                  )}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========== Email + alternate number (after Proceed, skippable) ======
          Same bottom sheet as the other checkout prompts (cdp / psh). */}
      <Fragment key="extra-contact-sheet">
      {extraOpen &&
        typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            <motion.div
              key="extra-contact"
              className="cdp-back cdp-back-full"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={skipExtraContact}
            >
              <motion.div
                className="cdp psh psh-full xc-sheet"
                role="dialog"
                aria-modal="true"
                aria-labelledby="xc-h"
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
              >
                <button type="button" className="cdp-x" onClick={skipExtraContact} aria-label="Close">
                  <X size={18} />
                </button>
                <div className="psh-head">
                  {extraAsk.email ? <Mail size={22} aria-hidden="true" /> : <Phone size={22} aria-hidden="true" />}
                  <h3 id="xc-h">{extraAsk.email ? "Get order updates" : "Add a backup number"}</h3>
                </div>
                <p>
                  {extraAsk.email && extraAsk.alt
                    ? "Your bill and tracking link on email, and a second number so the courier can always reach you."
                    : extraAsk.email
                      ? "We'll send your bill and tracking link to your inbox."
                      : "A second number so the courier can always reach you."}
                </p>
                {extraAsk.email && (
                  <div className="input-group xc-field">
                    <label className="flex flex-row gap-4 flex-center items-center">
                      <Mail size={14} />
                      Email
                    </label>
                    <input
                      className={`sec-mid-btn width100${extraErr.email ? " error-border" : ""}`}
                      type="email"
                      placeholder="you@example.com"
                      value={email}
                      inputMode="email"
                      autoComplete="email"
                      autoCapitalize="off"
                      autoCorrect="off"
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (extraErr.email) setExtraErr((x) => ({ ...x, email: "" }));
                      }}
                    />
                    {extraErr.email && <span className="dd-err">{extraErr.email}</span>}
                  </div>
                )}
                {extraAsk.alt && (
                  <div className="input-group xc-field">
                    <label className="flex flex-row gap-4 flex-center items-center">
                      <Phone size={14} />
                      Alternate number
                    </label>
                    <span className="addr-alt-field">
                      <span className="addr-alt-cc">+91</span>
                      <input
                        className={`sec-mid-btn width100${extraErr.alt ? " error-border" : ""}`}
                        placeholder="Second number for delivery"
                        value={altPhone}
                        maxLength={15}
                        inputMode="numeric"
                        autoComplete="tel"
                        onChange={(ev) => {
                          setAltPhone(normalizePhone(ev.target.value));
                          if (extraErr.alt) setExtraErr((x) => ({ ...x, alt: "" }));
                        }}
                      />
                    </span>
                    {extraErr.alt && <span className="dd-err">{extraErr.alt}</span>}
                  </div>
                )}
                <button type="button" className="cdp-save" data-no-busy onClick={saveExtraContact}>
                  {(extraAsk.email && email.trim()) || (extraAsk.alt && altPhone)
                    ? "Save & continue"
                    : "Continue"}
                  <ArrowRight size={16} strokeWidth={2.4} />
                </button>
                <button type="button" className="cdp-skip" onClick={skipExtraContact}>
                  Skip for now
                </button>
              </motion.div>
            </motion.div>
          </AnimatePresence>,
          document.body,
        )}
      </Fragment>

      {/* ========== Delivery-speed step (after "Choose payment method") ====== */}
      <AnimatePresence key="ck-sheet-2">
        {showSpeedModal && (
          <motion.div
            className="bill-modal-overlay"
            style={{ zIndex: 2147483002, maxWidth: "980px", margin: "0 auto" }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowSpeedModal(false)}
          >
            <motion.div
              className="bill-modal ckm addr-modal"
              onClick={(e) => e.stopPropagation()}
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.4, ease: "easeOut" }}
            >
              <div className="bill-header">
                <span className="flex items-center gap-8">
                  <span className="weight-600 font-16">Delivery speed</span>
                  <span className="ps-step-badge">Step 2/2</span>
                  <FastCheckout />
                </span>
                <span
                  className="cursor-pointer"
                  onClick={() => setShowSpeedModal(false)}
                >
                  <X size={16} />
                </span>
              </div>
              <div className="address-form-content flex flex-col gap-12">
                {(() => {
                  // Standard delivery is always FREE. For >₹1000 carts the
                  // "standard charge" is really the Handling & Care fee — show it
                  // on its own line so delivery never looks chargeable.
                  const handlingAmt = isCareFeeBand(totalDiscounted, oneRupeeQty > 0)
                    ? standardDeliveryCharge
                    : 0;
                  const stdDelivAmt = handlingAmt > 0 ? 0 : standardDeliveryCharge;
                  return (
                    <>
                      <p className="dspick-lead">
                        How soon would you like your books?
                      </p>
                      <div className="dspick-list">
                        {/* Standard */}
                        <button
                          type="button"
                          className={`dspick-opt${!fasterDelivery ? " on" : ""}`}
                          onClick={() => setFasterDelivery(false)}
                        >
                          <span className="dspick-ic">
                            <Truck size={20} />
                          </span>
                          <span className="dspick-main">
                            <span className="dspick-top">
                              <span className="dspick-name">
                                Standard Delivery
                              </span>
                            </span>
                            <span className="dspick-sub">Arrives in {standardDays}</span>
                          </span>
                          <span
                            className={`dspick-radio${!fasterDelivery ? " on" : ""}`}
                          >
                            {!fasterDelivery && (
                              <Check size={13} strokeWidth={3} />
                            )}
                          </span>
                        </button>

                        {/* Faster */}
                        <button
                          type="button"
                          className={`dspick-opt${fasterDelivery ? " on" : ""}`}
                          onClick={() => setFasterDelivery(true)}
                        >
                          <span className="dspick-ic paid">
                            <Zap size={20} />
                          </span>
                          <span className="dspick-main">
                            <span className="dspick-top">
                              <span className="dspick-name">
                                Faster Delivery
                                <span className="dspick-tag">Priority</span>
                              </span>
                              <span className="dspick-price">
                                +₹
                                {fasterExtra}
                              </span>
                            </span>
                            <span className="dspick-sub">
                              Arrives in {fasterDays} · jumps the queue
                            </span>
                          </span>
                          <span
                            className={`dspick-radio${fasterDelivery ? " on" : ""}`}
                          >
                            {fasterDelivery && <Check size={13} strokeWidth={3} />}
                          </span>
                        </button>
                      </div>

                      <div className="dspick-total">
                        <span>Order total</span>
                        <span className="dspick-total-amt">
                          ₹
                          {Math.round(
                            getTotalWithDelivery(fasterDelivery),
                          ).toLocaleString("en-IN")}
                        </span>
                      </div>
                    </>
                  );
                })()}
                <LoadingButton
                  className="pri-big-btn width100"
                  onClick={() => {
                    setShowSpeedModal(false);
                    setShowPaySelect(true);
                  }}
                >
                  <span className="flex flex-row items-center justify-center gap-6">
                    Choose payment method
                    <ArrowRight size={18} strokeWidth={2.5} />
                  </span>
                </LoadingButton>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========== COD ships Standard (Faster / Thunder are online-only) ==========
          Keyed Fragment: the outer AnimatePresence drops un-keyed portals. */}
      <Fragment key="cod-switch-sheet">
      {codSwitch &&
        typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            <motion.div
              key="cod-switch"
              className="cdp-back cdp-back-full"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setCodSwitch(null)}
            >
              <motion.div
                className="cdp psh psh-full"
                role="dialog"
                aria-modal="true"
                aria-labelledby="cod-sw-h"
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
              >
                <button type="button" className="cdp-x" onClick={() => setCodSwitch(null)} aria-label="Close">
                  <X size={18} />
                </button>
                <div className="psh-head">
                  <Banknote size={22} aria-hidden="true" />
                  <h3 id="cod-sw-h">Cash on Delivery ships by Standard</h3>
                </div>
                <p>
                  {thunderOn ? tEta.name : "Faster delivery"} is for online payments. With Cash on Delivery
                  your order switches to Standard delivery.
                </p>
                <ul className="psh-bill">
                  <li>
                    <span>
                      <Truck size={16} aria-hidden="true" /> Standard delivery
                    </span>
                    <b>{stdPrice > 0 ? `+₹${stdPrice}` : stdEtaText}</b>
                  </li>
                  <li className="is-off">
                    <span>
                      {thunderOn ? <CloudLightning size={16} aria-hidden="true" /> : <Zap size={16} aria-hidden="true" />}
                      {thunderOn ? `${tEta.name} removed` : "Faster delivery removed"}
                    </span>
                    <b>−₹{fasterExtra}</b>
                  </li>
                  {codFeeStd > 0 && (
                    <li>
                      <span>
                        <Banknote size={16} aria-hidden="true" /> Cash on Delivery fee
                      </span>
                      <b>+₹{codFeeStd}</b>
                    </li>
                  )}
                  <li className="is-total">
                    <span>Pay at your door</span>
                    <b>₹{codStdTotal}</b>
                  </li>
                </ul>
                <button
                  type="button"
                  className="cdp-save"
                  data-no-busy
                  onClick={() => {
                    const mode = codSwitch;
                    setCodSwitch(null);
                    setFasterDelivery(false);
                    setThunderPick(false);
                    buzz(8);
                    // Place once Standard is applied (next render), so the
                    // COD fee and total are worked out on the Standard bill.
                    if (mode === "place") codPlaceRef.current = true;
                    else setPaySel("COD");
                  }}
                >
                  <Banknote size={16} strokeWidth={2.4} />
                  Switch to Cash on Delivery · ₹{codStdTotal}
                </button>
                <button type="button" className="cdp-skip" onClick={() => setCodSwitch(null)}>
                  Keep {thunderOn ? tEta.name : "Faster delivery"} · pay online
                </button>
              </motion.div>
            </motion.div>
          </AnimatePresence>,
          document.body,
        )}
      </Fragment>

      {/* ========== COD above the limit ========== */}
      <Fragment key="cod-ask">
        {codAsk === "limit" ? (
          <CodLimitSheet
            limit={COD_MAX_ORDER}
            advance={codAdvanceAmount}
            atDoor={advanceAtDoor}
            fee={codFeeStd}
            onAdvance={codAskToAdvance}
            onAsk={openCodCheck}
            onClose={() => setCodAsk("")}
          />
        ) : codAsk ? (
          <CodRequest
            stage={codAsk}
            order={codOrder()}
            advance={codAdvanceAmount}
            dropped={[
              codAskBefore.current?.faster && (codAskBefore.current.thunder ? tEta.name : "Faster delivery"),
              codAskBefore.current?.gift && "Gift wrap",
            ].filter(Boolean)}
            onSend={sendCodAsk}
            onAnswer={codAskAnswered}
            onAdvance={codAskToAdvance}
            onLater={() => window.location.assign(`/profile/${String(phone || "").replace(/\D/g, "").slice(-10)}/orders/${encodeURIComponent(codAskOid)}`)}
            onClose={leaveCodAsk}
          />
        ) : null}
      </Fragment>

      {/* ========== Gift wrap needs a prepaid / ₹99-advance order ========== */}
      <Fragment key="gift-cod-sheet">
      {giftCod &&
        typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            <motion.div
              key="gift-cod"
              className="cdp-back cdp-back-full"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setGiftCod(null)}
            >
              <motion.div
                className="cdp psh psh-full"
                role="dialog"
                aria-modal="true"
                aria-labelledby="gift-cod-h"
                initial={{ y: 40, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                onClick={(e) => e.stopPropagation()}
              >
                <button type="button" className="cdp-x" onClick={() => setGiftCod(null)} aria-label="Close">
                  <X size={18} />
                </button>
                <div className="psh-head">
                  <Gift size={22} aria-hidden="true" />
                  <h3 id="gift-cod-h">Gift wrap isn&apos;t available with Cash on Delivery</h3>
                </div>
                <p>
                  We pack gifts specially before dispatch, so a gift-wrapped order needs a small advance.
                  Pay <b>₹{codAdvanceAmount} now</b> and the rest at delivery, or pay the full amount online.
                </p>
                <button
                  type="button"
                  className="cdp-save"
                  data-no-busy
                  onClick={() => {
                    const mode = giftCod;
                    setGiftCod(null);
                    buzz(8);
                    if (mode === "place") setShowUPIPayment(false);
                    setPaySel("ADV");
                  }}
                >
                  <Gift size={16} strokeWidth={2.4} />
                  Keep gift wrap · pay ₹{codAdvanceAmount} now, rest at delivery
                </button>
                <button
                  type="button"
                  className="cdp-save cdp-save-alt"
                  data-no-busy
                  onClick={() => {
                    const mode = giftCod;
                    setGiftCod(null);
                    buzz(8);
                    if (mode !== "place") setPaySel("UPI");
                  }}
                >
                  <Smartphone size={16} strokeWidth={2.4} />
                  Keep gift wrap · pay full online
                </button>
                <button
                  type="button"
                  className="cdp-skip"
                  onClick={() => {
                    const mode = giftCod;
                    setGiftCod(null);
                    setGiftWrap(false);
                    if (mode === "place") giftCodPlaceRef.current = true;
                    else setPaySel("COD");
                    showToast("Gift wrap removed. Your order is on Cash on Delivery.", "info");
                  }}
                >
                  Remove gift wrap{giftWrapCharge ? ` (−₹${giftWrapCharge})` : ""} &amp; use Cash on Delivery
                </button>
              </motion.div>
            </motion.div>
          </AnimatePresence>,
          document.body,
        )}
      </Fragment>

      {/* ========== Faster Delivery Modal ========== */}
      <AnimatePresence key="ck-sheet-3">
        {showFasterDeliveryModal && (
          <motion.div
            className="bill-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowFasterDeliveryModal(false)}
            style={{ maxWidth: "980px", margin: "0 auto" }}
          >
            <motion.div
              className="bill-modal ckm"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bill-header">
                <div className="flex flex-col gap-4">
                  <span className="weight-700 font-16">
                    How fast do you want it?
                  </span>
                  <span className="font-11 dark-50">
                    Tap an option, then continue. Both ship with tracking.
                  </span>
                </div>
                <span
                  className="cursor-pointer"
                  onClick={() => setShowFasterDeliveryModal(false)}
                >
                  <X size={16} />
                </span>
              </div>

              <div className="ds-wrap">
                {/* Standard */}
                <button
                  type="button"
                  className={`ds-opt${deliverySel === "standard" ? " active" : ""}`}
                  onClick={() => setDeliverySel("standard")}
                >
                  <span className="ds-left">
                    <span className="ds-radio" />
                    <span className="ds-ic std">
                      <Clock size={20} />
                    </span>
                  </span>
                  <span className="ds-main">
                    <span className="ds-row">
                      <span className="ds-title">Standard Delivery</span>
                      {!isCartBelow399 && (
                        <span className="ds-price free">
                          {standardDeliveryCharge < 0
                            ? `₹${standardDeliveryCharge}`
                            : "FREE"}
                        </span>
                      )}
                    </span>
                    <span className="ds-sub">Arrives in {standardDays}</span>
                    <span className="ds-tags">
                      <span className="ds-tag green">
                        <ShieldCheck size={12} /> Free tracking
                      </span>
                    </span>
                  </span>
                </button>

                {/* Faster */}
                <button
                  type="button"
                  className={`ds-opt${deliverySel === "faster" ? " active" : ""}`}
                  onClick={() => setDeliverySel("faster")}
                >
                  <span className="ds-flag">Fastest</span>
                  <span className="ds-left">
                    <span className="ds-radio" />
                    <span className="ds-ic fast">
                      <Zap size={20} />
                    </span>
                  </span>
                  <span className="ds-main">
                    <span className="ds-row">
                      <span className="ds-title">Faster Delivery</span>
                      <span className="ds-price add">
                        +₹{fasterExtra}
                      </span>
                    </span>
                    <span className="ds-sub">Arrives in {fasterDays}</span>
                    <span className="ds-tags">
                      <span className="ds-tag orange">
                        <Truck size={12} /> Priority shipping
                      </span>
                      <span className="ds-tag green">
                        <ShieldCheck size={12} /> Real-time tracking
                      </span>
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  className="pri-big-btn width100 ds-continue"
                  onClick={
                    deliverySel === "faster"
                      ? handleProceedWithFasterDelivery
                      : handleProceedWithoutFasterDelivery
                  }
                >
                  {deliverySel === "faster"
                    ? `Continue with Faster · +₹${fasterExtra}`
                    : isCartBelow399
                      ? "Continue with Standard"
                      : "Continue with Standard · FREE"}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========== COD HANDLING FEE MODAL (NEW) ========== */}
      {/* ========== UPSELL: The Art of Clarity ========== */}
      <AnimatePresence key="ck-sheet-4">
        {showUpsell && artBook && (
          <motion.div
            className="bill-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={declineUpsell}
            style={{ maxWidth: "980px", margin: "0 auto" }}
          >
            <motion.div
              className="bill-modal ckm upsell-modal"
              initial={{ scale: 0.9, opacity: 0, y: 30 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 30 }}
              transition={{ type: "spring", stiffness: 320, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="upsell-badges">
                <span className="upsell-badge hot">
                  2,300+ readers added this
                </span>
                <span className="upsell-badge deal">₹40 OFF today</span>
              </div>

              {/* Book cover in focus, like the details page */}
              <div className="upsell-hero">
                {artBook.image && (
                  <img src={artBook.image} alt={artBook.name} />
                )}
              </div>

              <p className="upsell-kicker">Wait — one last thing </p>
              <h3 className="upsell-title">
                Add <em>“The Art of Clarity”</em> to your order?
              </h3>
              <p className="upsell-sub">
                The reader-favourite guide to thinking clearly and stopping
                overthinking — the perfect companion to your order.
              </p>

              <div className="upsell-divider" />

              <div className="upsell-price-block">
                <div className="upsell-price-row">
                  <span className="upsell-now">
                    ₹{Math.max(0, artBook.discountedPrice - 40)}
                  </span>
                  <span className="upsell-was">₹{artBook.discountedPrice}</span>
                  <span className="upsell-save">Save ₹40</span>
                </div>
                <span className="upsell-warn">
                  ⏳ Price rises 50% after you leave — add it now
                </span>
              </div>

              <div className="upsell-divider" />

              <div className="upsell-actions">
                <button
                  type="button"
                  className="pri-big-btn width100 upsell-yes"
                  onClick={acceptUpsell}
                >
                  Yes, let me read this as well
                </button>
                <button
                  type="button"
                  className="upsell-skip"
                  onClick={declineUpsell}
                >
                  Not now, continue to payment
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===== COD review + confirm (slide-up) ===== */}
      <AnimatePresence key="ck-sheet-5">
        {showCodConfirm && (
          <motion.div
            className="bill-modal-overlay"
            style={{
              zIndex: 2147483000,
              maxWidth: "980px",
              margin: "0 auto",
              background: "rgba(0, 0, 0, 0.55)",
            }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowCodConfirm(false)}
          >
            <motion.div
              className="bill-modal ckm ac-modal"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bill-header">
                <span className="weight-600 font-16">
                  Confirm Cash on Delivery
                </span>
                <span
                  className="cursor-pointer"
                  onClick={() => setShowCodConfirm(false)}
                >
                  <X size={16} />
                </span>
              </div>

              <div className="ac-body">
                {/* Books */}
                <div className="codc-books">
                  <span className="codc-sec-t">
                    Your books ({(cartBooks || []).length})
                  </span>
                  {(cartBooks || []).map((b, i) => (
                    <div className="codc-book" key={i}>
                      <span className="codc-book-name">{b.name}</span>
                      <span className="codc-book-qty">×{b.qty || 1}</span>
                      <span className="codc-book-price">
                        ₹{(b.discountedPrice || b.price || 0) * (b.qty || 1)}
                      </span>
                    </div>
                  ))}
                </div>

                {/* Delivery details */}
                <div className="ac-card">
                  <div className="ac-row">
                    <span className="ac-row-ic">
                      <User size={15} />
                    </span>
                    <span className="ac-row-main">
                      <span className="ac-row-lbl">Name</span>
                      <span className="ac-row-val">{name || "—"}</span>
                    </span>
                  </div>
                  <div className="ac-row">
                    <span className="ac-row-ic">
                      <Phone size={15} />
                    </span>
                    <span className="ac-row-main">
                      <span className="ac-row-lbl">Phone</span>
                      <span className="ac-row-val">
                        {phone}
                        {altPhone && altPhone.length === 10
                          ? ` · Alt ${altPhone}`
                          : ""}
                      </span>
                    </span>
                  </div>
                  <div className="ac-row">
                    <span className="ac-row-ic">
                      <MapPin size={15} />
                    </span>
                    <span className="ac-row-main">
                      <span className="ac-row-lbl">Delivery address</span>
                      <span className="ac-row-val">
                        {address}
                        {address ? ", " : ""}
                        {city}
                        {city ? ", " : ""}
                        {state} — {pincode}
                      </span>
                    </span>
                  </div>
                  <div className="ac-row ac-row-total">
                    <span className="ac-row-ic">
                      <Tag size={15} />
                    </span>
                    <span className="ac-row-main">
                      <span className="ac-row-lbl">Pay on delivery</span>
                      <span className="ac-row-val green weight-700">
                        ₹
                        {getTotalWithDelivery(codConfirmRef.current.isFaster) +
                          addOnsCharge}
                      </span>
                    </span>
                  </div>
                </div>

                {/* Instructions */}
                <div className="codc-inst">
                  <span className="codc-inst-t">📦 Before you confirm</span>
                  <ul className="codc-inst-list">
                    <li>
                      🗓️ Please be available within{" "}
                      <b>
                        {codConfirmRef.current.isFaster
                          ? fasterDays
                          : standardDays}
                      </b>{" "}
                      for delivery.
                    </li>
                    <li>
                      💳 Pay at delivery — <b>online UPI or cash</b>, whichever
                      you prefer.
                    </li>
                    <li>
                      🏠 If you&apos;re not available, ask a{" "}
                      <b>neighbour or family member</b> to collect on your
                      behalf so the order isn&apos;t cancelled.
                    </li>
                  </ul>
                </div>
              </div>

              <div className="ac-footer">
                <button
                  type="button"
                  className="pri-big-btn width100"
                  onClick={handleConfirmCodOrder}
                >
                  <span className="flex flex-row items-center justify-center gap-6">
                    <Check size={18} strokeWidth={2.5} /> Confirm Cash on
                    Delivery order
                  </span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence key="ck-sheet-6">
        {showCODFeeModal && (
          <CODHandlingFeeModal
            codFee={codFeeAmount}
            upiTotal={upiTotalForFlow}
            codTotal={codTotalWithFee}
            onConfirmCOD={handleConfirmCODWithFee}
            onSwitchToUPI={handleSwitchToUPIFromCODFee}
            onClose={() => setShowCODFeeModal(false)}
          />
        )}
      </AnimatePresence>

      {/* "Need support?" — pre-purchase help sheet with the bag details ready */}
      <CartSupportSheet
        key="ck-support"
        open={supportOpen}
        onClose={() => setSupportOpen(false)}
        name={name}
        phone={phone}
        books={(cartBooks || []).map((b) => ({
          name: b.name,
          qty: b.qty || 1,
          price: b.discountedPrice,
        }))}
        total={
          paySel === "COD"
            ? codTotalWithFee
            : paySel === "ADV"
              ? advanceOrderTotal
              : upiTotalForFlow
        }
        giftWrap={giftWrap || giftWrapSelected}
        bookmarkQty={bookmarkQty}
        paymentLabel={
          paySel === "COD"
            ? "Cash on Delivery"
            : paySel === "ADV"
              ? "Pay in two parts (₹99 now)"
              : paySel === "UPI"
                ? "Pay Online"
                : ""
        }
      />

      {/* Order placed → hand off directly to the interactive success card
          (the animated tick now lives inside that modal). No separate splash. */}

      {/* ========== Pay-online method chooser ========== */}
      <AnimatePresence key="ck-sheet-7">
        {showPayMethod && (
          <motion.div
            className="bill-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowPayMethod(false)}
            style={{ maxWidth: "980px", margin: "0 auto" }}
          >
            <motion.div
              className="bill-modal ckm paymeth-modal"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bill-header sw-head">
                <button
                  type="button"
                  className="sw-back"
                  onClick={() =>
                    payMethodStage === "giftcard" ? setPayMethodStage("choose") : setShowPayMethod(false)
                  }
                  aria-label="Back"
                >
                  <ArrowLeft size={20} />
                </button>
                <span className="sw-head-txt">
                  <b>{payMethodStage === "giftcard" ? giftMethod : "Choose UPI app"}</b>
                  <small>
                    {(cartBooks || []).reduce((n, b) => n + (b.qty || 1), 0)} item
                    {(cartBooks || []).reduce((n, b) => n + (b.qty || 1), 0) === 1 ? "" : "s"} · To pay ₹
                    {payNowAmount}
                    {advanceMode ? " now" : ""}
                  </small>
                </span>
                <CheckoutHelp
                  ctx={{
                    name,
                    phone,
                    pincode,
                    city,
                    address: fullAddress,
                    items: (cartBooks || []).map((b) => ({ name: b.name, qty: b.qty || 1 })),
                    amount: payNowAmount,
                    step: "Choosing payment method",
                  }}
                />
                <button type="button" className="sw-x" onClick={() => setShowPayMethod(false)} aria-label="Close">
                  <X size={18} />
                </button>
              </div>
              <SwSteps at={2} />

              {payMethodStage === "choose" ? (
                <div className="po">
                  {/* Route: TheBookX → delivery address */}
                  <div className="po-route">
                    <span className="po-route-line" aria-hidden="true">
                      <i />
                      <i />
                    </span>
                    <span className="po-route-txt">
                      <span>
                        <b>TheBookX</b> · Ships within a day
                      </span>
                      <span className="po-route-addr">
                        <b>{(name || "Home").split(" ")[0]}</b> · {fullAddress || `${city} ${pincode}`}
                      </span>
                      <span className="po-route-eta">
                        Delivery in{" "}
                        <b>
                          {fasterDelivery
                            ? fasterDays
                            : standardDays}
                        </b>
                      </span>
                    </span>
                  </div>

                  {/* Preferred payment: last UPI app used on this device */}
                  <span className="po-cap">Preferred payment</span>
                  <div className="po-card">
                    <button
                      type="button"
                      className={`po-row${activeUpi === prefUpi ? " on" : ""}`}
                      onClick={() => setSelUpi(prefUpi)}
                      aria-pressed={activeUpi === prefUpi}
                    >
                      <span className="po-app-ic" style={{ background: UPI_APPS.find((a) => a.k === prefUpi)?.c }}>
                        {prefUpi === "Other UPI apps" ? <Smartphone size={17} /> : prefUpi[0]}
                      </span>
                      <span className="po-row-nm">{prefUpi}</span>
                      <span className={`po-radio${activeUpi === prefUpi ? " on" : ""}`} aria-hidden="true">
                        {activeUpi === prefUpi && <Check size={12} strokeWidth={3.5} />}
                      </span>
                    </button>
                    {activeUpi === prefUpi && (
                      <button type="button" className="po-pay" onClick={() => chooseUpiApp(prefUpi)}>
                        Pay ₹{payNowAmount} via {prefUpi === "Other UPI apps" ? "UPI" : prefUpi}
                      </button>
                    )}
                  </div>

                  {/* Any UPI app */}
                  <span className="po-cap">
                    Pay by any UPI app
                  </span>
                  <div className="po-card">
                    {UPI_APPS.filter((a) => a.k !== prefUpi).map((app) => (
                      <div key={app.k} className="po-opt">
                        <button
                          type="button"
                          className={`po-row${activeUpi === app.k ? " on" : ""}`}
                          onClick={() => setSelUpi(app.k)}
                          aria-pressed={activeUpi === app.k}
                        >
                          <span className="po-app-ic" style={{ background: app.c }}>
                            {app.k === "Other UPI apps" ? <Smartphone size={17} /> : app.k[0]}
                          </span>
                          <span className="po-row-nm">{app.k}</span>
                          <span className={`po-radio${activeUpi === app.k ? " on" : ""}`} aria-hidden="true">
                            {activeUpi === app.k && <Check size={12} strokeWidth={3.5} />}
                          </span>
                        </button>
                        <AnimatePresence initial={false}>
                          {activeUpi === app.k && (
                            <motion.div
                              initial={{ height: 0, opacity: 0 }}
                              animate={{ height: "auto", opacity: 1 }}
                              exit={{ height: 0, opacity: 0 }}
                              transition={{ duration: 0.2 }}
                              className="po-pay-wrap"
                            >
                              <button type="button" className="po-pay" onClick={() => chooseUpiApp(app.k)}>
                                Pay ₹{payNowAmount} via {app.k === "Other UPI apps" ? "UPI" : app.k}
                              </button>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    ))}
                  </div>

                  {/* More payment options */}
                  <span className="po-cap">More payment options</span>
                  <div className="po-card po-list">
                    {["Credit card", "Debit card", "Net banking"].map((m) => (
                      <button key={m} type="button" className="po-more" onClick={() => chooseGiftMethod(m)}>
                        <span className="po-more-ic">
                          <CreditCard size={17} />
                        </span>
                        <span className="po-more-txt">
                          <b>{m}</b>
                          <small>Pay on Amazon via a gift card · takes 2 min</small>
                        </span>
                        <ChevronRight size={16} className="po-more-chev" />
                      </button>
                    ))}
                    <button type="button" className="po-more" onClick={() => chooseGiftMethod("Amazon Gift Voucher")}>
                      <span className="po-more-ic">
                        <Gift size={17} />
                      </span>
                      <span className="po-more-txt">
                        <b>Amazon Gift Voucher</b>
                        <small>Already have one? Redeem it</small>
                      </span>
                      <ChevronRight size={16} className="po-more-chev" />
                    </button>
                    {!advanceMode && !codBlocked && (
                      <button
                        type="button"
                        className="po-more"
                        onClick={() => {
                          setShowPayMethod(false);
                          if (fasterDelivery) {
                            setCodSwitch("select");
                            return;
                          }
                          if (giftWrap || giftWrapSelected) {
                            setGiftCod("select");
                            return;
                          }
                          setPaySel("COD");
                        }}
                      >
                        <span className="po-more-ic">
                          <Banknote size={17} />
                        </span>
                        <span className="po-more-txt">
                          <b>Pay on delivery</b>
                          <small>Pay cash or UPI at your door · ₹{codPayLaterAmount}</small>
                        </span>
                        <ChevronRight size={16} className="po-more-chev" />
                      </button>
                    )}
                  </div>
                  <p className="po-safe">
                    <ShieldCheck size={13} /> 100% secure payments · Most shoppers pay online
                  </p>
                </div>
              ) : (
                <GiftCardPay
                  method={giftMethod}
                  amount={payNowAmount}
                  code={giftCode}
                  onCode={setGiftCode}
                  onSubmit={submitGiftCard}
                  haveCard={giftMethod === "Amazon Gift Voucher"}
                />
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========== Apply coupon — full-screen, Swiggy-style sections ========== */}
      <AnimatePresence key="ck-sheet-8">
        {showCouponSheet && (
          <motion.div
            className="cpx"
            role="dialog"
            aria-modal="true"
            aria-labelledby="cpx-h"
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            <header className="cpx-top">
              <button
                type="button"
                className="cpx-back"
                onClick={() => setShowCouponSheet(false)}
                aria-label="Back"
              >
                <ArrowLeft size={20} />
              </button>
              <span className="cpx-top-t">
                <b id="cpx-h">Apply coupon</b>
                <small>Your order · ₹{Math.round(finalPayable)}</small>
              </span>
            </header>

            <div className="cpx-scroll">
              {/* Code entry */}
              <section className={`cpx-card cpx-entry${couponErr ? " err" : ""}`}>
                <div className="cpx-field">
                  <Tag size={16} className="cpx-field-ic" />
                  <input
                    placeholder="Enter coupon code"
                    value={couponCode}
                    autoCapitalize="characters"
                    onChange={(e) => {
                      setCouponErr("");
                      setCouponCode(e.target.value.toUpperCase().replace(/\s+/g, ""));
                    }}
                    onKeyDown={(e) => e.key === "Enter" && applyCoupon(couponCode)}
                  />
                  <button
                    type="button"
                    className="cpx-apply-txt"
                    disabled={!couponCode.trim() || couponApplying}
                    onClick={() => applyCoupon(couponCode)}
                  >
                    {couponApplying ? <Loader2 size={15} className="cp-spin" /> : "APPLY"}
                  </button>
                </div>
                {couponErr && (
                  <p className="cpx-err" role="alert">
                    <AlertCircle size={14} /> {couponErr}
                  </p>
                )}
              </section>

              {/* Free delivery (₹179+). Under ₹249 it's an offer a coupon replaces. */}
              {(couponDeliveryFee > 0 || standardDeliveryCharge === 0) && (
                <section className="cpx-sec">
                  <h3 className="cpx-lbl">Free delivery</h3>
                  <div className={`cpx-card cpx-reward cpx-freedel${freeDelOfferLost ? "" : " on"}`}>
                    <span className="cpx-reward-ic">
                      {freeDelOfferLost ? <Truck size={16} /> : <Check size={16} strokeWidth={3} />}
                    </span>
                    <span className="cpx-reward-tx">
                      <b>FREE delivery {freeDelOfferLost ? "" : "· Availed"}</b>
                      <small>
                        {freeDelOfferLost
                          ? `Replaced by your coupon · ₹${couponDeliveryFee} delivery added`
                          : couponDeliveryFee > 0
                            ? `You save ₹${couponDeliveryFee}. Applying a coupon removes this offer.`
                            : "Applied to this order"}
                      </small>
                    </span>
                    {freeDelOfferLost && (
                      <button type="button" className="cpx-act" onClick={removeCoupon}>
                        USE
                      </button>
                    )}
                  </div>
                </section>
              )}

              {/* Cart reward (only one offer per order) */}
              {(offerDiscount > 0 || (unlockedOffer && onApplyOffer && !appliedCoupon)) && (
                <section className="cpx-sec">
                  <h3 className="cpx-lbl">Your cart reward</h3>
                  {offerDiscount > 0 ? (
                    <div className={`cpx-card cpx-reward${offerActive ? " on" : ""}`}>
                      <span className="cpx-reward-ic">
                        {offerActive ? <Check size={16} strokeWidth={3} /> : <Gift size={16} />}
                      </span>
                      <span className="cpx-reward-tx">
                        <b>{offerLabel || `₹${offerDiscount} OFF`}</b>
                        <small>
                          {offerActive
                            ? "Applied to this order"
                            : appliedCoupon
                              ? "Replaced by your coupon"
                              : "Not applied"}
                        </small>
                      </span>
                      {offerActive ? (
                        <button
                          type="button"
                          className="cpx-act muted"
                          onClick={() => setOfferOptedOut(true)}
                        >
                          REMOVE
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="cpx-act"
                          onClick={() => {
                            if (appliedCoupon) removeCoupon();
                            setOfferOptedOut(false);
                          }}
                        >
                          USE
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="cpx-card cpx-reward">
                      <span className="cpx-reward-ic">
                        <Gift size={16} />
                      </span>
                      <span className="cpx-reward-tx">
                        <b>{unlockedOffer.reward} unlocked</b>
                        <small>Save ₹{unlockedOffer.value} on this order</small>
                      </span>
                      <button
                        type="button"
                        className="cpx-act"
                        onClick={() => onApplyOffer(unlockedOffer)}
                      >
                        APPLY
                      </button>
                    </div>
                  )}
                </section>
              )}

              {/* Coupons */}
              <section className="cpx-sec">
                <h3 className="cpx-lbl">
                  Available coupons <small>1 offer per order</small>
                </h3>
                {couponLoading ? (
                  <div className="cpx-card cpx-empty">
                    <Loader2 size={18} className="cp-spin" /> Finding coupons for you…
                  </div>
                ) : coupons.length === 0 ? (
                  <div className="cpx-card cpx-empty">No coupons right now</div>
                ) : (
                  <div className="cpx-list">
                    {[...coupons]
                      .sort((a, b) => {
                        const ua = a.status === "active" && a.usable ? 0 : 1;
                        const ub = b.status === "active" && b.usable ? 0 : 1;
                        return ua - ub;
                      })
                      .map((c) => {
                        const off = c.status !== "active" || !c.usable;
                        const isApplied = appliedCoupon?.code === c.code;
                        const amt = c.type === "percent" ? `${c.value}%` : `₹${c.value}`;
                        return (
                          <div
                            key={c.code}
                            className={`cpx-coupon${off ? " off" : ""}${isApplied ? " on" : ""}`}
                          >
                            <span className="cpx-stub" aria-hidden="true">
                              <b>{amt}</b>
                              <small>OFF</small>
                            </span>
                            <span className="cpx-coupon-main">
                              <span className="cpx-coupon-row">
                                <b className="cpx-code">{c.code}</b>
                                {isApplied ? (
                                  <button type="button" className="cpx-act muted" onClick={removeCoupon}>
                                    REMOVE
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="cpx-act"
                                    disabled={off || couponApplying}
                                    onClick={() => applyCoupon(c.code)}
                                  >
                                    APPLY
                                  </button>
                                )}
                              </span>
                              <span className="cpx-coupon-t">{c.title}</span>
                              <span
                                className={`cpx-coupon-s${isApplied ? " ok" : off ? " bad" : ""}`}
                              >
                                {isApplied ? (
                                  <>
                                    <Check size={12} strokeWidth={3} /> Applied to this order
                                  </>
                                ) : c.status !== "active" ? (
                                  "Expired"
                                ) : !c.usable && c.reason ? (
                                  c.reason
                                ) : (
                                  `Save ${amt} on this order`
                                )}
                              </span>
                            </span>
                          </div>
                        );
                      })}
                  </div>
                )}
              </section>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========== Reselling — add margin (saved to Order Comment) ========== */}
      <AnimatePresence key="ck-sheet-9">
        {resellOpen && (
          <motion.div
            className="bill-modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setResellOpen(false)}
            style={{ maxWidth: "980px", margin: "0 auto" }}
          >
            <motion.div
              className="bill-modal ckm resell-modal"
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ duration: 0.35, ease: "easeOut" }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="bill-header">
                <span className="weight-600 font-16">Reselling the order?</span>
                <span
                  className="cursor-pointer"
                  onClick={() => setResellOpen(false)}
                >
                  <X size={18} />
                </span>
              </div>

              {(() => {
                const codish = paySel === "COD" || paySel === "ADV";
                const base = paySel === "COD" ? codTotalWithFee : upiTotalForFlow;
                const finalNum = parseInt(resellFinal, 10) || 0;
                const rp = resellPayout({
                  finalPrice: finalNum,
                  base,
                  codish,
                  advance: paySel === "ADV" ? 99 : 0,
                });
                const margin = rp.margin;
                return (
                  <div className="resell-body">
                    <div className="resell-toggle-row">
                      <span>Add your margin to this order?</span>
                      <span className="resell-toggle">
                        <button
                          type="button"
                          className={`resell-tg${!resellOn ? " on" : ""}`}
                          onClick={() => setResellOn(false)}
                        >
                          No
                        </button>
                        <button
                          type="button"
                          className={`resell-tg${resellOn ? " on" : ""}`}
                          onClick={() => setResellOn(true)}
                        >
                          Yes
                        </button>
                      </span>
                    </div>

                    {resellOn && (
                      <>
                        <div className="resell-final">
                          <span className="resell-final-lbl">
                            Final Price{" "}
                            <span className="resell-final-eq">
                              Order Total (₹{base}) + Your Margin
                            </span>
                          </span>
                          <div className="resell-input-wrap">
                            <span>₹</span>
                            <input
                              type="tel"
                              inputMode="numeric"
                              className="resell-input"
                              placeholder={`${base}`}
                              value={resellFinal}
                              onChange={(e) =>
                                setResellFinal(
                                  e.target.value.replace(/\D/g, "").slice(0, 6),
                                )
                              }
                            />
                          </div>
                          <span className="resell-margin">
                            Your Margin: ₹{margin}
                          </span>
                        </div>
                        {finalNum > base && (
                          <div className="resell-pay">
                            {codish ? (
                              <>
                                <div><span>Your customer pays at delivery</span><b>₹{rp.collect}</b></div>
                                <div>
                                  <span>
                                    Order total (to TheBookX)
                                    {paySel === "ADV" && (
                                      <small className="resell-pay-sub">
                                        ₹99 paid now + ₹{Math.max(0, base - 99)} from the delivery cash
                                      </small>
                                    )}
                                  </span>
                                  <span>
                                    {paySel === "ADV" ? `−₹${Math.max(0, base - 99)}` : `−₹${base}`}
                                  </span>
                                </div>
                                <div><span>TheBookX fee (10% of your ₹{rp.margin} margin)</span><span>−₹{rp.fee}</span></div>
                                <div className="resell-pay-total"><span>You receive after delivery</span><b>₹{rp.payout}</b></div>
                              </>
                            ) : (
                              <div><span>Paid online now · your customer pays you ₹{finalNum}</span><b>Margin ₹{rp.margin}</b></div>
                            )}
                          </div>
                        )}
                        <button
                          type="button"
                          className={`resell-prev-btn${resellPreview ? " on" : ""}`}
                          onClick={() => setResellPreview((v) => !v)}
                          aria-expanded={resellPreview}
                        >
                          <Info size={14} />
                          {resellPreview ? "Hide label preview" : "See how the parcel label looks"}
                        </button>
                        <AnimatePresence initial={false}>
                          {resellPreview && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              exit={{ opacity: 0, height: 0 }}
                              transition={{ duration: 0.22 }}
                              style={{ overflow: "hidden" }}
                            >
                              <ResellLabelPreview
                                finalPrice={finalNum > base ? finalNum : base}
                                codish={codish}
                                name={name}
                                address={address}
                                city={city}
                                pincode={pincode}
                                phone={recvNumber}
                              />
                            </motion.div>
                          )}
                        </AnimatePresence>
                        <div className="resell-note">
                          {codish
                            ? "The label and invoice show your price. We collect it at delivery and send you your share."
                            : "The label and invoice show your price, not ours."}
                        </div>
                      </>
                    )}

                    <button
                      type="button"
                      className="pri-big-btn resell-continue"
                      onClick={() => {
                        if (resellOn && finalNum > base) {
                          setResellNote(
                            `Reseller: preferred final ₹${finalNum} · margin ₹${margin}`,
                          );
                          setResellPrice(finalNum);
                        } else {
                          setResellNote("");
                          setResellPrice(0);
                          setResellOn(false);
                        }
                        setResellOpen(false);
                      }}
                    >
                      {resellOn && finalNum > base
                        ? "Save margin"
                        : "Continue"}
                    </button>
                  </div>
                );
              })()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ========== UPI Payment Modal ========== */}
      <AnimatePresence key="ck-sheet-10">
        {showUPIPayment && (
          <UPIPaymentModal
            helpCtx={{
              name,
              phone,
              pincode,
              city,
              address: fullAddress,
              items: (cartBooks || []).map((b) => ({ name: b.name, qty: b.qty || 1 })),
            }}
            onAutoConfirm={autoConfirmUpi}
            onPollStatus={pollUpiStatus}
            finalPayable={netPayable}
            walletApplied={walletAppliedTotal}
            fasterDelivery={fasterDelivery}
            fasterDeliveryCharge={fasterDeliveryCharge}
            standardDeliveryCharge={standardDeliveryCharge}
            giftWrap={giftWrap}
            giftWrapCharge={giftWrapCharge}
            quickReadCount={quickReadItems.length}
            quickReadTotal={qrAddOn}
            totalToPay={
              advanceMode
                ? codAdvanceAmount
                : getTotalWithDelivery(fasterDelivery) + addOnsCharge
            }
            advanceMode={advanceMode}
            qrUnlocked={qrUnlocked}
            upiCopied={upiCopied}
            upiPhase={upiPhase}
            verifyCountdown={verifyCountdown}
            reassured={upiReassured}
            chosenApp={chosenUpiApp}
            onVerifyStatus={() => {
              // Desktop: the first tap starts the 30s check (timer in the
              // button); after that it runs the usual pending check.
              if (upiDesk && !upiDeskTimedRef.current) {
                upiDeskTimedRef.current = true;
                setVerifyCountdown(30);
                setUpiPhase("counting");
                return;
              }
              handleVerifyPending();
            }}
            desk={upiDesk}
            upiId={UPI_ID}
            onRevealQR={handleUPIPaymentClick}
            onCopyUpi={handleCopyUpiId}
            onDownloadQR={handleDownloadQR}
            onVerify={handleVerifyUPIPayment}
            onClose={() => {
              clearUpiTimers();
              setUpiPhase("await");
              setShowUPIPayment(false);
              setShowPayMethod(true); // back to payment options, not the address step
            }}
            onWhatsAppFallback={handleUPIWhatsAppVerify}
            onSwitchToCOD={codBlocked ? undefined : switchToCODFromUPI}
            onCheckStatus={handleCheckUPIStatus}
            onTryAgain={handleTryAgainUpi}
            codLaterAmount={codPayLaterAmount}
            summaryName={name}
            summaryItems={(cartBooks || []).map((b) => ({
              name: b.name,
              qty: b.qty || b.quantity || 1,
              price: (b.discountedPrice || b.price || 0) * (b.qty || b.quantity || 1),
              image: b.image,
            }))}
          />
        )}
      </AnimatePresence>

      {/* "I've paid, verify status" → the same loader as placing an order. */}
      {verifyLoading && (
        <div className="osc-overlay osc-verify-overlay" key="verify-loader" role="status" aria-live="polite">
          <div className="osc-placing">
            <span className="bxl" style={{ "--s": "36px" }} aria-hidden="true" />
            <span className="osc-placing-txt">Checking your payment status…</span>
            <span className="osc-placing-sub">Hang tight — this takes just a few seconds</span>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
}

// =====================================================================
// ============ Sub-component: CODHandlingFeeModal (NEW) ==============
// =====================================================================
// Shown AFTER the user has chosen delivery speed in the COD path.
// Discloses the ₹49 fee, shows a clear cost comparison, and offers
// a one-tap deflection to UPI with emotionally-charged copy.
//
// Slides in from the bottom (slidin pattern matching the rest of the app).
// =====================================================================

function CODHandlingFeeModal({
  codFee,
  upiTotal,
  codTotal,
  onConfirmCOD,
  onSwitchToUPI,
  onClose,
}) {
  return (
    <motion.div
      className="bill-modal-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      style={{ maxWidth: "980px", margin: "0 auto" }}
    >
      <motion.div
        className="bill-modal ckm"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        onClick={(e) => e.stopPropagation()}
        style={{ maxHeight: "92vh", overflowY: "auto" }}
      >
        <div className="bill-header">
          <span className="weight-600 font-16">Confirm Cash on Delivery</span>
          <span className="cursor-pointer" onClick={onClose}>
            <X size={16} />
          </span>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 16,
          }}
        >
          {/* Fee disclosure hero, orange-tinted, bouncing wallet icon */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.05 }}
            animate-extra={{
              boxShadow: [
                "0 6px 20px rgba(251, 133, 0, 0.25)",
                "0 8px 26px rgba(251, 133, 0, 0.4)",
                "0 6px 20px rgba(251, 133, 0, 0.25)",
              ],
            }}
            style={{
              padding: "16px",
              background:
                "linear-gradient(135deg, var(--tertiary-10, #fb850010) 0%, var(--tertiary-light-10, #ffb70310) 100%)",
              border: "1px solid var(--tertiary, #fb8500)",
              borderRadius: 12,
              display: "flex",
              flexDirection: "column",
              gap: 10,
            }}
          >
            <div className="flex flex-row gap-12 items-start">
              <motion.div
                animate={{ y: [0, -3, 0] }}
                transition={{
                  duration: 1.8,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                style={{
                  flexShrink: 0,
                  width: 40,
                  height: 40,
                  borderRadius: "50%",
                  background: "var(--tertiary, #fb8500)",
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Wallet size={20} strokeWidth={2.4} />
              </motion.div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="font-14 weight-700">
                  ₹{codFee} COD handling fee will be added
                </div>
                <div
                  className="font-12 dark-50"
                  style={{ marginTop: 4, lineHeight: 1.45 }}
                >
                  Collected at the door, along with your order.
                </div>
              </div>
            </div>
          </motion.div>

          {/* Cost comparison, UPI on top (green), COD below (with +fee in orange) */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.12 }}
            style={{
              padding: 14,
              background: "var(--dark-4)",
              border: "1px solid var(--dark-10)",
              borderRadius: 10,
              display: "flex",
              flexDirection: "column",
              gap: 12,
            }}
          >
            <div className="flex flex-row justify-between items-center">
              <div className="flex flex-col">
                <span
                  className="font-12 weight-600"
                  style={{ color: "var(--success, #008f0c)" }}
                >
                  Pay UPI now
                </span>
                <span className="font-10 dark-50">
                  Instant • No extra charges
                </span>
              </div>
              <span
                className="weight-700"
                style={{ fontSize: 18, color: "var(--success, #008f0c)" }}
              >
                ₹{upiTotal}
              </span>
            </div>

            <div style={{ borderTop: "1px dashed var(--dark-20)" }} />

            <div className="flex flex-row justify-between items-center">
              <div className="flex flex-col">
                <span className="font-12 weight-600">Pay at delivery</span>
                <span className="font-10 orange" style={{ fontWeight: 600 }}>
                  Includes ₹{codFee} handling fee
                </span>
              </div>
              <span className="weight-700" style={{ fontSize: 18 }}>
                ₹{codTotal}
              </span>
            </div>
          </motion.div>

          {/* Two clear, equal-weight choices — the shopper picks the one
              they want. Each spells out exactly what it is + the amount. */}
          <div className="cod-choice-grid" style={{ marginTop: 2 }}>
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.16 }}
              whileTap={{ scale: 0.98 }}
              onClick={onSwitchToUPI}
              className="cod-choice cod-choice-upi"
            >
              <span className="cod-choice-badge">Save ₹{codFee}</span>
              <span className="cod-choice-ic">
                <Sparkles size={18} />
              </span>
              <span className="cod-choice-title">Pay now via UPI</span>
              <span className="cod-choice-amt">₹{upiTotal}</span>
              <span className="cod-choice-sub">Instant · no extra charge</span>
            </motion.button>

            <motion.button
              type="button"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.22 }}
              whileTap={{ scale: 0.98 }}
              onClick={onConfirmCOD}
              className="cod-choice cod-choice-cod"
            >
              <span className="cod-choice-ic cod-ic-neutral">
                <Wallet size={18} />
              </span>
              <span className="cod-choice-title">Cash on Delivery</span>
              <span className="cod-choice-amt">₹{codTotal}</span>
              <span className="cod-choice-sub">
                Pay at door · incl. ₹{codFee} fee
              </span>
            </motion.button>
          </div>

          <span
            className="font-10 dark-50"
            style={{ textAlign: "center", marginTop: 2 }}
          >
            UPI works with Google Pay, PhonePe, Paytm & BHIM
          </span>
        </div>
      </motion.div>
    </motion.div>
  );
}

// =====================================================================
// ============== Sub-component: CODSuccessModal =======================
// =====================================================================
export function CODSuccessModal({
  name,
  phone,
  address,
  city,
  pincode,
  fasterDelivery,
  totalAmount,
  baseAmount = 0,
  codFee = 0,
  // ---- itemised breakdown props ----
  totalDiscounted = 0,
  offerDiscount = 0,
  offerLabel = "",
  couponDiscount = 0,
  appliedCoupon = null,
  walletApplied = 0,
  deliveryCharge = 0,
  fasterDeliveryCharge = 0,
  standardDeliveryCharge = 0,
  giftWrap = false,
  giftWrapCharge = 0,
  quickReadCount = 0,
  quickReadTotal = 0,
  cartBooks,
  paymentMode = "COD",
  paymentLabel = "",
  // Whether the online payment is actually settled. Live UPI checkout = paid;
  // a shared invoice for an unconfirmed UPI order = unpaid.
  paid = true,
  // Optional "Pay here" action (shared invoice flow) — opens the pay chooser.
  onPayNow,
  onContinue,
  onClose,
  onViewProfile,
  // When false, hide the scratch-card reward (used for the shared invoice
  // opened via thebookx.in?orderID=…). Defaults to the full checkout flow.
  showReward = true,
  // Real order id / date to print on the receipt (falls back to a generated
  // ref for the live checkout flow).
  orderRefIn = "",
  dateIn = "",
  // Loading-screen copy (invoice view overrides the checkout wording).
  loadingTitle = "Placing your order…",
  loadingSub = "Just a moment, confirming your details",
  // Replay the print haptic on first tap — needed for the shared-invoice flow
  // where there's no prior user gesture (browsers block auto-vibration).
  hapticOnTap = false,
}) {
  const isUPI = paymentMode === "UPI";
  const [isProcessing, setIsProcessing] = useState(true);

  useEffect(() => {
    const t = setTimeout(() => {
      setIsProcessing(false);
    }, 1600);
    return () => clearTimeout(t);
  }, []);

  // Haptic buzz while the receipt "prints" (gentle pulses for ~3.4s, then stop).
  useEffect(() => {
    if (isProcessing) return;
    if (typeof navigator !== "undefined" && navigator.vibrate) {
      const pattern = [];
      for (let i = 0; i < 34; i++) pattern.push(16, 84);
      navigator.vibrate(pattern);
    }
    return () => {
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        navigator.vibrate(0);
      }
    };
  }, [isProcessing]);

  // Shared-invoice flow (opened via a link) has no prior user gesture, so the
  // auto-vibration above is blocked by the browser. Replay the same print buzz
  // on the customer's first tap once the receipt has started printing.
  useEffect(() => {
    if (isProcessing || !hapticOnTap) return;
    if (typeof navigator === "undefined" || !navigator.vibrate) return;
    const buzz = () => {
      const pattern = [];
      for (let i = 0; i < 34; i++) pattern.push(16, 84);
      navigator.vibrate(pattern);
      window.removeEventListener("pointerdown", buzz);
    };
    window.addEventListener("pointerdown", buzz, { once: true });
    return () => window.removeEventListener("pointerdown", buzz);
  }, [isProcessing, hapticOnTap]);

  // Scratch-card reward — amount depends on order value (see orderWalletReward).
  const rewardRef = useRef(orderWalletReward(totalAmount));
  const reward = rewardRef.current;
  const [scratchOpen, setScratchOpen] = useState(false);
  const [scratched, setScratched] = useState(false);
  const [walletCredited, setWalletCredited] = useState(false);
  const handleScratchComplete = async () => {
    if (scratched) return;
    setScratched(true);
    // Wallet lives in its own sheet now: record the scratch reward as a Credit
    // transaction tagged with the order id (so it can be reversed if the order
    // is deleted). The wallet DEBIT (if any) was already written at checkout.
    const res = await creditWalletReward(phone, reward, orderRef);
    if (res?.success) setWalletCredited(true);
  };

  // ── Redesigned success view state ──
  // localFaster reflects an in-modal upgrade to faster delivery.
  const [localFaster, setLocalFaster] = useState(fasterDelivery);
  const [localDeliveryCharge, setLocalDeliveryCharge] = useState(deliveryCharge);
  const [localTotal, setLocalTotal] = useState(totalAmount);
  const [showInvoice, setShowInvoice] = useState(false);
  const [note, setNote] = useState("");
  const [noteSaving, setNoteSaving] = useState(false);
  const [noteSaved, setNoteSaved] = useState(false);
  const [showFasterConfirm, setShowFasterConfirm] = useState(false);
  const [upgrading, setUpgrading] = useState(false);
  const [upgraded, setUpgraded] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const rcptRef = useRef(null);

  // The same dates as the bag, checkout and the order page. An invoice opened
  // later counts from the day the order was placed.
  const destAddr = { state: address, city: `${city || ""} ${address || ""}`, pincode };
  const [openedMs] = useState(() => Date.now());
  const placedMs = placedFromOrderId(orderRefIn) || openedMs;
  const etaWinOf = (express) => orderEtaWindow({ placedMs, addr: destAddr, express });
  const rangeOf = (w) => fmtEtaRange(toIst(w.from), toIst(w.by));
  const shownWin = etaWinOf(localFaster);
  const { min: winStart, max: winEnd } = shownWin;
  const deliveryWindow = `${winStart}–${winEnd} days`;
  const deliveryByDate = fmtEtaDate(toIst(shownWin.by));
  const deliveryRange = rangeOf(shownWin);
  const fasterWin = etaWinOf(true);
  const fasterRangeStr = rangeOf(fasterWin);

  // Stable display order ref + date for the printed receipt. When opened from
  // a shared invoice link we print the real order id/date instead.
  const generatedRef = useRef("TBX" + String(Date.now()).slice(-8)).current;
  const orderRef = orderRefIn || generatedRef;
  // Note/upgrade writes need the REAL sheet order id (passed as orderRefIn).
  const canEditOrder = !!orderRefIn;
  const todayStr =
    dateIn ||
    new Date().toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });

  const firstName = String(name || "").trim().split(/\s+/)[0] || "there";
  const itemCount = (cartBooks || []).reduce((s, b) => s + (b.qty || 1), 0);
  // An upgrade after ordering is added to what the order already pays.
  const fasterDelta = fasterDeliveryCharge > 0 ? expressFee(totalDiscounted) : 0;
  const upgradedDelivery = (standardDeliveryCharge || 0) + fasterDelta;
  const upgradedTotal = totalAmount + fasterDelta;

  // Save the optional customer note to the order's "Order Comment" column.
  const saveNote = async () => {
    const t = note.trim();
    if (!t || !canEditOrder) return;
    setNoteSaving(true);
    try {
      if (!savedOk(await updateOrderRow(orderRef, { "Order Comment": t }))) return;
      setNoteSaved(true);
    } catch (e) {
      console.error("Note save failed:", e);
    } finally {
      setNoteSaving(false);
    }
  };

  // Confirm the faster-delivery upgrade: flip Delivery Type + charge on the row.
  const confirmFasterUpgrade = async () => {
    if (!canEditOrder) return;
    setUpgrading(true);
    try {
      if (!savedOk(await updateOrderRow(orderRef, {
        "Delivery Type": "Faster",
        "Delivery Charge": String(upgradedDelivery),
        "Total Amount": String(upgradedTotal),
      }))) return;
      setLocalFaster(true);
      setLocalDeliveryCharge(upgradedDelivery);
      setLocalTotal(upgradedTotal);
      setUpgraded(true);
      setShowFasterConfirm(false);
    } catch (e) {
      console.error("Faster upgrade failed:", e);
    } finally {
      setUpgrading(false);
    }
  };

  // Download the invoice as a PNG (lazy-loads html2canvas from CDN on demand).
  const downloadInvoice = async () => {
    const el = rcptRef.current;
    if (!el || downloading) return;
    setDownloading(true);
    try {
      if (typeof window !== "undefined" && !window.html2canvas) {
        await new Promise((res, rej) => {
          const s = document.createElement("script");
          s.src =
            "https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js";
          s.onload = res;
          s.onerror = rej;
          document.body.appendChild(s);
        });
      }
      const canvas = await window.html2canvas(el, {
        backgroundColor: "#ffffff",
        scale: 2,
      });
      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `TheBookX_invoice_${orderRef}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (e) {
      console.error("Invoice download failed:", e);
    } finally {
      setDownloading(false);
    }
  };

  const handleShareOrder = () => {
    const itemsList = (cartBooks || [])
      .map((b, i) => `${i + 1}. ${b.name} × ${b.qty}`)
      .join("\n");
    const msg = ` My TheBookX order is confirmed!\n\n Delivery by ${deliveryByDate}\n ${name}, ${address}, ${city} - ${pincode}\n\nItems:\n${itemsList}\n\nTotal: ₹${totalAmount}\n\nShop books from ₹1 https://thebookx.in`;
    if (navigator.share) {
      navigator
        .share({ title: "My TheBookX order", text: msg })
        .catch(() => {});
    } else {
      window.open(
        `https://wa.me/?text=${encodeURIComponent(msg)}`,
        "_blank",
        "noopener,noreferrer",
      );
    }
  };

  const handleNeedHelp = () => {
    const itemsList = cartBooks
      .map(
        (b, i) =>
          `${i + 1}. ${b.name} × ${b.qty} = ₹${b.discountedPrice * b.qty}`,
      )
      .join("\n");
    const msg = `Hi TheBookX \n\nI just placed a COD order and need help:\n\n Name: ${name}\n Phone: ${phone}\n Address: ${address}, ${city} - ${pincode}\n Delivery: ${fasterDelivery ? "Faster" : "Standard"}\n\nItems:\n${itemsList}\n\nTotal: ₹${totalAmount}`;
    window.open(
      `https://wa.me/917710892108?text=${encodeURIComponent(msg)}`,
      "_blank",
    );
  };

  const handleOverlayClick = () => {
    if (isProcessing) return;
    onClose();
  };

  return (
    <motion.div
      className="bill-modal-overlay cod-success-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={handleOverlayClick}
      style={{ maxWidth: "980px", margin: "0 auto" }}
    >
      <motion.div
        className="bill-modal ckm cod-success-modal"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        onClick={(e) => e.stopPropagation()}
      >
        <AnimatePresence mode="wait">
          {isProcessing ? (
            loadingTitle === "Placing your order…" ? (
            <motion.div
              key="processing"
              className="po-host"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.3 }}
            >
              <PlacingOrder
                label={String(name || "").trim().split(/\s+/)[0] ? `${String(name).trim().split(/\s+/)[0]}'s address` : "Your address"}
                address={[address, city, pincode].filter(Boolean).join(", ")}
              />
            </motion.div>
          ) : (
            <motion.div
                key="processing"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.3 }}
                style={{
                  padding: "48px 20px",
                  textAlign: "center",
                  flex: 1,
                  width: "100%",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 12,
                }}
              >
                <div
                  style={{
                    position: "relative",
                    width: 80,
                    height: 80,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <motion.div
                    animate={{
                      scale: [1, 1.18, 1],
                      opacity: [0.4, 0.15, 0.4],
                    }}
                    transition={{
                      duration: 1.6,
                      repeat: Infinity,
                      ease: "easeInOut",
                    }}
                    style={{
                      position: "absolute",
                      inset: 0,
                      borderRadius: "50%",
                      background:
                        "radial-gradient(circle, var(--tertiary, #fb8500) 0%, transparent 70%)",
                    }}
                  />
                  <span className="bxl" style={{ "--s": "40px" }} aria-hidden="true" />
                </div>
  
                <motion.h2
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 }}
                  className="weight-700"
                  style={{ fontSize: 18, margin: "8px 0 4px" }}
                >
                  {loadingTitle}
                </motion.h2>
                <motion.p
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.3 }}
                  className="font-12 dark-50"
                  style={{ margin: 0 }}
                >
                  {loadingSub}
                </motion.p>
  
                <div className="flex flex-row gap-6" style={{ marginTop: 12 }}>
                  {[0, 1, 2].map((i) => (
                    <motion.div
                      key={i}
                      animate={{ opacity: [0.3, 1, 0.3], y: [0, -3, 0] }}
                      transition={{
                        duration: 1.2,
                        repeat: Infinity,
                        ease: "easeInOut",
                        delay: i * 0.15,
                      }}
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: "50%",
                        background: "var(--tertiary, #fb8500)",
                      }}
                    />
                  ))}
                </div>
              </motion.div>
          )
          ) : (
            <motion.div
              key="success"
              className="cod-success-body"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
            >
              <div className="cod-success-scroll">
                {/* Celebration confetti burst */}
                <div className="ok-confetti" aria-hidden="true">
                  {Array.from({ length: 22 }).map((_, i) => (
                    <span
                      key={i}
                      className="ok-confetti-p"
                      style={{
                        left: `${(i * 4.6) % 100}%`,
                        background: [
                          "#fb8500",
                          "#16a34a",
                          "#e5638a",
                          "#e6a83c",
                          "#c0223b",
                        ][i % 5],
                        animationDelay: `${(i % 7) * 0.12}s`,
                      }}
                    />
                  ))}
                </div>

                {/* ── Thank-you + summary (shown first) ── */}
                <div className="ok-summary">
                  <div className="ok-thanks">
                    <span className="ok-thanks-ic">
                      <CheckCircle2 size={26} strokeWidth={2.4} />
                    </span>
                    <strong>Thank you, {firstName}!</strong>
                    <span className="ok-thanks-sub">
                      {isUPI && paid
                        ? "Your payment is received and your order is confirmed."
                        : "Your order is confirmed."}
                    </span>
                  </div>

                  {/* Scratch reward — 3 fanned pop-up cards, right below thanks */}
                  {showReward && (
                    <button
                      type="button"
                      className={`ok-scratch3${walletCredited ? " done" : ""}`}
                      onClick={() => setScratchOpen(true)}
                    >
                      <span className="ok-sc3-stage">
                        <span className="ok-sc3 a">
                          <Gift size={15} />
                        </span>
                        <span className="ok-sc3 b">₹</span>
                        <span className="ok-sc3 c">
                          <Sparkles size={15} />
                        </span>
                      </span>
                      <span className="ok-sc3-cap">
                        {walletCredited
                          ? `₹${reward} added to your wallet`
                          : "You've won a scratch card! Tap to scratch"}
                      </span>
                    </button>
                  )}

                  {/* Timeline — truck moving on a dashed line + arrival + upgrade */}
                  <div className="ok-eta">
                    <div className="ok-tl" aria-hidden="true">
                      <span className="ok-tl-dot" />
                      <span className="ok-tl-track" />
                      <span
                        className={`ok-tl-truck${localFaster ? " air" : " rail"}`}
                      >
                        <span className="ok-tl-veh">
                          {localFaster ? "✈️" : "🚆"}
                        </span>
                      </span>
                      <span className="ok-tl-dot end">
                        <MapPin size={13} />
                      </span>
                    </div>

                    {/* Arrival → deliver-to card → be-present note + CTA */}
                    <div className="ok-deliver">
                      {/* Arriving header + faster-delivery upgrade — grouped in
                          one card for a single, consistent delivery block. */}
                      <div className="ok-eta-group">
                        <strong className="ok-eta-title">
                          Arriving {deliveryRange}
                        </strong>

                        <div className="ok-eta-meta">
                          <span className="ok-eta-sub">{deliveryWindow}</span>
                          <span className="ok-eta-mdot">·</span>
                          <span
                            className={`ok-badge${localFaster ? " fast" : ""}`}
                          >
                            {localFaster
                              ? "Faster delivery"
                              : "Standard delivery"}
                          </span>
                        </div>

                        {!localFaster && canEditOrder && fasterDelta > 0 && (
                          <div className="ok-upgrade">
                            <span className="ok-upgrade-txt">
                              <Zap size={13} />{" "}
                              Faster by <b>{fasterRangeStr}</b> · {windowText([fasterWin.min, fasterWin.max])}
                            </span>
                            <button
                              type="button"
                              className="ok-upgrade-btn"
                              onClick={confirmFasterUpgrade}
                              disabled={upgrading}
                            >
                              {upgrading ? "…" : `Upgrade · +₹${fasterDelta}`}
                            </button>
                          </div>
                        )}
                        {upgraded && (
                          <div className="ok-upgraded">
                            <CheckCircle2 size={14} /> Upgraded to Faster
                            delivery.
                          </div>
                        )}

                        {/* Be-present note — inside the arriving card, icon +
                            heading + description with an inline reschedule link. */}
                        <div className="ok-present">
                          <Info size={15} />
                          <span className="ok-present-body">
                            <strong>
                              Be available on {deliveryRange}
                            </strong>
                            <span className="ok-present-desc">
                              Please be at this address to receive your order.
                              Not available then?{" "}
                              <button
                                type="button"
                                className="ok-present-link"
                                onClick={() => {
                                  const msg = `Hi TheBookX, I need a different delivery date for my order.${
                                    orderRef ? `\n\nOrder ID: ${orderRef}` : ""
                                  }\nName: ${name || ""}\nPhone: +91 ${phone || ""}\nCurrent window: ${deliveryRange}`;
                                  window.open(
                                    `https://wa.me/917710892108?text=${encodeURIComponent(msg)}`,
                                    "_blank",
                                    "noopener,noreferrer",
                                  );
                                }}
                              >
                                change the date
                              </button>
                              .
                            </span>
                          </span>
                        </div>
                      </div>

                      {/* Deliver-to — name + address with icons, in a rounded
                          bordered card consistent with the rest of the sheet. */}
                      <div className="ok-deliver-card">
                        <div className="ok-deliver-row">
                          <span className="ok-deliver-ic">
                            <User size={15} />
                          </span>
                          <span className="ok-deliver-val">{name}</span>
                        </div>
                        <div className="ok-deliver-row">
                          <span className="ok-deliver-ic">
                            <Home size={15} />
                          </span>
                          <span className="ok-deliver-val">
                            {String(address || "")
                              .replace(
                                /,?\s*Pinned location:\s*https?:\/\/\S+/i,
                                "",
                              )
                              .trim()}
                            {city ? `, ${city}` : ""}
                            {pincode ? ` - ${pincode}` : ""}
                            {" · +91 "}
                            {phone}
                          </span>
                        </div>
                      </div>

                      {/* Cancellation / confirmation notice (payment-aware) */}
                      <div className="ok-cancel-note">
                        <span className="ok-cancel-title">
                          <Info size={14} /> Good to know
                        </span>
                        <ul className="ok-cancel-list">
                          <li>This order can&apos;t be cancelled once placed.</li>
                          {paymentMode === "COD" && (
                            <li>
                              You may get a call or WhatsApp to confirm your
                              order — please stay responsive so it isn&apos;t
                              delayed.
                            </li>
                          )}
                        </ul>
                        <a
                          href="/terms#cancellation-policy"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ok-cancel-link"
                        >
                          View cancellation policy →
                        </a>
                      </div>

                    </div>
                  </div>

                  <div className="ok-hr" />

                  <div className="ok-books">
                    <div className="ok-covers">
                      {(cartBooks || []).slice(0, 4).map((b, i) => (
                        <span className="ok-cover" key={i}>
                          {b.image ? (
                            <Image
                              src={b.image}
                              alt={b.name || "book"}
                              width={34}
                              height={46}
                            />
                          ) : (
                            <Package size={16} />
                          )}
                        </span>
                      ))}
                    </div>
                    <span className="ok-books-count">
                      {itemCount} {itemCount === 1 ? "item" : "items"}
                    </span>
                    <span className="ok-total">
                      <span className="ok-total-lbl">
                        {isUPI && paid ? "Paid" : "Total"}
                      </span>
                      <b>₹{localTotal}</b>
                    </span>
                  </div>
                </div>

                {/* ── Order note ── */}
                {canEditOrder && <div className="ok-hr" />}
                {canEditOrder && (
                  <div className="ok-note">
                    <label className="ok-note-lbl">
                      Add a note for this order
                      <span className="ok-note-opt"> (optional)</span>
                    </label>
                    {noteSaved ? (
                      <div className="ok-note-saved">
                        <Check size={14} /> Note added to your order.
                      </div>
                    ) : (
                      <div className="ok-note-row">
                        <input
                          className="ok-note-input"
                          placeholder="e.g. Call before delivery…"
                          maxLength={160}
                          value={note}
                          onChange={(e) => setNote(e.target.value)}
                          onKeyDown={(e) =>
                            e.key === "Enter" && note.trim() && saveNote()
                          }
                        />
                        <button
                          type="button"
                          className="ok-note-add"
                          onClick={saveNote}
                          disabled={!note.trim() || noteSaving}
                        >
                          {noteSaving ? "…" : "Add"}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* ── Download invoice — secondary outlined; opens the printer
                    modal where the receipt prints and can be saved ── */}
                <button
                  type="button"
                  className="sec-big-btn width100 ok-invoice-dlbtn"
                  onClick={() => setShowInvoice(true)}
                >
                  <Download size={16} /> Download invoice
                </button>

                {showInvoice && (
                  <div
                    className="ok-sheet-overlay"
                    onClick={() => setShowInvoice(false)}
                  >
                    <div
                      className="ok-sheet"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="ok-sheet-hd">
                        <span className="ok-sheet-title">
                          <Info size={16} /> Your invoice
                        </span>
                        <button
                          type="button"
                          className="ok-sheet-x"
                          onClick={() => setShowInvoice(false)}
                        >
                          <X size={18} />
                        </button>
                      </div>
                      <div className="ok-sheet-body">
                        {/* Printed receipt — slides out of the printer slot */}
                        <div className="rcpt-stage">
                          <div className="rcpt-printer" aria-hidden="true">
                            <span className="rcpt-lip" />
                          </div>
                      <motion.div
                        ref={rcptRef}
                        className="rcpt"
                        initial={{ y: "-109%" }}
                        animate={{ y: 0 }}
                        transition={{ duration: 3.4, ease: "linear", delay: 0.2 }}
                      >
                    <div className="rcpt-head">
                      <span className="rcpt-brand">TheBookX</span>
                      <span className="rcpt-status">
                        <CheckCircle2 size={13} strokeWidth={3} /> ORDER
                        CONFIRMED
                      </span>
                      <span className="rcpt-thanks">
                        Thank you for your order!
                      </span>
                    </div>

                    <div className="rcpt-dash" />

                    <div className="rcpt-line">
                      <span>Order</span>
                      <b>{orderRef}</b>
                    </div>
                    <div className="rcpt-line">
                      <span>Date</span>
                      <span>{todayStr}</span>
                    </div>
                    <div className="rcpt-line">
                      <span>Payment</span>
                      <span>
                        {paymentLabel
                          ? paymentLabel
                          : isUPI
                            ? paid
                              ? "UPI · Paid"
                              : "UPI · Unpaid"
                            : "Cash on Delivery"}
                      </span>
                    </div>

                    <div className="rcpt-dash" />

                    <div className="rcpt-items">
                      {cartBooks?.map((b, i) => (
                        <div className="rcpt-item" key={i}>
                          <span className="rcpt-item-nm">
                            {i + 1}. {b.name}
                          </span>
                          <span className="rcpt-item-q">
                            {b.qty} × ₹{b.discountedPrice}
                          </span>
                          <span className="rcpt-item-amt">
                            ₹{b.discountedPrice * b.qty}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="rcpt-dash" />

                    <div className="rcpt-line">
                      <span>Subtotal</span>
                      <span>₹{totalDiscounted}</span>
                    </div>
                    {offerDiscount > 0 && (
                      <div className="rcpt-line green">
                        <span>Offer{offerLabel ? ` (${offerLabel})` : ""}</span>
                        <span>-₹{offerDiscount}</span>
                      </div>
                    )}
                    {couponDiscount > 0 && appliedCoupon && (
                      <div className="rcpt-line green">
                        <span>Coupon ({appliedCoupon.code})</span>
                        <span>-₹{couponDiscount}</span>
                      </div>
                    )}
                    {walletApplied > 0 && (
                      <div className="rcpt-line green">
                        <span>Wallet</span>
                        <span>-₹{walletApplied}</span>
                      </div>
                    )}
                    <div className="rcpt-line">
                      <span>
                        {fasterDelivery
                          ? "Faster delivery"
                          : "Standard delivery"}
                      </span>
                      <span>
                        {deliveryCharge > 0 ? `+₹${deliveryCharge}` : "FREE"}
                      </span>
                    </div>
                    {giftWrap && giftWrapCharge > 0 && (
                      <div className="rcpt-line">
                        <span>Gift wrap</span>
                        <span>+₹{giftWrapCharge}</span>
                      </div>
                    )}
                    {quickReadTotal > 0 && (
                      <div className="rcpt-line">
                        <span>QuickReads ({quickReadCount})</span>
                        <span>+₹{quickReadTotal}</span>
                      </div>
                    )}
                    {codFee > 0 && (
                      <div className="rcpt-line">
                        <span>COD handling fee</span>
                        <span>+₹{codFee}</span>
                      </div>
                    )}

                    <div className="rcpt-dash bold" />
                    <div className="rcpt-total">
                      <span>{isUPI && paid ? "PAID" : "TO PAY"}</span>
                      <span>₹{totalAmount}</span>
                    </div>
                    <div className="rcpt-dash" />

                    <div className="rcpt-block">
                      <span className="rcpt-block-lbl">DELIVER TO</span>
                      <span className="rcpt-block-v">{name}</span>
                      <span className="rcpt-block-s">
                        {address}, {city} - {pincode}
                      </span>
                      <span className="rcpt-block-s">+91 {phone}</span>
                    </div>

                    <div className="rcpt-eta-line">
                      {fasterDelivery ? <Zap size={12} /> : <Truck size={12} />}
                      Est. delivery {deliveryRange} · {deliveryWindow}
                    </div>

                    <div className="rcpt-barcode" aria-hidden="true" />
                    <span className="rcpt-barcode-no">* {orderRef} *</span>

                    <Link href="/profile" className="rcpt-track">
                      Track &amp; manage order
                    </Link>
                        </motion.div>
                        </div>
                        <button
                          type="button"
                          className="pri-big-btn width100 ok-sheet-dl"
                          onClick={downloadInvoice}
                          disabled={downloading}
                        >
                          <Download size={15} />{" "}
                          {downloading ? "Preparing…" : "Download invoice"}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {showReward && (
                  <ScratchRewardSheet
                    open={scratchOpen}
                    onClose={() => setScratchOpen(false)}
                    onViewProfile={onViewProfile}
                    eligible
                    reward={reward}
                    scratched={scratched}
                    onScratch={handleScratchComplete}
                    note={
                      <>
                        <strong>
                          ₹{reward} is applicable only on your next order.
                        </strong>{" "}
                        If you cancel this order, this wallet amount will be
                        wiped off — so please keep your order to enjoy the
                        reward.
                      </>
                    }
                  />
                )}
              </div>
              {/* Fixed footer — two actions in one row (scratch is up top now) */}
              <div className="cod-success-footer">
                {/* Pay here — shown on a shared invoice for an unpaid order */}
                {onPayNow && !(isUPI && paid) && (
                  <button
                    type="button"
                    className="pri-big-btn cod-pay-here"
                    onClick={onPayNow}
                  >
                    Pay here · ₹{totalAmount}
                    <ArrowRight size={16} strokeWidth={2.5} />
                  </button>
                )}

                <div className="cod-success-actions">
                  {onViewProfile && (
                    <button
                      className="pri-big-btn flex flex-row items-center justify-center gap-6"
                      onClick={onViewProfile}
                    >
                      <User size={15} />
                      Go to profile
                    </button>
                  )}
                  <button
                    className="sec-big-btn flex flex-row items-center justify-center gap-6"
                    onClick={handleNeedHelp}
                  >
                    <Headphones size={14} />
                    Need help
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}

// =====================================================================
// Desktop = no UPI app on this device: scan the QR with a phone instead.
export function isUpiDesktop() {
  if (typeof window === "undefined") return false;
  return (
    !/android|iphone|ipad|ipod|mobile/i.test(navigator.userAgent || "") &&
    !!window.matchMedia?.("(min-width: 769px)").matches
  );
}

// ============== Sub-component: UPIPaymentModal =======================
// =====================================================================
export function UPIPaymentModal({
  helpCtx = null,
  finalPayable,
  fasterDelivery,
  fasterDeliveryCharge,
  standardDeliveryCharge,
  giftWrap,
  giftWrapCharge,
  quickReadCount = 0,
  quickReadTotal = 0,
  totalToPay,
  advanceMode = false,
  qrUnlocked,
  upiCopied,
  upiPhase = "await",
  verifyCountdown = 30,
  reassured = false,
  chosenApp = "",
  onVerifyStatus,
  desk: deskProp, // desktop layout; worked out here when not passed
  upiId,
  onRevealQR,
  onCopyUpi,
  onDownloadQR,
  onVerify,
  onClose,
  onWhatsAppFallback,
  onSwitchToCOD,
  onCheckStatus,
  onTryAgain,
  onAutoConfirm,
  onPollStatus,
  summaryName = "",
  summaryItems = [],
  codLaterAmount = 0,
}) {
  const [deskAuto] = useState(() => isUpiDesktop());
  const desk = deskProp ?? deskAuto;
  // On arrival, glide to the bottom and back up once, so the shopper sees
  // everything below the QR (trust notes, links) before paying.
  const upiScrollRef = useRef(null);
  useEffect(() => {
    const el = upiScrollRef.current;
    if (!el) return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const down = setTimeout(() => {
      if (el.scrollHeight - el.clientHeight > 24) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    }, 1300); // after the QR card has settled
    const up = setTimeout(() => el.scrollTo({ top: 0, behavior: "smooth" }), 2800);
    const stop = () => {
      clearTimeout(down);
      clearTimeout(up);
    };
    // Any touch / wheel by the shopper cancels the preview.
    el.addEventListener("pointerdown", stop, { once: true });
    el.addEventListener("wheel", stop, { once: true, passive: true });
    return () => {
      stop();
      el.removeEventListener("pointerdown", stop);
      el.removeEventListener("wheel", stop);
    };
  }, []);

  // Success tick + failed screens replace the QR body for those two phases.
  if (upiPhase === "success" || upiPhase === "failed") {
    const failed = upiPhase === "failed";
    return (
      <motion.div
        className="bill-modal-overlay upiv3-overlay"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={failed ? onClose : undefined}
        style={{ maxWidth: "980px", margin: "0 auto" }}
      >
        <motion.div
          className="bill-modal ckm upiv3-modal"
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ duration: 0.4, ease: "easeOut" }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className={`upiv3-result ${failed ? "is-failed" : "is-success"}`}>
            <div className="upiv3-result-icon">
              {failed ? <AlertCircle size={40} strokeWidth={2.6} /> : <Check size={44} strokeWidth={3} />}
            </div>
            {failed ? (
              <>
                <p className="pf-kicker">Your payment didn&apos;t go through</p>
                <h3 className="upiv3-result-title pf-title">
                  Don&apos;t worry, we won&apos;t let your books wait!
                </h3>
              </>
            ) : (
              <>
                <h3 className="upiv3-result-title">Payment confirmed</h3>
                <p className="upiv3-result-sub">Thank you! Taking you to your order…</p>
              </>
            )}

            {failed && (
              <>
                {/* Instamart-style recovery: place the order now, pay later. */}
                <div className="pf-steps">
                  <div className="pf-step done">
                    <span className="pf-dot" />
                    <b>Place your order now</b>
                  </div>
                  <div className="pf-step">
                    <span className="pf-dot" />
                    <span>Pay by cash or UPI when your books arrive</span>
                  </div>
                </div>
                <div className="pf-sum">
                  <span>
                    {summaryItems.reduce((n, it) => n + (it.qty || 1), 0)} item
                    {summaryItems.reduce((n, it) => n + (it.qty || 1), 0) === 1 ? "" : "s"}
                    {summaryName ? ` · ${summaryName}` : ""}
                  </span>
                  <span className="pf-sum-names">
                    {summaryItems.slice(0, 3).map((it) => it.name).join(", ")}
                    {summaryItems.length > 3 ? ` +${summaryItems.length - 3} more` : ""}
                  </span>
                </div>
                {onSwitchToCOD && !advanceMode && (
                  <button type="button" className="pf-primary" onClick={onSwitchToCOD}>
                    Order now &amp; pay ₹{codLaterAmount || totalToPay} later
                  </button>
                )}
                <button type="button" className="pf-secondary" onClick={onTryAgain}>
                  <RefreshCw size={15} /> Try paying online again · ₹{totalToPay}
                </button>
                <button type="button" className="pf-skip" onClick={onClose}>
                  Don&apos;t place order
                </button>
                {onSwitchToCOD && !advanceMode && codLaterAmount > totalToPay && (
                  <p className="pf-note">Pay on delivery ships Standard and includes the COD fee.</p>
                )}
              </>
            )}
          </div>
        </motion.div>
      </motion.div>
    );
  }

  return (
    <motion.div
      className="bill-modal-overlay upiv3-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      style={{ maxWidth: "980px", margin: "0 auto" }}
    >
      <motion.div
        className="bill-modal ckm upiv3-modal"
        initial={{ y: "100%" }}
        animate={{ y: 0 }}
        exit={{ y: "100%" }}
        transition={{ duration: 0.4, ease: "easeOut" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="bill-header sw-head">
          <button type="button" className="sw-back" onClick={onClose} aria-label="Back to payment options">
            <ArrowLeft size={20} />
          </button>
          <span className="sw-head-txt">
            <b>Scan &amp; pay</b>
            <small>
              UPI · To pay ₹{totalToPay}
              {advanceMode ? " advance" : ""}
            </small>
          </span>
          <span className="upiv3-head-r">
            <CheckoutHelp ctx={{ ...(helpCtx || {}), amount: totalToPay, step: "Scan & pay (UPI)" }} />
            {SHOW_UPI_WHATSAPP && (
            <a
              className="upiv3-help"
              href={`https://wa.me/917710892108?text=${encodeURIComponent(
                `Hi TheBookX, I'm facing an issue with online payment for my order of ₹${totalToPay}. Please help.`,
              )}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <FaWhatsapp size={14} /> Help
            </a>
            )}
          </span>
        </div>
        <SwSteps at={2} />

        <div className="upiv3 upiv3-scroll" ref={upiScrollRef}>
          {/* Phones: compact pay-to card (the full QR card is too tall). */}
          <UpiPayToCard
            hero
            className="upiv3-payto-mob"
            amount={totalToPay}
            upiId={upiId}
            advance={advanceMode}
          />
          <span className="sw-cap upiv3-desk-only">Scan to pay</span>
          {/* QR shows immediately; a 2s loader blurs it while it "generates" */}
          <motion.div
            className="upiv3-qr upiv3-desk-only"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            {/* QR card */}
            <div className="upiv3-qr-card">
              <div className="upiv3-qr-top">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/icon-192.png" alt="" className="upiv3-qr-logo" />
                <div className="upiv3-qr-top-l">
                  <span className="upiv3-qr-payee-lbl">Paying to</span>
                  <span className="upiv3-qr-payee">
                    TheBookX
                    <span className="upiv3-qr-verified" title="Verified merchant">
                      <BadgeCheck size={14} />
                    </span>
                  </span>
                </div>
                <span className="upiv3-qr-amt">
                  ₹{totalToPay}
                  {advanceMode && (
                    <span className="upiv3-qr-adv">advance</span>
                  )}
                </span>
              </div>

              {/* How to use the QR: scan from another phone, or upload it */}
              <div className="upiv3-hints" aria-label="Two ways to pay with this QR">
                <span className="upiv3-hint l">
                  <span className="upiv3-hint-txt">
                    <Smartphone size={15} />
                    <span className="upiv3-hint-2l">
                      <small>Scan from</small>
                      <b>another phone</b>
                    </span>
                  </span>
                  <svg className="upiv3-hint-arrow" viewBox="0 0 60 44" aria-hidden="true">
                    <path d="M6 4 C 10 26, 26 36, 50 38" />
                    <path d="M42 31 L 51 38 L 41 43" />
                  </svg>
                </span>
                <span className="upiv3-hint r">
                  <button
                    type="button"
                    className="upiv3-hint-txt upiv3-hint-dl"
                    onClick={onDownloadQR}
                    disabled={!qrUnlocked}
                    data-no-busy
                  >
                    <span className="upiv3-hint-2l">
                      <small>Or upload it in your app</small>
                      <b>Download QR</b>
                    </span>
                    <Download size={15} />
                  </button>
                  <svg className="upiv3-hint-arrow" viewBox="0 0 60 44" aria-hidden="true">
                    <path d="M54 4 C 50 26, 34 36, 10 38" />
                    <path d="M18 31 L 9 38 L 19 43" />
                  </svg>
                </span>
              </div>
              <div
                className={`upiv3-qr-img${qrUnlocked ? " ready" : " loading"}`}
              >
                {/* scanner corner brackets */}
                <span className="upiv3-corner tl" aria-hidden="true" />
                <span className="upiv3-corner tr" aria-hidden="true" />
                <span className="upiv3-corner bl" aria-hidden="true" />
                <span className="upiv3-corner br" aria-hidden="true" />
                <Image
                  src="/books/uskillbook.png"
                  alt="UPI QR Code"
                  width={300}
                  height={360}
                />
                {qrUnlocked && (
                  <span className="upiv3-scanline" aria-hidden="true" />
                )}
                {!qrUnlocked && (
                  <div className="upiv3-qr-loader">
                    <span className="upiv3-spin lg" />
                    <span>Generating secure QR…</span>
                  </div>
                )}
              </div>

              <span className="upiv3-qr-scan">
                {qrUnlocked
                  ? "Scan with any UPI app to pay"
                  : "Hang tight — preparing your QR"}
              </span>
              <div className="upiv3-idrow">
                <span className="upiv3-idrow-txt">
                  <small>UPI ID</small>
                  <b>{upiId}</b>
                </span>
                <button
                  type="button"
                  className="upiv3-icbtn"
                  onClick={onCopyUpi}
                  aria-label={upiCopied ? "UPI ID copied" : "Copy UPI ID"}
                  title="Copy UPI ID"
                  data-no-busy
                >
                  {upiCopied ? <Check size={16} strokeWidth={3} /> : <Copy size={16} />}
                </button>
                <button
                  type="button"
                  className="upiv3-icbtn"
                  onClick={onDownloadQR}
                  disabled={!qrUnlocked}
                  aria-label="Save QR"
                  title="Save QR"
                  data-no-busy
                >
                  <Download size={16} />
                </button>
              </div>

              {/* Live status — flips to a reassuring "confirmed" once the
                  shopper taps Check again / I've paid */}
              {qrUnlocked &&
                (reassured ? (
                  <span className="upiv3-status ok">
                    <Check size={14} /> Order confirmed — we&apos;re processing it
                  </span>
                ) : (
                  <span className="upiv3-status">
                    <span className="upiv3-status-dot" />
                    Waiting for your payment…
                  </span>
                ))}
            </div>
          </motion.div>

          {/* Trust footer */}
          <span className="sw-cap upiv3-desk-only">Safe &amp; tracked</span>
          <div className="upiv3-trust">
            <span>
              <ShieldCheck size={13} /> 256-bit encrypted
            </span>
            <span>
              <Package size={13} /> Tracked end-to-end
            </span>
          </div>

          {/* Desktop: they pay by scanning the QR above with their phone */}
          <div className="upiv3-deskscan upiv3-desk-only">
            <span className="upiv3-deskscan-ic" aria-hidden="true">
              <Smartphone size={20} />
            </span>
            <span>
              <b>On a computer? Scan the QR with your phone</b>
              <small>
                Open any UPI app on your phone, tap Scan, and pay ₹{totalToPay}. We confirm it here automatically.
              </small>
            </span>
          </div>

          {/* The two ways to pay (download QR / paste UPI ID): under the trust
              strip on phones, the right-hand column on desktop */}
          <div className="upiv3-options">
            <UpiPayOptions amount={totalToPay} upiId={upiId} advance={advanceMode} tabs={desk} />
          </div>
        </div>

        {/* Fixed footer — UPI id / Save QR + verify actions + COD link */}
        <div className="upiv3-footer">


          {/* Primary: open the UPI app (phones only; desktop scans the QR) */}
          {qrUnlocked && !desk && (
            <UpiAppLaunchRow
              upiId={upiId}
              amount={totalToPay}
              chosenApp={chosenApp}
              advance={advanceMode}
              onWhatsApp={SHOW_UPI_WHATSAPP ? onWhatsAppFallback : undefined}
              onAutoConfirm={onAutoConfirm}
              onPollStatus={onPollStatus}
              onSwitchToCOD={onSwitchToCOD}
              codAmount={codLaterAmount}
            />
          )}

          {/* Secondary: one verify button (loader while preparing/checking) */}
          <div className="upiv3-actions-row">
            {upiPhase === "await" || upiPhase === "counting" ? (
              <span className="upiv3-verify is-loading">
                <span className="upiv3-spin dark" />
                {upiPhase === "await" ? "Preparing secure QR…" : `Checking for your payment… ${verifyCountdown}s`}
              </span>
            ) : (
              <button
                type="button"
                className="upiv3-verify"
                onClick={onVerifyStatus}
                disabled={upiPhase === "rechecking"}
              >
                {upiPhase === "rechecking" ? (
                  <>
                    <span className="upiv3-spin dark" /> Checking payment status…
                  </>
                ) : (
                  <>
                    <ShieldCheck size={16} /> I&apos;ve paid, verify status
                  </>
                )}
              </button>
            )}
          </div>

          {/* Quiet links */}
          <div className="upiv3-links">
            {SHOW_UPI_WHATSAPP && (
              <button type="button" onClick={onWhatsAppFallback}>
                <FaWhatsapp size={13} /> Verify on WhatsApp
              </button>
            )}
            {onSwitchToCOD && (
              <>
                {SHOW_UPI_WHATSAPP && <span aria-hidden="true">·</span>}
                <button type="button" onClick={onSwitchToCOD}>
                  Pay on delivery instead
                </button>
              </>
            )}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
}
