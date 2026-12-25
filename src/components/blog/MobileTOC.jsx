"use client";
import "./MobileTOC.styles.css";

import { useEffect, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { ChevronDown, List } from "lucide-react";
import Sheet from "@/components/UI/Sheet";
import { toHeading } from "./TableOfContents";

// Phones and tablets: a line under the navbar with the section being read.
// Tapping it opens the list of sections. Wider screens have it beside the text.
export default function MobileTOC({ items = [] }) {
  const [active, setActive] = useState(items[0]?.id || "");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!items.length) return;
    const els = items
      .map((it) => document.getElementById(it.id))
      .filter(Boolean);
    if (!els.length) return;
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) setActive(e.target.id);
        });
      },
      { rootMargin: "-72px 0px -70% 0px", threshold: 0 },
    );
    els.forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, [items]);

  if (!items || items.length < 2) return null;

  const activeText = items.find((i) => i.id === active)?.text || items[0].text;

  return (
    <div className="pst-now">
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" data-no-busy>
        <List size={20} aria-hidden="true" />
        <span>{activeText}</span>
        <ChevronDown size={19} aria-hidden="true" />
      </button>
      <AnimatePresence>
        {open && (
          <Sheet onClose={() => setOpen(false)} title="On this page">
            <ol className="pst-jump">
              {items.map((it) => (
                <li key={it.id}>
                  <a
                    href={`#${it.id}`}
                    aria-current={active === it.id ? "true" : undefined}
                    onClick={(e) => {
                      e.preventDefault();
                      setOpen(false);
                      // The page can't move until the sheet has let go of it
                      setTimeout(() => toHeading(e, it.id), 320);
                    }}
                  >
                    {it.text}
                  </a>
                </li>
              ))}
            </ol>
          </Sheet>
        )}
      </AnimatePresence>
    </div>
  );
}
