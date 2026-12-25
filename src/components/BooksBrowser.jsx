"use client";
// /books and /category: find a category fast. Filter box, Popular / A–Z order,
// the biggest shelves on top, then every category as a crawlable link.
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronDown, Search, X } from "lucide-react";
import BrowsePage, { BrowseHero } from "@/components/browse/BrowsePage";
import SearchOverlay from "@/components/SearchOverlay";
import { optImg } from "@/lib/optImg";

const FEATURED = 4;
const SMALL = 2; // categories with this many books or fewer sit together in "Others"
const SHORTCUTS = [
  { href: "/1rupee", name: "₹1 books", note: "One with every order" },
  { href: "/combos", name: "Combos", note: "Two books, 10% off" },
  { href: "/book-sets", name: "Box sets", note: "The whole series in a box" },
  { href: "/quickreads", name: "QuickReads", note: "A book in 10 minutes" },
];

function FolderFace({ covers, label, note }) {
  return (
    <>
      <span className="lc-peek" aria-hidden="true">
        {covers.map((src) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={src} src={optImg(src, 96)} alt="" loading="lazy" decoding="async" />
        ))}
      </span>
      <span className="lc-folder">
        <b>{label}</b>
        <small>{note}</small>
      </span>
    </>
  );
}

function Folder({ c }) {
  return (
    <Link href={`/category/${c.slug}`} className="lc-cat">
      <FolderFace
        covers={c.covers}
        label={c.label}
        note={
          <>
            {c.count} {c.count === 1 ? "book" : "books"}
            {c.from && <span> from ₹{c.from}</span>}
          </>
        }
      />
    </Link>
  );
}

// The last folder: opens the small categories underneath. Their links are always
// in the page, so search engines still find them while it is closed.
function Others({ list }) {
  const [open, setOpen] = useState(false);
  const shelf = useRef(null);
  useEffect(() => {
    if (open) shelf.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [open]);
  return (
    <>
      <button
        type="button"
        className="lc-cat br-others"
        aria-expanded={open}
        aria-controls="br-others"
        onClick={() => setOpen(!open)}
        data-no-busy
      >
        <FolderFace
          covers={[...new Set(list.map((c) => c.covers[c.covers.length - 1]).filter(Boolean))].slice(-3)}
          label="Others"
          note={open ? "Tap to close" : `${list.length} small categories`}
        />
        <ChevronDown size={22} aria-hidden="true" />
      </button>
      <div id="br-others" ref={shelf} className="br-folders br-others-in" hidden={!open}>
        {list.map((c) => (
          <Folder key={c.key} c={c} />
        ))}
      </div>
    </>
  );
}

export default function BooksBrowser({ categories, totalBooks }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("popular");
  const [searchOpen, setSearchOpen] = useState(false);

  const query = q.trim().toLowerCase();
  const list = useMemo(() => {
    let l = categories;
    if (query) l = l.filter((c) => c.label.toLowerCase().includes(query) || c.key.includes(query));
    if (sort === "az") l = [...l].sort((a, b) => a.label.localeCompare(b.label));
    return l;
  }, [categories, query, sort]);

  const showFeatured = !query && sort === "popular";
  const featured = showFeatured ? list.slice(0, FEATURED) : [];
  const after = showFeatured ? list.slice(FEATURED) : list;
  const few = query ? [] : after.filter((c) => c.count <= SMALL);
  const others = few.length > 1 ? few : []; // a lone small one keeps its own folder
  const rest = others.length ? after.filter((c) => c.count > SMALL) : after;

  return (
    <BrowsePage>
      <BrowseHero crumbs={[{ label: "Categories" }]} title="Browse books by category" mark="category">
        <p>
          {categories.length} categories, {totalBooks}+ books, Cash on Delivery across India.
        </p>
        <div className="br-tools">
          <label className="br-find">
            <Search size={19} aria-hidden="true" />
            <input
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Find a category"
              aria-label="Find a category"
              autoComplete="off"
            />
            {q && (
              <button type="button" onClick={() => setQ("")} aria-label="Clear" data-no-busy>
                <X size={18} />
              </button>
            )}
          </label>
          <div className="br-order" role="group" aria-label="Order of categories">
            {[
              ["popular", "Popular"],
              ["az", "A–Z"],
            ].map(([k, l]) => (
              <button key={k} type="button" aria-pressed={sort === k} onClick={() => setSort(k)} data-no-busy>
                {l}
              </button>
            ))}
          </div>
        </div>
      </BrowseHero>

      {featured.length > 0 && (
        <section className="lc br-shelf" aria-labelledby="bkb-top-h">
          <h2 id="bkb-top-h">Biggest shelves</h2>
          <div className="br-folders big">
            {featured.map((c) => (
              <Folder key={c.key} c={c} />
            ))}
          </div>
        </section>
      )}

      {showFeatured && (
        <nav className="br-short" aria-label="More ways to shop">
          {SHORTCUTS.map((s) => (
            <Link key={s.href} href={s.href}>
              <b>{s.name}</b>
              <small>{s.note}</small>
              <ArrowRight size={20} aria-hidden="true" />
            </Link>
          ))}
        </nav>
      )}

      {rest.length > 0 && (
        <section className="lc br-shelf" aria-labelledby="bkb-all-h">
          <h2 id="bkb-all-h">
            {query ? `${list.length} match${list.length === 1 ? "" : "es"}` : showFeatured ? "More categories" : "All categories"}
          </h2>
          <div className="br-folders">
            {rest.map((c) => (
              <Folder key={c.key} c={c} />
            ))}
            {others.length > 0 && <Others list={others} />}
          </div>
        </section>
      )}

      {list.length === 0 && (
        <div className="lk br-none">
          <p className="lk-none">
            No category called “{q.trim()}”. It might be a book or an author.
            <button type="button" onClick={() => setSearchOpen(true)}>
              Search books for “{q.trim()}”
            </button>
          </p>
        </div>
      )}

      <section className="br-words" aria-labelledby="bkb-seo-h">
        <h2 id="bkb-seo-h">Buy books online by category</h2>
        <p>
          TheBookX stocks {totalBooks}+ genuine books across {categories.length} categories, from{" "}
          {categories.slice(0, 6).map((c, i, arr) => (
            <span key={c.key}>
              <Link href={`/category/${c.slug}`}>{c.label.toLowerCase()}</Link>
              {i < arr.length - 2 ? ", " : i === arr.length - 2 ? " and " : ""}
            </span>
          ))}{" "}
          to niche shelves. Every order ships within a day with Cash on Delivery, free delivery above ₹249 and
          7-day replacement.
        </p>
      </section>

      <SearchOverlay key={searchOpen ? q : ""} open={searchOpen} initialQuery={q.trim()} onClose={() => setSearchOpen(false)} />
    </BrowsePage>
  );
}
