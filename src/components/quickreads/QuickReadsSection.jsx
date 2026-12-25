"use client";
import "./QuickReadsSection.styles.css";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { BookOpen, Check, Plus, Search, X } from "lucide-react";
import { books } from "@/utils/book";
import {
  quickReadBookIds,
  quickReadFrameCount,
  QUICKREAD_PRICE,
  QUICKREAD_MRP,
} from "@/data/quickreadsMeta";
import { showToast } from "@/context/ToastContext";
import { useStore } from "@/context/StoreContext";
import QuickCover from "./QuickCover";

// Slug used by the /quickreads/[slug] route.
function slugify(text) {
  return text
    ?.toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export default function QuickReadsSection() {
  const { addQuickRead, isInQrCart } = useStore();
  const [find, setFind] = useState("");
  // When arriving from a book card's ⚡ badge (/quickreads?book=<id>), scroll to
  // and highlight that book's QuickReads card instead of jumping straight in.
  const [highlightSlug, setHighlightSlug] = useState(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const id = new URLSearchParams(window.location.search).get("book");
    if (!id) return;
    const target = books.find((b) => b.id === id);
    if (!target) return;
    const slug = slugify(target.name);
    setHighlightSlug(slug);
    // Let the grid render, then smooth-scroll the card into view.
    const scrollT = setTimeout(() => {
      const el = document.getElementById(`qr-card-${slug}`);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 350);
    // Fade the highlight out after a few seconds.
    const clearT = setTimeout(() => setHighlightSlug(null), 4000);
    return () => {
      clearTimeout(scrollT);
      clearTimeout(clearT);
    };
  }, []);

  const items = useMemo(() => {
    const seenNames = new Set();
    return quickReadBookIds()
      .map((id) => books.find((b) => b.id === id))
      .filter(Boolean)
      // Same title can exist under multiple catalogue ids — show it once.
      .filter((b) => {
        const key = (b.name || "").trim().toLowerCase();
        if (seenNames.has(key)) return false;
        seenNames.add(key);
        return true;
      });
  }, []);

  const q = find.trim().toLowerCase();
  const shown = q
    ? items.filter((b) => `${b.name} ${b.author || ""}`.toLowerCase().includes(q))
    : items;

  return (
    <section className="qh-books" id="all-quickreads" aria-label="QuickReads books">
      <div className="qh-tools">
        <label className="br-find">
          <Search size={20} aria-hidden="true" />
          <input
            type="search"
            placeholder="Search QuickReads"
            aria-label="Search QuickReads"
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
          {find && (
            <button type="button" onClick={() => setFind("")} aria-label="Clear search">
              <X size={18} />
            </button>
          )}
        </label>
        <p role="status">
          {shown.length} {shown.length === 1 ? "book" : "books"}
        </p>
      </div>

      {shown.length === 0 ? (
        <p className="qh-none">
          {q ? `No QuickRead found for “${find.trim()}”.` : "No QuickReads available yet."}
        </p>
      ) : (
        <ul className="qh-grid">
          {shown.map((book, i) => {
            const slug = slugify(book.name);
            const href = `/quickreads/${slug}`;
            return (
              <li
                key={book.id}
                id={`qr-card-${slug}`}
                className={`qh-card${highlightSlug === slug ? " is-found" : ""}`}
              >
                <Link href={href} className="qh-open" aria-label={`Read QuickReads for ${book.name}`}>
                  <QuickCover book={book} sizes="(max-width: 640px) 48vw, 220px" priority={i < 4} />
                </Link>
                <h3>
                  <Link href={href}>{book.name}</Link>
                </h3>
                <span className="qh-by">{book.author}</span>
                <span className="qh-count">{quickReadFrameCount(book.id)} insights</span>
                <span className="qh-price">
                  <b>₹{QUICKREAD_PRICE}</b> <s>₹{QUICKREAD_MRP}</s>
                </span>
                <div className="qh-acts">
                  <Link href={href} className="qh-read">
                    <BookOpen size={17} /> Read
                  </Link>
                  {isInQrCart(book.id) ? (
                    <Link href="/bag?tab=quickreads" className="qh-add is-in" aria-label="In your bag. Go to bag" title="In your bag">
                      <Check size={20} />
                    </Link>
                  ) : (
                    <button
                      type="button"
                      className="qh-add"
                      onClick={() => {
                        addQuickRead(book.id);
                        showToast("Added to QuickReads cart", "success");
                      }}
                      title="Add to cart"
                      aria-label={`Add ${book.name} to cart`}
                    >
                      <Plus size={20} />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
