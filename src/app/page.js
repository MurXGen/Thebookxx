// The homepage. Its title, description, canonical and share tags come from the root layout.
import { Funnel_Display, Funnel_Sans } from "next/font/google";
import ThemeOnBody from "@/components/lab/ThemeOnBody";
import Navbar from "@/components/Navbar";
import LabHero from "@/components/lab/LabHero";
import NewYear from "@/components/lab/NewYear";
import LabReviews from "@/components/lab/LabReviews";
import LabShelves from "@/components/lab/LabShelves";
import LabBooks from "@/components/lab/LabBooks";
import QuickReadsPromo from "@/components/QuickReadsPromo";
import InvoiceParamModal from "@/components/InvoiceParamModal";
import PincodeModal from "@/components/UI/PincodeModal";
import CartBar from "@/components/CartBar";
import HomeDock from "@/components/HomeDock";
import MobileBottomNav from "@/components/MobileBottomNav";
import InstallPWA from "@/components/InstallPWA";
import Link from "next/link";
import { unstable_cache } from "next/cache";
import { books } from "@/utils/book";
import { fetchSheetReviews } from "@/utils/reviewForm";

const display = Funnel_Display({
  subsets: ["latin", "latin-ext"], // latin-ext carries the ₹ sign
  weight: ["500", "600", "700", "800"],
  variable: "--lab-display",
  display: "swap",
});
const sans = Funnel_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600", "700"],
  variable: "--lab-sans",
  display: "swap",
});

const ORIGIN = "https://thebookx.in";
const slugify = (t) =>
  String(t || "").toLowerCase().trim().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
const coverOf = (b) => (typeof b.image === "string" ? b.image : b.image?.src || "");

// Hand-picked ids (flat, front-on covers stand best on the shelf) first, topped up from the catalogue if one goes out of stock.
const SHELVES = [
  { key: "best", label: "Bestsellers", all: "/category/bestseller", ids: ["bk-037", "bk-017", "bk-012", "bk-022", "bk-002", "bk-045"], fill: (b) => b.catalogue?.includes("bestseller") },
  { key: "fiction", label: "Fiction", all: "/category/fiction", ids: ["bk-041", "bk-021", "bk-008", "bk-062", "bk-042", "bk-047"], fill: (b) => b.catalogue?.includes("fiction") },
  { key: "self", label: "Self-help", all: "/category/self-help", ids: ["bk-036", "bk-009", "bk-095", "bk-034", "bk-030", "bk-035"], fill: (b) => b.catalogue?.includes("self-help") },
  { key: "one", label: "₹1 books", all: "/1rupee", ids: ["bk-180", "bk-177", "bk-174", "bk-179", "bk-809", "bk-175"], fill: (b) => b.discountedPrice === 1 },
];

const ok = (b) => b && coverOf(b) && b.stock !== 0;
const shelves = SHELVES.map(({ key, label, all, ids, fill }) => {
  const picked = ids.map((id) => books.find((b) => b.id === id)).filter(ok);
  const have = new Set(picked.map((b) => b.id));
  const rest = books.filter((b) => ok(b) && !have.has(b.id) && fill(b) && (key === "one" || b.discountedPrice > 1));
  return {
    key,
    label,
    all,
    books: [...picked, ...rest].slice(0, 6).map((b) => ({
      id: b.id,
      name: b.name.replace(/\s*\(price drop\)/i, ""),
      author: b.author || "",
      price: b.discountedPrice,
      mrp: b.originalPrice || 0,
      cover: coverOf(b),
      href: `/books/${slugify(b.name)}`,
    })),
  };
}).filter((s) => s.books.length >= 3);

// Readers' top picks, then the books standing on the first shelf
const picks = ["The Metamorphosis", "The Art of Clarity", "Did You Ever Love Me?"]
  .map((n) => books.find((b) => b.name === n))
  .filter(ok)
  .map((b) => ({ id: b.id, name: b.name, author: b.author || "", price: b.discountedPrice, cover: coverOf(b), href: `/books/${slugify(b.name)}` }));
const featured = [...picks, ...(shelves[0]?.books || []).filter((b) => !picks.some((p) => p.id === b.id))];

// Structured data: site search + featured books
const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "WebSite",
      "@id": `${ORIGIN}/#website`,
      url: ORIGIN,
      name: "TheBookX",
      description:
        "Buy books online in India starting at ₹1 — bestsellers, self-help & fiction with free delivery from ₹249, Cash on Delivery and 7-day replacement.",
      potentialAction: {
        "@type": "SearchAction",
        target: `${ORIGIN}/?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@type": "ItemList",
      name: "Readers' top picks on TheBookX",
      itemListElement: featured.map((b, i) => ({
        "@type": "ListItem",
        position: i + 1,
        item: {
          "@type": "Book",
          name: b.name,
          ...(b.author ? { author: { "@type": "Person", name: b.author } } : {}),
          image: /^https?:/i.test(b.cover) ? b.cover : `${ORIGIN}${b.cover}`,
          url: `${ORIGIN}${b.href}`,
          offers: {
            "@type": "Offer",
            price: String(b.price),
            priceCurrency: "INR",
            availability: "https://schema.org/InStock",
            url: `${ORIGIN}${b.href}`,
          },
        },
      })),
    },
  ],
};

// Only what readers really sent through /review (never the written-in seed
// reviews), as totals, refreshed hourly. Throwing keeps a failed read uncached.
const readRating = unstable_cache(
  async () => {
    const list = await fetchSheetReviews();
    if (!list.length) throw new Error("no reviews read");
    const avg = list.reduce((sum, r) => sum + r.rating, 0) / list.length;
    return { avg: Math.round(avg * 10) / 10, count: list.length };
  },
  ["home-reader-rating"],
  { revalidate: 3600 },
);

// The New Year scene goes by itself after 15 January 2027 (India time).
const isNewYear = () => Date.now() < Date.parse("2027-01-16T00:00:00+05:30");
const isBefore2027 = () => Date.now() < Date.parse("2027-01-01T00:00:00+05:30");

export default async function HomePage() {
  const rating = await readRating().catch(() => null);
  return (
    <main className={`lab ${display.variable} ${sans.variable}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ThemeOnBody fonts={`${display.variable} ${sans.variable}`} />
      {/* Receipt for ?orderID= links */}
      <InvoiceParamModal />
      <Navbar />
      {/* Returning shoppers: their bag and recent orders */}
      {/* "Your activity" (HomeResumeStrip) is hidden for now. */}
      <LabHero
        rating={rating}
        shelves={shelves}
        titleCount={Math.floor(books.length / 100) * 100}
        banner={isNewYear() && <NewYear key="ny" before={isBefore2027()} />}
      >
        {/* Links and words for search engines and screen readers, as on the page before */}
        <div className="hero-words">
          <h2>
            Buy bestselling books online in India at the lowest prices — starting at ₹1 with free delivery from ₹249,
            Cash on Delivery and 7-day replacement.
          </h2>
          <p>Popular books on TheBookX:</p>
          <ul>
            {picks.map((b) => (
              <li key={b.id}>
                <Link href={b.href}>
                  Buy {b.name}
                  {b.author ? ` by ${b.author}` : ""} online at ₹{b.price}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/books">Browse all books from ₹1</Link>
            </li>
            <li>
              <Link href="/1rupee">Bestsellers at just ₹1</Link>
            </li>
          </ul>
        </div>
      </LabHero>
      <LabReviews rating={rating} />
      <LabShelves />
      <QuickReadsPromo />
      {/* The short About section (LabAbout) is hidden for now: /about-us covers it. */}
      <LabBooks />

      {/* Scratch card, opened from the hero's gift */}
      <PincodeModal />
      <CartBar tab="books" />
      {/* WhatsApp + jump to a section */}
      <HomeDock />
      <MobileBottomNav />
      <InstallPWA />
    </main>
  );
}
