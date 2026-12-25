"use client";
// /1rupee: the ₹1 shelf. Once a ₹1 book is in the bag (one per order), the
// shelf changes to every other book, so the shopper can keep adding.
import { useEffect, useMemo, useRef } from "react";
import { RotateCcw, Truck, Wallet } from "lucide-react";
import BookCard from "@/components/BookCard";
import { BrowseHero } from "@/components/browse/BrowsePage";
import LabBooks from "@/components/lab/LabBooks";
import { useStore } from "@/context/StoreContext";
import useInBrowser from "@/lib/useInBrowser";
import { books } from "@/utils/book";

const PRICE = new Map(books.map((b) => [b.id, b.discountedPrice]));

export default function OneRupeeExperience() {
  const { cart } = useStore();
  const inBrowser = useInBrowser();
  const shelf = useMemo(() => books.filter((b) => b.discountedPrice === 1 && b.stock > 0), []);
  const picked = inBrowser && cart.some((i) => PRICE.get(i.id) === 1);

  // The shelf just changed under the shopper's finger: show the new one from its top.
  const top = useRef(null);
  const was = useRef(null);
  useEffect(() => {
    if (was.current === false && picked && inBrowser) {
      const y = top.current.getBoundingClientRect().top;
      if (y < 0) window.scrollTo({ top: window.scrollY + y - (document.querySelector(".ln")?.offsetHeight || 0), behavior: "instant" });
    }
    if (inBrowser) was.current = picked;
  }, [picked, inBrowser]);

  return (
    <>
      <div className="br-oneup">
        <BrowseHero
          crumbs={[{ label: "Books at ₹1" }]}
          title="Bestselling books at just ₹1"
          mark="just ₹1"
          side={<span className="br-coin" aria-hidden="true">₹1</span>}
        >
          <p>
            {picked
              ? "Your ₹1 book is in the bag. Add a few more to unlock free delivery across India."
              : "Pick a genuine book for a single rupee, then add more to unlock free delivery across India."}
          </p>
          <ul className="br-promises">
            <li><Truck size={19} aria-hidden="true" /> Free delivery*</li>
            <li><Wallet size={19} aria-hidden="true" /> Cash on Delivery</li>
            <li><RotateCcw size={19} aria-hidden="true" /> 7-day replacement</li>
          </ul>
        </BrowseHero>
      </div>
      <div ref={top} />
      {picked ? (
        <div className="br-one">
          <LabBooks />
        </div>
      ) : (
        <section className="lk br-one" aria-labelledby="one-h">
          <h2 id="one-h">Grab yours for ₹1</h2>
          {shelf.length > 0 ? (
            <div className="lk-grid">
              {shelf.map((b) => (
                <BookCard key={b.id} book={b} />
              ))}
            </div>
          ) : (
            <p className="lk-none">Our ₹1 books are sold out for now. Check back soon!</p>
          )}
        </section>
      )}
    </>
  );
}
