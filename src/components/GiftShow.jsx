"use client";
// The two free gifts: the parcel and the bookmark on the packing table, filmed from
// a slowly moving camera, each with its own FREE card in front of it.
import PromoShow from "@/components/PromoShow";

const FILM = { still: "/gifts/gifts-real.webp", clip: "/gifts/gifts-real.mp4" };

// The picture is there before the sheet slides up; the clip fades in over it
export const loadGiftSheets = () => {
  new Image().src = FILM.still;
};

export default function GiftShow({ onApply, onClose }) {
  return (
    <PromoShow
      film={FILM}
      tab="2 free gifts"
      title="Two free gifts: free delivery and a free bookmark"
      words={
        <div className="gs-w1">
          <b>Your 2 gifts are here</b>
          <span className="gs-pill">
            <i>₹0</i> delivery <em /> <i>₹0</i> bookmark
          </span>
        </div>
      }
      claim="Claim my free gifts"
      onApply={onApply}
      onClose={onClose}
    />
  );
}
