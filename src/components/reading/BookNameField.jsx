"use client";
// Book name with suggestions as you type. Our own books come at once; more come
// from /api/book-suggest, ten at a time as the list is scrolled.
import "./BookNameField.styles.css";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { BookOpen, Check } from "lucide-react";
import { books as shopBooks } from "@/utils/book";
import { fuzzyMatchBooks } from "@/utils/fuzzySearch";

const kept = new Map(); // answers already fetched, by "words|page"
const flat = (s) => String(s || "").toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

function fromShop(q) {
  if (q.length < 2) return [];
  const starts = [];
  const has = [];
  for (const b of shopBooks) {
    const name = flat(b.name);
    if (name.startsWith(q)) starts.push(b);
    else if (` ${name}`.includes(` ${q}`)) has.push(b);
  }
  return [...starts, ...has].slice(0, 5);
}

async function ask(q, page, signal) {
  const key = `${q}|${page}`;
  if (kept.has(key)) return kept.get(key);
  const res = await fetch(`/api/book-suggest?q=${encodeURIComponent(q)}&page=${page}`, { signal });
  if (!res.ok) throw new Error("no answer");
  const json = await res.json();
  kept.set(key, json);
  return json;
}

function Cover({ src }) {
  const [bad, setBad] = useState(false);
  return (
    <span className="bnf-cov">
      {src && !bad ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" width={40} height={56} loading="lazy" decoding="async" onError={() => setBad(true)} />
      ) : (
        <BookOpen size={18} aria-hidden="true" />
      )}
    </span>
  );
}

const EMPTY = { q: "", books: [], page: 0, more: false, failed: false };

export default function BookNameField({ value, onChange, onPick, pagesOf }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const [web, setWeb] = useState(EMPTY);
  const [want, setWant] = useState(1); // pages of the web list wanted so far
  const list = useRef(null);
  const end = useRef(null);

  const q = flat(value);
  const askWeb = q.length > 2;
  // Until the new answer is here, show none of the old one
  const now = web.q === q ? web : EMPTY;
  const busy = askWeb && !now.failed && now.page < want && (now.page === 0 || now.more);

  // Ours; with nothing found anywhere, ours that sound like it ("atomik habbits")
  const guess = askWeb && !busy && !now.books.length;
  const mine = useMemo(() => {
    if (!open) return [];
    const hits = fromShop(q);
    return hits.length || !guess ? hits : fuzzyMatchBooks(q, shopBooks, { limit: 3, min: 0.7 }).map((m) => m.book);
  }, [open, q, guess]);

  useEffect(() => {
    if (!open || !busy) return;
    const stop = new AbortController();
    const next = now.page + 1;
    const wait = setTimeout(
      () =>
        ask(q, next, stop.signal)
          .then((r) => {
            if (stop.signal.aborted) return;
            setWeb((w) => ({ q, books: [...(w.q === q ? w.books : []), ...r.books], page: next, more: r.more, failed: false }));
          })
          .catch(() => {
            if (!stop.signal.aborted) setWeb((w) => ({ ...(w.q === q ? w : EMPTY), q, failed: true }));
          }),
      kept.has(`${q}|${next}`) ? 0 : next === 1 ? 350 : 0,
    );
    return () => {
      clearTimeout(wait);
      stop.abort();
    };
  }, [open, busy, q, now.page]);

  const rows = useMemo(() => {
    const seen = new Set(mine.map((b) => flat(b.name)));
    const more = now.books.filter((b) => {
      const key = `${flat(b.name)}|${flat(b.author)}`;
      if (seen.has(flat(b.name)) || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
    return [
      ...mine.map((b) => ({ id: b.id, name: b.name, author: b.author, image: b.image, pages: pagesOf(b), shop: b })),
      ...more,
    ];
  }, [mine, now.books, pagesOf]);

  // The end of the list in view = fetch the next ten
  const canMore = open && now.more && !busy && !now.failed;
  useEffect(() => {
    if (!canMore || !end.current) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setWant(now.page + 1), { root: list.current, rootMargin: "80px" });
    io.observe(end.current);
    return () => io.disconnect();
  }, [canMore, now.page]);

  const pick = (b) => {
    setOpen(false);
    setAt(-1);
    onPick(b);
  };

  const none = askWeb && !busy && !rows.length;
  const show = open && q.length > 1 && (rows.length > 0 || busy || none);

  const onKey = (e) => {
    if (!show) return;
    if (e.key === "Escape") {
      e.nativeEvent.stopImmediatePropagation(); // close the list, not the sheet
      setOpen(false);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      if (!rows.length) return;
      e.preventDefault();
      const to = (at + (e.key === "ArrowDown" ? 1 : at < 0 ? 0 : -1) + rows.length) % rows.length;
      setAt(to);
      document.getElementById(`${id}-${to}`)?.scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter" && rows[at]) {
      e.preventDefault();
      pick(rows[at]);
    }
  };

  return (
    <div
      className="bnf"
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
    >
      <label className="rtk-field">
        Book name
        <input
          type="text"
          role="combobox"
          aria-expanded={show}
          aria-controls={`${id}-list`}
          aria-autocomplete="list"
          aria-activedescendant={show && at >= 0 ? `${id}-${at}` : undefined}
          autoComplete="off"
          placeholder="Start typing the name"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
            setAt(-1);
            setWant(1);
          }}
          onKeyDown={onKey}
        />
      </label>
      {show && (
        // Focus stays in the input while the list is tapped or scrolled
        <div className="bnf-list" ref={list} onMouseDown={(e) => e.preventDefault()}>
          <ul role="listbox" id={`${id}-list`} aria-label="Books">
            {rows.map((b, i) => (
              <li
                key={b.id}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === at}
                className={i === at ? "on" : ""}
                onClick={() => pick(b)}
              >
                <Cover src={b.image} />
                <span className="bnf-tx">
                  <strong>{b.name}</strong>
                  {b.author && <span>{b.author}</span>}
                </span>
                {b.pages ? <span className="bnf-pg">{b.pages} pages</span> : null}
              </li>
            ))}
          </ul>
          {busy && (
            <div className="bnf-wait" role="status" aria-label="Finding more books">
              {(rows.length ? [1] : [1, 2, 3]).map((n) => (
                <span key={n}>
                  <i />
                  <b />
                </span>
              ))}
            </div>
          )}
          {none && <p role="status">{now.failed ? "Suggestions are not loading." : "No match found."} You can type the details below.</p>}
          {canMore && <span ref={end} className="bnf-end" aria-hidden="true" />}
        </div>
      )}
    </div>
  );
}

// Line under the pages field once a suggestion filled it
export function FilledNote({ pages }) {
  return (
    <p className="bnf-note" role="status">
      <Check size={17} aria-hidden="true" />
      {pages ? "Filled in for you. Change the pages if your copy differs." : "Pages are not known for this one. Please type them."}
    </p>
  );
}
