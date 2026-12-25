"use client";
import "./BlogListClient.styles.css";
import { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { ArrowDown, Search, X } from "lucide-react";
import BlogCover from "@/components/UI/BlogCover";
import { shorten } from "@/lib/shorten";

const PAGE = 12;

// Every post, by topic or search. All of them are in the page from the start
// (search engines follow the links); the ones past `shown` are only hidden.
export default function BlogListClient({ posts = [], topics = [] }) {
  const [topic, setTopic] = useState("All");
  const [find, setFind] = useState("");
  const [shown, setShown] = useState(PAGE);
  const box = useRef(null);

  const match = useMemo(() => {
    const words = find.toLowerCase().split(/\s+/).filter(Boolean);
    return new Set(
      posts
        .filter((p) => {
          if (topic !== "All" && !p.topics.includes(topic)) return false;
          const text = `${p.title} ${p.excerpt} ${p.categories.join(" ")}`.toLowerCase();
          return words.every((w) => text.includes(w));
        })
        .map((p) => p.slug),
    );
  }, [posts, topic, find]);

  const pick = (t) => {
    setTopic(t);
    setShown(PAGE);
  };
  let at = 0;

  return (
    <section className="bj-all" aria-labelledby="bj-all-h">
      <div className="bj-all-top">
        <h2 id="bj-all-h">
          All <span className="lab-mark">posts</span>
        </h2>
        <label className="bj-find">
          <Search size={20} aria-hidden="true" />
          <input
            ref={box}
            type="search"
            placeholder="Search posts"
            aria-label="Search posts"
            value={find}
            onChange={(e) => {
              setFind(e.target.value);
              setShown(PAGE);
            }}
          />
          {find && (
            <button type="button" aria-label="Clear search" onClick={() => { setFind(""); box.current.focus(); }} data-no-busy>
              <X size={19} />
            </button>
          )}
        </label>
      </div>
      <div className="lk-bar">
        <div className="lk-tabs" role="group" aria-label="Choose a topic">
          {["All", ...topics].map((t) => (
            <button key={t} type="button" aria-pressed={topic === t} onClick={() => pick(t)} data-no-busy>
              <span>{t}</span>
            </button>
          ))}
        </div>
      </div>
      <p className="bj-count" role="status">
        <b>{match.size}</b> {match.size === 1 ? "post" : "posts"}
      </p>

      <ul className="bj-grid">
        {posts.map((p) => {
          const on = match.has(p.slug) && at++ < shown;
          return (
            <li key={p.slug} hidden={!on}>
              <Link href={`/blogs/${p.slug}`} prefetch={false}>
                <BlogCover src={p.cover} alt={p.title} books={p.books} />
                <h2>{p.title}</h2>
                <p>{shorten(p.excerpt, 110)}</p>
                <small>
                  {p.date} · {p.reading} min read
                </small>
              </Link>
            </li>
          );
        })}
      </ul>

      {match.size === 0 && (
        <p className="bj-none">
          No posts found.
          <button type="button" onClick={() => { setFind(""); pick("All"); }} data-no-busy>
            Show all posts
          </button>
        </p>
      )}
      {match.size > shown && (
        <button type="button" className="lab-btn bj-more" onClick={() => setShown((n) => n + PAGE)} data-no-busy>
          Show more posts <ArrowDown size={18} aria-hidden="true" />
        </button>
      )}
    </section>
  );
}
