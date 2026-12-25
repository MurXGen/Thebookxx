"use client";
import { ChevronDown } from "lucide-react";

// Same choices as the live homepage's rows
export const PRICES = { all: "Any price", 199: "Under ₹199", 299: "Under ₹299", 499: "Under ₹499", 999: "Under ₹999" };
export const SORTS = { featured: "Featured", low: "Price: low to high", high: "Price: high to low", save: "Biggest saving" };
const SHORT = { low: "Lowest price", high: "Highest price", save: "Top savings" }; // on the closed button

const cost = (b) => Number(b.discountedPrice) || 0;
const saved = (b) => Math.max(0, (Number(b.originalPrice) || 0) - cost(b));
const BY = { low: (a, b) => cost(a) - cost(b), high: (a, b) => cost(b) - cost(a), save: (a, b) => saved(b) - saved(a) };
const fits = (b, price) => price === "all" || cost(b) <= Number(price);

// Sold-out books always go last.
export function filterBooks(books, { price, sort }) {
  const list = books.filter((b) => fits(b, price));
  if (BY[sort]) list.sort(BY[sort]);
  return [...list.filter((b) => b.stock !== 0), ...list.filter((b) => b.stock === 0)];
}

// The words set the button's width; the real (native) select lies over them.
function Pick({ label, value, base, options, short, off, onChange }) {
  return (
    <label className={`bf-pick${value === base ? "" : " on"}`}>
      <span aria-hidden="true">{short?.[value] || options[value]}</span>
      <ChevronDown size={16} aria-hidden="true" />
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)}>
        {(off ? ["all", 199, 299, 499, 999] : Object.keys(options)).map((k) => (
          <option key={k} value={k} disabled={off?.(String(k))}>
            {options[k]}
          </option>
        ))}
      </select>
    </label>
  );
}

// `books` is the unfiltered list, so prices nothing matches can't be picked.
export default function BookFilters({ books, value, onChange, what }) {
  const oneRupee = books.every((b) => cost(b) === 1);
  const sorts = oneRupee ? { featured: SORTS.featured, save: SORTS.save } : SORTS;
  return (
    <div className="bf">
      {!oneRupee && (
        <Pick
          label={`Price, ${what}`}
          value={value.price}
          base="all"
          options={PRICES}
          off={(k) => k !== "all" && !books.some((b) => fits(b, k))}
          onChange={(price) => onChange({ ...value, price })}
        />
      )}
      <Pick label={`Sort, ${what}`} value={value.sort} base="featured" options={sorts} short={SHORT} onChange={(sort) => onChange({ ...value, sort })} />
    </div>
  );
}
