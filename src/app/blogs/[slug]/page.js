import "./page.styles.css";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getBlogBySlug, getAllBlogSlugs, getAllBlogs } from "@/utils/blogs";
import {
  slugifyText,
  readingMinutes,
  relatedBooksFor,
  coverFor,
  headingsFor,
} from "@/utils/blogExtras";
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
import {
  Star,
  BookOpen,
  Calendar,
  Award,
  Instagram,
  Twitter,
  Linkedin,
  ThumbsUp,
  Quote,
  MapPin,
  Users,
  Camera,
  Clock,
  Eye,
} from "lucide-react";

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

// Component to render different content types
const renderContentBlock = (block, index) => {
  switch (block.type) {
    case "heading":
      const HeadingTag = `h${block.level}`;
      return (
        <HeadingTag
          key={index}
          id={block.level === 2 ? slugifyText(block.content) : undefined}
          style={{ scrollMarginTop: "90px" }}
          className={`font-${24 - (block.level - 1) * 2} weight-600 margin-tp-24px margin-btm-12px`}
        >
          <span dangerouslySetInnerHTML={{ __html: block.content }} />
        </HeadingTag>
      );

    case "paragraph":
      return (
        <p
          key={index}
          className="font-15 dark-50" style={{ lineHeight: "1.8", marginBottom: "16px" }}
        >
          <span dangerouslySetInnerHTML={{ __html: block.content }} />
        </p>
      );

    case "blockquote":
      return (
        <blockquote
          key={index}
          style={{
            borderLeft: "4px solid #fb8500",
            background: "#f9fafb",
            padding: "16px 20px",
            borderRadius: "8px",
            margin: "24px 0",
            fontStyle: "italic",
          }}
        >
          <p
            className="font-14 dark-50" dangerouslySetInnerHTML={{ __html: block.content }}
          />
        </blockquote>
      );

    case "list":
      const ListTag = block.style === "ordered" ? "ol" : "ul";
      return (
        <ListTag key={index} style={{ margin: "16px 0", paddingLeft: "24px" }}>
          {block.items.map((item, i) => (
            <li
              key={i}
              className="font-14 dark-50" style={{ marginBottom: "8px" }}
            >
              <span dangerouslySetInnerHTML={{ __html: item }} />
            </li>
          ))}
        </ListTag>
      );

    case "callout":
      return (
        <div
          key={index}
          style={{
            background: block.style === "info" ? "#f59e0b20" : "#fef3c7",
            borderLeft: `4px solid ${block.style === "info" ? "#f59e0b" : "#f59e0b"}`,
            padding: "16px 20px",
            borderRadius: "8px",
            margin: "24px 0",
          }}
        >
          {block.title && (
            <h4 className="weight-600 margin-btm-8px">{block.title}</h4>
          )}
          <div
            className="font-13" dangerouslySetInnerHTML={{ __html: block.content }}
          />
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


  // Filter out current blog from related blogs
  const relatedBlogs = allBlogs.filter((b) => b.slug !== slug).slice(0, 5);

  // Books this post features — used both for the mid-article ads and the
  // "featured books" widget at the end.
  const featuredBooks = relatedBooksFor(blog);
  // Positions (0-based block index) to drop an in-article book ad after.
  const adPositions = [3, 8, 13];

  return (
    <>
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

      <div className="section-1200" style={{ padding: "40px 20px" }}>
        <div className="blog-layout">
          {/* Main Content Area */}
          <div className="blog-main">
            {/* Breadcrumbs */}
            <nav
              className="breadcrumbs" style={{ fontSize: "14px", color: "#666", marginBottom: "24px" }}
            >
              <Link href="/" style={{ color: "#fb8500" }}>
                Home
              </Link>
              <span> / </span>
              <Link href="/blogs" style={{ color: "#fb8500" }}>
                Blogs
              </Link>
              <span> / </span>
              <span style={{ color: "#374151" }}>{blog.title}</span>
            </nav>

            {/* Article header with cover image */}
            <header style={{ marginBottom: "28px" }}>
              <BlogCover
                src={coverFor(blog)}
                alt={blog.images?.[0]?.alt || blog.title}
                fit="cover" wrapperStyle={{
                  width: "100%",
                  height: "320px",
                  borderRadius: "16px",
                  marginBottom: "20px",
                }}
                imgStyle={{ width: "100%", height: "100%" }}
              />
              <h1
                className="font-32 weight-700" style={{ lineHeight: 1.2, marginBottom: "12px" }}
              >
                {blog.title}
              </h1>
              {/* Dek / standfirst — like a news article subtitle */}
              <p className="blog-dek">{blog.excerpt}</p>
              <div className="flex flex-row gap-16 flex-wrap font-14 dark-50">
                <span className="flex items-center gap-4">
                  By{" "}
                  <Link
                    href={`/author/${blog.authorSlug}`}
                    style={{ color: "#fb8500", fontWeight: 600 }}
                  >
                    {blog.author}
                  </Link>
                </span>
                <span className="flex items-center gap-4">
                  <Calendar size={14} />
                  {new Date(blog.publishDate).toLocaleDateString("en-IN", {
                    year: "numeric",
                    month: "long",
                    day: "numeric",
                  })}
                </span>
                <span className="flex items-center gap-4">
                  <Clock size={14} /> {readingMinutes(blog)} min read
                </span>
                <BlogViews slug={blog.slug} />
              </div>
              {/* Share / follow row */}
              <BlogShare title={blog.title} slug={blog.slug} />
            </header>

            {/* Fixed bottom "On this page" for mobile/tablet (desktop uses sidebar) */}
            <MobileTOC items={headingsFor(blog)} />

            {/* Blog Content — with in-article book ads woven between sections */}
            <div className="blog-content" style={{ marginBottom: "40px" }}>
              {blog.content.map((block, index) => {
                const nodes = [renderContentBlock(block, index)];
                const pos = adPositions.indexOf(index);
                if (
                  pos !== -1 &&
                  featuredBooks.length &&
                  blog.content.length > index + 2
                ) {
                  nodes.push(
                    <InlineBookAd
                      key={`ad-${index}`}
                      book={featuredBooks[pos % featuredBooks.length]}
                    />,
                  );
                }
                return nodes;
              })}
            </div>

            {/* Books featured in this article */}
            <RelatedBooks books={featuredBooks} />
            <TrendingBookLinks />

            {/* Subscribe */}
            <BlogSubscribe source={`post:${blog.slug}`} />

            {/* FAQ Section */}
            {blog.faqs.length > 0 && (
              <div
                className="flex flex-col gap-24" style={{ marginBottom: "40px" }}
              >
                <h2 className="font-24 weight-600">
                  Frequently Asked Questions
                </h2>
                <div
                  style={{
                    display: "grid",
                    gap: "16px",
                    gridTemplateColumns:
                      "repeat(auto-fill, minmax(340px, 1fr))",
                  }}
                >
                  {blog.faqs.map((faq, idx) => (
                    <div
                      key={idx}
                      style={{
                        background: "#f9fafb",
                        border: "1px solid #e5e7eb",
                        borderRadius: "12px",
                        padding: "20px",
                      }}
                    >
                      <div className="flex items-center gap-8 margin-btm-12px">
                        <Quote size={16} color="#fb8500" />
                        <h3 className="font-16 weight-600">{faq.question}</h3>
                      </div>
                      <p className="font-13 dark-50">{faq.answer}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

          </div>

          {/* Right Sidebar */}
          <aside className="blog-sidebar">
            {/* Table of contents (desktop) */}
            <div className="blog-toc-desktop">
              <TableOfContents items={headingsFor(blog)} />
            </div>

            {/* Popular posts by view count */}
            <PopularPosts
              posts={allBlogs.map((b) => ({ slug: b.slug, title: b.title }))}
            />

            <div className="sidebar-container">
              <div className="sidebar-header">
                <h3 className="sidebar-title">All Blogs</h3>
                <p className="sidebar-subtitle">Explore more articles</p>
              </div>

              <div className="blogs-list">
                {relatedBlogs.map((relatedBlog) => (
                  <Link
                    key={relatedBlog.id}
                    href={`/blogs/${relatedBlog.slug}`}
                    className="blog-item"
                  >
                    <div className="blog-item-image">
                      {coverFor(relatedBlog) ? (
                        <BlogCover
                          src={coverFor(relatedBlog)}
                          alt={relatedBlog.title}
                          fit="cover"
                          wrapperStyle={{ width: "100%", height: "100%" }}
                          imgStyle={{ width: "100%", height: "100%" }}
                        />
                      ) : (
                        <div className="blog-item-placeholder">
                          <BookOpen size={18} />
                        </div>
                      )}
                    </div>
                    <div className="blog-item-content">
                      <h4 className="blog-item-title">{relatedBlog.title}</h4>
                      <div className="blog-item-meta">
                        <span className="blog-item-date">
                          <Calendar size={12} />
                          {new Date(relatedBlog.publishDate).toLocaleDateString(
                            "en-US",
                            {
                              month: "short",
                              day: "numeric",
                            },
                          )}
                        </span>
                        <span className="blog-item-read">
                          <Clock size={12} />
                          {Math.ceil(
                            relatedBlog.content.reduce(
                              (acc, block) =>
                                acc + (block.content?.length || 0),
                              0,
                            ) / 1000,
                          )}{" "}
                          min read
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>

              <div className="sidebar-footer">
                <Link href="/blogs" className="view-all-btn">
                  View All Articles →
                </Link>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
