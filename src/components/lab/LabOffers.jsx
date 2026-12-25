"use client";
import "./LabExtras.styles.css";
import { useState } from "react";
import { ArrowRight, Gift } from "lucide-react";
import Whiskers from "@/components/lab/Whiskers";
import OfferSheet from "@/components/UI/OfferSheet";
import { useStore } from "@/context/StoreContext";
import { books } from "@/utils/book";
import { getCartOffers } from "@/utils/cartOffers";

const flats = getCartOffers(false).filter((o) => o.type === "flat");

// The scratch card, above the hero's search buttons
export function ScratchButton() {
  return (
    <div className="lo lo-top">
      {/* PincodeModal listens for this and runs the scratch card */}
      <button type="button" className="lo-gift" onClick={() => window.dispatchEvent(new Event("tbx:open-scratch"))} data-no-busy>
        <Whiskers />
        <span className="lo-ic" aria-hidden="true"><Gift size={27} /></span>
        <span className="lo-say">
          <b>Scratch &amp; win up to ₹100</b>
          <span>Every order wins.</span>
        </span>
        <ArrowRight size={22} />
      </button>
    </div>
  );
}

// The "spend more, save more" steps
export default function LabOffers() {
  const { cart } = useStore();
  const [open, setOpen] = useState(false);
  const inBag = cart.map((i) => ({ b: books.find((x) => x.id === i.id), qty: i.qty || 1 })).filter((x) => x.b);
  const amount = inBag.reduce((s, x) => s + (x.b.discountedPrice || 0) * x.qty, 0);
  const hasOne = inBag.some((x) => x.b.discountedPrice === 1);

  return (
    <>
      <div className="lo">
        <button type="button" className="lo-tiers" onClick={() => setOpen(true)} data-no-busy>
          <span className="lo-say">
            <b>Up to 50% off</b>
            <span>Plus {flats.slice(0, 2).map((o) => `₹${o.value} off from ₹${o.target}`).join(", ")}</span>
          </span>
          <ArrowRight size={22} />
        </button>
      </div>
      <OfferSheet open={open} onClose={() => setOpen(false)} offers={getCartOffers(hasOne)} amount={amount} hasOneRupee={hasOne} />
    </>
  );
}
