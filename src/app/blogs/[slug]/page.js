import "./page.styles.css";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBlogBySlug, getAllBlogSlugs, getAllBlogs } from "@/utils/blogs";
import {
  slugifyText,
  readingMinutes,
  relatedBooksFor,
  bookCoversFor,
  coverFor,
  headingsFor,
  postDate,
  topicsFor,
} from "@/utils/blogExtras";
import BrowsePage, { BrowseFaq, BrowseHero } from "@/components/browse/BrowsePage";
import BlogViews from "@/components/UI/BlogViews";
import BlogCover from "@/components/UI/BlogCover";
import TableOfContents from "@/components/blog/TableOfContents";
import MobileTOC from "@/components/blog/MobileTOC";
import RelatedBooks from "@/components/blog/RelatedBooks";
import TrendingBookLinks from "@/components/blog/TrendingBookLinks";
import PopularPosts from "@/components/blog/PopularPosts";
import BlogSubscribe from "@/components/blog/BlogSubscribe";
import BlogShare from "@/components/blog/BlogShare";
import InlineBookAd from "@/components/blog/InlineBookAd";

// Generate static params for all blogs
export async function generateStaticParams() {
  const slugs = getAllBlogSlugs();
  return slugs;
}

// Generate metadata for SEO
export async function generateMetadata({ params }) {
  const { slug } = await params;
  const blog = getBlogBySlug(slug);

  if (!blog) {
    return {
      title: "Blog Not Found | TheBookX",
      robots: { index: false },
    };
  }

  return {
    title: blog.title,
    description: blog.excerpt,
    keywords: blog.keywords.join(", "),
    authors: [
      {
        name: blog.author,
        url: `https://thebookx.in/author/${blog.authorSlug}`,
      },
    ],
    openGraph: {
      title: blog.title,
      description: blog.excerpt,
      type: "article",
      publishedTime: blog.publishDate,
      modifiedTime: blog.lastModified,
      authors: [blog.author],
      // No per-post image: falls back to the site's branded OG card
      // (app/opengraph-image.js).
    },
    twitter: {
      card: "summary_large_image",
      title: blog.title,
      description: blog.excerpt,
    },
    alternates: {
      canonical: `https://thebookx.in/blogs/${blog.slug}`,
    },
  };
}

// Generate structured data
function generateStructuredData(blog) {
  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: blog.title,
    description: blog.excerpt,
    image: ["https://thebookx.in/intro-image.jpeg"],
    datePublished: blog.publishDate,
    dateModified: blog.lastModified,
    author: {
      "@type": "Person",
      name: blog.author,
      url: `https://thebookx.in/author/${blog.authorSlug}`,
    },
    publisher: {
      "@type": "Organization",
      name: "The Book X",
      logo: { "@type": "ImageObject", url: "https://thebookx.in/logo.png" },
    },
    mainEntityOfPage: `https://thebookx.in/blogs/${blog.slug}`,
    keywords: blog.keywords.join(", "),
  };
}

const html = (content) => ({ __html: content });

// One block of the post
const renderContentBlock = (block, index) => {
  switch (block.type) {
    case "heading": {
      const HeadingTag = `h${block.level}`;
      return (
        <HeadingTag
          key={index}
          id={block.level === 2 ? slugifyText(block.content) : undefined}
          dangerouslySetInnerHTML={html(block.content)}
        />
      );
    }

    case "paragraph":
      return <p key={index} dangerouslySetInnerHTML={html(block.content)} />;

    case "blockquote":
      return (
        <blockquote key={index}>
          <p dangerouslySetInnerHTML={html(block.content)} />
        </blockquote>
      );

    case "list": {
      const ListTag = block.style === "ordered" ? "ol" : "ul";
      return (
        <ListTag key={index}>
          {block.items.map((item, i) => (
            <li key={i} dangerouslySetInnerHTML={html(item)} />
          ))}
        </ListTag>
      );
    }

    case "callout":
      return (
        <div key={index} className="pst-note">
          {block.title && <h4>{block.title}</h4>}
          <div dangerouslySetInnerHTML={html(block.content)} />
        </div>
      );

    default:
      return null;
  }
};

export default async function BlogPage({ params }) {
  const { slug } = await params;
  const blog = getBlogBySlug(slug);
  const allBlogs = getAllBlogs();

  if (!blog) {
    notFound();
  }

  const structuredData = generateStructuredData(blog);

  // FAQPage schema, built from the post's FAQ section (rich-result eligible)
  const faqStructuredData =
    blog.faqs && blog.faqs.length > 0
      ? {
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: blog.faqs.map((faq) => ({
            "@type": "Question",
            name: faq.question,
            acceptedAnswer: {
              "@type": "Answer",
              text: faq.answer,
            },
          })),
        }
      : null;


  // Posts on the same topics first, then the newest
  const mine = topicsFor(blog);
  const others = allBlogs.filter((b) => b.slug !== slug);
  const relatedBlogs = others
    .map((b) => [b, topicsFor(b).filter((t) => mine.includes(t)).length])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([b]) => b);

  // Books this post features — used both for the mid-article ads and the
  // "featured books" widget at the end.
  const featuredBooks = relatedBooksFor(blog);
  // Books go just before a new section, near blocks 3, 8 and 13
  const lastBefore = (from) =>
    blog.content.findIndex((_, i) => i >= from && blog.content[i + 1]?.type === "heading" && blog.content[i].type !== "heading");
  const adPositions = [...new Set([3, 8, 13].map(lastBefore))].filter((i) => i > 0);

  const headings = headingsFor(blog);

  return (
    <BrowsePage>
      <script
        type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      {faqStructuredData && (
        <script
          type="application/ld+json" dangerouslySetInnerHTML={{
            __html: JSON.stringify(faqStructuredData),
          }}
        />
      )}

      <article className="pst">
        <BrowseHero
          crumbs={[{ label: "Blogs", href: "/blogs" }, { label: blog.title }]}
          title={blog.title}
          side={
            <div className="pst-pic">
              <BlogCover src={coverFor(blog)} alt={blog.images?.[0]?.alt || blog.title} books={bookCoversFor(blog)} width={440} eager />
            </div>
          }
        >
          <p className="pst-dek">{blog.excerpt}</p>
          <p className="pst-by">
            <span>
              By <Link href={`/author/${blog.authorSlug}`}>{blog.author}</Link>
            </span>
            <time dateTime={blog.publishDate}>{postDate(blog.publishDate)}</time>
            <span>{readingMinutes(blog)} min read</span>
            <BlogViews slug={blog.slug} />
          </p>
        </BrowseHero>

        <MobileTOC items={headings} />

        <div className="pst-in">
          {/* The post, with a book from it between sections */}
          <div className="pst-text">
            {blog.content.map((block, index) => {
              const nodes = [renderContentBlock(block, index)];
              const pos = adPositions.indexOf(index);
              if (
                pos !== -1 &&
                featuredBooks[pos]
              ) {
                nodes.push(
                  <InlineBookAd
                    key={`ad-${index}`}
                    book={featuredBooks[pos]}
                  />,
                );
              }
              return nodes;
            })}
          </div>
          <aside className="pst-side">
            <TableOfContents items={headings} />
            <BlogShare title={blog.title} slug={blog.slug} />
          </aside>
        </div>
      </article>

      <RelatedBooks books={featuredBooks} />

      {blog.faqs.length > 0 && (
        <BrowseFaq
          title="Frequently Asked Questions"
          faqs={blog.faqs.map((f) => ({ q: f.question, a: f.answer }))}
        />
      )}

      <BlogSubscribe source={`post:${blog.slug}`} />

      <div className="pst-more">
        <section aria-labelledby="pst-more-h">
          <h2 id="pst-more-h">Explore more articles</h2>
          <ul>
            {relatedBlogs.map((b) => (
              <li key={b.id}>
                <Link href={`/blogs/${b.slug}`}>
                  <b>{b.title}</b>
                  <small>
                    {postDate(b.publishDate)} · {readingMinutes(b)} min read
                  </small>
                </Link>
              </li>
            ))}
          </ul>
          <Link href="/blogs" className="pst-all">
            View all articles
          </Link>
        </section>
        <PopularPosts
          posts={others.filter((b) => !relatedBlogs.includes(b)).map((b) => ({ slug: b.slug, title: b.title }))}
        />
        <TrendingBookLinks />
      </div>
    </BrowsePage>
  );
}
