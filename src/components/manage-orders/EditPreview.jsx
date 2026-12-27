"use client";
import React, { useState } from "react";
import { ArrowRight, ChevronUp } from "lucide-react";

const inr = (n) => `₹${Math.round(n || 0).toLocaleString("en-IN")}`;
const signed = (n) => (n < 0 ? `−${inr(-n)}` : inr(n));

// Every line of a bill from computeEditBreakdown, discounts as minus amounts.
const billRows = (b) => [
  ["Total MRP", b.mrp],
  ["Books total", b.subtotal],
  [b.isHandling ? "Handling & Care" : "Delivery fee", b.delivery],
  ["Gift wrap", b.giftFee],
  ["Bookmarks", b.bookmarkFee],
  ["Safe packaging", b.packFee],
  ["QuickReads", b.quickReadsTotal],
  ["Discount", -b.offerDiscount],
  ["Coupon", -b.couponDiscount],
  ["Wallet used", -b.walletApplied],
  ["COD fee", b.codFee],
  ["Other charges", b.adjust],
  ["Total amount", b.total],
  ["Paid online (advance)", b.advancePaid ? b.advanceAmount : 0],
  ["Collect at door", b.codCollectible],
];
// The bill lines that differ, as { label, from, to }.
export function billChanges(before, now) {
  const a = new Map(billRows(before));
  const z = new Map(billRows(now));
  return [...new Set([...a.keys(), ...z.keys()])]
    .map((label) => ({ label, a: Math.round(a.get(label) || 0), z: Math.round(z.get(label) || 0) }))
    .filter((r) => r.a !== r.z)
    .map((r) => ({ label: r.label, from: signed(r.a), to: signed(r.z), bill: true }));
}

// Earlier bill beside the bill as it will be saved.
export function BillCompare({ before, now }) {
  const diff = now.total - before.total;
  const same = diff === 0 && now.codCollectible === before.codCollectible;
  const side = (title, b, cur) => (
    <div className={`mo-cmp-side${cur ? " now" : ""}`}>
      <small>{title}</small>
      <b>{inr(b.total)}</b>
      <span>{b.isCOD ? `Collect ${inr(b.codCollectible)}` : "Paid online"}</span>
    </div>
  );
  return (
    <div className={`mo-cmp${same ? " same" : ""}`} aria-live="polite">
      {side("Earlier", before)}
      <i aria-hidden="true">
        <ArrowRight size={16} />
      </i>
      {side("Now", now, true)}
      <p>
        {diff
          ? `Customer pays ${inr(Math.abs(diff))} ${diff > 0 ? "more" : "less"}`
          : same
            ? "Bill not changed"
            : "Same total, only the amount at the door changes"}
      </p>
    </div>
  );
}

// Footer line that opens into the full list: what it was → what it will be.
export function ChangeReview({ changes }) {
  const [open, setOpen] = useState(false);
  if (!changes.length) return <div className="mo-edit-changes none">No changes yet</div>;
  const names = changes.map((c) => c.label);
  return (
    <div className="mo-rev">
      <button type="button" className="mo-rev-btn" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <span aria-live="polite">
          {changes.length} change{changes.length === 1 ? "" : "s"}: {names.slice(0, 3).join(", ")}
          {names.length > 3 ? "…" : ""}
        </span>
        <em>
          {open ? "Hide" : "Review"} <ChevronUp size={14} aria-hidden="true" />
        </em>
      </button>
      {open && (
        <dl className="mo-rev-list">
          {changes.map((c) => (
            <div key={c.label}>
              <dt>{c.label}</dt>
              <dd>
                {c.from ? <s>{c.from}</s> : <span>Empty</span>}
                <ArrowRight size={13} aria-label="to" />
                <b>{c.to || "Empty"}</b>
              </dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
