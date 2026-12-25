"use client";
import "./page.styles.css";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence } from "framer-motion";
import { BookmarkCheck, ChevronRight, Crown, Lock, Play, Plus, ShoppingCart } from "lucide-react";
import { books } from "@/utils/book";
import { useStore } from "@/context/StoreContext";
import { showToast } from "@/context/ToastContext";
import {
  quickReadBookIds,
  quickReadFrameCount,
  QUICKREAD_PRICE,
  QUICKREAD_MRP,
  QUICKREAD_FREE_FRAMES,
  SUB_MONTHLY_PRICE,
} from "@/data/quickreadsMeta";
import {
  getQuickReadProfileForPhone,
  checkSubscription,
  getLocalSubscription,
  grantBookAccess,
  getSavedPhone,
  getReadProgress,
  getSavedReads,
} from "@/lib/quickreads";
import QuickReadsReader from "@/components/quickreads/QuickReadsReader";
import QuickReadsPlans from "@/components/quickreads/QuickReadsPlans";
import MobileBottomNav from "@/components/MobileBottomNav";
import AccountFrame from "@/components/account/AccountFrame";
import QuickCover from "@/components/quickreads/QuickCover";
import "@/components/quickreads/QuickReadsSection.styles.css";

const dedupe = (list) => {
  const seen = new Set();
  return list.filter((b) => {
    const k = (b?.name || "").trim().toLowerCase();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
};

const BATCH = 8; // lazy-load step for the browse list

// Insights read so far for a book (progress stores the last frame index).
const readCount = (progress, b) => {
  const idx = progress[b.id] || 0;
  const total = quickReadFrameCount(b.id);
  return idx > 0 ? Math.min(idx + 1, total) : 0;
};

export default function MyQuickReadsPage() {
  const router = useRouter();
  const { qrCart, addQuickRead, isInQrCart } = useStore();
  const [phone, setPhone] = useState("");
  const [phoneInput, setPhoneInput] = useState("");
  const [loading, setLoading] = useState(true);
  const [verified, setVerified] = useState([]);
  const [pending, setPending] = useState([]);
  const [sub, setSub] = useState({ active: false });
  const [openBook, setOpenBook] = useState(null);
  const [showPlans, setShowPlans] = useState(false);
  const [visible, setVisible] = useState(BATCH); // how many browse cards shown
  const [progress, setProgress] = useState({}); // { [bookId]: lastFrameIndex }
  const [savedCount, setSavedCount] = useState(0);
  const [lapsed, setLapsed] = useState(null);

  const allQr = dedupe(
    quickReadBookIds()
      .map((id) => books.find((b) => b.id === id))
      .filter(Boolean),
  );

  // Reading progress + saved insights live in this browser only.
  const refreshLocal = () => {
    const map = {};
    allQr.forEach((b) => {
      const v = getReadProgress(b.id);
      if (v > 0) map[b.id] = v;
    });
    setProgress(map);
    setSavedCount(getSavedReads().length);
  };

  const load = async (p) => {
    const digits = String(p || "").replace(/\D/g, "").slice(-10);
    if (digits.length !== 10) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [prof, s] = await Promise.all([
        getQuickReadProfileForPhone(digits),
        checkSubscription(digits),
      ]);
      (prof.verified || []).forEach((id) => grantBookAccess(id, digits));
      setVerified(
        dedupe(
          (prof.verified || [])
            .map((id) => books.find((b) => b.id === id))
            .filter(Boolean),
        ),
      );
      setPending(
        dedupe(
          (prof.pending || [])
            .map((id) => books.find((b) => b.id === id))
            .filter(Boolean),
        ),
      );
      setSub(s || { active: false });
      // A lapsed subscription (cached plan whose period ended) → offer renew.
      const local = getLocalSubscription();
      setLapsed(!s?.active && local && Date.now() >= local.expiresAt ? local : null);
    } catch {}
    refreshLocal();
    setLoading(false);
  };

  useEffect(() => {
    let p = "";
    try {
      p = localStorage.getItem("track_orders_phone") || getSavedPhone() || "";
    } catch {}
    refreshLocal();
    if (p) {
      setPhone(p);
      load(p);
    } else {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const subActive = !!sub?.active;
  const renewalDate = sub?.expiresAt
    ? new Date(sub.expiresAt).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      })
    : "";
  const planName = sub?.plan === "yearly" ? "Yearly" : "Monthly";

  const ownedIds = new Set(verified.map((b) => b.id));
  const activeBooks = subActive ? allQr : verified;
  const hasLibrary = subActive || verified.length > 0 || pending.length > 0;

  // Books with reading started but not finished → "Continue reading".
  const inProgress = activeBooks
    .filter((b) => {
      const r = readCount(progress, b);
      return r > 0 && r < quickReadFrameCount(b.id);
    })
    .slice(0, 6);
  const insightsTotal = activeBooks.reduce(
    (s, b) => s + quickReadFrameCount(b.id),
    0,
  );
  const insightsRead = activeBooks.reduce((s, b) => s + readCount(progress, b), 0);
  const avgInsights = allQr.length
    ? Math.round(
        allQr.reduce((s, b) => s + quickReadFrameCount(b.id), 0) / allQr.length,
      )
    : 0;

  // Every QuickRead the shopper hasn't unlocked — browse + add to cart, lazy-loaded.
  const browseAll = allQr.filter((b) => !ownedIds.has(b.id));
  const browse = browseAll.slice(0, visible);
  const hasMore = visible < browseAll.length;

  // Lazy-load more browse cards as the page nears the bottom.
  useEffect(() => {
    if (!hasMore) return;
    const onScroll = () => {
      const nearBottom =
        window.innerHeight + window.scrollY >=
        document.body.offsetHeight - 400;
      if (nearBottom) setVisible((v) => Math.min(v + BATCH, browseAll.length));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, [hasMore, browseAll.length]);

  const submitPhone = () => {
    const d = phoneInput.replace(/\D/g, "").slice(0, 10);
    if (d.length !== 10) return;
    setPhone(d);
    try {
      localStorage.setItem("track_orders_phone", d);
    } catch {}
    load(d);
  };

  const scrollToBrowse = () =>
    document
      .getElementById("mqr-browse")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });

  // One book in a list: tap it to read, the button on the right buys or opens it.
  const row = (b, owned, waiting = false) => {
    const total = quickReadFrameCount(b.id);
    const done = owned ? readCount(progress, b) : 0;
    return (
      <li key={b.id} className="mq-row">
        <button type="button" className="mq-open" onClick={() => setOpenBook(b)}>
          <QuickCover book={b} className="mq-cov" sizes="80px" />
          <span className="mq-tx">
            <strong>{b.name}</strong>
            <span>
              {waiting
                ? "We're checking your payment"
                : owned
                ? done > 0
                  ? `${done} of ${total} insights read`
                  : `${total} insights`
                : `${total} insights · ₹${QUICKREAD_PRICE}`}
            </span>
            {done > 0 && (
              <span className="mq-bar" aria-hidden="true">
                <i style={{ width: `${Math.round((done / total) * 100)}%` }} />
              </span>
            )}
          </span>
        </button>
        {waiting ? null : owned ? (
          <button type="button" className="mq-btn" onClick={() => setOpenBook(b)}>
            {done > 0 && done < total ? "Resume" : "Read"}
          </button>
        ) : isInQrCart(b.id) ? (
          <Link href="/bag?tab=quickreads" className="mq-btn is-in">
            <BookmarkCheck size={17} /> In bag
          </Link>
        ) : (
          <button
            type="button"
            className="mq-btn"
            onClick={() => {
              addQuickRead(b.id);
              showToast("Added to your bag", "success");
            }}
          >
            <Plus size={17} /> Add
          </button>
        )}
      </li>
    );
  };

  // Plan ran out: offer to renew.
  const renderLapsed = () => (
    <div className="mq-plan is-off">
      <Lock size={22} aria-hidden="true" />
      <span>
        <strong>Your Unlimited plan has ended</strong>
        Renew to open every QuickRead again.
      </span>
      <button type="button" className="mq-btn" onClick={() => setShowPlans(true)}>
        Renew
      </button>
    </div>
  );

  // Intro for shoppers who don't own any QuickReads yet.
  const renderHero = () => (
    <section className="mq-hero" aria-labelledby="mq-hero-title">
      <div>
        <h2 id="mq-hero-title">The big ideas of a book, in minutes</h2>
        <p>
          Each QuickRead turns a bestseller into about {avgInsights} short insights: the key
          lessons, frameworks and takeaways, ready to read on your phone.
        </p>
        <div className="mq-ctas">
          <button type="button" className="acct-btn" onClick={scrollToBrowse}>
            Browse {allQr.length} QuickReads <ChevronRight size={19} />
          </button>
          <button type="button" className="mq-alt" onClick={() => setShowPlans(true)}>
            Unlimited for ₹{SUB_MONTHLY_PRICE}/month
          </button>
        </div>
      </div>
      <ol className="mq-steps">
        <li>
          <b>Pick a book</b>
          First {QUICKREAD_FREE_FRAMES} insights are free to try
        </li>
        <li>
          <b>
            Unlock it for ₹{QUICKREAD_PRICE} <s>₹{QUICKREAD_MRP}</s>
          </b>
          Or read every book with Unlimited
        </li>
        <li>
          <b>Read anytime</b>
          Pick up where you left off, save the best insights
        </li>
      </ol>
    </section>
  );

  const renderPhoneLookup = () => (
    <form
      className="mq-find"
      onSubmit={(e) => {
        e.preventDefault();
        submitPhone();
      }}
    >
      <label htmlFor="mq-phone">
        Already bought QuickReads? Enter the number you used
      </label>
      <div className="mq-find-row">
        <span className="mq-num">
          +91
          <input
            id="mq-phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel-national"
            maxLength={10}
            placeholder="10-digit number"
            value={phoneInput}
            onChange={(e) =>
              setPhoneInput(e.target.value.replace(/\D/g, "").slice(0, 10))
            }
          />
        </span>
        <button type="submit" className="acct-btn" disabled={phoneInput.length !== 10}>
          View my library
        </button>
      </div>
    </form>
  );

  return (
    <>
      <AccountFrame
        title="My QuickReads"
        mark="QuickReads"
        note={!loading && hasLibrary && !subActive ? `${activeBooks.length} ${activeBooks.length === 1 ? "book" : "books"} unlocked` : ""}
        className={`mq${!loading && qrCart.length > 0 ? " has-bag" : ""}`}
      >
        {loading ? (
          <div className="mq-load" role="status" aria-label="Loading your library">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="acct-sk" />
            ))}
          </div>
        ) : !hasLibrary ? (
          <>
            {renderHero()}
            {lapsed && renderLapsed()}
            {!phone && renderPhoneLookup()}
          </>
        ) : (
          <>
            {/* Plan status */}
            {subActive ? (
              <div className="mq-plan">
                <Crown size={24} aria-hidden="true" />
                <span>
                  <strong>Unlimited {planName}</strong>
                  All {allQr.length} QuickReads unlocked
                  {renewalDate ? `, valid till ${renewalDate}` : ""}
                </span>
              </div>
            ) : lapsed ? (
              renderLapsed()
            ) : (
              <button type="button" className="mq-plan" onClick={() => setShowPlans(true)}>
                <Crown size={24} aria-hidden="true" />
                <span>
                  <strong>Go Unlimited</strong>
                  Read every book for ₹{SUB_MONTHLY_PRICE}/month
                </span>
                <ChevronRight size={21} aria-hidden="true" />
              </button>
            )}

            {/* At a glance */}
            <p className="mq-facts">
              <span>
                <b>{insightsRead}</b> of {insightsTotal} insights read
              </span>
              <span>
                <b>{savedCount}</b> saved
              </span>
            </p>

            {/* Continue reading */}
            {inProgress.length > 0 && (
              <section className="mq-sec">
                <h2>Continue reading</h2>
                <ul className="mq-now">
                  {inProgress.map((b) => {
                    const total = quickReadFrameCount(b.id);
                    const done = readCount(progress, b);
                    return (
                      <li key={b.id}>
                        <button type="button" onClick={() => setOpenBook(b)}>
                          <QuickCover book={b} className="mq-cov" sizes="110px" />
                          <span className="mq-tx">
                            <strong>{b.name}</strong>
                            <span>
                              {done} of {total} insights
                            </span>
                            <span className="mq-bar" aria-hidden="true">
                              <i style={{ width: `${Math.round((done / total) * 100)}%` }} />
                            </span>
                            <span className="mq-go">
                              <Play size={16} aria-hidden="true" /> Resume
                            </span>
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}

            {/* Library */}
            <section className="mq-sec">
              <h2>{subActive ? "All QuickReads" : "Your library"}</h2>
              {activeBooks.length === 0 ? (
                <p className="mq-note">
                  Your QuickReads appear here as soon as your payment is confirmed.
                </p>
              ) : (
                <ul className="mq-list">{activeBooks.map((b) => row(b, true))}</ul>
              )}
            </section>

            {/* Awaiting verification */}
            {pending.length > 0 && (
              <section className="mq-sec">
                <h2>Opening soon</h2>
                <ul className="mq-list">{pending.map((b) => row(b, false, true))}</ul>
              </section>
            )}
          </>
        )}

        {/* Browse every QuickRead — add to cart (lazy-loaded) */}
        {!loading && !subActive && browseAll.length > 0 && (
          <section className="mq-sec" id="mqr-browse">
            <h2>{hasLibrary ? "More QuickReads" : "All QuickReads"}</h2>
            <p className="mq-note">
              Tap a book to read its first {QUICKREAD_FREE_FRAMES} insights free.
            </p>
            <ul className="mq-list">{browse.map((b) => row(b, false))}</ul>
            {hasMore && (
              <p className="mq-note" role="status">
                Loading more…
              </p>
            )}
          </section>
        )}
      </AccountFrame>

      {/* Checkout bar while QuickReads are in the bag */}
      {!loading && qrCart.length > 0 && (
        <div className="mq-bag">
          <span>
            <b>₹{qrCart.length * QUICKREAD_PRICE}</b>
            {qrCart.length} QuickRead{qrCart.length === 1 ? "" : "s"} in bag
          </span>
          <button type="button" onClick={() => router.push("/bag?tab=quickreads")}>
            <ShoppingCart size={19} /> Checkout
          </button>
        </div>
      )}

      <AnimatePresence>
        {openBook && (
          <QuickReadsReader
            book={openBook}
            resume
            onClose={() => {
              setOpenBook(null);
              refreshLocal();
              if (phone) load(phone);
            }}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showPlans && (
          <QuickReadsPlans
            book={allQr[0] || null}
            onClose={() => setShowPlans(false)}
            onSinglePaid={() => {
              setShowPlans(false);
              if (phone) load(phone);
            }}
            onSubscribed={() => {
              setShowPlans(false);
              if (phone) load(phone);
            }}
          />
        )}
      </AnimatePresence>

      <MobileBottomNav />
    </>
  );
}
