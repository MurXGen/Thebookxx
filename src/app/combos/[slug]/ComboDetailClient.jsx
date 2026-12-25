"use client";
// One combo ("Marker" theme). Shares the book page's stripes (bp-*); what only
// combos have is in ComboDetailClient.styles.css (cdx-*).
import "@/components/BookDeatilsModel.styles.css";
import "@/components/lab/BookCardTheme.styles.css";
import "@/components/lab/LabShelves.styles.css";
import "./ComboDetailClient.styles.css";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Check, ChevronDown, ChevronRight, Package, Plus, RotateCcw, ShoppingCart, Truck, Wallet, Zap } from "lucide-react";
import ComboCard from "@/components/ComboCard";
import ThemeOnBody from "@/components/lab/ThemeOnBody";
import { showToast } from "@/context/ToastContext";
import { useStore } from "@/context/StoreContext";
import { slugify } from "@/lib/categoryShelves";
import { optImg } from "@/lib/optImg";
import { getComboBooks, getComboPricing } from "@/utils/combos";

export default function ComboDetailClient({ combo, related = [], faqs = [], about = [] }) {
  const router = useRouter();
  const { addToCart } = useStore();
  const [added, setAdded] = useState(false);
  const items = getComboBooks(combo);
  const { price, mrp, sum, comboOff, savings, count } = getComboPricing(combo);
  const isPair = !!combo.discountPct;
  const was = isPair ? sum : mrp;

  // Phones: the bottom bar stays away while the buttons under the price are on screen.
  const ctas = useRef(null);
  const [tucked, setTucked] = useState(true);
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setTucked(e.isIntersecting), { threshold: 0.8 });
    io.observe(ctas.current);
    return () => io.disconnect();
  }, []);

  const addAll = (goToBag) => {
    items.forEach((b) => addToCart(b.id, "detail"));
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
    showToast(
      isPair
        ? `Combo added: ${combo.discountPct}% off (₹${comboOff}) applied in your bag`
        : `${count} books added to your bag`,
      "success",
    );
    if (goToBag) router.push("/bag");
  };

  return (
    <main className="bp cdx book-theme">
      <ThemeOnBody />
      <nav className="bp-crumbs" aria-label="Breadcrumb">
        <Link href="/">Home</Link>
        <ChevronRight size={15} aria-hidden="true" />
        <Link href="/combos">Combos</Link>
        <ChevronRight size={15} aria-hidden="true" />
        <span aria-current="page">{combo.title}</span>
      </nav>

      <section className="bp-hero">
        <div>
          <div className={`bp-stand cdx-stand n${Math.min(items.length, 4)}`} aria-hidden="true">
            {items.slice(0, 4).map((b, i) => (
              <span key={b.id} className="cdx-cover">
                {b.image && <img src={optImg(b.image, 240)} alt="" fetchPriority={i === 0 ? "high" : undefined} />}
              </span>
            ))}
            {isPair && (
              <span className="cdx-plus">
                <Plus size={26} strokeWidth={3} />
              </span>
            )}
          </div>
          <p className="bp-facts">
            <span>{count} books</span>
            <span>{combo.category}</span>
          </p>
        </div>

        <div>
          <h1>{combo.title} Combo</h1>
          <div className="bp-by">{combo.tagline}</div>
          <div className="bp-price">
            <b>₹{price}</b>
            <s>₹{was}</s>
            <em>{isPair ? `${combo.discountPct}% off together` : `Save ₹${savings}`}</em>
          </div>
          <div className="bp-ctas" ref={ctas}>
            <button type="button" className="bp-btn bp-btn-main" onClick={() => addAll(false)}>
              {added ? <Check size={20} aria-hidden="true" /> : <ShoppingCart size={20} aria-hidden="true" />}
              {added ? "Added" : "Add combo"}
            </button>
            <button type="button" className="bp-btn bp-btn-dark" onClick={() => addAll(true)}>
              <Zap size={19} aria-hidden="true" /> Buy now
            </button>
          </div>

          {/* Where the money is saved */}
          <dl className="cdx-sum">
            <div>
              <dt>Bought separately</dt>
              <dd>₹{sum}</dd>
            </div>
            {isPair && (
              <div className="off">
                <dt>Combo discount ({combo.discountPct}%)</dt>
                <dd>−₹{comboOff}</dd>
              </div>
            )}
            <div className="all">
              <dt>Combo price</dt>
              <dd>₹{price}</dd>
            </div>
          </dl>
          <p className="cdx-note">
            You save <b>₹{savings}</b> on the ₹{mrp} MRP
            {isPair ? ". The combo discount comes off by itself in your bag" : ""}.
          </p>
        </div>
      </section>

      <section className="bp-promise" aria-label="Delivery and payment">
        <ul>
          <li>
            <Truck size={24} aria-hidden="true" />
            <span>
              <b>Free delivery</b>
              <small>on orders from ₹249</small>
            </span>
          </li>
          <li>
            <Wallet size={24} aria-hidden="true" />
            <span>
              <b>UPI or cash</b>
              <small>pay now or on delivery</small>
            </span>
          </li>
          <li>
            <RotateCcw size={24} aria-hidden="true" />
            <span>
              <b>7-day</b>
              <small>replacement if damaged or wrong</small>
            </span>
          </li>
          <li>
            <Package size={24} aria-hidden="true" />
            <span>
              <b>Genuine</b>
              <small>new copies, packed together</small>
            </span>
          </li>
        </ul>
      </section>

      <section className="bp-sec">
        <h2>What&apos;s in this combo</h2>
        <div className="cdx-books">
          {items.map((b) => (
            <Link key={b.id} href={`/books/${slugify(b.name)}`}>
              <span className="cdx-pic">{b.image && <img src={optImg(b.image, 128)} alt={`${b.name} book cover`} loading="lazy" />}</span>
              <span className="cdx-tx">
                <strong>{b.name}</strong>
                {b.author && <span>by {b.author}</span>}
                <span>
                  <b>₹{b.discountedPrice}</b>
                  {b.originalPrice > b.discountedPrice && <s>₹{b.originalPrice}</s>}
                </span>
              </span>
              <ChevronRight size={20} aria-hidden="true" />
            </Link>
          ))}
        </div>
      </section>

      <div className="bp-sec bp-two bp-two-even">
        {about.length > 0 && (
          <section className="cdx-about">
            <h2>Why read these together</h2>
            {about.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </section>
        )}
        {faqs.length > 0 && (
          <section>
            <h2>Frequently asked questions</h2>
            <div className="bp-faq">
              {faqs.map((f, i) => (
                <details key={f.q} open={i === 0}>
                  <summary>
                    <h3>{f.q}</h3>
                    <ChevronDown size={17} aria-hidden="true" />
                  </summary>
                  <p>{f.a}</p>
                </details>
              ))}
            </div>
          </section>
        )}
      </div>

      {related.length > 0 && (
        <section className="bp-sec bp-tint cdx-more">
          <div className="bp-head">
            <h2>{isPair ? "More 2-book combos" : "More combos like this"}</h2>
            <Link href="/combos" className="bp-link">
              See all <ArrowRight size={17} aria-hidden="true" />
            </Link>
          </div>
          <div className="lc-row">
            {related.map((c) => (
              <ComboCard key={c.id} combo={c} />
            ))}
          </div>
        </section>
      )}

      {/* Buying bar on phones */}
      <div className={`bp-bar${tucked ? " tucked" : ""}`}>
        <div className="bp-bar-in" inert={tucked}>
          <div className="bp-bar-price">
            <b>₹{price}</b>
            <span>
              <s>₹{was}</s>
            </span>
          </div>
          <div className="bp-bar-two">
            <button type="button" className="bp-bar-cta line" onClick={() => addAll(false)}>
              {added ? "Added" : "Add combo"}
            </button>
            <button type="button" className="bp-bar-cta" onClick={() => addAll(true)}>
              Buy now
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
