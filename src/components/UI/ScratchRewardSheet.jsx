"use client";
import "./ScratchRewardSheet.styles.css";

// The scratch card, on the shared slide-up sheet. Scratching it shows the reward
// and calls `onScratch`, which credits the wallet. Used after sharing a number,
// after an order and after a review.
import { createPortal } from "react-dom";
import { AnimatePresence } from "framer-motion";
import { Gift, Hand } from "lucide-react";
import useInBrowser from "@/lib/useInBrowser";
import ScratchCard from "./ScratchCard";
import Sheet from "./Sheet";

export default function ScratchRewardSheet({
  open,
  onClose,
  onViewProfile,
  eligible = true,
  reward = 0,
  scratched = false,
  onScratch,
  note,
  // Optional copy (the review page uses its own words).
  badge = "Your card is ready",
  loseTitle = "Better luck tomorrow",
  loseSub = "Thanks for joining TheBookX",
  wonSub = "Wallet cash for your next order",
  ctaLabel,
}) {
  const inBrowser = useInBrowser();
  if (!inBrowser) return null;
  return createPortal(
    <AnimatePresence>
      {open && (
        <Sheet
          onClose={onClose}
          z={10060}
          className="srs"
          icon={<Gift aria-hidden="true" />}
          title={!scratched ? badge : eligible ? `You won ₹${reward}!` : loseTitle}
          sub={!scratched ? "Scratch the card to reveal your wallet reward." : eligible ? wonSub : loseSub}
        >
          <div className={`srs-card${eligible ? "" : " lose"}`}>
            <ScratchCard
              width={290}
              height={200}
              cover="festive"
              revealIcon={eligible ? "₹" : "🎁"}
              revealText={eligible ? `₹${reward}` : loseTitle}
              revealSub={eligible ? "Added to your TheBookX wallet" : ""}
              onComplete={onScratch}
            />
          </div>
          {scratched ? (
            <>
              {note && <div className="srs-note">{note}</div>}
              <button type="button" className="pri-big-btn width100" onClick={onViewProfile || onClose}>
                {ctaLabel || (onViewProfile ? "View my profile" : "Awesome, thanks!")}
              </button>
            </>
          ) : (
            <>
              <p className="srs-hint">
                <Hand size={18} aria-hidden="true" /> Swipe your finger across the card
              </p>
              <button type="button" className="srs-later" onClick={onClose}>
                Maybe later
              </button>
            </>
          )}
        </Sheet>
      )}
    </AnimatePresence>,
    document.body,
  );
}
