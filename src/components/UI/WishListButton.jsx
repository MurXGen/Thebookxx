"use client";
import "./WishListButton.styles.css";

import { Heart } from "lucide-react";

export default function WishlistButton({ inWishlist, onClick }) {
  return (
    <button
      onClick={() => onClick()}
      className="add-wishlist"
      style={{ background: "none", border: "none" }}
    >
      {/* Heart Icon — white by default (with shadow) so it reads on covers */}
      <Heart
        size={24}
        fill={inWishlist ? "#ef4444" : "#ffffff"}
        stroke="none"
        style={{
          position: "relative",
          zIndex: 2,
          filter: "drop-shadow(0 1px 3px rgba(0,0,0,0.5))",
        }}
      />
    </button>
  );
}
