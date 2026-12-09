"use client";

import { lazy, Suspense, useState, useEffect } from "react";
import { motion } from "framer-motion";
import AllBooks from "@/components/AllBooks";
import CartBar from "@/components/CartBar";
import MobileBottomNav from "@/components/MobileBottomNav";
import Navbar from "@/components/Navbar";
import PincodeModal from "@/components/UI/PincodeModal";
import CountdownTimer from "@/components/UI/CountDownTimer";
import LabelDivider from "@/components/UI/LineDivider";
import BookLoader from "@/components/UI/BookLoader";
import UnlockChip from "@/components/UI/UnlockChip";
import StoreReviews from "@/components/StoreReviews";
import OneRupeeHero from "@/components/OneRupeeHero";
import HomeHero from "@/components/HomeHero";
import HomeResumeStrip from "@/components/HomeResumeStrip";
import HomeAbout from "@/components/HomeAbout";
import QuickReadsPromo from "@/components/QuickReadsPromo";
import QuickReadsTeaser from "@/components/QuickReadsTeaser";
import InvoiceParamModal from "@/components/InvoiceParamModal";
import BundleDeals from "@/components/BundleDeals";
import CategoryBrowse from "@/components/CategoryBrowse";
import BookRail from "@/components/BookRail";
import BestsellerGrid from "@/components/BestsellerGrid";
import LiveActivity from "@/components/LiveActivity";
import HomeDock from "@/components/HomeDock";
import { BOX_SETS } from "@/utils/boxSets";
import { books as ALL_BOOKS } from "@/utils/book";
import { Sparkles, TrendingUp, Award, Tag, Baby, BookOpen, Library } from "lucide-react";
import {
  BooksSkeleton,
  BookRailSkeleton,
} from "@/components/UI/BookCardSkeleton";

// Book lists for the homepage rails (real BookCard UI, like All Books).
// The rails lazy-load: BookRail renders ~20 cards and appends more as the user
// scrolls, so passing the full filtered list here is cheap (only ~20 mount).
const RAIL_ONE_RUPEE = ALL_BOOKS.filter(
  (b) => b.discountedPrice === 1 && b.image,
);
const RAIL_TRENDING = ALL_BOOKS.filter(
  (b) =>
    b.catalogue?.includes("trending") && b.image && b.discountedPrice !== 1,
);
const RAIL_BESTSELLERS = ALL_BOOKS.filter(
  (b) =>
    b.catalogue?.includes("bestseller") && b.image && b.discountedPrice !== 1,
);
// Top sellers from GA4 (copies bought, 29 Oct – 25 Nov 2026), in rank order.
const TOP_SELLER_NAMES = [
  "Atomic Habits",
  "The Art of Clarity",
  "Can't Hurt Me",
  "The Psychology of Money (Price Drop)",
  "Haunting Adeline",
  "The Psychology of Money",
  "Thinking, Fast and Slow",
  "The Courage to Be Disliked",
  "Dog Man: A Sprinkle in Time",
  "The Midnight Library",
  "The Silent Patient",
  "The 48 Laws of Power",
  "A Little Life",
  "Zero to One",
  "Japanese Candlestick Charting Techniques",
  "The Art of Spending Money",
  "Mindset: The New Psychology of Success",
  "Never Split the Difference",
  "The Brothers Karamazov",
  "Red Flags and Rishtas",
  "The Inheritance Games",
  "Don't Believe Everything You Think",
];
const RAIL_TOP_SELLERS = TOP_SELLER_NAMES.map((n) =>
  ALL_BOOKS.find((b) => b.name === n && b.image),
).filter(Boolean);
const RAIL_FICTION = ALL_BOOKS.filter(
  (b) =>
    b.catalogue?.includes("fiction") && b.image && b.discountedPrice !== 1,
);
const RAIL_NEW_ARRIVALS = [...ALL_BOOKS]
  .slice(-50)
  .reverse()
  .filter((b) => b.image && b.discountedPrice !== 1)
  .slice(0, 24);
const RAIL_CHILDREN = ALL_BOOKS.filter(
  (b) =>
    (b.catalogue?.includes("children") ||
      b.catalogue?.includes("kids") ||
      b.catalogue?.includes("graphic-novel")) &&
    b.image,
);

// Lazy load components with named exports
const BestsellerStage = lazy(() => import("@/components/BestsellerStage"));
const RecommendationModal = lazy(
  () => import("@/components/RecommendationModal"),
);
const OffersGift = lazy(() => import("@/components/OffersGift"));
// eslint-disable-next-line no-unused-vars
import CatalogueSection from "@/components/CatalogueSection";
const ComboDeals = lazy(() => import("@/components/ComboDeals"));
// Kept for reference — the old ₹1 rail, now replaced by <OneRupeeGrid /> above.
// eslint-disable-next-line no-unused-vars
const OneRupeeDeals = lazy(() => import("@/components/OneRupeeDeals"));
const RecentlyViewed = lazy(() => import("@/components/RecentlyViewed"));
// Replaced by compact 2-row rails (NewlyAddedGrid / TrendingGrid); kept for reuse.
// eslint-disable-next-line no-unused-vars
const NewlyAddedBooks = lazy(() => import("@/components/NewlyAddedBooks"));
// eslint-disable-next-line no-unused-vars
const TrendingBooks = lazy(() => import("@/components/TrendingBooks"));
const UrgencyOffer = lazy(() => import("@/components/UrgencyOffer"));
// eslint-disable-next-line no-unused-vars
const IntroVideo = lazy(() => import("@/components/IntroVideo"));
const UnlockModal = lazy(() => import("@/components/UnlockModal"));
const InstallPWA = lazy(() => import("@/components/InstallPWA"));

// Loading component with smooth animation
const LoadingFallback = ({ delay = 0 }) => (
  <motion.div
    initial={{ opacity: 0, filter: "blur(8px)" }}
    animate={{ opacity: 1, filter: "blur(0px)" }}
    exit={{ opacity: 0, filter: "blur(8px)" }}
    transition={{ duration: 0.4, delay }}
    className="flex justify-center items-center py-12"
  >
    <BookLoader />
  </motion.div>
);

// Wrapper component for smooth appearance
const SmoothAppear = ({ children, delay = 0, className = "" }) => (
  <motion.div
    initial={{ opacity: 0, y: 20, filter: "blur(10px)" }}
    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
    exit={{ opacity: 0, y: -20, filter: "blur(10px)" }}
    transition={{ duration: 0.5, delay, ease: "easeOut" }}
    className={className}
  >
    {children}
  </motion.div>
);

// Intersection Observer wrapper for scroll-triggered loading.
// `fallback` is shown before the section scrolls into view, so the heading is
// present immediately and the books lazy-load behind a skeleton (no blank pop).
const LazySection = ({ children, threshold = 0.1, fallback = null }) => {
  const [isVisible, setIsVisible] = useState(false);
  const [ref, setRef] = useState(null);

  useEffect(() => {
    if (!ref) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      // Swap the skeleton for the real rail ~1 screen before it scrolls into
      // view, so any height difference happens off-screen (no layout shift).
      { threshold: 0, rootMargin: "0px 0px 900px 0px" },
    );

    observer.observe(ref);
    return () => observer.disconnect();
  }, [ref, threshold]);

  return <div ref={setRef}>{isVisible ? children : fallback}</div>;
};

// Homepage book rail that shows its real heading immediately and skeleton-loads
// the books until it scrolls into view.
const RailBlock = (props) => (
  <div id={`hs-${props.id}`} className="hs-anchor">
  <LazySection
    threshold={0.05}
    fallback={
      <BookRailSkeleton
        id={props.id}
        icon={props.icon}
        badge={props.badge}
        title={props.title}
        subtitle={props.subtitle}
      />
    }
  >
    <SmoothAppear delay={0.1}>
      <BookRail {...props} />
    </SmoothAppear>
  </LazySection>
  </div>
);

export default function HomePage() {
  // Rendered on the server too, so the hero shows before the JavaScript loads.
  const handleOpenUnlockModal = () => {
    // Function to open the unlock modal
    // This should trigger the unlock modal to appear
    setIsUnlockModalOpen(true); // or however you control the unlock modal
  };

  return (
    <>
      {/* Shared invoice — opens the printed receipt when arriving via
          thebookx.in?orderID=… (no scratch card). */}
      <InvoiceParamModal />

      {/* Intro splash video temporarily disabled. */}
      {/* <IntroVideo /> */}

      <Navbar />

      {/* Returning shoppers: bag total + next reward, or their recent order. */}
      <HomeResumeStrip />

      {/* Static hero, provides the visible H1 + value prop above the carousel. */}
      <div id="hs-top" className="hs-anchor">
        <HomeHero />
      </div>

      {/* Reader photos now live inside the hero ("Readers loving TheBookX"). */}

      {/* Best sellers (from real purchases) right under the hero —
          compact 2-row scrolling cards. */}
      <div id="hs-rail-top-sellers" className="hs-anchor">
        <BestsellerGrid
          list={RAIL_TOP_SELLERS}
          badge="BEST SELLERS"
          title="Our best-selling books"
          subtitle="What readers actually bought most this month."
          headingId="top-sellers-heading"
        />
      </div>

      {/* Readers loving TheBookX — photos, live orders + join the community */}
      <div className="home-la-wrap hero-night">
        <LiveActivity />
      </div>

      {/* Who we are — short About us (desktop only; hidden on phones). */}
      <div id="hs-about" className="hs-anchor hs-about-desktop">
        <HomeAbout />
      </div>

      {/* Shop by category — one swipeable row right under the hero. */}
      <div id="hs-categories" className="hs-anchor">
        <CatalogueSection />
      </div>

      {/* Then: trending, the ₹1 store, and everything else below. */}
      <RailBlock
        id="rail-trending"
        icon={TrendingUp}
        badge="TRENDING NOW"
        title="What everyone's reading"
        subtitle="Loved by readers this week — grab yours before they're gone."
        books={RAIL_TRENDING}
      />

      <RailBlock
        id="rail-rupee"
        icon={Tag}
        badge="JUST ₹1"
        title="Bestselling books from just ₹1"
        subtitle="Hand-picked reads at an unbeatable price — one ₹1 book per order."
        pill="Lowest price"
        books={RAIL_ONE_RUPEE}
      />

      {/* Combo offers — right under the ₹1 bestsellers. */}
      <div id="hs-combos" className="hs-anchor">
        <Suspense fallback={null}>
          <ComboDeals />
        </Suspense>
      </div>

      {/* Box sets / series sets — right under the combos. */}
      <RailBlock
        id="rail-book-sets"
        icon={Library}
        badge="BOOK SETS"
        title="Complete book sets & box sets"
        subtitle="Whole series in one box — Tintin, Asterix, Harry Potter, ACOTAR, manga and more."
        viewAllHref="/book-sets"
        viewAllLabel={`View all ${BOX_SETS.length} sets`}
        books={BOX_SETS}
      />



      {/* Compact 2-row ₹1 books rail — above the review gallery. */}
      {/* <OneRupeeGrid /> */}

      {/* Share & earn now lives as a compact CTA in the navbar (ReviewRewardModal),
          opening the full flow in a slide-up modal. */}

      {/* Frequently-bought-together 3D duo bundles — right below the ₹1 store. */}
      {/* <BundleDeals /> */}

      {/* Compact 2-row trending rail — shows discounted price + savings. */}
      {/* <TrendingGrid /> */}

      {/* Compact 2-row newly-added rail. */}
      {/* <NewlyAddedGrid /> */}

      {/* Category tabs → 2-column book grid with a switch loader. */}
      {/* <CategoryBrowse /> */}

      <PincodeModal />

      {/* <UnlockModal /> */}
      {/* Small QuickReads teaser right below the reviews / write-a-review CTA */}
      <div id="hs-quickreads" className="hs-anchor">
        <QuickReadsTeaser />
      </div>

      {/* Floating ₹1 gift box temporarily removed */}
      {/* <OneRupeeHero /> */}

      {/* Live-orders social proof now lives inside the hero (HomeHero). */}

      {/* Verified store reviews now live inside ReviewGallery, revealed via its
          "Read verified reviews" CTA. */}

      {/* QuickReads feature promo — below the bestseller + reviews section */}
      <QuickReadsPromo />

      <LazySection threshold={0.05}>
        <Suspense fallback={null}>
          <SmoothAppear delay={0.4}>
            <RecommendationModal />
          </SmoothAppear>
        </Suspense>
      </LazySection>

      {/* ₹1 books rail now lives above the review gallery (OneRupeeGrid).
          The old carousel is kept but hidden:
      <LazySection threshold={0.05}>
        <Suspense fallback={<BooksSkeleton />}>
          <SmoothAppear delay={0.3}>
            <OneRupeeDeals />
          </SmoothAppear>
        </Suspense>
      </LazySection>
      */}

      {/* BookCard rails (same UI as All Books) — above Recently viewed:
          ₹1 store, Trending, Bestsellers, New arrivals. */}


      <RailBlock
        id="rail-fiction"
        icon={BookOpen}
        badge="FICTION"
        title="Get lost in a story"
        subtitle="Novels, thrillers & page-turners our readers can't put down."
        books={RAIL_FICTION}
      />

      <RailBlock
        id="rail-bestsellers"
        icon={Award}
        badge="BESTSELLERS"
        title="Our most-loved books"
        subtitle="Top picks readers keep coming back for."
        books={RAIL_BESTSELLERS}
      />

      <RailBlock
        id="rail-new"
        icon={Sparkles}
        badge="NEW ARRIVALS"
        title="Fresh off the shelf"
        subtitle="Just added — be the first to grab them."
        books={RAIL_NEW_ARRIVALS}
      />

      <RailBlock
        id="rail-children"
        icon={Baby}
        badge="FOR KIDS"
        title="Children's corner"
        subtitle="Fun, colourful reads kids will love — comics, graphic novels & more."
        books={RAIL_CHILDREN}
      />

      <LazySection threshold={0.05}>
        <Suspense fallback={<LoadingFallback delay={0.8} />}>
          <SmoothAppear delay={0.8}>
            <RecentlyViewed />
          </SmoothAppear>
        </Suspense>
      </LazySection>

      {/* Newly Added & Trending carousels moved up as compact 2-row rails
          (NewlyAddedGrid / TrendingGrid) — old versions removed here. */}

      {/* 
      <LazySection threshold={0.05}>
        <Suspense fallback={<LoadingFallback delay={1.1} />}>
          <SmoothAppear delay={1.1}>
            <UrgencyOffer />
          </SmoothAppear>
        </Suspense>
      </LazySection> */}

      {/* Critical Components - Always Visible */}

      {/* Renders as it nears the screen (keeps first load light). */}
      <div id="hs-allbooks" className="hs-anchor">
        <LazySection threshold={0} fallback={<BooksSkeleton />}>
          <AllBooks />
        </LazySection>
      </div>

      <CartBar tab="books" />

      {/* WhatsApp + section navigator dock (rides above the cart bar) */}
      <HomeDock />

      {/* Mobile-only bottom navigation (home page) */}
      <MobileBottomNav />

      {/* PWA Install - Lazy Load */}
      <LazySection threshold={0.1}>
        <Suspense fallback={null}>
          <InstallPWA />
        </Suspense>
      </LazySection>
    </>
  );
}
