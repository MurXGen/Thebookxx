"use client";
import "./page.styles.css";

import BookCard from "@/components/BookCard";
import { tgCustomer, tgItem, tgText, tgTime } from "@/lib/telegramText";
import { deliveryWindows, etaRangeFor, fmtEtaRange, getDeliveryEta, windowText } from "@/lib/deliveryEta";
import { isThunderPincode, thunderCharge, thunderEta } from "@/lib/thunderDelivery";
import { comboPairDiscount } from "@/utils/combos";
import CartItemRow from "@/components/CartItemRow";
import LazyBookGrid from "@/components/UI/LazyBookGrid";
import BagFrame from "@/components/bag/BagFrame";
import CheckoutGuide from "@/components/CheckoutGuide";
import OneRupeeUnlock from "@/components/OneRupeeUnlock";
import GiftButton from "@/components/GiftButton";
import OffersSheet from "@/components/OffersSheet";
import WelcomeCouponPopup from "@/components/WelcomeCouponPopup";
import ExpressOffer from "@/components/ExpressOffer";
import { trackEvent } from "@/lib/ga";
import { readBagCoupon, saveBagCoupon, bagCouponOff, BAG_COUPON_EVENT, WELCOME_CODE } from "@/utils/bagCoupon";
import RecentlyViewed from "@/components/RecentlyViewed";
import RecommendationModal from "@/components/RecommendationModal";
import OrderRewards from "@/components/OrderRewards";
import BagQuickAdd from "@/components/BagQuickAdd";
import { fetchProStatus, cachedProStatus } from "@/utils/proPlan";
import SearchOverlay from "@/components/SearchOverlay";
// The checkout modal is large (JS + CSS), so the bag loads it in the
// background once the page has settled — or right away when checkout opens.
let addressModalP = null;
const loadAddressModal = () =>
  (addressModalP ||= import("@/components/UI/AddressModal").then((m) => m.default));
function AddressModal(props) {
  const [Comp, setComp] = useState(null);
  useEffect(() => {
    let live = true;
    const go = () => loadAddressModal().then((C) => live && setComp(() => C));
    if (props.open) {
      go();
      return () => {
        live = false;
      };
    }
    let idle = 0;
    const t = setTimeout(() => {
      idle = window.requestIdleCallback ? window.requestIdleCallback(go, { timeout: 3000 }) : (go(), 0);
    }, 1500);
    return () => {
      live = false;
      clearTimeout(t);
      if (idle && window.cancelIdleCallback) window.cancelIdleCallback(idle);
    };
  }, [props.open]);
  return Comp ? <Comp {...props} /> : null;
}
import { SavingsGlow, TopUpCard, BillCard, PolicyNote } from "@/components/BagSections";
import { BagTiles, DeliveryLane, GiftRibbon } from "@/components/bag/BagTiles";
import { BAG_ADDONS_KEY, MAX_BAG_BOOKMARKS, BAG_BOOKMARK_UNIT } from "@/components/BagAddons";
import DeliveryEtaStripe from "@/components/DeliveryEtaStripe";
import OrderSuccessCard from "@/components/UI/OrderSuccessCard";
import { AppPromoCard } from "@/components/AppInstall";
import BillModal from "@/components/UI/BillModal";
import CartOfferStrip from "@/components/UI/CartOfferStrip";
import FreeShippingNudgeModal from "@/components/UI/FreeShippingNudgeModal";
import HorizontalScroll from "@/components/UI/HorizontalScroll";
import BookRails from "@/components/BookRails";
import WishlistStrip from "@/components/WishlistStrip";
import QuickReadsCheckout from "@/components/quickreads/QuickReadsCheckout";
import QuickReadsReader from "@/components/quickreads/QuickReadsReader";
import {
  unlockedBookIds,
  submitQuickReadOrder,
  grantBookAccess,
  notifyQuickReadTelegram,
} from "@/lib/quickreads";
import { QUICKREAD_PRICE, quickReadFrameCount } from "@/data/quickreadsMeta";
import { Minus, Plus, ArrowRight } from "lucide-react";
import Sheet from "@/components/UI/Sheet";
import { useStore } from "@/context/StoreContext";
import UpiResume from "@/components/UI/UpiResume";
import { showToast } from "@/context/ToastContext";
import { books } from "@/utils/book";
import { motion, AnimatePresence } from "framer-motion";
import {
  getCartOffers,
  getBestUnlockedFlat,
  resolveAppliedOffer,
  getDeliveryCharge,
  getDeliveryLabel,
  getDeliveryDescription,
  getOriginalCharge,
  getMinCheckoutAmount,
  freeDeliveryAt,
  FREE_DELIVERY_OFFER_AT,
  FREE_DELIVERY_BASE_AT,
  expressFee,
  expressReplacesStandard,
  EXPRESS_SEEN_KEY,
  markExpressSeen,
  claimExpressOffer,
  expressClaimed,
  expressWaiting,
  onExpressChange,
  bookmarkClaimed,
  onGiftsChange,
  expressWas,
  freeDeliveryOfferOn,
  claimGiftOffer,
  GIFT_CLAIMED_EVENT,
  FREE_DELIVERY_AT_ONE_RUPEE,
  couponDeliveryFee,
  isCareFeeBand,
} from "@/utils/cartOffers";
import {
  Gift,
  Sparkle,
  Sparkles,
  Share2,
  ShoppingCart,
  RotateCcw,
  X,
  PackageCheck,
  ChevronRight,
} from "lucide-react";
import { readOrders } from "@/components/HomeResumeStrip";
import BagEmptyOrders from "@/components/BagEmptyOrders";
import { trackOfferClaim } from "@/utils/cartEvents";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useRef, useCallback, Suspense, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { permanentlyUnlockOffer, areOneRupeeBooksEnabled } from "@/utils/book";
import {
  readPending,
  addPending,
  updatePending,
  removePending,
  clearPending,
  PENDING_EVENT,
} from "@/utils/pendingCheckouts";
import { FaWhatsapp } from "react-icons/fa";
import Link from "next/link";
import { FcDocument } from "react-icons/fc";

// COD handling fee, added to total only when payment method is COD.
// Disclosed transparently after delivery selection via CODHandlingFeeModal.
const COD_HANDLING_FEE = 29;

const qrSlugify = (t) =>
  String(t || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

function BagContent() {
  const {
    cart,
    addToCart,
    clearCart,
    buyNowActive,
    endBuyNow,
    qrCart,
    addQuickRead,
    isInQrCart,
    removeQuickRead,
    clearQrCart,
    markCartConverted,
    appliedOfferValue,
    applyOffer,
    removeOffer,
  } = useStore();
  // QuickReads rail lazy-load (reveal more as the rail scrolls).
  const qrScrollRef = useRef(null);
  const [qrVisible, setQrVisible] = useState(12);
  const router = useRouter();
  const searchParams = useSearchParams();
  const [siteOrigin, setSiteOrigin] = useState("");
  const [bagTab, setBagTab] = useState(
    searchParams?.get("tab") === "quickreads" ? "quickreads" : "books",
  ); // books | quickreads
  const [showQrCheckout, setShowQrCheckout] = useState(false);
  const [showBill, setShowBill] = useState(false);
  const [showAddressModal, setShowAddressModal] = useState(false);
  // Small-gap wallet top-up (Instamart-style): remembered for this visit.
  const [topUpOn, setTopUpOn] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        setTopUpOn(sessionStorage.getItem("tbx_topup_on") === "1");
      } catch {
        /* ignore */
      }
    }, 0);
    return () => clearTimeout(t);
  }, []);
  // Delivery windows for the Standard / Faster add-on (by saved pincode).
  const [etaWin, setEtaWin] = useState({ std: "4–9 days", fast: "1–6 days" });
  // Saved delivery pincode → is Thunder (24/48 Speed Post) available here?
  const [bagPin, setBagPin] = useState("");
  useEffect(() => {
    const read = () => {
      try {
        setBagPin(String(localStorage.getItem("delivery_pincode") || "").replace(/\D/g, ""));
      } catch {
        /* ignore */
      }
    };
    const t = setTimeout(read, 0);
    window.addEventListener("tbx:pincode-set", read);
    return () => {
      clearTimeout(t);
      window.removeEventListener("tbx:pincode-set", read);
    };
  }, []);
  // Same days and dates as the delivery stripe on the book page and in checkout.
  useEffect(() => {
    const read = () => {
      let where = {};
      try {
        where = {
          pincode: localStorage.getItem("delivery_pincode") || "",
          city: localStorage.getItem("delivery_city") || "",
          state: localStorage.getItem("delivery_state") || "",
        };
      } catch {
        /* ignore */
      }
      const std = etaRangeFor(where);
      const fast = etaRangeFor({ ...where, faster: true });
      const dates = (range) => {
        const eta = getDeliveryEta({ range });
        return fmtEtaRange(eta.from, eta.to);
      };
      setEtaWin({ std: windowText(std), fast: windowText(fast), stdDates: dates(std), fastDates: dates(fast) });
    };
    const t = setTimeout(read, 0);
    window.addEventListener("tbx:pincode-set", read);
    return () => {
      clearTimeout(t);
      window.removeEventListener("tbx:pincode-set", read);
    };
  }, []);
  const toggleTopUp = () =>
    setTopUpOn((v) => {
      try {
        sessionStorage.setItem("tbx_topup_on", v ? "0" : "1");
      } catch {
        /* ignore */
      }
      return !v;
    });
  // Pending checkouts — carts the shopper started but didn't finish paying.
  const [pending, setPending] = useState([]);
  const pendingIdRef = useRef(null);
  useEffect(() => {
    const load = () => setPending(readPending());
    load();
    window.addEventListener(PENDING_EVENT, load);
    return () => window.removeEventListener(PENDING_EVENT, load);
  }, []);
  // Mirror the add-on choices made inside the Address modal so the shared
  // Bill modal shows the same delivery + gift-wrap charges.
  const [billFaster, setBillFaster] = useState(false);
  // Thunder delivery picked (only counts with billFaster on + a metro pincode).
  const [billThunder, setBillThunder] = useState(false);
  const onCheckoutDelivery = useCallback((faster, thunder) => {
    setBillFaster(!!faster);
    setBillThunder(!!thunder);
  }, []);
  // Add-ons picked right in the bag (bookmarks + delivery speed); the checkout
  // opens with the same choices. Remembered per device.
  const [bagBookmarks, setBagBookmarks] = useState(0);
  const addonsLoaded = useRef(false);
  useEffect(() => {
    const t = setTimeout(() => {
      try {
        const v = JSON.parse(localStorage.getItem(BAG_ADDONS_KEY) || "null");
        if (v) {
          setBagBookmarks(Math.max(0, Math.min(MAX_BAG_BOOKMARKS, Number(v.bookmarks) || 0)));
          setBillFaster(!!v.faster);
          setBillThunder(!!v.thunder);
        }
      } catch {
        /* ignore */
      }
      addonsLoaded.current = true;
    }, 0);
    return () => clearTimeout(t);
  }, []);
  useEffect(() => {
    if (!addonsLoaded.current) return;
    try {
      localStorage.setItem(
        BAG_ADDONS_KEY,
        JSON.stringify({ bookmarks: bagBookmarks, faster: billFaster, thunder: billFaster && billThunder }),
      );
    } catch {
      /* ignore */
    }
  }, [bagBookmarks, billFaster, billThunder]);
  // Checkout's exact bill when View bill is opened from inside checkout.
  const [billSnap, setBillSnap] = useState(null);
  const [successCtx, setSuccessCtx] = useState(null); // interactive success modal
  const [upsellAccepted, setUpsellAccepted] = useState(false);
  const [showRecommendationModal, setShowRecommendationModal] = useState(false);
  const [showFreeShippingNudge, setShowFreeShippingNudge] = useState(false);
  const [showQrConfirm, setShowQrConfirm] = useState(false);
  const [sharedBooks, setSharedBooks] = useState([]); // [{ book, qty }]
  const [showSharedModal, setShowSharedModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false); // review-before-share
  const [shareBusy, setShareBusy] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false); // header search overlay
  // TheBookX Exclusive (Pro) membership
  const [proStatus, setProStatus] = useState(null); // {active,daysLeft,...}
  useEffect(() => {
    try {
      const p = String(localStorage.getItem("track_orders_phone") || "")
        .replace(/\D/g, "")
        .slice(-10);
      const cached = cachedProStatus(p);
      if (cached) setProStatus(cached);
      if (p.length === 10) {
        fetchProStatus(p).then(setProStatus);
      }
    } catch {}
  }, []);
  const proActive = !!proStatus?.active;

  const [hasAcceptedShipping, setHasAcceptedShipping] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState(null);
  const [isShortening, setIsShortening] = useState(false);
  // "Pack this as a gift" (Your books section) — same flag checkout uses,
  // remembered for the visit so it survives the hop into checkout.
  const [giftWrap, setGiftWrapState] = useState(false);
  // Read the saved choice during the first render: checkout (a child) reports
  // its gift flag from its own effects, which run before ours and would
  // otherwise overwrite the saved value.
  const savedGiftRef = useRef(null);
  if (savedGiftRef.current === null && typeof window !== "undefined") {
    try {
      savedGiftRef.current = sessionStorage.getItem("tbx_bag_gift") === "1";
    } catch {
      savedGiftRef.current = false;
    }
  }
  const giftRestoredRef = useRef(false);
  useEffect(() => {
    if (savedGiftRef.current) setGiftWrapState(true);
    giftRestoredRef.current = true;
  }, []);
  const setGiftWrap = useCallback((on) => {
    // Ignore checkout's first "off" report while the saved "on" is restoring.
    if (!on && savedGiftRef.current === true && !giftRestoredRef.current) return;
    setGiftWrapState(!!on);
    try {
      sessionStorage.setItem("tbx_bag_gift", on ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, []);
  const GIFT_WRAP_CHARGE = 25;

  useEffect(() => {
    if (typeof window !== "undefined") {
      setSiteOrigin(window.location.origin);
    }
  }, []);

  // A shared bag link: /bag?shared=bk-002:1,bk-005:2 show the shared books
  useEffect(() => {
    const shared = searchParams.get("shared");
    if (!shared) return;
    const parsed = shared
      .split(",")
      .map((entry) => {
        const [id, qty] = entry.split(":");
        const book = books.find((b) => b.id === id);
        return book ? { book, qty: Math.max(1, Number(qty) || 1) } : null;
      })
      .filter(Boolean);
    if (parsed.length) {
      setSharedBooks(parsed);
      setShowSharedModal(true);
    }
  }, [searchParams]);

  // The long bag link (bk-id based). Shortened to a TinyURL when copied.
  const buildBagLink = () => {
    const enc = cart.map((i) => `${i.id}:${i.qty || 1}`).join(",");
    const origin =
      siteOrigin ||
      (typeof window !== "undefined" ? window.location.origin : "");
    return `${origin}/bag?shared=${encodeURIComponent(enc)}`;
  };

  // Short link for the current bag, made in the background whenever the bag
  // changes — so a tap can share instantly (navigator.share / clipboard only
  // work straight after a tap, not after waiting on a network call).
  const bagKey = cart.map((i) => `${i.id}:${i.qty || 1}`).join(",");
  const [bagShort, setBagShort] = useState({ key: "", url: "" });
  useEffect(() => {
    if (!bagKey) return;
    let live = true;
    const t = setTimeout(async () => {
      const long = buildBagLink();
      const short = await shortenUrl(long);
      if (live && /^https:\/\/tinyurl\.com\/\w+$/.test(String(short).trim()))
        setBagShort({ key: bagKey, url: String(short).trim() });
    }, 600);
    return () => {
      live = false;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bagKey]);

  const copyText = (text) => {
    if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text);
    // Older browsers / non-secure contexts.
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;opacity:0;top:0;left:0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok ? Promise.resolve() : Promise.reject(new Error("copy failed"));
  };

  // Header Share: native share sheet on phones, copy the link elsewhere.
  const handleShareBag = async () => {
    if (!cart.length) {
      showToast("Your bag is empty — add books to share.", "info");
      return;
    }
    const url = bagShort.key === bagKey && bagShort.url ? bagShort.url : buildBagLink();
    const n = cart.reduce((s, i) => s + (i.qty || 1), 0);
    const text = `My TheBookX bag: ${n} book${n > 1 ? "s" : ""} I picked. Have a look`;
    try {
      if (typeof navigator !== "undefined" && navigator.share && window.matchMedia("(pointer: coarse)").matches) {
        await navigator.share({ title: "My TheBookX bag", text, url });
        return;
      }
      await copyText(url);
      showToast("Bag link copied. Paste it anywhere to share.", "success");
    } catch (err) {
      if (err && err.name === "AbortError") return; // closed the share sheet
      try {
        await copyText(url);
        showToast("Bag link copied. Paste it anywhere to share.", "success");
      } catch {
        window.prompt("Copy your bag link:", url);
      }
    }
  };

  // Confirm from the review modal: same instant share/copy as the header.
  const confirmShareBag = async () => {
    await handleShareBag();
    setShowShareModal(false);
  };

  // Add all shared books to the cart. When `reset`, clear the cart first.
  const addAllShared = (reset) => {
    if (reset) clearCart();
    sharedBooks.forEach(({ book, qty }) => {
      for (let i = 0; i < qty; i += 1) addToCart(book.id);
    });
    setShowSharedModal(false);
    showToast(
      reset ? "Cart reset & shared books added" : "Shared books added to cart",
      "success",
    );
    router.replace("/bag");
  };

  // Shared-bag modal — slide-up bill-modal style (like the suggestion modal),
  // scrollable list with fixed CTA buttons at the bottom.
  const sharedModal =
    typeof document === "undefined"
      ? null
      : createPortal(
    <AnimatePresence>
      {showSharedModal && (
        <Sheet
          onClose={() => setShowSharedModal(false)}
          title="A bag was shared with you"
          sub={<>{sharedBooks.length} book{sharedBooks.length > 1 ? "s" : ""} · ₹{sharedBooks .reduce( (s, { book, qty }) => s + book.discountedPrice * qty, 0, ) .toLocaleString()}</>}
          className="sharebag-sheet"
        >
          <div className="sharebag-list">
            {sharedBooks.map(({ book, qty }) => (
              <div className="sharebag-item" key={book.id}>
                {book.image && (
                  <img
                    src={book.image}
                    alt={book.name}
                    className="sharebag-img"
                  />
                )}
                <div className="sharebag-meta">
                  <span className="sharebag-name">{book.name}</span>
                  <span className="sharebag-cat">
                    {book.catalogue?.[0] || "Book"}
                  </span>
                </div>
                <div className="sharebag-price">
                  <span className="sharebag-p">₹{book.discountedPrice}</span>
                  {qty > 1 && <span className="sharebag-q">×{qty}</span>}
                </div>
              </div>
            ))}
          </div>

          <div className="sharebag-cta">
            <button
              type="button"
              className="sec-mid-btn sharebag-btn"
              onClick={() => addAllShared(true)}
            >
              <RotateCcw size={16} /> Reset & add all
            </button>
            <button
              type="button"
              className="pri-big-btn sharebag-btn"
              onClick={() => addAllShared(false)}
            >
              <ShoppingCart size={16} /> Add all to cart
            </button>
          </div>
        </Sheet>
      )}
    </AnimatePresence>,
    document.body,
  );

  const cartBooks = cart
    .map((item) => {
      const book = books.find((b) => b.id === item.id);
      return book ? { ...book, qty: item.qty } : null;
    })
    .filter(Boolean);

  const hasOneRupeeItem = cartBooks.some((book) => book.discountedPrice === 1);

  const shareTotal = cartBooks.reduce(
    (s, b) => s + (b.discountedPrice || 0) * (b.qty || 1),
    0,
  );
  const shareModal =
    typeof document === "undefined"
      ? null
      : createPortal(
    <AnimatePresence>
      {showShareModal && (
        <Sheet
          onClose={() => !shareBusy && setShowShareModal(false)}
          title="Share your bag"
          sub={<>{cartBooks.length} book{cartBooks.length > 1 ? "s" : ""} · ₹{shareTotal.toLocaleString()}</>}
          className="sharebag-sheet"
        >
          <p className="ep-hint" style={{ marginBottom: 10 }}>
            Anyone who opens this link can add these books to their own bag.
          </p>
          <div className="sharebag-list">
            {cartBooks.map((b) => (
              <div className="sharebag-row" key={b.id}>
                {b.image ? (
                  <img className="sharebag-cover" src={b.image} alt={b.name} />
                ) : (
                  <span className="sharebag-cover sharebag-cover-ph" />
                )}
                <div className="sharebag-info">
                  <span className="sharebag-name">{b.name}</span>
                  <span className="sharebag-meta">
                    Qty {b.qty || 1} · ₹{b.discountedPrice}
                  </span>
                </div>
                <span className="sharebag-amt">
                  ₹{((b.discountedPrice || 0) * (b.qty || 1)).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
          <button
            type="button"
            className="pri-big-btn sharebag-cta"
            onClick={confirmShareBag}
            disabled={shareBusy}
          >
            <Share2 size={17} />
            {shareBusy ? "Preparing link…" : "Copy & share link"}
          </button>
        </Sheet>
      )}
    </AnimatePresence>,
    document.body,
  );

  // QuickReads rail (2-row scrollable, homepage style) shown above the
  // recommendations in the bag.
  const qrRailBooks = (() => {
    const seen = new Set();
    return books
      .filter((b) => quickReadFrameCount(b.id) > 0 && b.image)
      .filter((b) => {
        const k = (b.name || "").trim().toLowerCase();
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
  })();
  const qrRailShown = qrRailBooks.slice(0, qrVisible);
  const qrHasMore = qrVisible < qrRailBooks.length;
  // Reveal the next batch as the rail nears its right edge.
  const onQrRailScroll = () => {
    const el = qrScrollRef.current;
    if (!el || !qrHasMore) return;
    if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 240) {
      setQrVisible((v) => Math.min(v + 12, qrRailBooks.length));
    }
  };
  // On wide screens the first batch may not overflow — keep revealing until it
  // does (so there's something to scroll), or all are shown.
  useEffect(() => {
    const el = qrScrollRef.current;
    if (!el || !qrHasMore) return;
    if (el.scrollWidth <= el.clientWidth + 40) {
      const t = setTimeout(
        () => setQrVisible((v) => Math.min(v + 12, qrRailBooks.length)),
        180,
      );
      return () => clearTimeout(t);
    }
  }, [qrVisible, qrHasMore, qrRailBooks.length]);

  // QuickReads in the bag (separate slice)
  const qrItems = (qrCart || [])
    .map((id) => books.find((b) => b.id === id))
    .filter(Boolean);
  const qrTotal = qrItems.length * QUICKREAD_PRICE;

  // Purchased/unlocked QuickReads on this device (their library). Read once on
  // mount (localStorage) so SSR + first client render stay consistent.
  const [libraryBooks, setLibraryBooks] = useState([]);
  const [openReaderBook, setOpenReaderBook] = useState(null);
  useEffect(() => {
    const ids = unlockedBookIds();
    setLibraryBooks(
      ids.map((id) => books.find((b) => b.id === id)).filter(Boolean),
    );
  }, []);

  // Honor the tab the user actually selected (so clicking "Books" always shows
  // the books bag, even when it's empty).
  const activeBagTab = bagTab;

  // One-time sensible default: land on QuickReads if the cart has only reads.
  const didInitBagTab = useRef(false);
  useEffect(() => {
    if (didInitBagTab.current) return;
    if (searchParams?.get("tab") === "quickreads") {
      didInitBagTab.current = true;
      return;
    }
    if (cartBooks.length === 0 && qrItems.length > 0) {
      setBagTab("quickreads");
    }
    if (cartBooks.length > 0 || qrItems.length > 0) {
      didInitBagTab.current = true;
    }
  }, [cartBooks.length, qrItems.length, searchParams]);

  // Recommendations drawn from the categories already in the cart
  const cartIds = new Set(cartBooks.map((b) => b.id));
  const cartCategories = new Set(cartBooks.flatMap((b) => b.catalogue || []));
  const recommendedBooks = books.filter(
    (b) =>
      !cartIds.has(b.id) &&
      b.discountedPrice !== 1 &&
      (b.catalogue || []).some((c) => cartCategories.has(c)),
  );

  // Normal carts can check out below ₹199 (a ₹69 delivery fee applies); ₹1-book
  // carts keep the higher threshold. Derived so both flows stay consistent.
  const MIN_CHECKOUT_AMOUNT = getMinCheckoutAmount(hasOneRupeeItem);
  const cartOffers = getCartOffers(hasOneRupeeItem);

  const totalOriginal = cartBooks.reduce(
    (sum, b) => sum + b.originalPrice * b.qty,
    0,
  );

  const totalDiscounted = cartBooks.reduce(
    (sum, b) => sum + b.discountedPrice * b.qty,
    0,
  );

  const needsShippingNudge =
    totalDiscounted < 499 && hasOneRupeeItem && !hasAcceptedShipping;

  useEffect(() => {
    if (totalDiscounted >= 499 || !hasOneRupeeItem) {
      setHasAcceptedShipping(false);
    }
  }, [totalDiscounted, hasOneRupeeItem]);

  // Flat ₹-off rewards unlock by cart value but only count once the shopper
  // taps Apply (stored in StoreContext). The best unlocked-but-unapplied one is
  // offered to the bill and checkout as a one-tap Apply.
  const appliedOffer = resolveAppliedOffer(
    totalDiscounted,
    hasOneRupeeItem,
    appliedOfferValue,
  );
  const bestUnlockedOffer = getBestUnlockedFlat(
    totalDiscounted,
    hasOneRupeeItem,
  );
  const unlockedOffer =
    bestUnlockedOffer &&
    (!appliedOffer || bestUnlockedOffer.value > appliedOffer.value)
      ? bestUnlockedOffer
      : null;
  let offerDiscount = appliedOffer ? appliedOffer.value : 0;
  let offerLabel = appliedOffer ? `₹${appliedOffer.value} OFF` : null;
  // Cart fell below the applied reward → forget it (must be re-applied by tap).
  useEffect(() => {
    if (appliedOfferValue && cartBooks.length > 0 && !appliedOffer)
      removeOffer();
  }, [appliedOfferValue, cartBooks.length, appliedOffer, removeOffer]);
  const handleApplyOffer = (o) => {
    applyOffer(o.value);
    showToast(`${o.reward} applied 🎉 You save ₹${o.value}`, "success");
  };

  // NOTE: the TheBookX Exclusive "flat 20% off" member discount is disabled for
  // now (members still get free delivery / no COD fee). Re-enable by restoring
  // the best-of member-discount block here.

  // "The Art of Clarity" checkout add-on: ₹40 off, only while it's in the cart
  const ART_UPSELL_ID = "bk-002";
  const upsellDiscount =
    upsellAccepted && cartBooks.some((b) => b.id === ART_UPSELL_ID) ? 40 : 0;
  if (upsellDiscount) {
    offerDiscount += upsellDiscount;
    offerLabel = offerLabel ? `${offerLabel} + ₹40 add-on` : "₹40 book add-on";
  }

  // 2-book combos (Art of Clarity pairs + other bestseller pairs): both books
  // in the bag → 10% off that pair (same price as the combo card / page).
  const pairCombo = comboPairDiscount(cartBooks);
  if (pairCombo.discount > 0) {
    offerDiscount += pairCombo.discount;
    const lbl = `★ Combo discount (10%)`;
    offerLabel = offerLabel ? `${offerLabel} + ${lbl}` : lbl;
  }

  const finalPayable = totalDiscounted - offerDiscount;

  // ── Small-gap wallet top-up ────────────────────────────────────────────
  // Cart a little short of the checkout minimum or of free delivery → the
  // shopper can pay that small gap as wallet credit (used on their next order)
  // instead of a delivery fee. Shown only when the gap is ≤ ₹TOPUP_MAX.
  const TOPUP_MAX = 50;
  // ₹249 by default; ₹179 once the bag's gift offer has been claimed.
  const FREE_DELIVERY_AT = hasOneRupeeItem ? FREE_DELIVERY_AT_ONE_RUPEE : freeDeliveryAt();
  // Gift wrap add-on price by order value: +₹15 up to ₹500, +₹35 above.
  const giftCharge = giftWrap ? (totalDiscounted > 500 ? 35 : 15) : 0;
  const baseCheckoutValue = totalDiscounted + giftCharge;
  const baseDeliveryFee = getDeliveryCharge(totalDiscounted, false, hasOneRupeeItem);
  // Below ₹200, Faster replaces the standard charge (nothing left to waive).
  const fasterOnlyFor = (amt) =>
    billFaster && !(billThunder && isThunderPincode(bagPin)) && expressReplacesStandard(amt, hasOneRupeeItem);
  let topUpGap = 0;
  let topUpReason = null;
  if (cartBooks.length > 0) {
    if (baseCheckoutValue < MIN_CHECKOUT_AMOUNT) {
      topUpGap = MIN_CHECKOUT_AMOUNT - baseCheckoutValue;
      topUpReason = "minimum";
    } else if (baseDeliveryFee > 0 && totalDiscounted < FREE_DELIVERY_AT && !fasterOnlyFor(totalDiscounted)) {
      topUpGap = FREE_DELIVERY_AT - totalDiscounted;
      topUpReason = "delivery";
    }
  }
  const topUpOffer = topUpGap > 0 && topUpGap <= TOPUP_MAX ? topUpGap : 0;
  const walletTopUp = topUpOn && topUpOffer ? topUpOffer : 0;
  const totalSaved = Math.max(0, totalOriginal - totalDiscounted) + offerDiscount;
  // Wallet top-up card: under "Your books" for 1–2 books, above it for 3+
  // (a long list would push it out of sight).
  const bagBookCount = cartBooks.reduce((n, b) => n + (Number(b.qty) || 1), 0);
  const topUpCardEl =
    cartBooks.length > 0 ? (
      <TopUpCard
        gap={topUpOffer}
        reason={topUpReason}
        deliveryFee={baseDeliveryFee}
        on={topUpOn && topUpOffer > 0}
        onToggle={toggleTopUp}
      />
    ) : null;
  // Gift wrap (+₹25) counts toward the checkout minimum, so a ₹149 cart can
  // reach the ₹199 minimum by opting into gift wrapping.
  const checkoutValue = baseCheckoutValue + walletTopUp;
  const canCheckout = checkoutValue >= MIN_CHECKOUT_AMOUNT;
  const amountNeededToCheckout = Math.max(
    0,
    MIN_CHECKOUT_AMOUNT - checkoutValue,
  );

  // The top-up counts toward free delivery.
  const standardDeliveryCharge = getDeliveryCharge(
    totalDiscounted + walletTopUp,
    false,
    hasOneRupeeItem,
  );
  // ₹179–₹248 orders get free delivery as an offer; a coupon replaces it.
  // On big and ₹1-book bags the "standard" charge is the Handling & Care fee.
  const bagCareFee = isCareFeeBand(totalDiscounted + walletTopUp, hasOneRupeeItem) ? standardDeliveryCharge : 0;
  const couponDelFee = couponDeliveryFee(totalDiscounted + walletTopUp, hasOneRupeeItem);
  const fasterOnly = fasterOnlyFor(totalDiscounted + walletTopUp);
  const bagCouponDelFee = fasterOnly ? 0 : couponDelFee; // what the coupon adds in the bag
  // Faster delivery is available for every order (no weight cap / contact
  // support). Its price is the express tier of getDeliveryCharge — i.e.
  // standard + 50% of standard.
  const fasterUnavailable = false;
  // Gift wrap add-on price by order value: +₹15 up to ₹500, +₹35 above.
  const giftWrapChargeEff = totalDiscounted > 500 ? 35 : 15;
  const regularFasterCharge = getDeliveryCharge(
    totalDiscounted + walletTopUp,
    true,
    hasOneRupeeItem,
  );
  // Thunder: metro pincodes only; priced Standard + weight-based Speed Post fee.
  const thunderOkBag = isThunderPincode(bagPin);
  const thunderActive = billFaster && billThunder && thunderOkBag;
  const thunderChargeBag = thunderCharge(standardDeliveryCharge, cartBooks);
  const thunderExtraBag = Math.max(0, thunderChargeBag - standardDeliveryCharge);
  const bagThunderEta = thunderEta();
  // The faster-speed charge actually picked (Thunder or Faster).
  const fasterDeliveryCharge = thunderActive ? thunderChargeBag : regularFasterCharge;
  const standardDeliveryLabel = getDeliveryLabel(
    totalDiscounted,
    false,
    hasOneRupeeItem,
  );
  const fasterDeliveryLabel = getDeliveryLabel(
    totalDiscounted,
    true,
    hasOneRupeeItem,
  );

  const getDeliveryChargeByChoice = (isFasterDelivery) => {
    if (isFasterDelivery && thunderActive) return thunderChargeBag;
    return getDeliveryCharge(
      totalDiscounted,
      isFasterDelivery,
      hasOneRupeeItem,
    );
  };

  const totalWithStandardDelivery = finalPayable + standardDeliveryCharge + walletTopUp;
  // Faster picked in the bag → the pay bar / bill card show the Faster price.
  const fasterExtraBag = fasterOnly
    ? regularFasterCharge
    : billFaster
      ? Math.max(0, fasterDeliveryCharge - standardDeliveryCharge)
      : 0;
  const bagFreeBookmarks = 1; // one free bookmark on every order; extras ₹5
  // Bookmarks beyond the free one are ₹5 each — same rule as checkout.
  const bagBookmarkCharge = Math.max(0, bagBookmarks - bagFreeBookmarks) * BAG_BOOKMARK_UNIT;

  // QuickReads ride on the same physical-book bill (one combined checkout).
  // A Buy-now checkout is for that one book only — no QuickReads riding along.
  const hasBundledQr = !buyNowActive && cartBooks.length > 0 && qrItems.length > 0;
  const bundledQrTotal = hasBundledQr ? qrTotal : 0;

  // ── WELCOME10 (bag coupon) ─────────────────────────────────────────────
  // Welcome popup once per visit when the bag has books; the applied coupon
  // is kept in localStorage so checkout picks it up.
  const [bagCoupon, setBagCoupon] = useState(null);
  const [welcomeRule, setWelcomeRule] = useState(null); // live WELCOME10 terms
  const [showWelcome, setShowWelcome] = useState(false);
  const [showBmOffer, setShowBmOffer] = useState(false); // below-min: free bookmark
  // Most recent order on this device (kept bag → remind them they ordered).
  const [recentOrder, setRecentOrder] = useState(null);
  useEffect(() => {
    const load = () => {
      const o = readOrders()[0];
      // Show for 48 hours after ordering.
      setRecentOrder(o && o.ts && Date.now() - o.ts < 48 * 3600 * 1000 ? o : null);
    };
    load();
    const id = setInterval(load, 60 * 1000); // keep "X mins ago" fresh
    return () => clearInterval(id);
  }, [successCtx]);
  const agoLabel = (ts) => {
    const m = Math.max(0, Math.round((Date.now() - ts) / 60000));
    if (m < 1) return "just now";
    if (m < 60) return `${m} min${m === 1 ? "" : "s"} ago`;
    const h = Math.round(m / 60);
    return `${h} hr${h === 1 ? "" : "s"} ago`;
  };
  // Claimed the free delivery + bookmarks gifts → "Your books" gets dressed up.
  const [giftsClaimed, setGiftsClaimed] = useState(false); // the free delivery
  const bmClaimed = useSyncExternalStore(onGiftsChange, bookmarkClaimed, () => false);
  // Claimed gift + cart at/over the offer threshold → delivery shows FREE.
  const giftDeliveryFree =
    giftsClaimed && !hasOneRupeeItem && totalDiscounted + walletTopUp >= FREE_DELIVERY_AT;
  useEffect(() => {
    // Claimed on this device (home / book page pop-up or here).
    const sync = () => setGiftsClaimed(freeDeliveryOfferOn());
    sync();
    window.addEventListener(GIFT_CLAIMED_EVENT, sync);
    return () => window.removeEventListener(GIFT_CLAIMED_EVENT, sync);
  }, []);
  // Claimed elsewhere (home / book page) → add the free bookmarks once here.
  useEffect(() => {
    if (!bmClaimed || cartBooks.length === 0) return;
    try {
      if (localStorage.getItem("tbx_gift_bm_applied") === "1") return;
      localStorage.setItem("tbx_gift_bm_applied", "1");
    } catch {
      return;
    }
    setBagBookmarks((n) => Math.max(bagFreeBookmarks, n));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bmClaimed, cartBooks.length]);
  useEffect(() => {
    const sync = () => setBagCoupon(readBagCoupon());
    sync();
    window.addEventListener(BAG_COUPON_EVENT, sync);
    return () => window.removeEventListener(BAG_COUPON_EVENT, sync);
  }, []);
  const hasBooksForWelcome = cartBooks.length > 0;
  // Read-only: fetch the live WELCOME10 terms once the bag has books.
  useEffect(() => {
    if (!hasBooksForWelcome || welcomeRule) return;
    let alive = true;
    fetch("/api/coupons?cartValue=0")
      .then((r) => r.json())
      .then((j) => {
        const c = (j.coupons || []).find((x) => x.code === WELCOME_CODE && x.status === "active");
        if (!alive || !c) return;
        setWelcomeRule({ code: c.code, title: c.title, type: c.type, value: c.value, maxDiscount: c.maxDiscount || 0, minOrder: c.minOrder || 0 });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [hasBooksForWelcome, welcomeRule]);

  // Same rules as checkout: a coupon REPLACES the cart offer (flat ₹-off,
  // combo, add-on discount) rather than stacking, and works on books +
  // delivery + add-ons (QuickReads excluded). It's only used when it beats the
  // offer; the min order is checked on the item value after offers.
  const toPayBeforeCoupon =
    totalWithStandardDelivery -
    (fasterOnly ? standardDeliveryCharge : 0) +
    bundledQrTotal +
    fasterExtraBag +
    bagBookmarkCharge +
    giftCharge;
  const couponBase = toPayBeforeCoupon - bundledQrTotal + offerDiscount;
  const couponCalc = bagCouponOff(bagCoupon, couponBase, finalPayable);
  // The coupon only wins if it beats the cart offer AND the free delivery it
  // would take away.
  const couponWins = couponCalc.off - bagCouponDelFee > offerDiscount;
  // Same rule as the pay bar's "+ FREE delivery".
  const deliveryReadsFree =
    isCareFeeBand(totalDiscounted + walletTopUp, hasOneRupeeItem) ||
    (!(couponWins && bagCouponDelFee > 0) && (giftDeliveryFree || standardDeliveryCharge === 0));
  const couponOff = couponWins ? couponCalc.off : 0; // shown on the coupon row
  const couponShort = couponCalc.short;
  const bagToPay = couponWins
    ? toPayBeforeCoupon + offerDiscount - couponOff + bagCouponDelFee
    : toPayBeforeCoupon;
  // The plain delivery charge (no Handling & Care, no Faster) and how much more
  // makes it free. With a coupon on, the ₹179 offer is off, so it is ₹249 again.
  const bagDelivery = fasterOnly
    ? 0
    : standardDeliveryCharge - bagCareFee + (couponWins ? couponDelFee : 0);
  const bagFreeAt = couponWins && !hasOneRupeeItem ? FREE_DELIVERY_BASE_AT : FREE_DELIVERY_AT;
  const bagFreeShort =
    bagDelivery > 0 ? Math.max(0, Math.ceil(bagFreeAt - totalDiscounted - walletTopUp)) : 0;
  const welcomeCalc = bagCouponOff(welcomeRule, couponBase, finalPayable);
  const welcomePreview = {
    off: Math.max(0, welcomeCalc.off - offerDiscount - bagCouponDelFee),
    short: welcomeCalc.short,
  };
  // Which popup (once per visit each):
  //  • order at/above WELCOME10's minimum and the coupon beats current offers
  //    → the WELCOME10 popup;
  //  • below the minimum and no bookmark chosen yet → "Avail free bookmark".
  const welcomeEligible =
    hasBooksForWelcome && !!welcomeRule && !bagCoupon && welcomeCalc.short === 0 && welcomePreview.off > 0;
  // The offer they can still claim: WELCOME10 when it applies, else the free
  // delivery + bookmarks gift. It stays as a gift icon in the bag's header until then.
  const bmLeft = !bmClaimed && bagBookmarks === 0;
  const giftOfferKind =
    cartBooks.length === 0
      ? null
      : welcomeEligible
        ? "welcome"
        : (!giftsClaimed || bmLeft) && !bagCoupon && !hasOneRupeeItem
          ? "bm"
          : null;
  // Express at the offer price (orders up to ₹999): opens by itself once per
  // visit, unless a quicker delivery is already picked or it's free for members.
  const [showExpress, setShowExpress] = useState(false);
  const expressOldPrice = expressWas(totalDiscounted + walletTopUp);
  const expressOffer =
    cartBooks.length > 0 && expressOldPrice > 0 && !billFaster && !(proActive && finalPayable > 400);
  useEffect(() => {
    if (!expressOffer) return;
    try {
      if (sessionStorage.getItem(EXPRESS_SEEN_KEY)) return;
    } catch {
      return;
    }
    let t;
    const go = () => {
      // Busy with another sheet or typing → try again shortly
      if (document.querySelector('[aria-modal="true"], .bill-modal-overlay') || document.activeElement?.matches?.("input, textarea, select")) {
        t = setTimeout(go, 3000);
        return;
      }
      markExpressSeen();
      setShowExpress(true);
      trackEvent("express_offer_shown", {});
    };
    t = setTimeout(go, 1500);
    return () => clearTimeout(t);
  }, [expressOffer]);
  // Shown and not claimed: it waits under the gift icon in the header.
  const expressSeen = useSyncExternalStore(onExpressChange, expressWaiting, () => false);
  const expressLeft = expressOffer && expressSeen && !showExpress;
  const [showOffers, setShowOffers] = useState(false);
  const offersLeft =
    (expressLeft ? 1 : 0) + (giftOfferKind === "welcome" ? 1 : giftOfferKind ? (giftsClaimed ? 0 : 1) + (bmLeft ? 1 : 0) : 0);
  // Claimed on another page → tick it here, once the offer fits this bag.
  useEffect(() => {
    if (!expressOffer) return;
    const t = setTimeout(() => {
      if (!expressClaimed()) return;
      setBillFaster(true);
      setBillThunder(false);
      claimExpressOffer(false);
    }, 60); // after the saved add-ons are read
    return () => clearTimeout(t);
  }, [expressOffer]);
  const claimExpress = (kind) => {
    const thunder = kind === "thunder" && thunderOkBag;
    setShowExpress(false);
    setBillFaster(true);
    setBillThunder(thunder);
    trackOfferClaim(thunder ? "Thunder delivery" : "Express delivery offer");
    trackEvent("express_offer_claimed", { cart_value: finalPayable, speed: thunder ? "thunder" : "express" });
    showToast(
      thunder
        ? `Thunder delivery added for ₹${thunderExtraBag}. Pay online to keep it.`
        : `Faster delivery added for ₹${expressFee(totalDiscounted + walletTopUp)}. Pay online to keep it.`,
      "success",
    );
    setTimeout(() => {
      const el = document.querySelector(thunder ? ".bgt-thd" : ".bgt-fast");
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.add("bga-flash");
    }, 350);
  };

  // It also opens by itself once, after they've had 3 seconds with their bag.
  // Skipped it before (here, on the home page or a book page)? Only the icon.
  useEffect(() => {
    if (!giftOfferKind) return;
    const welcome = giftOfferKind === "welcome";
    const store = welcome ? sessionStorage : localStorage;
    const key = welcome ? "tbx_welcome_seen" : "tbx_gift_prompt_seen";
    try {
      if (store.getItem(key)) return;
    } catch {
      return;
    }
    // One offer at a time: the Express one goes first, this one well after it.
    let t;
    const go = () => {
      if (document.querySelector('.gs, [aria-modal="true"], .bill-modal, .bill-modal-overlay')) {
        t = setTimeout(go, 20000);
        return;
      }
      try {
        store.setItem(key, "1");
      } catch {
        /* ignore */
      }
      if (welcome) setShowWelcome(true);
      else setShowBmOffer(true);
    };
    t = setTimeout(go, 3000);
    return () => clearTimeout(t);
  }, [giftOfferKind]);

  const burstConfetti = (big = true) =>
    import("canvas-confetti")
      .then(({ default: confetti }) => {
        const opts = { zIndex: 2147483646, disableForReducedMotion: true, colors: ["#fb8500", "#ffb872", "#ffe7ce", "#0f7049", "#ffffff"] };
        confetti({ ...opts, particleCount: big ? 90 : 60, spread: 75, startVelocity: 42, origin: { x: 0.5, y: 0.75 } });
        if (!big) return;
        setTimeout(() => {
          confetti({ ...opts, particleCount: 45, angle: 60, spread: 55, origin: { x: 0, y: 0.8 } });
          confetti({ ...opts, particleCount: 45, angle: 120, spread: 55, origin: { x: 1, y: 0.8 } });
        }, 180);
      })
      .catch(() => {});

  // "Avail free bookmark": pick one bookmark for them and show it in Add-ons.
  const availBookmark = () => {
    setShowBmOffer(false);
    claimGiftOffer();
    trackOfferClaim("Free delivery + bookmarks");
    try {
      localStorage.setItem("tbx_gift_bm_applied", "1");
    } catch {
      /* ignore */
    }
    setGiftsClaimed(true);
    setBagBookmarks((n) => Math.max(bagFreeBookmarks, n));
    burstConfetti(false);
    // Claiming switches free delivery to the ₹179 offer.
    const freeNow = !hasOneRupeeItem && totalDiscounted >= FREE_DELIVERY_OFFER_AT;
    showToast(
      freeNow
        ? "Free delivery + a free bookmark added to your order 🔖"
        : `Free bookmark added · add ₹${Math.max(0, Math.ceil(FREE_DELIVERY_OFFER_AT - totalDiscounted))} more for free delivery`,
      "success",
    );
    trackEvent("bag_bookmark_offer_claimed", { cart_value: finalPayable });
    setTimeout(() => {
      const el = document.querySelector(".bgt-bm");
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.remove("bga-flash");
      void el.offsetWidth;
      el.classList.add("bga-flash");
    }, 250);
  };

  // One row of the offers list
  const claimOffer = (k) => {
    if (k === "express") return claimExpress();
    if (k === "coupon") return applyWelcome();
    claimGiftOffer(k);
    trackOfferClaim(k === "delivery" ? "Free delivery" : "Free bookmark");
    if (k === "bookmark") {
      try {
        localStorage.setItem("tbx_gift_bm_applied", "1");
      } catch {
        /* ignore */
      }
      setBagBookmarks((n) => Math.max(bagFreeBookmarks, n));
      showToast("A free bookmark is in your order", "success");
      return;
    }
    setGiftsClaimed(true);
    const more = Math.ceil(FREE_DELIVERY_OFFER_AT - totalDiscounted);
    showToast(more > 0 ? `Claimed. Add ₹${more} more to get free delivery.` : "Free delivery is on for this order", "success");
  };

  const applyWelcome = () => {
    if (!welcomeRule) return;
    saveBagCoupon(welcomeRule);
    setShowWelcome(false);
    // Celebrate: a quick confetti burst (skipped for reduced-motion users).
    burstConfetti(true);
    showToast(`${welcomeRule.code} applied 🎉`, "success");
    trackEvent("welcome_coupon_applied", { cart_value: finalPayable });
    trackOfferClaim(welcomeRule.code || "WELCOME10");
  };

  // Returns the COD fee amount only when paymentType is COD
  const getCodFeeForPayment = (paymentType) =>
    paymentType === "COD" ? COD_HANDLING_FEE : 0;

  // Bill lines from checkout's snapshot (same numbers as the saved order row).
  const billLinesFromSnapshot = (b, addr) => {
    const w = deliveryWindows(addr || {});
    const out = [];
    out.push(`MRP ₹${b.mrp} · You pay for books ₹${b.subtotal}`);
    if (b.offer > 0) out.push(`${b.offerLabel || "Offer"}: -₹${b.offer}`);
    if (b.couponDiscount > 0)
      out.push(`Coupon${b.coupon ? ` (${b.coupon})` : ""}: -₹${b.couponDiscount}`);
    if (b.wallet > 0) out.push(`Wallet used: -₹${b.wallet}`);
    out.push(
      `Delivery (${b.thunder ? b.thunderName || "Thunder" : b.faster ? `Faster ${windowText(w.faster)}` : `Standard ${windowText(w.standard)}`}): ${
        b.deliveryStd > 0 ? `+₹${b.deliveryStd}` : "FREE"
      }`,
    );
    if (b.handling > 0) out.push(`Handling & Care: +₹${b.handling}`);
    if (b.priority > 0) out.push(`${b.thunder ? "Thunder Speed Post" : "Faster priority"}: +₹${b.priority}`);
    if (b.gift > 0) out.push(`Gift wrap: +₹${b.gift}`);
    if (b.bookmarkQty > 0)
      out.push(
        `Bookmarks ×${b.bookmarkQty}: ${
          b.bookmarkCharge > 0 ? `+₹${b.bookmarkCharge}` : "FREE"
        }`,
      );
    if (b.packOn) out.push(`Safe packaging: ${b.packCharge > 0 ? `+₹${b.packCharge}` : "FREE"}`);
    if (b.walletTopUp > 0) out.push(`Wallet top-up: +₹${b.walletTopUp}`);
    if (b.codFee > 0) out.push(`COD fee: +₹${b.codFee}`);
    if (bundledQrTotal > 0) out.push(`QuickReads: +₹${bundledQrTotal}`);
    return out;
  };
  const snapshotPayLine = (b, paymentType) =>
    b.paymentLabel
      ? b.paymentLabel
      : b.advance > 0
        ? `₹${b.advance} advance online · ₹${b.codCollect} cash at delivery`
        : paymentType === "COD"
          ? `Cash on Delivery · collect ₹${b.codCollect}`
          : paymentType === "WhatsApp"
            ? "Confirming on WhatsApp"
            : "Paid online (UPI)";

  const generateWhatsAppMessage = (
    addressData,
    paymentType,
    fasterDeliveryChoice,
    giftWrapSelected,
    shortLink,
  ) => {
    const deliveryCharge = getDeliveryChargeByChoice(fasterDeliveryChoice);
    const noteCare = Math.min(bagCareFee, deliveryCharge);
    const deliveryLabel = getDeliveryLabel(
      totalDiscounted,
      fasterDeliveryChoice,
      hasOneRupeeItem,
    );
    const giftWrapAmount = giftWrapSelected ? GIFT_WRAP_CHARGE : 0;
    const codFee = getCodFeeForPayment(paymentType);
    const totalWithDelivery =
      finalPayable + deliveryCharge + giftWrapAmount + codFee + bundledQrTotal;

    let deliveryInfo = `${addressData.city || "Not specified"} - ${addressData.pincode || "Not specified"}`;
    if (fasterDeliveryChoice) {
      deliveryInfo += ` (${deliveryLabel} +₹${deliveryCharge})`;
    } else if (deliveryCharge > 0) {
      deliveryInfo += ` (${deliveryLabel} +₹${deliveryCharge})`;
    } else {
      deliveryInfo += ` (Free Delivery)`;
    }

    if (giftWrapSelected) {
      deliveryInfo += ` (Gift Wrap +₹${GIFT_WRAP_CHARGE})`;
    }

    if (codFee > 0) {
      deliveryInfo += ` (COD Handling Fee +₹${codFee})`;
    }

    if (bundledQrTotal > 0) {
      deliveryInfo += ` (${qrItems.length} QuickRead${qrItems.length > 1 ? "s" : ""} +₹${bundledQrTotal})`;
    }

    const itemsBlock = cartBooks
      .map(
        (book, idx) =>
          `${idx + 1}. ${book.name} × ${book.qty} — ₹${book.discountedPrice * book.qty}`,
      )
      .join("\n");
    const qrBlock =
      bundledQrTotal > 0
        ? "\n" +
          qrItems
            .map(
              (b, idx) =>
                `${cartBooks.length + idx + 1}. ${b.name} (QuickRead) — ₹${QUICKREAD_PRICE}`,
            )
            .join("\n")
        : "";
    const orderId = addressData.orderId || "";
    const orderLink = orderId
      ? `https://thebookx.in?orderID=${encodeURIComponent(orderId)}`
      : "";
    // Merchant confirmation page — the merchant opens this, enters the password
    // and (for WhatsApp orders) picks COD or Online, which sets the final bill.
    const merchantLink = orderId
      ? `https://thebookx.in/${encodeURIComponent(orderId)}`
      : "";
    const profileLink = "https://thebookx.in/profile";
    const fullAddr = [
      addressData.address,
      addressData.area,
      addressData.city,
      addressData.district,
      addressData.pincode,
    ]
      .filter(Boolean)
      .join(", ");

    return `
*CONFIRM MY ORDER — TheBookX*

Hi, I'd like to confirm my order. Here are the full details:

*Customer*
Name: ${addressData.name || "Customer"}
Phone: ${addressData.phone || "Not provided"}

*Delivery address*
${fullAddr || "Not provided"}
${deliveryInfo}

*Books ordered*
${itemsBlock}${qrBlock}

*Bill*
${
  addressData.bill
    ? billLinesFromSnapshot(addressData.bill, addressData).join("\n")
    : `Subtotal: ₹${totalDiscounted}${offerDiscount > 0 ? `\nOffer discount: -₹${offerDiscount}` : ""}\nDelivery: ${deliveryCharge > noteCare ? `+₹${deliveryCharge - noteCare}` : "FREE"}${noteCare > 0 ? `\nHandling & Care: +₹${noteCare}` : ""}${giftWrapSelected ? `\nGift wrap: +₹${GIFT_WRAP_CHARGE}` : ""}${codFee > 0 ? `\nCOD handling fee: +₹${codFee}` : ""}`
}
*Total: ₹${addressData.bill ? addressData.bill.total + bundledQrTotal : totalWithDelivery}*
Payment: ${
  addressData.bill
    ? snapshotPayLine(addressData.bill, paymentType)
    : paymentType === "COD"
      ? "Cash on Delivery"
      : paymentType === "WhatsApp"
        ? "Confirming on WhatsApp"
        : "UPI Payment"
}
${orderLink ? `\n*Order details:* ${orderLink}` : ""}
*My orders & tracking:* ${profileLink}${merchantLink ? `\n\n_(Merchant use) Confirm & set payment:_ ${merchantLink}` : ""}

Thank you!
`;
  };

  const sendOrderToTelegram = async (
    addressData,
    paymentType,
    fasterDeliveryChoice,
    giftWrapSelected,
    shortLink,
    opts = {},
  ) => {
    const deliveryCharge = getDeliveryChargeByChoice(fasterDeliveryChoice);
    const noteCare = Math.min(bagCareFee, deliveryCharge);
    const deliveryLabel = getDeliveryLabel(
      totalDiscounted,
      fasterDeliveryChoice,
      hasOneRupeeItem,
    );
    const giftWrapAmount = giftWrapSelected ? GIFT_WRAP_CHARGE : 0;
    const codFee = getCodFeeForPayment(paymentType);
    const totalWithDelivery =
      finalPayable + deliveryCharge + giftWrapAmount + codFee + bundledQrTotal;

    const qrLines =
      bundledQrTotal > 0
        ? `\n📖 *QuickReads*\n${qrItems
            .map((b, idx) => `${idx + 1}. ${b.name} — ₹${QUICKREAD_PRICE}`)
            .join("\n")}`
        : "";

    // No links in the Telegram message — details only (per request).
    const orderId = addressData.orderId || "";

    const payLine =
      paymentType === "COD"
        ? `💵 COD${codFee > 0 ? ` · +₹${codFee} fee` : ""}`
        : paymentType === "WhatsApp"
          ? "🟢 Confirm on WhatsApp"
          : "💳 Online (UPI)";

    // The layout below is read back by "Paste order" in Manage Orders
    // (components/manage-orders/PasteOrder.jsx): keep 👤 📞 📍 🚚, the item
    // lines, "Total: ₹" and "Collect at door: ₹".
    const itemsBlock = cartBooks
      .map((b, i) => tgItem(i, b.name, b.qty || 1, b.discountedPrice))
      .join("\n");
    const count = cartBooks.reduce((n, b) => n + (b.qty || 1), 0);
    const snap = addressData.bill || null;
    const grandTotal = snap ? snap.total + bundledQrTotal : totalWithDelivery;
    const eta = addressData.etaText ? ` · ${addressData.etaText}` : "";
    const days = deliveryWindows(addressData || {});
    const speed = !snap
      ? deliveryLabel
      : snap.thunder
        ? `⚡ ${snap.thunderName || "Thunder"}${eta}`
        : snap.faster
          ? `Faster · ${windowText(days.faster)}${eta}`
          : `Standard · ${windowText(days.standard)}${eta}`;
    const extras = snap
      ? [
          snap.gift > 0 && "gift wrap",
          snap.bookmarkQty > 0 && `${snap.bookmarkQty} bookmark${snap.bookmarkQty > 1 ? "s" : ""}`,
          snap.packOn && "safe packaging",
        ].filter(Boolean)
      : [giftWrapSelected && "gift wrap"].filter(Boolean);
    const bill = snap
      ? billLinesFromSnapshot(snap, addressData)
      : [
          `You pay for books ₹${totalDiscounted}`,
          offerDiscount > 0 && `Offer: -₹${offerDiscount}`,
          `Delivery: ${deliveryCharge > noteCare ? `+₹${deliveryCharge - noteCare}` : "FREE"}`,
          noteCare > 0 && `Handling & Care: +₹${noteCare}`,
          giftWrapSelected && `Gift wrap: +₹${GIFT_WRAP_CHARGE}`,
          codFee > 0 && `COD fee: +₹${codFee}`,
          bundledQrTotal > 0 && `QuickReads: +₹${bundledQrTotal}`,
        ].filter(Boolean);

    const orderMessage = [
      `${opts.codAsk ? "💵 *COD approval needed · TheBookX*" : "🛒 *New order · TheBookX*"}\n${orderId ? `🆔 ${orderId}\n` : ""}🕐 ${tgTime()}`,
      tgCustomer(addressData),
      `📚 *Items (${count})*\n${itemsBlock}${qrLines ? `\n${qrLines}` : ""}`,
      extras.length || snap?.note
        ? [extras.length ? `🎁 *Pack with:* ${extras.join(", ")}` : "", snap?.note ? `📝 ${tgText(snap.note)}` : ""]
            .filter(Boolean)
            .join("\n")
        : "",
      `🧾 *Bill*\n${bill.map((l) => `• ${tgText(l)}`).join("\n")}`,
      `💰 *Total: ₹${grandTotal}*\n${snap ? `💳 ${opts.verifyButtons && !snap.advance ? "UPI · QR shown, not confirmed yet" : tgText(snapshotPayLine(snap, paymentType))}` : payLine}${
        snap?.codCollect > 0 ? `\n💵 *Collect at door: ₹${snap.codCollect}*` : ""
      }\n🚚 ${tgText(speed)}`,
      opts.codAsk
        ? "Order is above the COD limit and the customer is waiting. Tap *Passed* to approve COD, or *Failed* to say no."
        : opts.verifyButtons
          ? `Tap Passed once the payment is in, or Failed if it isn't.${opts.afterCodAsk ? " They asked for COD first and now chose to pay online: ignore the older COD message." : ""}`
          : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const url = "https://api.journalx.app/api/bookxTelegram/order";
    const payload = JSON.stringify({
      orderDetails: orderMessage,
      customerName: addressData.name,
      customerPhone: addressData.phone,
      totalAmount: grandTotal,
      paymentMethod: paymentType,
      codHandlingFee: snap ? snap.codFee : codFee,
      // When the shopper reaches the UPI QR screen we ask the journalx bot to
      // attach "✅ Passed / ❌ Failed" inline buttons for this order. journalx
      // (which owns the bot + webhook) reads `actionButtons` + `orderId` and
      // sends the message with the inline keyboard; a tap then sets the sheet
      // status to Processing (pass) or Unconfirmed (fail). See the client note.
      ...(opts.verifyButtons || opts.codAsk
        ? { actionButtons: "verify", orderId: addressData.orderId || "" }
        : {}),
    });

    // 1) Try sendBeacon first — it is designed to reliably deliver data even
    // when the page immediately navigates away (the WhatsApp redirect on
    // mobile was killing the old fetch before it left the device).
    let delivered = false;
    try {
      if (typeof navigator !== "undefined" && navigator.sendBeacon) {
        const blob = new Blob([payload], { type: "application/json" });
        delivered = navigator.sendBeacon(url, blob);
      }
    } catch {
      delivered = false;
    }

    // 2) Fallback: keepalive fetch (also survives navigation). Fire-and-forget
    // so it never blocks/delays the WhatsApp redirect.
    if (!delivered) {
      fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
        body: payload,
      })
        .then((r) => {
          if (!r.ok) console.error("Telegram notify HTTP", r.status);
        })
        .catch((error) =>
          console.error("Telegram order notification failed:", error),
        );
    }
  };

  // The /view-bag order-preview page was removed. This now returns an empty
  // string so no order link is generated or shared (kept as a no-op so the
  // existing call sites in the checkout flow stay intact).
  const generateViewBagLinkWithDetails = () => "";

  const shortenUrl = async (longUrl) => {
    if (!longUrl) return ""; // nothing to shorten (order link removed)
    try {
      const response = await fetch(
        `https://tinyurl.com/api-create.php?url=${encodeURIComponent(longUrl)}`,
      );
      return await response.text();
    } catch (error) {
      console.error("Error shortening URL:", error);
      return longUrl;
    }
  };

  const redirectToWhatsApp = (
    addressData,
    paymentType,
    fasterDeliveryChoice,
    giftWrapSelected,
    shortLink,
  ) => {
    const phoneNumber = "917710892108";
    const message = generateWhatsAppMessage(
      addressData,
      paymentType,
      fasterDeliveryChoice,
      giftWrapSelected,
      shortLink,
    );

    window.open(
      `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`,
      "_blank",
    );
  };

  // When a customer checks out physical books, any QuickReads sitting in the
  // bag ride on the SAME bill. Submit each to the QuickReads sheet using the
  // phone entered at checkout, grant local access, then clear the QR cart.
  const submitBundledQuickReads = async (addressData, paymentType) => {
    if (!qrItems.length) return;
    const phone = addressData?.phone || "";
    for (const b of qrItems) {
      try {
        await submitQuickReadOrder({
          name: addressData?.name || "",
          mobile: phone,
          bookId: b.id,
          bookName: b.name,
          amount: QUICKREAD_PRICE,
          paymentMethod: paymentType === "COD" ? "COD" : "UPI Payment",
        });
        notifyQuickReadTelegram({
          name: addressData?.name || "",
          mobile: phone,
          bookId: b.id,
          bookName: b.name,
          amount: QUICKREAD_PRICE,
          paymentMethod: paymentType === "COD" ? "COD" : "UPI Payment",
        });
        if (phone) grantBookAccess(b.id, phone);
      } catch (e) {
        console.error("Bundled QuickRead submit failed:", b.id, e);
      }
    }
    clearQrCart();
  };

  const handleCODCheckout = async (
    addressData,
    fasterDeliveryChoice,
    giftWrapSelected,
    method = "COD",
  ) => {
    const isWhatsApp = method === "WhatsApp";
    setPaymentMethod(isWhatsApp ? "WhatsApp" : "COD");

    const viewBagLinkWithDetails = generateViewBagLinkWithDetails(
      addressData,
      method,
      fasterDeliveryChoice,
      giftWrapSelected,
    );

    setIsShortening(true);
    const shortLink = await shortenUrl(viewBagLinkWithDetails);
    setIsShortening(false);

    // Telegram notify for both COD and WhatsApp orders. For a WhatsApp order
    // the notification carries the merchant confirm link (to set payment) and
    // a link to message the customer.
    await sendOrderToTelegram(
      addressData,
      isWhatsApp ? "WhatsApp" : "COD",
      fasterDeliveryChoice,
      giftWrapSelected,
      shortLink,
    );

    // Bundle any QuickReads onto this same order before redirecting.
    await submitBundledQuickReads(addressData, method);

    redirectToWhatsApp(
      addressData,
      method,
      fasterDeliveryChoice,
      giftWrapSelected,
      shortLink,
    );

    setShowAddressModal(false);
    setShowBill(false);
  };

  const handleUPICheckout = async (
    addressData,
    fasterDeliveryChoice,
    giftWrapSelected,
  ) => {
    setPaymentMethod("UPI");

    const viewBagLinkWithDetails = generateViewBagLinkWithDetails(
      addressData,
      "UPI",
      fasterDeliveryChoice,
      giftWrapSelected,
    );

    setIsShortening(true);
    const shortLink = await shortenUrl(viewBagLinkWithDetails);
    setIsShortening(false);

    // Notify on every order — mobile and desktop. The fetch uses keepalive so
    // it completes even though redirectToWhatsApp navigates away right after.
    await sendOrderToTelegram(
      addressData,
      "UPI",
      fasterDeliveryChoice,
      giftWrapSelected,
      shortLink,
    );

    // Bundle any QuickReads onto this same order before redirecting.
    await submitBundledQuickReads(addressData, "UPI");

    redirectToWhatsApp(
      addressData,
      "UPI",
      fasterDeliveryChoice,
      giftWrapSelected,
      shortLink,
    );

    setShowAddressModal(false);
    setShowBill(false);
  };

  const handleConfirmOrderClick = () => {
    if (isShortening) {
      showToast("Preparing your order, please wait…", "info");
      return;
    }
    if (!canCheckout) {
      showToast(
        `Minimum cart value for checkout is ₹${MIN_CHECKOUT_AMOUNT}. Add ₹${amountNeededToCheckout} more.`,
        "warning",
        { title: "Almost there" },
      );
      return;
    }

    if (needsShippingNudge) {
      setShowFreeShippingNudge(true);
      return;
    }

    proceedToCheckout();
  };

  // Order link (/order?books=…&phone=… → /bag?checkout=1): open checkout
  // straight away once the bag has loaded; AddressModal jumps to payment when
  // the details are complete. Reminder pop-ups are skipped on purpose.
  const [autoPayStep, setAutoPayStep] = useState(false);
  const autoCheckoutDone = useRef(false);
  useEffect(() => {
    if (autoCheckoutDone.current) return;
    if (searchParams.get("checkout") !== "1") return;
    if (!cartBooks.length) return;
    autoCheckoutDone.current = true;
    router.replace("/bag");
    if (!canCheckout) {
      showToast(
        `Add ₹${amountNeededToCheckout} more to checkout (minimum ₹${MIN_CHECKOUT_AMOUNT})`,
        "warning",
      );
      return;
    }
    setAutoPayStep(true);
    // Open after the saved add-ons (bookmarks, Faster / Thunder, gift) and the
    // pincode have loaded, so checkout starts with the same choices.
    setTimeout(() => setShowAddressModal(true), 80);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, cartBooks.length, canCheckout]);

  // If the bag has QuickReads, remind the shopper they're digital-only BEFORE
  // the address step; otherwise go straight to the address modal.
  const proceedToCheckout = () => {
    if (qrItems.length > 0) {
      setShowQrConfirm(true);
    } else {
      setShowAddressModal(true);
    }
  };

  // Snapshot the cart as a pending checkout the moment the address step opens
  // (unless we're resuming an existing pending entry).
  useEffect(() => {
    if (!showAddressModal) return;
    if (pendingIdRef.current) return;
    if (!cart.length) return;
    const id = `p${Date.now()}`;
    pendingIdRef.current = id;
    let details = null;
    try {
      details = JSON.parse(localStorage.getItem("checkoutAddress") || "null");
    } catch {}
    addPending({
      id,
      createdAt: Date.now(),
      cart: cart.map((i) => ({ id: i.id, qty: i.qty || 1 })),
      details,
      total: Math.round(Number(totalDiscounted) || 0),
      count: cartBooks.length,
      title: cartBooks[0]?.name || "",
      cover: cartBooks[0]?.image || "",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAddressModal]);

  // Reopen a pending checkout: restore its cart + saved details, then open the
  // address step bound to that same entry (so finishing clears it).
  const resumePending = (entry) => {
    clearCart();
    (entry.cart || []).forEach((it) => {
      for (let k = 0; k < (it.qty || 1); k++) addToCart(it.id);
    });
    try {
      if (entry.details)
        localStorage.setItem("checkoutAddress", JSON.stringify(entry.details));
    } catch {}
    pendingIdRef.current = entry.id;
    setTimeout(() => setShowAddressModal(true), 60);
  };

  const handleSkipNudge = () => {
    setHasAcceptedShipping(true);
    setShowFreeShippingNudge(false);
    setTimeout(() => proceedToCheckout(), 100);
  };

  const handleNudgeClose = () => {
    setShowFreeShippingNudge(false);
  };

  const handleProceedAfterUnlock = () => {
    setShowFreeShippingNudge(false);
    setTimeout(() => proceedToCheckout(), 100);
  };

  // QuickReads confirmation → proceed to the address modal.
  const handleQrConfirm = () => {
    setShowQrConfirm(false);
    setTimeout(() => setShowAddressModal(true), 60);
  };

  // Swap a QuickRead (digital ₹19) for its printed book (delivered) — removes
  // the QuickRead from the bag and adds the physical book. If it was the last
  // QuickRead, continue straight to the address step.
  const swapQrToBook = (b) => {
    const wasLast = qrItems.length <= 1;
    if (!addToCart(b.id)) return;
    removeQuickRead(b.id);
    showToast(`Switched to the printed book — “${b.name}” will be delivered`, "success");
    if (wasLast) {
      setShowQrConfirm(false);
      setTimeout(() => setShowAddressModal(true), 80);
    }
  };

  const bagCount = cartBooks.reduce((n, b) => n + b.qty, 0) + qrItems.length;
  const isCheckoutDisabled = !canCheckout || isShortening;

  if (!cartBooks.length && !qrItems.length && !libraryBooks.length) {
    return (
      <BagFrame title="Your bag is empty" mark="empty" nav onSearch={() => setSearchOpen(true)}>
        <div className="bagm-ctas">
          <Link href="/books" className="bagm-btn">
            Browse books
          </Link>
          <button type="button" className="bagm-btn ghost" onClick={() => setShowRecommendationModal(true)}>
            <Sparkles size={19} aria-hidden="true" /> Help me choose
          </button>
        </div>
        <div className="bagm-pair">
          <BagEmptyOrders />
          <OrderRewards amount={0} celebrate={false} />
        </div>

        <BagQuickAdd empty />

        <WishlistStrip />

        <div className="bagm-ask">
          <span>
            <b>Looking for a particular book?</b>
            <small>Send us the title, we&apos;ll check and get back.</small>
          </span>
          <a
            href="https://wa.me/917710892108?text=Hi%20TheBookX!%20I%27m%20looking%20for%20this%20book%3A%20"
            target="_blank"
            rel="noopener noreferrer"
          >
            <FaWhatsapp size={19} aria-hidden="true" /> Ask us
          </a>
        </div>

        <RecommendationModal
          isOpen={showRecommendationModal}
          onClose={() => setShowRecommendationModal(false)}
        />

        {sharedModal}
        {shareModal}
        <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
      </BagFrame>
    );
  }

  return (
    <>
      <WelcomeCouponPopup
        open={showWelcome && cartBooks.length > 0 && welcomePreview.off > 0}
        code={welcomeRule?.code || WELCOME_CODE}
        save={welcomePreview.off}
        onApply={applyWelcome}
        onClose={() => setShowWelcome(false)}
      />
      <WelcomeCouponPopup
        variant="bookmark"
        open={showBmOffer && cartBooks.length > 0}
        freeBookmarks={bagFreeBookmarks}
        deliveryFree={!hasOneRupeeItem && totalDiscounted >= FREE_DELIVERY_OFFER_AT}
        deliveryShort={Math.max(0, Math.ceil(FREE_DELIVERY_OFFER_AT - totalDiscounted))}
        onApply={availBookmark}
        onClose={() => setShowBmOffer(false)}
      />
      <ExpressOffer
        open={showExpress && expressOffer && !!etaWin.fastDates}
        price={expressFee(totalDiscounted + walletTopUp)}
        was={expressOldPrice}
        when={etaWin.fastDates}
        usual={etaWin.stdDates}
        thunder={
          thunderOkBag && {
            price: thunderExtraBag,
            when: bagThunderEta.dateText,
            plus: expressReplacesStandard(totalDiscounted + walletTopUp, hasOneRupeeItem) ? standardDeliveryCharge : 0,
          }
        }
        onApply={claimExpress}
        onClose={() => setShowExpress(false)}
      />
      <AnimatePresence>
        {showOffers && (
          <OffersSheet
            offers={{
              express: expressLeft ? { price: expressFee(totalDiscounted + walletTopUp), was: expressOldPrice } : null,
              delivery: giftOfferKind === "bm" && !giftsClaimed,
              bookmark: giftOfferKind === "bm" && bmLeft,
              coupon: giftOfferKind === "welcome" ? { code: welcomeRule?.code || WELCOME_CODE, save: welcomePreview.off } : null,
            }}
            onClaim={claimOffer}
            onClose={() => setShowOffers(false)}
          />
        )}
      </AnimatePresence>
      <BagFrame
        title={bagCount ? "Your bag" : "Your bag is empty"}
        mark={bagCount ? "bag" : "empty"}
        nav={!bagCount}
        onSearch={() => setSearchOpen(true)}
        gift={
          (giftOfferKind || expressLeft) && (
            <GiftButton
              className="bagm-ic"
              badge={giftOfferKind === "welcome" && !expressLeft ? "%" : String(offersLeft)}
              label={expressLeft || (giftOfferKind === "bm" && offersLeft < 2) ? "See your offers" : giftOfferKind === "welcome" ? "Get 10% off this order" : "Claim your 2 free gifts"}
              onClick={() => {
                trackEvent("bag_gift_icon_tap", { offer: expressLeft ? "express" : giftOfferKind });
                if (expressLeft || (giftOfferKind === "bm" && offersLeft < 2)) setShowOffers(true);
                else if (giftOfferKind === "welcome") setShowWelcome(true);
                else setShowBmOffer(true);
              }}
            />
          )
        }
        support={{
          books: cartBooks.map((b) => ({ name: b.name, qty: b.qty || 1, price: b.discountedPrice })),
          total: bagToPay,
          giftWrap,
          bookmarkQty: bagBookmarks,
        }}
        note={bagCount > 0 && `${bagCount} ${bagCount === 1 ? "item" : "items"}`}
        stripes={
          <>
            {totalSaved > 0 && cartBooks.length > 0 && <SavingsGlow amount={totalSaved} mrp={totalOriginal} />}
          </>
        }
      >

      {cartBooks.length === 0 && qrItems.length === 0 && (
        <>
          <div className="bagm-ctas">
            <Link href="/books" className="bagm-btn">
              Browse books
            </Link>
          </div>
          <BagEmptyOrders />

          {/* Below the empty state: on the QuickReads tab show ONLY QuickReads;
              otherwise show the full set of homepage book rails. */}
          {activeBagTab === "quickreads" ? (
            qrRailBooks.length > 0 && (
              <section
                className="catalogue-section-2"
                style={{ marginTop: "24px" }}
              >
                <HorizontalScroll title="QuickReads">
                  {qrRailBooks.slice(0, 24).map((b) => (
                    <BookCard key={b.id} book={b} />
                  ))}
                </HorizontalScroll>
              </section>
            )
          ) : (
            <div style={{ marginTop: "20px" }}>
              <BookRails idPrefix="bag" />
            </div>
          )}
        </>
      )}

      {(cartBooks.length > 0 || qrItems.length > 0) && (
        <>
          <div className="bagm-cols">
          <div className="bagm-main">
          {cartBooks.length > 0 && (
            <BagTiles
              bookmarks={bagBookmarks}
              onBookmarks={setBagBookmarks}
              freeBookmarks={bagFreeBookmarks}
              faster={billFaster && !thunderActive}
              onFaster={(on) => {
                setBillFaster(on);
                setBillThunder(false);
              }}
              fasterFee={expressFee(totalDiscounted + walletTopUp)}
              fasterWas={expressWas(totalDiscounted + walletTopUp)}
              fasterEta={etaWin.fastDates || etaWin.fast}
              thunder={thunderActive}
              onThunder={(on) => {
                setBillFaster(on);
                setBillThunder(on);
              }}
              thunderFee={thunderExtraBag}
              thunderDays={bagThunderEta.days}
              thunderDate={bagThunderEta.dateText}
              thunderAvailable={thunderOkBag}
              pincode={bagPin}
              onPincode={(pin) => {
                setBagPin(pin);
                try {
                  localStorage.setItem("delivery_pincode", pin);
                } catch {}
                if (isThunderPincode(pin)) showToast(`Thunder delivery is available at ${pin}`, "success");
              }}
              gift={giftWrap}
              onGift={(on) => {
                setGiftWrap(on);
                trackEvent("bag_gift_wrap", { on });
              }}
              giftFee={giftWrapChargeEff}
            />
          )}
          {bagBookCount >= 3 && topUpCardEl}
          {cartBooks.length > 0 && (
            <DeliveryLane
              kind={thunderActive ? "thunder" : billFaster ? "faster" : deliveryReadsFree ? "free" : ""}
              label={thunderActive || billFaster ? "Arrives" : "FREE delivery"}
              when={thunderActive ? bagThunderEta.dateText : billFaster ? etaWin.fastDates : etaWin.stdDates}
              days={thunderActive ? (bagThunderEta.days === 1 ? "tomorrow" : `in ${bagThunderEta.days} days`) : `in ${billFaster ? etaWin.fast : etaWin.std}`}
            />
          )}
          <div
            className={`cart-items-panel bg-cart${giftWrap && cartBooks.length > 0 ? " gifted" : ""}`}
          >
            <GiftRibbon on={giftWrap && cartBooks.length > 0} />
            <div className="bg-cart-head">
              <b>
                Your books
                {giftWrap && (
                  <span className="bg-gift-tag">
                    <Gift size={15} aria-hidden="true" /> Gift packed
                  </span>
                )}
              </b>
              <Link href="/books">Add more</Link>
            </div>
            <div className="cart-items-list">
              {cartBooks.map((book) => (
                <CartItemRow key={book.id} book={book} combo={pairCombo.perBook?.[book.id]} />
              ))}
              {qrItems.map((b) => (
                <div key={b.id} className="cart-row cart-row-qr">
                  <Link
                    href="/quickreads"
                    className="cart-row-cover"
                    aria-label={`${b.name} — QuickRead`}
                  >
                    <img
                      src={b.image}
                      alt={b.name}
                      className="cart-row-img"
                      style={{
                        width: "100%",
                        height: "100%",
                        objectFit: "cover",
                      }}
                    />
                  </Link>
                  <div className="cart-row-body">
                    <div className="cart-row-info">
                      <Link href="/quickreads" className="cart-row-title">
                        {b.name}
                      </Link>
                      <Link href="/quickreads" className="cart-row-cat">
                        QuickReads
                      </Link>

                      <div
                        className="cart-stepper"
                        role="group"
                        aria-label="Quantity"
                      >
                        <button
                          type="button"
                          className="cart-step-btn cart-step-minus"
                          onClick={() => removeQuickRead(b.id)}
                          aria-label={`Remove ${b.name}`}
                        >
                          <Minus size={16} />
                        </button>
                        <span className="cart-step-qty">1</span>
                        <button
                          type="button"
                          className="cart-step-btn cart-step-plus"
                          aria-disabled="true"
                          onClick={() =>
                            showToast(
                              "One copy per QuickRead is enough",
                              "info",
                            )
                          }
                          aria-label="Only one QuickRead copy allowed"
                        >
                          <Plus size={16} />
                        </button>
                      </div>
                    </div>

                    <div className="cart-row-aside">
                      <div className="cart-row-aside-price">
                        <span className="cart-row-aside-now">
                          ₹{QUICKREAD_PRICE}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="bg-cart-foot">
              <span>Not sure what to read next?</span>
              <button type="button" onClick={() => setShowRecommendationModal(true)} data-no-busy>
                <Sparkle size={16} aria-hidden="true" /> Suggest me
              </button>
            </div>
          </div>

          {bagBookCount < 3 && topUpCardEl}

          {/* ₹1 book still locked (order under ₹199) → 3 one-tap bestsellers */}
          {hasOneRupeeItem && totalDiscounted < MIN_CHECKOUT_AMOUNT && (
            <OneRupeeUnlock source="bag" />
          )}

          {/* Order-by stripe (follows the Faster add-on) */}
          {cartBooks.length > 0 && <DeliveryEtaStripe faster={billFaster} thunder={thunderActive} className="bag-eta" />}


          {/* Recent order — below the add-ons */}
          {recentOrder && (
            <Link
              href={
                String(recentOrder.phone || "").length === 10
                  ? `/profile/${recentOrder.phone}/orders/${encodeURIComponent(recentOrder.orderId)}`
                  : "/profile"
              }
              className="bg-recent"
            >
              <span className="bg-recent-ic" aria-hidden="true">
                <PackageCheck size={15} />
              </span>
              <span className="bg-recent-tx">
                You placed an order <b>{agoLabel(recentOrder.ts)}</b>
              </span>
              <span className="bg-recent-go">
                View <ChevronRight size={14} />
              </span>
            </Link>
          )}

          {/* Savings — slim green strip (the "add more" strip docks on the pay bar) */}
          {/* Animated "how to checkout" walkthrough (hideable) */}
          {cartBooks.length > 0 && <CheckoutGuide />}


          {/* Pending checkouts — carts started but not paid for. Tap to resume. */}
          {pending.length > 0 && (
            <div className="pending-orders">
              <div className="pending-orders-head">
                <span className="pending-orders-title">
                  Pending checkouts <b>{pending.length}</b>
                </span>
                <button
                  type="button"
                  className="pending-clear-all"
                  onClick={() => {
                    clearPending();
                    showToast("Pending checkouts cleared", "info");
                  }}
                >
                  Clear all
                </button>
              </div>
              <div className="pending-list">
                {pending.map((e) => (
                  <div className="pending-card" key={e.id}>
                    {e.cover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img className="pending-cover" src={e.cover} alt="" />
                    ) : (
                      <span className="pending-cover pending-cover-ph" />
                    )}
                    <button
                      type="button"
                      className="pending-body"
                      onClick={() => resumePending(e)}
                    >
                      <span className="pending-name">
                        {e.title || "Your order"}
                        {e.count > 1 ? ` + ${e.count - 1} more` : ""}
                      </span>
                      <span className="pending-meta">
                        {e.count} book{e.count === 1 ? "" : "s"} · ₹{e.total} ·{" "}
                        {new Date(e.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                        })}
                      </span>
                    </button>
                    <button
                      type="button"
                      className="pending-continue"
                      onClick={() => resumePending(e)}
                    >
                      Continue
                    </button>
                    <button
                      type="button"
                      className="pending-clear"
                      aria-label="Remove pending checkout"
                      onClick={() => removePending(e.id)}
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          </div>

          <div className="bagm-side">
          {cartBooks.length > 0 && (
            <BillCard
              totalOriginal={totalOriginal}
              totalDiscounted={totalDiscounted}
              offerDiscount={couponWins ? 0 : offerDiscount}
              offerLabel={offerLabel}
              deliveryFee={bagDelivery}
              faster={billFaster ? { name: thunderActive ? "Thunder delivery" : "Faster delivery", fee: fasterExtraBag } : null}
              careFee={bagCareFee}
              deliveryFeeWithout={bagCareFee > 0 ? 0 : baseDeliveryFee}
              freeAt={bagFreeAt}
              topUp={walletTopUp}
              quickReads={bundledQrTotal}
              bookmarks={bagBookmarkCharge}
              bookmarkQty={Math.max(0, bagBookmarks - bagFreeBookmarks)}
              giftWrap={giftCharge}
              toPay={bagToPay}
              coupon={
                bagCoupon
                  ? {
                      code: bagCoupon.code,
                      off: couponOff,
                      short: couponShort,
                      before: toPayBeforeCoupon,
                      extra: toPayBeforeCoupon - bagToPay,
                      beaten: !couponShort && !couponWins,
                    }
                  : null
              }
              onRemoveCoupon={() => saveBagCoupon(null)}
              onViewBill={() => setShowBill(true)}
            />
          )}
          {cartBooks.length > 0 && <PolicyNote />}
          {cartBooks.length > 0 && <AppPromoCard source="bag" title="Order faster next time with the app" compact />}

          {cartBooks.length > 0 ? (
            <div
              className={`fixed-bill-bar bg-paybar${showRecommendationModal ? " reco-open" : ""}`}
            >
              {/* "Add ₹X more for FREE delivery / offers" docked on the pay bar.
                  The wallet top-up counts toward free delivery, so it's included. */}
              {/* Share + WhatsApp float just above the pay bar, on the right */}
              <BagFabs onShare={handleShareBag} />
              <div className="bag-offer-dock">
                <CartOfferStrip
                  discountedAmount={totalDiscounted + walletTopUp}
                  freeFrom={bagFreeShort > 0 ? bagFreeAt : 0}
                />
              </div>
              <button type="button" className="bg-paybar-left" onClick={() => setShowBill(true)} data-no-busy>
                <small>
                  To pay{totalSaved > 0 ? ` · ₹${totalSaved} saved` : ""}
                </small>
                {/* Cart value + each charge on its own (delivery, faster, add-ons)
                    instead of one total, so shoppers see what they pay for. */}
                {(() => {
                  const extras = giftCharge + bagBookmarkCharge + walletTopUp + bundledQrTotal;
                  // Big / ₹1-book carts: the Handling & Care fee stays inside the
                  // first number and is itemised in View bill.
                  const items = Math.max(0, Math.round(bagToPay - bagDelivery - fasterExtraBag - extras));
                  const fastName = thunderActive ? "Thunder" : "Faster";
                  return (
                    <span className="bg-paybar-split">
                      <b className={couponOff > 0 ? "bg-paybar-new" : undefined}>₹{items}</b>
                      {(bagDelivery > 0 || !billFaster) && (
                        <span className={`bg-paybar-del${bagDelivery > 0 ? "" : " free"}`}>
                          <i>+</i> {bagDelivery > 0 ? `₹${bagDelivery} delivery` : "FREE delivery"}
                        </span>
                      )}
                      {billFaster && (
                        <span className="bg-paybar-del">
                          <i>+</i> ₹{fasterExtraBag} {fastName}
                          {bagDelivery > 0 ? "" : " delivery"}
                        </span>
                      )}
                      {extras > 0 && (
                        <span className="bg-paybar-del">
                          <i>+</i> ₹{extras} add-ons
                        </span>
                      )}
                    </span>
                  );
                })()}
                {/* How to get rid of the delivery charge */}
                {bagFreeShort > 0 && (
                  <span className="bg-paybar-free">Add ₹{bagFreeShort} for FREE delivery</span>
                )}
                <em>View bill</em>
              </button>
              <button
                type="button"
                className="pri-mid-btn bg-paybar-btn"
                onClick={handleConfirmOrderClick}
                aria-disabled={isShortening}
              >
                {isShortening ? (
                  "Preparing…"
                ) : (
                  <span className="bg-paybar-btn-in">
                    Proceed <ArrowRight size={18} strokeWidth={2.5} aria-hidden="true" />
                  </span>
                )}
              </button>
            </div>
          ) : (
            <div
              className={`fixed-bill-bar bg-paybar is-qr${showRecommendationModal ? " reco-open" : ""}`}
            >
              <div className="bg-paybar-left">
                <small>Total payable</small>
                <b>₹{qrTotal}</b>
              </div>
              <button
                type="button"
                className="pri-mid-btn bg-paybar-btn"
                onClick={() => setShowQrCheckout(true)}
              >
                <span className="bg-paybar-btn-in">
                  Checkout <ArrowRight size={18} strokeWidth={2.5} aria-hidden="true" />
                </span>
              </button>
            </div>
          )}
          </div>
          </div>

          {/* Wishlist — horizontal strip below the added books */}
          <WishlistStrip />

          {cartBooks.length > 0 && (
            <BagQuickAdd cartBooks={cartBooks} amount={totalDiscounted} />
          )}

          {recommendedBooks.length > 0 && (
            <section className="bagm-more" aria-labelledby="bagm-more-h">
              <h2 id="bagm-more-h">More you may like</h2>
              <LazyBookGrid items={recommendedBooks} batch={20} className="lk-grid" />
            </section>
          )}
        </>
      )}

      </BagFrame>

      <FreeShippingNudgeModal
        open={showFreeShippingNudge}
        onClose={handleNudgeClose}
        onSkip={handleSkipNudge}
        onProceedAfterUnlock={handleProceedAfterUnlock}
        cartBooks={cartBooks}
        totalDiscounted={totalDiscounted}
      />

      {/* QuickReads awareness — shown before the address step when the bag has
          any QuickReads, so shoppers know they're digital-only. */}
      <AnimatePresence>
        {showQrConfirm && qrItems.length > 0 && (
          <Sheet
            onClose={() => setShowQrConfirm(false)}
            title="QuickReads are digital"
            sub="You read them on your phone. They are not delivered."
            className="bqr"
          >
            <ul className="bqr-list">
              {qrItems.map((b) => (
                <li key={b.id}>
                  <img src={b.image} alt="" />
                  <span>
                    <strong>{b.name}</strong>
                    QuickRead, ₹{QUICKREAD_PRICE}
                  </span>
                  <button type="button" onClick={() => swapQrToBook(b)}>
                    Get the book
                    <b>₹{b.discountedPrice}</b>
                  </button>
                </li>
              ))}
            </ul>
            <p className="bqr-note">
              Want paper instead? “Get the book” swaps the QuickRead for the printed copy.
            </p>
            <button type="button" className="pri-big-btn width100" onClick={handleQrConfirm}>
              Continue with QuickReads
            </button>
            <a
              className="bqr-see"
              href={`/quickreads/${qrSlugify(qrItems[0].name)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              See what a QuickRead looks like
            </a>
          </Sheet>
        )}
      </AnimatePresence>

      {successCtx && (
        <OrderSuccessCard
          {...successCtx}
          onTrack={() => {
            const d = successCtx.phone;
            const oid = successCtx.orderId;
            // The bag is kept after ordering (a strip shows the recent order).
            if (typeof window !== "undefined") {
              if (d && d.length === 10 && oid)
                window.location.assign(
                  `/profile/${d}/orders/${encodeURIComponent(oid)}`,
                );
              else window.location.assign("/profile");
            }
          }}
          onClose={() => {
            // "Keep shopping" → homepage. The bag is kept as it was.
            setSuccessCtx(null);
            router.push("/");
          }}
        />
      )}

      <AddressModal
        open={showAddressModal}
        autoPayStep={autoPayStep}
        onClose={() => {
          setShowAddressModal(false);
          // Buy-now checkout closed → bring the shopper's real bag back.
          if (buyNowActive) endBuyNow(false);
          // Keep the pending entry, refreshed with whatever was typed.
          if (pendingIdRef.current) {
            let details = null;
            try {
              details = JSON.parse(
                localStorage.getItem("checkoutAddress") || "null",
              );
            } catch {}
            updatePending(pendingIdRef.current, { details });
            pendingIdRef.current = null;
          }
        }}
        onOrderPlaced={(ctx) => {
          // Buy-now order placed → restore the real bag exactly as it was.
          if (buyNowActive) endBuyNow(true);
          // Order placed → clear its pending entry.
          if (pendingIdRef.current) {
            removePending(pendingIdRef.current);
            pendingIdRef.current = null;
          }
          // Mark their abandoned-cart row as Converted.
          try {
            markCartConverted &&
              markCartConverted(ctx?.orderId, ctx?.phone);
          } catch {}
          // Payment still being verified → the success card shows its
          // "processing in a few minutes" variant (ctx.pending).
          setSuccessCtx(ctx);
        }}
        proActive={proActive}
        finalPayable={finalPayable}
        totalDiscounted={totalDiscounted}
        couponDeliveryFee={couponDelFee}
        standardDeliveryCharge={standardDeliveryCharge}
        standardDeliveryLabel={standardDeliveryLabel}
        fasterDeliveryCharge={regularFasterCharge}
        fasterReplacesStandard={expressReplacesStandard(totalDiscounted + walletTopUp, hasOneRupeeItem)}
        fasterDeliveryLabel={fasterDeliveryLabel}
        fasterUnavailable={fasterUnavailable}
        totalWithStandardDelivery={totalWithStandardDelivery}
        walletTopUp={walletTopUp}
        giftWrapCharge={giftWrapChargeEff}
        giftWrapSelected={giftWrap}
        handleCODCheckout={handleCODCheckout}
        handleUPICheckout={handleUPICheckout}
        notifyTelegram={sendOrderToTelegram}
        cartBooks={cartBooks}
        generateViewBagLinkWithDetails={generateViewBagLinkWithDetails}
        shortenUrl={shortenUrl}
        offerLabel={offerLabel}
        offerDiscount={offerDiscount}
        unlockedOffer={unlockedOffer}
        onApplyOffer={handleApplyOffer}
        codHandlingFee={COD_HANDLING_FEE}
        onUpsellAccept={() => setUpsellAccepted(true)}
        quickReadItems={hasBundledQr ? qrItems : []}
        quickReadUnitPrice={QUICKREAD_PRICE}
        quickReadTotal={bundledQrTotal}
        onViewBill={(snap) => {
          setBillSnap(snap || null);
          setShowBill(true);
        }}
        onDeliveryChoiceChange={onCheckoutDelivery}
        onGiftWrapChange={setGiftWrap}
        initialFaster={billFaster}
        initialThunder={thunderActive}
        initialBookmarks={bagBookmarks}
        onBookmarksChange={setBagBookmarks}
      />

      <BillModal
        open={showBill}
        onClose={() => {
          setShowBill(false);
          setBillSnap(null);
        }}
        snapshot={billSnap}
        walletTopUp={walletTopUp}
        totalOriginal={totalOriginal}
        totalDiscounted={totalDiscounted}
        offerDiscount={couponWins ? 0 : offerDiscount}
        offerLabel={offerLabel}
        comboDiscount={couponWins ? 0 : pairCombo.discount}
        unlockedOffer={couponWins ? null : unlockedOffer}
        onApplyOffer={handleApplyOffer}
        standardDeliveryCharge={bagDelivery + bagCareFee}
        standardDeliveryLabel={standardDeliveryLabel}
        fasterDeliveryCharge={bagDelivery + bagCareFee + fasterExtraBag}
        fasterDeliveryLabel={fasterDeliveryLabel}
        fasterUnavailable={fasterUnavailable}
        totalWithStandardDelivery={totalWithStandardDelivery}
        cartBooks={cartBooks}
        isFasterDelivery={billFaster}
        thunderDays={thunderActive ? bagThunderEta.days : 0}
        stdEta={etaWin.std}
        fastEta={etaWin.fast}
        bookmarkCharge={bagBookmarkCharge}
        bagCoupon={bagCoupon ? { code: bagCoupon.code, off: couponOff, short: couponShort } : null}
        bagTotal={bagToPay}
        bagTotalBefore={toPayBeforeCoupon}
        freeDeliveryAt={FREE_DELIVERY_AT}
        giftWrapCharge={giftWrapChargeEff}
        giftWrapSelected={giftWrap}
        hideDeliveryCharges={needsShippingNudge}
        quickReadItems={hasBundledQr ? qrItems : []}
        quickReadUnitPrice={QUICKREAD_PRICE}
        quickReadTotal={bundledQrTotal}
      />

      <RecommendationModal
        isOpen={showRecommendationModal}
        onClose={() => setShowRecommendationModal(false)}
      />

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />

      {sharedModal}

      <AnimatePresence>
        {showQrCheckout && (
          <QuickReadsCheckout
            items={qrItems}
            onClose={() => setShowQrCheckout(false)}
            onPaid={() => clearQrCart()}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {openReaderBook && (
          <QuickReadsReader
            book={openReaderBook}
            resume
            onClose={() => setOpenReaderBook(null)}
          />
        )}
      </AnimatePresence>
    </>
  );
}

function FreebieBadge() {
  return (
    <motion.div
      className="freebie-badge"
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, delay: 0.15 }}
      style={{
        padding: "16px",
        background:
          "linear-gradient(135deg, var(--tertiary-light-10, #ffb70320) 0%, var(--tertiary-10, #fb850010) 100%)",
        border: "1px dashed var(--tertiary, #fb8500)",
        borderRadius: "12px",
        display: "flex",
        alignItems: "center",
        gap: "12px",
        overflow: "hidden",
        position: "relative",
      }}
    >
      <div style={{ flex: 1, minWidth: 0 }}>
        <div className="font-12 weight-600">
          <span>Free Bookmarks &amp; surprise gift packs</span>
        </div>
      </div>
    </motion.div>
  );
}

// Share + WhatsApp pill above the pay bar; the "Need help?" tip shows only
// while the WhatsApp icon is hovered / focused / tapped (never on its own).
function BagFabs({ onShare }) {
  const [tip, setTip] = useState(false);
  return (
    <div className="bag-fabs">
      <span className={`wa-tip bag-fabs-tip${tip ? " show" : ""}`} role="tooltip">
        <FaWhatsapp size={18} />
        <span>
          Need help with your order?
          <small>Chat with us on WhatsApp</small>
        </span>
      </span>
      <div className="pdp-dock">
        <button type="button" className="pdp-dock-btn" onClick={onShare} aria-label="Share your bag">
          <Share2 size={18} />
        </button>
        <a
          href="https://wa.me/917710892108?text=Hi%2C%20I%20need%20help%20with%20my%20order%20from%20TheBookX"
          target="_blank"
          rel="noopener noreferrer"
          className="pdp-dock-btn wa"
          aria-label="Need help? Chat on WhatsApp"
          onMouseEnter={() => setTip(true)}
          onMouseLeave={() => setTip(false)}
          onFocus={() => setTip(true)}
          onBlur={() => setTip(false)}
          onClick={() => {
            setTip(true);
            setTimeout(() => setTip(false), 2500);
          }}
        >
          <FaWhatsapp size={20} />
        </a>
      </div>
    </div>
  );
}

// useSearchParams (shared-bag links) must live inside a Suspense boundary.
// The bag lives on the phone, so the server can't know what's in it: draw only
// the header until the browser takes over (no flash of "Your bag is empty").
const noSub = () => () => {};

export default function BagPage() {
  const ready = useSyncExternalStore(noSub, () => true, () => false);
  if (!ready) return <BagFrame title="Your bag" mark="bag" />;
  return (
    <Suspense fallback={null}>
      <BagContent />
      <UpiResume />
    </Suspense>
  );
}
