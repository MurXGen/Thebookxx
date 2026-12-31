"use client";
// Quick order: for shoppers who don't know how a web shop works. One page, one
// job at a time: pick books here, then straight into checkout (address and
// payment, /bag?checkout=1). WhatsApp help carries the picked books along.
import "@/components/lab/Lab.styles.css";
import "./QuickOrder.css";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronUp, House, Minus, Plus, Search, Wallet, X } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";
import ThemeOnBody from "@/components/lab/ThemeOnBody";
import { BESTSELLERS, CHILDREN, FICTION, ONE_RUPEE, TOP_SELLERS } from "@/components/lab/homeLists";
import { useStore } from "@/context/StoreContext";
import { trackEvent } from "@/lib/ga";
import { WA_NUMBER } from "@/lib/offerTimer";
import { optImg } from "@/lib/optImg";
import useInBrowser from "@/lib/useInBrowser";
import { books } from "@/utils/book";
import { isBookHidden, isSwitchableBook, useHiddenBooksVersion } from "@/utils/bookVisibility";
import { freeDeliveryAtFor, isCareFeeBand } from "@/utils/cartOffers";
import { fuzzyMatchBooks } from "@/utils/fuzzySearch";

const PAGE = 10;
const STEPS = [
  { Icon: BookOpen, title: "Pick books", sub: "Tap Add" },
  { Icon: House, title: "Address", sub: "Where to send" },
  { Icon: Wallet, title: "Pay", sub: "Online or cash" },
];
const SHELVES = [
  { key: "top", label: "Most bought", books: TOP_SELLERS },
  { key: "best", label: "Bestsellers", books: BESTSELLERS },
  { key: "fiction", label: "Stories", books: FICTION },
  { key: "kids", label: "For kids", books: CHILDREN },
  { key: "one", label: "₹1 books", books: ONE_RUPEE },
];

const nameOf = (b) => b.name.replace(/\s*\(price drop\)/i, "");
const norm = (s) => String(s || "").toLowerCase().normalize("NFKD").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, " ").trim();

// Every typed word starts a word of the title, author or series; else a guess
// that forgives typing mistakes.
function find(q) {
  const words = norm(q).split(" ").filter(Boolean);
  if (!words.length) return [];
  const scored = [];
  for (const b of books) {
    const title = ` ${norm(b.name)}`;
    const all = `${title} ${norm(b.author)} ${norm(b.series)}`;
    if (words.every((w) => all.includes(` ${w}`))) scored.push([title.startsWith(` ${words.join(" ")}`) ? 0 : words.every((w) => title.includes(` ${w}`)) ? 1 : 2, b]);
  }
  if (scored.length) return scored.sort((a, b) => a[0] - b[0]).map(([, b]) => b);
  return fuzzyMatchBooks(q, books).map((h) => h.book);
}

const whatsApp = (picked, total, query) => {
  const lines = ["Hi TheBookX, I want to place an order. Please help me."];
  if (picked.length) {
    lines.push("", "*My books:*", ...picked.map(({ book, qty }) => `• ${nameOf(book)}${qty > 1 ? ` × ${qty}` : ""}`), "", `*Books total:* ₹${total}`);
  }
  if (query) lines.push("", `*Book I want:* ${query}`);
  else if (!picked.length) lines.push("", "Books I want: ");
  return `https://wa.me/${WA_NUMBER}?text=${encodeURIComponent(lines.join("\n"))}`;
};

function Qty({ book, qty, onAdd, onLess }) {
  const name = nameOf(book);
  if (!qty)
    return book.stock === 0 ? (
      <span className="qo-out">Sold out</span>
    ) : (
      <button type="button" className="qo-add" onClick={() => onAdd(book.id)} aria-label={`Add ${name}`} data-no-busy>
        Add <Plus size={18} strokeWidth={2.8} aria-hidden="true" />
      </button>
    );
  return (
    <span className="qo-qty">
      <button type="button" onClick={() => onLess(book.id)} aria-label={`One less ${name}`} data-no-busy>
        <Minus size={18} strokeWidth={2.8} />
      </button>
      <b aria-live="polite">{qty}</b>
      <button type="button" onClick={() => onAdd(book.id)} aria-label={`One more ${name}`} data-no-busy>
        <Plus size={18} strokeWidth={2.8} />
      </button>
    </span>
  );
}

function Row({ book, qty, small, ...act }) {
  const src = typeof book.image === "string" ? book.image : book.image?.src;
  return (
    <li className={`qo-row${qty ? " on" : ""}${small ? " small" : ""}`}>
      <span className="qo-cover">
        <img src={optImg(src, 72)} alt="" width={72} height={106} loading="lazy" decoding="async" />
        {qty > 0 && !small && (
          <i>
            <Check size={16} strokeWidth={3.4} />
          </i>
        )}
      </span>
      <span className="qo-tx">
        <b>{nameOf(book)}</b>
        {!small && book.author && <span>{book.author}</span>}
        <span className="qo-price">
          <strong>₹{book.discountedPrice}</strong>
          {book.originalPrice > book.discountedPrice && <s>₹{book.originalPrice}</s>}
        </span>
      </span>
      <Qty book={book} qty={qty} {...act} />
    </li>
  );
}

export default function QuickOrder() {
  const router = useRouter();
  const calm = useReducedMotion();
  const inBrowser = useInBrowser();
  const { cart, cartTotal, hasOneRupeeItem, addToCart, decreaseQty, getMinCheckoutAmount } = useStore();
  const [query, setQuery] = useState("");
  const typed = useDeferredValue(query.trim());
  const [shelf, setShelf] = useState("top");
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState(false); // the picked books, above the bar
  const [going, setGoing] = useState(false);
  const input = useRef(null);

  const found = useMemo(() => (typed.length > 1 ? find(typed) : null), [typed]);
  const base = found || SHELVES.find((s) => s.key === shelf).books;
  useHiddenBooksVersion(base.some((b) => isSwitchableBook(b.id)));
  const list = base.filter((b) => b.image && !isBookHidden(b.id));

  const picked = inBrowser ? cart.map((i) => ({ book: books.find((b) => b.id === i.id), qty: i.qty })).filter((p) => p.book) : [];
  const count = picked.reduce((n, p) => n + p.qty, 0);
  const total = inBrowser ? cartTotal : 0;
  const qtyOf = (id) => (inBrowser && cart.find((i) => i.id === id)?.qty) || 0;
  const short = count ? Math.max(0, getMinCheckoutAmount() - total) : 0;
  const freeAt = inBrowser ? freeDeliveryAtFor(hasOneRupeeItem) : 0;
  const note = short
    ? `Add ₹${short} more to order`
    : total < freeAt
      ? `Add ₹${freeAt - total} more for free delivery`
      : isCareFeeBand(total, hasOneRupeeItem)
        ? "Full bill in the next step"
        : "Free delivery";

  useEffect(() => {
    trackEvent("quick_order_opened");
    router.prefetch("/bag");
  }, [router]);

  const act = {
    onAdd: (id) => addToCart(id, "card"),
    onLess: decreaseQty,
  };
  const next = () => {
    if (short) return input.current?.focus();
    trackEvent("quick_order_next", { books: count, value: total });
    setGoing(true);
    router.push("/bag?checkout=1");
  };
  const help = whatsApp(picked, total, found && !list.length ? typed : picked.length ? "" : typed);
  const onHelp = () => trackEvent("quick_order_whatsapp", { books: count });
  const panel = open && picked.length > 0;

  return (
    <main className="lab qo">
      <ThemeOnBody />
      <header className="qo-head">
        <div className="qo-bar">
          <Link href="/" className="qo-back" aria-label="Back to the store">
            <ArrowLeft size={25} />
          </Link>
          <a className="qo-help" href={help} onClick={onHelp} target="_blank" rel="noopener noreferrer">
            <FaWhatsapp size={21} aria-hidden="true" /> Help
          </a>
        </div>
        <h1>
          Order in <span className="lab-mark">3 easy steps</span>
        </h1>
        <ol className="qo-steps">
          {STEPS.map(({ Icon, title, sub }, i) => (
            <li key={title} className={i === 0 ? (count && !short ? "done" : "now") : i === 1 && count && !short ? "now" : ""}>
              <i>
                {i === 0 && count > 0 && !short ? <Check size={26} strokeWidth={3} aria-hidden="true" /> : <Icon size={25} aria-hidden="true" />}
                <em>{i + 1}</em>
              </i>
              <b>{title}</b>
              <span>{sub}</span>
            </li>
          ))}
        </ol>
      </header>

      <section className="qo-in" aria-labelledby="qo-h">
        <h2 id="qo-h">Which book do you want?</h2>
        <div className="qo-search">
          <Search size={22} aria-hidden="true" />
          <input
            ref={input}
            type="text"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setShown(PAGE);
            }}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            placeholder="Type book or author name"
            aria-label="Type book or author name"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                input.current?.focus();
              }}
              aria-label="Clear"
              data-no-busy
            >
              <X size={20} />
            </button>
          )}
        </div>
        {!found && (
          <div className="qo-tabs" role="group" aria-label="Choose a list">
            {SHELVES.map((s) => (
              <button
                key={s.key}
                type="button"
                aria-pressed={s.key === shelf}
                onClick={() => {
                  setShelf(s.key);
                  setShown(PAGE);
                }}
                data-no-busy
              >
                {s.label}
              </button>
            ))}
          </div>
        )}
        {found && list.length > 0 && (
          <p className="qo-found" role="status">
            <b>{list.length}</b> {list.length === 1 ? "book" : "books"} found
          </p>
        )}
        <ul className="qo-list">
          {list.slice(0, shown).map((b) => (
            <Row key={b.id} book={b} qty={qtyOf(b.id)} {...act} />
          ))}
        </ul>
        {list.length > shown && (
          <button type="button" className="qo-more" onClick={() => setShown((n) => n + PAGE)} data-no-busy>
            Show more books
          </button>
        )}

        <a className="qo-wa" href={help} onClick={onHelp} target="_blank" rel="noopener noreferrer">
          <FaWhatsapp size={34} aria-hidden="true" />
          <span>
            <b>{found && !list.length ? "We can't find this book here" : "Not sure how to order?"}</b>
            <span>Send us the book name on WhatsApp. We will help you order.</span>
          </span>
          <ArrowRight size={24} aria-hidden="true" />
        </a>
      </section>

      <AnimatePresence>
        {panel && (
          <motion.div className="qo-shade" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setOpen(false)} />
        )}
      </AnimatePresence>
      <div className="qo-foot">
        <AnimatePresence initial={false}>
          {panel && (
            <motion.div
              id="qo-picked"
              className="qo-picked"
              initial={{ height: 0 }}
              animate={{ height: "auto" }}
              exit={{ height: 0 }}
              transition={calm ? { duration: 0 } : { duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
            >
              <ul>
                {picked.map(({ book, qty }) => (
                  <Row key={book.id} book={book} qty={qty} small {...act} />
                ))}
              </ul>
            </motion.div>
          )}
        </AnimatePresence>
        {count > 0 ? (
          <div className="qo-go">
            <button type="button" className="qo-sum" onClick={() => setOpen((o) => !o)} aria-expanded={panel} aria-controls="qo-picked" data-no-busy>
              <b>
                {count} {count === 1 ? "book" : "books"}, ₹{total} <ChevronUp size={19} strokeWidth={2.6} className={panel ? "down" : ""} aria-hidden="true" />
              </b>
              <span className={!short && total >= freeAt ? "ok" : ""}>{note}</span>
            </button>
            <button type="button" className="qo-next" onClick={next} disabled={going}>
              {going ? "Opening…" : short ? "Add more" : <span>Next<span className="qo-wide">: address</span></span>}
              {!going && !short && <ArrowRight size={22} strokeWidth={2.6} aria-hidden="true" />}
            </button>
          </div>
        ) : (
          <p className="qo-hint">
            <span>1</span> Tap <b>Add</b> on the book you want
          </p>
        )}
      </div>
    </main>
  );
}
