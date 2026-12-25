"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

// Shows the most-viewed posts using the batch views API. If view data isn't
// available (backend not configured yet), it keeps the order it was given
// (already trending/most-recent) so the section is always useful.
export default function PopularPosts({ posts = [], limit = 6 }) {
  const [counts, setCounts] = useState(null);

  useEffect(() => {
    const slugs = posts.map((p) => p.slug).filter(Boolean);
    if (!slugs.length) return;
    let cancelled = false;
    fetch(`/api/views?slugs=${encodeURIComponent(slugs.join(","))}`)
      .then((r) => r.json())
      .then((d) => {
        if (!cancelled && d && d.counts) setCounts(d.counts);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [posts]);

  const ranked = [...posts]
    .map((p) => ({ ...p, views: counts ? counts[p.slug] || 0 : 0 }))
    .sort((a, b) => b.views - a.views)
    .slice(0, limit);

  if (!ranked.length) return null;

  return (
    <section aria-labelledby="pst-pop-h">
      <h2 id="pst-pop-h">Popular right now</h2>
      <ul>
        {ranked.map((p) => (
          <li key={p.slug}>
            <Link href={`/blogs/${p.slug}`}>
              <b>{p.title}</b>
              {counts && p.views > 0 && (
                <small>
                  {p.views.toLocaleString("en-IN")} {p.views === 1 ? "view" : "views"}
                </small>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
