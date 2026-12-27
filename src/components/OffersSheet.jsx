"use client";
// Behind the gift icon (store navbar and bag): every offer still to claim, one
// row each. It stays open so they can claim more than one, and closes itself
// after the last.
import "./OffersSheet.styles.css";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Bookmark, Check, Gift, Tag, Truck, Zap } from "lucide-react";
import Sheet from "@/components/UI/Sheet";
import { FREE_DELIVERY_OFFER_AT } from "@/utils/cartOffers";
import { etaRangeFor, fmtEtaRange, getDeliveryEta } from "@/lib/deliveryEta";

const expressDates = () => {
  const saved = (k) => {
    try {
      return localStorage.getItem(k) || "";
    } catch {
      return "";
    }
  };
  const range = etaRangeFor({ pincode: saved("delivery_pincode"), city: saved("delivery_city"), state: saved("delivery_state"), faster: true });
  const eta = getDeliveryEta({ range });
  return fmtEtaRange(eta.from, eta.to);
};

const rowsFor = ({ express, delivery, bookmark, coupon }) =>
  [
    express && {
      k: "express",
      icon: Zap,
      name: (
        <>
          Express delivery at{" "}
          <span>
            {express.was > 0 && <s>₹{express.was}</s>} ₹{express.price}
          </span>
        </>
      ),
      text: `Arrives ${expressDates()}. Orders up to ₹999.`,
    },
    delivery && { k: "delivery", icon: Truck, name: "Free delivery", text: `On orders from ₹${FREE_DELIVERY_OFFER_AT}.` },
    bookmark && { k: "bookmark", icon: Bookmark, name: "Free bookmark", text: "Packed with your order." },
    coupon && {
      k: "coupon",
      icon: Tag,
      name: coupon.save > 0 ? `₹${coupon.save} off with ${coupon.code}` : `10% off with ${coupon.code}`,
      text: "On this order.",
    },
  ].filter(Boolean);

// offers: { express: { price, was }, delivery, bookmark, coupon: { code, save } }
// onClaim(key) with the row's key.
export default function OffersSheet({ offers, onClaim, onClose }) {
  const [rows] = useState(() => rowsFor(offers)); // as they were when it opened
  const [done, setDone] = useState([]);
  const all = done.length >= rows.length;
  useEffect(() => {
    if (!all) return;
    const t = setTimeout(onClose, 900);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all]);
  if (typeof document === "undefined") return null;
  return createPortal(
    <Sheet onClose={onClose} z={10050} icon={<Gift aria-hidden="true" />} title="Your offers">
      <ul className="ofs">
        {rows.map(({ k, icon: Icon, name, text }) => {
          const claimed = done.includes(k);
          return (
            <li key={k}>
              <Icon size={24} aria-hidden="true" />
              <span>
                <b>{name}</b>
                <small>{text}</small>
              </span>
              <button
                type="button"
                data-offer={k}
                data-no-busy
                disabled={claimed}
                onClick={() => {
                  setDone((d) => [...d, k]);
                  onClaim(k);
                }}
              >
                {claimed ? (
                  <>
                    <Check size={17} strokeWidth={3} aria-hidden="true" /> Claimed
                  </>
                ) : (
                  "Claim"
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </Sheet>,
    document.body,
  );
}
