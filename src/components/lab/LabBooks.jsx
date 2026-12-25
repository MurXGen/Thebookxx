"use client";
import "./BookCardTheme.styles.css";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import BookCard from "@/components/BookCard";
import { books } from "@/utils/book";
import { getCatalogueData } from "@/utils/catalogueUtils";
import BookFilters, { PRICES, filterBooks } from "./BookFilters";

const PAGE = 10;
const PLAIN = { price: "all", sort: "featured" };
// Same categories as the live section (11 books or more)
const TABS = [
  { key: "all", label: "All books" },
  ...getCatalogueData().filter((c) => c.count >= 11).map(({ key, label }) => ({ key, label })),
];

export default function LabBooks() {
  const [tab, setTab] = useState("all");
  const [pick, setPick] = useState(PLAIN);
  const [shown, setShown] = useState(PAGE);
  const more = useRef(null);
  const top = useRef(null);
  const tabs = useRef(null);

  // Like the live section: ₹1 books stay in their own shelf. Sold-out ones go last.
  const inTab = useMemo(() => books.filter((b) => b.discountedPrice !== 1 && (tab === "all" || b.catalogue?.includes(tab))), [tab]);
  const list = useMemo(() => filterBooks(inTab, pick), [inTab, pick]);
  const left = list.length - shown;

  // Ten more each time the grey cards come near the screen
  useEffect(() => {
    if (left <= 0 || !more.current) return;
    let t;
    const io = new IntersectionObserver(
      ([e]) => {
        clearTimeout(t);
        if (e.isIntersecting) t = setTimeout(() => setShown((n) => n + PAGE), 250);
      },
      { rootMargin: "0px 0px 500px 0px" },
    );
    io.observe(more.current);
    return () => {
      clearTimeout(t);
      io.disconnect();
    };
  }, [left]);

  const choose = (next) => {
    setPick(next);
    setShown(PAGE);
  };
  const openTab = (key, btn) => {
    setTab(key);
    setShown(PAGE);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    const row = tabs.current;
    row.scrollTo({ left: btn.offsetLeft - (row.clientWidth - btn.offsetWidth) / 2, behavior: calm });
    // Changed from far down the list: start the new shelf from its top.
    const y = top.current.getBoundingClientRect().top;
    if (y < 0) window.scrollTo({ top: window.scrollY + y - (document.querySelector(".ln")?.offsetHeight || 0), behavior: "instant" });
  };
  const label = TABS.find((c) => c.key === tab).label;

  return (
    <section className="lk book-theme" id="hs-allbooks" aria-labelledby="lk-h">
      <h2 id="lk-h">
        Browse every <span className="lab-mark">book</span>
      </h2>
      <div ref={top} />
      <div className="lk-bar">
        <div className="lk-tabs" ref={tabs} role="group" aria-label="Choose a category">
          {TABS.map((c) => (
            <button key={c.key} type="button" aria-pressed={c.key === tab} onClick={(e) => openTab(c.key, e.currentTarget)} data-no-busy>
              <span>{c.label}</span>
            </button>
          ))}
        </div>
      </div>
      <div className="lk-line">
        <p role="status">
          <b>{list.length}</b> {list.length === 1 ? "book" : "books"}
          {tab !== "all" && <span> in {label}</span>}
        </p>
        <BookFilters books={inTab} value={pick} onChange={choose} what="all books" />
      </div>
      {list.length === 0 && (
        <p className="lk-none">
          Nothing {PRICES[pick.price].toLowerCase()} in {label} yet.
          <button type="button" onClick={() => choose({ ...pick, price: "all" })} data-no-busy>
            Show any price
          </button>
        </p>
      )}
      <div className="lk-grid">
        {list.slice(0, shown).map((b) => (
          <BookCard key={b.id} book={b} />
        ))}
        {left > 0 &&
          Array.from({ length: Math.min(PAGE, left) }, (_, i) => (
            <div key={`s${i}`} ref={i === 0 ? more : undefined} className="lk-wait" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
          ))}
      </div>
      <p className="lk-end">
        {left <= 0 && list.length > 0 && <span>That&rsquo;s all {list.length} books here.</span>}
        <Link href="/books">
          Browse by category <ArrowRight size={17} />
        </Link>
      </p>
    </section>
  );
}
