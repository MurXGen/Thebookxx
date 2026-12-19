"use client";

import { useRef, useState } from "react";

const PAGE = 20; // cards rendered per batch; more load as the row scrolls
import Link from "next/link";
import { Plus, Loader2, Award, ChevronLeft, ChevronRight } from "lucide-react";
import { books } from "@/utils/book";
import { useStore } from "@/context/StoreContext";
import { showToast } from "@/context/ToastContext";
import BookCoverImg from "@/components/BookCoverImg";

const slugify = (t) =>
  String(t || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

// Compact 2-row scrollable rail of bestselling books — shows discounted price,
// struck-through MRP and the savings on each card (matches TrendingGrid style).
// Optional props let the homepage pass its own list (e.g. real top sellers).
export default function BestsellerGrid({
  list,
  badge = "BESTSELLERS",
  title = "Our most-loved books",
  subtitle = "Top picks readers keep coming back for.",
  headingId = "bg-heading",
  className = "",
  // Embedded use (checkout): no big heading, and cards don't navigate away.
  hideHead = false,
  noLinks = false,
} = {}) {
  const { cart, addToCart, decreaseQty } = useStore();
  const [loadingId, setLoadingId] = useState(null);
  const [visible, setVisible] = useState(PAGE);
  const scrollRef = useRef(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const slide = (dir) => {
    const el = scrollRef.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.8, behavior: "smooth" });
  };

  const bestsellers =
    list ||
    books.filter(
      (b) => b.catalogue?.includes("bestseller") && b.image && b.discountedPrice !== 1,
    );
  if (!bestsellers.length) return null;

  const maxPct = Math.max(
    0,
    ...bestsellers.map((b) => {
      const mrp = Number(b.originalPrice) || 0;
      const now = Number(b.discountedPrice) || 0;
      return mrp > now ? Math.round(((mrp - now) / mrp) * 100) : 0;
    }),
  );

  const handleAdd = (book) => {
    if (loadingId) return;
    setLoadingId(book.id);
    setTimeout(() => {
      const added = addToCart(book.id, "card");
      setLoadingId(null);
      if (!added) return;
      showToast(`Added to your bag 🎉 “${book.name}”`, "success");
    }, 450);
  };

  return (
    <section className={`or1-section ${className}`} aria-labelledby={hideHead ? undefined : headingId}>
      <div className="section-1200 or1-inner">
        {!hideHead && (
        <div className="or1-head">
          <div className="or1-head-left">
            <span className="or1-badge">
              <Award size={13} /> {badge}
            </span>
            <h2 id={headingId} className="or1-title">
              {title}
            </h2>
            <p className="or1-sub">
              {subtitle}
              <span className="or1-swipe" aria-hidden="true">
                Swipe <ChevronRight size={13} />
              </span>
            </p>
          </div>
          {maxPct > 0 && (
            <span className="or1-save-pill">
              <Award size={13} /> Up to {maxPct}% off
            </span>
          )}
        </div>
        )}

        <div className={`or1-scroll-wrap${atStart ? " at-start" : ""}${atEnd ? " at-end" : ""}`}>
        <button type="button" className="or1-nav prev" onClick={() => slide(-1)} aria-label="Scroll left" tabIndex={atStart ? -1 : 0}>
          <ChevronLeft size={18} />
        </button>
        <button type="button" className="or1-nav next" onClick={() => slide(1)} aria-label="Scroll right for more books" tabIndex={atEnd ? -1 : 0}>
          <ChevronRight size={18} />
        </button>
        <div
          ref={scrollRef}
          className="or1-scroll"
          onScroll={(e) => {
            const el = e.currentTarget;
            setAtStart(el.scrollLeft < 8);
            setAtEnd(visible >= bestsellers.length && el.scrollLeft + el.clientWidth >= el.scrollWidth - 8);
            if (visible < bestsellers.length && el.scrollLeft + el.clientWidth > el.scrollWidth - 400) {
              setVisible((v) => Math.min(bestsellers.length, v + PAGE));
            }
          }}
        >
          <div className="or1-grid">
            {bestsellers.slice(0, visible).map((b) => {
              const qty = cart.find((i) => i.id === b.id)?.qty || 0;
              const on = qty > 0;
              const loading = loadingId === b.id;
              const url = `/books/${slugify(b.name)}`;
              const L = noLinks ? "span" : Link;
              const lp = noLinks ? {} : { href: url };
              const mrp = Number(b.originalPrice) || 0;
              const now = Number(b.discountedPrice) || 0;
              const save = mrp > now ? mrp - now : 0;
              return (
                <div className="or1-card" key={b.id}>
                  <div className="or1-cover">
                    <L {...lp} className="or1-cover-link" aria-label={b.name}>
                      <BookCoverImg src={b.image} name={b.name} author={b.author} thumb />
                    </L>
                    {loading ? (
                      <button type="button" className="or1-add loading" disabled aria-label="Adding">
                        <Loader2 size={16} className="or1-spin" />
                      </button>
                    ) : on ? (
                      <div className="or1-qty" onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="or1-qty-btn" onClick={() => decreaseQty(b.id)} aria-label="Remove one">−</button>
                        <span className="or1-qty-n">{qty}</span>
                        <button type="button" className="or1-qty-btn" onClick={() => addToCart(b.id, "card")} aria-disabled={b.discountedPrice === 1} aria-label="Add one">+</button>
                      </div>
                    ) : (
                      <button type="button" className="or1-add" onClick={() => handleAdd(b)} aria-label={`Add ${b.name} to bag`}>
                        <Plus size={18} />
                      </button>
                    )}
                  </div>
                  <L {...lp} className="or1-name">
                    {b.name}
                  </L>
                  <div className="or1-price">
                    <span className="or1-now">₹{now}</span>
                    {mrp > now && <span className="or1-mrp">₹{mrp}</span>}
                  </div>
                  {save > 0 && (
                    <span className="or1-save-tag">You save ₹{save}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>
        </div>
      </div>
    </section>
  );
}
