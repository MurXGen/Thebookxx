"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { combos, clarityCombos, bookPairCombos, COMBO_CATEGORIES } from "@/utils/combos";
import BrowsePage, { BrowseHero } from "@/components/browse/BrowsePage";
import ComboCard from "@/components/ComboCard";

// Cards come in batches as you scroll (every combo URL is also in the page's
// ItemList JSON-LD and the sitemap, so crawlers see them all).
const BATCH = 12;
const TABS = ["All", ...COMBO_CATEGORIES];

export default function CombosClient() {
  const [active, setActive] = useState("All");
  const [shown, setShown] = useState(BATCH);
  const more = useRef(null);
  const top = useRef(null);
  const tabs = useRef(null);
  const list = useMemo(() => (active === "All" ? combos : combos.filter((c) => c.category === active)), [active]);

  useEffect(() => {
    if (!more.current || shown >= list.length) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setShown((n) => n + BATCH), { rootMargin: "800px 0px" });
    io.observe(more.current);
    return () => io.disconnect();
  }, [shown, list.length]);

  const openTab = (tab, btn) => {
    setActive(tab);
    setShown(BATCH);
    const row = tabs.current;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    row.scrollTo({ left: btn.offsetLeft - (row.clientWidth - btn.offsetWidth) / 2, behavior: calm });
    // Changed from far down the list: start the new one from its top.
    const y = top.current.getBoundingClientRect().top;
    if (y < 0) window.scrollTo({ top: window.scrollY + y - (document.querySelector(".ln")?.offsetHeight || 0), behavior: "instant" });
  };

  return (
    <BrowsePage>
      <BrowseHero crumbs={[{ label: "Combos" }]} title="Book Combo Offers — Buy Together & Save" mark="Save">
        <p>
          {clarityCombos.length} Art of Clarity combos and {bookPairCombos.length} 2-book bestseller combos at 10% off, plus{" "}
          {combos.length - clarityCombos.length - bookPairCombos.length} handpicked bundles. One tap puts the whole set in your
          bag, with Cash on Delivery and free delivery from ₹249.{" "}
          <Link href="/book-sets">Looking for a whole series? Shop box sets</Link>
        </p>
      </BrowseHero>

      <section className="lk br-list" aria-label="All combos">
        <div ref={top} />
        <div className="lk-bar">
          <div className="lk-tabs" ref={tabs} role="group" aria-label="Combo categories">
            {TABS.map((t) => (
              <button key={t} type="button" aria-pressed={t === active} onClick={(e) => openTab(t, e.currentTarget)} data-no-busy>
                <span>{t}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="lk-line">
          <p role="status">
            <b>{list.length}</b> {list.length === 1 ? "combo" : "combos"}
          </p>
        </div>
        <div className="br-combos">
          {list.slice(0, shown).map((c) => (
            <ComboCard key={c.id} combo={c} />
          ))}
        </div>
        {shown < list.length && <div ref={more} style={{ height: 1 }} aria-hidden="true" />}
        <p className="lk-end">
          <Link href="/books">
            Browse single books <ArrowRight size={17} />
          </Link>
        </p>
      </section>
    </BrowsePage>
  );
}
