import "./page.styles.css";
// app/author/page.js
import { books } from "@/utils/book";
import { getCategoryLabel } from "@/utils/catalogueUtils";
import BrowsePage, { BrowseHero } from "@/components/browse/BrowsePage";
import AuthorsList from "@/components/AuthorsList";

function slugify(text) {
  return text
    ?.toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export const metadata = {
  title: "All Authors — Browse Books by Author | Books Starting at ₹1",
  description:
    "Browse every author at TheBookX and explore all their books. Buy books online at the lowest prices in India — free delivery from ₹249, Cash on Delivery, with books starting at just ₹1.",
  keywords:
    "authors, book authors, browse by author, buy books online India, lowest price books, books starting at ₹1, TheBookX",
  alternates: { canonical: "https://thebookx.in/author" },
  robots: { index: true, follow: true },
  openGraph: {
    title: "All Authors — Browse Books by Author | Books Starting at ₹1",
    description:
      "Explore every author at TheBookX and all their books — lowest prices in India, free delivery from ₹249, books starting at ₹1.",
    url: "https://thebookx.in/author",
    siteName: "TheBookX",
    locale: "en_IN",
    type: "website",
  },
};

export default function AuthorsPage() {
  const authorMap = new Map();
  books.forEach((book) => {
    if (!book.author || book.author === "Unknown") return;
    const slug = slugify(book.author);
    if (!authorMap.has(slug)) {
      authorMap.set(slug, {
        name: book.author,
        slug,
        bookCount: 0,
        genres: new Set(),
        cover: book.image,
      });
    }
    const a = authorMap.get(slug);
    a.bookCount += 1;
    (book.catalogue || []).forEach((c) => {
      if (!["bestseller", "trending", "set"].includes(c)) a.genres.add(c);
    });
  });

  const authors = Array.from(authorMap.values())
    .map((a) => ({ ...a, genres: Array.from(a.genres) }))
    .sort((x, y) => y.bookCount - x.bookCount || x.name.localeCompare(y.name));

  const totalBooks = books.filter(
    (b) => b.author && b.author !== "Unknown",
  ).length;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "All Authors | TheBookX",
    description:
      "Browse every author at TheBookX and explore all their books, with books starting at ₹1.",
    url: "https://thebookx.in/author",
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: authors.length,
      itemListElement: authors.slice(0, 100).map((a, i) => ({
        "@type": "ListItem",
        position: i + 1,
        url: `https://thebookx.in/author/${a.slug}`,
        name: a.name,
      })),
    },
  };

  return (
    <BrowsePage>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <BrowseHero crumbs={[{ label: "Authors" }]} title="Our Authors" mark="Authors">
        <p>
          Browse {authors.length} authors and {totalBooks}+ books — buy online
          at the lowest prices, starting at just ₹1.
        </p>
      </BrowseHero>
      <AuthorsList authors={authors.map((a) => ({ ...a, genres: undefined, genre: a.genres[0] ? getCategoryLabel(a.genres[0]) : "" }))} />
    </BrowsePage>
  );
}
