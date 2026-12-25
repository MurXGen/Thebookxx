"use client";
import "./page.styles.css";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Heart } from "lucide-react";
import AccountFrame from "@/components/account/AccountFrame";
import BookCard from "@/components/BookCard";
import CartBar from "@/components/CartBar";
import MobileBottomNav from "@/components/MobileBottomNav";
import { useStore } from "@/context/StoreContext";
import { books } from "@/utils/book";

const noop = () => () => {};

export default function WishlistPage() {
  const { wishlist } = useStore();
  // The wishlist lives in the browser, so the server can only draw the frame.
  const ready = useSyncExternalStore(noop, () => true, () => false);
  const wishlistBooks = ready ? books.filter((b) => wishlist.includes(b.id)) : [];
  const n = wishlistBooks.length;

  return (
    <>
      <AccountFrame
        title="Your wishlist"
        mark="wishlist"
        className="wish"
        note={n ? `${n} book${n === 1 ? "" : "s"} saved` : ready ? "Nothing saved yet" : "Loading your books"}
      >
        {n > 0 ? (
          <div className="wish-grid">
            {wishlistBooks.map((b) => (
              <BookCard key={b.id} book={b} />
            ))}
          </div>
        ) : (
          ready && (
            <div className="acct-empty">
              <Heart size={34} strokeWidth={1.7} />
              <h2>Save books for later</h2>
              <p>Tap the heart on any book and it will wait for you here.</p>
              <Link href="/books" className="acct-btn">
                Browse books
              </Link>
            </div>
          )
        )}
      </AccountFrame>
      <CartBar />
      <MobileBottomNav />
    </>
  );
}
