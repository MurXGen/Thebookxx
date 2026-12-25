import { getCatalogueData, getBooksByCategory } from "@/utils/catalogueUtils";

export function slugify(text) {
  return text
    ?.toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

// Every category with its cheapest price and three covers, for /books and /category.
export function categoryShelves() {
  return getCatalogueData().map((cat) => {
    const list = getBooksByCategory(cat.key).filter((b) => b.stock !== 0);
    // "From ₹X": cheapest regular-priced book (₹1 deals are shown separately).
    const prices = list.map((b) => b.discountedPrice).filter((p) => p > 1);
    return {
      key: cat.key,
      slug: slugify(cat.key),
      label: cat.label,
      count: cat.count,
      from: prices.length ? Math.min(...prices) : null,
      covers: list
        .filter((b) => typeof b.image === "string" && b.image)
        .slice(0, 3)
        .map((b) => b.image),
    };
  });
}
