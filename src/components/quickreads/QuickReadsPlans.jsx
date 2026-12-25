"use client";
import "./QuickReadsPlans.styles.css";

import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence } from "framer-motion";
import { Check } from "lucide-react";
import Sheet from "@/components/UI/Sheet";
import {
  QUICKREAD_PRICE,
  SUB_MONTHLY_PRICE,
  SUB_YEARLY_PRICE,
} from "@/data/quickreadsMeta";
import QuickReadsCheckout from "./QuickReadsCheckout";

const QR_LAYER = 2147483000; // above the full-screen reader

/**
 * Plan chooser: one book · unlimited monthly · unlimited yearly.
 * `book` enables the single-book option. onSinglePaid / onSubscribed fire on success.
 */
export default function QuickReadsPlans({
  book,
  onClose,
  onSinglePaid,
  onSubscribed,
}) {
  const [checkoutPlan, setCheckoutPlan] = useState(null); // "single" | "monthly" | "yearly"
  const [picked, setPicked] = useState("monthly");
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const monthlyPerYear = SUB_MONTHLY_PRICE * 12;
  const yearlySaving = monthlyPerYear - SUB_YEARLY_PRICE;

  const plans = [
    book && {
      key: "single",
      title: "Single QuickRead",
      price: QUICKREAD_PRICE,
      unit: "one-time",
      tag: "Just this book, forever",
      bullets: [
        "Lifetime access to this title",
        "Every insight unlocked",
        "Download & save insight cards",
        "Listen with the built-in audio",
      ],
      cta: `Unlock for ₹${QUICKREAD_PRICE}`,
    },
    {
      key: "monthly",
      title: "Unlimited Monthly",
      price: SUB_MONTHLY_PRICE,
      unit: "/month",
      tag: "Every QuickRead, all titles",
      bullets: [
        "Access to the entire catalogue",
        "New books added regularly",
        "Download, save & listen to all",
        "Cancel anytime",
      ],
      cta: "Go Unlimited",
    },
    {
      key: "yearly",
      title: "Unlimited Yearly",
      price: SUB_YEARLY_PRICE,
      unit: "/year",
      tag: "Every QuickRead for 12 months",
      badge: yearlySaving > 0 ? `Save ₹${yearlySaving}` : "Best value",
      bullets: [
        "Everything in Monthly",
        "A full 12 months of access",
        "Lowest price per month",
        "Priority on new releases",
      ],
      cta: "Get Yearly",
    },
  ].filter(Boolean);

  if (!mounted) return null;

  const plan = plans.find((p) => p.key === picked) || plans[0];

  return createPortal(
    <>
      <Sheet
        onClose={onClose}
        z={QR_LAYER}
        title="Choose your plan"
        sub="First 10 insights of every book are free to preview."
        className="qpl"
      >
        <div className="qpl-list" role="radiogroup" aria-label="Plan">
          {plans.map((p) => (
            <label key={p.key} className={`qpl-plan${p.key === plan.key ? " on" : ""}`}>
              <input
                type="radio"
                name="qpl"
                checked={p.key === plan.key}
                onChange={() => setPicked(p.key)}
              />
              <span className="qpl-tx">
                <strong>{p.title}</strong>
                <span>{p.tag}</span>
              </span>
              <span className="qpl-price">
                <b>₹{p.price}</b>
                <span>{p.unit}</span>
                {p.badge && <em>{p.badge}</em>}
              </span>
              {p.key === plan.key && (
                <span className="qpl-gets">
                  {p.bullets.map((b) => (
                    <span key={b}>
                      <Check size={17} aria-hidden="true" /> {b}
                    </span>
                  ))}
                </span>
              )}
            </label>
          ))}
        </div>
        <div className="qpl-foot">
          <button type="button" className="pri-big-btn width100 qpl-go" onClick={() => setCheckoutPlan(plan.key)}>
            {plan.key === "single" ? plan.cta : `${plan.cta} for ₹${plan.price}`}
          </button>
        </div>
      </Sheet>

      <AnimatePresence>
        {checkoutPlan && (
          <QuickReadsCheckout
            items={checkoutPlan === "single" && book ? [book] : []}
            plan={checkoutPlan}
            onClose={() => setCheckoutPlan(null)}
            onPaid={(info) => {
              if (checkoutPlan === "single") onSinglePaid?.(info);
              else onSubscribed?.(info);
            }}
          />
        )}
      </AnimatePresence>
    </>,
    document.body,
  );
}
