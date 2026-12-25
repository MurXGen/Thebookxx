"use client";
import "./QuickReadBookLanding.styles.css";

import { useState } from "react";
import { AnimatePresence } from "framer-motion";
import { BookOpen, Check, ChevronRight, Lock, Plus } from "lucide-react";
import Navbar from "@/components/Navbar";
import CartBar from "@/components/CartBar";
import ThemeOnBody from "@/components/lab/ThemeOnBody";
import { BrowseHero } from "@/components/browse/BrowsePage";
import QuickCover from "./QuickCover";
import Link from "next/link";
import QuickReadsReader from "./QuickReadsReader";
import {
  quickReadTitles,
  QUICKREAD_PRICE,
  QUICKREAD_MRP,
  QUICKREAD_FREE_FRAMES,
} from "@/data/quickreadsMeta";
import { useStore } from "@/context/StoreContext";
import { showToast } from "@/context/ToastContext";

// Client landing for a single book's QuickReads (opened from /quickreads/[slug]).
// The insight TITLES are shown as a table of contents — great for SEO and a
// teaser — while the full insight content stays behind the reader/paywall.
export default function QuickReadBookLanding({ book }) {
  // Open the reader straight away on this page (resume where they left off);
  // closing it reveals the landing + insight table of contents underneath.
  const [open, setOpen] = useState(true);
  const [startIndex, setStartIndex] = useState(0);
  const [resume, setResume] = useState(true);
  const { addQuickRead, isInQrCart } = useStore();
  // Titles only (teaser TOC) — frame bodies stay server-side.
  const titles = quickReadTitles(book.id);

  // Jump to a specific insight.
  const readFrame = (i) => {
    setResume(false);
    setStartIndex(i);
    setOpen(true);
  };

  // Continue from wherever the reader last left off.
  const readResume = () => {
    setResume(true);
    setOpen(true);
  };

  return (
    <main className="lab br book-theme ql">
      <ThemeOnBody />
      <Navbar />

      <BrowseHero
        crumbs={[
          { label: "QuickReads", href: "/quickreads" },
          { label: `${book.name} QuickReads` },
        ]}
        title={`${book.name} QuickReads`}
        mark="QuickReads"
        side={<QuickCover book={book} className="ql-cover" sizes="260px" priority />}
      >
        {book.author && <p className="ql-by">by {book.author}</p>}
        <p className="br-facts">
          <span>
            <b>{titles.length}</b> key insights
          </span>
          <span>First {QUICKREAD_FREE_FRAMES} free</span>
        </p>
        <p className="ql-price">
          <b>₹{QUICKREAD_PRICE}</b> <s>₹{QUICKREAD_MRP}</s> <span>Limited time</span>
        </p>
      </BrowseHero>

      <div className="ql-acts">
        <button type="button" className="ql-go" onClick={readResume}>
          <BookOpen size={19} /> Read QuickReads
        </button>
        {isInQrCart(book.id) ? (
          <Link href="/bag?tab=quickreads" className="ql-go ql-in">
            <Check size={19} /> Added to cart
          </Link>
        ) : (
          <button
            type="button"
            className="ql-go ql-add"
            onClick={() => {
              addQuickRead(book.id);
              showToast("Added to QuickReads cart", "success");
            }}
          >
            <Plus size={19} /> Add to cart
          </button>
        )}
      </div>

      <section className="ql-toc">
        <h2>
          What you&apos;ll learn: {titles.length} insights from {book.name}
        </h2>
        <ol>
          {titles.map((t, i) => (
            <li key={t + i}>
              <button type="button" onClick={() => readFrame(i)} aria-label={`Read insight ${i + 1}: ${t}`}>
                <span className="ql-num">{i + 1}</span>
                <span className="ql-tx">{t}</span>
                {i < QUICKREAD_FREE_FRAMES ? (
                  <>
                    <span className="ql-free">Free</span>
                    <ChevronRight size={18} aria-hidden="true" />
                  </>
                ) : (
                  <Lock size={16} aria-hidden="true" />
                )}
              </button>
            </li>
          ))}
        </ol>
      </section>

      <AnimatePresence>
        {open && (
          <QuickReadsReader
            book={book}
            startIndex={startIndex}
            resume={resume}
            onClose={() => setOpen(false)}
          />
        )}
      </AnimatePresence>

      <CartBar tab="quickreads" />
    </main>
  );
}
