"use client";
import "./page.styles.css";

import { useMemo } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowRight, Banknote, ShoppingBag, Truck, Check } from "lucide-react";
import BrowsePage from "@/components/browse/BrowsePage";
import NotFoundView from "@/components/NotFoundView";
import { useStore } from "@/context/StoreContext";
import { showToast } from "@/context/ToastContext";
import { registerCustomBook, buildCustomBook } from "@/utils/customBooks";
import BookCoverImg from "@/components/BookCoverImg";

export default function CustomProductPage() {
  const params = useParams();
  const router = useRouter();
  const code = decodeURIComponent(params?.code || "");
  const { cart, addToCart } = useStore();

  const book = useMemo(() => buildCustomBook(code), [code]);
  const inCart = book ? cart.some((i) => i.id === book.id) : false;

  const add = (goToBag) => {
    if (!book) return;
    registerCustomBook(code); // ensure it resolves in the cart/checkout
    if (!inCart) addToCart(book.id);
    showToast(`“${book.name}” is in your bag`, "success");
    if (goToBag) router.push("/bag");
  };

  if (!book) {
    return (
      <NotFoundView
        code="?"
        title="This link"
        mark="isn't valid"
        text="The product link looks incorrect or expired. Every other book is one tap away."
        primary={{ href: "/books", label: "See all books" }}
        secondary={{ href: "/", label: "Home" }}
      />
    );
  }

  return (
    <BrowsePage>
      <div className="cp">
        <div className="cp-cover">
          {book.image ? (
            <Image src={book.image} alt={book.name} width={300} height={400} priority />
          ) : (
            <BookCoverImg name={book.name} image="" className="cp-cover-fallback" />
          )}
        </div>
        <div className="cp-info">
          <h1>{book.name}</h1>
          <p className="cp-price">₹{book.discountedPrice}</p>
          <div className="cp-actions">
            <button type="button" className="cp-buy" onClick={() => add(true)}>
              Buy now <ArrowRight size={19} />
            </button>
            <button type="button" className="cp-add" onClick={() => add(false)}>
              {inCart ? <Check size={19} /> : <ShoppingBag size={19} />}
              {inCart ? "In your bag" : "Add to bag"}
            </button>
          </div>
          <ul className="cp-perks">
            <li>
              <Truck size={21} aria-hidden="true" /> Free & fast delivery
            </li>
            <li>
              <Banknote size={21} aria-hidden="true" /> Cash on delivery
            </li>
          </ul>
          <Link href="/books" className="cp-browse">
            See all books
          </Link>
        </div>
      </div>
    </BrowsePage>
  );
}
