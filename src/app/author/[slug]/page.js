import "./page.styles.css";
// app/author/[slug]/page.js
import { getAuthorProfile, getAllAuthorSlugs } from "@/utils/author";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, Award, Globe, Instagram, Linkedin, MapPin, Twitter } from "lucide-react";
import BookCard from "@/components/BookCard";
import BrowsePage, { BrowseFaq, BrowseHero } from "@/components/browse/BrowsePage";
import CoverFan from "@/components/browse/CoverFan";
import { books } from "@/utils/book";
import { getCategoryLabel } from "@/utils/catalogueUtils";

function slugify(text) {
  return text
    ?.toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

// Static params for EVERY author in the catalogue (matches the sitemap).
export async function generateStaticParams() {
  return getAllAuthorSlugs().map((slug) => ({ slug }));
}

// SEO metadata — generic for every author, "Books Starting at ₹1" appended.
// (Root layout adds the "| TheBookX" suffix via its title template.)
export async function generateMetadata({ params }) {
  const { slug } = await params;
  const author = getAuthorProfile(slug);

  if (!author) {
    return { title: "Author Not Found", robots: { index: false } };
  }

  const canonicalUrl = `https://thebookx.in/author/${slug}`;
  const firstBook = author.publishedBooks?.[0];
  const count = author.publishedBooks?.length || 0;

  const title = author.isRich
    ? `${author.name}, Author of “${firstBook?.name}” | Buy Online at Lowest Price | Books Starting at ₹1`
    : `${author.name} Books | Buy ${author.name} Online at Lowest Price | Books Starting at ₹1`;

  const description = author.isRich
    ? `Discover ${author.name}, bestselling author of “${firstBook?.name}”. Browse all books by ${author.name} at TheBookX at the lowest prices in India, with free delivery from ₹249, Cash on Delivery and books starting at just ₹1.`
    : `Browse all ${count} book${count === 1 ? "" : "s"} by ${author.name} at TheBookX. Buy ${author.name}'s titles online at the lowest prices in India, with free delivery from ₹249, Cash on Delivery and books starting at just ₹1.`;

  return {
    title,
    description,
    keywords: `${author.name}, ${author.name} books, buy ${author.name} books online, ${author.name} books lowest price, ${author.name} books online India, cheap books, books starting at ₹1, TheBookX`,
    alternates: { canonical: canonicalUrl },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-image-preview": "large" },
    },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      siteName: "TheBookX",
      locale: "en_IN",
      type: "profile",
      images: [
        author.isRich && author.authorImages?.[0]?.url
          ? {
              url: author.authorImages[0].url,
              width: 1200,
              height: 630,
              alt: author.authorImages[0].alt || author.name,
            }
          : firstBook?.image
            ? {
                url: firstBook.image,
                width: 800,
                height: 800,
                alt: `${firstBook.name} by ${author.name}`,
              }
            : undefined,
      ].filter(Boolean),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [
        author.isRich ? author.authorImages?.[0]?.url : firstBook?.image,
      ].filter(Boolean),
    },
  };
}

// JSON-LD: Person + the author's full book list (ItemList).
function buildStructuredData(author) {
  const canonical = `https://thebookx.in/author/${author.slug}`;
  const person = {
    "@type": "Person",
    "@id": `${canonical}#person`,
    name: author.name,
    url: canonical,
    ...(author.isRich
      ? {
          alternateName: author.alternativeNames || [author.name],
          description: author.bio,
          sameAs: Object.values(author.socialLinks || {}).filter(
            (l) => l && l !== "#",
          ),
          jobTitle: ["Product Designer", "Author"],
          award: author.achievements?.slice(0, 8),
          image: author.authorImages?.map((img) => img.url),
          knowsAbout: author.genres,
        }
      : {
          description: author.bio,
          knowsAbout: author.genres,
          image: author.publishedBooks?.[0]?.image,
        }),
  };

  const itemList = {
    "@type": "ItemList",
    name: `Books by ${author.name}`,
    numberOfItems: author.publishedBooks?.length || 0,
    itemListElement: (author.publishedBooks || []).map((b, i) => ({
      "@type": "ListItem",
      position: i + 1,
      url: `https://thebookx.in/books/${b.slug}`,
      name: b.name,
    })),
  };

  const graph = [person, itemList];

  if (author.isRich && author.faqs?.length > 0) {
    graph.push({
      "@type": "FAQPage",
      "@id": `${canonical}#faq`,
      mainEntity: author.faqs.map((f) => ({
        "@type": "Question",
        name: f.q,
        acceptedAnswer: { "@type": "Answer", text: f.a },
      })),
    });
  }

  // ImageGallery of author + book photos — helps the images rank in Google
  // Images for "The Art of Clarity" and "Murthy Thevar".
  const allImages = [
    ...(author.authorImages || []),
    ...(author.bookImages || []),
  ];
  if (author.isRich && allImages.length > 0) {
    graph.push({
      "@type": "ImageGallery",
      "@id": `${canonical}#gallery`,
      name: `Murthy Thevar and "The Art of Clarity" book gallery`,
      associatedMedia: allImages.map((img) => ({
        "@type": "ImageObject",
        contentUrl: `https://thebookx.in${img.url}`,
        caption: img.alt,
      })),
    });
  }

  return { "@context": "https://schema.org", "@graph": graph };
}

// Row of photos to swipe through; the captions stay for search engines
function Photos({ photos, ahead }) {
  return (
    <div className="ap-photos" tabIndex={0} role="group" aria-label="Photos">
      {photos.map((img, i) => (
        <figure key={img.url}>
          <Image src={img.url} alt={img.alt} title={img.alt} width={240} height={310} loading={i < ahead ? "eager" : "lazy"} />
          {img.caption && <figcaption>{img.caption}</figcaption>}
        </figure>
      ))}
    </div>
  );
}

function Chips({ names }) {
  return (
    <p className="ap-chips">
      {names.map((n) => (
        <Link key={n} href={`/category/${slugify(n)}`}>
          {getCategoryLabel(n)}
        </Link>
      ))}
    </p>
  );
}

const byId = new Map(books.map((b) => [b.id, b]));

export default async function AuthorPage({ params }) {
  const { slug } = await params;
  const author = getAuthorProfile(slug);
  if (!author) notFound();

  const structuredData = buildStructuredData(author);
  const rich = author.isRich;
  const list = (author.publishedBooks || []).map((b) => byId.get(b.id) || books.find((x) => slugify(x.name) === b.slug)).filter(Boolean);
  const count = author.publishedBooks?.length || 0;
  const links = [
    [author.socialLinks?.instagram, "Instagram", Instagram],
    [author.socialLinks?.twitter, "Twitter", Twitter],
    [author.socialLinks?.linkedin, "LinkedIn", Linkedin],
    [author.portfolio || author.socialLinks?.portfolio, "Portfolio", Globe],
  ].filter(([href]) => href && href !== "#");

  return (
    <BrowsePage>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      <div className={`ap${rich ? " ap-rich" : ""}`}>
        <BrowseHero
          crumbs={[{ label: "Authors", href: "/author" }, { label: author.name }]}
          title={author.name}
          mark={author.name.split(" ").at(-1)}
          side={
            rich ? (
              <Image
                className="ap-face"
                src={author.authorImages[0]?.url || "/default-author.jpg"}
                alt={author.authorImages[0]?.alt || author.name}
                width={360}
                height={420}
                priority
              />
            ) : (
              <CoverFan images={list.map((b) => b.image)} />
            )
          }
        >
          {rich ? (
            <>
              <p>{author.occupation}</p>
              <p className="ap-links">
                <span>
                  <MapPin size={18} aria-hidden="true" /> {author.birthplace}
                </span>
                {links.map(([href, name, Icon]) => (
                  <a key={name} href={href} target="_blank" rel="noopener noreferrer">
                    <Icon size={18} aria-hidden="true" /> {name}
                  </a>
                ))}
              </p>
            </>
          ) : (
            <>
              <p>
                <b>
                  {author.bookCount} {author.bookCount === 1 ? "book" : "books"}
                </b>{" "}
                on TheBookX
              </p>
              {author.genres?.length > 0 && <Chips names={author.genres.slice(0, 5)} />}
            </>
          )}
        </BrowseHero>

        {/* All the author's books */}
        {list.length > 0 && (
          <section className="ap-books" aria-labelledby="ap-books-h">
            <h2 id="ap-books-h">
              Books by {author.name} {count > 1 && <small>{count}</small>}
            </h2>
            <div className="lk-grid">
              {list.map((b) => (
                <BookCard key={b.id} book={b} />
              ))}
            </div>
          </section>
        )}

        <section className="ap-about" aria-labelledby="ap-about-h">
          <h2 id="ap-about-h">About {author.name}</h2>
          <div>
            {(author.story?.length > 0 ? author.story : [author.bio]).map((para) => (
              <p key={para.slice(0, 40)}>{para}</p>
            ))}
          </div>
        </section>

        {/* Awards (rich only) */}
        {rich && author.achievements?.length > 0 && (
          <section className="ap-part" aria-labelledby="ap-aw-h">
            <h2 id="ap-aw-h">Awards & Recognition</h2>
            <ul className="ap-awards">
              {author.achievements.slice(0, 10).map((a) => (
                <li key={a}>
                  <Award size={21} aria-hidden="true" />
                  {a}
                </li>
              ))}
            </ul>
          </section>
        )}

        {rich && author.authorImages?.length > 0 && (
          <section className="ap-part" aria-labelledby="ap-ph-h">
            <h2 id="ap-ph-h">Gallery of {author.name}</h2>
            <Photos photos={author.authorImages} ahead={0} />
          </section>
        )}

        {/* "The Art of Clarity" photos: image search */}
        {rich && author.bookImages?.length > 0 && (
          <section className="ap-part" aria-labelledby="ap-bk-h">
            <h2 id="ap-bk-h">
              “{author.publishedBooks?.[0]?.name || "The Art of Clarity"}” by {author.name}: Book Gallery
            </h2>
            <p>
              Photos of “{author.publishedBooks?.[0]?.name || "The Art of Clarity"}”,
              the bestselling self-help book by {author.name} on clarity,
              decision making and personal growth, in readers&apos; hands
              and everyday settings.
            </p>
            <Photos photos={author.bookImages} ahead={0} />
          </section>
        )}

        {/* Topics link to category pages (SEO) */}
        {rich && author.categories?.length > 0 && (
          <section className="ap-part" aria-labelledby="ap-tp-h">
            <h2 id="ap-tp-h">Topics {author.name} writes about</h2>
            <Chips names={author.categories} />
          </section>
        )}

        {/* FAQ (rich only): People-Also-Ask visibility */}
        {rich && author.faqs?.length > 0 && (
          <BrowseFaq title="Frequently asked questions" faqs={author.faqs} />
        )}

        {author.publishedBooks?.[0] && (
          <section className="ap-cta">
            <div>
              <h2>Explore books by {author.name}, starting at ₹1</h2>
              <p>Lowest prices in India · Free delivery from ₹249 · Cash on Delivery</p>
            </div>
            <Link href="/books" className="lab-btn lab-btn-main">
              Browse all books <ArrowRight size={19} aria-hidden="true" />
            </Link>
          </section>
        )}
      </div>
    </BrowsePage>
  );
}
