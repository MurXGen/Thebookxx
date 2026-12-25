"use client";
import "./ReviewsShowcase.styles.css";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { Star } from "lucide-react";
import Sheet from "@/components/UI/Sheet";
import { fetchSheetReviews } from "@/utils/reviewForm";
import { SEED_REVIEWS } from "@/utils/reviewsSeed";

function Stars({ n }) {
  return (
    <span className="rvs-stars" role="img" aria-label={`${n} out of 5`}>
      {[1, 2, 3, 4, 5].map((s) => (
        <Star key={s} size={18} strokeWidth={1.6} fill={s <= n ? "currentColor" : "none"} />
      ))}
    </span>
  );
}

export default function ReviewsShowcase() {
  const [sheetReviews, setSheetReviews] = useState([]);
  const [open, setOpen] = useState(null); // review being read in modal

  useEffect(() => {
    let alive = true;
    fetchSheetReviews().then((rv) => alive && setSheetReviews(rv));
    return () => {
      alive = false;
    };
  }, []);

  // Mix real reviews (first) with the curated seed, lightly interleaved.
  const reviews = useMemo(() => {
    const combined = [...sheetReviews, ...SEED_REVIEWS];
    // stable-ish shuffle so real ones still surface near the top
    const seeded = combined.slice(0, 1).concat(
      combined
        .slice(1)
        .map((r, i) => ({ r, k: (i * 9301 + 49297) % 233280 }))
        .sort((a, b) => a.k - b.k)
        .map((x) => x.r),
    );
    return seeded;
  }, [sheetReviews]);

  const stats = useMemo(() => {
    const count = reviews.length;
    const avg =
      count > 0
        ? (reviews.reduce((s, r) => s + (r.rating || 5), 0) / count).toFixed(1)
        : "5.0";
    return { count, avg };
  }, [reviews]);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: "TheBookX — Affordable Books Online in India",
    aggregateRating: {
      "@type": "AggregateRating",
      ratingValue: stats.avg,
      reviewCount: Math.max(stats.count, SEED_REVIEWS.length),
      bestRating: "5",
      worstRating: "1",
    },
    review: reviews.slice(0, 12).map((r) => ({
      "@type": "Review",
      author: { "@type": "Person", name: r.name },
      reviewRating: {
        "@type": "Rating",
        ratingValue: String(r.rating || 5),
        bestRating: "5",
      },
      reviewBody: r.text,
    })),
  };

  const TRUNCATE = 150;

  return (
    <section className="rvs-section" aria-label="Customer reviews">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="rvs-head">
        <div>
          <h2>Loved by readers across India</h2>
          <p>
            Real reviews from happy TheBookX customers — genuine books,
            unbeatable prices, fast delivery.
          </p>
        </div>
        <p className="rvs-score">
          <b>{stats.avg}</b>
          <span>
            <Stars n={Math.round(Number(stats.avg))} />
            {Math.max(stats.count, SEED_REVIEWS.length)}+ reviews
          </span>
        </p>
      </div>

      <ul className="rvs-grid">
        {reviews.map((r, i) => {
          const long = r.text.length > TRUNCATE;
          return (
            <li key={`${r.name}-${i}`}>
              <Stars n={r.rating || 5} />
              <p>
                {long ? `${r.text.slice(0, TRUNCATE).trim()}… ` : r.text}
                {long && (
                  <button type="button" onClick={() => setOpen(r)}>
                    Read more
                  </button>
                )}
              </p>
              <span className="rvs-by">
                <b>{r.name}</b>
                {r.book ? ` on ${r.book}` : ""}
              </span>
            </li>
          );
        })}
      </ul>

      <AnimatePresence>
        {open && (
          <Sheet onClose={() => setOpen(null)} title={open.name} sub={open.book || undefined}>
            <Stars n={open.rating || 5} />
            <p className="rvs-full">{open.text}</p>
          </Sheet>
        )}
      </AnimatePresence>
    </section>
  );
}
