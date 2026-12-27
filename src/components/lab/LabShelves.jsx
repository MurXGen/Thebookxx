"use client";
import "./LabShelves.styles.css";
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";
import BookCard from "@/components/BookCard";
import ComboCard from "@/components/ComboCard";
import { optImg } from "@/lib/optImg";
import { books as ALL } from "@/utils/book";
import { BOX_SETS } from "@/utils/boxSets";
import { getBooksByCategory, getCatalogueData } from "@/utils/catalogueUtils";
import { combos, mixedBookSets } from "@/utils/combos";
import { hasQuickRead, QUICKREAD_PRICE } from "@/data/quickreadsMeta";
import BookFilters, { filterBooks } from "./BookFilters";
import * as L from "./homeLists";

const STEP = 8; // cards added at a time
const imgOf = (b) => (typeof b.image === "string" ? b.image : b.image?.src);

// True once the section is about a screen away
function useNear(start) {
  const ref = useRef(null);
  const [near, setNear] = useState(start);
  useEffect(() => {
    if (near || !ref.current) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "800px 0px" });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [near]);
  return [ref, near];
}

// One sideways row. The heading is always in the page; cards come in as the
// shopper gets close, then more as they swipe. `first` cards are in the page from
// the start, so search engines find the links to them.
function Row({ id, title, sub, more, tools, resetKey, count, render, first = 0, tone = "" }) {
  const [ref, near] = useNear(first > 0);
  const row = useRef(null);
  const [shown, setShown] = useState(first || STEP);
  const [edge, setEdge] = useState("start");
  // A new price or order starts the row again from its first book
  const [key, setKey] = useState(resetKey);
  if (key !== resetKey) {
    setKey(resetKey);
    setShown(STEP);
    setEdge("start");
  }
  useEffect(() => {
    if (row.current) row.current.scrollLeft = 0;
  }, [resetKey]);
  const n = near ? Math.min(shown, count) : 0;

  const onScroll = () => {
    const el = row.current;
    const left = el.scrollWidth - el.clientWidth - el.scrollLeft;
    if (left < 700 && shown < count) setShown((s) => s + STEP);
    setEdge(el.scrollLeft < 8 ? "start" : left < 8 && shown >= count ? "end" : "");
  };
  const slide = (d) => {
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    row.current.scrollBy({ left: d * row.current.clientWidth * 0.75, behavior: calm ? "auto" : "smooth" });
  };

  return (
    <section ref={ref} id={`hs-${id}`} className={`lc ${tone}`} aria-labelledby={`${id}-h`}>
      <div className="lc-head">
        <div>
          <h2 id={`${id}-h`}>{title}</h2>
          {sub && <p>{sub}</p>}
        </div>
        <div className="lc-side">
          {tools}
          {more && (
            <Link href={more.href} className="lc-more">
              <span>See all<i> {more.label}</i></span> <ArrowRight size={17} />
            </Link>
          )}
          {count > 5 && (
            <div className="lc-arrows">
              <button type="button" className="lc-arrow" onClick={() => slide(-1)} disabled={edge === "start"} aria-label="Scroll back" data-no-busy>
                <ArrowLeft size={20} />
              </button>
              <button type="button" className="lc-arrow" onClick={() => slide(1)} disabled={edge === "end"} aria-label="Scroll for more" data-no-busy>
                <ArrowRight size={20} />
              </button>
            </div>
          )}
        </div>
      </div>
      <div className="lc-row" ref={row} onScroll={onScroll}>
        {Array.from({ length: n }, (_, i) => render(i))}
        {n < count &&
          Array.from({ length: Math.min(n ? 2 : 6, count - n) }, (_, i) => (
            <div key={`w${i}`} className="lc-item lk-wait" aria-hidden="true">
              <i />
              <i />
              <i />
            </div>
          ))}
      </div>
    </section>
  );
}

const PLAIN = { price: "all", sort: "featured" };

function BookRow({ books, ranked, ...rest }) {
  const [pick, setPick] = useState(PLAIN);
  const list = useMemo(() => filterBooks(books, pick), [books, pick]);
  if (!books.length) return null;
  return (
    <Row
      {...rest}
      count={list.length}
      resetKey={`${pick.price}-${pick.sort}`}
      tools={books.length > 5 && <BookFilters books={books} value={pick} onChange={setPick} what={rest.name || rest.title} />}
      render={(i) => {
        const rank = ranked && books.indexOf(list[i]) + 1;
        return (
          <div key={list[i].id} className="lc-item">
            {rank && <span className="lc-rank" aria-label={`Number ${rank}`}>{rank}</span>}
            <BookCard book={list[i]} />
          </div>
        );
      }}
    />
  );
}

// Every category as a folder with two of its books looking out
function Categories() {
  const cats = useMemo(
    () => [
      { key: "all", label: "All books", href: "/books", books: ALL },
      ...getCatalogueData().map((c) => ({ key: c.key, label: c.label, href: `/category/${c.key}`, books: getBooksByCategory(c.key) })),
    ],
    [],
  );
  return (
    <section id="hs-categories" className="lc" aria-labelledby="cat-h">
      <div className="lc-head">
        <h2 id="cat-h">Shop by category</h2>
        <div className="lc-side">
          <Link href="/category" className="lc-more on">
            See all <ArrowRight size={17} />
          </Link>
        </div>
      </div>
      <nav className="lc-row lc-cats" aria-label="Book categories">
        {cats.map((c) => (
          <Link key={c.key} href={c.href} className="lc-cat" aria-label={`${c.label}, ${c.books.length} books`}>
            <span className="lc-peek">
              {c.books.filter((b) => b.image).slice(0, 2).map((b) => (
                <img key={b.id} src={optImg(imgOf(b), 64)} alt={`${b.name} book cover`} loading="lazy" decoding="async" />
              ))}
            </span>
            <span className="lc-folder">
              <b>{c.label}</b>
              <small>{c.books.length} books</small>
            </span>
          </Link>
        ))}
      </nav>
    </section>
  );
}

const COMBOS = [...combos.filter((c) => c.discountPct), ...mixedBookSets].slice(0, 16);

// QuickReads whose picture is only the flat front cover. Most of the others are
// photos with a table or a hand in them, which look wrong in the fan.
const FAN = ["bk-067", "bk-012", "bk-244", "bk-009", "bk-308"];

function QuickReads() {
  const picks = FAN.map((id) => hasQuickRead(id) && ALL.find((b) => b.id === id)).filter((b) => b?.image);
  if (picks.length < 3) return null;
  return (
    <section id="hs-quickreads" className="lc" aria-labelledby="qr-h">
      <div className="lq">
        <div className="lq-say">
          <h2 id="qr-h">
            No time to read? Get the whole book in <span className="lab-mark">10 minutes.</span>
          </h2>
          <p>QuickReads are short summaries of bestsellers: the big ideas and key lessons, done in one chai break.</p>
          <Link href="/quickreads" className="lq-go">
            Try a QuickRead for ₹{QUICKREAD_PRICE} <ArrowRight size={19} />
          </Link>
        </div>
        <div className="lq-fan" aria-hidden="true">
          {picks.map((b) => (
            <img key={b.id} src={optImg(imgOf(b), 160)} alt={`${b.name} book cover`} loading="lazy" decoding="async" />
          ))}
        </div>
      </div>
    </section>
  );
}

// Books this shopper opened before (kept in their browser)
const KEY = "recentlyViewed";
const watchRecent = (cb) => {
  window.addEventListener("storage", cb);
  window.addEventListener("bookViewed", cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener("bookViewed", cb);
  };
};
const readRecent = () => {
  try {
    return localStorage.getItem(KEY) || "";
  } catch {
    return "";
  }
};
function Recent() {
  const raw = useSyncExternalStore(watchRecent, readRecent, () => "");
  const books = useMemo(() => {
    try {
      const ids = JSON.parse(raw || "[]");
      return Array.isArray(ids) ? [...new Set(ids)].map((id) => ALL.find((b) => b.id === id)).filter(Boolean) : [];
    } catch {
      return [];
    }
  }, [raw]);
  return <BookRow id="rail-recent" title="Jump back in" sub="Books you were just looking at." books={books} />;
}

// The live homepage's sections, in its order and with its headings
export default function LabShelves() {
  return (
    <div className="book-theme">
      <BookRow
        id="rail-top-sellers"
        first={L.TOP_SELLERS.length}
        ranked
        name="best-selling books"
        title={<>Our <span className="lab-mark">best-selling</span> books</>}
        sub="What readers actually bought most this month."
        books={L.TOP_SELLERS}
      />
      <Categories />
      <BookRow id="rail-trending" title="What everyone’s reading" sub="Loved by readers this week." books={L.TRENDING} />
      <BookRow
        id="rail-rupee"
        tone="lc-band"
        name="₹1 books"
        title={<>Bestselling books from <span className="lab-mark">just ₹1</span></>}
        sub="Pick one ₹1 book with every order."
        more={{ href: "/1rupee", label: "₹1 books" }}
        books={L.ONE_RUPEE}
      />
      <Row
        id="combos"
        title="Buy more, save more: book combos"
        sub="Two bestsellers together at 10% off, plus handpicked bundles."
        more={{ href: "/combos", label: `${combos.length} combos` }}
        first={COMBOS.length}
        count={COMBOS.length}
        render={(i) => <ComboCard key={COMBOS[i].id} combo={COMBOS[i]} />}
      />
      <BookRow
        id="rail-book-sets"
        title="Complete book sets & box sets"
        sub="Whole series in one box: Tintin, Asterix, Harry Potter, ACOTAR, manga and more."
        more={{ href: "/book-sets", label: `${BOX_SETS.length} sets` }}
        books={BOX_SETS}
      />
      <QuickReads />
      <BookRow
        id="rail-fiction"
        title="Get lost in a story"
        sub="Novels, thrillers and page-turners."
        more={{ href: "/category/fiction", label: "fiction" }}
        books={L.FICTION}
      />
      <BookRow
        id="rail-bestsellers"
        title="Our most-loved books"
        sub="Top picks readers keep coming back for."
        more={{ href: "/category/bestseller", label: "bestsellers" }}
        books={L.BESTSELLERS}
      />
      <BookRow id="rail-new" title="Fresh off the shelf" sub="Just added." books={L.NEW_ARRIVALS} />
      <BookRow
        id="rail-children"
        title="Children’s corner"
        sub="Colourful reads, comics and graphic novels kids will love."
        more={{ href: "/category/children", label: "for kids" }}
        books={L.CHILDREN}
      />
      <Recent />
    </div>
  );
}
