import "./page.styles.css";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getAllBlogs } from "@/utils/blogs";
import { TOPIC_NAMES, bookCoversFor, coverFor, isTrending, postDate, readingMinutes, shorten, topicsFor } from "@/utils/blogExtras";
import BrowsePage, { BrowseHero } from "@/components/browse/BrowsePage";
import BlogCover from "@/components/UI/BlogCover";
import BlogListClient from "@/components/blog/BlogListClient";
import BlogSubscribe from "@/components/blog/BlogSubscribe";

export const metadata = {
  title: {
    absolute: "Blog & Insights by Murthy Thevar | TheBookX",
  },
  description:
    "Book lists, trending reads, reviews and QuickReads from TheBookX — top 10 roundups, self-help, money, romance and more. Curated by Murthy Thevar.",
  alternates: { canonical: "https://thebookx.in/blogs" },
};

export default function BlogsPage() {
  const blogs = getAllBlogs();

  // Featured = newest trending post, else newest post overall.
  const featured = blogs.find((b) => isTrending(b)) || blogs[0];
  const trending = blogs
    .filter((b) => isTrending(b) && b.slug !== featured?.slug)
    .slice(0, 6);

  // Lightweight, serializable payload for the client grid.
  const cards = blogs.map((b) => ({
    slug: b.slug,
    title: b.title,
    excerpt: b.excerpt,
    date: postDate(b.publishDate),
    categories: b.categories || [],
    topics: topicsFor(b),
    cover: coverFor(b),
    books: bookCoversFor(b),
    reading: readingMinutes(b),
  }));

  return (
    <BrowsePage>
      <BrowseHero crumbs={[{ label: "Blogs" }]} title="Blogs & Insights" mark="Insights">
        <p>
          Book lists, trending reads, reviews &amp; QuickReads — curated for
          readers who want the best of every shelf.
        </p>
      </BrowseHero>

      {featured && (
        <section className="bj-first" aria-label="Featured post">
          <Link href={`/blogs/${featured.slug}`}>
            <BlogCover src={coverFor(featured)} alt={featured.title} books={bookCoversFor(featured)} width={620} eager />
            <div>
              <p className="bj-kind">Featured</p>
              <h2>{featured.title}</h2>
              <p className="bj-lead">{shorten(featured.excerpt, 180)}</p>
              <span className="bj-go">
                Read article <ArrowRight size={18} aria-hidden="true" />
                <small>{readingMinutes(featured)} min read</small>
              </span>
            </div>
          </Link>
        </section>
      )}

      {trending.length > 0 && (
        <section className="bj-top" aria-labelledby="bj-top-h">
          <h2 id="bj-top-h">Trending &amp; Top Lists</h2>
          <ul>
            {trending.map((b) => (
              <li key={b.slug}>
                <Link href={`/blogs/${b.slug}`}>
                  <span>
                    <h3>{b.title}</h3>
                    <small>{readingMinutes(b)} min read</small>
                  </span>
                  <ArrowRight size={19} aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <BlogListClient posts={cards} topics={TOPIC_NAMES} />
      <BlogSubscribe source="blog-index" />
    </BrowsePage>
  );
}
