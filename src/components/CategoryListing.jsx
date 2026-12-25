"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import BrowsePage, { BrowseHero } from "@/components/browse/BrowsePage";
import CoverFan from "@/components/browse/CoverFan";
import BookFilters, { PRICES, filterBooks } from "@/components/lab/BookFilters";
import LazyBookGrid from "@/components/UI/LazyBookGrid";
import { slugify } from "@/lib/categoryShelves";
import { getCatalogueData } from "@/utils/catalogueUtils";
import { getCategoryTheme } from "@/utils/categoryThemes";

const PLAIN = { price: "all", sort: "featured" };
const CATEGORIES = getCatalogueData().map((c) => ({ slug: slugify(c.key), label: c.label }));

export default function CategoryListing({ books = [], displayName = "", slug = "", heading = "", mark = "", crumbs = null, children = null }) {
  const [pick, setPick] = useState(PLAIN);
  const list = useMemo(() => filterBooks(books, pick), [books, pick]);
  const covers = useMemo(() => books.map((b) => b.image).filter((s) => typeof s === "string" && s), [books]);
  const prices = books.map((b) => b.discountedPrice).filter((p) => p > 1);

  // Bring this category's tab into the middle of the row
  const tabs = useRef(null);
  useEffect(() => {
    const row = tabs.current;
    const on = row.querySelector("[aria-current]");
    if (on) row.scrollLeft = on.offsetLeft - (row.clientWidth - on.offsetWidth) / 2;
  }, [slug]);

  return (
    <BrowsePage>
      <BrowseHero
        crumbs={crumbs || [{ label: "Books", href: "/books" }, { label: `${displayName} Books` }]}
        title={heading || `${displayName} Books`}
        mark={mark || displayName}
        side={slug !== "set" && <CoverFan images={covers} />} // box sets are photos, not flat covers
      >
        <p>{getCategoryTheme(slug).tagline}</p>
        <p className="br-facts">
          <span>
            <b>{books.length}</b> {books.length === 1 ? "book" : "books"}
          </span>
          {prices.length > 0 && (
            <span>
              from <b>₹{Math.min(...prices)}</b>
            </span>
          )}
        </p>
      </BrowseHero>

      <section className="lk br-list" aria-label={`All ${displayName} books`}>
        <div className="lk-bar">
          <nav className="lk-tabs" ref={tabs} aria-label="Other categories">
            {CATEGORIES.map((c) => (
              <Link key={c.slug} href={c.slug === "set" ? "/book-sets" : `/category/${c.slug}`} aria-current={c.slug === slug ? "page" : undefined}>
                <span>{c.label}</span>
              </Link>
            ))}
          </nav>
        </div>
        <div className="lk-line">
          <p role="status">
            <b>{list.length}</b> {list.length === 1 ? "book" : "books"}
          </p>
          <BookFilters books={books} value={pick} onChange={setPick} what={displayName} />
        </div>
        {list.length === 0 ? (
          <p className="lk-none">
            Nothing {PRICES[pick.price].toLowerCase()} here yet.
            <button type="button" onClick={() => setPick(PLAIN)} data-no-busy>
              Show any price
            </button>
          </p>
        ) : (
          <LazyBookGrid items={list} batch={20} className="lk-grid" />
        )}
        <p className="lk-end">
          <Link href="/books">
            See all categories <ArrowRight size={17} />
          </Link>
        </p>
      </section>
      {children}
    </BrowsePage>
  );
}
