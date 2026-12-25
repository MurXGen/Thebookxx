"use client";
import "./TableOfContents.styles.css";

import { useEffect, useState } from "react";

// On-page table of contents built from the post's H2 headings. Smooth-scrolls
// and highlights the section currently in view (scrollspy). Hidden if a post
// has fewer than 2 sections.
export default function TableOfContents({ items = [] }) {
  const [active, setActive] = useState(items[0]?.id || "");

  useEffect(() => {
    if (!items.length) return;
    const els = items
      .map((it) => document.getElementById(it.id))
      .filter(Boolean);
    if (!els.length) return;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setActive(entry.target.id);
        });
      },
      { rootMargin: "-80px 0px -70% 0px", threshold: 0 },
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [items]);

  if (!items || items.length < 2) return null;

  return (
    <nav className="pst-toc" aria-label="Table of contents">
      <b>On this page</b>
      <ul>
        {items.map((it) => (
          <li key={it.id}>
            <a href={`#${it.id}`} aria-current={active === it.id ? "true" : undefined} onClick={(e) => toHeading(e, it.id)}>
              {it.text}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// Glide to a heading; how far below the navbar it stops is its scroll-margin-top
export function toHeading(e, id) {
  e.preventDefault();
  const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView({ behavior: calm ? "instant" : "smooth" });
  window.history.replaceState(null, "", `#${id}`);
}
