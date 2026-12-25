"use client";
import "./OfferTierList.styles.css";

import { Check, Lock, Sparkles, Truck } from "lucide-react";
import { useStore } from "@/context/StoreContext";
import { showToast } from "@/context/ToastContext";
import { resolveAppliedOffer } from "@/utils/cartOffers";

// Reward tiers for the "Unlock more rewards" sheets. Free delivery applies by
// itself once reached; flat ₹-off rewards unlock by cart value and then need a
// tap on Apply (only one can be active — applying another replaces it).
export default function OfferTierList({ offers = [], amount = 0, hasOneRupee = false }) {
  const { appliedOfferValue, applyOffer, removeOffer } = useStore();
  const applied = resolveAppliedOffer(amount, hasOneRupee, appliedOfferValue);

  return (
    <ul className="otl" aria-label="Cart rewards">
      {offers.map((o, i) => {
        // The line down to this step fills as the bag moves from the last step to it
        const from = offers[i - 1]?.target ?? 0;
        const prevFill = Math.min(100, Math.max(0, ((amount - from) / (o.target - from)) * 100));
        const unlocked = amount >= o.target;
        const left = Math.max(o.target - amount, 0);
        const isFlat = o.type === "flat";
        const isApplied = isFlat && applied?.value === o.value;
        const state = !unlocked ? "locked" : isApplied ? "applied" : isFlat ? "ready" : "auto";
        return (
          <li key={`${o.type}-${o.target}`} className={`offer-tier${unlocked ? " done" : ""}`} style={{ "--fill": `${prevFill}%` }}>
            <span className="offer-tier-ic" aria-hidden="true">
              {state === "locked" ? (
                <Lock size={19} />
              ) : state === "ready" ? (
                <Sparkles size={20} />
              ) : isFlat ? (
                <Check size={20} />
              ) : (
                <Truck size={20} />
              )}
            </span>
            <span className="offer-tier-main">
              <span className="offer-tier-reward">{o.reward}</span>
              <span className="offer-tier-note">
                {state === "locked"
                  ? `Add ₹${left} more (from ₹${o.target})`
                  : state === "applied"
                    ? `Applied. You save ₹${o.value}`
                    : state === "ready"
                      ? "Unlocked, ready to use"
                      : "Unlocked and already applied"}
              </span>
            </span>
            {state === "ready" && (
              <button
                type="button"
                className="otl-btn"
                onClick={() => {
                  applyOffer(o.value);
                  showToast(`${o.reward} applied 🎉 You save ₹${o.value}`, "success");
                }}
              >
                Apply
              </button>
            )}
            {state === "applied" && (
              <button
                type="button"
                className="otl-btn otl-btn-on"
                onClick={() => {
                  removeOffer();
                  showToast(`${o.reward} removed`, "info");
                }}
                aria-label={`Remove ${o.reward}`}
              >
                <Check size={16} strokeWidth={3} /> Applied
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
}
