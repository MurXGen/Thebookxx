// components/BookDetailsModal.jsx — the book (product) page.
"use client";
import "./lab/BookCardTheme.styles.css";
import "./BookDeatilsModel.styles.css";

import { useStore } from "@/context/StoreContext";
import OneRupeeUnlock from "@/components/OneRupeeUnlock";
import PdpCombos from "@/components/PdpCombos";
import { showToast } from "@/context/ToastContext";
import { books } from "@/utils/book";
import {
  Heart,
  MessageSquare,
  ShoppingCart,
  Truck,
  ShieldCheck,
  RotateCcw,
  Share2,
  Star,
  ChevronDown,
  ChevronRight,
  BookOpen,
  Check,
  Bell,
  Bookmark,
  Minus,
  Plus,
  BadgeCheck,
  Wallet,
  Zap,
  MapPin,
  ArrowUpRight,
  Package,
  Sparkles,
  Newspaper,
  Clock,
} from "lucide-react";
import Image from "next/image";
import BookCoverImg, { coverFallbackVars } from "@/components/BookCoverImg";
import { useRouter } from "next/navigation";
import LoadingButton from "./UI/LoadingButton";
import BuyNowSheet from "./BuyNowSheet";
import { Fragment, useEffect, useState, useMemo, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  hasQuickRead,
  QUICKREAD_PRICE,
  quickReadFrameCount,
} from "@/data/quickreadsMeta";
// The QuickReads reader (and the payment screen it can open) is large, so it
// downloads only when a reader actually opens it.
function QuickReadsReader(props) {
  const [Reader, setReader] = useState(null);
  useEffect(() => {
    let live = true;
    import("./quickreads/QuickReadsReader").then((m) => live && setReader(() => m.default));
    return () => {
      live = false;
    };
  }, []);
  return Reader ? <Reader {...props} /> : null;
}
import BookCard from "./BookCard";
import Link from "next/link";
import Navbar from "@/components/Navbar";
import YouMayLike from "./UI/YouMayLike";
import BookReviews from "./UI/BookReviews";
import StoreReviews from "./StoreReviews";
import LiveOrdersStrip from "./LiveOrdersStrip";
import PdpWhatsApp from "./UI/PdpWhatsApp";
import { shareContent } from "./UI/ShareSheet";
import { startOffer, PRICE_RISE, requestExtension } from "@/lib/offerTimer";
import { daysFor } from "./lab/usePlace";
import { ETA_WORDS } from "@/lib/deliveryEta";
import PincodeBox from "./PincodeBox";
import useInBrowser from "@/lib/useInBrowser";
import DeliveryEtaStripe from "./DeliveryEtaStripe";
import { BASE_FREE_BOOKMARKS } from "@/utils/orderRewards";
import {
  FREE_DELIVERY_MIN,
  SITE,
  slugify,
  titleCase,
  authorPath,
  seoNameOf,
  discountOf,
  ratingOf,
  faqsOf,
  relatedOf,
  moreByAuthor,
  companionOf,
  offerEndFor,
} from "@/lib/bookSeo";

const NO_ITEMS = [];
const WA_NUMBER = "917710892108";

function Stars({ value, size = 14 }) {
  return (
    <span className="bp-stars" aria-hidden="true">
      {[1, 2, 3, 4, 5].map((s) => (
        <Star
          key={s}
          size={size}
          fill={s <= Math.round(value) ? "currentColor" : "none"}
          strokeWidth={1.8}
        />
      ))}
    </span>
  );
}

// The cover on a soft stage. Falls back to the designed cover when the image
// is missing or fails.
function Cover({ book, alt }) {
  const [err, setErr] = useState(false);
  const [wide, setWide] = useState(false); // square photos are sized by width
  if (!book.image || err) {
    return (
      <div className="book-cover-fallback bp-cover-none" style={coverFallbackVars(book.name)} aria-label={book.name}>
        <span className="bcf-brand">THE BOOKX</span>
        <span className="bcf-rule" />
        <span className="bcf-title">{book.name}</span>
        {book.author && <span className="bcf-author">{book.author}</span>}
      </div>
    );
  }
  return (
    <Image
      src={book.image}
      alt={alt}
      width={360}
      height={540}
      preload
      loading="eager"
      fetchPriority="high"
      sizes="(max-width: 767px) 62vw, 360px"
      className={`bp-cover${wide ? " wide" : ""}`}
      onLoad={(e) => setWide(e.currentTarget.naturalWidth > e.currentTarget.naturalHeight * 0.85)}
      onError={() => setErr(true)}
    />
  );
}

// "Frequently bought together": this book + one companion, both ticked by
// default. Ticking changes the total live; the bundle total, savings and
// free-delivery unlock are spelled out next to one clear button.
function FrequentlyBought({ book, companion, cart, onAdd }) {
  const [pick, setPick] = useState({ main: true, comp: true });
  if (!companion || companion.stock === 0) return null;

  const items = [
    { key: "main", b: book, tag: "This book" },
    { key: "comp", b: companion },
  ];
  const chosen = items.filter((i) => pick[i.key]);
  const total = chosen.reduce((n, i) => n + i.b.discountedPrice, 0);
  const mrp = chosen.reduce((n, i) => n + (i.b.originalPrice || i.b.discountedPrice), 0);
  const save = mrp - total;
  const hasRupee = chosen.some((i) => i.b.discountedPrice === 1);
  const freeAt = hasRupee ? 399 : FREE_DELIVERY_MIN;
  const unlocksFree = chosen.length === 2 && total >= freeAt;
  const inBag = (id) => cart.some((c) => c.id === id);
  const allInBag = chosen.length > 0 && chosen.every((i) => inBag(i.b.id));
  const toggle = (k) => setPick((p) => ({ ...p, [k]: !p[k] }));

  return (
    <section className="bp-sec bp-pair" aria-labelledby="pdp-fbt-h">
      <h2 id="pdp-fbt-h">Frequently bought together</h2>
      <div className="bp-pair-in">
        <div className="bp-pair-books">
          {items.map((it, i) => {
            const on = pick[it.key];
            return (
              <Fragment key={it.key}>
                {i > 0 && <Plus className="bp-pair-plus" size={26} strokeWidth={2.6} aria-hidden="true" />}
                <button
                  type="button"
                  className={`bp-pair-book${on ? " on" : ""}`}
                  role="checkbox"
                  aria-checked={on}
                  aria-label={`${on ? "Remove" : "Include"} ${it.b.name}, ₹${it.b.discountedPrice}`}
                  onClick={() => toggle(it.key)}
                  data-no-busy
                >
                  <span className="bp-pair-pic">
                    <BookCoverImg src={it.b.image} name={it.b.name} author={it.b.author} className="bp-pair-img" />
                    <i aria-hidden="true">{on && <Check size={17} strokeWidth={3.4} />}</i>
                  </span>
                  <b>{it.b.name}</b>
                  <small>
                    {it.tag || "Goes well with it"} · ₹{it.b.discountedPrice}
                  </small>
                </button>
              </Fragment>
            );
          })}
        </div>

        <div className="bp-pair-buy">
          <p>
            {chosen.length === 2 ? "Both for" : chosen.length ? "Total" : "Pick a book"}
            {chosen.length > 0 && <b>₹{total}</b>}
            {save > 0 && <s>₹{mrp}</s>}
          </p>
          {save > 0 && (
            <p className="bp-pair-save">
              You save ₹{save}
              {unlocksFree && " and delivery is free"}
            </p>
          )}
          {allInBag ? (
            <Link href="/bag" className="bp-btn bp-btn-dark">
              In bag <ChevronRight size={18} />
            </Link>
          ) : (
            <button
              type="button"
              className="bp-btn bp-btn-main"
              disabled={chosen.length === 0}
              onClick={() => onAdd(chosen.filter((i) => !inBag(i.b.id)).map((i) => i.b))}
            >
              <ShoppingCart size={19} />
              {chosen.length === 2 ? "Add both" : "Add to bag"}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}

// "Offer price ends in 01h 58m 16s, then ₹149" + "Extend offer for me".
// Counts down to this device's real end (from the Timers sheet). "Extend"
// appears only after it ends, next to an "Offer ended · discount over" note.
function OfferTimer({ endsAt, after = null, compact = false }) {
  const [left, setLeft] = useState(null);
  useEffect(() => {
    const tick = () => setLeft(Math.max(0, endsAt - Date.now()));
    const t0 = setTimeout(tick, 0);
    const id = setInterval(tick, 1000);
    return () => {
      clearTimeout(t0);
      clearInterval(id);
    };
  }, [endsAt]);
  if (left === null) return null;
  // Ended: show that the discount is over and only now offer "Extend".
  if (left <= 0) {
    if (!after) return null;
    return (
      <div className={`bp-ot ended${compact ? " compact" : ""}`} role="status">
        <p className="bp-ot-main">
          <Clock size={13} className="bp-ot-ic" aria-hidden="true" />
          <span>Offer ended</span>
          <b className="bp-ot-time bp-ot-over" aria-hidden="true">00:00:00</b>
          <span className="bp-ot-then">· discount over</span>
          <button type="button" className="bp-ot-link" onClick={requestExtension} data-no-busy>
            Extend offer
          </button>
        </p>
      </div>
    );
  }
  const s = Math.floor(left / 1000);
  const d = Math.floor(s / 86400);
  const parts = [
    ...(d ? [[d, "d"]] : []),
    [Math.floor((s % 86400) / 3600), "h"],
    [Math.floor((s % 3600) / 60), "m"],
    [s % 60, "s"],
  ];
  const hms = parts.map(([v]) => String(v).padStart(2, "0")).join(":");
  return (
    <div className={`bp-ot${compact ? " compact" : ""}`} role="timer" aria-live="off">
      <p className="bp-ot-main">
        <Clock size={13} className="bp-ot-ic" aria-hidden="true" />
        <span>Offer ends</span>
        <b className="bp-ot-time" aria-label={`in ${hms}`}>
          {/* Each digit re-mounts when it changes, so it slides in; colons stay put. */}
          {hms.split("").map((ch, i) =>
            ch === ":" ? (
              <span key={`c${i}`} className="bp-ot-colon" aria-hidden="true">:</span>
            ) : (
              <span key={`${i}-${ch}`} className="bp-ot-dig" aria-hidden="true">
                {ch}
              </span>
            ),
          )}
        </b>
        {after && <span className="bp-ot-then">· then ₹{after}</span>}
      </p>
    </div>
  );
}

function ReviewsSummary({ rating, count, dist }) {
  return (
    <div className="bp-rate">
      <div className="bp-rate-score">
        <b>{Number(rating).toFixed(1)}</b>
        <span>
          <Stars value={rating} size={24} />
          {count.toLocaleString("en-IN")} ratings
        </span>
      </div>
      <div className="bp-rate-bars">
        {[5, 4, 3, 2, 1].map((star) => {
          const pct = count ? ((dist[star] || 0) / count) * 100 : 0;
          return (
            <div key={star}>
              <span>{star}★</span>
              <i>
                <i style={{ width: `${pct}%` }} />
              </i>
              <span>{Math.round(pct)}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Delivery estimate from the pincode the shopper saved in the delivery stripe.
function useDeliveryPin() {
  const [pin, setPin] = useState({ code: "", city: "" });
  useEffect(() => {
    const read = () => {
      try {
        const code = String(localStorage.getItem("delivery_pincode") || "").replace(/\D/g, "");
        setPin(code.length === 6 ? { code, city: localStorage.getItem("delivery_city") || "", state: localStorage.getItem("delivery_state") || "" } : { code: "", city: "" });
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
  return pin;
}

export default function BookDetailsModal({ book: bookProp }) {
  // Use the shared client copy of this book (the server prop is a serialized
  // snapshot), so the device's post-offer price applies here too.
  const shared = books.find((b) => b.id === bookProp.id);
  // The browser catalogue ships without long descriptions (server-only, see
  // utils/book.js), so take it from the server-rendered prop.
  if (shared && shared.description === undefined && bookProp.description) {
    shared.description = bookProp.description;
  }
  const book = shared || bookProp;
  const {
    cart: savedCart,
    addToCart,
    decreaseQty,
    toggleWishlist,
    wishlist: savedWishlist,
    addQuickRead,
    removeQuickRead,
    isInQrCart,
  } = useStore();
  // The saved bag and wishlist are only known in the browser, so the first
  // paint matches the server's page.
  const inBrowser = useInBrowser();
  const cart = inBrowser ? savedCart : NO_ITEMS;
  const wishlist = inBrowser ? savedWishlist : NO_ITEMS;
  const inWishlist = wishlist.includes(book.id);
  const router = useRouter();
  const pin = useDeliveryPin();

  const heroRef = useRef(null);
  // Phones: the buying bar is always there, so the buttons under the price are
  // left out. The floating heart / share wait until those on the cover are gone.
  const [atTop, setAtTop] = useState(true);
  useEffect(() => {
    const acts = document.querySelector(".bp-acts");
    if (!acts) return;
    const io = new IntersectionObserver(([e]) => setAtTop(e.isIntersecting));
    io.observe(acts);
    return () => io.disconnect();
  }, []);
  const [pastHero, setPastHero] = useState(false);
  const [showQR, setShowQR] = useState(false);
  const [descOpen, setDescOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("about");

  // Mark the tab of the section being read (a tapped tab keeps it while the page moves).
  const tapped = useRef(0);
  useEffect(() => {
    let frame = 0;
    const mark = () => {
      frame = 0;
      if (tapped.current) return;
      const tops = ["about", "details", "reviews", "faq"]
        .map((id) => ({ id, top: document.getElementById(id)?.getBoundingClientRect().top ?? Infinity }))
        .filter((x) => x.top < 240);
      const at = tops[tops.length - 1];
      if (!at) return setActiveTab("about");
      // Two sections can sit side by side: keep the one that was picked.
      const level = tops.filter((x) => at.top - x.top < 8);
      setActiveTab((now) => (level.some((x) => x.id === now) ? now : level[0].id));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(mark);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      cancelAnimationFrame(frame);
    };
  }, []);
  // The navbar hides on the way down and returns on the way up, so the heading
  // stops lower when jumping up.
  const jumpTo = (id) => {
    const el = document.getElementById(id);
    if (el) {
      const nav = el.getBoundingClientRect().top < 0 ? document.querySelector("header.ln")?.offsetHeight || 0 : 0;
      el.style.scrollMarginTop = `${nav + (id === "reviews" ? 50 : 84)}px`;
    }
    clearTimeout(tapped.current);
    tapped.current = setTimeout(() => (tapped.current = 0), 1500);
    setActiveTab(id);
  };
  const bookHasQuickRead = hasQuickRead(book.id);

  const qtyInCart = cart.find((i) => i.id === book.id)?.qty || 0;
  const canonicalUrl = `${SITE}/books/${slugify(book.name)}`;
  const { seoName } = seoNameOf(book);
  const { price, mrp, save, pct } = discountOf(book);
  const cat = book.catalogue?.[0];
  const isBestseller = book.catalogue?.includes("bestseller");

  const isOneRupee = price === 1;
  const hasOneRupeeInCart = cart.some(
    (i) => books.find((x) => x.id === i.id)?.discountedPrice === 1,
  );
  const isOneRupeeLimitReached = isOneRupee && hasOneRupeeInCart;
  const isOutOfStock = book.stock === 0;
  const isAddDisabled = isOneRupeeLimitReached || isOutOfStock;
  const lowStock = !isOutOfStock && book.stock > 0 && book.stock < 10;

  const { reviews, real: hasRealReviews, rating, count: reviewCount } = ratingOf(book);
  const faqs = useMemo(() => faqsOf(book), [book]);
  const relatedBooks = useMemo(() => relatedOf(book), [book]);
  const byAuthor = useMemo(() => moreByAuthor(book), [book]);
  const companion = useMemo(() => companionOf(book, relatedBooks), [book, relatedBooks]);
  const allCategories = useMemo(
    () => [...new Set(books.flatMap((b) => b.catalogue || []))].slice(0, 18),
    [],
  );
  const readLinks = (book.links || []).filter(
    (l) =>
      l && l.url && l.title &&
      l.url.replace(/^https?:\/\/(www\.)?thebookx\.in/, "").replace(/\/$/, "") !== `/books/${slugify(book.name)}`,
  );

  // Star spread: real per-star counts scaled to the total, or a typical
  // 5-heavy spread when the title has no stored reviews.
  const reviewDist = useMemo(() => {
    const d = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    if (hasRealReviews) {
      reviews.forEach((r) => {
        d[Math.max(1, Math.min(5, Math.round(r.rating)))] += 1;
      });
      const n = reviews.length;
      if (reviewCount > n) {
        let assigned = 0;
        [5, 4, 3, 2].forEach((s) => {
          d[s] = Math.round((d[s] / n) * reviewCount);
          assigned += d[s];
        });
        d[1] = Math.max(0, reviewCount - assigned);
      }
      return d;
    }
    d[5] = Math.round(reviewCount * 0.8);
    d[4] = Math.round(reviewCount * 0.14);
    d[3] = Math.round(reviewCount * 0.04);
    d[2] = Math.round(reviewCount * 0.01);
    d[1] = Math.max(0, reviewCount - (d[5] + d[4] + d[3] + d[2]));
    return d;
  }, [hasRealReviews, reviews, reviewCount]);

  // Device offer: starts on the first book-page visit, lasts 2 hours. A real
  // site-wide sale end (SALE_ENDS_AT / book.offerEndsAt) is used if one is set.
  const [deviceEnd, setDeviceEnd] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => {
      const s = startOffer(book);
      setDeviceEnd(s.started && !s.expired ? s.endsAt : 0);
    }, 0);
    return () => clearTimeout(t);
  }, [book]);
  const offerEnd = offerEndFor(book) || deviceEnd || null;
  const priceAfter = deviceEnd && price > 1 ? Math.min(price + PRICE_RISE, mrp || Infinity) : null;
  const place = daysFor({ pincode: pin.code, city: pin.city, state: pin.state });
  const freeDelivery = price >= FREE_DELIVERY_MIN;

  // Bundle add: skips a second ₹1 book (one per order) and anything out of stock.
  const handleAddBundle = (list) => {
    let rupeeTaken = hasOneRupeeInCart;
    const added = [];
    list.forEach((b) => {
      if (b.stock === 0) return;
      if (b.discountedPrice === 1) {
        if (rupeeTaken) return;
        rupeeTaken = true;
      }
      addToCart(b.id, "detail");
      added.push(b);
    });
    if (!added.length) {
      showToast("These books can't be added right now", "info");
      return;
    }
    showToast(
      added.length > 1 ? `${added.length} books added to your bag` : added[0].name,
      "success",
      { title: "Added to your bag", icon: "cart" },
    );
  };

  useEffect(() => {
    if (!heroRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => setPastHero(!entry.isIntersecting),
      { threshold: 0, rootMargin: "-60px 0px 0px 0px" },
    );
    observer.observe(heroRef.current);
    return () => observer.disconnect();
  }, []);

  const handleWishlist = () => {
    toggleWishlist(book.id);
    showToast(inWishlist ? "Removed from wishlist" : "Added to wishlist", "success");
  };

  const guardAdd = () => {
    if (isOneRupeeLimitReached) {
      showToast("Just one ₹1 book per order 😊 Remove the one in your bag to pick this instead.", "info");
      return false;
    }
    if (isOutOfStock) {
      showToast("This book is currently out of stock", "warning");
      return false;
    }
    return true;
  };

  const handleAddToCart = () => {
    if (!guardAdd()) return;
    addToCart(book.id, "detail");
    showToast(book.name, "success", { title: "Added to your bag", icon: "cart" });
  };

  // Buy now → ask quantity + add-ons, then check out ONLY this book (the rest
  // of the bag stays untouched). See BuyNowSheet.
  const [buyNowOpen, setBuyNowOpen] = useState(false);
  const handleBuyNow = () => {
    if (isOutOfStock) {
      showToast("This book is currently out of stock", "warning");
      return;
    }
    setBuyNowOpen(true);
  };

  const handleShare = async (e) => {
    e?.preventDefault?.();
    e?.stopPropagation?.();
    const shareData = {
      title: book.name,
      text: `Check out "${book.name}"${book.author ? ` by ${book.author}` : ""} at TheBookX!`,
      url: canonicalUrl,
    };
    await shareContent(shareData);
  };

  useEffect(() => {
    if (typeof window !== "undefined" && window.gtag) {
      window.gtag("event", "view_item", {
        currency: "INR",
        value: book.discountedPrice,
        items: [
          {
            item_id: book.id,
            item_name: book.name,
            price: book.discountedPrice,
            item_category: book.catalogue?.[0] || "books",
          },
        ],
      });
    }
  }, [book]);

  const notifyHref = `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(
    `Hi TheBookX, please make "${book.name}"${
      book.author ? ` by ${book.author}` : ""
    } available and notify me when it's back in stock.`,
  )}`;

  const heart = (size) => (
    <Heart
      size={size}
      fill={inWishlist ? "var(--danger)" : "none"}
      color={inWishlist ? "var(--danger)" : "currentColor"}
    />
  );

  // Main buttons (phones use the bar at the bottom).
  const buttons = isOutOfStock ? (
    <a
      href={notifyHref}
      target="_blank"
      rel="noopener noreferrer"
      className="bp-btn bp-btn-dark"
      aria-label={`Notify me when ${book.name} is back in stock`}
    >
      <Bell size={19} /> Notify me when it&apos;s back
    </a>
  ) : qtyInCart > 0 ? (
    <>
      <div className="bp-step">
        <button type="button" onClick={() => decreaseQty(book.id)} aria-label="Decrease quantity">
          <Minus size={18} />
        </button>
        <span>{qtyInCart} in bag</span>
        <button
          type="button"
          onClick={() => addToCart(book.id, "detail")}
          aria-label="Increase quantity"
          disabled={isAddDisabled}
        >
          <Plus size={18} />
        </button>
      </div>
      <Link href="/bag" className="bp-btn bp-btn-main">
        Go to bag <ChevronRight size={18} />
      </Link>
    </>
  ) : (
    <>
      <LoadingButton
        className="bp-btn bp-btn-soft"
        onClick={handleAddToCart}
        aria-disabled={isAddDisabled}
        icon={<ShoppingCart size={19} />}
      >
        Add to cart
      </LoadingButton>
      <button type="button" className="bp-btn bp-btn-main" onClick={handleBuyNow}>
        <Zap size={18} /> Buy now
      </button>
    </>
  );

  const facts = [book.size, book.pages && `${book.pages} pages`, book.language].filter(Boolean);

  return (
    <>
      <Navbar />

      <main className="bp book-theme">
        <nav className="bp-crumbs" aria-label="Breadcrumb">
          <Link href="/">Home</Link>
          <ChevronRight size={15} aria-hidden="true" />
          <Link href="/books">Books</Link>
          {cat && (
            <>
              <ChevronRight size={15} aria-hidden="true" />
              <Link href={`/category/${cat}`}>{titleCase(cat)}</Link>
            </>
          )}
          <ChevronRight size={15} aria-hidden="true" />
          <span aria-current="page">{book.name}</span>
        </nav>

        {/* ===== Stripe 1: the book, and buying it ===== */}
        <section ref={heroRef} className="bp-hero">
          <div className="bp-shelf">
            <div className="bp-stand">
              <Cover
                book={book}
                alt={`${book.name}${book.author ? ` by ${book.author}` : ""} book cover`}
              />
              {isOneRupee && !isOutOfStock && <span className="bp-flag">Just ₹1</span>}
              {isOutOfStock && <span className="bp-flag dark">Out of stock</span>}
              <div className="bp-acts">
                <button
                  type="button"
                  onClick={handleWishlist}
                  aria-label={inWishlist ? "Remove from wishlist" : "Add to wishlist"}
                >
                  {heart(21)}
                </button>
                <button type="button" onClick={handleShare} aria-label="Share book">
                  <Share2 size={20} />
                </button>
              </div>
            </div>
            <p className="bp-facts">
              {(facts.length ? facts : ["New copy"]).map((f) => (
                <span key={f}>{f}</span>
              ))}
            </p>
          </div>

          <div className="bp-info">
            {(cat || isBestseller) && (
              <p className="bp-kind">
                {cat && <Link href={`/category/${cat}`}>{titleCase(cat)}</Link>}
                {isBestseller && <b>Bestseller</b>}
              </p>
            )}
            <h1>{seoName}</h1>
            <div className="bp-by">
              {book.author && (
                <span>
                  by <Link href={authorPath(book)}>{book.author}</Link>
                </span>
              )}
              <a href="#reviews" className="bp-stars-link" aria-label={`Rated ${rating} out of 5, ${reviewCount} ratings`}>
                <Stars value={rating} size={18} />
                <b>{Number(rating).toFixed(1)}</b>
                <span>({reviewCount.toLocaleString("en-IN")})</span>
              </a>
            </div>

            <div className="bp-price">
              <b>₹{price}</b>
              {pct > 0 && (
                <>
                  <s>₹{mrp}</s>
                  <em>{pct}% off</em>
                </>
              )}
              <small>incl. of all taxes</small>
            </div>
            {offerEnd && <OfferTimer endsAt={offerEnd} after={priceAfter} />}

            <div className="bp-ctas">{buttons}</div>

            {!isOutOfStock && (
              <div className="bp-when">
                <p className={lowStock ? "low" : ""}>
                  {lowStock ? `Only ${book.stock} left in stock` : "In stock, ships within a day"}
                </p>
                <DeliveryEtaStripe className="bp-eta" />
                <PincodeBox pin={pin.code} city={pin.city} />
              </div>
            )}

            <ul className="bp-with">
              <li>
                <Check size={18} strokeWidth={3} aria-hidden="true" />
                <span>
                  <b>Free</b> bookmark
                </span>
              </li>
              <li>
                <Check size={18} strokeWidth={3} aria-hidden="true" />
                <span>Genuine new copy</span>
              </li>
              <li>
                <Check size={18} strokeWidth={3} aria-hidden="true" />
                <span>Protective packing</span>
              </li>
            </ul>
          </div>
        </section>

        {/* ===== Stripe 2: delivery and payment promises ===== */}
        <section className="bp-promise" aria-label="Delivery and payment">
          <ul>
            <li>
              {place.local ? <Zap size={24} aria-hidden="true" /> : <Truck size={24} aria-hidden="true" />}
              <span>
                {pin.code ? (
                  <>
                    <b>{place.std}</b>
                    <small>to {pin.city || pin.code}</small>
                  </>
                ) : (
                  <>
                    <b>{place.std}</b>
                    <small>some places 4–12 days</small>
                  </>
                )}
              </span>
            </li>
            <li>
              <Package size={24} aria-hidden="true" />
              <span>
                <b>Free delivery</b>
                <small>{freeDelivery ? "on this book" : `above ₹${FREE_DELIVERY_MIN}. Add ₹${FREE_DELIVERY_MIN - price} more`}</small>
              </span>
            </li>
            <li>
              <Wallet size={24} aria-hidden="true" />
              <span>
                <b>UPI or cash</b>
                <small>pay now or on delivery</small>
              </span>
            </li>
            <li>
              <RotateCcw size={24} aria-hidden="true" />
              <span>
                <b>7-day</b>
                <small>replacement if damaged or wrong</small>
              </span>
            </li>
          </ul>
        </section>

        {/* Section shortcuts; on wide screens the price and button join once the top has scrolled away */}
        <div className={`bp-jump${pastHero ? " past" : ""}`}>
          <nav aria-label="On this page">
            {[
              ["about", "About"],
              ["details", "Details"],
              ["reviews", "Reviews"],
              ["faq", "FAQ"],
            ].map(([id, label]) => (
              <a
                key={id}
                href={`#${id}`}
                aria-current={activeTab === id ? "true" : undefined}
                onClick={() => jumpTo(id)}
              >
                <span>{label}</span>
              </a>
            ))}
          </nav>
          {pastHero && (
            <div className="bp-mini">
              <span>{book.name}</span>
              <b>₹{price}</b>
              {isOutOfStock ? (
                <a href={notifyHref} target="_blank" rel="noopener noreferrer" className="bp-btn bp-btn-dark">
                  Notify me
                </a>
              ) : qtyInCart > 0 ? (
                <Link href="/bag" className="bp-btn bp-btn-dark">
                  Go to bag
                </Link>
              ) : (
                <button type="button" className="bp-btn bp-btn-main" onClick={handleAddToCart} aria-disabled={isAddDisabled}>
                  Add to cart
                </button>
              )}
            </div>
          )}
        </div>

        <FrequentlyBought book={book} companion={companion} cart={cart} onAdd={handleAddBundle} />

        <PdpCombos book={book} />

        {/* QuickReads add-on — temporarily hidden. Change `false &&` back
            to `bookHasQuickRead &&` to re-enable. */}
        {false && bookHasQuickRead && (
          <div className={`bd-qr-addon${isInQrCart(book.id) ? " added" : ""}`}>
            <span className="bd-qr-addon-ic">
              <Zap size={16} />
            </span>
            <div className="bd-qr-addon-copy">
              <span className="bd-qr-addon-title">Add QuickReads to your order</span>
              <span className="bd-qr-addon-sub">
                {quickReadFrameCount(book.id)} key insights · unlocks instantly · billed together
              </span>
            </div>
            <div className="bd-qr-addon-right">
              <span className="bd-qr-addon-price">+₹{QUICKREAD_PRICE}</span>
              <div className="bd-qr-addon-actions">
                <button type="button" className="bd-qr-addon-read" onClick={() => setShowQR(true)}>
                  <BookOpen size={14} /> Read
                </button>
                <button
                  type="button"
                  className={`bd-qr-addon-btn${isInQrCart(book.id) ? " on" : ""}`}
                  onClick={() => (isInQrCart(book.id) ? removeQuickRead(book.id) : addQuickRead(book.id))}
                >
                  {isInQrCart(book.id) ? <><Check size={14} /> Added</> : <><Plus size={14} /> Add</>}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ₹1 (price-drop) book → nudge the one bestseller that unlocks it */}
        {isOneRupee && !isOutOfStock && (
          <OneRupeeUnlock
            source="pdp"
            className="bp-sec"
            sub={
              (hasOneRupeeInCart ? "It's in your bag — " : "") +
              "₹1 books ship with orders of ₹199+. Pick one, we add it in a tap."
            }
          />
        )}

        {/* ===== About ===== */}
        <div className="bp-sec bp-two">
        <section id="about" aria-labelledby="pdp-about-h">
          <h2 id="pdp-about-h">
            About {book.name}
          </h2>
          <div className={`bp-desc${descOpen ? " open" : ""}`}>
            <p>{book.description}</p>
          </div>
          {String(book.description || "").length > 260 && (
            <button type="button" className="bp-more" onClick={() => setDescOpen((v) => !v)} data-no-busy>
              {descOpen ? "Show less" : "Read more"}
              <ChevronDown size={15} className={descOpen ? "up" : ""} />
            </button>
          )}
          {readLinks.length > 0 && (
            <div className="bp-reads">
              <div className="bp-reads-head">
                <h3>Read more about this book</h3>
                {book.mediumUrl && (
                  <a href={book.mediumUrl} target="_blank" rel="noopener" className="bp-link">
                    All articles <ArrowUpRight size={13} />
                  </a>
                )}
              </div>
              <ul className="bp-reads-list">
                {readLinks.map((l) => {
                  const internal = /(^\/|thebookx\.in)/.test(l.url);
                  const Ic = internal ? BookOpen : Newspaper;
                  return (
                    <li key={l.url}>
                      <a
                        href={internal ? l.url.replace(/^https?:\/\/(www\.)?thebookx\.in/, "") || "/" : l.url}
                        {...(internal ? {} : { target: "_blank", rel: "noopener" })}
                      >
                        <Ic size={18} aria-hidden="true" />
                        <span>
                          <b>{l.title}</b>
                          <small>{internal ? "On TheBookX" : "Article · Medium · opens in a new tab"}</small>
                        </span>
                        {internal ? (
                          <ChevronRight size={17} aria-hidden="true" />
                        ) : (
                          <ArrowUpRight size={17} aria-hidden="true" />
                        )}
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </section>

        <section id="details" aria-labelledby="pdp-det-h">
            <h2 id="pdp-det-h">Book details</h2>
            <dl className="bp-specs">
              <div>
                <dt>Title</dt>
                <dd>{book.name}</dd>
              </div>
              {book.author && (
                <div>
                  <dt>Author</dt>
                  <dd>
                    <Link href={authorPath(book)}>{book.author}</Link>
                  </dd>
                </div>
              )}
              {book.series && (
                <div>
                  <dt>Series</dt>
                  <dd>{book.series}</dd>
                </div>
              )}
              {book.size && (
                <div>
                  <dt>Format</dt>
                  <dd>{book.size}</dd>
                </div>
              )}
              {book.pages && (
                <div>
                  <dt>Pages</dt>
                  <dd>{book.pages}</dd>
                </div>
              )}
              {book.language && (
                <div>
                  <dt>Language</dt>
                  <dd>{book.language}</dd>
                </div>
              )}
              {book.isbn && (
                <div>
                  <dt>ISBN</dt>
                  <dd>{book.isbn}</dd>
                </div>
              )}
              {book.catalogue?.length > 0 && (
                <div>
                  <dt>Categories</dt>
                  <dd>
                    {book.catalogue.map((c) => (
                      <Link key={c} href={`/category/${slugify(c)}`}>
                        {titleCase(c)}
                      </Link>
                    ))}
                  </dd>
                </div>
              )}
              <div>
                <dt>Condition</dt>
                <dd>New</dd>
              </div>
            </dl>
        </section>
        </div>

        {/* ===== Reviews ===== */}
        <section className="bp-sec bp-tint" id="reviews" aria-labelledby="pdp-rev-h">
          <div className="bp-head">
            <h2 id="pdp-rev-h">Ratings &amp; reviews</h2>
            {!hasRealReviews && (
              <Link href={`/review?bk=${book.id}`} className="bp-link">
                <MessageSquare size={14} /> Write a review
              </Link>
            )}
          </div>
          <div className="bp-revs">
          <ReviewsSummary rating={rating} count={reviewCount} dist={reviewDist} />
          <div className="bp-revs-list">
            {hasRealReviews ? (
              <BookReviews bookId={book.id} bookName={book.name} authorName={book.author} />
            ) : (
              <>
                <p>
                  No reader reviews for this title yet. Here&apos;s what customers say about shopping with TheBookX:
                </p>
                <StoreReviews />
              </>
            )}
          </div>
          </div>
        </section>

        {/* ===== FAQ ===== */}
        <div className="bp-sec bp-two bp-two-even">
        <section id="faq" aria-labelledby="pdp-faq-h">
          <h2 id="pdp-faq-h">Questions about {book.name}</h2>
          <div className="bp-faq">
            {faqs.map((f, i) => (
              <details key={f.q} open={i === 0}>
                <summary>
                  <h3>{f.q}</h3>
                  <ChevronDown size={17} aria-hidden="true" />
                </summary>
                <p>{f.a}</p>
              </details>
            ))}
          </div>
          <p className="bp-ask">
            Still have a question?{" "}
            <a
              href={`https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(`Hi TheBookX, I have a question about "${book.name}".`)}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Ask us on WhatsApp
            </a>
          </p>
        </section>
          <div>
            <h2>Delivery &amp; returns</h2>
            <ul className="bp-policy">
              <li>
                <Truck size={23} />
                <span>
                  <b>Ships within a day</b>
                  {ETA_WORDS.short}.
                </span>
              </li>
              <li>
                <Package size={23} />
                <span>
                  <b>Free delivery above ₹{FREE_DELIVERY_MIN}</b>
                  Orders below ₹{FREE_DELIVERY_MIN} have a ₹69 delivery charge.
                </span>
              </li>
              <li>
                <Wallet size={23} />
                <span>
                  <b>UPI or Cash on Delivery</b>
                  Pay online, or pay at your door (a small COD fee applies).
                </span>
              </li>
              <li>
                <RotateCcw size={23} />
                <span>
                  <b>7-day replacement</b>
                  Damaged or wrong copy? Report it within 7 days of delivery for a replacement or refund.{" "}
                  <Link href="/refund">Return policy</Link>
                </span>
              </li>
            </ul>
          </div>
        </div>

        {/* ===== More by the author ===== */}
        {byAuthor.length > 0 && (
          <section className="bp-sec bp-tint bp-tint-2" aria-labelledby="pdp-auth-h">
            <div className="bp-head">
              <h2 id="pdp-auth-h">More by {book.author}</h2>
              <Link href={authorPath(book)} className="bp-link">
                See all <ChevronRight size={14} />
              </Link>
            </div>
            <div className="bp-row">
              {byAuthor.map((b) => (
                <BookCard key={b.id} book={b} />
              ))}
            </div>
          </section>
        )}

        {/* ===== Similar books ===== */}
        <section className="bp-sec bp-like">
          <YouMayLike
            title={`Books like ${book.name}`}
            subtitle={cat ? `More ${titleCase(cat).toLowerCase()} picks readers love` : "Picked for you"}
            items={relatedBooks}
            initialCount={6}
            step={6}
            slugify={slugify}
            renderItem={(b) => <BookCard key={b.id} book={b} />}
          />
        </section>

        {/* ===== Browse ===== */}
        <section className="bp-sec" aria-labelledby="pdp-browse-h">
          <h2 id="pdp-browse-h">Browse more categories</h2>
          <div className="bp-chips">
            {allCategories.map((c) => (
              <Link key={c} href={`/category/${slugify(c)}`} className={book.catalogue?.includes(c) ? "on" : ""}>
                {titleCase(c)}
              </Link>
            ))}
          </div>
        </section>

        {/* ===== Buying guide (readable copy for search) ===== */}
        <section className="bp-sec bp-words" aria-labelledby="pdp-seo-h">
          <h2 id="pdp-seo-h">
            Buy {book.name}
            {book.author ? ` by ${book.author}` : ""} online in India
          </h2>
          <p>
            Order <strong>{book.name}</strong>
            {book.author ? ` by ${book.author}` : ""} on TheBookX for ₹{price}
            {pct ? `, ${pct}% below the ₹${mrp} MRP` : ""}. It&apos;s a new{" "}
            {String(book.size || "paperback").toLowerCase()}
            {book.language ? ` in ${book.language}` : ""}
            {book.pages ? `, ${book.pages} pages` : ""}, shipped within a day in protective packaging.
            Pay by UPI or Cash on Delivery, get free delivery on orders above ₹{FREE_DELIVERY_MIN}, and
            add a free bookmark to every order.
          </p>
          {cat && (
            <p>
              Enjoyed it? Explore more{" "}
              <Link href={`/category/${cat}`}>{titleCase(cat).toLowerCase()} books</Link>
              {book.author && (
                <>
                  {" "}
                  or everything by <Link href={authorPath(book)}>{book.author}</Link>
                </>
              )}
              .
            </p>
          )}
        </section>

      </main>

      {/* ===== Sticky bottom bar (phones) ===== */}
      <div className={`bp-bar${atTop ? " at-top" : ""}`}>
        {/* WhatsApp "best price?" button, floating just above the bar */}
        <PdpWhatsApp
          book={book}
          price={price}
          mrp={mrp}
          liked={inWishlist}
          heart={heart(18)}
          onLike={handleWishlist}
          onShare={handleShare}
        />
        {offerEnd ? (
          <OfferTimer endsAt={offerEnd} after={priceAfter} compact />
        ) : (
          <div className="bp-bar-live">
            <LiveOrdersStrip />
          </div>
        )}
        <div className="bp-bar-in">
          <div className="bp-bar-price">
            <b>₹{price}</b>
            {pct > 0 && (
              <span>
                <s>₹{mrp}</s> <em>{pct}% off</em>
              </span>
            )}
          </div>
          {isOutOfStock ? (
            <a
              href={notifyHref}
              target="_blank"
              rel="noopener noreferrer"
              className="bp-bar-cta dark"
              aria-label={`Notify me when ${book.name} is back in stock`}
            >
              <Bell size={17} /> Notify me
            </a>
          ) : qtyInCart > 0 ? (
            <div className="bp-bar-incart">
              <div className="bp-bar-step">
                <button type="button" onClick={() => decreaseQty(book.id)} aria-label="Decrease quantity">
                  <Minus size={15} strokeWidth={2.5} />
                </button>
                <motion.span key={qtyInCart} initial={{ scale: 0.7, opacity: 0 }} animate={{ scale: 1, opacity: 1 }}>
                  {qtyInCart}
                </motion.span>
                <button
                  type="button"
                  onClick={() => addToCart(book.id, "detail")}
                  aria-label="Increase quantity"
                  disabled={isAddDisabled}
                >
                  <Plus size={15} strokeWidth={2.5} />
                </button>
              </div>
              <Link href="/bag" className="bp-bar-cta dark">
                Bag <ChevronRight size={16} />
              </Link>
            </div>
          ) : (
            <div className="bp-bar-two">
              <LoadingButton
                className="bp-bar-cta line"
                onClick={handleAddToCart}
                aria-disabled={isAddDisabled}
                icon={<ShoppingCart size={16} />}
              >
                Add to Cart
              </LoadingButton>
              <button
                type="button"
                className="bp-bar-cta"
                onClick={handleBuyNow}
                aria-disabled={isAddDisabled}
              >
                <Zap size={16} /> Buy now
              </button>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {showQR && (
          <QuickReadsReader
            book={book}
            onClose={() => setShowQR(false)}
            onUnlock={() =>
              showToast("Unlock & payment is being set up — enjoy the free insights!", "info")
            }
          />
        )}
      </AnimatePresence>

      <BuyNowSheet open={buyNowOpen} book={book} onClose={() => setBuyNowOpen(false)} />
    </>
  );
}
