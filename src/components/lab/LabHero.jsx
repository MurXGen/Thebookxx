"use client";
import "./Lab.styles.css";

import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { Search, Sparkles, Truck, Banknote, RotateCcw, ArrowRight, Bookmark, IndianRupee, Zap } from "lucide-react";
import { optImg } from "@/lib/optImg";
import {
  freeDeliveryAt,
  FREE_DELIVERY_BASE_AT,
  GIFT_CLAIMED_EVENT,
} from "@/utils/cartOffers";
import SearchOverlay from "@/components/SearchOverlay";
import RecommendationModal from "@/components/RecommendationModal";
import { openPincodeSheet } from "@/components/DeliveryCheckBar";
import LabOffers, { ScratchButton } from "./LabOffers";
import ReaderTrust from "./ReaderTrust";
import usePlace from "./usePlace";

// The same free-delivery rule the bag charges by: lower once the
// "Free delivery + bookmarks" offer is claimed. Updates the moment it is.
const onClaim = (cb) => {
  window.addEventListener(GIFT_CLAIMED_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(GIFT_CLAIMED_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
};
const useFreeAt = () => useSyncExternalStore(onClaim, freeDeliveryAt, () => FREE_DELIVERY_BASE_AT);

export default function LabHero({ rating, shelves, titleCount, banner, children }) {
  const [active, setActive] = useState(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const tabs = useRef([]);
  const shelf = shelves[active];
  const { pin, thunder } = usePlace();
  const freeAt = useFreeAt();
  const claimed = freeAt < FREE_DELIVERY_BASE_AT;

  const onKey = (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const n = (active + step + shelves.length) % shelves.length;
    setActive(n);
    tabs.current[n]?.focus();
  };

  return (
    <section className="lh" id="hs-top">
      {/* New Year: the first thing on the page */}
      {banner}

      <div className="lh-copy">
        <h1 className="lh-title">
          <span className="lh-line">Buy Books Online in India,</span> <span className="lab-mark">Starting at ₹1</span>
        </h1>
        {children}
        <p className="lh-sub">
          Hand-picked bestsellers, self-help &amp; fiction from just ₹1 — free delivery from ₹{freeAt}, Cash on Delivery
          &amp; 7-day replacement on damaged or wrong books across India.
        </p>
        <ScratchButton />
        <div className="lh-cta">
          <button type="button" className="lab-btn lab-btn-main" onClick={() => setSearchOpen(true)} data-no-busy>
            <Search size={19} strokeWidth={2.4} /> Search books
          </button>
          <button type="button" className="lab-btn" onClick={() => setSuggestOpen(true)} data-no-busy>
            <Sparkles size={18} /> Suggest me
          </button>
        </div>
        <ReaderTrust rating={rating} />
        <ul className="lp">
          <li>
            <b>
              24–48h delivery available
              {thunder !== false && <i className="lp-g lp-bolt" aria-hidden="true"><Zap size={19} fill="currentColor" strokeWidth={1.5} /></i>}
            </b>
            {!pin || thunder === null ? (
              <button type="button" onClick={openPincodeSheet} data-no-busy>
                Check pincode
              </button>
            ) : (
              <span>{thunder ? `Yes, at ${pin}` : `Not at ${pin} yet`}</span>
            )}
          </li>
          <li>
            <b>
              Free bookmark
              <i className="lp-g lp-book" aria-hidden="true"><Bookmark size={19} fill="currentColor" strokeWidth={1.5} /></i>
            </b>
            <span>In every order</span>
          </li>
          <li>
            <b>
              Cash on delivery
              <i className="lp-g lp-coin" aria-hidden="true"><IndianRupee size={19} strokeWidth={3} /></i>
            </b>
            <span>Pay at your door</span>
          </li>
        </ul>
      </div>

      {/* The shelf: pick a tab, the books on it change. */}
      <div className="ls" data-shelf={shelf.key}>
        <div className="ls-top">
        <div className="ls-tabs" role="tablist" aria-label="Choose a shelf" onKeyDown={onKey}>
          {shelves.map((s, i) => (
            <button
              key={s.key}
              ref={(el) => { tabs.current[i] = el; }}
              type="button"
              role="tab"
              id={`shelf-tab-${s.key}`}
              aria-selected={i === active}
              aria-controls="shelf-panel"
              tabIndex={i === active ? 0 : -1}
              className="ls-tab"
              data-shelf={s.key}
              onClick={() => setActive(i)}
              data-no-busy
            >
              {s.label}
            </button>
          ))}
        </div>
          <Link href={shelf.all} className="ls-more">
            See all {shelf.key === "best" || shelf.key === "one" ? shelf.label.toLowerCase() : `${shelf.label.toLowerCase()} books`} <ArrowRight size={17} />
          </Link>
        </div>
        <div className="ls-panel" role="tabpanel" id="shelf-panel" aria-labelledby={`shelf-tab-${shelf.key}`}>
          <ul className="ls-row" key={shelf.key}>
            {shelf.books.map((b, i) => (
              <li key={b.id} style={{ "--i": i }}>
                <Link href={b.href} className="ls-book" title={b.name}>
                  <span className="ls-stand">
                    <img src={optImg(b.cover, 180)} alt={`${b.name} book cover`} width={180} height={270} loading={active === 0 && i < 3 ? "eager" : "lazy"} decoding="async" />
                  </span>
                  {/* A paper price ticket hangs from the shelf's edge, as in a bookshop */}
                  <span className="ls-price">
                    <span className="ls-tag">
                      <b>₹{b.price}</b>
                      {b.mrp > b.price && <s>₹{b.mrp}</s>}
                    </span>
                  </span>
                  <span className="ls-name">{b.name}</span>
                </Link>
              </li>
            ))}
            {/* Phones: the end of the shelf leads to the rest of it */}
            <li className="ls-end">
              <Link href={shelf.all} className="ls-book">
                <span className="ls-stand"><i><ArrowRight size={22} /></i></span>
                <span className="ls-price"><span className="ls-tag"><b>See all</b></span></span>
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <ul className="hf">
        <li className={`hf-tile${claimed ? " hf-on" : ""}`}>
          <Truck size={24} />
          <b>Free</b>
          <span>
            {claimed ? "Offer on: delivery" : "Delivery"} on orders above{" "}
            <strong key={freeAt}>₹{freeAt}</strong>
          </span>
        </li>
        <li className="hf-tile">
          <Banknote size={24} />
          <b>Cash</b>
          <span>Pay on delivery, when your books arrive</span>
        </li>
        <li className="hf-tile">
          <RotateCcw size={23} />
          <b>7 days</b>
          <span>Replacement for damaged or wrong books</span>
        </li>
        <li>
          <Link href="/books" className="hf-tile hf-go">
            <ArrowRight size={24} />
            <b>{titleCount}+</b>
            <span>Browse all our books</span>
          </Link>
        </li>
      </ul>

      <LabOffers />

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
      <RecommendationModal isOpen={suggestOpen} onClose={() => setSuggestOpen(false)} />
    </section>
  );
}
