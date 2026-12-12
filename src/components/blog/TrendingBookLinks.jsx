import Link from "next/link";
import { books } from "@/utils/book";
import { slugify } from "@/lib/bookSeo";

// Book pages with the most Google impressions (Search Console, Sep–Dec 2026)
// that sit around position 8–11. Plain text links from every blog post pass
// them internal link weight to help them move up to page one.
const TRENDING = [
  "haunting-adeline",
  "a-thousand-splendid-suns",
  "the-curse-of-letting-go",
  "atomic-habits",
  "psycho-cybernetics",
  "a-little-life",
  "the-alchemist",
  "the-off-campus-set",
  "the-silent-patient",
  "project-hail-mary",
  "zero-to-one",
  "shatter-me-series",
];

export default function TrendingBookLinks() {
  const list = TRENDING.map((s) => books.find((b) => slugify(b.name) === s)).filter(
    (b) => b && b.stock !== 0,
  );
  if (!list.length) return null;
  return (
    <nav aria-label="Trending books" style={{ margin: "28px 0 8px" }}>
      <h2 style={{ fontSize: 18, fontWeight: 800, margin: "0 0 10px" }}>Trending books on TheBookX</h2>
      <ul style={{ margin: 0, paddingLeft: 20, lineHeight: 1.9 }}>
        {list.map((b) => (
          <li key={b.id}>
            <Link href={`/books/${slugify(b.name)}`} style={{ color: "#fb8500", fontWeight: 600 }}>
              {b.name}
            </Link>
            {b.author ? ` by ${b.author}` : ""} · ₹{b.discountedPrice}
          </li>
        ))}
      </ul>
    </nav>
  );
}
