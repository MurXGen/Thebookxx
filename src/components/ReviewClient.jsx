"use client";
import "./ReviewClient.styles.css";

// Review page ("Marker" theme), one numbered form:
//   1 What are you reviewing → 2 Rate it → 3 Tell us more → 4 Reward details
// The bar under the form (sticky on phones) submits. Then confetti and a
// scratch card. The card holds ₹40–₹47 wallet cashback when the server says
// this phone qualifies (wallet below ₹50, has an order, not claimed before).

import { books } from "@/utils/book";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { Star, BookOpen, Store, Mail, Check, Gift, Search } from "lucide-react";
import AccountFrame from "@/components/account/AccountFrame";
import QuickCover from "@/components/quickreads/QuickCover";
import "@/components/quickreads/QuickReadsSection.styles.css";
import ReviewsShowcase from "@/components/ReviewsShowcase";
import ScratchRewardSheet from "@/components/UI/ScratchRewardSheet";
import { getSavedPhone } from "@/utils/userPhone";
import { trackEvent } from "@/lib/ga";
import {
  submitReviewToSheet,
  notifyReviewTelegram,
  isReviewRateLimited,
  recordReviewSubmission,
} from "@/utils/reviewForm";

const RATING_LABEL = ["", "Not good", "Could be better", "It was okay", "Loved it!", "Absolutely loved it!"];
const TAGS = {
  store: ["Fast delivery", "Neat packaging", "Great prices", "Genuine books", "Easy checkout", "Helpful support"],
  book: ["Couldn't put it down", "Life-changing", "Easy to read", "Great print quality", "Worth the price", "Perfect gift"],
};
const MAX_LEN = 500;

function burst(big = true) {
  import("canvas-confetti")
    .then(({ default: confetti }) => {
      const colors = ["#fb8500", "#ffb972", "#1f1206", "#0f7049"];
      confetti({ particleCount: big ? 140 : 70, spread: 90, startVelocity: 42, origin: { y: 0.65 }, colors, zIndex: 3000 });
      if (big) {
        setTimeout(() => confetti({ particleCount: 60, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors, zIndex: 3000 }), 180);
        setTimeout(() => confetti({ particleCount: 60, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors, zIndex: 3000 }), 320);
      }
    })
    .catch(() => {});
}

// One numbered step; the number turns into a tick when it is filled in.
function Section({ n, title, sub, done, children }) {
  return (
    <section className={`rvx-sec${done ? " done" : ""}`}>
      <span className="rvx-n" aria-hidden="true">
        {done ? <Check size={18} strokeWidth={3} /> : n}
      </span>
      <div className="rvx-sec-in">
        <h2>{title}</h2>
        {sub && <p className="rvx-hint">{sub}</p>}
        {children}
      </div>
    </section>
  );
}

export default function ReviewClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [activeTab, setActiveTab] = useState("store");
  const [selectedBook, setSelectedBook] = useState("");
  const [review, setReview] = useState("");
  const [tags, setTags] = useState([]);
  const [rating, setRating] = useState(0);
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  // Scratch card: { status: "credited", amount } | { status: "ineligible", reason, balance }
  const [reward, setReward] = useState(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [scratched, setScratched] = useState(false);

  const [query, setQuery] = useState("");
  // Books this shopper ordered (saved on the device by the order pages): the
  // first suggestions, before they type anything.
  const [mine, setMine] = useState([]);
  useEffect(() => {
    let ids = [];
    try {
      ids = JSON.parse(localStorage.getItem("user_ordered_books") || "[]").map((b) => String(b.id));
    } catch {}
    const t = setTimeout(() => setMine(books.filter((b) => ids.includes(String(b.id))).slice(0, 5)), 0);
    return () => clearTimeout(t);
  }, []);
  const words = query.trim().toLowerCase();
  const picks = words
    ? books.filter((b) => `${b.name} ${b.author || ""}`.toLowerCase().includes(words)).slice(0, 6)
    : mine;

  const selectedBookData = books.find((b) => b.id.trim() === selectedBook.trim());

  useEffect(() => {
    const bookId = searchParams.get("bk");
    if (bookId) {
      setSelectedBook(bookId);
      setActiveTab("book");
    }
  }, [searchParams]);

  useEffect(() => {
    setPhone((p) => p || getSavedPhone());
  }, []);

  const phoneOk = /^\d{10}$/.test(phone);
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const step1 = activeTab === "store" || !!selectedBook;
  const step2 = rating > 0;
  const step3 = review.trim().length > 0 || tags.length > 0;
  const step4 = phoneOk || emailOk;
  const doneCount = [step1, step2, step3, step4].filter(Boolean).length;

  const switchTab = (t) => {
    setActiveTab(t);
    setTags([]);
    setMessage("");
  };
  const toggleTag = (t) => setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));

  const handleSubmit = async () => {
    setMessage("");
    if (!step1) return setMessage("Pick the book you're reviewing.");
    if (!step2) return setMessage("Tap the stars to rate it.");
    if (!step3) return setMessage("Pick a highlight or write a few words.");
    if (!step4) return setMessage("Add your phone number (or email) so we can send your reward.");
    if (isReviewRateLimited()) return setMessage("Too many reviews from this device. Please try again later.");

    setLoading(true);
    const bookName = activeTab === "book" ? selectedBookData?.name || "" : "";
    const text = [tags.length ? `[${tags.join(", ")}]` : "", review.trim()].filter(Boolean).join(" ");
    const type = activeTab === "book" ? "Book" : "Store";
    try {
      await notifyReviewTelegram({
        review: text,
        rating,
        email: email.trim() || null,
        phoneNumber: phone || null,
        bookId: activeTab === "book" ? selectedBook : undefined,
        bookName: bookName || undefined,
        type,
      });
      await submitReviewToSheet({
        type,
        bookName,
        rating,
        review: text,
        email: email.trim(),
        phone,
        timestamp: new Date().toLocaleString("en-IN"),
        userAgent: typeof navigator !== "undefined" ? navigator.userAgent.slice(0, 300) : "",
      });
      recordReviewSubmission();
      trackEvent("review_submit", { type, rating });
    } catch {
      setLoading(false);
      return setMessage("Something went wrong. Please try again.");
    }

    // The review is in. Now ask the server for this phone's scratch reward.
    let r = { status: "ineligible", reason: "no_phone" };
    if (phoneOk) {
      try {
        const res = await fetch("/api/review-cashback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ phone }),
        });
        r = await res.json();
      } catch {
        r = { status: "error" };
      }
    }
    setLoading(false);
    setReview("");
    setTags([]);
    setRating(0);
    setReward(r);
    setScratched(false);
    burst(true);
    setTimeout(() => setSheetOpen(true), 650);
  };

  const won = reward?.status === "credited";
  // Monthly free-book draw: winners are revealed on the last day of this month.
  const drawDate = useMemo(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth() + 1, 0).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }, []);
  const loseSub = "You've been added to our monthly free-book draw list";

  // Email for the draw result (saved as a "Draw entry" row in the reviews sheet;
  // it has no review text, so it never shows up as a review on the page).
  const [drawEmail, setDrawEmail] = useState("");
  const [drawSaved, setDrawSaved] = useState(false);
  const [drawBusy, setDrawBusy] = useState(false);
  const drawEmailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(drawEmail.trim());
  const saveDrawEmail = async () => {
    if (!drawEmailOk || drawBusy) return;
    setDrawBusy(true);
    try {
      await submitReviewToSheet({
        type: "Draw entry",
        email: drawEmail.trim(),
        phone,
        timestamp: new Date().toLocaleString("en-IN"),
      });
      setEmail(drawEmail.trim());
      setDrawSaved(true);
      trackEvent("review_draw_email", {});
    } catch {
      /* best effort */
    } finally {
      setDrawBusy(false);
    }
  };
  const drawNote = (
    <div className="rvx-draw">
      <p>
        Winners are revealed on <strong>{drawDate}</strong> along with their reward.
      </p>
      {emailOk || drawSaved ? (
        <p className="rvx-draw-ok">
          <Check size={14} strokeWidth={3} /> We&apos;ll email the winning message to <b>{email.trim()}</b>
        </p>
      ) : (
        <>
          <p className="rvx-draw-ask">Add your email so the winning message reaches you:</p>
          <div className="rvx-draw-row">
            <input
              type="email"
              placeholder="you@example.com"
              value={drawEmail}
              onChange={(e) => setDrawEmail(e.target.value)}
              aria-label="Email for the draw result"
            />
            <button type="button" onClick={saveDrawEmail} disabled={!drawEmailOk || drawBusy}>
              {drawBusy ? "Saving…" : "Notify me"}
            </button>
          </div>
        </>
      )}
    </div>
  );

  const ask = activeTab === "book" ? "How was the book?" : "How was your experience?";

  return (
    <AccountFrame title="Share your story, unwrap a gift" mark="unwrap a gift" className="rvx">
      <div className="rvx-cols">
        <div className="rvx-form">
          <Section n={1} title="What are you reviewing?" done={step1}>
            <div className="rvx-seg" role="tablist">
              {[
                ["store", Store, "Our store"],
                ["book", BookOpen, "A book"],
              ].map(([key, Icon, label]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === key}
                  className={activeTab === key ? "on" : ""}
                  onClick={() => switchTab(key)}
                >
                  <Icon size={21} /> {label}
                </button>
              ))}
            </div>
            {activeTab === "book" &&
              (selectedBookData ? (
                <div className="rvx-book">
                  <QuickCover book={selectedBookData} className="rvx-cov" sizes="80px" />
                  <span>
                    <b>{selectedBookData.name}</b>
                    {selectedBookData.author && <small>{selectedBookData.author}</small>}
                  </span>
                  <button type="button" onClick={() => setSelectedBook("")}>
                    Change
                  </button>
                </div>
              ) : (
                <>
                  <label className="rvx-input rvx-search">
                    <Search size={20} aria-hidden="true" />
                    <input
                      type="search"
                      placeholder="Search the book"
                      aria-label="Search the book you're reviewing"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                  {!words && mine.length > 0 && <p className="rvx-hint">Books you ordered</p>}
                  {words && !picks.length && <p className="rvx-hint">No book found. Check the spelling.</p>}
                  {picks.length > 0 && (
                    <ul className="rvx-picks">
                      {picks.map((b) => (
                        <li key={b.id}>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedBook(b.id);
                              setQuery("");
                            }}
                          >
                            <QuickCover book={b} className="rvx-cov sm" sizes="60px" />
                            <span>
                              <b>{b.name}</b>
                              {b.author && <small>{b.author}</small>}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ))}
          </Section>

          <Section n={2} title={ask} done={step2}>
            <div className="rvx-rate">
              <div className="rvx-stars" role="radiogroup" aria-label="Rating">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    role="radio"
                    aria-checked={rating === s}
                    className={s <= rating ? "on" : ""}
                    onClick={() => setRating(s)}
                    aria-label={`${s} star${s > 1 ? "s" : ""}`}
                  >
                    <Star size={42} strokeWidth={1.6} fill={s <= rating ? "currentColor" : "none"} />
                  </button>
                ))}
              </div>
              <p className="rvx-hint" aria-live="polite">
                {rating ? RATING_LABEL[rating] : "Tap a star"}
              </p>
            </div>
          </Section>

          <Section n={3} title="Tell us more" sub="Pick what stood out, or write a few words." done={step3}>
            <div className="rvx-tags">
              {TAGS[activeTab].map((t) => (
                <button
                  key={t}
                  type="button"
                  className={tags.includes(t) ? "on" : ""}
                  aria-pressed={tags.includes(t)}
                  onClick={() => toggleTag(t)}
                >
                  {t}
                </button>
              ))}
            </div>
            <textarea
              rows={4}
              maxLength={MAX_LEN}
              aria-label="Your review"
              placeholder={activeTab === "book" ? "What did you think of this book?" : "What went well? What could be better?"}
              value={review}
              onChange={(e) => setReview(e.target.value)}
            />
            {review.length > MAX_LEN - 100 && (
              <p className="rvx-hint">{MAX_LEN - review.length} letters left</p>
            )}
          </Section>

          <Section n={4} title="Where should your reward go?" sub="Cashback lands in the wallet on this number." done={step4}>
            <div className="rvx-two">
              <label className="rvx-input">
                <span>+91</span>
                <input
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  placeholder="Mobile number"
                  aria-label="Mobile number"
                  value={phone}
                  maxLength={10}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, "").slice(0, 10))}
                />
                {phoneOk && <Check size={19} className="rvx-ok" strokeWidth={3} aria-label="Looks right" />}
              </label>
              <label className="rvx-input">
                <Mail size={20} aria-hidden="true" />
                <input
                  type="email"
                  autoComplete="email"
                  placeholder="Email (optional)"
                  aria-label="Email, optional"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </label>
            </div>
          </Section>
        </div>

        <aside className="rvx-side">
          <svg viewBox="0 0 220 132" aria-hidden="true">
            <g transform="rotate(-5 110 66)">
              <rect x="22" y="14" width="176" height="104" rx="14" fill="#fff" />
              <rect x="36" y="28" width="148" height="76" rx="8" fill="var(--brand-300)" />
              <path className="rvx-scratch" d="M46 88 78 40l8 50 26-52 6 52 28-50 4 46 24-40" fill="none" stroke="#fff" strokeWidth="15" strokeLinecap="round" strokeLinejoin="round" />
              <text x="110" y="78" textAnchor="middle" className="rvx-won">₹ ?</text>
            </g>
          </svg>
          <h2>Every review gets a scratch card</h2>
          <ul>
            <li>It can hold wallet cashback for your next order</li>
            <li>No cashback this time? You join the monthly free-book draw</li>
          </ul>
        </aside>
      </div>

      <div className={`rvx-bar${message ? " has-err" : ""}`}>
        <p className={message ? "err" : ""} role={message ? "alert" : undefined}>
          {message || (doneCount === 4 ? "All set" : `${doneCount} of 4 done`)}
        </p>
        <button type="button" onClick={handleSubmit} disabled={loading}>
          <Gift size={21} aria-hidden="true" />
          {loading ? "Sending…" : "Submit and scratch"}
        </button>
      </div>

      <ReviewsShowcase />

      <ScratchRewardSheet
        open={sheetOpen}
        onClose={() => setSheetOpen(false)}
        eligible={won}
        reward={reward?.amount || 0}
        scratched={scratched}
        onScratch={() => {
          setScratched(true);
          if (won) burst(true);
        }}
        badge="Your scratch card"
        loseTitle="You're in the draw"
        loseSub={loseSub}
        wonSub="Cashback added to your TheBookX wallet"
        note={
          won ? (
            <>
              <strong>₹{reward.amount}</strong> is in your wallet now. Use it at checkout within 60 days.
            </>
          ) : (
            drawNote
          )
        }
        onViewProfile={won ? () => router.push("/wallet") : undefined}
        ctaLabel={won ? "View my wallet" : "Done"}
      />
    </AccountFrame>
  );
}
