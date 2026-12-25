"use client";
// "Unlock more rewards": opened from the cart bar, the bag and the homepage sale line.
import Link from "next/link";
import { createPortal } from "react-dom";
import { AnimatePresence } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Sheet from "./Sheet";
import OfferTierList from "./OfferTierList";

// On <body>: the cart bar clips and moves with a transform, which would trap it.
export default function OfferSheet({ open, onClose, offers, amount, hasOneRupee }) {
  if (typeof document === "undefined") return null;
  const next = offers.filter((o) => o.target > amount).sort((a, b) => a.target - b.target)[0];
  return createPortal(
    <AnimatePresence>
      {open && (
        <Sheet
          onClose={onClose}
          title="Unlock more rewards"
          sub={
            next ? (
              <>Bag ₹{amount}. Add <b>₹{next.target - amount}</b> for {next.reward}</>
            ) : (
              <>Bag ₹{amount}. Every reward is unlocked.</>
            )
          }
        >
          <OfferTierList offers={offers} amount={amount} hasOneRupee={hasOneRupee} />
          <Link href="/books" className="pri-big-btn width100" onClick={onClose}>
            Add more books <ArrowRight size={19} />
          </Link>
        </Sheet>
      )}
    </AnimatePresence>,
    document.body,
  );
}
