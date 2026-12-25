import "./TrendingBookLinks.styles.css";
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
    <nav className="pst-hot" aria-labelledby="pst-hot-h">
      <h2 id="pst-hot-h">Trending books on TheBookX</h2>
      <ul>
        {list.map((b) => (
          <li key={b.id}>
            <Link href={`/books/${slugify(b.name)}`}>{b.name}</Link>
            {b.author ? ` by ${b.author}` : ""} · ₹{b.discountedPrice}
          </li>
        ))}
      </ul>
    </nav>
  );
}
